import mongoose from 'mongoose';

const PlanDaySchema = new mongoose.Schema({
  planId: { type: mongoose.Schema.Types.ObjectId, ref: 'Plan', required: true, index: true },
  userId: { type: String, required: true, index: true },
  date: { type: Date, required: true, index: true },
  dayNumber: { type: Number, required: true },

  status: {
    type: String,
    enum: ['upcoming', 'active', 'completed', 'partial', 'missed', 'rest'],
    default: 'upcoming'
  },

  objective: { type: String, default: '' },

  plannedMinutes: { type: Number, default: 0 },
  

  progress: { type: Number, default: 0 },

  tasks: [{
    _id: { type: mongoose.Schema.Types.ObjectId, auto: true },
    id: { type: String, required: true },
    type: { 
      type: String,
      enum: ['theory', 'problem', 'revision', 'mock', 'buffer', 'custom', 'adhoc'],
      required: true
    },
    title: { type: String, required: true },
    description: { type: String, default: '' },
    questionId: { type: String },
    conceptId: { type: String },
    priority: { 
      type: String,
      enum: ['low', 'medium', 'high', 'critical'],
      default: 'medium'
    },
    estimatedMinutes: { type: Number, default: 30 },
    
    status: {
      type: String,
      enum: ['todo', 'in_progress', 'completed', 'skipped', 'overdue'],
      default: 'todo'
    },
    scheduledDate: Date,
    completedAt: Date,
    completionCriteria: [String],
    dependencies: [String],
    source: {
      type: String,
      enum: ['generated', 'adhoc', 'imported'],
      default: 'generated'
    },
    metadata: mongoose.Schema.Types.Mixed,
    notes: String
  }],

  isRestDay: { type: Boolean, default: false },

  createdAt: { type: Date, default: Date.now },
  updatedAt: { type: Date, default: Date.now }
});

PlanDaySchema.index({ planId: 1, date: 1 });
PlanDaySchema.index({ userId: 1, date: 1 });
PlanDaySchema.index({ planId: 1, dayNumber: 1 });

PlanDaySchema.pre('save', function(next) {
  this.updatedAt = new Date();
  
  // Calculate progress based on task completion
  const tasks = (this.tasks as any[]);
  if (tasks.length > 0) {
    const completedTasks = tasks.filter(t => t.status === 'completed').length;
    this.progress = Math.round((completedTasks / tasks.length) * 100);
    
    this.plannedMinutes = tasks.reduce((sum, t) => sum + (t.estimatedMinutes || 0), 0);
    
    // Determine day status
    if (this.isRestDay) {
      this.status = 'rest';
    } else if (completedTasks === tasks.length && tasks.length > 0) {
      this.status = 'completed';
    } else if (completedTasks > 0) {
      this.status = 'partial';
    } else if (this.date < new Date() && this.status === 'upcoming') {
      this.status = 'missed';
    }
  }
  
  next();
});

export default mongoose.models.PlanDay || mongoose.model('PlanDay', PlanDaySchema);
