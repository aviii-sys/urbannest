const mongoose = require('mongoose');

const STATUSES = ['pending', 'accepted', 'rejected', 'cancelled', 'completed'];

const bookingSchema = new mongoose.Schema(
  {
    buyer: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    property: { type: mongoose.Schema.Types.ObjectId, ref: 'Property', required: true },
    seller: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    visitDate: { type: Date, required: true },
    visitTime: { type: String, required: true, match: /^([01]\d|2[0-3]):[0-5]\d$/ },
    message: { type: String, trim: true, maxlength: 500, default: '' },
    status: { type: String, enum: STATUSES, default: 'pending' },
    sellerNote: { type: String, trim: true, maxlength: 300, default: '' }
  },
  { timestamps: true }
);

bookingSchema.index({ buyer: 1, createdAt: -1 });
bookingSchema.index({ seller: 1, status: 1, createdAt: -1 });
bookingSchema.index({ property: 1 });
// A buyer may only have one pending request per property at a time.
bookingSchema.index(
  { buyer: 1, property: 1 },
  { unique: true, partialFilterExpression: { status: 'pending' }, name: 'one_pending_per_buyer_property' }
);

bookingSchema.set('toJSON', { versionKey: false });
bookingSchema.statics.STATUSES = STATUSES;

module.exports = mongoose.model('Booking', bookingSchema);
