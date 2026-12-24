/**
 * middleware/auth.js
 * JWT authentication + role-based authorization middleware.
 *
 * authenticate  — verifies Bearer token, attaches req.user
 * authorize     — factory that returns a middleware checking role membership
 */

'use strict';

const { verifyAccessToken } = require('../services/authService');
const userModel             = require('../models/userModel');
const AppError              = require('../utils/AppError');

/**
 * Verify the Authorization: Bearer <token> header.
 * Attaches the full user record (minus password_hash) to req.user.
 */
async function authenticate(req, res, next) {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return next(new AppError('Authentication required. Provide a Bearer token.', 401, 'NO_TOKEN'));
    }

    const token   = authHeader.split(' ')[1];
    const decoded = verifyAccessToken(token);  // throws on invalid/expired

    // Re-fetch user to catch deactivated accounts or deleted users
    const user = await userModel.findById(decoded.sub);
    if (!user) {
      return next(new AppError('User no longer exists.', 401, 'USER_NOT_FOUND'));
    }
    if (!user.is_active) {
      return next(new AppError('Account has been disabled. Contact support.', 403, 'ACCOUNT_DISABLED'));
    }

    req.user = user;  // { id, email, first_name, last_name, role, is_active, ... }
    next();
  } catch (err) {
    // JsonWebTokenError / TokenExpiredError bubble to errorHandler
    next(err);
  }
}

/**
 * Role-based authorization guard.
 * Must be used AFTER authenticate.
 *
 * @param {...string} roles - Allowed roles (e.g. 'admin', 'user')
 * @returns {Function} Express middleware
 *
 * Usage:
 *   router.get('/admin/users', authenticate, authorize('admin'), handler);
 */
function authorize(...roles) {
  return (req, res, next) => {
    if (!req.user) {
      return next(new AppError('Authentication required.', 401, 'NO_TOKEN'));
    }
    if (!roles.includes(req.user.role)) {
      return next(new AppError('You do not have permission to access this resource.', 403, 'FORBIDDEN'));
    }
    next();
  };
}

module.exports = { authenticate, authorize };
