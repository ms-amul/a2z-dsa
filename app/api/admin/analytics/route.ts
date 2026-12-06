import { NextRequest, NextResponse } from 'next/server';
import { connectDB } from '@/app/lib/mongodb';
import { getTokenFromRequest, verifyToken } from '@/app/lib/auth';
import SiteVisit from '@/app/models/SiteVisit';
import User from '@/app/models/User';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  try {
    const token = getTokenFromRequest(request);
    const payload = token ? verifyToken(token) : null;
    if (!payload) return NextResponse.json({ error: 'Unauthorized' }, { status: 403 });

    await connectDB();
    const admin = await User.findById(payload.userId).select('role');
    if (admin?.role !== 'admin') return NextResponse.json({ error: 'Unauthorized' }, { status: 403 });

    const now = new Date();
    const start = new Date(now);
    start.setDate(start.getDate() - 13);
    start.setHours(0, 0, 0, 0);
    const since24Hours = new Date(now.getTime() - 24 * 60 * 60 * 1000);

    const [totalUsers, activeUsers, totalVisits, registrations, visitActivity, demographics] = await Promise.all([
      User.countDocuments(),
      User.countDocuments({ lastActive: { $gte: since24Hours } }),
      SiteVisit.countDocuments({ expiresAt: { $gt: now } }),
      User.aggregate([
        { $match: { createdAt: { $gte: start } } },
        { $group: { _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } }, count: { $sum: 1 } } }
      ]),
      SiteVisit.aggregate([
        { $match: { expiresAt: { $gt: now }, visitedAt: { $gte: start } } },
        { $group: { _id: { $dateToString: { format: '%Y-%m-%d', date: '$visitedAt' } }, count: { $sum: 1 } } }
      ]),
      SiteVisit.aggregate([
        { $match: { expiresAt: { $gt: now }, country: { $nin: [null, ''] } } },
        { $group: { _id: '$country', visits: { $sum: 1 }, cities: { $addToSet: '$city' } } },
        { $sort: { visits: -1 } },
        { $limit: 8 }
      ])
    ]);

    const dayKeys = Array.from({ length: 14 }, (_, index) => {
      const day = new Date(start);
      day.setDate(start.getDate() + index);
      return day.toISOString().slice(0, 10);
    });
    const registrationMap = new Map(registrations.map(item => [item._id, item.count]));
    const visitMap = new Map(visitActivity.map(item => [item._id, item.count]));

    return NextResponse.json({
      success: true,
      stats: {
        totalUsers,
        activeUsers,
        totalVisits,
        newUsersToday: registrationMap.get(now.toISOString().slice(0, 10)) || 0,
        timeline: dayKeys.map(date => ({ date, users: registrationMap.get(date) || 0, visits: visitMap.get(date) || 0 })),
        demographics: demographics.map(item => ({
          country: item._id,
          visits: item.visits,
          cities: item.cities.filter(Boolean).length
        }))
      }
    });
  } catch (error) {
    console.error('Admin analytics fetch error:', error);
    return NextResponse.json({ error: 'Server error' }, { status: 500 });
  }
}