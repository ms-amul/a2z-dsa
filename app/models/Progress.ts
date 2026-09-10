import mongoose from 'mongoose';

const ProgressSchema = new mongoose.Schema({
  userId: { type: String, required: true, index: true },
  solvedMap: { type: Map, of: Boolean, default: {} },
  updatedAt: { type: Date, default: Date.now }
});

export default mongoose.models.Progress || mongoose.model('Progress', ProgressSchema);
