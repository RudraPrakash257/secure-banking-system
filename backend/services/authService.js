/**
 * services/authService.js
 * Pure business logic for authentication.
 * No Express objects here — controllers handle req/res.
 */

'use strict';

const bcrypt = require('bcryptjs');
const jwt    = require('jsonwebtoken');

const ROUNDS = parseInt(process.env.BCRYPT_ROUNDS, 10) || 12;

// Compared when the email is unknown. Must be well-formed (60 characters): bcrypt rejects
// a malformed hash instantly, and that speed would reveal which emails have accounts.
const NO_USER_HASH = `$2b$${String(ROUNDS).padStart(2, '0')}$${'x'.repeat(53)}`;

// ─── Password ─────────────────────────────────────────────

/**
 * Hash a plain-text password.
 * @param {string} password
 * @returns {Promise<string>} bcrypt hash
 */
async function hashPassword(password) {
  return bcrypt.hash(password, ROUNDS);
}

/**
 * Compare a plain-text password against a stored hash.
 * @param {string} password
 * @param {string} [hash] - leave out when the user does not exist
 * @returns {Promise<boolean>}
 */
async function comparePassword(password, hash = NO_USER_HASH) {
  return bcrypt.compare(password, hash);
}

// ─── JWT ──────────────────────────────────────────────────

/**
 * Sign an access token.
 * @param {{ id, email, role }} payload
 * @returns {string} signed JWT
 */
function generateAccessToken(payload) {
  return jwt.sign(
    { sub: payload.id, email: payload.email, role: payload.role },
    process.env.JWT_SECRET,
    { expiresIn: process.env.JWT_EXPIRES_IN || '15m' }
  );
}

/**
 * Verify and decode an access token.
 * Throws JsonWebTokenError / TokenExpiredError on failure.
 * @param {string} token
 * @returns {{ sub, email, role, iat, exp }}
 */
function verifyAccessToken(token) {
  return jwt.verify(token, process.env.JWT_SECRET);
}

module.exports = {
  hashPassword,
  comparePassword,
  generateAccessToken,
  verifyAccessToken,
};
