import { isIP } from 'node:net';
import { NextRequest, NextResponse } from 'next/server';
import { connectDB } from '@/app/lib/mongodb';
import { getTokenFromRequest, verifyToken } from '@/app/lib/auth';
import SiteVisit from '@/app/models/SiteVisit';
import User from '@/app/models/User';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

function readLocationHeader(value: string | null) {
  if (!value) return null;
  try {
    return decodeURIComponent(value).trim().slice(0, 100) || null;
  } catch {
    return value.trim().slice(0, 100) || null;
  }
}

export async function POST(request: NextRequest) {
  try {
    const headers = request.headers;
    const forwardedIp = headers.get('x-forwarded-for')?.split(',')[0]?.trim();
    const candidateIp = headers.get('cf-connecting-ip') || headers.get('x-real-ip') || forwardedIp || '';
    const ipAddress = isIP(candidateIp) ? candidateIp : null;
    const token = getTokenFromRequest(request);
    const payload = token ? verifyToken(token) : null;

    await connectDB();
    const user = payload ? await User.findById(payload.userId).select('_id') : null;

    await SiteVisit.create({
      ipAddress,
      city: readLocationHeader(headers.get('x-vercel-ip-city') || headers.get('cf-ipcity')),
      region: readLocationHeader(headers.get('x-vercel-ip-country-region')),
      country: readLocationHeader(headers.get('x-vercel-ip-country') || headers.get('cf-ipcountry')),
      userId: user?._id ?? null
    });

    return NextResponse.json({ success: true }, { status: 201 });
  } catch (error) {
    console.error('Visit logging error:', error);
    return NextResponse.json({ error: 'Unable to record visit' }, { status: 500 });
  }
}