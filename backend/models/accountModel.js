/**
 * models/accountModel.js
 * All SQL queries for the `accounts` table.
 * The `findByIdForUpdate` variant uses SELECT … FOR UPDATE for atomic transfers.
 */

'use strict';

const { query } = require('../config/db');

const PUBLIC_FIELDS = `
  id, user_id, account_number, account_type, balance, is_active, created_at, updated_at
`;

/**
 * List all active accounts belonging to a user.
 * @param {number} userId
 * @returns {Promise<object[]>}
 */
async function findByUserId(userId) {
  const result = await query(
    `SELECT ${PUBLIC_FIELDS} FROM accounts WHERE user_id = $1 ORDER BY created_at ASC`,
    [userId]
  );
  return result.rows;
}

/**
 * Find a single account by its PK.
 * @param {number} id
 * @returns {Promise<object|null>}
 */
async function findById(id) {
  const result = await query(
    `SELECT ${PUBLIC_FIELDS} FROM accounts WHERE id = $1 LIMIT 1`,
    [id]
  );
  return result.rows[0] || null;
}

/**
 * Find an account by PK with a row-level lock (FOR UPDATE).
 * MUST be called inside a BEGIN … COMMIT block via a PoolClient.
 * Prevents concurrent transfers from reading a stale balance.
 *
 * @param {PoolClient} client  - Active transaction client
 * @param {number}     id
 * @returns {Promise<object|null>}
 */
async function findByIdForUpdate(client, id) {
  const result = await client.query(
    `SELECT ${PUBLIC_FIELDS} FROM accounts WHERE id = $1 LIMIT 1 FOR UPDATE`,
    [id]
  );
  return result.rows[0] || null;
}

/**
 * Find account by account_number (used for transfers by account number).
 * @param {string} accountNumber
 * @returns {Promise<object|null>}
 */
async function findByAccountNumber(accountNumber) {
  const result = await query(
    `SELECT ${PUBLIC_FIELDS} FROM accounts WHERE account_number = $1 LIMIT 1`,
    [accountNumber]
  );
  return result.rows[0] || null;
}

/**
 * Create a new account for a user.
 * @param {{ userId, accountNumber, accountType, initialBalance? }} data
 * @returns {Promise<object>}
 */
async function create({ userId, accountNumber, accountType = 'checking', initialBalance = 0 }) {
  const result = await query(
    `INSERT INTO accounts (user_id, account_number, account_type, balance)
     VALUES ($1, $2, $3, $4)
     RETURNING ${PUBLIC_FIELDS}`,
    [userId, accountNumber, accountType, initialBalance]
  );
  return result.rows[0];
}

/**
 * Update an account's balance in-transaction.
 * MUST be called with a PoolClient (inside a transaction).
 *
 * @param {PoolClient}     client
 * @param {number}         id
 * @param {string|number}  newBalance
 * @returns {Promise<object>}
 */
async function updateBalance(client, id, newBalance) {
  const result = await client.query(
    `UPDATE accounts SET balance = $1 WHERE id = $2
     RETURNING ${PUBLIC_FIELDS}`,
    [newBalance, id]
  );
  return result.rows[0];
}

/**
 * List all accounts (admin view) with joined user info.
 * @param {{ limit?, offset? }} opts
 * @returns {Promise<object[]>}
 */
async function findAll({ limit = 50, offset = 0 } = {}) {
  const result = await query(
    `SELECT a.${PUBLIC_FIELDS.trim().split(',').map(f => `a.${f.trim()}`).join(', a.')},
            u.email, u.first_name, u.last_name
     FROM accounts a
     JOIN users u ON u.id = a.user_id
     ORDER BY a.created_at DESC
     LIMIT $1 OFFSET $2`,
    [limit, offset]
  );
  return result.rows;
}

/**
 * Set is_active on an account (admin).
 * @param {number} id
 * @param {boolean} isActive
 * @returns {Promise<object|null>}
 */
async function setActive(id, isActive) {
  const result = await query(
    `UPDATE accounts SET is_active = $1 WHERE id = $2 RETURNING ${PUBLIC_FIELDS}`,
    [isActive, id]
  );
  return result.rows[0] || null;
}

module.exports = {
  findByUserId,
  findById,
  findByIdForUpdate,
  findByAccountNumber,
  create,
  updateBalance,
  findAll,
  setActive,
};
