/**
 * config/db.js
 * PostgreSQL connection pool.
 *
 * Uses a single Pool instance shared across the entire application.
 * All queries go through the exported `query()` helper so we have
 * a single place to add logging, metrics, or retry logic later.
 */

'use strict';

const { Pool } = require('pg');
const logger = require('../utils/logger');

const pool = new Pool({
  // Hosted databases give one URL; when set, it replaces the DB_* values below
  connectionString: process.env.DATABASE_URL,
  host:     process.env.DB_HOST,
  port:     parseInt(process.env.DB_PORT, 10),
  database: process.env.DB_NAME,
  user:     process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  // Keep at most 10 connections; tune for your workload
  max: 10,
  // Release idle connections after 30 s
  idleTimeoutMillis: 30_000,
  // Fail fast if a connection can't be acquired within 5 s
  connectionTimeoutMillis: 5_000,
});

// Surface pool-level errors (e.g. DB going away) without crashing
pool.on('error', (err) => {
  logger.error('[DB] Unexpected pool error:', err.message);
});

/**
 * Execute a parameterized query.
 * @param {string} text   - SQL string with $1, $2, … placeholders
 * @param {Array}  params - Query parameters (prevents SQL injection)
 * @returns {Promise<QueryResult>}
 */
async function query(text, params) {
  const start = Date.now();
  try {
    const result = await pool.query(text, params);
    const duration = Date.now() - start;
    logger.debug(`[DB] query executed in ${duration}ms — rows: ${result.rowCount}`);
    return result;
  } catch (err) {
    logger.error('[DB] Query error:', err.message);
    throw err;
  }
}

/**
 * Acquire a client from the pool for use in transactions.
 * Caller MUST call client.release() in a finally block.
 * @returns {Promise<PoolClient>}
 */
async function getClient() {
  return pool.connect();
}

/**
 * Probe the DB connection — used by the health-check endpoint.
 * @returns {Promise<boolean>}
 */
async function testConnection() {
  const client = await pool.connect();
  try {
    await client.query('SELECT 1');
    return true;
  } finally {
    client.release();
  }
}

module.exports = { query, getClient, testConnection, pool };
