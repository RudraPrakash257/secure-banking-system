/**
 * __tests__/admin.test.js
 * Tests for admin-only endpoints.
 * Covers: authentication guard, authorization guard, user management,
 *         enable/disable users, stats, self-disable prevention.
 */

'use strict';

require('dotenv').config({ path: require('path').join(__dirname, '../.env') });

const request = require('supertest');
const jwt     = require('jsonwebtoken');
const app     = require('../app');

jest.mock('../config/db', () => ({
  testConnection: jest.fn().mockResolvedValue(true),
  query:          jest.fn(),
  getClient:      jest.fn(),
  pool:           { end: jest.fn() },
}));

jest.mock('bcryptjs', () => ({
  hash:    jest.fn().mockResolvedValue('$hashed$'),
  compare: jest.fn().mockResolvedValue(true),
}));

const db = require('../config/db');

// ─── Fixtures ─────────────────────────────────────────────

const ADMIN_USER = {
  id: 1, email: 'admin@bank.com', first_name: 'Admin', last_name: 'User',
  role: 'admin', is_active: true,
};

const REGULAR_USER = {
  id: 2, email: 'user@bank.com', first_name: 'John', last_name: 'Doe',
  role: 'user', is_active: true,
};

function adminToken() {
  return jwt.sign(
    { sub: 1, email: ADMIN_USER.email, role: 'admin' },
    process.env.JWT_SECRET,
    { expiresIn: '15m' }
  );
}

function userToken() {
  return jwt.sign(
    { sub: 2, email: REGULAR_USER.email, role: 'user' },
    process.env.JWT_SECRET,
    { expiresIn: '15m' }
  );
}

const ACCOUNT = {
  id: 10, user_id: 2, account_number: 'ACC-0000000010',
  account_type: 'checking', balance: '500.00', is_active: true,
  created_at: new Date().toISOString(), updated_at: new Date().toISOString(),
  email: 'user@bank.com', first_name: 'John', last_name: 'Doe',
};

const TXN_STATS = {
  total_transfers: '5', total_deposits: '10', total_withdrawals: '3',
  volume_transfers: '2500.00', volume_deposits: '5000.00', volume_withdrawals: '1200.00',
  total_transactions: '18',
};

// ─── Authorization guard tests ────────────────────────────

describe('Admin route authorization', () => {
  it('returns 401 when no token is provided', async () => {
    const res = await request(app).get('/api/admin/users');
    expect(res.statusCode).toBe(401);
  });

  it('returns 403 when a regular user tries to access admin routes', async () => {
    db.query.mockResolvedValueOnce({ rows: [REGULAR_USER] }); // authenticate

    const res = await request(app)
      .get('/api/admin/users')
      .set('Authorization', `Bearer ${userToken()}`);

    expect(res.statusCode).toBe(403);
    expect(res.body.code).toBe('FORBIDDEN');
  });
});

// ─── GET /api/admin/users ─────────────────────────────────

describe('GET /api/admin/users', () => {
  it('returns paginated user list for admin', async () => {
    db.query
      .mockResolvedValueOnce({ rows: [ADMIN_USER] })            // authenticate
      .mockResolvedValueOnce({ rows: [REGULAR_USER] })          // findAll
      .mockResolvedValueOnce({ rows: [{ total: '1' }] });       // count

    const res = await request(app)
      .get('/api/admin/users')
      .set('Authorization', `Bearer ${adminToken()}`);

    expect(res.statusCode).toBe(200);
    expect(res.body.data.users).toHaveLength(1);
    expect(res.body.data.total).toBe(1);
  });
});

// ─── GET /api/admin/users/:id ─────────────────────────────

describe('GET /api/admin/users/:id', () => {
  it('returns user by ID', async () => {
    db.query
      .mockResolvedValueOnce({ rows: [ADMIN_USER] })   // authenticate
      .mockResolvedValueOnce({ rows: [REGULAR_USER] }); // findById

    const res = await request(app)
      .get('/api/admin/users/2')
      .set('Authorization', `Bearer ${adminToken()}`);

    expect(res.statusCode).toBe(200);
    expect(res.body.data.user.id).toBe(2);
  });

  it('returns 404 for non-existent user', async () => {
    db.query
      .mockResolvedValueOnce({ rows: [ADMIN_USER] }) // authenticate
      .mockResolvedValueOnce({ rows: [] });           // findById

    const res = await request(app)
      .get('/api/admin/users/9999')
      .set('Authorization', `Bearer ${adminToken()}`);

    expect(res.statusCode).toBe(404);
  });
});

// ─── PATCH /api/admin/users/:id/status ───────────────────

