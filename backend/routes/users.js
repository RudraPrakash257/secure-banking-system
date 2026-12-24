/**
 * routes/users.js
 * User profile routes — all protected by JWT.
 *
 * GET   /api/users/me
 * PATCH /api/users/me
 */

'use strict';

const express          = require('express');
const { body }         = require('express-validator');
const userController   = require('../controllers/userController');
const { authenticate } = require('../middleware/auth');
const validate         = require('../middleware/validate');

const router = express.Router();

// All routes require authentication
router.use(authenticate);

const updateProfileValidators = [
  body('firstName')
    .optional()
    .trim()
    .notEmpty().withMessage('First name cannot be blank.')
    .isLength({ max: 100 }).withMessage('First name must be under 100 characters.')
    .matches(/^[a-zA-Z\s'-]+$/).withMessage('First name contains invalid characters.'),
  body('lastName')
    .optional()
    .trim()
    .notEmpty().withMessage('Last name cannot be blank.')
    .isLength({ max: 100 }).withMessage('Last name must be under 100 characters.')
    .matches(/^[a-zA-Z\s'-]+$/).withMessage('Last name contains invalid characters.'),
];

router.get('/me', userController.getProfile);

router.patch('/me', updateProfileValidators, validate, userController.updateProfile);

module.exports = router;
