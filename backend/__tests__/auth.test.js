/**
 * __tests__/auth.test.js
 * Integration tests for auth + user profile endpoints.
 *
 * DB is fully mocked — tests run without a live Postgres instance.
 * Tests cover:
 *   - register (success, duplicate email, validation errors)
 *   - login (success, wrong password, unknown email, disabled account)
 *   - logout (authenticated, unauthenticated)
 *   - GET /auth/me (valid token, no token, expired token)
 *   - GET /users/me (valid token)
 *   - PATCH /users/me (success, validation)
 *   - Authorization (user vs admin role)
 */

'use strict';

require('dotenv').config({ path: require('path').join(__dirname, '../.env') });

const request = require('supertest');
const app     = require('../app');

// ─── Mock DB so no live Postgres is needed ────────────────
jest.mock('../config/db', () => ({
  testConnection: jest.fn().mockResolvedValue(true),
  query:          jest.fn(),
  getClient:      jest.fn(),
  pool:           { end: jest.fn() },
}));

// ─── Mock bcryptjs so tests run fast ─────────────────────
jest.mock('bcryptjs', () => ({
  hash:    jest.fn().mockResolvedValue('$hashed$'),
  compare: jest.fn(),
}));

const bcrypt    = require('bcryptjs');
const db        = require('../config/db');
const jwt       = require('jsonwebtoken');

// ─── Helpers ──────────────────────────────────────────────

const MOCK_USER = {
  id:         1,
  email:      'john@example.com',
  first_name: 'John',
  last_name:  'Doe',
  role:       'user',
  is_active:  true,
  created_at: new Date().toISOString(),
  updated_at: new Date().toISOString(),
};

const MOCK_USER_WITH_HASH = { ...MOCK_USER, password_hash: '$hashed$' };

/** Generate a valid JWT for the mock user */
function makeToken(overrides = {}) {
  return jwt.sign(
    { sub: 1, email: 'john@example.com', role: 'user', ...overrides },
    process.env.JWT_SECRET,
    { expiresIn: '15m' }
  );
}

/** Generate a valid JWT for an admin user */
function makeAdminToken() {
  return jwt.sign(
    { sub: 2, email: 'admin@example.com', role: 'admin' },
    process.env.JWT_SECRET,
    { expiresIn: '15m' }
  );
}

const ADMIN_USER = { ...MOCK_USER, id: 2, email: 'admin@example.com', role: 'admin' };

// ─── Test suites ──────────────────────────────────────────

describe('POST /api/auth/register', () => {
  const VALID_BODY = {
    email:     'new@example.com',
    password:  'Password1',
    firstName: 'Jane',
    lastName:  'Doe',
  };

  it('registers a new user and returns 201 with a token', async () => {
    // findByEmail → null (no duplicate)
    db.query
      .mockResolvedValueOnce({ rows: [] })           // findByEmail
      .mockResolvedValueOnce({ rows: [MOCK_USER] })  // create user INSERT
      .mockResolvedValueOnce({ rows: [{ seq: '1' }] }) // nextval for starter account
      .mockResolvedValueOnce({ rows: [{ id: 1, account_number: 'ACC-0000000001' }] }); // create account

    const res = await request(app).post('/api/auth/register').send(VALID_BODY);

    expect(res.statusCode).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data.token).toBeDefined();
    expect(res.body.data.user.email).toBeDefined();
    // password_hash must NEVER appear in the response
    expect(res.body.data.user.password_hash).toBeUndefined();
  });

  it('returns 409 when email is already taken', async () => {
    db.query.mockResolvedValueOnce({ rows: [MOCK_USER_WITH_HASH] }); // findByEmail

    const res = await request(app).post('/api/auth/register').send(VALID_BODY);

    expect(res.statusCode).toBe(409);
    expect(res.body.success).toBe(false);
    expect(res.body.code).toBe('EMAIL_TAKEN');
  });

  it('returns 422 when email is invalid', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send({ ...VALID_BODY, email: 'not-an-email' });

    expect(res.statusCode).toBe(422);
    expect(res.body.details).toBeDefined();
    expect(res.body.details[0].field).toBe('email');
  });

  it('returns 422 when password is too short', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send({ ...VALID_BODY, password: 'short' });

    expect(res.statusCode).toBe(422);
  });

  it('returns 422 when password has no uppercase letter', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send({ ...VALID_BODY, password: 'password1' });

    expect(res.statusCode).toBe(422);
  });

  it('returns 422 when firstName is missing', async () => {
    const { firstName, ...body } = VALID_BODY;
    const res = await request(app).post('/api/auth/register').send(body);

    expect(res.statusCode).toBe(422);
  });
});

