/**
 * services/transactionService.js
 *
 * The core of the banking system: atomic money operations.
 *
 * ALL balance mutations follow this pattern:
 *   1. Acquire a PoolClient (dedicated connection)
 *   2. BEGIN
 *   3. SELECT … FOR UPDATE (row-level lock — blocks concurrent modifications)
 *   4. Validate (funds, self-transfer, active accounts, ownership)
 *   5. Debit / Credit
 *   6. INSERT transaction record
 *   7. COMMIT
 *   8. ROLLBACK on any error, then re-throw
 *   9. client.release() in finally (always)
 *
 * This guarantees:
 *   - Atomicity: all steps succeed or none do
 *   - Isolation:  FOR UPDATE prevents dirty reads of balance mid-transfer
 *   - No negative balances (checked in app code + DB CHECK constraint)
 */

'use strict';

const { getClient }      = require('../config/db');
const accountModel       = require('../models/accountModel');
const transactionModel   = require('../models/transactionModel');
const AppError           = require('../utils/AppError');

// ─── Deposit ──────────────────────────────────────────────

/**
 * Simulate a deposit into an account.
 * @param {{ accountId, userId, amount, description? }} params
 * @returns {Promise<{ account: object, transaction: object }>}
 */
async function deposit({ accountId, userId, amount, description = 'Deposit' }) {
  _validateAmount(amount);

  const client = await getClient();
  try {
    await client.query('BEGIN');

    // Lock the target account row
    const account = await accountModel.findByIdForUpdate(client, accountId);
    _assertAccountAccessible(account, accountId, userId);

    const balanceBefore = parseFloat(account.balance);
    const balanceAfter  = parseFloat((balanceBefore + parseFloat(amount)).toFixed(2));

    const updated = await accountModel.updateBalance(client, accountId, balanceAfter);

    const txn = await transactionModel.create(client, {
      fromAccountId: null,
      toAccountId:   accountId,
      type:          'deposit',
      amount,
      balanceBefore,
      balanceAfter,
      description,
    });

    await client.query('COMMIT');
    return { account: updated, transaction: txn };
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

// ─── Withdrawal ───────────────────────────────────────────

/**
 * Simulate a withdrawal from an account.
 * @param {{ accountId, userId, amount, description? }} params
 * @returns {Promise<{ account: object, transaction: object }>}
 */
async function withdraw({ accountId, userId, amount, description = 'Withdrawal' }) {
  _validateAmount(amount);

  const client = await getClient();
  try {
    await client.query('BEGIN');

    const account = await accountModel.findByIdForUpdate(client, accountId);
    _assertAccountAccessible(account, accountId, userId);

    const balanceBefore = parseFloat(account.balance);

    if (balanceBefore < parseFloat(amount)) {
      throw new AppError(
        `Insufficient funds. Available: $${balanceBefore.toFixed(2)}, requested: $${parseFloat(amount).toFixed(2)}.`,
        400,
        'INSUFFICIENT_FUNDS'
      );
    }

    const balanceAfter = parseFloat((balanceBefore - parseFloat(amount)).toFixed(2));

    const updated = await accountModel.updateBalance(client, accountId, balanceAfter);

    const txn = await transactionModel.create(client, {
      fromAccountId: accountId,
      toAccountId:   null,
      type:          'withdrawal',
      amount,
      balanceBefore,
      balanceAfter,
      description,
    });

    await client.query('COMMIT');
    return { account: updated, transaction: txn };
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

// ─── Transfer ─────────────────────────────────────────────

/**
 * Atomically transfer money between two accounts.
 *
 * Locking order: always lock the lower account ID first to prevent deadlocks
 * when two concurrent transfers go in opposite directions.
 *
 * @param {{ fromAccountId, toAccountId, userId, amount, description? }} params
 * @returns {Promise<{ fromAccount: object, toAccount: object, transaction: object }>}
 */
async function transfer({ fromAccountId, toAccountId, userId, amount, description = 'Transfer' }) {
  _validateAmount(amount);

  // Guard: self-transfer (also enforced at DB level)
  if (fromAccountId === toAccountId) {
    throw new AppError('Cannot transfer to the same account.', 400, 'SELF_TRANSFER');
  }

  const client = await getClient();
  try {
    await client.query('BEGIN');

    // ── Deterministic lock ordering prevents deadlocks ──
    // Always lock the lower-ID account first.
    const [firstId, secondId] = fromAccountId < toAccountId
      ? [fromAccountId, toAccountId]
      : [toAccountId,   fromAccountId];

    const firstAccount  = await accountModel.findByIdForUpdate(client, firstId);
    const secondAccount = await accountModel.findByIdForUpdate(client, secondId);

    // Map locked accounts back to from/to
    const fromAccount = firstId === fromAccountId ? firstAccount : secondAccount;
    const toAccount   = firstId === toAccountId   ? firstAccount : secondAccount;

    // ── Validations ────────────────────────────────────
    _assertAccountAccessible(fromAccount, fromAccountId, userId);

    if (!toAccount) {
      throw new AppError('Destination account not found.', 404, 'ACCOUNT_NOT_FOUND');
    }
    if (!toAccount.is_active) {
      throw new AppError('Destination account is inactive.', 400, 'ACCOUNT_INACTIVE');
    }

    const fromBalance = parseFloat(fromAccount.balance);
    const parsedAmt   = parseFloat(amount);

    if (fromBalance < parsedAmt) {
      throw new AppError(
        `Insufficient funds. Available: $${fromBalance.toFixed(2)}, requested: $${parsedAmt.toFixed(2)}.`,
        400,
        'INSUFFICIENT_FUNDS'
      );
    }

    // ── Debit sender ───────────────────────────────────
    const fromBalanceBefore = fromBalance;
    const fromBalanceAfter  = parseFloat((fromBalance - parsedAmt).toFixed(2));
    const updatedFrom       = await accountModel.updateBalance(client, fromAccountId, fromBalanceAfter);

    // ── Credit receiver ────────────────────────────────
    const toBalanceBefore = parseFloat(toAccount.balance);
    const toBalanceAfter  = parseFloat((toBalanceBefore + parsedAmt).toFixed(2));
    const updatedTo       = await accountModel.updateBalance(client, toAccountId, toBalanceAfter);

    // ── Record transaction (single row for the transfer) ──
    const txn = await transactionModel.create(client, {
      fromAccountId,
      toAccountId,
      type:          'transfer',
      amount:        parsedAmt,
      balanceBefore: fromBalanceBefore,
      balanceAfter:  fromBalanceAfter,
      description,
    });

    await client.query('COMMIT');
    return { fromAccount: updatedFrom, toAccount: updatedTo, transaction: txn };
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

// ─── Private helpers ──────────────────────────────────────

/**
 * Validate that amount is a positive number with at most 2 decimal places.
 */
function _validateAmount(amount) {
  const n = parseFloat(amount);
  if (isNaN(n) || n <= 0) {
    throw new AppError('Amount must be a positive number.', 400, 'INVALID_AMOUNT');
  }
  // Prevent sub-cent amounts
  if (parseFloat(n.toFixed(2)) !== n) {
    throw new AppError('Amount cannot have more than 2 decimal places.', 400, 'INVALID_AMOUNT');
  }
}

/**
 * Assert that an account exists, is active, and belongs to the given user.
 */
function _assertAccountAccessible(account, accountId, userId) {
  if (!account) {
    throw new AppError(`Account ${accountId} not found.`, 404, 'ACCOUNT_NOT_FOUND');
  }
  if (account.user_id !== userId) {
    throw new AppError('You do not have access to this account.', 403, 'FORBIDDEN');
  }
  if (!account.is_active) {
    throw new AppError('Account is inactive.', 400, 'ACCOUNT_INACTIVE');
  }
}

module.exports = { deposit, withdraw, transfer };
