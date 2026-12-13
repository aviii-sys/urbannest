const mongoose = require('mongoose');

const REASONS = [
  'fake-listing', 'incorrect-price', 'misleading-information', 'duplicate-listing',
  'suspected-scam', 'unresponsive-seller', 'other'
];
const STATUSES = ['pending', 'resolved', 'dismissed'];

const fraudReportSchema = new mongoose.Schema(
  {
    reporter: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    property: { type: mongoose.Schema.Types.ObjectId, ref: 'Property', required: true },
    reason: { type: String, enum: REASONS, required: true },
    description: { type: String, trim: true, maxlength: 1000, default: '' },
    status: { type: String, enum: STATUSES, default: 'pending' },
    adminNotes: { type: String, trim: true, maxlength: 1000, default: '' },
    reviewedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    reviewedAt: { type: Date }
  },
  { timestamps: true }
);

fraudReportSchema.index({ status: 1, createdAt: -1 });
fraudReportSchema.index({ property: 1 });
// One open report per reporter per property.
fraudReportSchema.index(
  { reporter: 1, property: 1 },
  { unique: true, partialFilterExpression: { status: 'pending' }, name: 'one_pending_report_per_user_property' }
);

fraudReportSchema.set('toJSON', { versionKey: false });
fraudReportSchema.statics.REASONS = REASONS;
fraudReportSchema.statics.STATUSES = STATUSES;

module.exports = mongoose.model('FraudReport', fraudReportSchema);
