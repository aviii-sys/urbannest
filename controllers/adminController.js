const User = require('../models/User');
const Property = require('../models/Property');
const Booking = require('../models/Booking');
const FraudReport = require('../models/FraudReport');
const ApiError = require('../utils/ApiError');
const { v, escapeRegex, pagination, paginationMeta, assertId } = require('../utils/validation');
const { ok } = require('../utils/respond');

const str = (query, key) => (typeof query[key] === 'string' ? query[key].trim() : '');
const groupCount = (Model, field, match = {}) =>
  Model.aggregate([{ $match: match }, { $group: { _id: `$${field}`, count: { $sum: 1 } } }])
    .then((rows) => Object.fromEntries(rows.map((r) => [r._id, r.count])));

/** GET /api/admin/stats — every number is computed from the database. */
async function getStats(_req, res) {
  const [roles, userStatus, propStatus, bookingStatus, reportStatus, recent] = await Promise.all([
    groupCount(User, 'role'),
    groupCount(User, 'status'),
    groupCount(Property, 'status'),
    groupCount(Booking, 'status'),
    groupCount(FraudReport, 'status'),
    recentActivity()
  ]);
  const sum = (o) => Object.values(o).reduce((a, b) => a + b, 0);
  return ok(res, {
    users: { total: sum(roles), buyers: roles.buyer || 0, sellers: roles.seller || 0, admins: roles.admin || 0, suspended: userStatus.suspended || 0 },
    properties: { total: sum(propStatus), active: propStatus.active || 0, inactive: propStatus.inactive || 0, removed: propStatus.removed || 0 },
    bookings: { total: sum(bookingStatus), ...bookingStatus },
    reports: { total: sum(reportStatus), pending: reportStatus.pending || 0, resolved: reportStatus.resolved || 0, dismissed: reportStatus.dismissed || 0 },
    recentActivity: recent
  });
}

/** Builds a recent-activity feed from the timestamps of the four main collections. */
async function recentActivity(limit = 12) {
  const [users, properties, bookings, reports] = await Promise.all([
    User.find({ role: { $ne: 'admin' } }).sort({ createdAt: -1 }).limit(limit).select('name role createdAt').lean(),
    Property.find().sort({ createdAt: -1 }).limit(limit).select('title city createdAt seller').populate('seller', 'name').lean(),
    Booking.find().sort({ createdAt: -1 }).limit(limit).select('status createdAt buyer property')
      .populate('buyer', 'name').populate('property', 'title').lean(),
    FraudReport.find().sort({ createdAt: -1 }).limit(limit).select('reason status createdAt reporter property')
      .populate('reporter', 'name').populate('property', 'title').lean()
  ]);
  const feed = [
    ...users.map((u) => ({ type: 'user', date: u.createdAt, actor: u.name, text: `registered as a ${u.role}` })),
    ...properties.map((p) => ({ type: 'property', date: p.createdAt, actor: p.seller ? p.seller.name : 'A seller', text: `listed "${p.title}" in ${p.city}`, refId: p._id })),
    ...bookings.map((b) => ({ type: 'booking', date: b.createdAt, actor: b.buyer ? b.buyer.name : 'A buyer', text: `requested a visit to "${b.property ? b.property.title : 'a deleted listing'}"` })),
    ...reports.map((r) => ({ type: 'report', date: r.createdAt, actor: r.reporter ? r.reporter.name : 'A user', text: `reported "${r.property ? r.property.title : 'a deleted listing'}" (${r.reason.replace(/-/g, ' ')})` }))
  ];
  return feed.sort((a, b) => new Date(b.date) - new Date(a.date)).slice(0, limit);
}

