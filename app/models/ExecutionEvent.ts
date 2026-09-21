import mongoose from 'mongoose';

const ExecutionEventSchema = new mongoose.Schema({
  userId: { type: String, required: true, index: true },
  planId: { type: mongoose.Schema.Types.ObjectId, ref: 'Plan', required: true, index: true },
  taskId: { type: mongoose.Schema.Types.ObjectId, ref: 'Task', index: true },

  type: {
    type: String,
    enum: [
      'task_started',
      'task_completed',
      'task_skipped',
      'focus_started',
      'focus_completed',
      'plan_started',
      'milestone_completed',
      'streak_earned',
      'adhoc_added',
      'day_completed',
      'day_missed',
      'level_up'
    ],
    required: true,
    index: true
  },

  metadata: mongoose.Schema.Types.Mixed,

  timestamp: { type: Date, default: Date.now, index: true }
});

ExecutionEventSchema.index({ userId: 1, timestamp: -1 });
ExecutionEventSchema.index({ planId: 1, timestamp: -1 });
ExecutionEventSchema.index({ userId: 1, type: 1, timestamp: -1 });

export default mongoose.models.ExecutionEvent || mongoose.model('ExecutionEvent', ExecutionEventSchema);
