/**
 * app.js
 * Express application factory.
 *
 * Separating the app from server.js lets us import `app` cleanly
 * in tests without binding to a port.
 */

'use strict';

const express      = require('express');
const helmet       = require('helmet');
const cors         = require('cors');
const morgan       = require('morgan');
const rateLimit    = require('express-rate-limit');
const errorHandler = require('./middleware/errorHandler');

// ─── Route modules ────────────────────────────────────────
const healthRouter       = require('./routes/health');
const authRouter         = require('./routes/auth');
const usersRouter        = require('./routes/users');
const accountsRouter     = require('./routes/accounts');
const transactionsRouter = require('./routes/transactions');
const adminRouter        = require('./routes/admin');

const app = express();

// ─── Security headers ─────────────────────────────────────
app.use(helmet());

// ─── CORS ─────────────────────────────────────────────────
const corsOptions = {
  origin: process.env.CORS_ORIGIN || 'http://localhost:5173',
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization'],
};
app.use(cors(corsOptions));

// ─── Request logging ──────────────────────────────────────
if (process.env.NODE_ENV !== 'test') {
  app.use(morgan('dev'));
}

// ─── Body parsing ─────────────────────────────────────────
app.use(express.json({ limit: '10kb' }));
app.use(express.urlencoded({ extended: true, limit: '10kb' }));

// ─── Global rate limiter (anti-bruteforce) ────────────────
const globalLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max:      200,
  standardHeaders: true,
  legacyHeaders:   false,
  message: { success: false, error: 'Too many requests. Please try again later.' },
});
app.use(globalLimiter);

// ─── Routes ───────────────────────────────────────────────
app.use('/api/health',       healthRouter);
app.use('/api/auth',         authRouter);
app.use('/api/users',        usersRouter);
app.use('/api/accounts',     accountsRouter);
app.use('/api/transactions', transactionsRouter);
app.use('/api/admin',        adminRouter);

// 404 handler — must come after all valid routes
app.use((req, res) => {
  res.status(404).json({
    success: false,
    error:   `Route ${req.method} ${req.path} not found`,
  });
});

// ─── Centralized error handler (must be last) ─────────────
app.use(errorHandler);

module.exports = app;
