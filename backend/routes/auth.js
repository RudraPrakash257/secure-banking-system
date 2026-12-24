/**
 * routes/auth.js
 * Authentication routes — public endpoints (no JWT required).
 *
 * POST /api/auth/register
 * POST /api/auth/login
 * POST /api/auth/logout      (protected — needs valid token)
 * GET  /api/auth/me          (protected — needs valid token)
 */

'use strict';

const express    = require('express');
const { body }   = require('express-validator');
const rateLimit  = require('express-rate-limit');

const authController     = require('../controllers/authController');
const { authenticate }   = require('../middleware/auth');
const validate           = require('../middleware/validate');

const router = express.Router();

// Stricter rate limit for auth endpoints (anti-brute-force)
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max:      20,
  message:  { success: false, error: 'Too many attempts. Try again in 15 minutes.' },
  standardHeaders: true,
  legacyHeaders:   false,
});

// ─── Validators ───────────────────────────────────────────

const registerValidators = [
  body('email')
    .trim()
    .isEmail().withMessage('Must be a valid email address.')
    .normalizeEmail()
    .isLength({ max: 255 }).withMessage('Email must be under 255 characters.'),
  body('password')
    .isLength({ min: 8, max: 128 }).withMessage('Password must be 8–128 characters.')
    .matches(/[A-Z]/).withMessage('Password must contain at least one uppercase letter.')
    .matches(/[0-9]/).withMessage('Password must contain at least one number.'),
  body('firstName')
    .trim()
    .notEmpty().withMessage('First name is required.')
    .isLength({ max: 100 }).withMessage('First name must be under 100 characters.')
    .matches(/^[a-zA-Z\s'-]+$/).withMessage('First name contains invalid characters.'),
  body('lastName')
    .trim()
    .notEmpty().withMessage('Last name is required.')
    .isLength({ max: 100 }).withMessage('Last name must be under 100 characters.')
    .matches(/^[a-zA-Z\s'-]+$/).withMessage('Last name contains invalid characters.'),
];

const loginValidators = [
  body('email')
    .trim()
    .isEmail().withMessage('Must be a valid email address.')
    .normalizeEmail(),
  body('password')
    .notEmpty().withMessage('Password is required.'),
];

// ─── Routes ───────────────────────────────────────────────

router.post(
  '/register',
  authLimiter,
  registerValidators,
  validate,
  authController.register
);

router.post(
  '/login',
  authLimiter,
  loginValidators,
  validate,
  authController.login
);

// Protected — client sends token it wants to "invalidate"
router.post('/logout', authenticate, authController.logout);

// Convenience: get the current user without hitting /users/me
router.get('/me', authenticate, authController.getMe);

module.exports = router;
