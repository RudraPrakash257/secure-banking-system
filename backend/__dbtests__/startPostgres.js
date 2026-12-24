'use strict';

const fs   = require('fs');
const net  = require('net');
const os   = require('os');
const path = require('path');

const MIGRATIONS = path.join(__dirname, '../../database/migrations');

function freePort() {
  return new Promise((resolve, reject) => {
    const server = net.createServer();
    server.once('error', reject);
    server.listen(0, '127.0.0.1', () => {
      const { port } = server.address();
      server.close(() => resolve(port));
    });
  });
}

module.exports = async function startPostgres() {
  const { default: EmbeddedPostgres } = await import('embedded-postgres');
  const port = await freePort();
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'bank-test-'));

  const server = new EmbeddedPostgres({
    databaseDir: path.join(folder, 'data'),
    user:        'bankuser',
    password:    'test-only',
    port,
    initdbFlags: ['--encoding=UTF8', '--locale=C'],
    onLog:       () => {},
  });

  await server.initialise();
  await server.start();
  globalThis.__POSTGRES__ = { server, folder };

  await server.createDatabase('bankdb');
  const client = server.getPgClient('bankdb');
  await client.connect();
  for (const file of fs.readdirSync(MIGRATIONS).sort()) {
    await client.query(fs.readFileSync(path.join(MIGRATIONS, file), 'utf8'));
  }
  await client.end();

  // Set before config/db.js loads, so the tests can never reach another database.
  Object.assign(process.env, {
    DB_HOST:        'localhost',
    DB_PORT:        String(port),
    DB_NAME:        'bankdb',
    DB_USER:        'bankuser',
    DB_PASSWORD:    'test-only',
    JWT_SECRET:     'test-only-secret-that-is-32-characters',
    JWT_EXPIRES_IN: '15m',
  });
};