describe('POST /api/auth/login', () => {
  it('returns 200 and a token on valid credentials', async () => {
    db.query.mockResolvedValueOnce({ rows: [MOCK_USER_WITH_HASH] }); // findByEmail
    bcrypt.compare.mockResolvedValueOnce(true);

    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: 'john@example.com', password: 'Password1' });

    expect(res.statusCode).toBe(200);
    expect(res.body.data.token).toBeDefined();
    expect(res.body.data.user.password_hash).toBeUndefined();
  });

  it('returns 401 for wrong password', async () => {
    db.query.mockResolvedValueOnce({ rows: [MOCK_USER_WITH_HASH] });
    bcrypt.compare.mockResolvedValueOnce(false);

    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: 'john@example.com', password: 'WrongPass1' });

    expect(res.statusCode).toBe(401);
    expect(res.body.code).toBe('INVALID_CREDENTIALS');
  });

  it('returns 401 for unknown email (timing-safe)', async () => {
    db.query.mockResolvedValueOnce({ rows: [] }); // user not found
    bcrypt.compare.mockResolvedValueOnce(false);  // still called to prevent timing

    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: 'nobody@example.com', password: 'Password1' });

    expect(res.statusCode).toBe(401);
    expect(res.body.code).toBe('INVALID_CREDENTIALS');
    // bcrypt skips the slow work unless the hash is well-formed
    expect(bcrypt.compare.mock.lastCall[1]).toMatch(/^\$2b\$\d\d\$[./A-Za-z0-9]{53}$/);
  });

  it('returns 403 when account is disabled', async () => {
    const disabledUser = { ...MOCK_USER_WITH_HASH, is_active: false };
    db.query.mockResolvedValueOnce({ rows: [disabledUser] });
    bcrypt.compare.mockResolvedValueOnce(true);

    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: 'john@example.com', password: 'Password1' });

    expect(res.statusCode).toBe(403);
    expect(res.body.code).toBe('ACCOUNT_DISABLED');
  });

  it('returns 422 when email is missing', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .send({ password: 'Password1' });

    expect(res.statusCode).toBe(422);
  });
});

describe('POST /api/auth/logout', () => {
  it('returns 200 when authenticated', async () => {
    // authenticate middleware calls findById
    db.query.mockResolvedValueOnce({ rows: [MOCK_USER] });

    const res = await request(app)
      .post('/api/auth/logout')
      .set('Authorization', `Bearer ${makeToken()}`);

    expect(res.statusCode).toBe(200);
    expect(res.body.message).toBe('Logged out successfully.');
  });

  it('returns 401 when no token is provided', async () => {
    const res = await request(app).post('/api/auth/logout');
    expect(res.statusCode).toBe(401);
    expect(res.body.code).toBe('NO_TOKEN');
  });
});

describe('GET /api/auth/me', () => {
  it('returns user data for valid token', async () => {
    db.query.mockResolvedValueOnce({ rows: [MOCK_USER] }); // findById in authenticate

    const res = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${makeToken()}`);

    expect(res.statusCode).toBe(200);
    expect(res.body.data.user.id).toBe(1);
  });

  it('returns 401 for missing Authorization header', async () => {
    const res = await request(app).get('/api/auth/me');
    expect(res.statusCode).toBe(401);
  });

  it('returns 401 for a tampered/invalid token', async () => {
    const res = await request(app)
      .get('/api/auth/me')
      .set('Authorization', 'Bearer totally.fake.token');

    expect(res.statusCode).toBe(401);
  });

  it('returns 401 for an expired token', async () => {
    const expired = jwt.sign(
      { sub: 1, email: 'john@example.com', role: 'user' },
      process.env.JWT_SECRET,
      { expiresIn: -1 } // already expired
    );

    const res = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${expired}`);

    expect(res.statusCode).toBe(401);
  });

  it('returns 401 when user no longer exists in DB', async () => {
    db.query.mockResolvedValueOnce({ rows: [] }); // findById returns nothing

    const res = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${makeToken()}`);

    expect(res.statusCode).toBe(401);
    expect(res.body.code).toBe('USER_NOT_FOUND');
  });

  it('returns 403 when account is disabled', async () => {
    db.query.mockResolvedValueOnce({ rows: [{ ...MOCK_USER, is_active: false }] });

    const res = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${makeToken()}`);

    expect(res.statusCode).toBe(403);
    expect(res.body.code).toBe('ACCOUNT_DISABLED');
  });
});

