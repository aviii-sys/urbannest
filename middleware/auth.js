const config = require('../config/env');
const ApiError = require('../utils/ApiError');
const { verifyToken, clearAuthCookie } = require('../utils/token');
const User = require('../models/User');

/** Token from the httpOnly cookie (browser) or Authorization: Bearer header (Postman, scripts). */
function extractToken(req) {
  const header = req.headers.authorization;
  if (header && header.startsWith('Bearer ')) return header.slice(7).trim();
  return req.cookies ? req.cookies[config.cookieName] : undefined;
}

async function loadUser(token) {
  let payload;
  try {
    payload = verifyToken(token);
  } catch {
    return null;
  }
  // The role and status are always read from the database, never trusted from the token,
  // so suspensions and role changes take effect immediately.
  const user = await User.findById(payload.sub);
  // A token issued before the last password change is no longer valid.
  if (user && user.passwordChangedAt && payload.iat * 1000 < user.passwordChangedAt.getTime()) return null;
  return user;
}

/** Require a valid, active user. Sets req.user. */
async function protect(req, res, next) {
  const token = extractToken(req);
  if (!token) throw ApiError.unauthorized();
  const user = await loadUser(token);
  if (!user) {
    clearAuthCookie(res);
    throw ApiError.unauthorized('Your session has expired. Please log in again.');
  }
  if (user.status !== 'active') {
    clearAuthCookie(res);
    throw ApiError.forbidden('Your account has been suspended. Please contact support.');
  }
  req.user = user;
  next();
}

/** Attach req.user if a valid token is present, but do not require it. */
async function optionalAuth(req, _res, next) {
  const token = extractToken(req);
  if (token) {
    const user = await loadUser(token);
    if (user && user.status === 'active') req.user = user;
  }
  next();
}

/** Role-based authorisation. Use after protect: authorize('seller', 'admin'). */
function authorize(...roles) {
  return (req, _res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
      throw ApiError.forbidden(`This action is only available to ${roles.join(' or ')} accounts.`);
    }
    next();
  };
}

module.exports = { protect, optionalAuth, authorize };
