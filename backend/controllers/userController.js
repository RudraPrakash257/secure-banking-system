/**
 * controllers/userController.js
 * Handles HTTP layer for user profile operations.
 */

'use strict';

const userModel      = require('../models/userModel');
const AppError       = require('../utils/AppError');
const { sendSuccess } = require('../utils/response');

/**
 * GET /api/users/me
 * Returns the authenticated user's full profile.
 */
async function getProfile(req, res, next) {
  try {
    // req.user is already attached by authenticate middleware
    return sendSuccess(res, { user: req.user });
  } catch (err) {
    next(err);
  }
}

/**
 * PATCH /api/users/me
 * Update first_name and/or last_name.
 * Body: { firstName?, lastName? }
 */
async function updateProfile(req, res, next) {
  try {
    const { firstName, lastName } = req.body;

    if (!firstName && !lastName) {
      return next(new AppError('Provide at least one field to update (firstName or lastName).', 400, 'NO_FIELDS'));
    }

    const updated = await userModel.update(req.user.id, { firstName, lastName });
    if (!updated) {
      return next(new AppError('User not found.', 404, 'NOT_FOUND'));
    }

    return sendSuccess(res, { user: updated }, 'Profile updated successfully.');
  } catch (err) {
    next(err);
  }
}

module.exports = { getProfile, updateProfile };
