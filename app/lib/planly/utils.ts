import { AIPlanImportSchema } from './validator';
import type { ValidationResult, AIPlanImport } from '@/app/types/planly';

/**
 * Load and parse the A2Z DSA question bank
 */
export async function loadA2ZQuestionBank(): Promise<any[]> {
  try {
    const response = await fetch('/a2z.json');
    if (!response.ok) {
      throw new Error('Failed to load a2z.json');
    }
    return await response.json();
  } catch (error) {
    console.error('Error loading A2Z question bank:', error);
    return [];
  }
}

/**
 * Extract all valid question IDs from the A2Z sheet
 */
export function extractQuestionIds(a2zData: any[]): Set<string> {
  const questionIds = new Set<string>();
  
  function traverse(node: any) {
    if (!node) return;
    
    if (Array.isArray(node)) {
      node.forEach(traverse);
    } else if (typeof node === 'object') {
      if (node.id && typeof node.id === 'string') {
        questionIds.add(node.id);
      }
      // Traverse nested structures (step_title, sub_steps, topics)
      Object.values(node).forEach(traverse);
    }
  }
  
  traverse(a2zData);
  return questionIds;
}

/**
 * Validate AI-generated plan JSON
 */
export async function validateAIPlan(
  jsonContent: string,
  a2zQuestionIds?: Set<string>
): Promise<ValidationResult> {
  const errors: string[] = [];
  const warnings: string[] = [];
  
  // Step 1: Parse JSON
  let parsedData: any;
  try {
    parsedData = JSON.parse(jsonContent);
  } catch (e: any) {
    return {
      valid: false,
      errors: [`Invalid JSON: ${e.message}`],
      warnings: []
    };
  }
  
  // Step 2: Zod schema validation
  try {
    AIPlanImportSchema.parse(parsedData);
  } catch (e: any) {
    if (e.errors) {
      e.errors.forEach((err: any) => {
        errors.push(`${err.path.join('.')}: ${err.message}`);
      });
    } else {
      errors.push(e.message);
    }
  }
  
  // If schema validation failed critically, return early
  if (errors.length > 5) {
    return {
      valid: false,
      errors,
      warnings
    };
  }
  
  // Step 3: Custom validations
  const data = parsedData as AIPlanImport;
  
  // Check date consistency
  const startDate = new Date(data.plan.startDate);
  const endDate = new Date(data.plan.endDate);
  if (startDate >= endDate) {
    errors.push('Start date must be before end date');
  }
  
  // Check day count matches duration
  const expectedDays = Math.ceil((endDate.getTime() - startDate.getTime()) / (1000 * 60 * 60 * 24)) + 1;
  if (data.days.length !== expectedDays) {
    warnings.push(`Expected ${expectedDays} days but got ${data.days.length} days`);
  }
  
  // Check for duplicate task IDs
  const allTaskIds = new Set<string>();
  const duplicateTaskIds = new Set<string>();
  data.days.forEach((day, dayIndex) => {
    day.tasks.forEach(task => {
      if (allTaskIds.has(task.id)) {
        duplicateTaskIds.add(task.id);
      } else {
        allTaskIds.add(task.id);
      }
    });
  });
  
  if (duplicateTaskIds.size > 0) {
    errors.push(`Duplicate task IDs found: ${Array.from(duplicateTaskIds).join(', ')}`);
  }
  
  // Check for duplicate day numbers
  const dayNumbers = data.days.map(d => d.dayNumber);
  const uniqueDayNumbers = new Set(dayNumbers);
  if (dayNumbers.length !== uniqueDayNumbers.size) {
    errors.push('Duplicate day numbers found');
  }
  
  // Validate question IDs against A2Z sheet if provided
  if (a2zQuestionIds && a2zQuestionIds.size > 0) {
    const invalidQuestionIds: string[] = [];
    data.days.forEach(day => {
      day.tasks.forEach(task => {
        if (task.questionId && !a2zQuestionIds.has(task.questionId)) {
          invalidQuestionIds.push(task.questionId!);
        }
      });
    });
    
    if (invalidQuestionIds.length > 0) {
      errors.push(`Invalid question IDs not found in A2Z sheet: ${invalidQuestionIds.slice(0, 10).join(', ')}${invalidQuestionIds.length > 10 ? '...' : ''}`);
    }
  }
  
  // Check estimated minutes per day
  data.days.forEach((day, index) => {
    if (day.estimatedMinutes > 480) {
      warnings.push(`Day ${day.dayNumber}: Estimated minutes (${day.estimatedMinutes}) exceeds 8 hours`);
    }
    if (day.estimatedMinutes < 0) {
      errors.push(`Day ${day.dayNumber}: Negative estimated minutes`);
    }
  });
  
  // Calculate summary
  const totalTasks = data.days.reduce((sum, day) => sum + day.tasks.length, 0);
  const totalMinutes = data.days.reduce((sum, day) => sum + day.estimatedMinutes, 0);
  
  // Early return if critical errors
  if (errors.length > 0) {
    return {
      valid: false,
      errors,
      warnings
    };
  }
  
  return {
    valid: true,
    errors: [],
    warnings,
    summary: {
      totalDays: data.days.length,
      totalTasks,
      totalMilestones: data.milestones?.length || 0,
      estimatedHours: Math.round(totalMinutes / 60)
    }
  };
}

/**
 * Generate a stable task ID
 */
export function generateTaskId(dayNumber: number, taskIndex: number): string {
  return `d${dayNumber}-t${taskIndex}`;
}

/**
 * Format date for plan display
 */
export function formatDate(date: Date | string): string {
  const d = typeof date === 'string' ? new Date(date) : date;
  return d.toLocaleDateString('en-US', {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric'
  });
}

/**
 * Get relative time description
 */
export function getRelativeTime(date: Date | string): string {
  const d = typeof date === 'string' ? new Date(date) : date;
  const now = new Date();
  const diffMs = d.getTime() - now.getTime();
  const diffDays = Math.ceil(diffMs / (1000 * 60 * 60 * 24));
  
  if (diffDays < 0) {
    return `${Math.abs(diffDays)} days ago`;
  } else if (diffDays === 0) {
    return 'Today';
  } else if (diffDays === 1) {
    return 'Tomorrow';
  } else if (diffDays <= 7) {
    return `In ${diffDays} days`;
  } else {
    return formatDate(d);
  }
}
