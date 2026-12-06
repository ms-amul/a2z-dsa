import mongoose from 'mongoose';
import { upgradeWebSocket, type WebSocketData } from '@vercel/functions';
import { connectDB } from '@/app/lib/mongodb';
import { verifyToken } from '@/app/lib/auth';
import ChatMessage from '@/app/models/ChatMessage';
import User from '@/app/models/User';

export const maxDuration = 300;
export const dynamic = 'force-dynamic';

const presenceTtlMs = 45_000;
const pollIntervalMs = 2_000;

const PresenceSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, required: true, index: true },
  socketId: { type: String, required: true, unique: true },
  username: { type: String, required: true },
  expiresAt: { type: Date, required: true, expires: 0 }
});
const ChatPresence = mongoose.models.ChatPresence || mongoose.model('ChatPresence', PresenceSchema);

interface RealtimeSocket {
  readyState: number;
  send(data: string): void;
  close(code?: number, reason?: string): void;
  on(event: 'message', listener: (data: WebSocketData) => void): void;
  on(event: 'close', listener: () => void): void;
}

function send(socket: RealtimeSocket, event: Record<string, unknown>) {
  if (socket.readyState === 1) socket.send(JSON.stringify(event));
}

function readSocketData(data: WebSocketData) {
  if (typeof data === 'string') return data;
  if (Buffer.isBuffer(data)) return data.toString('utf8');
  if (data instanceof ArrayBuffer) return Buffer.from(data).toString('utf8');
  if (Array.isArray(data)) return Buffer.concat(data).toString('utf8');
  return '';
}

async function activeUsers() {
  const rows = await ChatPresence.find({ expiresAt: { $gt: new Date() } }).select('userId username').lean();
  const users = new Map<string, { id: string; username: string }>();
  for (const row of rows) {
    const id = row.userId.toString();
    if (!users.has(id)) users.set(id, { id, username: row.username });
  }
  return [...users.values()];
}