describe('PATCH /api/admin/users/:id/status', () => {
  it('disables a user account', async () => {
    const disabled = { ...REGULAR_USER, is_active: false };
    db.query
      .mockResolvedValueOnce({ rows: [ADMIN_USER] })  // authenticate
      .mockResolvedValueOnce({ rows: [disabled] });    // setActive

    const res = await request(app)
      .patch('/api/admin/users/2/status')
      .set('Authorization', `Bearer ${adminToken()}`)
      .send({ isActive: false });

    expect(res.statusCode).toBe(200);
    expect(res.body.data.user.is_active).toBe(false);
    expect(res.body.message).toContain('disabled');
  });

  it('enables a user account', async () => {
    const enabled = { ...REGULAR_USER, is_active: true };
    db.query
      .mockResolvedValueOnce({ rows: [ADMIN_USER] }) // authenticate
      .mockResolvedValueOnce({ rows: [enabled] });    // setActive

    const res = await request(app)
      .patch('/api/admin/users/2/status')
      .set('Authorization', `Bearer ${adminToken()}`)
      .send({ isActive: true });

    expect(res.statusCode).toBe(200);
    expect(res.body.data.user.is_active).toBe(true);
    expect(res.body.message).toContain('enabled');
  });

  it('returns 400 when admin tries to disable themselves', async () => {
    db.query.mockResolvedValueOnce({ rows: [ADMIN_USER] }); // authenticate

    // Admin user id=1 trying to disable id=1
    const res = await request(app)
      .patch('/api/admin/users/1/status')
      .set('Authorization', `Bearer ${adminToken()}`)
      .send({ isActive: false });

    expect(res.statusCode).toBe(400);
    expect(res.body.code).toBe('SELF_DISABLE');
  });

  it('returns 422 when isActive is not a boolean', async () => {
    db.query.mockResolvedValueOnce({ rows: [ADMIN_USER] }); // authenticate

    const res = await request(app)
      .patch('/api/admin/users/2/status')
      .set('Authorization', `Bearer ${adminToken()}`)
      .send({ isActive: 'yes' });

    expect(res.statusCode).toBe(422);
  });

  it('returns 404 for non-existent user', async () => {
    db.query
      .mockResolvedValueOnce({ rows: [ADMIN_USER] }) // authenticate
      .mockResolvedValueOnce({ rows: [] });           // setActive → not found

    const res = await request(app)
      .patch('/api/admin/users/9999/status')
      .set('Authorization', `Bearer ${adminToken()}`)
      .send({ isActive: false });

    expect(res.statusCode).toBe(404);
  });
});

// ─── GET /api/admin/accounts ──────────────────────────────

describe('GET /api/admin/accounts', () => {
  it('returns all accounts', async () => {
    db.query
      .mockResolvedValueOnce({ rows: [ADMIN_USER] }) // authenticate
      .mockResolvedValueOnce({ rows: [ACCOUNT] });   // findAll

    const res = await request(app)
      .get('/api/admin/accounts')
      .set('Authorization', `Bearer ${adminToken()}`);

    expect(res.statusCode).toBe(200);
    expect(res.body.data.accounts).toHaveLength(1);
  });
});

// ─── GET /api/admin/transactions ─────────────────────────

describe('GET /api/admin/transactions', () => {
  it('returns all transactions', async () => {
    db.query
      .mockResolvedValueOnce({ rows: [ADMIN_USER] })       // authenticate
      .mockResolvedValueOnce({ rows: [{ total: '5' }] })   // COUNT
      .mockResolvedValueOnce({ rows: new Array(5).fill({}) }); // data

    const res = await request(app)
      .get('/api/admin/transactions')
      .set('Authorization', `Bearer ${adminToken()}`);

    expect(res.statusCode).toBe(200);
    expect(res.body.data.total).toBe(5);
  });

  it('returns 422 for invalid type filter', async () => {
    db.query.mockResolvedValueOnce({ rows: [ADMIN_USER] }); // authenticate

    const res = await request(app)
      .get('/api/admin/transactions?type=hack')
      .set('Authorization', `Bearer ${adminToken()}`);

    expect(res.statusCode).toBe(422);
  });
});

// ─── GET /api/admin/stats ─────────────────────────────────

describe('GET /api/admin/stats', () => {
  it('returns system statistics', async () => {
    db.query
      .mockResolvedValueOnce({ rows: [ADMIN_USER] })        // authenticate
      .mockResolvedValueOnce({ rows: [TXN_STATS] })         // getStats (txn)
      .mockResolvedValueOnce({ rows: [{ total: '10' }] })   // userModel.count
      .mockResolvedValueOnce({ rows: [{ total: '8' }] });   // active accounts count

    const res = await request(app)
      .get('/api/admin/stats')
      .set('Authorization', `Bearer ${adminToken()}`);

    expect(res.statusCode).toBe(200);
    expect(res.body.data.users.total).toBe(10);
    expect(res.body.data.accounts.active).toBe(8);
    expect(res.body.data.transactions.total_transactions).toBe('18');
  });
});
