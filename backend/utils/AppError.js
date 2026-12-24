/**
 * utils/AppError.js
 * Custom error class that carries an HTTP status code and optional code string.
 * Thrown by services and controllers; caught by the centralized error handler.
 *
 * Usage:
 *   throw new AppError('Insufficient funds', 400, 'INSUFFICIENT_FUNDS');
 */

'use strict';

class AppError extends Error {
  /**
   * @param {string} message    - Human-readable error message
   * @param {number} statusCode - HTTP status code (4xx / 5xx)
   * @param {string} [code]     - Machine-readable error code
   */
  constructor(message, statusCode = 500, code = null) {
    super(message);
    this.name       = 'AppError';
    this.statusCode = statusCode;
    this.code       = code;
    // Maintains proper stack trace in V8
    Error.captureStackTrace(this, this.constructor);
  }
}

module.exports = AppError;
