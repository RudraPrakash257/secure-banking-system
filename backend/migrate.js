/**
 * migrate.js
 * Applies database/migrations to a database that Docker did not set up.
 * Each file runs once; schema_migrations remembers which. seed.sql is never
 * run, because its admin password is public.
 */

'use strict';

const fs   = require('fs');
const path = require('path');

const MIGRATIONS = path.join(__dirname, '../database/migrations');

/** @returns {Promise<string[]>} names of the files applied by this call */
async function migrate(client) {
  const applied = [];
  await client.query('BEGIN');
  try {
    // Two servers starting together must not run the same file twice
    await client.query('SELECT pg_advisory_xact_lock(4872)');
    await client.query('CREATE TABLE IF NOT EXISTS schema_migrations (name TEXT PRIMARY KEY)');
    const { rows } = await client.query('SELECT name FROM schema_migrations');
    const done = new Set(rows.map((row) => row.name));

    for (const file of fs.readdirSync(MIGRATIONS).sort()) {
      if (done.has(file)) continue;
      await client.query(fs.readFileSync(path.join(MIGRATIONS, file), 'utf8'));
      await client.query('INSERT INTO schema_migrations (name) VALUES ($1)', [file]);
      applied.push(file);
    }
    await client.query('COMMIT');
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  }
  return applied;
}

async function main() {
  require('dotenv').config();
  const { getClient, pool } = require('./config/db');
  const client = await getClient();
  try {
    const applied = await migrate(client);
    console.info(applied.length ? `Applied: ${applied.join(', ')}` : 'Database is up to date.');
  } finally {
    client.release();
    await pool.end();
  }
}

if (require.main === module) {
  main().catch((err) => {
    console.error('Migration failed:', err); // connection errors can have an empty message
    process.exit(1);
  });
}

module.exports = { migrate };
