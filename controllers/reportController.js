const FraudReport = require('../models/FraudReport');
const Property = require('../models/Property');
const ApiError = require('../utils/ApiError');
const { v } = require('../utils/validation');
const { ok, created } = require('../utils/respond');

/** POST /api/reports  (buyer) { propertyId, reason, description } */
async function createReport(req, res) {
  const check = v(req.body)
    .objectId('propertyId', { label: 'Property' })
    .oneOf('reason', FraudReport.REASONS, { required: true, label: 'Reason' })
    .string('description', { max: 1000, label: 'Description' });
  if (req.body.reason === 'other') {
    check.custom('description', (check.values.description || '').length >= 10, 'Please describe the problem (at least 10 characters).');
  }
  const data = check.result();

  const property = await Property.findById(data.propertyId).select('status');
  if (!property || property.status === 'removed') throw ApiError.notFound('Property not found.');

  const duplicate = await FraudReport.exists({ reporter: req.user._id, property: property._id, status: 'pending' });
  if (duplicate) throw ApiError.conflict('You have already reported this listing. Our team is reviewing it.');

  const report = await FraudReport.create({
    reporter: req.user._id,
    property: property._id,
    reason: data.reason,
    description: data.description || ''
  });
  return created(res, report, { message: 'Thank you. Our team will review this listing.' });
}

/** GET /api/reports/mine  (buyer) */
async function getMyReports(req, res) {
  const items = await FraudReport.find({ reporter: req.user._id })
    .sort({ createdAt: -1 })
    .select('-reviewedBy')
    .populate('property', 'title city images status')
    .lean();
  return ok(res, items);
}

/** GET /api/reports/reasons — public list of allowed reasons. */
function getReasons(_req, res) {
  return ok(res, FraudReport.REASONS);
}

module.exports = { createReport, getMyReports, getReasons };
