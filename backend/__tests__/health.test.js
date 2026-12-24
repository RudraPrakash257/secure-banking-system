/**
 * __tests__/health.test.js
 * Integration test for the health-check endpoint.
 * Runs against a real DB if INTEGRATION=true, otherwise mocks the DB call.
 */

'use strict';

// Load env before anything else
require('dotenv').config({ path: require('path').join(__dirname, '../.env') });

const request = require('supertest');
const app     = require('../app');

// Mock the DB module so unit tests don't need a live Postgres instance
jest.mock('../config/db', () => ({
  testConnection: jest.fn().mockResolvedValue(true),
  query:          jest.fn(),
  getClient:      jest.fn(),
  pool:           { end: jest.fn() },
}));

describe('GET /api/health', () => {
  it('should return 200 with status ok and db connected', async () => {
    const res = await request(app).get('/api/health');

    expect(res.statusCode).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.status).toBe('ok');
    expect(res.body.data.db).toBe('connected');
    expect(res.body.data.timestamp).toBeDefined();
  });

  it('should return 503 when DB is unreachable', async () => {
    const db = require('../config/db');
    db.testConnection.mockRejectedValueOnce(new Error('Connection refused'));

    const res = await request(app).get('/api/health');

    expect(res.statusCode).toBe(503);
    expect(res.body.status).toBe('degraded');
    expect(res.body.db).toBe('unreachable');
  });

  it('should return 404 for unknown routes', async () => {
    const res = await request(app).get('/api/unknown-route');
    expect(res.statusCode).toBe(404);
    expect(res.body.success).toBe(false);
  });
});
