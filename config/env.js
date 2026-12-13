/**
 * Centralised configuration. All secrets come from environment variables
 * (see .env.example). Nothing secret is hard-coded in the source.
 */
const os = require('os');
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '..', '.env'), quiet: true });

const env = process.env.NODE_ENV || 'development';
const isTest = env === 'test';
const isVercel = Boolean(process.env.VERCEL);

const config = {
  env,
  isProduction: env === 'production',
  isTest,
  isVercel,
  port: parseInt(process.env.PORT, 10) || 3000,
  mongoUri: process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/urbannest',
  jwtSecret: process.env.JWT_SECRET || (isTest ? 'test-only-secret-not-for-production-use' : ''),
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  cookieName: 'un_token',
  bcryptRounds: parseInt(process.env.BCRYPT_ROUNDS, 10) || 10,
  uploadDir: process.env.UPLOAD_DIR || (isVercel ? path.join(os.tmpdir(), 'urbannest-uploads') : path.join(__dirname, '..', 'uploads')),
  blobToken: process.env.BLOB_READ_WRITE_TOKEN || '',
  maxUploadMb: parseInt(process.env.MAX_UPLOAD_MB, 10) || 5,
  maxImagesPerProperty: 8,
  authRateLimitMax: parseInt(process.env.AUTH_RATE_LIMIT_MAX, 10) || (isTest ? 1000 : 20),
  apiRateLimitMax: parseInt(process.env.API_RATE_LIMIT_MAX, 10) || (isTest ? 10000 : 600)
};

/** Fail fast if a required secret is missing or obviously weak. */
config.assertValid = function assertValid() {
  if (!config.jwtSecret || config.jwtSecret.length < 32) {
    throw new Error('JWT_SECRET must be set in .env and be at least 32 characters long. See .env.example.');
  }
};

module.exports = config;
