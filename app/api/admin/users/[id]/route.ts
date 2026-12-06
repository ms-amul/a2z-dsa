import { NextRequest, NextResponse } from 'next/server';
import { connectDB } from '@/app/lib/mongodb';
import User from '@/app/models/User';
import { getTokenFromRequest, verifyToken } from '@/app/lib/auth';
import { deleteUsersAndData } from '@/app/lib/admin/deleteUsers';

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

export async function DELETE(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const isAdmin = await verifyAdmin(request);
    if (!isAdmin) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 403 });
    }

    const targetUserId = params.id;
    await connectDB();

    const deletedCount = await deleteUsersAndData([targetUserId]);
    if (!deletedCount) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 });
    }

    return NextResponse.json({ success: true, message: 'User and all associated data deleted successfully.' });
  } catch (error) {
    console.error('Admin user delete error:', error);
    return NextResponse.json({ error: 'Server error' }, { status: 500 });
  }
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const isAdmin = await verifyAdmin(request);
    if (!isAdmin) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 403 });
    }

    const body = await request.json();
    const updateData: any = {};
    if (body.role !== undefined) updateData.role = body.role;
    if (body.planlyAccess !== undefined) updateData.planlyAccess = body.planlyAccess;

    await connectDB();
    const updatedUser = await User.findByIdAndUpdate(params.id, updateData, { new: true });
    
    if (!updatedUser) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 });
    }

    return NextResponse.json({ 
      success: true, 
      user: {
        id: updatedUser._id.toString(),
        username: updatedUser.username,
        role: updatedUser.role,
        planlyAccess: updatedUser.planlyAccess
      }
    });
  } catch (error) {
    console.error('Admin user update error:', error);
    return NextResponse.json({ error: 'Server error' }, { status: 500 });
  }
}