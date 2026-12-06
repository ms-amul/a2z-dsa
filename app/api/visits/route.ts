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

function readCoordinate(value: string | null) {
  if (!value) return null;
  const coordinate = Number(value);
  return Number.isFinite(coordinate) ? coordinate : null;
}

async function lookupOrganization(ipAddress: string | null) {
  if (!ipAddress) return { organization: null, lookupAt: null };
  const lookupAt = new Date();
  try {
    const url = new URL(`https://api.ipinfo.io/lite/${encodeURIComponent(ipAddress)}`);
    if (process.env.IPINFO_TOKEN) url.searchParams.set('token', process.env.IPINFO_TOKEN);
    const response = await fetch(url, { cache: 'no-store', signal: AbortSignal.timeout(1500) });
    if (!response.ok) return { organization: null, lookupAt };
    const data = await response.json() as { as_name?: unknown };
    return { organization: typeof data.as_name === 'string' ? data.as_name.slice(0, 200) : null, lookupAt };
  } catch {
    return { organization: null, lookupAt };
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
    const user = payload ? await User.findByIdAndUpdate(
      payload.userId,
      { lastActive: new Date() },
      { new: true, select: '_id' }
    ) : null;

    const now = new Date();
    const cachedGeo = ipAddress ? await SiteVisit.findOne({
      ipAddress,
      expiresAt: { $gt: now },
      'network.organizationLookupAt': { $gt: new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000) }
    }).sort({ visitedAt: -1 }).select('network.organization network.organizationLookupAt').lean() as {
      network?: { organization?: string | null; organizationLookupAt?: Date | null };
    } | null : null;
    const geo = cachedGeo
      ? { organization: cachedGeo.network?.organization ?? null, lookupAt: cachedGeo.network?.organizationLookupAt ?? now }
      : await lookupOrganization(ipAddress);

    const visit = await SiteVisit.create({
      ipAddress,
      city: readLocationHeader(headers.get('x-vercel-ip-city') || headers.get('cf-ipcity')),
      region: readLocationHeader(headers.get('x-vercel-ip-country-region')),
      country: readLocationHeader(headers.get('x-vercel-ip-country') || headers.get('cf-ipcountry')),
      latitude: readCoordinate(headers.get('x-vercel-ip-latitude')),
      longitude: readCoordinate(headers.get('x-vercel-ip-longitude')),
      network: {
        organization: geo.organization,
        organizationLookupAt: geo.lookupAt,
        forwardedFor: readHeader(headers.get('x-forwarded-for'), 500),
        edgeProvider: headers.has('cf-ray') ? 'Cloudflare' : headers.has('x-vercel-id') ? 'Vercel' : headers.has('via') ? 'Proxy' : null,
        edgeId: readHeader(headers.get('cf-ray') || headers.get('x-vercel-id')),
        host: readHeader(headers.get('x-forwarded-host') || headers.get('host')),
        protocol: readProtocol(request),
        userAgent: readHeader(headers.get('user-agent')),
        browserHints: readHeader(headers.get('sec-ch-ua')),
        platform: readHeader(headers.get('sec-ch-ua-platform')?.replace(/"/g, '')),
        mobile: readHeader(headers.get('sec-ch-ua-mobile')),
        language: readHeader(headers.get('accept-language')),
        referrer: readReferrer(headers.get('referer'))
      },
      userId: user?._id ?? null
    });

    const visitorFilter = user?._id
      ? { userId: user._id }
      : { userId: null, ipAddress };
    const visitsToRemove = await SiteVisit.find(visitorFilter)
      .sort({ visitedAt: -1, _id: -1 })
      .skip(10)
      .select('_id')
      .lean();

    if (visitsToRemove.length) {
      await SiteVisit.deleteMany({ _id: { $in: visitsToRemove.map(item => item._id) } });
    }

    return NextResponse.json({ success: true, visitId: visit._id.toString() }, { status: 201 });
  } catch (error) {
    console.error('Visit logging error:', error);
    return NextResponse.json({ error: 'Unable to record visit' }, { status: 500 });
  }
}

function readHeader(value: string | null | undefined, maxLength = 300) {
  return value?.replace(/[\r\n]/g, ' ').trim().slice(0, maxLength) || null;
}

function readReferrer(value: string | null) {
  if (!value) return null;
  try {
    const referrer = new URL(value);
    return `${referrer.origin}${referrer.pathname}`.slice(0, 300);
  } catch {
    return null;
  }
}

function readProtocol(request: NextRequest) {
  const forwardedProtocol = request.headers.get('x-forwarded-proto')?.split(',')[0]?.trim();
  if (forwardedProtocol === 'http' || forwardedProtocol === 'https') return forwardedProtocol;

  try {
    const visitor = JSON.parse(request.headers.get('cf-visitor') || '{}');
    if (visitor.scheme === 'http' || visitor.scheme === 'https') return visitor.scheme;
  } catch {
    return request.nextUrl.protocol.replace(':', '') || null;
  }

  return request.nextUrl.protocol.replace(':', '') || null;
}
