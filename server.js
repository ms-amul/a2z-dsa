const http = require('node:http');
const next = require('next');
const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');
const { Server } = require('socket.io');
require('@next/env').loadEnvConfig(process.cwd());

const development = process.argv.includes('--development')
  || (!process.argv.includes('--production') && process.env.NODE_ENV !== 'production');
const app = next({ dev: development });
const nextHandler = app.getRequestHandler();
const mongoUri = process.env.MONGODB_URI;
const jwtSecret = process.env.JWT_SECRET;

if (!mongoUri || !jwtSecret) {
  throw new Error('MONGODB_URI and JWT_SECRET must be configured');
}

const User = mongoose.models.User || mongoose.model('User', new mongoose.Schema({
  username: { type: String, required: true, unique: true },
  password: { type: String, required: true },
  planlyAccess: { type: Boolean, default: false },
  role: { type: String, enum: ['user', 'admin'], default: 'user' },
  starredUserIds: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
  lastActive: { type: Date, default: null },
  createdAt: { type: Date, default: Date.now }
}));
const SiteVisitSchema = new mongoose.Schema({
  ipAddress: { type: String, default: null },
  city: { type: String, default: null },
  region: { type: String, default: null },
  country: { type: String, default: null },
  network: {
    forwardedFor: { type: String, default: null },
    edgeProvider: { type: String, default: null },
    edgeId: { type: String, default: null },
    host: { type: String, default: null },
    protocol: { type: String, default: null },
    userAgent: { type: String, default: null },
    browserHints: { type: String, default: null },
    platform: { type: String, default: null },
    mobile: { type: String, default: null },
    language: { type: String, default: null },
    referrer: { type: String, default: null }
  },
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  visitedAt: { type: Date, default: Date.now },
  expiresAt: { type: Date, expires: 0, default: () => new Date(Date.now() + 30 * 24 * 60 * 60 * 1000) }
});
SiteVisitSchema.index({ visitedAt: -1 });
const SiteVisit = mongoose.models.SiteVisit || mongoose.model('SiteVisit', SiteVisitSchema);
const ChatMessageSchema = new mongoose.Schema({
  senderId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  senderUsername: { type: String, required: true },
  recipientId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  text: { type: String, required: true, maxlength: 2000 },
  sentAt: { type: Date, default: Date.now },
  readAt: { type: Date, default: null },
  expiresAt: { type: Date, expires: 0, default: () => new Date(Date.now() + 7 * 24 * 60 * 60 * 1000) }
});
ChatMessageSchema.index({ senderId: 1, recipientId: 1, sentAt: -1 });
ChatMessageSchema.index({ recipientId: 1, senderId: 1, readAt: 1, sentAt: -1 });
const ChatMessage = mongoose.models.ChatMessage || mongoose.model('ChatMessage', ChatMessageSchema);

const onlineUsers = new Map();

function broadcastPresence(io) {
  io.emit('presence:list', Array.from(onlineUsers.values(), user => ({
    id: user.id,
    username: user.username
  })));
}

async function pruneVisitHistory() {
  const excessVisits = await SiteVisit.aggregate([
    { $match: { expiresAt: { $gt: new Date() } } },
    { $sort: { visitedAt: -1, _id: -1 } },
    {
      $group: {
        _id: {
          $cond: [
            { $ne: ['$userId', null] },
            { $concat: ['user:', { $toString: '$userId' }] },
            { $concat: ['anonymous:', { $ifNull: ['$ipAddress', 'unknown'] }] }
          ]
        },
        visitIds: { $push: '$_id' }
      }
    },
    { $project: { oldIds: { $slice: ['$visitIds', 10, { $size: '$visitIds' }] } } },
    { $unwind: '$oldIds' },
    { $replaceRoot: { newRoot: { _id: '$oldIds' } } }
  ]);

  if (excessVisits.length) {
    await SiteVisit.deleteMany({ _id: { $in: excessVisits.map(visit => visit._id) } });
    console.log(`> Pruned ${excessVisits.length} excess visit records`);
  }
}

app.prepare().then(async () => {
  await mongoose.connect(mongoUri, { bufferCommands: false });
  await pruneVisitHistory();

  const server = http.createServer((request, response) => nextHandler(request, response));
  const io = new Server(server, {
    pingInterval: 25000,
    pingTimeout: 20000,
    maxHttpBufferSize: 16_384
  });

  io.use(async (socket, nextSocket) => {
    try {
      const token = socket.handshake.auth && socket.handshake.auth.token;
      const payload = jwt.verify(token, jwtSecret);
      if (!payload || typeof payload === 'string' || typeof payload.userId !== 'string') {
        return nextSocket(new Error('Unauthorized'));
      }

      const user = await User.findByIdAndUpdate(payload.userId, { lastActive: new Date() })
        .select('_id username');
      if (!user) return nextSocket(new Error('Unauthorized'));

      socket.data.user = { id: user._id.toString(), username: user.username };
      nextSocket();
    } catch {
      nextSocket(new Error('Unauthorized'));
    }
  });

  io.on('connection', socket => {
    const user = socket.data.user;
    const current = onlineUsers.get(user.id) || { ...user, socketIds: new Set() };
    current.socketIds.add(socket.id);
    onlineUsers.set(user.id, current);
    socket.join(`user:${user.id}`);
    broadcastPresence(io);

    socket.on('chat:send', async (payload, acknowledge) => {
      const recipientId = typeof payload?.recipientId === 'string' ? payload.recipientId : '';
      const text = typeof payload?.text === 'string' ? payload.text.trim() : '';
      const recipient = onlineUsers.get(recipientId);

      if (recipientId === user.id) {
        acknowledge?.({ success: false, error: 'You cannot message yourself.' });
        return;
      }
      if (!recipient || !recipient.socketIds.size) {
        acknowledge?.({ success: false, error: 'This user is offline.' });
        return;
      }
      if (!text || text.length > 2000) {
        acknowledge?.({ success: false, error: 'Messages must be between 1 and 2000 characters.' });
        return;
      }

      try {
        const storedMessage = await ChatMessage.create({
          senderId: user.id,
          senderUsername: user.username,
          recipientId,
          text
        });
        const message = {
          id: storedMessage._id.toString(),
          senderId: user.id,
          senderUsername: user.username,
          recipientId,
          text,
          sentAt: storedMessage.sentAt.toISOString()
        };
        const unreadCount = await ChatMessage.countDocuments({
          senderId: user.id,
          recipientId,
          readAt: null,
          expiresAt: { $gt: new Date() }
        });

        io.to(`user:${recipientId}`).emit('chat:message', message);
        io.to(`user:${user.id}`).emit('chat:message', message);
        io.to(`user:${recipientId}`).emit('chat:unread', { userId: user.id, unreadCount });
        acknowledge?.({ success: true });
      } catch (error) {
        console.error('Unable to persist live chat message:', error);
        acknowledge?.({ success: false, error: 'Message could not be saved.' });
      }
    });

    socket.on('disconnect', () => {
      const connected = onlineUsers.get(user.id);
      if (!connected) return;
      connected.socketIds.delete(socket.id);
      if (!connected.socketIds.size) onlineUsers.delete(user.id);
      broadcastPresence(io);
    });
  });

  const port = Number(process.env.PORT) || 3000;
  server.listen(port, '0.0.0.0', () => {
    console.log(`> Ready on http://localhost:${port}`);
  });
}).catch(error => {
  console.error('Unable to start application server:', error);
  process.exit(1);
});