/**
 * middleware/errorHandler.js
 * Centralized error-handling middleware (must be registered LAST in app.js).
 *
 * Maps known error types to appropriate HTTP status codes and prevents
 * leaking stack traces or internal DB details to clients in production.
 */

'use strict';

const logger = require('../utils/logger');

// PostgreSQL error codes we want to surface as user-friendly messages
const PG_ERROR_MAP = {
  '23505': { status: 409, message: 'A record with that value already exists.' }, // unique_violation
  '23503': { status: 400, message: 'Referenced record does not exist.' },         // foreign_key_violation
  '23514': { status: 400, message: 'Value violates a database constraint.' },     // check_violation
  '23502': { status: 400, message: 'A required field is missing.' },              // not_null_violation
  '22003': { status: 400, message: 'Amount or resulting balance is too large.' },      // numeric_value_out_of_range
};

// eslint-disable-next-line no-unused-vars
function errorHandler(err, req, res, next) {
  const isProd = process.env.NODE_ENV === 'production';

  // Always log the full error server-side
  logger.error(`[ErrorHandler] ${req.method} ${req.path} — ${err.message}`);
  if (!isProd) logger.error(err.stack);

  // --- PostgreSQL errors ---
  if (err.code && PG_ERROR_MAP[err.code]) {
    const mapped = PG_ERROR_MAP[err.code];
    return res.status(mapped.status).json({
      success: false,
      error:   mapped.message,
      code:    err.code,
    });
  }

  // --- JWT errors ---
  if (err.name === 'JsonWebTokenError') {
    return res.status(401).json({ success: false, error: 'Invalid token.' });
  }
  if (err.name === 'TokenExpiredError') {
    return res.status(401).json({ success: false, error: 'Token has expired.' });
  }

  // --- Validation errors (express-validator result passed as error) ---
  if (err.type === 'validation') {
    return res.status(422).json({ success: false, error: err.message, details: err.details });
  }

  // --- Application-level errors with explicit status ---
  if (err.statusCode) {
    return res.status(err.statusCode).json({
      success: false,
      error:   err.message,
      ...(err.code ? { code: err.code } : {}),
    });
  }

  // --- Generic fallback ---
  const status  = err.status || 500;
  const message = isProd ? 'An unexpected error occurred.' : err.message;

  return res.status(status).json({ success: false, error: message });
}

module.exports = errorHandler;
