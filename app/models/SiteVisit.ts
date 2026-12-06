import mongoose from 'mongoose';

const SiteVisitSchema = new mongoose.Schema({
  ipAddress: { type: String, default: null },
  city: { type: String, default: null },
  region: { type: String, default: null },
  country: { type: String, default: null },
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  visitedAt: { type: Date, default: Date.now },
  expiresAt: { type: Date, expires: 0, default: () => new Date(Date.now() + 30 * 24 * 60 * 60 * 1000) }
});

SiteVisitSchema.index({ visitedAt: -1 });

export default mongoose.models.SiteVisit || mongoose.model('SiteVisit', SiteVisitSchema);