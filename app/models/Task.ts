import mongoose from 'mongoose';

const TaskSchema = new mongoose.Schema({
  planId: { type: mongoose.Schema.Types.ObjectId, ref: 'Plan', required: true, index: true },
  planDayId: { type: mongoose.Schema.Types.ObjectId, ref: 'PlanDay', required: true, index: true },
  userId: { type: String, required: true, index: true },

  type: { 
    type: String,
    enum: ['theory', 'problem', 'revision', 'mock', 'buffer', 'custom', 'adhoc'],
    required: true
  },
  
  title: { type: String, required: true },
  description: { type: String, default: '' },

  questionId: { type: String, index: true },
  conceptId: { type: String, index: true },

  priority: { 
    type: String,
    enum: ['low', 'medium', 'high', 'critical'],
    default: 'medium'
  },
  
  estimatedMinutes: { type: Number, default: 30 },
  

  status: {
    type: String,
    enum: ['todo', 'in_progress', 'completed', 'skipped', 'overdue'],
    default: 'todo',
    index: true
  },

  scheduledDate: { type: Date, required: true, index: true },
  completedAt: Date,

  completionCriteria: [String],
  dependencies: [String],

  source: {
    type: String,
    enum: ['generated', 'adhoc', 'imported'],
    default: 'generated'
  },

  metadata: mongoose.Schema.Types.Mixed,
  notes: String,

  createdAt: { type: Date, default: Date.now },
  updatedAt: { type: Date, default: Date.now }
});

TaskSchema.index({ userId: 1, scheduledDate: 1 });
TaskSchema.index({ planId: 1, status: 1 });
TaskSchema.index({ userId: 1, status: 1, scheduledDate: 1 });

TaskSchema.pre('save', function(next) {
  this.updatedAt = new Date();
  if (this.status === 'completed' && !this.completedAt) {
    this.completedAt = new Date();
  }
  next();
});

export default mongoose.models.Task || mongoose.model('Task', TaskSchema);