/** GET /api/admin/users?q=&role=&status=&page= */
async function listUsers(req, res) {
  const filter = {};
  const role = str(req.query, 'role');
  const status = str(req.query, 'status');
  const text = str(req.query, 'q');
  if (User.ROLES.includes(role)) filter.role = role;
  if (User.STATUSES.includes(status)) filter.status = status;
  if (text) {
    const rx = new RegExp(escapeRegex(text.slice(0, 80)), 'i');
    filter.$or = [{ name: rx }, { email: rx }];
  }
  const { page, limit, skip } = pagination(req.query, { defaultLimit: 15, maxLimit: 100 });
  const [items, total] = await Promise.all([
    User.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
    User.countDocuments(filter)
  ]);

  // Listing / booking counts for the users on this page.
  const ids = items.map((u) => u._id);
  const [props, buyerBookings] = await Promise.all([
    Property.aggregate([{ $match: { seller: { $in: ids } } }, { $group: { _id: '$seller', count: { $sum: 1 } } }]),
    Booking.aggregate([{ $match: { buyer: { $in: ids } } }, { $group: { _id: '$buyer', count: { $sum: 1 } } }])
  ]);
  const pc = new Map(props.map((r) => [r._id.toString(), r.count]));
  const bc = new Map(buyerBookings.map((r) => [r._id.toString(), r.count]));
  items.forEach((u) => {
    delete u.password;
    u.propertyCount = pc.get(u._id.toString()) || 0;
    u.bookingCount = bc.get(u._id.toString()) || 0;
  });
  return ok(res, items, { pagination: paginationMeta(page, limit, total) });
}

/** PATCH /api/admin/users/:id/status { status: active | suspended } */
async function updateUserStatus(req, res) {
  assertId(req.params.id, 'User');
  const { status } = v(req.body).oneOf('status', User.STATUSES, { required: true, label: 'Status' }).result();
  const user = await User.findById(req.params.id);
  if (!user) throw ApiError.notFound('User not found.');
  if (user._id.equals(req.user._id)) throw ApiError.badRequest('You cannot change the status of your own account.');
  if (user.role === 'admin') throw ApiError.forbidden('Administrator accounts cannot be suspended from the dashboard.');

  user.status = status;
  await user.save();
  return ok(res, user, { message: status === 'suspended' ? `${user.name} has been suspended.` : `${user.name} has been reactivated.` });
}

/** GET /api/admin/properties?q=&status=&page= */
async function listProperties(req, res) {
  const filter = {};
  const status = str(req.query, 'status');
  const text = str(req.query, 'q');
  if (Property.STATUSES.includes(status)) filter.status = status;
  if (text) {
    const rx = new RegExp(escapeRegex(text.slice(0, 80)), 'i');
    filter.$or = [{ title: rx }, { city: rx }, { address: rx }];
  }
  const { page, limit, skip } = pagination(req.query, { defaultLimit: 15, maxLimit: 100 });
  const [items, total] = await Promise.all([
    Property.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit)
      .select('title city price listingType propertyType status images createdAt seller featured')
      .populate('seller', 'name email status').lean(),
    Property.countDocuments(filter)
  ]);
  const ids = items.map((p) => p._id);
  const reports = await FraudReport.aggregate([
    { $match: { property: { $in: ids }, status: 'pending' } },
    { $group: { _id: '$property', count: { $sum: 1 } } }
  ]);
  const rc = new Map(reports.map((r) => [r._id.toString(), r.count]));
  items.forEach((p) => { p.pendingReports = rc.get(p._id.toString()) || 0; });
  return ok(res, items, { pagination: paginationMeta(page, limit, total) });
}

