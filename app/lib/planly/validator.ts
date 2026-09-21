import { z } from 'zod';

// Enums
const PlanTypeEnum = z.enum(['DSA', 'System Design', 'Development', 'Certification', 'Interview', 'Exam', 'Project', 'Fitness', 'Custom']);
const PlanStatusEnum = z.enum(['active', 'paused', 'archived', 'completed']);
const PlanPriorityEnum = z.enum(['low', 'medium', 'high', 'critical']);
const IntensityEnum = z.enum(['sustainable', 'balanced', 'aggressive', 'extreme']);
const MissedDayStrategyEnum = z.enum(['move_forward', 'redistribute', 'use_buffer', 'reduce_workload', 'manual']);
const RevisionStrategyEnum = z.enum(['none', 'weekly', 'biweekly', 'after_each_topic']);
const WeekendStrategyEnum = z.enum(['same', 'reduced', 'heavy_practice', 'revision', 'flexible']);
const TaskTypeEnum = z.enum(['theory', 'problem', 'revision', 'mock', 'buffer', 'custom', 'adhoc']);
const TaskStatusEnum = z.enum(['todo', 'in_progress', 'completed', 'skipped', 'overdue']);
const DayStatusEnum = z.enum(['upcoming', 'active', 'completed', 'partial', 'missed', 'rest']);

// Weekly Schedule Schema
const WeeklyScheduleDaySchema = z.object({
  available: z.boolean(),
  targetMinutes: z.number().min(0).max(1440),
  minMinutes: z.number().min(0).max(1440).optional(),
  maxMinutes: z.number().min(0).max(1440).optional()
});

const WeeklyScheduleSchema = z.object({
  monday: WeeklyScheduleDaySchema,
  tuesday: WeeklyScheduleDaySchema,
  wednesday: WeeklyScheduleDaySchema,
  thursday: WeeklyScheduleDaySchema,
  friday: WeeklyScheduleDaySchema,
  saturday: WeeklyScheduleDaySchema,
  sunday: WeeklyScheduleDaySchema
});

// Strategy Schema
const PlanStrategySchema = z.object({
  intensity: IntensityEnum,
  adaptive: z.boolean(),
  missedDayStrategy: MissedDayStrategyEnum,
  revisionStrategy: RevisionStrategyEnum,
  weekendStrategy: WeekendStrategyEnum
});

// Deadline Schema
const PlanDeadlineSchema = z.object({
  isHardDeadline: z.boolean(),
  deadlineDate: z.string().optional(),
  deadlineTime: z.string().optional(),
  eventName: z.string().optional()
});

// Task Schema
const PlanTaskSchema = z.object({
  id: z.string().min(1),
  type: TaskTypeEnum,
  title: z.string().min(1).max(500),
  description: z.string().max(2000).optional(),
  questionId: z.string().optional(),
  conceptId: z.string().optional(),
  priority: PlanPriorityEnum,
  estimatedMinutes: z.number().min(1).max(480),

  status: TaskStatusEnum.optional(),
  scheduledDate: z.string().optional(),
  completedAt: z.string().optional(),
  completionCriteria: z.array(z.string()).optional(),
  dependencies: z.array(z.string()).optional(),
  source: z.enum(['generated', 'adhoc', 'imported']).default('imported'),
  metadata: z.any().optional(),
  notes: z.string().max(1000).optional()
});

// Day Schema
const PlanDaySchema = z.object({
  date: z.string(),
  dayNumber: z.number().min(1),
  objectives: z.array(z.string()).optional(),
  tasks: z.array(PlanTaskSchema),
  estimatedMinutes: z.number().min(0).max(1440),

  isRestDay: z.boolean()
});

// Milestone Schema
const MilestoneSchema = z.object({
  title: z.string().min(1).max(200),
  description: z.string().max(1000).optional(),
  targetDate: z.string(),
  tasksRequired: z.array(z.string()).optional()
});

// Plan Schema
const PlanSchema = z.object({
  name: z.string().min(1).max(200),
  objective: z.string().min(1).max(1000),
  type: z.string(),
  startDate: z.string(),
  endDate: z.string(),
  timezone: z.string().default('UTC'),
  strategy: z.object({
    intensity: z.string(),
    adaptive: z.boolean(),
    missedDayStrategy: z.string(),
    revisionStrategy: z.string(),
    weekendStrategy: z.string().optional()
  }),
  availability: z.any().optional(),
  deadline: z.any().optional()
});

// Full AI Import Schema
export const AIPlanImportSchema = z.object({
  schemaVersion: z.string(),
  plan: PlanSchema,
  milestones: z.array(MilestoneSchema).default([]),
  days: z.array(PlanDaySchema)
});

// Export individual schemas for partial validation
export {
  PlanTypeEnum,
  PlanStatusEnum,
  PlanPriorityEnum,
  IntensityEnum,
  MissedDayStrategyEnum,
  RevisionStrategyEnum,
  WeekendStrategyEnum,
  TaskTypeEnum,
  TaskStatusEnum,
  DayStatusEnum,
  WeeklyScheduleDaySchema,
  WeeklyScheduleSchema,
  PlanStrategySchema,
  PlanDeadlineSchema,
  PlanTaskSchema,
  PlanDaySchema,
  MilestoneSchema,
  PlanSchema
};

// Type inference
export type AIPlanImportType = z.infer<typeof AIPlanImportSchema>;
export type PlanTaskType = z.infer<typeof PlanTaskSchema>;
export type PlanDayType = z.infer<typeof PlanDaySchema>;
export type MilestoneType = z.infer<typeof MilestoneSchema>;
export type PlanType = z.infer<typeof PlanSchema>;
