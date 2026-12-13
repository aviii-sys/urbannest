/**
 * An error with an HTTP status code. Controllers throw these and the
 * central error handler converts them into a consistent JSON response.
 */
class ApiError extends Error {
  constructor(statusCode, message, errors) {
    super(message);
    this.statusCode = statusCode;
    if (errors) this.errors = errors;
  }

  static badRequest(msg, errors) { return new ApiError(400, msg, errors); }
  static unauthorized(msg = 'Please log in to continue.') { return new ApiError(401, msg); }
  static forbidden(msg = 'You do not have permission to perform this action.') { return new ApiError(403, msg); }
  static notFound(msg = 'Resource not found.') { return new ApiError(404, msg); }
  static conflict(msg) { return new ApiError(409, msg); }
  static validation(errors) { return new ApiError(422, 'Please correct the highlighted fields.', errors); }
}

module.exports = ApiError;
