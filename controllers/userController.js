const User = require('../models/User');
const Property = require('../models/Property');
const Booking = require('../models/Booking');
const Favourite = require('../models/Favourite');
const FraudReport = require('../models/FraudReport');
const ApiError = require('../utils/ApiError');
const { v } = require('../utils/validation');
const { ok } = require('../utils/respond');
const { todayIST } = require('../utils/dates');
const { signToken, setAuthCookie } = require('../utils/token');

/** GET /api/users/me */
async function getProfile(req, res) {
  return ok(res, req.user);
}

/** PATCH /api/users/me  — name and phone. Email and role cannot be changed here. */
async function updateProfile(req, res) {
  const data = v(req.body)
    .string('name', { required: true, min: 2, max: 60, label: 'Name' })
    .phone('phone', { required: req.user.role === 'seller' })
    .result();

  req.user.name = data.name;
  req.user.phone = data.phone || undefined;
  await req.user.save();
  return ok(res, req.user, { message: 'Profile updated.' });
}

/** PATCH /api/users/me/password */
async function changePassword(req, res) {
  const data = v(req.body)
    .string('currentPassword', { required: true, max: 200, label: 'Current password' })
    .password('newPassword', { label: 'New password' })
    .result();

  const user = await User.findById(req.user._id).select('+password');
  if (!(await user.comparePassword(data.currentPassword))) {
    throw ApiError.validation([{ field: 'currentPassword', message: 'Current password is incorrect.' }]);
  }
  if (data.currentPassword === data.newPassword) {
    throw ApiError.validation([{ field: 'newPassword', message: 'New password must be different from the current one.' }]);
  }
  user.password = data.newPassword;
  await user.save();
  // Older tokens are now rejected (see middleware/auth.js); keep this session signed in with a fresh one.
  const token = signToken(user);
  setAuthCookie(res, token);
  return ok(res, { token }, { message: 'Password changed. Other sessions have been signed out.' });
}

const countBy = (rows) => rows.reduce((acc, r) => ({ ...acc, [r._id]: r.count }), {});

/** GET /api/users/me/dashboard — role-specific statistics computed from the database. */
async function getDashboard(req, res) {
  const id = req.user._id;

  if (req.user.role === 'buyer') {
    const today = new Date(`${todayIST()}T00:00:00.000Z`);
    const [saved, bookingRows, upcoming, reports] = await Promise.all([
      Favourite.countDocuments({ buyer: id }),
      Booking.aggregate([{ $match: { buyer: id } }, { $group: { _id: '$status', count: { $sum: 1 } } }]),
      Booking.find({ buyer: id, status: { $in: ['pending', 'accepted'] }, visitDate: { $gte: today } })
        .sort({ visitDate: 1, visitTime: 1 }).limit(5)
        .populate('property', 'title city address images price listingType'),
      FraudReport.countDocuments({ reporter: id })
    ]);
    const b = countBy(bookingRows);
    return ok(res, {
      savedProperties: saved,
      bookings: { total: bookingRows.reduce((s, r) => s + r.count, 0), ...b },
      reportsFiled: reports,
      upcomingVisits: upcoming
    });
  }

  if (req.user.role === 'seller') {
    const [propRows, bookingRows, recent] = await Promise.all([
      Property.aggregate([{ $match: { seller: id } }, { $group: { _id: '$status', count: { $sum: 1 } } }]),
      Booking.aggregate([{ $match: { seller: id } }, { $group: { _id: '$status', count: { $sum: 1 } } }]),
      Booking.find({ seller: id }).sort({ createdAt: -1 }).limit(5)
        .populate('property', 'title city').populate('buyer', 'name')
    ]);
    const p = countBy(propRows);
    const b = countBy(bookingRows);
    return ok(res, {
      properties: { total: propRows.reduce((s, r) => s + r.count, 0), active: p.active || 0, inactive: p.inactive || 0, removed: p.removed || 0 },
      bookings: { total: bookingRows.reduce((s, r) => s + r.count, 0), ...b },
      recentBookings: recent
    });
  }

  throw ApiError.badRequest('Administrators should use /api/admin/stats.');
}

module.exports = { getProfile, updateProfile, changePassword, getDashboard };
