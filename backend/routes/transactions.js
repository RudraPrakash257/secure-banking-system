/**
 * routes/transactions.js
 * Transaction routes — all protected by JWT.
 *
 * POST /api/transactions/transfer — atomic transfer
 * GET  /api/transactions          — transaction history (with filters)
 * GET  /api/transactions/:id      — single transaction
 */

'use strict';

const express                 = require('express');
const { body, param, query }  = require('express-validator');
const transactionController   = require('../controllers/transactionController');
const { authenticate }        = require('../middleware/auth');
const validate                = require('../middleware/validate');

const router = express.Router();

router.use(authenticate);

// ─── Validators ───────────────────────────────────────────

const transferValidators = [
  body('fromAccountId')
    .notEmpty().withMessage('fromAccountId is required.')
    .isInt({ gt: 0 }).withMessage('fromAccountId must be a positive integer.'),
  body('toAccountId')
    .optional({ nullable: true, checkFalsy: true })
    .isInt({ gt: 0 }).withMessage('toAccountId must be a positive integer.')
    .custom((val, { req }) => {
      if (val && parseInt(val, 10) === parseInt(req.body.fromAccountId, 10)) {
        throw new Error('Cannot transfer to the same account.');
      }
      return true;
    }),
  body('toAccountNumber')
    .optional({ nullable: true, checkFalsy: true })
    .trim()
    .matches(/^ACC-\d{10}$/).withMessage('toAccountNumber must look like ACC-0000000001.'),
  body()
    .custom((body) => {
      if (!body.toAccountId && !body.toAccountNumber) {
        throw new Error('Provide toAccountId or toAccountNumber.');
      }
      return true;
    }),
  body('amount')
    .notEmpty().withMessage('Amount is required.')
    .isFloat({ gt: 0 }).withMessage('Amount must be a positive number.')
    .custom((v) => {
      if (parseFloat(parseFloat(v).toFixed(2)) !== parseFloat(v)) {
        throw new Error('Amount cannot have more than 2 decimal places.');
      }
      return true;
    }),
  body('description')
    .optional()
    .trim()
    .isLength({ max: 500 }).withMessage('Description must be under 500 characters.'),
];

const listQueryValidators = [
  query('page').optional().isInt({ gt: 0 }).withMessage('page must be a positive integer.'),
  query('limit').optional().isInt({ gt: 0, lt: 101 }).withMessage('limit must be 1–100.'),
  query('type').optional().isIn(['deposit', 'withdrawal', 'transfer']).withMessage('Invalid type.'),
  query('accountId').optional().isInt({ gt: 0 }).withMessage('accountId must be a positive integer.'),
];

// ─── Routes ───────────────────────────────────────────────

router.post(
  '/transfer',
  transferValidators,
  validate,
  transactionController.transfer
);

router.get(
  '/',
  listQueryValidators,
  validate,
  transactionController.getTransactions
);

router.get(
  '/:id',
  param('id').isInt({ gt: 0 }).withMessage('Transaction ID must be a positive integer.'),
  validate,
  transactionController.getTransactionById
);

module.exports = router;
