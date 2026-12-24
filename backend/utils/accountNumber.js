/**
 * utils/accountNumber.js
 * Generates unique, zero-padded account numbers.
 * Format: ACC-XXXXXXXXXX (10 digits, sequential via DB sequence)
 */

'use strict';

const { query } = require('../config/db');

/**
 * Generate a unique account number using the DB to ensure no race conditions.
 * Uses the accounts_id_seq to derive a unique suffix.
 * @returns {Promise<string>} e.g. "ACC-0000000042"
 */
async function generateAccountNumber() {
  // Use PostgreSQL's sequence directly for uniqueness
  const result = await query("SELECT nextval('accounts_id_seq') AS seq", []);
  const seq    = result.rows[0].seq;
  return `ACC-${String(seq).padStart(10, '0')}`;
}

module.exports = { generateAccountNumber };
