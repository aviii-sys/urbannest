const multer = require('multer');
const config = require('../config/env');
const { removeFiles } = require('./upload');

/** 404 for unknown API routes. */
function apiNotFound(req, res) {
  res.status(404).json({ success: false, message: `API route not found: ${req.method} ${req.originalUrl}` });
}

/**
 * Central error handler. Converts every error into
 * { success: false, message, errors? } with an appropriate status code.
 * Internal details are logged, never sent to the client.
 */
// eslint-disable-next-line no-unused-vars
function errorHandler(err, req, res, _next) {
  // If a request uploaded files and then failed, remove the orphaned files.
  if (req.files && req.files.length) removeFiles(req.files);

  let status = err.statusCode || err.status || 500;
  let message = err.message || 'Something went wrong.';
  let errors = err.errors && Array.isArray(err.errors) ? err.errors : undefined;

  if (err instanceof multer.MulterError) {
    status = err.code === 'LIMIT_FILE_SIZE' ? 413 : 422;
    message = {
      LIMIT_FILE_SIZE: `Each image must be smaller than ${config.maxUploadMb} MB.`,
      LIMIT_FILE_COUNT: `You can upload at most ${config.maxImagesPerProperty} images.`,
      LIMIT_UNEXPECTED_FILE: 'Unexpected file field. Use the "images" field.'
    }[err.code] || 'Image upload failed.';
  } else if (err.name === 'ValidationError' && err.errors && !Array.isArray(err.errors)) {
    status = 422;
    message = 'Please correct the highlighted fields.';
    errors = Object.values(err.errors).map((e) => ({ field: e.path, message: e.message }));
  } else if (err.name === 'CastError') {
    status = 400;
    message = `Invalid value for ${err.path}.`;
  } else if (err.code === 11000) {
    status = 409;
    const field = Object.keys(err.keyPattern || {})[0];
    message = field === 'email' ? 'An account with this email already exists.' : 'This record already exists.';
  } else if (err.type === 'entity.parse.failed') {
    status = 400;
    message = 'Malformed JSON in request body.';
  } else if (err.type === 'entity.too.large') {
    status = 413;
    message = 'Request body is too large.';
  }

  if (status >= 500) {
    if (!config.isTest) console.error('[error]', err);
    message = config.isProduction ? 'Internal server error.' : message;
  }

  const body = { success: false, message };
  if (errors) body.errors = errors;
  res.status(status).json(body);
}

module.exports = { errorHandler, apiNotFound };
