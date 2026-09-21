import { NextRequest, NextResponse } from 'next/server';
import { getTokenFromRequest, verifyToken } from '@/app/lib/auth';
import dbConnect from '@/app/lib/mongodb';
import Plan from '@/app/models/Plan';
import PlanDay from '@/app/models/PlanDay';
import Task from '@/app/models/Task';
import Milestone from '@/app/models/Milestone';
import UserProgress from '@/app/models/UserProgress';
import ExecutionEvent from '@/app/models/ExecutionEvent';
import mongoose from 'mongoose';

async function getAuthenticatedUser(request: NextRequest): Promise<string | null> {
  const token = getTokenFromRequest(request);
  if (!token) return null;
  
  const payload = verifyToken(token);
  return payload?.userId || null;
}

/**
 * GET /api/planly/plans
 * Get all plans for the authenticated user
 */
export async function GET(request: NextRequest) {
  try {
    const userId = await getAuthenticatedUser(request);
    if (!userId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    await dbConnect();

    const { searchParams } = new URL(request.url);
    const status = searchParams.get('status');

    let query: any = { userId };
    if (status && status !== 'all') {
      query.status = status;
    }

    const plans = await Plan.find(query).sort({ createdAt: -1 });

    // Get statistics for each plan
    const plansWithStats = await Promise.all(
      plans.map(async (plan: any) => {
        const totalTasks = await Task.countDocuments({ planId: plan._id });
        const completedTasks = await Task.countDocuments({ planId: plan._id, status: 'completed' });
        
        return {
          ...plan.toObject(),
          statistics: {
            ...plan.statistics,
            totalTasks,
            completedTasks,
            completionRate: totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0
          }
        };
      })
    );

    return NextResponse.json({ plans: plansWithStats });
  } catch (error: any) {
    console.error('Error fetching plans:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

/**
 * POST /api/planly/plans
 * Create a new plan
 */
export async function POST(request: NextRequest) {
  try {
    const userId = await getAuthenticatedUser(request);
    if (!userId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    await dbConnect();

    const body = await request.json();

    // Create plan with transaction
    const planSession = await mongoose.startSession();
    planSession.startTransaction();

    try {
      const planData = {
        userId,
        name: body.name,
        description: body.description || '',
        type: body.types || (body.type ? [body.type] : ['Custom']),
        objective: body.objective,
        status: body.status || 'active',
        priority: body.priority || 'medium',
        startDate: new Date(body.startDate),
        endDate: new Date(body.endDate),
        timezone: body.timezone || 'UTC',
        source: body.source || 'manual',
        aiMetadata: body.aiMetadata,
        strategy: {
          intensity: body.strategy?.intensity || 'balanced',
          adaptive: body.strategy?.adaptive || false,
          missedDayStrategy: body.strategy?.missedDayStrategy || 'move_forward',
          revisionStrategy: body.strategy?.revisionStrategy || 'weekly',
          weekendStrategy: body.strategy?.weekendStrategy || 'same'
        },
        availability: body.availability || {
          weeklySchedule: {
            monday: { available: true, targetMinutes: 90 },
            tuesday: { available: true, targetMinutes: 90 },
            wednesday: { available: true, targetMinutes: 90 },
            thursday: { available: true, targetMinutes: 90 },
            friday: { available: true, targetMinutes: 90 },
            saturday: { available: true, targetMinutes: 120 },
            sunday: { available: true, targetMinutes: 120 }
          }
        },
        deadline: body.deadline
      };

      const plan = await Plan.create([planData], { session: planSession });
      const createdPlan = plan[0];

      // Update user progress
      await UserProgress.findOneAndUpdate(
        { userId },
        { 
          $inc: { totalPlansCreated: 1 },
          $setOnInsert: { userId, xp: 0, level: 1 }
        },
        { upsert: true, session: planSession }
      );

      // Create execution event
      await ExecutionEvent.create([{
        userId,
        planId: createdPlan._id,
        type: 'plan_started',
        timestamp: new Date()
      }], { session: planSession });

      await planSession.commitTransaction();

      return NextResponse.json({ plan: createdPlan }, { status: 201 });
    } catch (error) {
      await planSession.abortTransaction();
      throw error;
    } finally {
      planSession.endSession();
    }
  } catch (error: any) {
    console.error('Error creating plan:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
