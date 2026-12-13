const bcrypt = require('bcrypt');
const User = require('../models/User');
const ApiError = require('../utils/ApiError');
const { v } = require('../utils/validation');
const { ok, created } = require('../utils/respond');
const { signToken, setAuthCookie, clearAuthCookie } = require('../utils/token');

const DASHBOARDS = { buyer: '/buyer', seller: '/seller', admin: '/admin' };

// Used to keep login timing similar whether or not the email exists.
const DUMMY_HASH = bcrypt.hashSync('timing-equaliser-password-1', 10);

function sessionPayload(user, token) {
  return { user, token, redirect: DASHBOARDS[user.role] };
}

/** POST /api/auth/register  — public registration for buyers and sellers only. */
async function register(req, res) {
  const role = req.body.role;
  const data = v(req.body)
    .string('name', { required: true, min: 2, max: 60, label: 'Name' })
    .email('email')
    .password('password')
    .phone('phone', { required: role === 'seller' })
    // "admin" is deliberately not accepted here. Admins are created by the seed script.
    .oneOf('role', ['buyer', 'seller'], { required: true, label: 'Account type' })
    .result();

  const exists = await User.exists({ email: data.email });
  if (exists) throw new ApiError(409, 'An account with this email already exists.', [{ field: 'email', message: 'This email is already registered.' }]);

  const user = await User.create(data);
  const token = signToken(user);
  setAuthCookie(res, token);
  return created(res, sessionPayload(user, token), { message: 'Account created successfully.' });
}

/** POST /api/auth/login */
async function login(req, res) {
  const { email, password } = v(req.body)
    .email('email')
    .string('password', { required: true, max: 200, label: 'Password' })
    .result();

  const user = await User.findOne({ email }).select('+password');
  const valid = await bcrypt.compare(password, user ? user.password : DUMMY_HASH);
  if (!user || !valid) throw ApiError.unauthorized('Invalid email or password.');
  if (user.status !== 'active') throw ApiError.forbidden('Your account has been suspended. Please contact support.');

  user.lastLoginAt = new Date();
  await user.save({ validateModifiedOnly: true });

  const token = signToken(user);
  setAuthCookie(res, token);
  return ok(res, sessionPayload(user, token), { message: 'Logged in successfully.' });
}

/** POST /api/auth/logout */
async function logout(_req, res) {
  clearAuthCookie(res);
  return ok(res, null, { message: 'Logged out.' });
}

/** GET /api/auth/me */
async function me(req, res) {
  return ok(res, { user: req.user, redirect: DASHBOARDS[req.user.role] });
}

/** GET /api/auth/session — like /me but returns user: null for guests instead of 401 (used by the frontend). */
async function session(req, res) {
  if (!req.user) return ok(res, { user: null, redirect: null });
  return ok(res, { user: req.user, redirect: DASHBOARDS[req.user.role] });
}

module.exports = { register, login, logout, me, session };
