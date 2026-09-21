import { NextRequest, NextResponse } from 'next/server';
import { getTokenFromRequest, verifyToken } from '@/app/lib/auth';
import dbConnect from '@/app/lib/mongodb';
import { AIPlanImportSchema } from '@/app/lib/planly/validator';
import type { AIPlanImport } from '@/app/types/planly';

async function getAuthenticatedUser(request: NextRequest): Promise<string | null> {
  const token = getTokenFromRequest(request);
  if (!token) return null;
  
  const payload = verifyToken(token);
  return payload?.userId || null;
}

/**
 * POST /api/planly/import
 * Validate and import an AI-generated plan
 */
export async function POST(request: NextRequest) {
  try {
    const userId = await getAuthenticatedUser(request);
    if (!userId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await request.json();

    // Client-side validation first
    const validationResult = AIPlanImportSchema.safeParse(body);
    if (!validationResult.success) {
      const errors = validationResult.error.issues.map(e => ({
        path: e.path.join('.'),
        message: e.message
      }));
      return NextResponse.json({ 
        valid: false, 
        errors,
        message: 'Validation failed'
      }, { status: 400 });
    }

    const aiData: AIPlanImport = validationResult.data;

    // Connect to database
    await dbConnect();

    // Note: Removed a2z.json question ID validation as it prevents importing Planly plans with custom question IDs.

    // Check for duplicate task IDs
    const allTaskIds: string[] = [];
    for (const day of aiData.days) {
      for (const task of day.tasks) {
        if (allTaskIds.includes(task.id)) {
          return NextResponse.json({
            valid: false,
            errors: [{ path: `task.${task.id}`, message: `Duplicate task ID: ${task.id}` }]
          }, { status: 400 });
        }
        allTaskIds.push(task.id);
      }
    }

    // Validate dates
    const startDate = new Date(aiData.plan.startDate);
    const endDate = new Date(aiData.plan.endDate);
    if (isNaN(startDate.getTime()) || isNaN(endDate.getTime())) {
      return NextResponse.json({
        valid: false,
        errors: [{ path: 'plan.dates', message: 'Invalid date format' }]
      }, { status: 400 });
    }

    if (startDate > endDate) {
      return NextResponse.json({
        valid: false,
        errors: [{ path: 'plan.dates', message: 'Start date must be before end date' }]
      }, { status: 400 });
    }

    // Validate daily workload limits
    for (const day of aiData.days) {
      const totalMinutes = day.tasks.reduce((sum, t) => sum + (t.estimatedMinutes || 0), 0);
      if (totalMinutes > 480) { // Max 8 hours per day
        return NextResponse.json({
          valid: false,
          errors: [{ 
            path: `day.${day.dayNumber}`, 
            message: `Day ${day.dayNumber} exceeds maximum workload (${totalMinutes} minutes)` 
          }]
        }, { status: 400 });
      }
    }

    return NextResponse.json({
      valid: true,
      summary: {
        totalDays: aiData.days.length,
        totalTasks: allTaskIds.length,
        totalMilestones: aiData.milestones.length,
        estimatedHours: Math.round(aiData.days.reduce((sum, d) => sum + d.estimatedMinutes, 0) / 60)
      }
    });

  } catch (error: any) {
    console.error('Import validation error:', error);
    return NextResponse.json({ 
      valid: false, 
      errors: [{ path: 'server', message: error.message || 'Validation failed' }] 
    }, { status: 500 });
  }
}
