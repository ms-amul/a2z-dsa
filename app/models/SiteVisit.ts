import mongoose from 'mongoose';

const SiteVisitSchema = new mongoose.Schema({
  ipAddress: { type: String, default: null },
  city: { type: String, default: null },
  region: { type: String, default: null },
  country: { type: String, default: null },
  latitude: { type: Number, default: null },
  longitude: { type: Number, default: null },
  network: {
    organization: { type: String, default: null },
    organizationLookupAt: { type: Date, default: null },
    forwardedFor: { type: String, default: null },
    edgeProvider: { type: String, default: null },
    edgeId: { type: String, default: null },
    host: { type: String, default: null },
    protocol: { type: String, default: null },
    userAgent: { type: String, default: null },
    browserHints: { type: String, default: null },
    platform: { type: String, default: null },
    mobile: { type: String, default: null },
    language: { type: String, default: null },
    referrer: { type: String, default: null }
  },
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  visitedAt: { type: Date, default: Date.now },
  expiresAt: { type: Date, expires: 0, default: () => new Date(Date.now() + 30 * 24 * 60 * 60 * 1000) }
});

SiteVisitSchema.index({ visitedAt: -1 });

export default mongoose.models.SiteVisit || mongoose.model('SiteVisit', SiteVisitSchema);
