/**
 * controllers/accountController.js
 * HTTP handlers for account endpoints.
 */

'use strict';

const accountModel          = require('../models/accountModel');
const transactionService    = require('../services/transactionService');
const { generateAccountNumber } = require('../utils/accountNumber');
const AppError              = require('../utils/AppError');
const { sendSuccess }       = require('../utils/response');

/**
 * GET /api/accounts
 * Returns all accounts belonging to the authenticated user.
 */
async function getMyAccounts(req, res, next) {
  try {
    const accounts = await accountModel.findByUserId(req.user.id);
    return sendSuccess(res, { accounts });
  } catch (err) {
    next(err);
  }
}

/**
 * GET /api/accounts/:id
 * Returns a single account (must belong to the requester, or requester is admin).
 */
async function getAccountById(req, res, next) {
  try {
    const account = await accountModel.findById(parseInt(req.params.id, 10));

    if (!account) {
      return next(new AppError('Account not found.', 404, 'NOT_FOUND'));
    }
    // Users can only see their own accounts; admins can see any
    if (req.user.role !== 'admin' && account.user_id !== req.user.id) {
      return next(new AppError('Access denied.', 403, 'FORBIDDEN'));
    }

    return sendSuccess(res, { account });
  } catch (err) {
    next(err);
  }
}

/**
 * POST /api/accounts
 * Create a new account for the authenticated user.
 * Body: { accountType? }
 */
async function createAccount(req, res, next) {
  try {
    const { accountType = 'checking' } = req.body;

    const accountNumber = await generateAccountNumber();
    const account = await accountModel.create({
      userId:        req.user.id,
      accountNumber,
      accountType,
      initialBalance: 0,
    });

    return sendSuccess(res, { account }, 'Account created successfully.', 201);
  } catch (err) {
    next(err);
  }
}

/**
 * POST /api/accounts/:id/deposit
 * Simulate a deposit into an account.
 * Body: { amount, description? }
 */
async function deposit(req, res, next) {
  try {
    const accountId   = parseInt(req.params.id, 10);
    const { amount, description } = req.body;

    const result = await transactionService.deposit({
      accountId,
      userId: req.user.id,
      amount: parseFloat(amount),
      description,
    });

    return sendSuccess(res, result, 'Deposit successful.');
  } catch (err) {
    next(err);
  }
}

/**
 * POST /api/accounts/:id/withdraw
 * Simulate a withdrawal from an account.
 * Body: { amount, description? }
 */
async function withdraw(req, res, next) {
  try {
    const accountId   = parseInt(req.params.id, 10);
    const { amount, description } = req.body;

    const result = await transactionService.withdraw({
      accountId,
      userId: req.user.id,
      amount: parseFloat(amount),
      description,
    });

    return sendSuccess(res, result, 'Withdrawal successful.');
  } catch (err) {
    next(err);
  }
}

module.exports = { getMyAccounts, getAccountById, createAccount, deposit, withdraw };
