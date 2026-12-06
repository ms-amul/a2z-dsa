import mongoose from 'mongoose';
import { NextRequest, NextResponse } from 'next/server';
import { connectDB } from '@/app/lib/mongodb';
import { getTokenFromRequest, verifyToken } from '@/app/lib/auth';
import User from '@/app/models/User';
import Plan from '@/app/models/Plan';
import PlanDay from '@/app/models/PlanDay';
import Task from '@/app/models/Task';
import Obligation from '@/app/models/Obligation';
import Milestone from '@/app/models/Milestone';
import ExecutionEvent from '@/app/models/ExecutionEvent';
import UserProgress from '@/app/models/UserProgress';
import Progress from '@/app/models/Progress';
import { deleteUsersAndData } from '@/app/lib/admin/deleteUsers';

export const dynamic = 'force-dynamic';

async function authorizeAdmin(request: NextRequest) {
  const token = getTokenFromRequest(request);
  const payload = token ? verifyToken(token) : null;
  if (!payload) return null;

  await connectDB();
  const admin = await User.findById(payload.userId).select('role');
  return admin?.role === 'admin' ? payload.userId : null;
}

export async function GET(request: NextRequest) {
  try {
    const adminId = await authorizeAdmin(request);
    if (!adminId) return NextResponse.json({ error: 'Unauthorized' }, { status: 403 });

    const searchParams = new URL(request.url).searchParams;
    const requestedPeriod = searchParams.get('period');
    const legacyMonths = Number(searchParams.get('months')) || 3;
    const period = ['7d', '1m', '3m', '6m', '12m'].includes(requestedPeriod || '')
      ? requestedPeriod!
      : `${Math.min(36, Math.max(1, legacyMonths))}m`;
    const cutoff = new Date();
    if (period === '7d') cutoff.setDate(cutoff.getDate() - 7);
    else cutoff.setMonth(cutoff.getMonth() - Number.parseInt(period, 10));

    const users: any[] = await User.find().select('username role createdAt lastActive').lean();
    const userIds = users.map(user => user._id.toString());
    const activitySources = [
      { model: Progress, field: 'updatedAt' },
      { model: UserProgress, field: 'updatedAt' },
      { model: Plan, field: 'updatedAt' },
      { model: PlanDay, field: 'updatedAt' },
      { model: Task, field: 'updatedAt' },
      { model: Obligation, field: 'updatedAt' },
      { model: Milestone, field: 'updatedAt' },
      { model: ExecutionEvent, field: 'timestamp' }
    ];
    const activityRows = await Promise.all(activitySources.map(({ model, field }) => model.aggregate([
      { $match: { userId: { $in: userIds } } },
      { $group: { _id: '$userId', lastActive: { $max: `$${field}` } } }
    ])));

    const activityByUser = new Map<string, Date>();
    for (const rows of activityRows) {
      for (const row of rows) {
        const activityDate = row.lastActive ? new Date(row.lastActive) : null;
        const previous = activityByUser.get(row._id);
        if (activityDate && (!previous || activityDate > previous)) activityByUser.set(row._id, activityDate);
      }
    }

    const inactiveUsers = users.flatMap(user => {
      const id = user._id.toString();
      if (id === adminId) return [];
      const recordedActivity = [user.lastActive, activityByUser.get(id)]
        .filter(Boolean)
        .map((date: any) => new Date(date))
        .sort((left, right) => right.getTime() - left.getTime())[0];
      const lastActive = recordedActivity || new Date(user.createdAt);
      if (lastActive >= cutoff) return [];

      return [{
        id,
        username: user.username,
        role: user.role,
        createdAt: user.createdAt,
        lastActive,
        inactiveDays: Math.floor((Date.now() - lastActive.getTime()) / 86400000)
      }];
    }).sort((left, right) => left.lastActive.getTime() - right.lastActive.getTime());

    return NextResponse.json({ success: true, period, cutoff, users: inactiveUsers });
  } catch (error) {
    console.error('Inactive users fetch error:', error);
    return NextResponse.json({ error: 'Unable to load inactive users' }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const adminId = await authorizeAdmin(request);
    if (!adminId) return NextResponse.json({ error: 'Unauthorized' }, { status: 403 });

    const body = await request.json();
    const userIds: string[] = Array.isArray(body.userIds)
      ? [...new Set<string>(body.userIds.filter((id: unknown): id is string => typeof id === 'string'))]
      : [];
    if (!userIds.length || userIds.length > 10000) {
      return NextResponse.json({ error: 'Select between 1 and 10000 accounts.' }, { status: 400 });
    }
    if (userIds.some(id => !mongoose.isValidObjectId(id))) {
      return NextResponse.json({ error: 'One or more account IDs are invalid.' }, { status: 400 });
    }
    if (userIds.includes(adminId)) {
      return NextResponse.json({ error: 'You cannot delete the account currently in use.' }, { status: 400 });
    }

    const deletedCount = await deleteUsersAndData(userIds);
    return NextResponse.json({ success: true, deletedCount });
  } catch (error) {
    console.error('Inactive users delete error:', error);
    return NextResponse.json({ error: 'Unable to delete selected accounts' }, { status: 500 });
  }
}
