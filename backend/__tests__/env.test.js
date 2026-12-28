'use strict';

const { validateEnv } = require('../config/env');

const BASE = { NODE_ENV: 'test', PORT: '5000', JWT_SECRET: 'x'.repeat(32), JWT_EXPIRES_IN: '15m' };
const original = process.env;
afterEach(() => { process.env = original; });

test('needs either DATABASE_URL or the separate DB_* values', () => {
  process.env = { ...BASE };
  expect(validateEnv).toThrow('DB_HOST');

  process.env = { ...BASE, DATABASE_URL: 'postgresql://u:p@localhost/bankdb' };
  expect(validateEnv).not.toThrow();
});
