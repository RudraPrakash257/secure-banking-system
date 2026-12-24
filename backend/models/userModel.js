/**
 * models/userModel.js
 * All SQL queries related to the `users` table.
 * Returns plain JS objects (no ORM instances).
 * Uses parameterized queries throughout — no string concatenation.
 */

'use strict';

const { query } = require('../config/db');

// Columns returned to the application — never expose password_hash
const PUBLIC_FIELDS = `
  id, email, first_name, last_name, role, is_active, created_at, updated_at
`;

/**
 * Find a user by email (used during login — includes password_hash).
 * @param {string} email
 * @returns {Promise<object|null>}
 */
async function findByEmail(email) {
  const result = await query(
    `SELECT id, email, password_hash, first_name, last_name, role, is_active
     FROM users
     WHERE email = $1
     LIMIT 1`,
    [email.toLowerCase().trim()]
  );
  return result.rows[0] || null;
}

/**
 * Find a user by primary key (safe — excludes password_hash).
 * @param {number} id
 * @returns {Promise<object|null>}
 */
async function findById(id) {
  const result = await query(
    `SELECT ${PUBLIC_FIELDS} FROM users WHERE id = $1 LIMIT 1`,
    [id]
  );
  return result.rows[0] || null;
}

/**
 * Create a new user.
 * @param {{ email, passwordHash, firstName, lastName, role? }} data
 * @returns {Promise<object>} created user (no password_hash)
 */
async function create({ email, passwordHash, firstName, lastName, role = 'user' }) {
  const result = await query(
    `INSERT INTO users (email, password_hash, first_name, last_name, role)
     VALUES ($1, $2, $3, $4, $5)
     RETURNING ${PUBLIC_FIELDS}`,
    [email.toLowerCase().trim(), passwordHash, firstName.trim(), lastName.trim(), role]
  );
  return result.rows[0];
}

/**
 * Update user profile fields (first_name, last_name).
 * @param {number} id
 * @param {{ firstName?, lastName? }} fields
 * @returns {Promise<object|null>}
 */
async function update(id, { firstName, lastName }) {
  // Build SET clause dynamically for only provided fields
  const updates = [];
  const values  = [];
  let   idx     = 1;

  if (firstName !== undefined) { updates.push(`first_name = $${idx++}`); values.push(firstName.trim()); }
  if (lastName  !== undefined) { updates.push(`last_name  = $${idx++}`); values.push(lastName.trim());  }

  if (updates.length === 0) return findById(id);

  values.push(id);
  const result = await query(
    `UPDATE users SET ${updates.join(', ')} WHERE id = $${idx} RETURNING ${PUBLIC_FIELDS}`,
    values
  );
  return result.rows[0] || null;
}

/**
 * Set a user's is_active flag (admin operation).
 * @param {number} id
 * @param {boolean} isActive
 * @returns {Promise<object|null>}
 */
async function setActive(id, isActive) {
  const result = await query(
    `UPDATE users SET is_active = $1 WHERE id = $2 RETURNING ${PUBLIC_FIELDS}`,
    [isActive, id]
  );
  return result.rows[0] || null;
}

/**
 * List all users (admin operation) with optional pagination.
 * @param {{ limit?, offset? }} opts
 * @returns {Promise<object[]>}
 */
async function findAll({ limit = 50, offset = 0 } = {}) {
  const result = await query(
    `SELECT ${PUBLIC_FIELDS} FROM users ORDER BY created_at DESC LIMIT $1 OFFSET $2`,
    [limit, offset]
  );
  return result.rows;
}

/**
 * Count total users (for pagination metadata).
 * @returns {Promise<number>}
 */
async function count() {
  const result = await query('SELECT COUNT(*) AS total FROM users', []);
  return parseInt(result.rows[0].total, 10);
}

module.exports = { findByEmail, findById, create, update, setActive, findAll, count };
