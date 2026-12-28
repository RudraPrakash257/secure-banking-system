'use strict';

const { migrate } = require('../migrate');
const { getClient, pool } = require('../config/db');

afterAll(() => pool.end());

test('migrations run once, so every restart is safe', async () => {
  const client = await getClient();
  try {
    expect(await migrate(client)).toEqual([]); // startPostgres.js already applied them
    const { rows } = await client.query('SELECT COUNT(*)::int AS n FROM schema_migrations');
    expect(rows[0].n).toBe(4);
  } finally {
    client.release();
  }
});
