const Booking = require('../models/Booking');
const Property = require('../models/Property');
const User = require('../models/User');
const ApiError = require('../utils/ApiError');
const { v, assertId, TIME_RE } = require('../utils/validation');
const { ok, created } = require('../utils/respond');
const { todayIST, parseDay, dayString, addDays } = require('../utils/dates');

const VISIT_START = '09:00';
const VISIT_END = '19:00';
const MAX_DAYS_AHEAD = 90;
const PROPERTY_FIELDS = 'title city address images price listingType status';

const statusFilter = (query) =>
  typeof query.status === 'string' && Booking.STATUSES.includes(query.status) ? { status: query.status } : {};

/** POST /api/bookings  (buyer) — request a property visit. */
async function createBooking(req, res) {
  const check = v(req.body)
    .objectId('propertyId', { label: 'Property' })
    .string('visitDate', { required: true, label: 'Visit date' })
    .string('visitTime', { required: true, label: 'Visit time', pattern: TIME_RE, patternMsg: 'Visit time must be in HH:MM format.' })
    .string('message', { max: 500, label: 'Message' });

  const today = todayIST();
  const day = parseDay(check.values.visitDate);
  if (check.values.visitDate !== undefined) {
    check.custom('visitDate', !!day, 'Visit date must be a valid date (YYYY-MM-DD).');
    if (day) {
      check.custom('visitDate', check.values.visitDate >= today, 'Visit date cannot be in the past.');
      check.custom('visitDate', check.values.visitDate <= addDays(today, MAX_DAYS_AHEAD), `Visits can be booked up to ${MAX_DAYS_AHEAD} days ahead.`);
    }
  }
  const time = check.values.visitTime;
  if (time) check.custom('visitTime', time >= VISIT_START && time <= VISIT_END, `Visits can be scheduled between ${VISIT_START} and ${VISIT_END}.`);
  const data = check.result();

  const property = await Property.findById(data.propertyId).select('seller status title');
  if (!property || property.status !== 'active') throw ApiError.notFound('This property is not available for visits.');
  const seller = await User.findById(property.seller).select('status');
  if (!seller || seller.status !== 'active') throw ApiError.notFound('This property is not available for visits.');

  const existing = await Booking.exists({ buyer: req.user._id, property: property._id, status: { $in: ['pending', 'accepted'] } });
  if (existing) throw ApiError.conflict('You already have an active visit request for this property.');

  const booking = await Booking.create({
    buyer: req.user._id,
    property: property._id,
    seller: property.seller,
    visitDate: day,
    visitTime: data.visitTime,
    message: data.message || ''
  });
  return created(res, booking, { message: 'Visit request sent to the seller.' });
}

/** GET /api/bookings/mine  (buyer) */
async function getMyBookings(req, res) {
  const items = await Booking.find({ buyer: req.user._id, ...statusFilter(req.query) })
    .sort({ createdAt: -1 })
    .populate('property', PROPERTY_FIELDS)
    .populate('seller', 'name phone email')
    .lean();
  // Seller contact details are shared with the buyer only once a visit is accepted.
  // populate() with lean() reuses one object for every booking with the same seller,
  // so build a new object per booking instead of deleting fields from the shared one.
  items.forEach((b) => {
    if (b.seller && !['accepted', 'completed'].includes(b.status)) {
      b.seller = { _id: b.seller._id, name: b.seller.name };
    }
  });
  return ok(res, items);
}

/** GET /api/bookings/received  (seller) */
async function getReceivedBookings(req, res) {
  const filter = { seller: req.user._id, ...statusFilter(req.query) };
  if (typeof req.query.property === 'string' && req.query.property) {
    assertId(req.query.property, 'Property');
    filter.property = req.query.property;
  }
  const items = await Booking.find(filter)
    .sort({ createdAt: -1 })
    .populate('property', PROPERTY_FIELDS)
    .populate('buyer', 'name phone email')
    .lean();
  return ok(res, items);
}

/** PATCH /api/bookings/:id/cancel  (buyer, owner of the booking) */
async function cancelBooking(req, res) {
  assertId(req.params.id, 'Booking');
  const booking = await Booking.findById(req.params.id);
  if (!booking) throw ApiError.notFound('Booking not found.');
  if (!booking.buyer.equals(req.user._id)) throw ApiError.forbidden('You can only cancel your own bookings.');
  if (!['pending', 'accepted'].includes(booking.status)) throw ApiError.badRequest(`A ${booking.status} booking cannot be cancelled.`);
  if (dayString(booking.visitDate) < todayIST()) throw ApiError.badRequest('Past visits cannot be cancelled.');

  booking.status = 'cancelled';
  await booking.save();
  return ok(res, booking, { message: 'Visit request cancelled.' });
}

// Allowed seller transitions.
const TRANSITIONS = { pending: ['accepted', 'rejected'], accepted: ['completed', 'rejected'] };

/** PATCH /api/bookings/:id/status  (seller who owns the property) */
async function updateBookingStatus(req, res) {
  assertId(req.params.id, 'Booking');
  const data = v(req.body)
    .oneOf('status', ['accepted', 'rejected', 'completed'], { required: true, label: 'Status' })
    .string('sellerNote', { max: 300, label: 'Note' })
    .result();

  const booking = await Booking.findById(req.params.id);
  if (!booking) throw ApiError.notFound('Booking not found.');
  if (!booking.seller.equals(req.user._id)) throw ApiError.forbidden('You can only manage bookings for your own properties.');

  const allowed = TRANSITIONS[booking.status] || [];
  if (!allowed.includes(data.status)) throw ApiError.badRequest(`A ${booking.status} booking cannot be marked as ${data.status}.`);
  if (data.status === 'completed' && dayString(booking.visitDate) > todayIST()) {
    throw ApiError.badRequest('A visit can only be marked completed on or after the visit date.');
  }

  booking.status = data.status;
  if (data.sellerNote !== undefined) booking.sellerNote = data.sellerNote;
  await booking.save();
  return ok(res, booking, { message: `Booking ${data.status}.` });
}

module.exports = { createBooking, getMyBookings, getReceivedBookings, cancelBooking, updateBookingStatus };
