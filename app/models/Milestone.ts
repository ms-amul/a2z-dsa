import mongoose from 'mongoose';

const MilestoneSchema = new mongoose.Schema({
  planId: { type: mongoose.Schema.Types.ObjectId, ref: 'Plan', required: true, index: true },
  userId: { type: String, required: true, index: true },

  title: { type: String, required: true },
  description: { type: String, default: '' },

  targetDate: { type: Date, required: true },
  completedAt: Date,

  status: {
    type: String,
    enum: ['upcoming', 'in_progress', 'completed', 'missed'],
    default: 'upcoming',
    index: true
  },

  tasksRequired: [String],

  createdAt: { type: Date, default: Date.now },
  updatedAt: { type: Date, default: Date.now }
});

MilestoneSchema.index({ planId: 1, targetDate: 1 });
MilestoneSchema.index({ userId: 1, status: 1 });

MilestoneSchema.pre('save', function(next) {
  this.updatedAt = new Date();
  if (this.status === 'completed' && !this.completedAt) {
    this.completedAt = new Date();
  }
  next();
});

export default mongoose.models.Milestone || mongoose.model('Milestone', MilestoneSchema);
