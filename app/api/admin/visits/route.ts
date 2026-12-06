import { NextRequest, NextResponse } from 'next/server';
import { connectDB } from '@/app/lib/mongodb';
import { getTokenFromRequest, verifyToken } from '@/app/lib/auth';
import SiteVisit from '@/app/models/SiteVisit';
import User from '@/app/models/User';
import mongoose from 'mongoose';

export const dynamic = 'force-dynamic';

async function isAdmin(request: NextRequest) {
  const token = getTokenFromRequest(request);
  const payload = token ? verifyToken(token) : null;
  if (!payload) return false;

  await connectDB();
  const admin = await User.findById(payload.userId).select('role');
  return admin?.role === 'admin';
}

export async function GET(request: NextRequest) {
  try {
    if (!await isAdmin(request)) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 403 });
    }

    const { searchParams } = new URL(request.url);
    const visitorKey = searchParams.get('visitor');
    const expiresAt = { $gt: new Date() };

    if (visitorKey) {
      let query: Record<string, unknown>;
      if (visitorKey.startsWith('user:')) {
        const userId = visitorKey.slice('user:'.length);
        if (!mongoose.isValidObjectId(userId)) {
          return NextResponse.json({ error: 'Invalid visitor' }, { status: 400 });
        }
        query = { userId: new mongoose.Types.ObjectId(userId), expiresAt };
      } else if (visitorKey.startsWith('anonymous:')) {
        const ipAddress = visitorKey.slice('anonymous:'.length);
        query = {
          userId: null,
          ipAddress: ipAddress === 'unknown' ? null : ipAddress,
          expiresAt
        };
      } else {
        return NextResponse.json({ error: 'Invalid visitor' }, { status: 400 });
      }

      const page = Math.max(1, Number(searchParams.get('page')) || 1);
      const limit = Math.min(25, Math.max(1, Number(searchParams.get('limit')) || 20));
      const [visits, total] = await Promise.all([
        SiteVisit.find(query).sort({ visitedAt: -1 }).skip((page - 1) * limit).limit(limit).lean(),
        SiteVisit.countDocuments(query)
      ]);

      return NextResponse.json({
        success: true,
        visits: visits.map((visit: any) => ({
          id: visit._id.toString(),
          ipAddress: visit.ipAddress || 'Unavailable',
          location: [visit.city, visit.region, visit.country].filter(Boolean).join(', ') || 'Unavailable',
          city: visit.city || null,
          region: visit.region || null,
          country: visit.country || null,
          latitude: visit.latitude ?? null,
          longitude: visit.longitude ?? null,
          network: visit.network || null,
          visitedAt: visit.visitedAt
        })),
        page,
        totalPages: Math.ceil(total / limit)
      });
    }

    const visitors = await SiteVisit.aggregate([
      { $match: { expiresAt } },
      {
        $lookup: {
          from: User.collection.name,
          localField: 'userId',
          foreignField: '_id',
          as: 'user'
        }
      },
      { $unwind: { path: '$user', preserveNullAndEmptyArrays: true } },
      {
        $set: {
          visitorKey: {
            $cond: [
              { $ne: ['$userId', null] },
              { $concat: ['user:', { $toString: '$userId' }] },
              { $concat: ['anonymous:', { $ifNull: ['$ipAddress', 'unknown'] }] }
            ]
          }
        }
      },
      { $sort: { visitedAt: -1 } },
      {
        $group: {
          _id: '$visitorKey',
          username: { $first: { $ifNull: ['$user.username', 'Anonymous'] } },
          ipAddress: { $first: '$ipAddress' },
          city: { $first: '$city' },
          region: { $first: '$region' },
          country: { $first: '$country' },
          network: { $first: '$network' },
          visitedAt: { $first: '$visitedAt' },
          visitCount: { $sum: 1 }
        }
      },
      { $sort: { visitedAt: -1 } },
      { $limit: 250 }
    ]);

    return NextResponse.json({
      success: true,
      visits: visitors.map((visit: any) => ({
        id: visit._id,
        username: visit.username,
        ipAddress: visit.ipAddress || 'Unavailable',
        location: [visit.city, visit.region, visit.country].filter(Boolean).join(', ') || 'Unavailable',
        city: visit.city || null,
        region: visit.region || null,
        country: visit.country || null,
        latitude: visit.latitude ?? null,
        longitude: visit.longitude ?? null,
        network: visit.network || null,
        visitedAt: visit.visitedAt,
        visitCount: visit.visitCount
      }))
    });
  } catch (error) {
    console.error('Admin visits fetch error:', error);
    return NextResponse.json({ error: 'Server error' }, { status: 500 });
  }
}
