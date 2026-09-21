import { NextRequest, NextResponse } from 'next/server';
import { getTokenFromRequest, verifyToken } from '@/app/lib/auth';
import dbConnect from '@/app/lib/mongodb';
import PlanDay from '@/app/models/PlanDay';
import Task from '@/app/models/Task';
import ExecutionEvent from '@/app/models/ExecutionEvent';
import UserProgress from '@/app/models/UserProgress';

export const dynamic = 'force-dynamic';

async function getAuthenticatedUser(request: NextRequest): Promise<string | null> {
  const token = getTokenFromRequest(request);
  if (!token) return null;
  
  const payload = verifyToken(token);
  return payload?.userId || null;
}

/**
 * GET /api/planly/analytics
 * Get comprehensive analytics for a plan or user
 */
export async function GET(request: NextRequest) {
  try {
    const userId = await getAuthenticatedUser(request);
    if (!userId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    await dbConnect();

    const { searchParams } = new URL(request.url);
    const planId = searchParams.get('planId');
    const range = searchParams.get('range') || '7d';

    const now = new Date();
    let startDate = new Date();
    if (range === '7d') {
      startDate.setDate(now.getDate() - 7);
    } else if (range === '30d') {
      startDate.setDate(now.getDate() - 30);
    } else {
      startDate = new Date(2020, 0, 1);
    }

    const events = await ExecutionEvent.find({
      userId,
      timestamp: { $gte: startDate, $lte: now }
    }).sort({ timestamp: 1 });

    const taskQuery = planId ? { planId, userId } : { userId };
    const tasks = await Task.find(taskQuery);
    
    const totalTasks = tasks.length;
    const completedTasks = tasks.filter(t => t.status === 'completed').length;
    const completionRate = totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0;

    const userProgress = await UserProgress.findOne({ userId });

    const dailyStats = [];
    for (let i = 6; i >= 0; i--) {
      const dayDate = new Date(now);
      dayDate.setDate(dayDate.getDate() - i);
      const dayStr = dayDate.toISOString().split('T')[0];
      
      const dayStart = new Date(dayDate.setHours(0, 0, 0, 0));
      const dayEnd = new Date(dayDate.setHours(23, 59, 59, 999));
      
      const dayEvents = events.filter(e => {
        const eventDate = new Date(e.timestamp);
        return eventDate >= dayStart && eventDate <= dayEnd;
      });
      
      const dayTasksCompleted = dayEvents.filter(e => e.type === 'task_completed').length;
      
      dailyStats.push({
        date: dayStr,
        tasksCompleted: dayTasksCompleted
      });
    }

    const activityByType = events.reduce((acc, event) => {
      acc[event.type] = (acc[event.type] || 0) + 1;
      return acc;
    }, {} as Record<string, number>);

    return NextResponse.json({
      summary: {
        totalTasks,
        completedTasks,
        completionRate,
        currentStreak: userProgress?.currentStreak || 0,
        longestStreak: userProgress?.longestStreak || 0,
        level: userProgress?.level || 1,
        xp: userProgress?.xp || 0,
        nextLevelXp: ((userProgress?.level || 1) * 100)
      },
      dailyStats,
      activityByType
    });

  } catch (error: any) {
    console.error('Error fetching analytics:', error);
    return NextResponse.json({ 
      error: error.message || 'Failed to fetch analytics' 
    }, { status: 500 });
  }
}
