// Planly Types

export type PlanType = 'DSA' | 'System Design' | 'Development' | 'Certification' | 'Interview' | 'Exam' | 'Project' | 'Fitness' | 'Custom';
export type PlanStatus = 'active' | 'paused' | 'archived' | 'completed';
export type PlanPriority = 'low' | 'medium' | 'high';
export type Intensity = 'sustainable' | 'balanced' | 'aggressive' | 'extreme';
export type MissedDayStrategy = 'move_forward' | 'redistribute' | 'use_buffer' | 'reduce_workload' | 'manual';
export type RevisionStrategy = 'none' | 'weekly' | 'biweekly' | 'after_each_topic';
export type WeekendStrategy = 'same' | 'reduced' | 'heavy_practice' | 'revision' | 'flexible';
export type TaskType = 'theory' | 'problem' | 'revision' | 'mock' | 'buffer' | 'custom' | 'adhoc';
export type TaskStatus = 'todo' | 'in_progress' | 'completed' | 'skipped' | 'overdue';
export type DayStatus = 'upcoming' | 'active' | 'completed' | 'partial' | 'missed' | 'rest';
export type MilestoneStatus = 'upcoming' | 'in_progress' | 'completed' | 'missed';
export type ObligationCategory = 'work' | 'college' | 'gym' | 'family' | 'commute' | 'sleep' | 'other_plan' | 'personal' | 'other';
export type ObligationRecurrence = 'daily' | 'weekdays' | 'weekends' | 'custom';

export interface WeeklyScheduleDay {
  available: boolean;
  targetMinutes: number;
  minMinutes?: number;
  maxMinutes?: number;
}

export interface WeeklySchedule {
  monday: WeeklyScheduleDay;
  tuesday: WeeklyScheduleDay;
  wednesday: WeeklyScheduleDay;
  thursday: WeeklyScheduleDay;
  friday: WeeklyScheduleDay;
  saturday: WeeklyScheduleDay;
  sunday: WeeklyScheduleDay;
}

export interface PlanStrategy {
  intensity: Intensity;
  adaptive: boolean;
  missedDayStrategy: MissedDayStrategy;
  revisionStrategy: RevisionStrategy;
  weekendStrategy: WeekendStrategy;
}

export interface PlanDeadline {
  isHardDeadline: boolean;
  deadlineDate?: Date;
  deadlineTime?: string;
  eventName?: string;
}

export interface PlanStatistics {
  totalTasks: number;
  completedTasks: number;
  completionRate: number;
  currentStreak: number;
  longestStreak: number;
  totalFocusMinutes: number;
}

export interface PlanTask {
  id: string;
  type: TaskType;
  title: string;
  description?: string;
  questionId?: string;
  conceptId?: string;
  priority: 'low' | 'medium' | 'high' | 'critical';
  estimatedMinutes: number;

  status: TaskStatus;
  scheduledDate?: Date;
  completedAt?: Date;
  completionCriteria?: string[];
  dependencies?: string[];
  source?: 'generated' | 'adhoc' | 'imported';
  metadata?: any;
  notes?: string;
}

export interface PlanDay {
  _id?: string;
  planId: string;
  userId: string;
  date: Date;
  dayNumber: number;
  status: DayStatus;
  objective?: string;
  plannedMinutes: number;

  progress: number;
  tasks: PlanTask[];
  isRestDay: boolean;
}

export interface Plan {
  _id?: string;
  userId: string;
  name: string;
  description?: string;
  type: PlanType;
  objective: string;
  status: PlanStatus;
  priority: PlanPriority;
  startDate: Date;
  endDate: Date;
  timezone: string;
  source: 'manual' | 'ai_generated' | 'imported';
  aiMetadata?: {
    provider?: string;
    model?: string;
    promptVersion?: string;
    schemaVersion?: string;
    importedAt?: Date;
  };
  strategy: PlanStrategy;
  availability: {
    weeklySchedule: WeeklySchedule;
  };
  statistics: PlanStatistics;
  deadline?: PlanDeadline;
  createdAt?: Date;
  updatedAt?: Date;
}

export interface Milestone {
  _id?: string;
  planId: string;
  userId: string;
  title: string;
  description?: string;
  targetDate: Date;
  completedAt?: Date;
  status: MilestoneStatus;
  tasksRequired?: string[];
  createdAt?: Date;
  updatedAt?: Date;
}

export interface Task {
  _id?: string;
  planId: string;
  planDayId: string;
  userId: string;
  type: TaskType;
  title: string;
  description?: string;
  questionId?: string;
  conceptId?: string;
  priority: 'low' | 'medium' | 'high' | 'critical';
  estimatedMinutes: number;

  status: TaskStatus;
  scheduledDate: Date;
  completedAt?: Date;
  completionCriteria?: string[];
  dependencies?: string[];
  source?: 'generated' | 'adhoc' | 'imported';
  metadata?: any;
  notes?: string;
  createdAt?: Date;
  updatedAt?: Date;
}

export interface Obligation {
  _id?: string;
  userId: string;
  title: string;
  recurrence: ObligationRecurrence;
  daysOfWeek: number[];
  startTime: string;
  endTime: string;
  category: ObligationCategory;
  active: boolean;
  createdAt?: Date;
  updatedAt?: Date;
}

export interface UserProgress {
  _id?: string;
  userId: string;
  xp: number;
  level: number;
  currentStreak: number;
  longestStreak: number;
  lastQualifyingDate?: Date;
  streakHistory?: Array<{
    startDate: Date;
    endDate: Date;
    days: number;
  }>;
  totalFocusMinutes: number;
  totalTasksCompleted: number;
  totalPlansCreated: number;
  totalPlansCompleted: number;
  achievements?: Array<{
    id: string;
    earnedAt: Date;
  }>;
  createdAt?: Date;
  updatedAt?: Date;
}

export interface ExecutionEvent {
  _id?: string;
  userId: string;
  planId: string;
  taskId?: string;
  type: 
    | 'task_started'
    | 'task_completed'
    | 'task_skipped'
    | 'focus_started'
    | 'focus_completed'
    | 'plan_started'
    | 'milestone_completed'
    | 'streak_earned'
    | 'adhoc_added'
    | 'day_completed'
    | 'day_missed';
  metadata?: any;
  timestamp?: Date;
}

// AI Import Types
export interface AIPlanImport {
  schemaVersion: string;
  plan: {
    name: string;
    objective: string;
    type: string;
    startDate: string;
    endDate: string;
    timezone: string;
    strategy: {
      intensity: string;
      adaptive: boolean;
      missedDayStrategy: string;
      revisionStrategy: string;
      weekendStrategy?: string;
    };
    availability?: any;
    deadline?: any;
  };
  milestones: Array<{
    title: string;
    description?: string;
    targetDate: string;
    tasksRequired?: string[];
  }>;
  days: Array<{
    date: string;
    dayNumber: number;
    objectives?: string[];
    tasks: Array<{
      id: string;
      type: string;
      title: string;
      description?: string;
      estimatedMinutes: number;
      priority: string;
      questionId?: string;
      conceptId?: string;
      completionCriteria?: string[];
      dependencies?: string[];
    }>;
    estimatedMinutes: number;
    focusMinutes?: number;
    isRestDay: boolean;
  }>;
}

export interface ValidationResult {
  valid: boolean;
  errors: string[];
  warnings: string[];
  summary?: {
    totalDays: number;
    totalTasks: number;
    totalMilestones: number;
    estimatedHours: number;
  };
}
