'use strict';

const fs = require('fs');

module.exports = async function stopPostgres() {
  const { server, folder } = globalThis.__POSTGRES__;
  await server.stop();
  fs.rmSync(folder, { recursive: true, force: true, maxRetries: 5 });
};
