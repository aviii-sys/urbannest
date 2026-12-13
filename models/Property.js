const mongoose = require('mongoose');

const PROPERTY_TYPES = ['apartment', 'independent-house', 'villa', 'plot', 'commercial', 'studio'];
const LISTING_TYPES = ['sale', 'rent'];
const STATUSES = ['active', 'inactive', 'removed']; // removed = taken down by an administrator

const AMENITIES = [
  'Parking', 'Lift', 'Power Backup', '24x7 Security', 'CCTV', 'Gym', 'Swimming Pool', 'Clubhouse',
  'Garden', 'Children\'s Play Area', 'Gated Community', 'Piped Gas', 'Rainwater Harvesting',
  'Modular Kitchen', 'Wardrobes', 'Air Conditioning', 'Balcony', 'Terrace', 'Servant Room',
  'Pet Friendly', 'Water Supply 24x7', 'Intercom', 'Visitor Parking', 'Cafeteria',
  'Conference Room', 'Boundary Wall', 'Corner Plot', 'Road Facing'
];

const propertySchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true, minlength: 10, maxlength: 120 },
    description: { type: String, required: true, trim: true, minlength: 30, maxlength: 4000 },
    seller: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    propertyType: { type: String, enum: PROPERTY_TYPES, required: true },
    listingType: { type: String, enum: LISTING_TYPES, required: true },
    // Rupees. For rentals this is the monthly rent.
    price: { type: Number, required: true, min: 1000, max: 10_000_000_000 },
    address: { type: String, required: true, trim: true, maxlength: 200 },
    city: { type: String, required: true, trim: true, maxlength: 60 },
    state: { type: String, required: true, trim: true, maxlength: 60 },
    latitude: { type: Number, min: -90, max: 90 },
    longitude: { type: Number, min: -180, max: 180 },
    area: { type: Number, required: true, min: 50, max: 1_000_000 }, // square feet
    bedrooms: { type: Number, min: 0, max: 20, default: 0 },
    bathrooms: { type: Number, min: 0, max: 20, default: 0 },
    amenities: {
      type: [String],
      validate: { validator: (a) => a.length <= 30, message: 'Too many amenities' }
    },
    images: {
      type: [String],
      validate: { validator: (a) => a.length <= 8, message: 'A property can have at most 8 images' }
    },
    status: { type: String, enum: STATUSES, default: 'active' },
    featured: { type: Boolean, default: false }
  },
  { timestamps: true }
);

// Indexes that back the public search/filter/sort queries.
propertySchema.index({ status: 1, createdAt: -1 });
propertySchema.index({ status: 1, price: 1 });
propertySchema.index({ status: 1, city: 1 });
propertySchema.index({ status: 1, propertyType: 1, listingType: 1 });

propertySchema.set('toJSON', { versionKey: false });

propertySchema.statics.PROPERTY_TYPES = PROPERTY_TYPES;
propertySchema.statics.LISTING_TYPES = LISTING_TYPES;
propertySchema.statics.STATUSES = STATUSES;
propertySchema.statics.AMENITIES = AMENITIES;

module.exports = mongoose.model('Property', propertySchema);
