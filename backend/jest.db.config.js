// Tests against a real PostgreSQL server, started and removed automatically.
module.exports = {
  testEnvironment: 'node',
  testMatch: ['**/__dbtests__/**/*.test.js'],
  setupFiles: ['<rootDir>/jest.setup.js'],
  globalSetup: '<rootDir>/__dbtests__/startPostgres.js',
  globalTeardown: '<rootDir>/__dbtests__/stopPostgres.js',
  testTimeout: 60_000,
};
