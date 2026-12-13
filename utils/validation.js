/**
 * Small, dependency-free validation helpers used by the request validators.
 * Each validator collects errors as { field, message } objects so the
 * frontend can show them next to the right form field.
 */
const mongoose = require('mongoose');
const ApiError = require('./ApiError');

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const PHONE_RE = /^[6-9]\d{9}$/; // Indian mobile number, 10 digits
const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;

class Validator {
  constructor(source) {
    this.src = source || {};
    this.errors = [];
    this.values = {};
  }

  add(field, message) {
    if (!this.errors.some((e) => e.field === field)) this.errors.push({ field, message });
  }

  /** Read a string field: trims it and checks type/length. */
  string(field, { required = false, min = 0, max = 5000, label = field, pattern, patternMsg } = {}) {
    let v = this.src[field];
    if (v === undefined || v === null || v === '') {
      if (required) this.add(field, `${label} is required.`);
      return this;
    }
    if (typeof v !== 'string') { this.add(field, `${label} must be text.`); return this; }
    v = v.trim();
    if (required && !v) { this.add(field, `${label} is required.`); return this; }
    if (v.length < min) this.add(field, `${label} must be at least ${min} characters.`);
    else if (v.length > max) this.add(field, `${label} must be at most ${max} characters.`);
    else if (pattern && v && !pattern.test(v)) this.add(field, patternMsg || `${label} is invalid.`);
    else this.values[field] = v;
    return this;
  }

  email(field = 'email', { required = true } = {}) {
    this.string(field, { required, max: 120, label: 'Email', pattern: EMAIL_RE, patternMsg: 'Enter a valid email address.' });
    if (this.values[field]) this.values[field] = this.values[field].toLowerCase();
    return this;
  }

  phone(field = 'phone', { required = false } = {}) {
    const raw = this.src[field];
    if (typeof raw === 'string') this.src = { ...this.src, [field]: raw.replace(/[\s-]/g, '').replace(/^\+91/, '') };
    return this.string(field, { required, label: 'Phone number', pattern: PHONE_RE, patternMsg: 'Enter a valid 10-digit Indian mobile number.' });
  }

  password(field = 'password', { label = 'Password' } = {}) {
    const v = this.src[field];
    if (typeof v !== 'string' || !v) { this.add(field, `${label} is required.`); return this; }
    if (v.length < 8 || v.length > 72) this.add(field, `${label} must be 8 to 72 characters long.`);
    else if (!/[A-Za-z]/.test(v) || !/\d/.test(v)) this.add(field, `${label} must contain at least one letter and one number.`);
    else this.values[field] = v;
    return this;
  }

  /** Number field. Accepts numeric strings (multipart forms send strings). */
  number(field, { required = false, min = -Infinity, max = Infinity, integer = false, label = field } = {}) {
    const raw = this.src[field];
    if (raw === undefined || raw === null || raw === '') {
      if (required) this.add(field, `${label} is required.`);
      return this;
    }
    if (typeof raw !== 'number' && typeof raw !== 'string') { this.add(field, `${label} must be a number.`); return this; }
    const n = Number(raw);
    if (!Number.isFinite(n)) this.add(field, `${label} must be a number.`);
    else if (integer && !Number.isInteger(n)) this.add(field, `${label} must be a whole number.`);
    else if (n < min || n > max) this.add(field, `${label} must be between ${min} and ${max}.`);
    else this.values[field] = n;
    return this;
  }

  oneOf(field, allowed, { required = false, label = field } = {}) {
    const v = this.src[field];
    if (v === undefined || v === null || v === '') {
      if (required) this.add(field, `${label} is required.`);
      return this;
    }
    if (typeof v !== 'string' || !allowed.includes(v)) this.add(field, `${label} must be one of: ${allowed.join(', ')}.`);
    else this.values[field] = v;
    return this;
  }

  objectId(field, { required = true, label = field } = {}) {
    const v = this.src[field];
    if (!v) { if (required) this.add(field, `${label} is required.`); return this; }
    if (typeof v !== 'string' || !mongoose.isValidObjectId(v)) this.add(field, `${label} is not a valid id.`);
    else this.values[field] = v;
    return this;
  }

  boolean(field) {
    const v = this.src[field];
    if (v === undefined) return this;
    if (v === true || v === 'true') this.values[field] = true;
    else if (v === false || v === 'false') this.values[field] = false;
    else this.add(field, `${field} must be true or false.`);
    return this;
  }

  /** Array of short strings, accepts a JSON string or a real array. */
  stringArray(field, { maxItems = 30, maxLen = 60, label = field } = {}) {
    let v = this.src[field];
    if (v === undefined || v === '') return this;
    if (typeof v === 'string') {
      try { v = JSON.parse(v); } catch { v = v.split(','); }
    }
    if (!Array.isArray(v)) { this.add(field, `${label} must be a list.`); return this; }
    const clean = [...new Set(v.filter((x) => typeof x === 'string').map((x) => x.trim()).filter(Boolean))];
    if (clean.length > maxItems) this.add(field, `${label} can have at most ${maxItems} items.`);
    else if (clean.some((x) => x.length > maxLen)) this.add(field, `Each ${label} entry must be at most ${maxLen} characters.`);
    else this.values[field] = clean;
    return this;
  }

  custom(field, condition, message) {
    if (!condition) this.add(field, message);
    return this;
  }

  /** Throws a 422 ApiError if any rule failed, otherwise returns cleaned values. */
  result() {
    if (this.errors.length) throw ApiError.validation(this.errors);
    return this.values;
  }
}

const v = (source) => new Validator(source);

/** Escape user text before using it inside a RegExp (prevents ReDoS / regex injection). */
const escapeRegex = (s) => String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Parse positive integer pagination values with sane bounds. */
function pagination(query, { defaultLimit = 12, maxLimit = 50 } = {}) {
  const page = Math.max(1, parseInt(query.page, 10) || 1);
  const limit = Math.min(maxLimit, Math.max(1, parseInt(query.limit, 10) || defaultLimit));
  return { page, limit, skip: (page - 1) * limit };
}

function paginationMeta(page, limit, total) {
  return { page, limit, total, pages: Math.max(1, Math.ceil(total / limit)) };
}

/** Assert that a route parameter is a valid ObjectId, otherwise 404. */
function assertId(id, what = 'Resource') {
  if (!mongoose.isValidObjectId(id)) throw ApiError.notFound(`${what} not found.`);
}

module.exports = { v, Validator, escapeRegex, pagination, paginationMeta, assertId, TIME_RE, EMAIL_RE, PHONE_RE };
