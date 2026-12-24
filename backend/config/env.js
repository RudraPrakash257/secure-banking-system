/**
 * config/env.js
 * Validates that all required environment variables are set at startup.
 * Fails fast with a descriptive error rather than crashing mid-request.
 */

'use strict';

const REQUIRED_VARS = [
  'NODE_ENV',
  'PORT',
  'DB_HOST',
  'DB_PORT',
  'DB_NAME',
  'DB_USER',
  'DB_PASSWORD',
  'JWT_SECRET',
  'JWT_EXPIRES_IN',
];

function validateEnv() {
  const missing = REQUIRED_VARS.filter((v) => !process.env[v]);

  if (missing.length > 0) {
    throw new Error(
      `[ENV] Missing required environment variables:\n  ${missing.join('\n  ')}\n` +
        'Copy .env.example → .env and fill in all values.'
    );
  }

  // Warn if running with a weak JWT secret
  if (process.env.JWT_SECRET.length < 32) {
    console.warn('[ENV] WARNING: JWT_SECRET is shorter than 32 characters. Use a stronger secret in production.');
  }
}

module.exports = { validateEnv };
