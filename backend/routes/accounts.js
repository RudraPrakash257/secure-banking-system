/**
 * routes/accounts.js
 * Account management routes — all protected by JWT.
 *
 * GET  /api/accounts              — list my accounts
 * POST /api/accounts              — create new account
 * GET  /api/accounts/:id          — get account by ID
 * POST /api/accounts/:id/deposit  — simulate deposit
 * POST /api/accounts/:id/withdraw — simulate withdrawal
 */

'use strict';

const express            = require('express');
const { body, param }    = require('express-validator');
const accountController  = require('../controllers/accountController');
const { authenticate }   = require('../middleware/auth');
const validate           = require('../middleware/validate');

const router = express.Router();

// All account routes require authentication
router.use(authenticate);

// ─── Validators ───────────────────────────────────────────

const amountValidators = [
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

const accountTypeValidator = [
  body('accountType')
    .optional()
    .isIn(['checking', 'savings']).withMessage('accountType must be "checking" or "savings".'),
];

const idParamValidator = [
  param('id').isInt({ gt: 0 }).withMessage('Account ID must be a positive integer.'),
];

// ─── Routes ───────────────────────────────────────────────

router.get('/',    accountController.getMyAccounts);

router.post(
  '/',
  accountTypeValidator,
  validate,
  accountController.createAccount
);

router.get(
  '/:id',
  idParamValidator,
  validate,
  accountController.getAccountById
);

router.post(
  '/:id/deposit',
  idParamValidator,
  amountValidators,
  validate,
  accountController.deposit
);

router.post(
  '/:id/withdraw',
  idParamValidator,
  amountValidators,
  validate,
  accountController.withdraw
);

module.exports = router;
