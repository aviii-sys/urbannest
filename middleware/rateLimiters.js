const { rateLimit } = require('express-rate-limit');
const config = require('../config/env');

const handler = (_req, res, _next, options) =>
  res.status(options.statusCode).json({ success: false, message: options.message });

/**
 * Strict limit on login/registration to slow down brute-force attacks.
 * Only failed attempts count, so normal users switching accounts are not locked out.
 */
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: config.authRateLimitMax,
  skipSuccessfulRequests: true,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: 'Too many attempts. Please wait 15 minutes and try again.',
  handler
});

/** Generous general limit for the whole API. */
const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: config.apiRateLimitMax,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: 'Too many requests. Please slow down.',
  handler
});

module.exports = { authLimiter, apiLimiter };
