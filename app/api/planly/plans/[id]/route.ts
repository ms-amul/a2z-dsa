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
 * GET /api/planly/plans/[id]
 * Get a specific plan with its details
 */
export async function GET(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const userId = await getAuthenticatedUser(request);
    if (!userId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const planId = params.id;
    
    await dbConnect();

    const plan = await Plan.findOne({ _id: planId, userId });
    if (!plan) {
      return NextResponse.json({ error: 'Plan not found' }, { status: 404 });
    }

    // Get plan days
    const planDays = await PlanDay.find({ planId }).sort({ dayNumber: 1 });
    
    // Get milestones
    const milestones = await Milestone.find({ planId }).sort({ targetDate: 1 });

    return NextResponse.json({ 
      plan: plan.toObject(),
      planDays,
      milestones
    });
  } catch (error: any) {
    console.error('Error fetching plan:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

/**
 * PATCH /api/planly/plans/[id]
 * Update a plan
 */
export async function PATCH(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const userId = await getAuthenticatedUser(request);
    if (!userId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const planId = params.id;
    const body = await request.json();
    
    await dbConnect();

    const updateData: any = {};
    
    // Allowed fields to update
    const allowedFields = ['name', 'description', 'objective', 'status', 'priority', 'strategy', 'availability', 'deadline'];
    for (const field of allowedFields) {
      if (body[field] !== undefined) {
        updateData[field] = body[field];
      }
    }

    const updatedPlan = await Plan.findOneAndUpdate(
      { _id: planId, userId },
      updateData,
      { new: true }
    );

    if (!updatedPlan) {
      return NextResponse.json({ error: 'Plan not found' }, { status: 404 });
    }

    return NextResponse.json({ plan: updatedPlan });
  } catch (error: any) {
    console.error('Error updating plan:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

/**
 * DELETE /api/planly/plans/[id]
 * Archive a plan (soft delete)
 */
export async function DELETE(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const userId = await getAuthenticatedUser(request);
    if (!userId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const planId = params.id;
    
    await dbConnect();

    // Soft delete - archive the plan
    const updatedPlan = await Plan.findOneAndUpdate(
      { _id: planId, userId },
      { status: 'archived' },
      { new: true }
    );

    if (!updatedPlan) {
      return NextResponse.json({ error: 'Plan not found' }, { status: 404 });
    }

    return NextResponse.json({ message: 'Plan archived', plan: updatedPlan });
  } catch (error: any) {
    console.error('Error archiving plan:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
