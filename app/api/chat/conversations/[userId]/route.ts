import mongoose from 'mongoose';
import { NextRequest, NextResponse } from 'next/server';
import { getChatUser } from '@/app/lib/chatAuth';
import ChatMessage from '@/app/models/ChatMessage';
import User from '@/app/models/User';

export const dynamic = 'force-dynamic';

async function validateConversation(request: NextRequest, otherUserId: string) {
  const currentUser = await getChatUser(request);
  if (!currentUser) return { error: NextResponse.json({ error: 'Unauthorized' }, { status: 401 }) };
  if (!mongoose.isValidObjectId(otherUserId) || currentUser._id.toString() === otherUserId) {
    return { error: NextResponse.json({ error: 'Invalid conversation' }, { status: 400 }) };
  }

  const otherUser = await User.findById(otherUserId).select('_id');
  if (!otherUser) return { error: NextResponse.json({ error: 'User not found' }, { status: 404 }) };
  return { currentUser, otherUser };
}

export async function GET(
  request: NextRequest,
  { params }: { params: { userId: string } }
) {
  try {
    const access = await validateConversation(request, params.userId);
    if (access.error) return access.error;
    const currentId = access.currentUser!._id;
    const otherId = access.otherUser!._id;
    const expiresAt = { $gt: new Date() };

    const rows = await ChatMessage.find({
      expiresAt,
      $or: [
        { senderId: currentId, recipientId: otherId },
        { senderId: otherId, recipientId: currentId }
      ]
    }).sort({ sentAt: -1 }).limit(100).lean();

    return NextResponse.json({
      success: true,
      messages: rows.reverse().map((message: any) => ({
        id: message._id.toString(),
        senderId: message.senderId.toString(),
        senderUsername: message.senderUsername,
        recipientId: message.recipientId.toString(),
        text: message.text,
        sentAt: message.sentAt
      }))
    });
  } catch (error) {
    console.error('Chat history fetch error:', error);
    return NextResponse.json({ error: 'Unable to load chat history' }, { status: 500 });
  }
}

export async function POST(
  request: NextRequest,
  { params }: { params: { userId: string } }
) {
  try {
    const access = await validateConversation(request, params.userId);
    if (access.error) return access.error;

    const body = await request.json();
    const text = typeof body.text === 'string' ? body.text.trim() : '';
    if (!text || text.length > 2000) {
      return NextResponse.json({ error: 'Messages must be between 1 and 2000 characters.' }, { status: 400 });
    }

    const stored = await ChatMessage.create({
      senderId: access.currentUser!._id,
      senderUsername: access.currentUser!.username,
      recipientId: access.otherUser!._id,
      text
    });

    return NextResponse.json({
      success: true,
      message: {
        id: stored._id.toString(),
        senderId: stored.senderId.toString(),
        senderUsername: stored.senderUsername,
        recipientId: stored.recipientId.toString(),
        text: stored.text,
        sentAt: stored.sentAt.toISOString()
      }
    }, { status: 201 });
  } catch (error) {
    console.error('Chat message send error:', error);
    return NextResponse.json({ error: 'Unable to send message' }, { status: 500 });
  }
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: { userId: string } }
) {
  try {
    const access = await validateConversation(request, params.userId);
    if (access.error) return access.error;

    const result = await ChatMessage.updateMany(
      {
        senderId: access.otherUser!._id,
        recipientId: access.currentUser!._id,
        readAt: null,
        expiresAt: { $gt: new Date() }
      },
      { $set: { readAt: new Date() } }
    );

    return NextResponse.json({ success: true, markedRead: result.modifiedCount });
  } catch (error) {
    console.error('Chat read receipt error:', error);
    return NextResponse.json({ error: 'Unable to update read status' }, { status: 500 });
  }
}
