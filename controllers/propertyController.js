const Property = require('../models/Property');
const User = require('../models/User');
const Booking = require('../models/Booking');
const Favourite = require('../models/Favourite');
const FraudReport = require('../models/FraudReport');
const ApiError = require('../utils/ApiError');
const config = require('../config/env');
const { v, escapeRegex, pagination, paginationMeta, assertId } = require('../utils/validation');
const { ok, created } = require('../utils/respond');
const { deleteUploadedImage } = require('../middleware/upload');

const SORTS = {
  newest: { createdAt: -1 },
  oldest: { createdAt: 1 },
  price_asc: { price: 1, createdAt: -1 },
  price_desc: { price: -1, createdAt: -1 }
};

const SELLER_PUBLIC = 'name createdAt';
const SELLER_CONTACT = 'name email phone createdAt';

/** Read a single query-string value safely (ignore arrays/objects). */
const q = (query, key) => (typeof query[key] === 'string' ? query[key].trim() : '');

const num = (s) => (s !== '' && Number.isFinite(Number(s)) ? Number(s) : undefined);

/** Ids of suspended sellers, whose listings are hidden from the public. */
async function suspendedSellerIds() {
  return User.find({ role: 'seller', status: 'suspended' }).distinct('_id');
}

/**
 * Builds the MongoDB filter for public property search from query params:
 * q, city, propertyType, listingType, minPrice, maxPrice, bedrooms, bathrooms, featured.
 */
async function buildPublicFilter(query) {
  const filter = { status: 'active' };
  const hidden = await suspendedSellerIds();
  if (hidden.length) filter.seller = { $nin: hidden };

  const text = q(query, 'q');
  if (text) {
    const rx = new RegExp(escapeRegex(text.slice(0, 80)), 'i');
    filter.$or = [{ title: rx }, { city: rx }, { address: rx }, { state: rx }];
  }
  const city = q(query, 'city');
  if (city) filter.city = new RegExp(`^${escapeRegex(city.slice(0, 60))}$`, 'i');

  const type = q(query, 'propertyType');
  if (type && Property.PROPERTY_TYPES.includes(type)) filter.propertyType = type;

  const listing = q(query, 'listingType');
  if (listing && Property.LISTING_TYPES.includes(listing)) filter.listingType = listing;

  const min = num(q(query, 'minPrice'));
  const max = num(q(query, 'maxPrice'));
  if (min !== undefined || max !== undefined) {
    filter.price = {};
    if (min !== undefined) filter.price.$gte = min;
    if (max !== undefined) filter.price.$lte = max;
  }
  const beds = num(q(query, 'bedrooms'));
  if (beds !== undefined && beds > 0) filter.bedrooms = { $gte: Math.floor(beds) };
  const baths = num(q(query, 'bathrooms'));
  if (baths !== undefined && baths > 0) filter.bathrooms = { $gte: Math.floor(baths) };

  if (q(query, 'featured') === 'true') filter.featured = true;
  return filter;
}

/** GET /api/properties — public search with filtering, sorting and pagination. */
async function listProperties(req, res) {
  const filter = await buildPublicFilter(req.query);
  const sort = SORTS[q(req.query, 'sort')] || SORTS.newest;
  const { page, limit, skip } = pagination(req.query, { defaultLimit: 12, maxLimit: 48 });

  const [items, total] = await Promise.all([
    Property.find(filter).sort(sort).skip(skip).limit(limit)
      .select('-description -amenities')
      .populate('seller', SELLER_PUBLIC)
      .lean(),
    Property.countDocuments(filter)
  ]);
  return ok(res, items, { pagination: paginationMeta(page, limit, total) });
}

/** GET /api/properties/summary — counts per city and type for the homepage. */
async function getSummary(_req, res) {
  const match = { status: 'active' };
  const hidden = await suspendedSellerIds();
  if (hidden.length) match.seller = { $nin: hidden };

  const [cities, types, listing, sellers] = await Promise.all([
    Property.aggregate([
      { $match: match },
      { $sort: { featured: -1, createdAt: -1 } },
      { $group: { _id: { city: '$city', state: '$state' }, count: { $sum: 1 }, cover: { $first: { $arrayElemAt: ['$images', 0] } } } },
      { $sort: { count: -1, '_id.city': 1 } },
      { $project: { _id: 0, city: '$_id.city', state: '$_id.state', count: 1, cover: 1 } }
    ]),
    Property.aggregate([{ $match: match }, { $group: { _id: '$propertyType', count: { $sum: 1 } } }, { $project: { _id: 0, type: '$_id', count: 1 } }]),
    Property.aggregate([{ $match: match }, { $group: { _id: '$listingType', count: { $sum: 1 } } }]),
    Property.distinct('seller', match)
  ]);
  const byListing = Object.fromEntries(listing.map((r) => [r._id, r.count]));
  return ok(res, {
    total: cities.reduce((s, c) => s + c.count, 0),
    forSale: byListing.sale || 0,
    forRent: byListing.rent || 0,
    sellers: sellers.length,
    cities,
    types
  });
}

