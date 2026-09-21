import mongoose from 'mongoose';

const ObligationSchema = new mongoose.Schema({
  userId: { type: String, required: true, index: true },

  title: { type: String, required: true },

  recurrence: {
    type: String,
    enum: ['daily', 'weekdays', 'weekends', 'custom'],
    default: 'custom'
  },

  daysOfWeek: [{
    type: Number,
    min: 0,
    max: 6
  }],

  startTime: { type: String, required: true },
  endTime: { type: String, required: true },

  category: {
    type: String,
    enum: ['work', 'college', 'gym', 'family', 'commute', 'sleep', 'other_plan', 'personal', 'other'],
    default: 'other'
  },

  active: { type: Boolean, default: true },

  createdAt: { type: Date, default: Date.now },
  updatedAt: { type: Date, default: Date.now }
});

ObligationSchema.index({ userId: 1, active: 1 });

ObligationSchema.pre('save', function(next) {
  this.updatedAt = new Date();
  next();
});

export default mongoose.models.Obligation || mongoose.model('Obligation', ObligationSchema);
