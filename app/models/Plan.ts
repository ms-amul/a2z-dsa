import mongoose from 'mongoose';

const PlanSchema = new mongoose.Schema({
  userId: { type: String, required: true, index: true },
  name: { type: String, required: true },
  description: { type: String, default: '' },
  type: { 
    type: String, 
    required: true,
    enum: ['DSA', 'System Design', 'Development', 'Certification', 'Interview', 'Exam', 'Project', 'Fitness', 'Custom']
  },
  objective: { type: String, required: true },
  status: { 
    type: String, 
    required: true,
    enum: ['active', 'paused', 'archived', 'completed'],
    default: 'active'
  },
  priority: { 
    type: String, 
    enum: ['low', 'medium', 'high'],
    default: 'medium'
  },
  startDate: { type: Date, required: true },
  endDate: { type: Date, required: true },
  timezone: { type: String, default: 'UTC' },

  source: {
    type: String,
    enum: ['manual', 'ai_generated', 'imported'],
    default: 'manual'
  },

  aiMetadata: {
    provider: String,
    model: String,
    promptVersion: String,
    schemaVersion: String,
    importedAt: Date
  },

  strategy: {
    intensity: { 
      type: String,
      enum: ['sustainable', 'balanced', 'aggressive', 'extreme'],
      default: 'balanced'
    },
    adaptive: { type: Boolean, default: false },
    missedDayStrategy: {
      type: String,
      enum: ['move_forward', 'redistribute', 'use_buffer', 'reduce_workload', 'manual'],
      default: 'move_forward'
    },
    revisionStrategy: {
      type: String,
      enum: ['none', 'weekly', 'biweekly', 'after_each_topic'],
      default: 'weekly'
    },
    weekendStrategy: {
      type: String,
      enum: ['same', 'reduced', 'heavy_practice', 'revision', 'flexible'],
      default: 'same'
    }
  },

  availability: {
    weeklySchedule: {
      monday: { available: Boolean, targetMinutes: Number, minMinutes: Number, maxMinutes: Number },
      tuesday: { available: Boolean, targetMinutes: Number, minMinutes: Number, maxMinutes: Number },
      wednesday: { available: Boolean, targetMinutes: Number, minMinutes: Number, maxMinutes: Number },
      thursday: { available: Boolean, targetMinutes: Number, minMinutes: Number, maxMinutes: Number },
      friday: { available: Boolean, targetMinutes: Number, minMinutes: Number, maxMinutes: Number },
      saturday: { available: Boolean, targetMinutes: Number, minMinutes: Number, maxMinutes: Number },
      sunday: { available: Boolean, targetMinutes: Number, minMinutes: Number, maxMinutes: Number }
    }
  },

  statistics: {
    totalTasks: { type: Number, default: 0 },
    completedTasks: { type: Number, default: 0 },
    completionRate: { type: Number, default: 0 },
    currentStreak: { type: Number, default: 0 },
    longestStreak: { type: Number, default: 0 },
    totalFocusMinutes: { type: Number, default: 0 },
    lastQualifyingDate: Date
  },

  deadline: {
    isHardDeadline: { type: Boolean, default: false },
    deadlineDate: Date,
    deadlineTime: String,
    eventName: String
  },

  createdAt: { type: Date, default: Date.now },
  updatedAt: { type: Date, default: Date.now }
});

PlanSchema.index({ userId: 1, status: 1 });
PlanSchema.index({ userId: 1, startDate: -1 });

PlanSchema.pre('save', function(next) {
  this.updatedAt = new Date();
  next();
});

export default mongoose.models.Plan || mongoose.model('Plan', PlanSchema);