describe('GET /api/users/me', () => {
  it('returns the authenticated user profile', async () => {
    db.query.mockResolvedValueOnce({ rows: [MOCK_USER] }); // authenticate findById

    const res = await request(app)
      .get('/api/users/me')
      .set('Authorization', `Bearer ${makeToken()}`);

    expect(res.statusCode).toBe(200);
    expect(res.body.data.user.email).toBeDefined();
  });

  it('returns 401 without a token', async () => {
    const res = await request(app).get('/api/users/me');
    expect(res.statusCode).toBe(401);
  });
});

describe('PATCH /api/users/me', () => {
  it('updates firstName and lastName', async () => {
    const updated = { ...MOCK_USER, first_name: 'Johnny', last_name: 'Smith' };
    db.query
      .mockResolvedValueOnce({ rows: [MOCK_USER] })   // authenticate findById
      .mockResolvedValueOnce({ rows: [updated] });     // update

    const res = await request(app)
      .patch('/api/users/me')
      .set('Authorization', `Bearer ${makeToken()}`)
      .send({ firstName: 'Johnny', lastName: 'Smith' });

    expect(res.statusCode).toBe(200);
    expect(res.body.data.user.first_name).toBe('Johnny');
  });

  it('returns 400 when no fields are provided', async () => {
    db.query.mockResolvedValueOnce({ rows: [MOCK_USER] }); // authenticate

    const res = await request(app)
      .patch('/api/users/me')
      .set('Authorization', `Bearer ${makeToken()}`)
      .send({});

    expect(res.statusCode).toBe(400);
    expect(res.body.code).toBe('NO_FIELDS');
  });

  it('returns 422 when firstName contains invalid characters', async () => {
    db.query.mockResolvedValueOnce({ rows: [MOCK_USER] }); // authenticate

    const res = await request(app)
      .patch('/api/users/me')
      .set('Authorization', `Bearer ${makeToken()}`)
      .send({ firstName: 'J0hn123' });

    expect(res.statusCode).toBe(422);
  });
});

describe('Authorization (role guard)', () => {
  it('returns 403 when a user tries to access an admin-only route', async () => {
    // Mount a quick test admin route inline — will be properly set up in M4
    // For now test the authorize middleware in isolation via /api/admin (stub)
    // This verifies that a user-role token cannot reach admin endpoints
    db.query.mockResolvedValueOnce({ rows: [MOCK_USER] }); // authenticate

    // /api/admin/users doesn't exist yet but should return 403 (not 404)
    // because the admin router is not mounted yet — we test via health
    // Instead, test the authorize middleware directly via module import
    const { authorize } = require('../middleware/auth');

    const mockReq  = { user: MOCK_USER };
    const mockRes  = {};
    const mockNext = jest.fn();

    authorize('admin')(mockReq, mockRes, mockNext);

    expect(mockNext).toHaveBeenCalledWith(
      expect.objectContaining({ statusCode: 403, code: 'FORBIDDEN' })
    );
  });

  it('calls next() when role matches', () => {
    const { authorize } = require('../middleware/auth');
    const mockNext = jest.fn();
    authorize('user')({ user: MOCK_USER }, {}, mockNext);
    expect(mockNext).toHaveBeenCalledWith(); // called with no args = pass
  });

  it('calls next() when user has admin role and admin is allowed', () => {
    const { authorize } = require('../middleware/auth');
    const mockNext = jest.fn();
    authorize('admin', 'user')({ user: ADMIN_USER }, {}, mockNext);
    expect(mockNext).toHaveBeenCalledWith();
  });
});
