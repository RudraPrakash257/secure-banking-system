/**
 * models/transactionModel.js
 * All SQL queries for the `transactions` table.
 */

'use strict';

const { query } = require('../config/db');

/**
 * Insert a transaction record inside an open transaction (uses client).
 * @param {PoolClient} client
 * @param {{ fromAccountId?, toAccountId?, type, amount, balanceBefore, balanceAfter, description?, status? }} data
 * @returns {Promise<object>}
 */
async function create(client, {
  fromAccountId = null,
  toAccountId   = null,
  type,
  amount,
  balanceBefore,
  balanceAfter,
  description   = null,
  status        = 'completed',
}) {
  const result = await client.query(
    `INSERT INTO transactions
       (from_account_id, to_account_id, type, amount, balance_before, balance_after, description, status)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
     RETURNING *`,
    [fromAccountId, toAccountId, type, amount, balanceBefore, balanceAfter, description, status]
  );
  return result.rows[0];
}

/**
 * Fetch transactions for a specific account (both from and to sides).
 * Supports pagination, type filter, and date range.
 *
 * @param {number} accountId
 * @param {{ limit?, offset?, type?, startDate?, endDate?, search? }} opts
 * @returns {Promise<{ rows: object[], total: number }>}
 */
async function findByAccountId(accountId, {
  limit     = 20,
  offset    = 0,
  type      = null,
  startDate = null,
  endDate   = null,
  search    = null,
} = {}) {
  const conditions = ['(t.from_account_id = $1 OR t.to_account_id = $1)'];
  const values     = [accountId];
  let   idx        = 2;

  if (type)      { conditions.push(`t.type = $${idx++}`);                     values.push(type);      }
  if (startDate) { conditions.push(`t.created_at >= $${idx++}`);               values.push(startDate); }
  if (endDate)   { conditions.push(`t.created_at <= $${idx++}`);               values.push(endDate);   }
  if (search)    { conditions.push(`t.description ILIKE $${idx++}`);           values.push(`%${search}%`); }

  const where = conditions.join(' AND ');

  // Count total for pagination
  const countResult = await query(
    `SELECT COUNT(*) AS total FROM transactions t WHERE ${where}`,
    values
  );
  const total = parseInt(countResult.rows[0].total, 10);

  // Fetch page
  const dataResult = await query(
    `SELECT t.*,
            fa.account_number AS from_account_number,
            ta.account_number AS to_account_number
     FROM   transactions t
     LEFT JOIN accounts fa ON fa.id = t.from_account_id
     LEFT JOIN accounts ta ON ta.id = t.to_account_id
     WHERE  ${where}
     ORDER BY t.created_at DESC
     LIMIT  $${idx} OFFSET $${idx + 1}`,
    [...values, limit, offset]
  );

  return { rows: dataResult.rows, total };
}

/**
 * Fetch transactions across every account owned by a user.
 * Used when the client does not pass a specific accountId.
 *
 * @param {number} userId
 * @param {{ limit?, offset?, type?, startDate?, endDate?, search? }} opts
 * @returns {Promise<{ rows: object[], total: number }>}
 */
async function findByUserId(userId, {
  limit     = 20,
  offset    = 0,
  type      = null,
  startDate = null,
  endDate   = null,
  search    = null,
} = {}) {
  const conditions = ['(fa.user_id = $1 OR ta.user_id = $1)'];
  const values     = [userId];
  let   idx        = 2;

  if (type)      { conditions.push(`t.type = $${idx++}`);           values.push(type);      }
  if (startDate) { conditions.push(`t.created_at >= $${idx++}`);     values.push(startDate); }
  if (endDate)   { conditions.push(`t.created_at <= $${idx++}`);     values.push(endDate);   }
  if (search)    { conditions.push(`t.description ILIKE $${idx++}`); values.push(`%${search}%`); }

  const where = conditions.join(' AND ');

  const countResult = await query(
    `SELECT COUNT(*) AS total
     FROM transactions t
     LEFT JOIN accounts fa ON fa.id = t.from_account_id
     LEFT JOIN accounts ta ON ta.id = t.to_account_id
     WHERE ${where}`,
    values
  );
  const total = parseInt(countResult.rows[0].total, 10);

  const dataResult = await query(
    `SELECT t.*,
            fa.account_number AS from_account_number,
            ta.account_number AS to_account_number
     FROM   transactions t
     LEFT JOIN accounts fa ON fa.id = t.from_account_id
     LEFT JOIN accounts ta ON ta.id = t.to_account_id
     WHERE  ${where}
     ORDER BY t.created_at DESC
     LIMIT  $${idx} OFFSET $${idx + 1}`,
    [...values, limit, offset]
  );

  return { rows: dataResult.rows, total };
}

