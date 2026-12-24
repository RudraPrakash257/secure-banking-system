/**
 * controllers/authController.js
 * Handles HTTP layer for authentication: register, login, logout, getMe.
 * Business logic lives in authService; DB queries in userModel.
 */

'use strict';

const userModel   = require('../models/userModel');
const accountModel = require('../models/accountModel');
const authService = require('../services/authService');
const { generateAccountNumber } = require('../utils/accountNumber');
const AppError    = require('../utils/AppError');
const logger      = require('../utils/logger');
const { sendSuccess } = require('../utils/response');

// ─── Register ─────────────────────────────────────────────

/**
 * POST /api/auth/register
 * Body: { email, password, firstName, lastName }
 */
async function register(req, res, next) {
  try {
    const { email, password, firstName, lastName } = req.body;

    // Check for duplicate email
    const existing = await userModel.findByEmail(email);
    if (existing) {
      return next(new AppError('An account with that email already exists.', 409, 'EMAIL_TAKEN'));
    }

    const passwordHash = await authService.hashPassword(password);
    const user         = await userModel.create({ email, passwordHash, firstName, lastName });
    const token        = authService.generateAccessToken(user);

    // Starter checking account so a new user can deposit immediately.
    // Failure here must not roll back registration.
    try {
      const accountNumber = await generateAccountNumber();
      await accountModel.create({
        userId:         user.id,
        accountNumber,
        accountType:    'checking',
        initialBalance: 0,
      });
    } catch (acctErr) {
      logger.warn('[Auth] Starter account was not created:', acctErr.message);
    }

    return sendSuccess(
      res,
      { user, token },
      'Account created successfully.',
      201
    );
  } catch (err) {
    next(err);
  }
}

// ─── Login ────────────────────────────────────────────────

/**
 * POST /api/auth/login
 * Body: { email, password }
 */
async function login(req, res, next) {
  try {
    const { email, password } = req.body;

    const user = await userModel.findByEmail(email);

    // Use constant-time compare even if user not found (timing attack prevention)
    const passwordOk = user
      ? await authService.comparePassword(password, user.password_hash)
      : await authService.comparePassword(password, '$2b$12$placeholder.padding.to.prevent.timing.attacks');

    if (!user || !passwordOk) {
      return next(new AppError('Invalid email or password.', 401, 'INVALID_CREDENTIALS'));
    }

    if (!user.is_active) {
      return next(new AppError('Account has been disabled. Contact support.', 403, 'ACCOUNT_DISABLED'));
    }

    const token = authService.generateAccessToken(user);

    // Strip password_hash before sending
    const { password_hash, ...safeUser } = user;

    return sendSuccess(res, { user: safeUser, token }, 'Login successful.');
  } catch (err) {
    next(err);
  }
}

// ─── Logout ───────────────────────────────────────────────

/**
 * POST /api/auth/logout
 * JWT is stateless — client drops the token.
 * This endpoint exists for API completeness and audit logging.
 */
async function logout(req, res, next) {
  try {
    // req.user is set by authenticate middleware
    return sendSuccess(res, null, 'Logged out successfully.');
  } catch (err) {
    next(err);
  }
}

// ─── Get current user ─────────────────────────────────────

/**
 * GET /api/auth/me
 * Returns the currently authenticated user.
 */
async function getMe(req, res, next) {
  try {
    return sendSuccess(res, { user: req.user });
  } catch (err) {
    next(err);
  }
}

module.exports = { register, login, logout, getMe };
