/**
 * utils/response.js
 * Standardized JSON response helpers.
 * Every endpoint returns the same envelope shape so clients can be consistent.
 *
 *  Success: { success: true,  data:    <payload>, message: <optional> }
 *  Error:   { success: false, error:   <message>, code: <optional>   }
 */

'use strict';

/**
 * Send a successful response.
 * @param {Response} res
 * @param {*}        data    - Payload to send
 * @param {string}   [message]
 * @param {number}   [statusCode=200]
 */
function sendSuccess(res, data, message = null, statusCode = 200) {
  const body = { success: true };
  if (message) body.message = message;
  if (data !== undefined && data !== null) body.data = data;
  return res.status(statusCode).json(body);
}

/**
 * Send an error response.
 * @param {Response} res
 * @param {string}   message
 * @param {number}   [statusCode=500]
 * @param {string}   [code]   - Machine-readable error code
 */
function sendError(res, message, statusCode = 500, code = null) {
  const body = { success: false, error: message };
  if (code) body.code = code;
  return res.status(statusCode).json(body);
}

module.exports = { sendSuccess, sendError };