/** PATCH /api/admin/properties/:id/status { status: removed | active } */
async function updatePropertyStatus(req, res) {
  assertId(req.params.id, 'Property');
  const { status } = v(req.body).oneOf('status', ['removed', 'active'], { required: true, label: 'Status' }).result();
  const property = await Property.findById(req.params.id);
  if (!property) throw ApiError.notFound('Property not found.');
  if (status === 'active' && property.status !== 'removed') {
    // Publishing and unpublishing are the seller's decision; admins only undo their own removals.
    throw ApiError.badRequest('Only a removed listing can be restored.');
  }
  if (status === 'removed' && property.status === 'removed') throw ApiError.badRequest('This listing is already removed.');
  property.status = status;
  if (status === 'removed') property.featured = false;
  await property.save();

  if (status === 'removed') {
    await Booking.updateMany(
      { property: property._id, status: { $in: ['pending', 'accepted'] } },
      { $set: { status: 'cancelled', sellerNote: 'This listing was removed by UrbanNest moderation.' } }
    );
  }
  return ok(res, property, { message: status === 'removed' ? 'Listing removed from the platform.' : 'Listing restored.' });
}

/** GET /api/admin/reports?status=&page= */
async function listReports(req, res) {
  const filter = {};
  const status = str(req.query, 'status');
  if (FraudReport.STATUSES.includes(status)) filter.status = status;
  const { page, limit, skip } = pagination(req.query, { defaultLimit: 15, maxLimit: 100 });
  const [items, total] = await Promise.all([
    FraudReport.find(filter).sort({ status: -1, createdAt: -1 }).skip(skip).limit(limit)
      .populate('reporter', 'name email')
      .populate('reviewedBy', 'name')
      .populate({ path: 'property', select: 'title city status images seller', populate: { path: 'seller', select: 'name email status' } })
      .lean(),
    FraudReport.countDocuments(filter)
  ]);
  return ok(res, items, { pagination: paginationMeta(page, limit, total) });
}

/** PATCH /api/admin/reports/:id { status: resolved|dismissed, adminNotes, removeListing } */
async function reviewReport(req, res) {
  assertId(req.params.id, 'Report');
  const data = v(req.body)
    .oneOf('status', ['resolved', 'dismissed'], { required: true, label: 'Decision' })
    .string('adminNotes', { max: 1000, label: 'Notes' })
    .boolean('removeListing')
    .result();
  if (data.removeListing && data.status !== 'resolved') {
    throw ApiError.validation([{ field: 'removeListing', message: 'A listing can only be removed when the report is resolved.' }]);
  }

  const report = await FraudReport.findById(req.params.id);
  if (!report) throw ApiError.notFound('Report not found.');
  if (report.status !== 'pending') throw ApiError.badRequest('This report has already been reviewed.');

  report.status = data.status;
  report.adminNotes = data.adminNotes || '';
  report.reviewedBy = req.user._id;
  report.reviewedAt = new Date();
  await report.save();

  if (data.removeListing) {
    const property = await Property.findById(report.property);
    if (property && property.status !== 'removed') {
      property.status = 'removed';
      property.featured = false;
      await property.save();
      await Booking.updateMany(
        { property: property._id, status: { $in: ['pending', 'accepted'] } },
        { $set: { status: 'cancelled', sellerNote: 'This listing was removed by UrbanNest moderation.' } }
      );
    }
    // Other open reports about the same listing are closed too.
    await FraudReport.updateMany(
      { property: report.property, status: 'pending' },
      { $set: { status: 'resolved', adminNotes: 'Listing removed following another report.', reviewedBy: req.user._id, reviewedAt: new Date() } }
    );
  }
  return ok(res, report, { message: `Report ${data.status}.` });
}

/** GET /api/admin/bookings?status=&page= */
async function listBookings(req, res) {
  const filter = {};
  const status = str(req.query, 'status');
  if (Booking.STATUSES.includes(status)) filter.status = status;
  const { page, limit, skip } = pagination(req.query, { defaultLimit: 15, maxLimit: 100 });
  const [items, total] = await Promise.all([
    Booking.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit)
      .populate('buyer', 'name email').populate('seller', 'name email').populate('property', 'title city')
      .lean(),
    Booking.countDocuments(filter)
  ]);
  return ok(res, items, { pagination: paginationMeta(page, limit, total) });
}

module.exports = {
  getStats, listUsers, updateUserStatus, listProperties, updatePropertyStatus,
  listReports, reviewReport, listBookings
};
