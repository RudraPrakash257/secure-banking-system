/**
 * routes/admin.js
 * Admin-only routes.
 * All routes require: authenticate + authorize('admin')
 *
 * GET   /api/admin/users
 * GET   /api/admin/users/:id
 * PATCH /api/admin/users/:id/status
 * GET   /api/admin/accounts
 * GET   /api/admin/transactions
 * GET   /api/admin/stats
 */

'use strict';

const express           = require('express');
const { body, param, query } = require('express-validator');
const adminController   = require('../controllers/adminController');
const { authenticate, authorize } = require('../middleware/auth');
const validate          = require('../middleware/validate');

const router = express.Router();

// Every admin route requires authentication AND admin role
router.use(authenticate, authorize('admin'));

// ─── Users ────────────────────────────────────────────────

router.get(
  '/users',
  [
    query('page').optional().isInt({ gt: 0 }),
    query('limit').optional().isInt({ gt: 0, lt: 101 }),
  ],
  validate,
  adminController.listUsers
);

router.get(
  '/users/:id',
  param('id').isInt({ gt: 0 }).withMessage('User ID must be a positive integer.'),
  validate,
  adminController.getUserById
);

router.patch(
  '/users/:id/status',
  [
    param('id').isInt({ gt: 0 }).withMessage('User ID must be a positive integer.'),
    body('isActive').isBoolean().withMessage('isActive must be true or false.'),
  ],
  validate,
  adminController.toggleUserStatus
);

// ─── Accounts ─────────────────────────────────────────────

router.get('/accounts', adminController.listAccounts);

// ─── Transactions ─────────────────────────────────────────

router.get(
  '/transactions',
  [
    query('type').optional().isIn(['deposit', 'withdrawal', 'transfer']),
    query('status').optional().isIn(['pending', 'completed', 'failed']),
  ],
  validate,
  adminController.listTransactions
);

// ─── Stats ────────────────────────────────────────────────

router.get('/stats', adminController.getStats);

module.exports = router;
