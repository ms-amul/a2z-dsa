import mongoose from 'mongoose';
import { NextRequest, NextResponse } from 'next/server';
import { getChatUser } from '@/app/lib/chatAuth';
import User from '@/app/models/User';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  try {
    const currentUser = await getChatUser(request);
    if (!currentUser) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const search = new URL(request.url).searchParams.get('search')?.trim();
    const query: Record<string, unknown> = { _id: { $ne: currentUser._id } };
    if (search) query.username = { $regex: search.slice(0, 40), $options: 'i' };

    const users = await User.find(query)
      .select('_id username')
      .sort({ username: 1 })
      .limit(200)
      .lean();

    return NextResponse.json({
      success: true,
      users: users.map((user: any) => ({
        id: user._id.toString(),
        username: user.username,
        starred: currentUser.starredUserIds.some((id: mongoose.Types.ObjectId) => id.toString() === user._id.toString())
      }))
    });
  } catch (error) {
    console.error('Chat contacts fetch error:', error);
    return NextResponse.json({ error: 'Unable to load contacts' }, { status: 500 });
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const currentUser = await getChatUser(request);
    if (!currentUser) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const body = await request.json();
    const targetId = typeof body.userId === 'string' ? body.userId : '';
    if (!mongoose.isValidObjectId(targetId) || targetId === currentUser._id.toString()) {
      return NextResponse.json({ error: 'Invalid contact' }, { status: 400 });
    }
    if (typeof body.starred !== 'boolean') {
      return NextResponse.json({ error: 'Starred must be a boolean' }, { status: 400 });
    }

    const targetExists = await User.exists({ _id: targetId });
    if (!targetExists) return NextResponse.json({ error: 'User not found' }, { status: 404 });

    await User.updateOne(
      { _id: currentUser._id },
      body.starred
        ? { $addToSet: { starredUserIds: new mongoose.Types.ObjectId(targetId) } }
        : { $pull: { starredUserIds: new mongoose.Types.ObjectId(targetId) } }
    );

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Chat favorite update error:', error);
    return NextResponse.json({ error: 'Unable to update favorite' }, { status: 500 });
  }
}