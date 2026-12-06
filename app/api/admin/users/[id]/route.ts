import { NextRequest, NextResponse } from 'next/server';
import { connectDB } from '@/app/lib/mongodb';
import User from '@/app/models/User';
import { getTokenFromRequest, verifyToken } from '@/app/lib/auth';
import Plan from '@/app/models/Plan';
import PlanDay from '@/app/models/PlanDay';
import Task from '@/app/models/Task';
import Milestone from '@/app/models/Milestone';
import ExecutionEvent from '@/app/models/ExecutionEvent';
import UserProgress from '@/app/models/UserProgress';
import Progress from '@/app/models/Progress';
import SiteVisit from '@/app/models/SiteVisit';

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

    // Delete user
    const deletedUser = await User.findByIdAndDelete(targetUserId);
    if (!deletedUser) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 });
    }

    // Cascade delete across all related models
    await Promise.all([
      Plan.deleteMany({ userId: targetUserId }),
      PlanDay.deleteMany({ userId: targetUserId }),
      Task.deleteMany({ userId: targetUserId }),
      Milestone.deleteMany({ userId: targetUserId }),
      ExecutionEvent.deleteMany({ userId: targetUserId }),
      UserProgress.deleteMany({ userId: targetUserId }),
      Progress.deleteMany({ userId: targetUserId }),
      SiteVisit.deleteMany({ userId: targetUserId })
    ]);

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