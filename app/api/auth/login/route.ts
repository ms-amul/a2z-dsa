import { NextRequest, NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import { connectDB } from '@/app/lib/mongodb';
import User from '@/app/models/User';
import { signToken } from '@/app/lib/auth';

export async function POST(req: NextRequest) {
  try {
    await connectDB();
    const { username, password } = await req.json();

    if (!username || !password) {
      return NextResponse.json(
        { success: false, error: 'Username and password are required' },
        { status: 400 }
      );
    }

    const lowerUsername = username.toLowerCase();

    const user = await User.findOne({ username: lowerUsername });
    if (!user) {
      return NextResponse.json(
        { success: false, error: 'Invalid credentials' },
        { status: 401 }
      );
    }

    const isValid = await bcrypt.compare(password, user.password);
    if (!isValid) {
      return NextResponse.json(
        { success: false, error: 'Invalid credentials' },
        { status: 401 }
      );
    }

    user.lastActive = new Date();
    await user.save();

    const token = signToken(user._id.toString());

    return NextResponse.json({
      success: true,
      user: {
        id: user._id.toString(),
        username: user.username,
        planlyAccess: user.planlyAccess || false, role: user.role || 'user'
      },
      token
    });
  } catch (error) {
    console.error('Login error:', error);
    return NextResponse.json(
      { success: false, error: 'Server error' },
      { status: 500 }
    );
  }
}
