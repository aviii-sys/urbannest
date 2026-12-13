const mongoose = require('mongoose');

const favouriteSchema = new mongoose.Schema(
  {
    buyer: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    property: { type: mongoose.Schema.Types.ObjectId, ref: 'Property', required: true }
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

// The unique compound index makes duplicate favourites impossible at the database level.
favouriteSchema.index({ buyer: 1, property: 1 }, { unique: true });
favouriteSchema.index({ buyer: 1, createdAt: -1 });

favouriteSchema.set('toJSON', { versionKey: false });

module.exports = mongoose.model('Favourite', favouriteSchema);
