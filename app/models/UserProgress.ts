import mongoose from 'mongoose';

const UserProgressSchema = new mongoose.Schema({
  userId: { type: String, required: true, unique: true, index: true },

  // Gamification
  xp: { type: Number, default: 0 },
  level: { type: Number, default: 1 },
  
  // Streaks
  currentStreak: { type: Number, default: 0 },
  longestStreak: { type: Number, default: 0 },
  lastQualifyingDate: Date,
  streakHistory: [{
    startDate: Date,
    endDate: Date,
    days: Number
  }],

  // Totals
  totalFocusMinutes: { type: Number, default: 0 },
  totalTasksCompleted: { type: Number, default: 0 },
  totalPlansCreated: { type: Number, default: 0 },
  totalPlansCompleted: { type: Number, default: 0 },

  // Achievements
  achievements: [{
    id: String,
    earnedAt: Date
  }],

  createdAt: { type: Date, default: Date.now },
  updatedAt: { type: Date, default: Date.now }
});

UserProgressSchema.index({ userId: 1, xp: -1 });

UserProgressSchema.pre('save', function(next) {
  this.updatedAt = new Date();
  next();
});

export default mongoose.models.UserProgress || mongoose.model('UserProgress', UserProgressSchema);
