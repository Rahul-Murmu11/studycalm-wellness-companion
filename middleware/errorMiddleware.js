/**
 * Centralized error-handling middleware.
 * Never exposes stack traces, database URIs, or internal config details.
 */
function errorHandler(err, req, res, _next) {
  // Handle malformed JSON request bodies
  if (err instanceof SyntaxError && err.status === 400 && 'body' in err) {
    return res.status(400).json({
      message: 'Invalid JSON payload.',
    });
  }

  // Handle CORS rejection
  if (err && err.message === 'CORS_NOT_ALLOWED') {
    return res.status(403).json({
      message: 'Origin is not permitted by CORS policy.',
    });
  }

  // Handle Mongoose invalid ObjectId
  if (err && err.name === 'CastError') {
    return res.status(400).json({
      message: 'Invalid identifier format.',
    });
  }

  // Handle Mongoose schema validation errors
  if (err && err.name === 'ValidationError') {
    const messages = Object.values(err.errors || {}).map((e) => e.message);
    return res.status(400).json({
      message: messages[0] || 'Validation failed.',
      errors: messages,
    });
  }

  // Handle MongoDB duplicate key errors
  if (err && err.code === 11000) {
    return res.status(409).json({
      message: 'A record with this unique value already exists.',
    });
  }

  // Handle JWT errors if forwarded
  if (err && (err.name === 'JsonWebTokenError' || err.name === 'TokenExpiredError')) {
    return res.status(401).json({
      message: 'Invalid or expired authentication token.',
    });
  }

  const statusCode =
    err && Number.isInteger(err.statusCode) && err.statusCode >= 400 && err.statusCode < 600
      ? err.statusCode
      : 500;

  // Log safe summary server-side without secrets
  console.error(
    `[error] ${req.method} ${req.originalUrl} -> ${statusCode}:`,
    err && err.message ? err.message : 'Unknown error'
  );

  return res.status(statusCode).json({
    message:
      statusCode >= 500
        ? 'Something went wrong on the server. Please try again later.'
        : err.message || 'Request could not be processed.',
  });
}

module.exports = errorHandler;
