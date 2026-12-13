const mongoose = require('mongoose');
const bcrypt = require('bcrypt');
const config = require('../config/env');

const ROLES = ['buyer', 'seller', 'admin'];
const STATUSES = ['active', 'suspended'];

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: [true, 'Name is required'], trim: true, minlength: 2, maxlength: 60 },
    email: {
      type: String,
      required: [true, 'Email is required'],
      unique: true,
      lowercase: true,
      trim: true,
      maxlength: 120,
      match: [/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/, 'Invalid email address']
    },
    // Stored as a bcrypt hash. select:false keeps it out of every query by default.
    password: { type: String, required: true, minlength: 8, select: false },
    phone: { type: String, trim: true, match: [/^[6-9]\d{9}$/, 'Invalid Indian mobile number'] },
    role: { type: String, enum: ROLES, default: 'buyer', index: true },
    status: { type: String, enum: STATUSES, default: 'active', index: true },
    lastLoginAt: { type: Date },
    // Tokens issued before this moment are rejected, so changing the password ends other sessions.
    passwordChangedAt: { type: Date }
  },
  { timestamps: true }
);

// Hash the password whenever it is set or changed.
userSchema.pre('save', async function hashPassword() {
  if (!this.isModified('password')) return;
  this.password = await bcrypt.hash(this.password, config.bcryptRounds);
  // Back-dated by one second so the token issued right after the change (iat is in whole seconds) stays valid.
  if (!this.isNew) this.passwordChangedAt = new Date(Date.now() - 1000);
});

userSchema.methods.comparePassword = function comparePassword(candidate) {
  return bcrypt.compare(candidate, this.password);
};

// Never leak the hash, even if a query explicitly selected it.
userSchema.set('toJSON', {
  versionKey: false,
  transform(_doc, ret) {
    delete ret.password;
    delete ret.passwordChangedAt;
    return ret;
  }
});

userSchema.statics.ROLES = ROLES;
userSchema.statics.STATUSES = STATUSES;

module.exports = mongoose.model('User', userSchema);
