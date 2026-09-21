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
import type { AIPlanImport } from '@/app/types/planly';

async function getAuthenticatedUser(request: NextRequest): Promise<string | null> {
  const token = getTokenFromRequest(request);
  if (!token) return null;
  
  const payload = verifyToken(token);
  return payload?.userId || null;
}

/**
 * POST /api/planly/import/confirm
 * Import a validated AI-generated plan into the database
 */
export async function POST(request: NextRequest) {
  try {
    const userId = await getAuthenticatedUser(request);
    if (!userId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await request.json();
    const aiData: AIPlanImport = body.data;

    await dbConnect();

    // Use MongoDB transaction for atomic import
    const importSession = await mongoose.startSession();
    importSession.startTransaction();

    try {
      // Create the plan
        const planData = {
          userId,
          name: aiData.plan.name,
          description: aiData.plan.objective || '',
          type: Array.isArray(aiData.plan.type) ? aiData.plan.type : (typeof aiData.plan.type === 'string' ? aiData.plan.type.split(',').map((s: string) => s.trim()) : ['Custom']),
          objective: aiData.plan.objective,
          status: 'active',
          priority: 'medium',
        startDate: new Date(aiData.plan.startDate),
        endDate: new Date(aiData.plan.endDate),
        timezone: aiData.plan.timezone || 'UTC',
        source: 'ai_generated' as const,
        aiMetadata: {
          provider: 'external',
          model: 'unknown',
          promptVersion: aiData.schemaVersion || '1.0',
          importedAt: new Date()
        },
        strategy: {
          intensity: aiData.plan.strategy?.intensity || 'balanced',
          adaptive: aiData.plan.strategy?.adaptive || false,
          missedDayStrategy: aiData.plan.strategy?.missedDayStrategy || 'move_forward',
          revisionStrategy: aiData.plan.strategy?.revisionStrategy || 'weekly',
          weekendStrategy: aiData.plan.strategy?.weekendStrategy || 'same'
        },
        availability: aiData.plan.availability || {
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
        deadline: aiData.plan.deadline
      };

      const createdPlans = await Plan.create([planData], { session: importSession, ordered: true });
      const plan = createdPlans[0];

      // Create milestones
      if (aiData.milestones && aiData.milestones.length > 0) {
        const milestoneDocs = aiData.milestones.map((m: any) => ({
          planId: plan._id,
          userId,
          title: m.title,
          description: m.description || '',
          targetDate: new Date(m.targetDate),
          status: m.status || 'upcoming',
          tasksRequired: m.tasksRequired || []
        }));
        await Milestone.create(milestoneDocs, { session: importSession, ordered: true });
      }

      // Create plan days and tasks
      for (const dayData of aiData.days) {
        const planDayData = {
          planId: plan._id,
          userId,
          date: new Date(dayData.date),
          dayNumber: dayData.dayNumber,
          status: dayData.isRestDay ? 'rest' : 'upcoming' as const,
          objective: (dayData as any).objective || (dayData.objectives && dayData.objectives[0]) || '',
          plannedMinutes: dayData.estimatedMinutes || 0,

          progress: 0,
          tasks: []
        };

        const createdDay = await PlanDay.create([planDayData], { session: importSession, ordered: true });
        const planDay = createdDay[0];

        // Create individual tasks
        if (dayData.tasks && dayData.tasks.length > 0) {
          const taskDocs = dayData.tasks.map((task: any) => ({
            planId: plan._id,
            planDayId: planDay._id,
            userId,
            type: task.type || 'study',
            title: task.title,
            description: task.description || '',
            questionId: task.questionId,
            conceptId: task.conceptId,
            priority: task.priority || 'medium',
            estimatedMinutes: task.estimatedMinutes || 30,
            status: 'todo' as const,
            scheduledDate: new Date(dayData.date),
            completionCriteria: task.completionCriteria || [],
            dependencies: task.dependencies || [],
            source: 'generated' as const
          }));
          
          const createdTasks = await Task.create(taskDocs, { session: importSession, ordered: true });
          
          // Update planDay with task references
          planDay.tasks = createdTasks.map((t: any) => ({
            _id: t._id,
            id: t.id || t._id.toString(),
            type: t.type,
            title: t.title,
            description: t.description,
            questionId: t.questionId,
            conceptId: t.conceptId,
            priority: t.priority,
            estimatedMinutes: t.estimatedMinutes,
            status: t.status,
            scheduledDate: t.scheduledDate,
            completionCriteria: t.completionCriteria,
            dependencies: t.dependencies,
            source: t.source
          }));
          await planDay.save({ session: importSession });
        }
      }

      // Update user progress
      await UserProgress.findOneAndUpdate(
        { userId },
        { 
          $inc: { totalPlansCreated: 1 },
          $setOnInsert: { userId, xp: 0, level: 1, achievements: [] }
        },
        { upsert: true, session: importSession }
      );

      // Create execution event
      await ExecutionEvent.create([{
        userId,
        planId: plan._id,
        type: 'plan_started',
        timestamp: new Date()
      }], { session: importSession, ordered: true });

      await importSession.commitTransaction();

      // Fetch the complete plan with all relations
      const planDays = await PlanDay.find({ planId: plan._id }).sort({ dayNumber: 1 });
      const milestones = await Milestone.find({ planId: plan._id }).sort({ targetDate: 1 });

      return NextResponse.json({ 
        plan: { ...plan.toObject(), planDays, milestones },
        message: 'Plan imported successfully'
      });

    } catch (error) {
      await importSession.abortTransaction();
      throw error;
    } finally {
      importSession.endSession();
    }

  } catch (error: any) {
    console.error('Import confirmation error:', error);
    return NextResponse.json({ 
      error: error.message || 'Import failed' 
    }, { status: 500 });
  }
}
