import { NextRequest } from 'next/server';
import { connectDB } from '@/app/lib/mongodb';
import { getTokenFromRequest, verifyToken } from '@/app/lib/auth';
import User from '@/app/models/User';

export async function getChatUser(request: NextRequest) {
  const token = getTokenFromRequest(request);
  const payload = token ? verifyToken(token) : null;
  if (!payload) return null;

  await connectDB();
  return User.findById(payload.userId).select('_id username starredUserIds');
}