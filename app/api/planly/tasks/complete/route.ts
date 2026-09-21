import { NextRequest, NextResponse } from 'next/server';
import { getTokenFromRequest, verifyToken } from '@/app/lib/auth';
import dbConnect from '@/app/lib/mongodb';
import Task from '@/app/models/Task';
import PlanDay from '@/app/models/PlanDay';
import Plan from '@/app/models/Plan';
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
 * POST /api/planly/tasks/complete
 * Mark a task as complete and award XP
 */
export async function POST(request: NextRequest) {
  try {
    const userId = await getAuthenticatedUser(request);
    if (!userId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await request.json();
    const { taskId, actualMinutes } = body;

    if (!taskId) {
      return NextResponse.json({ error: 'Task ID required' }, { status: 400 });
    }

    await dbConnect();

    const taskSession = await mongoose.startSession();
    taskSession.startTransaction();

    try {
      // Find the task
      const task = await Task.findOne({ _id: taskId, userId });
      if (!task) {
        return NextResponse.json({ error: 'Task not found' }, { status: 404 });
      }

      // Check if already completed (idempotency)
      if (task.status === 'completed') {
        return NextResponse.json({ 
          message: 'Task already completed', 
          task: task.toObject() 
        });
      }

      // Update task status
      task.status = 'completed';
      task.completedAt = new Date();
      await task.save({ session: taskSession });

      // Update plan day progress
      const planDay = await PlanDay.findOne({ _id: task.planDayId, userId });
      if (planDay) {


        
        // Sync the embedded task status in PlanDay.tasks array
        const embeddedTaskIdx = (planDay.tasks as any[]).findIndex(
          (t: any) => t.id === task.id || String(t._id) === String(task._id)
        );
        if (embeddedTaskIdx !== -1) {
          planDay.tasks[embeddedTaskIdx].status = 'completed';

          planDay.tasks[embeddedTaskIdx].completedAt = new Date();
        }
        
        // Recalculate progress
        const allTasks = await Task.find({ planDayId: planDay._id });
        const completedCount = allTasks.filter(t => t.status === 'completed').length + 1; // +1 for current
        const totalCount = allTasks.length;
        planDay.progress = totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0;
        
        if (planDay.progress === 100 && planDay.status !== 'completed') {
          planDay.status = 'completed';
        } else if (completedCount > 0 && planDay.status === 'upcoming') {
          planDay.status = 'partial';
        }
        
        await planDay.save({ session: taskSession });
      }

      // Calculate XP reward
      let xpReward = 10; // Base XP for completing a task
      
      // Bonus for hard problems
      if (task.priority === 'high') {
        xpReward += 15;
      }
      
      // Bonus for focus time (capped at 30 XP per session)
      if (actualMinutes && actualMinutes > 0) {
        const focusBonus = Math.min(Math.floor(actualMinutes / 10), 30);
        xpReward += focusBonus;
      }

      // Update user progress with XP
      const userProgress = await UserProgress.findOneAndUpdate(
        { userId },
        { 
          $inc: { 
            xp: xpReward,
            totalTasksCompleted: 1,
            totalFocusMinutes: actualMinutes || 0
          }
        },
        { upsert: true, new: true, session: taskSession }
      );

      // Create execution event
      await ExecutionEvent.create([{
        userId,
        planId: task.planId,
        taskId: task._id,
        type: 'task_completed',
        metadata: {
          xpAwarded: xpReward,
          actualMinutes: actualMinutes || 0
        },
        timestamp: new Date()
      }], { session: taskSession, ordered: true });

      // Check for level up
      const previousLevel = userProgress.level;
      const newLevel = Math.floor(userProgress.xp / 100) + 1;
      
      let levelUp = false;
      if (newLevel > previousLevel) {
        userProgress.level = newLevel;
        await userProgress.save({ session: taskSession });
        levelUp = true;

        // Create level up event
        await ExecutionEvent.create([{
          userId,
          planId: task.planId,
          type: 'level_up',
          metadata: {
            newLevel,
            previousLevel
          },
          timestamp: new Date()
        }], { session: taskSession, ordered: true });
      }

      await taskSession.commitTransaction();

      return NextResponse.json({
        success: true,
        task: task.toObject(),
        xpAwarded: xpReward,
        levelUp,
        currentLevel: userProgress.level,
        currentXp: userProgress.xp
      });

    } catch (error) {
      await taskSession.abortTransaction();
      throw error;
    } finally {
      taskSession.endSession();
    }

  } catch (error: any) {
    console.error('Error completing task:', error);
    return NextResponse.json({ 
      error: error.message || 'Failed to complete task' 
    }, { status: 500 });
  }
}
