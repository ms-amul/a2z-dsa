import { NextRequest, NextResponse } from 'next/server';
import { connectDB } from '@/app/lib/mongodb';
import User from '@/app/models/User';
import { getTokenFromRequest, verifyToken } from '@/app/lib/auth';

export const dynamic = 'force-dynamic';

async function verifyAdmin(request: NextRequest) {
  const token = getTokenFromRequest(request);
  if (!token) return false;
  const payload = verifyToken(token);
  if (!payload) return false;
  
  await connectDB();
  const user = await User.findById(payload.userId);
  return user && user.role === 'admin';
}

export async function GET(request: NextRequest) {
  try {
    const isAdmin = await verifyAdmin(request);
    if (!isAdmin) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 403 });
    }

    const { searchParams } = new URL(request.url);
    const page = parseInt(searchParams.get('page') || '1', 10);
    const limit = parseInt(searchParams.get('limit') || '20', 10);
    const search = searchParams.get('search') || '';

    const query: any = {};
    if (search) {
      query.username = { $regex: search, $options: 'i' };
    }

    const skip = (page - 1) * limit;

    const [users, total] = await Promise.all([
      User.find(query)
        .select('-password')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      User.countDocuments(query)
    ]);

    return NextResponse.json({
      success: true,
      users: users.map((u: any) => ({
        id: u._id.toString(),
        username: u.username,
        role: u.role,
        planlyAccess: u.planlyAccess,
        lastActive: u.lastActive || null,
        createdAt: u.createdAt
      })),
      total,
      page,
      totalPages: Math.ceil(total / limit)
    });
  } catch (error) {
    console.error('Admin users fetch error:', error);
    return NextResponse.json({ error: 'Server error' }, { status: 500 });
  }
}