/**
 * controllers/adminController.js
 * Admin-only HTTP handlers. All routes must be guarded by authorize('admin').
 */

'use strict';

const userModel         = require('../models/userModel');
const accountModel      = require('../models/accountModel');
const transactionModel  = require('../models/transactionModel');
const AppError          = require('../utils/AppError');
const { sendSuccess }   = require('../utils/response');

// ─── Users ────────────────────────────────────────────────

/**
 * GET /api/admin/users
 * List all users with pagination.
 * Query: page, limit
 */
async function listUsers(req, res, next) {
  try {
    const limit  = Math.min(parseInt(req.query.limit, 10) || 50, 100);
    const offset = (Math.max(parseInt(req.query.page,  10) || 1, 1) - 1) * limit;

    const [users, total] = await Promise.all([
      userModel.findAll({ limit, offset }),
      userModel.count(),
    ]);

    return sendSuccess(res, {
      users,
      total,
      page:  parseInt(req.query.page, 10) || 1,
      pages: Math.ceil(total / limit),
    });
  } catch (err) {
    next(err);
  }
}

/**
 * GET /api/admin/users/:id
 * Get a single user by ID (admin view).
 */
async function getUserById(req, res, next) {
  try {
    const user = await userModel.findById(parseInt(req.params.id, 10));
    if (!user) return next(new AppError('User not found.', 404, 'NOT_FOUND'));
    return sendSuccess(res, { user });
  } catch (err) {
    next(err);
  }
}

/**
 * PATCH /api/admin/users/:id/status
 * Enable or disable a user account.
 * Body: { isActive: boolean }
 */
async function toggleUserStatus(req, res, next) {
  try {
    const targetId = parseInt(req.params.id, 10);

    // Prevent admins from disabling themselves
    if (targetId === req.user.id) {
      return next(new AppError('Admins cannot disable their own account.', 400, 'SELF_DISABLE'));
    }

    const { isActive } = req.body;
    if (typeof isActive !== 'boolean') {
      return next(new AppError('isActive must be a boolean.', 400, 'INVALID_BODY'));
    }

    const updated = await userModel.setActive(targetId, isActive);
    if (!updated) return next(new AppError('User not found.', 404, 'NOT_FOUND'));

    return sendSuccess(
      res,
      { user: updated },
      `User ${isActive ? 'enabled' : 'disabled'} successfully.`
    );
  } catch (err) {
    next(err);
  }
}

// ─── Accounts ─────────────────────────────────────────────

/**
 * GET /api/admin/accounts
 * List all accounts across all users.
 */
async function listAccounts(req, res, next) {
  try {
    const limit  = Math.min(parseInt(req.query.limit, 10) || 50, 100);
    const offset = (Math.max(parseInt(req.query.page,  10) || 1, 1) - 1) * limit;
    const accounts = await accountModel.findAll({ limit, offset });
    return sendSuccess(res, { accounts });
  } catch (err) {
    next(err);
  }
}

// ─── Transactions ─────────────────────────────────────────

/**
 * GET /api/admin/transactions
 * List all transactions with filters.
 * Query: page, limit, type, status, userId
 */
async function listTransactions(req, res, next) {
  try {
    const limit  = Math.min(parseInt(req.query.limit, 10) || 50, 100);
    const offset = (Math.max(parseInt(req.query.page,  10) || 1, 1) - 1) * limit;

    const { rows, total } = await transactionModel.findAll({
      limit,
      offset,
      type:   req.query.type   || null,
      status: req.query.status || null,
      userId: req.query.userId ? parseInt(req.query.userId, 10) : null,
    });

    return sendSuccess(res, {
      transactions: rows,
      total,
      page:  parseInt(req.query.page, 10) || 1,
      pages: Math.ceil(total / limit),
    });
  } catch (err) {
    next(err);
  }
}

// ─── Statistics ───────────────────────────────────────────

/**
 * GET /api/admin/stats
 * Aggregate system statistics.
 */
async function getStats(req, res, next) {
  try {
    const [txnStats, userTotal, accountTotal] = await Promise.all([
      transactionModel.getStats(),
      userModel.count(),
      // Count active accounts via a direct query
      (async () => {
        const { query } = require('../config/db');
        const r = await query('SELECT COUNT(*) AS total FROM accounts WHERE is_active = true', []);
        return parseInt(r.rows[0].total, 10);
      })(),
    ]);

    return sendSuccess(res, {
      users:        { total: userTotal },
      accounts:     { active: accountTotal },
      transactions: txnStats,
    });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  listUsers,
  getUserById,
  toggleUserStatus,
  listAccounts,
  listTransactions,
  getStats,
};