/** GET /api/properties/meta — allowed values used to build forms and filters. */
function getMeta(_req, res) {
  return ok(res, {
    propertyTypes: Property.PROPERTY_TYPES,
    listingTypes: Property.LISTING_TYPES,
    amenities: Property.AMENITIES,
    maxImages: config.maxImagesPerProperty,
    maxUploadMb: config.maxUploadMb
  });
}

/** GET /api/properties/:id — public for active listings; owners and admins can see any status. */
async function getProperty(req, res) {
  assertId(req.params.id, 'Property');
  const viewer = req.user;
  const property = await Property.findById(req.params.id)
    .populate('seller', `${SELLER_CONTACT} status`)
    .lean();
  if (!property) throw ApiError.notFound('Property not found.');

  const isOwner = viewer && property.seller && property.seller._id.equals(viewer._id);
  const isAdmin = viewer && viewer.role === 'admin';
  const publiclyVisible = property.status === 'active' && property.seller && property.seller.status === 'active';
  if (!publiclyVisible && !isOwner && !isAdmin) throw ApiError.notFound('This property is no longer available.');
  if (property.seller) delete property.seller.status;

  // Information that lets the page show the right buttons for the current buyer.
  const context = { isOwner: !!isOwner, isFavourite: false, activeBooking: null, hasPendingReport: false, contactShared: false };
  let visitAccepted = false;
  if (viewer && viewer.role === 'buyer') {
    const [fav, booking, report, accepted] = await Promise.all([
      Favourite.exists({ buyer: viewer._id, property: property._id }),
      Booking.findOne({ buyer: viewer._id, property: property._id, status: { $in: ['pending', 'accepted'] } })
        .select('status visitDate visitTime').lean(),
      FraudReport.exists({ reporter: viewer._id, property: property._id, status: 'pending' }),
      Booking.exists({ buyer: viewer._id, property: property._id, status: { $in: ['accepted', 'completed'] } })
    ]);
    context.isFavourite = !!fav;
    context.activeBooking = booking;
    context.hasPendingReport = !!report;
    visitAccepted = !!accepted;
  }

  // The seller's phone and email are shared only with the owner, administrators and buyers
  // whose visit the seller has accepted (the same rule as GET /api/bookings/mine).
  context.contactShared = !!(isOwner || isAdmin || visitAccepted);
  if (property.seller && !context.contactShared) {
    delete property.seller.email;
    delete property.seller.phone;
  }

  const hidden = await suspendedSellerIds();
  const similar = await Property.find({
    _id: { $ne: property._id }, status: 'active', city: property.city, seller: { $nin: hidden }
  }).sort({ createdAt: -1 }).limit(3).select('title price listingType city address images bedrooms bathrooms area propertyType').lean();

  return ok(res, { property, context, similar });
}

/** Validation for create (all required) and update (partial). */
function validateProperty(body, { partial = false } = {}) {
  const req = !partial;
  const check = v(body)
    .string('title', { required: req, min: 10, max: 120, label: 'Title' })
    .string('description', { required: req, min: 30, max: 4000, label: 'Description' })
    .oneOf('propertyType', Property.PROPERTY_TYPES, { required: req, label: 'Property type' })
    .oneOf('listingType', Property.LISTING_TYPES, { required: req, label: 'Listing type' })
    .number('price', { required: req, min: 1000, max: 10_000_000_000, label: 'Price' })
    .string('address', { required: req, min: 5, max: 200, label: 'Address' })
    .string('city', { required: req, min: 2, max: 60, label: 'City' })
    .string('state', { required: req, min: 2, max: 60, label: 'State' })
    .number('latitude', { min: -90, max: 90, label: 'Latitude' })
    .number('longitude', { min: -180, max: 180, label: 'Longitude' })
    .number('area', { required: req, min: 50, max: 1_000_000, label: 'Area' })
    .number('bedrooms', { min: 0, max: 20, integer: true, label: 'Bedrooms' })
    .number('bathrooms', { min: 0, max: 20, integer: true, label: 'Bathrooms' })
    .stringArray('amenities', { maxItems: 30, maxLen: 40, label: 'Amenities' })
    .oneOf('status', ['active', 'inactive'], { label: 'Status' });

  const hasLat = body.latitude !== undefined && body.latitude !== '';
  const hasLng = body.longitude !== undefined && body.longitude !== '';
  check.custom('longitude', hasLat === hasLng, 'Provide both latitude and longitude, or neither.');
  if (check.values.amenities) {
    const unknown = check.values.amenities.filter((a) => !Property.AMENITIES.includes(a));
    check.custom('amenities', unknown.length === 0, `Unknown amenity: ${unknown.join(', ')}.`);
  }
  if (body.listingType === 'sale' && check.values.price !== undefined) {
    check.custom('price', check.values.price >= 100000, 'Sale price must be at least ₹1,00,000.');
  }
  return check.result();
}

