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

export async function POST(request: NextRequest) {
  try {
    const userId = await getAuthenticatedUser(request);
    if (!userId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await request.json();
    const { taskId, planId } = body;
    
    await dbConnect();

    const taskSession = await mongoose.startSession();
    taskSession.startTransaction();

    try {
      const updatedTask = await Task.findOneAndUpdate(
        { _id: taskId, userId, planId },
        { 
          status: 'completed',

          completedAt: new Date()
        },
        { new: true, session: taskSession }
      );

      if (!updatedTask) {
        await taskSession.abortTransaction();
        return NextResponse.json({ error: 'Task not found' }, { status: 404 });
      }

      const planDay = await PlanDay.findOne({ planId, 'tasks.id': updatedTask.id }).session(taskSession);

      if (planDay) {
        const taskInDay = planDay.tasks.find((t: any) => t.id === updatedTask.id);
        if (taskInDay) {
          taskInDay.status = 'completed';

          taskInDay.completedAt = new Date();
          await planDay.save({ session: taskSession });
        }
      }

      const totalTasks = await Task.countDocuments({ planId, userId });
      const completedTasks = await Task.countDocuments({ planId, userId, status: 'completed' });
      
      await Plan.findByIdAndUpdate(
        planId,
        {
          'statistics.totalTasks': totalTasks,
          'statistics.completedTasks': completedTasks,
          'statistics.completionRate': totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0
        },
        { session: taskSession }
      );

      const xpEarned = 10;
      await UserProgress.findOneAndUpdate(
        { userId },
        { $inc: { xp: xpEarned, totalTasksCompleted: 1 } },
        { upsert: true, session: taskSession }
      );

      await ExecutionEvent.create([{
        userId,
        planId,
        taskId: updatedTask._id,
        type: 'task_completed',
        metadata: { xpEarned },
        timestamp: new Date()
      }], { session: taskSession });

      await taskSession.commitTransaction();

      return NextResponse.json({ success: true, task: updatedTask, xpEarned });
    } catch (error) {
      await taskSession.abortTransaction();
      throw error;
    } finally {
      taskSession.endSession();
    }
  } catch (error: any) {
    console.error('Error completing task:', error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
