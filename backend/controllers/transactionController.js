/**
 * controllers/transactionController.js
 * HTTP handlers for transfer + transaction history.
 */

'use strict';

const transactionService  = require('../services/transactionService');
const transactionModel    = require('../models/transactionModel');
const accountModel        = require('../models/accountModel');
const AppError            = require('../utils/AppError');
const { sendSuccess }     = require('../utils/response');

/**
 * A transfer row stores the sender's balances, so blank them for the recipient.
 */
async function hideOtherBalances(transactions, user) {
  if (user.role === 'admin' || !transactions.some((t) => t.type === 'transfer')) return transactions;
  const own = new Set((await accountModel.findByUserId(user.id)).map((a) => a.id));
  return transactions.map((t) => (
    t.type === 'transfer' && !own.has(t.from_account_id)
      ? { ...t, balance_before: null, balance_after: null }
      : t
  ));
}

/**
 * POST /api/transactions/transfer
 * Initiate an atomic transfer between two accounts.
 * Body: { fromAccountId, toAccountId, amount, description? }
 */
async function transfer(req, res, next) {
  try {
    const { fromAccountId, toAccountId, toAccountNumber, amount, description } = req.body;

    let destId = toAccountId ? parseInt(toAccountId, 10) : null;
    if (!destId && toAccountNumber) {
      const dest = await accountModel.findByAccountNumber(toAccountNumber.trim());
      if (!dest) {
        return next(new AppError('Destination account not found.', 404, 'ACCOUNT_NOT_FOUND'));
      }
      destId = dest.id;
    }

    const result = await transactionService.transfer({
      fromAccountId: parseInt(fromAccountId, 10),
      toAccountId:   destId,
      userId:        req.user.id,
      amount:        parseFloat(amount),
      description,
    });

    // Never show the sender another customer's balance
    const { toAccount, ...own } = result;
    const data = toAccount.user_id === req.user.id ? result : own;
    return sendSuccess(res, data, 'Transfer completed successfully.');
  } catch (err) {
    next(err);
  }
}

/**
 * GET /api/transactions
 * Fetch transaction history for all of the user's accounts.
 * Query params: accountId, type, startDate, endDate, search, page, limit
 */
async function getTransactions(req, res, next) {
  try {
    const {
      accountId,
      type,
      startDate,
      endDate,
      search,
      page  = 1,
      limit = 20,
    } = req.query;

    const parsedLimit  = Math.min(parseInt(limit, 10)  || 20, 100);
    const parsedOffset = (Math.max(parseInt(page, 10) || 1, 1) - 1) * parsedLimit;

    const opts = { limit: parsedLimit, offset: parsedOffset, type, startDate, endDate, search };

    // Optional filter: a single account the caller is allowed to see
    if (accountId) {
      const targetAccountId = parseInt(accountId, 10);
      const account = await accountModel.findById(targetAccountId);
      if (!account) {
        return next(new AppError('Account not found.', 404, 'NOT_FOUND'));
      }
      if (req.user.role !== 'admin' && account.user_id !== req.user.id) {
        return next(new AppError('Access denied.', 403, 'FORBIDDEN'));
      }

      const { rows, total } = await transactionModel.findByAccountId(targetAccountId, opts);
      return sendSuccess(res, {
        transactions: await hideOtherBalances(rows, req.user),
        total,
        page:  parseInt(page, 10) || 1,
        pages: Math.ceil(total / parsedLimit),
      });
    }

    // Default: every account owned by this user (dashboard + history pages)
    const { rows, total } = await transactionModel.findByUserId(req.user.id, opts);

    return sendSuccess(res, {
      transactions: await hideOtherBalances(rows, req.user),
      total,
      page:  parseInt(page, 10),
      pages: Math.ceil(total / parsedLimit),
    });
  } catch (err) {
    next(err);
  }
}

/**
 * GET /api/transactions/:id
 * Fetch a single transaction by ID.
 * Users can only view transactions that involve their accounts.
 */
async function getTransactionById(req, res, next) {
  try {
    const txn = await transactionModel.findById(parseInt(req.params.id, 10));

    if (!txn) {
      return next(new AppError('Transaction not found.', 404, 'NOT_FOUND'));
    }

    // Authorization: check the user owns from or to account
    if (req.user.role !== 'admin') {
      const userAccounts = await accountModel.findByUserId(req.user.id);
      const accountIds   = userAccounts.map((a) => a.id);
      const involved     = accountIds.includes(txn.from_account_id) ||
                           accountIds.includes(txn.to_account_id);
      if (!involved) {
        return next(new AppError('Access denied.', 403, 'FORBIDDEN'));
      }
    }

    const [visible] = await hideOtherBalances([txn], req.user);
    return sendSuccess(res, { transaction: visible });
  } catch (err) {
    next(err);
  }
}

module.exports = { transfer, getTransactions, getTransactionById };
