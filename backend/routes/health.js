/**
 * routes/health.js
 * GET /api/health — liveness + DB connectivity probe.
 * Used by Docker healthchecks, load balancers, and monitoring tools.
 */

'use strict';

const express = require('express');
const { testConnection } = require('../config/db');
const { sendSuccess, sendError } = require('../utils/response');

const router = express.Router();

router.get('/', async (req, res, next) => {
  try {
    const dbOk = await testConnection();

    const payload = {
      status:    'ok',
      timestamp: new Date().toISOString(),
      version:   process.env.npm_package_version || '1.0.0',
      env:       process.env.NODE_ENV,
      db:        dbOk ? 'connected' : 'unreachable',
    };

    return sendSuccess(res, payload, 'Service is healthy');
  } catch (err) {
    // DB connection failed — service is degraded but still running
    return res.status(503).json({
      success:   false,
      status:    'degraded',
      timestamp: new Date().toISOString(),
      db:        'unreachable',
      error:     'Database connection failed',
    });
  }
});

module.exports = router;