/**
 * Fetch a single transaction by ID.
 * @param {number} id
 * @returns {Promise<object|null>}
 */
async function findById(id) {
  const result = await query(
    `SELECT t.*,
            fa.account_number AS from_account_number,
            ta.account_number AS to_account_number
     FROM   transactions t
     LEFT JOIN accounts fa ON fa.id = t.from_account_id
     LEFT JOIN accounts ta ON ta.id = t.to_account_id
     WHERE  t.id = $1`,
    [id]
  );
  return result.rows[0] || null;
}

/**
 * Fetch all transactions (admin view) with pagination + filters.
 * @param {{ limit?, offset?, type?, status?, userId? }} opts
 * @returns {Promise<{ rows: object[], total: number }>}
 */
async function findAll({
  limit  = 50,
  offset = 0,
  type   = null,
  status = null,
  userId = null,
} = {}) {
  const conditions = [];
  const values     = [];
  let   idx        = 1;

  if (type)   { conditions.push(`t.type = $${idx++}`);                     values.push(type);   }
  if (status) { conditions.push(`t.status = $${idx++}`);                   values.push(status); }
  if (userId) {
    conditions.push(`(fa.user_id = $${idx} OR ta.user_id = $${idx})`);
    values.push(userId); idx++;
  }

  const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

  const countResult = await query(
    `SELECT COUNT(*) AS total
     FROM transactions t
     LEFT JOIN accounts fa ON fa.id = t.from_account_id
     LEFT JOIN accounts ta ON ta.id = t.to_account_id
     ${where}`,
    values
  );
  const total = parseInt(countResult.rows[0].total, 10);

  const dataResult = await query(
    `SELECT t.*,
            fa.account_number AS from_account_number,
            ta.account_number AS to_account_number,
            fu.email AS from_user_email,
            tu.email AS to_user_email
     FROM   transactions t
     LEFT JOIN accounts fa ON fa.id = t.from_account_id
     LEFT JOIN accounts ta ON ta.id = t.to_account_id
     LEFT JOIN users    fu ON fu.id = fa.user_id
     LEFT JOIN users    tu ON tu.id = ta.user_id
     ${where}
     ORDER BY t.created_at DESC
     LIMIT $${idx} OFFSET $${idx + 1}`,
    [...values, limit, offset]
  );

  return { rows: dataResult.rows, total };
}

/**
 * Aggregate statistics (admin).
 * @returns {Promise<object>}
 */
async function getStats() {
  const result = await query(
    `SELECT
       COUNT(*) FILTER (WHERE type = 'transfer')   AS total_transfers,
       COUNT(*) FILTER (WHERE type = 'deposit')    AS total_deposits,
       COUNT(*) FILTER (WHERE type = 'withdrawal') AS total_withdrawals,
       COALESCE(SUM(amount) FILTER (WHERE type = 'transfer'),   0) AS volume_transfers,
       COALESCE(SUM(amount) FILTER (WHERE type = 'deposit'),    0) AS volume_deposits,
       COALESCE(SUM(amount) FILTER (WHERE type = 'withdrawal'), 0) AS volume_withdrawals,
       COUNT(*) AS total_transactions
     FROM transactions
     WHERE status = 'completed'`,
    []
  );
  return result.rows[0];
}

module.exports = { create, findByAccountId, findByUserId, findById, findAll, getStats };
