/**
 * server.js
 * HTTP server entry point.
 *
 * Responsibilities:
 *  1. Load .env
 *  2. Validate required environment variables
 *  3. Confirm DB connectivity
 *  4. Bind the Express app to a port
 *  5. Handle graceful shutdown on SIGTERM / SIGINT
 */

'use strict';

// Load environment variables FIRST — before any other require
require('dotenv').config();

const { validateEnv }    = require('./config/env');
const { testConnection, pool } = require('./config/db');
const logger             = require('./utils/logger');
const app                = require('./app');

// ─── Startup ──────────────────────────────────────────────
async function start() {
  // 1. Validate env vars — fail fast
  validateEnv();

  // 2. Confirm DB connectivity before accepting traffic
  logger.info('[Server] Testing database connection...');
  await testConnection();
  logger.info('[Server] Database connected successfully.');

  // 3. Start listening
  const PORT = parseInt(process.env.PORT, 10) || 5000;
  const server = app.listen(PORT, () => {
    logger.info(`[Server] Banking API running on http://localhost:${PORT}`);
    logger.info(`[Server] Environment: ${process.env.NODE_ENV}`);
    logger.info(`[Server] Health check: http://localhost:${PORT}/api/health`);
  });

  // ─── Graceful shutdown ──────────────────────────────────
  async function shutdown(signal) {
    logger.info(`[Server] Received ${signal}. Shutting down gracefully...`);
    server.close(async () => {
      logger.info('[Server] HTTP server closed.');
      try {
        await pool.end();
        logger.info('[Server] Database pool closed.');
      } catch (err) {
        logger.error('[Server] Error closing DB pool:', err.message);
      }
      process.exit(0);
    });

    // Force exit if graceful shutdown takes too long
    setTimeout(() => {
      logger.error('[Server] Forced shutdown after timeout.');
      process.exit(1);
    }, 10_000);
  }

  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT',  () => shutdown('SIGINT'));
}

start().catch((err) => {
  logger.error('[Server] Fatal startup error:', err.message);
  process.exit(1);
});