export async function GET() {
  return upgradeWebSocket((socket) => {
    const socketId = crypto.randomUUID();
    let user: { id: string; username: string } | null = null;
    let authTimer: ReturnType<typeof setTimeout> | null = setTimeout(() => socket.close(4401, 'Authentication required'), 10_000);
    let pollTimer: ReturnType<typeof setInterval> | null = null;
    let polling = false;
    let lastMessageId = new mongoose.Types.ObjectId();
    let previousOnlineUsers = new Map<string, { id: string; username: string }>();

    socket.on('message', async (data: WebSocketData) => {
      let message: Record<string, unknown>;
      try {
        message = JSON.parse(readSocketData(data)) as Record<string, unknown>;
      } catch {
        send(socket, { type: 'chat:error', error: 'Invalid message format.' });
        return;
      }

      if (!user) {
        if (message.type !== 'auth' || typeof message.token !== 'string') {
          console.warn('Vercel realtime closed a connection without an auth token.');
          socket.close(4401, 'Authentication required');
          return;
        }
        const tokenPayload = verifyToken(message.token);
        if (!tokenPayload) {
          console.warn('Vercel realtime rejected an invalid or expired JWT.');
          socket.close(4401, 'Invalid session');
          return;
        }

        try {
          await connectDB();
          const account = await User.findByIdAndUpdate(tokenPayload.userId, { lastActive: new Date() }).select('_id username');
          if (!account) {
            console.warn('Vercel realtime JWT user was not found in the configured MongoDB database.');
            socket.close(4401, 'Account no longer exists');
            return;
          }

          user = { id: account._id.toString(), username: account.username };
          await ChatPresence.create({ userId: user.id, socketId, username: user.username, expiresAt: new Date(Date.now() + presenceTtlMs) });
          previousOnlineUsers = new Map((await activeUsers()).map(activeUser => [activeUser.id, activeUser]));
          lastMessageId = new mongoose.Types.ObjectId();
          if (authTimer) clearTimeout(authTimer);
          authTimer = null;
          send(socket, { type: 'auth:ok', user });
          send(socket, {
            type: 'presence:list',
            userIds: [...previousOnlineUsers.keys()],
            users: [...previousOnlineUsers.values()]
          });

          pollTimer = setInterval(async () => {
            if (polling || !user || socket.readyState !== 1) return;
            polling = true;
            try {
              const now = new Date();
              await ChatPresence.updateOne({ socketId }, { $set: { expiresAt: new Date(Date.now() + presenceTtlMs) } });
              const onlineUsers = new Map((await activeUsers()).map(activeUser => [activeUser.id, activeUser]));
              for (const [id, activeUser] of onlineUsers) {
                if (!previousOnlineUsers.has(id)) send(socket, { type: 'presence:update', userId: id, username: activeUser.username, online: true });
              }
              for (const [id, activeUser] of previousOnlineUsers) {
                if (!onlineUsers.has(id)) send(socket, { type: 'presence:update', userId: id, username: activeUser.username, online: false });
              }
              previousOnlineUsers = onlineUsers;

              const newMessages = await ChatMessage.find({
                _id: { $gt: lastMessageId },
                $or: [{ senderId: user.id }, { recipientId: user.id }],
                expiresAt: { $gt: now }
              }).sort({ _id: 1 }).limit(100).lean();
              for (const stored of newMessages) {
                lastMessageId = new mongoose.Types.ObjectId(String(stored._id));
                send(socket, { type: 'chat:message', message: {
                  id: String(stored._id), senderId: stored.senderId.toString(), senderUsername: stored.senderUsername,
                  recipientId: stored.recipientId.toString(), text: stored.text, sentAt: stored.sentAt.toISOString()
                } });
                if (stored.recipientId.toString() === user.id && stored.readAt == null) {
                  const unreadCount = await ChatMessage.countDocuments({ senderId: stored.senderId, recipientId: user.id, readAt: null, expiresAt: { $gt: now } });
                  send(socket, { type: 'chat:unread', userId: stored.senderId.toString(), unreadCount });
                }
              }
              await User.updateOne({ _id: user.id }, { $set: { lastActive: now } });
            } catch (error) {
              console.error('Vercel realtime database poll failed:', error);
            } finally {
              polling = false;
            }
          }, pollIntervalMs);
        } catch (error) {
          console.error('Vercel realtime authentication failed:', error);
          send(socket, { type: 'chat:error', error: 'Realtime authentication failed.' });
          socket.close(1011, 'Realtime service unavailable');
        }
        return;
      }

      if (message.type === 'heartbeat') {
        try {
          await connectDB();
          await ChatPresence.updateOne({ socketId }, { $set: { expiresAt: new Date(Date.now() + presenceTtlMs) } });
          await User.updateOne({ _id: user.id }, { $set: { lastActive: new Date() } });
        } catch (error) {
          console.error('Vercel realtime heartbeat failed:', error);
        }
        return;
      }

      if (message.type === 'chat:send') {
        const recipientId = typeof message.recipientId === 'string' ? message.recipientId : '';
        const text = typeof message.text === 'string' ? message.text.trim() : '';
        const clientId = typeof message.clientId === 'string' ? message.clientId : '';
        if (!mongoose.isValidObjectId(recipientId) || recipientId === user.id) {
          send(socket, { type: 'chat:sent', clientId, success: false, error: 'Invalid recipient.' });
          return;
        }
        if (!text || text.length > 2000) {
          send(socket, { type: 'chat:sent', clientId, success: false, error: 'Messages must be between 1 and 2000 characters.' });
          return;
        }

        try {
          await connectDB();
          const stored = await ChatMessage.create({ senderId: user.id, senderUsername: user.username, recipientId, text });
          send(socket, { type: 'chat:sent', clientId, success: true });
          // The sender also receives the persisted message via its normal database poll.
          void stored;
        } catch (error) {
          console.error('Unable to save Vercel chat message:', error);
          send(socket, { type: 'chat:sent', clientId, success: false, error: 'Message could not be saved.' });
        }
        return;
      }

      if (message.type === 'chat:read' && typeof message.userId === 'string' && mongoose.isValidObjectId(message.userId)) {
        try {
          await connectDB();
          await ChatMessage.updateMany({ senderId: message.userId, recipientId: user.id, readAt: null, expiresAt: { $gt: new Date() } }, { $set: { readAt: new Date() } });
        } catch (error) {
          console.error('Unable to mark chat messages as read:', error);
        }
      }
    });

    socket.on('close', async () => {
      if (authTimer) clearTimeout(authTimer);
      if (pollTimer) clearInterval(pollTimer);
      if (!user) return;
      try {
        await connectDB();
        await ChatPresence.deleteOne({ socketId });
      } catch (error) {
        console.error('Unable to remove chat presence:', error);
      }
    });
  }, { maxPayload: 16_384 });
}
