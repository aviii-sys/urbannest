const jwt = require('jsonwebtoken');
const config = require('../config/env');

const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;

function signToken(user) {
  return jwt.sign({ sub: user._id.toString(), role: user.role }, config.jwtSecret, {
    expiresIn: config.jwtExpiresIn,
    algorithm: 'HS256'
  });
}

function verifyToken(token) {
  return jwt.verify(token, config.jwtSecret, { algorithms: ['HS256'] });
}

/**
 * The browser keeps the JWT in an httpOnly cookie, so page scripts (and any
 * injected script) can never read it. SameSite=Strict blocks cross-site
 * requests from carrying the cookie (CSRF protection).
 */
const cookieOptions = () => ({
  httpOnly: true,
  sameSite: 'strict',
  secure: config.isProduction,
  maxAge: SEVEN_DAYS_MS,
  path: '/'
});

function setAuthCookie(res, token) {
  res.cookie(config.cookieName, token, cookieOptions());
}

function clearAuthCookie(res) {
  const { maxAge, ...opts } = cookieOptions();
  res.clearCookie(config.cookieName, opts);
}

module.exports = { signToken, verifyToken, setAuthCookie, clearAuthCookie };
