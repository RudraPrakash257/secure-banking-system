'use strict';

const fs   = require('fs');
const net  = require('net');
const os   = require('os');
const path = require('path');
const { migrate } = require('../migrate');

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
  await migrate(client);
  await client.end();

  // Set before config/db.js loads, so the tests can never reach another database.
  delete process.env.DATABASE_URL;
  Object.assign(process.env, {
    DB_HOST:        'localhost',
    DB_PORT:        String(port),
    DB_NAME:        'bankdb',
    DB_USER:        'bankuser',
    DB_PASSWORD:    'test-only',
  });
};