const imageUrls = (files = []) => files.map((f) => f.blobUrl || `/uploads/${f.filename}`);

/** POST /api/properties  (seller) — multipart/form-data with optional "images" files. */
async function createProperty(req, res) {
  const data = validateProperty(req.body);
  const property = await Property.create({
    ...data,
    seller: req.user._id,
    images: imageUrls(req.files),
    status: data.status || 'active'
  });
  return created(res, property, { message: 'Property listed successfully.' });
}

/** Load a property and make sure the logged-in seller owns it. */
async function loadOwnedProperty(id, user) {
  assertId(id, 'Property');
  const property = await Property.findById(id);
  if (!property) throw ApiError.notFound('Property not found.');
  if (!property.seller.equals(user._id)) throw ApiError.forbidden('You can only manage your own properties.');
  return property;
}

/** PATCH /api/properties/:id  (owner) — partial update; images via existingImages + new files. */
async function updateProperty(req, res) {
  const property = await loadOwnedProperty(req.params.id, req.user);
  if (property.status === 'removed') throw ApiError.forbidden('This listing was removed by an administrator and cannot be edited.');

  const data = validateProperty({ listingType: property.listingType, ...req.body }, { partial: true });

  // Images: keep the ones the seller did not remove, then append new uploads.
  let keep = property.images;
  if (req.body.existingImages !== undefined) {
    let list;
    try { list = JSON.parse(req.body.existingImages); } catch { list = null; }
    if (!Array.isArray(list)) throw ApiError.validation([{ field: 'images', message: 'Invalid image list.' }]);
    keep = property.images.filter((url) => list.includes(url)); // only URLs that already belong to this property
  }
  const images = [...keep, ...imageUrls(req.files)];
  if (images.length > config.maxImagesPerProperty) {
    throw ApiError.validation([{ field: 'images', message: `A property can have at most ${config.maxImagesPerProperty} images.` }]);
  }
  const removed = property.images.filter((url) => !keep.includes(url));

  // Clearing coordinates is allowed by sending both as empty strings.
  if (req.body.latitude === '' && req.body.longitude === '') {
    property.latitude = undefined;
    property.longitude = undefined;
  }
  Object.assign(property, data, { images });
  await property.save();
  removed.forEach(deleteUploadedImage);
  return ok(res, property, { message: 'Property updated.' });
}

/** PATCH /api/properties/:id/status  (owner) — publish / unpublish. */
async function updatePropertyStatus(req, res) {
  const { status } = v(req.body).oneOf('status', ['active', 'inactive'], { required: true, label: 'Status' }).result();
  const property = await loadOwnedProperty(req.params.id, req.user);
  if (property.status === 'removed') throw ApiError.forbidden('This listing was removed by an administrator and cannot be republished.');
  property.status = status;
  await property.save();
  return ok(res, property, { message: status === 'active' ? 'Listing published.' : 'Listing unpublished.' });
}

/** DELETE /api/properties/:id  (owner) */
async function deleteProperty(req, res) {
  const property = await loadOwnedProperty(req.params.id, req.user);
  await Promise.all([
    Favourite.deleteMany({ property: property._id }),
    Booking.updateMany(
      { property: property._id, status: { $in: ['pending', 'accepted'] } },
      { $set: { status: 'cancelled', sellerNote: 'The seller deleted this listing.' } }
    )
  ]);
  await property.deleteOne();
  property.images.forEach(deleteUploadedImage);
  return ok(res, { id: property._id }, { message: 'Property deleted.' });
}

/** GET /api/properties/mine  (seller) — all of the seller's listings with booking counts. */
async function getMyProperties(req, res) {
  const filter = { seller: req.user._id };
  const status = q(req.query, 'status');
  if (Property.STATUSES.includes(status)) filter.status = status;
  const text = q(req.query, 'q');
  if (text) filter.title = new RegExp(escapeRegex(text.slice(0, 80)), 'i');

  const items = await Property.find(filter).sort({ createdAt: -1 }).lean();
  const ids = items.map((p) => p._id);
  const counts = await Booking.aggregate([
    { $match: { property: { $in: ids } } },
    { $group: { _id: '$property', total: { $sum: 1 }, pending: { $sum: { $cond: [{ $eq: ['$status', 'pending'] }, 1, 0] } } } }
  ]);
  const byId = new Map(counts.map((c) => [c._id.toString(), c]));
  items.forEach((p) => {
    const c = byId.get(p._id.toString());
    p.bookingCount = c ? c.total : 0;
    p.pendingBookings = c ? c.pending : 0;
  });
  return ok(res, items);
}

/** GET /api/properties/mine/:id  (owner) — full listing for the edit form. */
async function getMyProperty(req, res) {
  const property = await loadOwnedProperty(req.params.id, req.user);
  return ok(res, property);
}

module.exports = {
  listProperties, getSummary, getMeta, getProperty, createProperty, updateProperty,
  updatePropertyStatus, deleteProperty, getMyProperties, getMyProperty
};
