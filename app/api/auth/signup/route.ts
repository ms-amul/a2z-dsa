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

    if (password.length < 6) {
      return NextResponse.json(
        { success: false, error: 'Password must be at least 6 characters' },
        { status: 400 }
      );
    }

    const lowerUsername = username.toLowerCase();

    const existingUser = await User.findOne({ username: lowerUsername });
    if (existingUser) {
      return NextResponse.json(
        { success: false, error: 'Username already taken' },
        { status: 400 }
      );
    }

    const hashedPassword = await bcrypt.hash(password, 10);

    const user = await User.create({
      username: lowerUsername,
      password: hashedPassword,
      lastActive: new Date()
    });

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
    console.error('Signup error:', error);
    return NextResponse.json(
      { success: false, error: 'Server error' },
      { status: 500 }
    );
  }
}
