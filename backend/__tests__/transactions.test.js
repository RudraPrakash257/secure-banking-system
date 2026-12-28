/**
 * __tests__/transactions.test.js
 *
 * Integration tests for the accounts and transactions endpoints.
 * All DB, client-pool, and bcrypt calls are mocked — no live DB needed.
 *
 * Covers:
 *  - GET  /api/accounts           (list accounts)
 *  - POST /api/accounts           (create account)
 *  - GET  /api/accounts/:id       (get account)
 *  - POST /api/accounts/:id/deposit
 *  - POST /api/accounts/:id/withdraw  (success + insufficient funds)
 *  - POST /api/transactions/transfer  (success, self-transfer, insufficient funds,
 *                                      unauthorized account, inactive account,
 *                                      dest not found, validation)
 *  - GET  /api/transactions
 *  - GET  /api/transactions/:id
 *  - Rollback simulation
 */

'use strict';

require('dotenv').config({ path: require('path').join(__dirname, '../.env') });

const request = require('supertest');
const jwt     = require('jsonwebtoken');
const app     = require('../app');

// ─── Mock DB pool ─────────────────────────────────────────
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

const USER = {
  id: 1, email: 'john@test.com', first_name: 'John', last_name: 'Doe',
  role: 'user', is_active: true,
};

const ACCOUNT_A = {
  id: 10, user_id: 1, account_number: 'ACC-0000000010',
  account_type: 'checking', balance: '1000.00', is_active: true,
  created_at: new Date().toISOString(), updated_at: new Date().toISOString(),
};

const ACCOUNT_B = {
  id: 20, user_id: 2, account_number: 'ACC-0000000020',
  account_type: 'savings', balance: '500.00', is_active: true,
  created_at: new Date().toISOString(), updated_at: new Date().toISOString(),
};

const TXN = {
  id: 1, from_account_id: 10, to_account_id: 20, type: 'transfer',
  amount: '100.00', balance_before: '1000.00', balance_after: '900.00',
  description: 'Test', status: 'completed',
  created_at: new Date().toISOString(),
  from_account_number: 'ACC-0000000010', to_account_number: 'ACC-0000000020',
};

/** JWT for USER (id=1) */
function token() {
  return jwt.sign(
    { sub: 1, email: USER.email, role: 'user' },
    process.env.JWT_SECRET,
    { expiresIn: '15m' }
  );
}

/** Build a mock PoolClient for transaction tests */
function mockClient(queryResults = []) {
  let callIdx = 0;
  const client = {
    query: jest.fn().mockImplementation(() => {
      const result = queryResults[callIdx] ?? { rows: [] };
      callIdx++;
      return Promise.resolve(result);
    }),
    release: jest.fn(),
  };
  db.getClient.mockResolvedValue(client);
  return client;
}

// ─── Account endpoints ────────────────────────────────────

describe('GET /api/accounts', () => {
  it('returns list of accounts for authenticated user', async () => {
    db.query
      .mockResolvedValueOnce({ rows: [USER] })           // authenticate findById
      .mockResolvedValueOnce({ rows: [ACCOUNT_A] });     // findByUserId

    const res = await request(app)
      .get('/api/accounts')
      .set('Authorization', `Bearer ${token()}`);

    expect(res.statusCode).toBe(200);
    expect(res.body.data.accounts).toHaveLength(1);
    expect(res.body.data.accounts[0].id).toBe(10);
  });

  it('returns 401 without token', async () => {
    const res = await request(app).get('/api/accounts');
    expect(res.statusCode).toBe(401);
  });
});

describe('POST /api/accounts', () => {
  it('creates a new checking account', async () => {
    db.query
      .mockResolvedValueOnce({ rows: [USER] })                      // authenticate
      .mockResolvedValueOnce({ rows: [{ seq: '42' }] })             // nextval sequence
      .mockResolvedValueOnce({ rows: [{ ...ACCOUNT_A, id: 42 }] }); // INSERT

    const res = await request(app)
      .post('/api/accounts')
      .set('Authorization', `Bearer ${token()}`)
      .send({ accountType: 'checking' });

    expect(res.statusCode).toBe(201);
    expect(res.body.data.account.account_type).toBe('checking');
  });

  it('returns 422 for invalid accountType', async () => {
    db.query.mockResolvedValueOnce({ rows: [USER] }); // authenticate

    const res = await request(app)
      .post('/api/accounts')
      .set('Authorization', `Bearer ${token()}`)
      .send({ accountType: 'invalid' });

    expect(res.statusCode).toBe(422);
  });
});

describe('GET /api/accounts/:id', () => {
  it('returns own account', async () => {
    db.query
      .mockResolvedValueOnce({ rows: [USER] })       // authenticate
      .mockResolvedValueOnce({ rows: [ACCOUNT_A] }); // findById

    const res = await request(app)
      .get('/api/accounts/10')
      .set('Authorization', `Bearer ${token()}`);

    expect(res.statusCode).toBe(200);
    expect(res.body.data.account.id).toBe(10);
  });

  it('returns 403 for someone else\'s account', async () => {
    const otherAccount = { ...ACCOUNT_B, user_id: 99 };
    db.query
      .mockResolvedValueOnce({ rows: [USER] })            // authenticate
      .mockResolvedValueOnce({ rows: [otherAccount] });   // findById

    const res = await request(app)
      .get('/api/accounts/20')
      .set('Authorization', `Bearer ${token()}`);

    expect(res.statusCode).toBe(403);
  });

  it('returns 404 for non-existent account', async () => {
    db.query
      .mockResolvedValueOnce({ rows: [USER] })  // authenticate
      .mockResolvedValueOnce({ rows: [] });      // findById

    const res = await request(app)
      .get('/api/accounts/999')
      .set('Authorization', `Bearer ${token()}`);

    expect(res.statusCode).toBe(404);
  });
});

// ─── Deposit ──────────────────────────────────────────────

describe('POST /api/accounts/:id/deposit', () => {
  it('deposits successfully and returns updated account + transaction', async () => {
    const updatedAccount = { ...ACCOUNT_A, balance: '1200.00' };
    const depositTxn     = { ...TXN, type: 'deposit', from_account_id: null };

    mockClient([
      { rows: [] },                       // BEGIN
      { rows: [ACCOUNT_A] },              // FOR UPDATE
      { rows: [updatedAccount] },         // updateBalance
      { rows: [depositTxn] },             // INSERT transaction
      { rows: [] },                       // COMMIT
    ]);
    db.query.mockResolvedValueOnce({ rows: [USER] }); // authenticate

    const res = await request(app)
      .post('/api/accounts/10/deposit')
      .set('Authorization', `Bearer ${token()}`)
      .send({ amount: 200, description: 'Paycheck' });

    expect(res.statusCode).toBe(200);
    expect(res.body.message).toBe('Deposit successful.');
    expect(res.body.data.account.balance).toBe('1200.00');
  });

  it('returns 422 for zero amount', async () => {
    db.query.mockResolvedValueOnce({ rows: [USER] }); // authenticate

    const res = await request(app)
      .post('/api/accounts/10/deposit')
      .set('Authorization', `Bearer ${token()}`)
      .send({ amount: 0 });

    expect(res.statusCode).toBe(422);
  });

  it('returns 422 for negative amount', async () => {
    db.query.mockResolvedValueOnce({ rows: [USER] }); // authenticate

    const res = await request(app)
      .post('/api/accounts/10/deposit')
      .set('Authorization', `Bearer ${token()}`)
      .send({ amount: -50 });

    expect(res.statusCode).toBe(422);
  });

  it('returns 400 for amount with more than 2 decimal places', async () => {
    db.query.mockResolvedValueOnce({ rows: [USER] }); // authenticate

    const res = await request(app)
      .post('/api/accounts/10/deposit')
      .set('Authorization', `Bearer ${token()}`)
      .send({ amount: 10.123 });

    expect(res.statusCode).toBe(422);
  });

  it('returns 403 when depositing into someone else\'s account', async () => {
    const otherAccount = { ...ACCOUNT_A, user_id: 99 };

    mockClient([
      { rows: [] },              // BEGIN
      { rows: [otherAccount] }, // FOR UPDATE — wrong owner
    ]);
    db.query.mockResolvedValueOnce({ rows: [USER] }); // authenticate

    const res = await request(app)
      .post('/api/accounts/10/deposit')
      .set('Authorization', `Bearer ${token()}`)
      .send({ amount: 100 });

    expect(res.statusCode).toBe(403);
    expect(res.body.code).toBe('FORBIDDEN');
  });
});

// ─── Withdrawal ───────────────────────────────────────────

describe('POST /api/accounts/:id/withdraw', () => {
  it('withdraws successfully', async () => {
    const updatedAccount = { ...ACCOUNT_A, balance: '900.00' };
    const withdrawTxn    = { ...TXN, type: 'withdrawal', to_account_id: null };

    mockClient([
      { rows: [] },                    // BEGIN
      { rows: [ACCOUNT_A] },           // FOR UPDATE
      { rows: [updatedAccount] },      // updateBalance
      { rows: [withdrawTxn] },         // INSERT transaction
      { rows: [] },                    // COMMIT
    ]);
    db.query.mockResolvedValueOnce({ rows: [USER] }); // authenticate

    const res = await request(app)
      .post('/api/accounts/10/withdraw')
      .set('Authorization', `Bearer ${token()}`)
      .send({ amount: 100 });

    expect(res.statusCode).toBe(200);
    expect(res.body.message).toBe('Withdrawal successful.');
    expect(res.body.data.account.balance).toBe('900.00');
  });

  it('returns 400 for insufficient funds', async () => {
    const lowAccount = { ...ACCOUNT_A, balance: '50.00' };

    mockClient([
      { rows: [] },            // BEGIN
      { rows: [lowAccount] }, // FOR UPDATE — balance too low
    ]);
    db.query.mockResolvedValueOnce({ rows: [USER] }); // authenticate

    const res = await request(app)
      .post('/api/accounts/10/withdraw')
      .set('Authorization', `Bearer ${token()}`)
      .send({ amount: 200 });

    expect(res.statusCode).toBe(400);
    expect(res.body.code).toBe('INSUFFICIENT_FUNDS');
  });

  it('returns 400 for inactive account', async () => {
    const inactiveAccount = { ...ACCOUNT_A, is_active: false };

    mockClient([
      { rows: [] },                  // BEGIN
      { rows: [inactiveAccount] },  // FOR UPDATE
    ]);
    db.query.mockResolvedValueOnce({ rows: [USER] }); // authenticate

    const res = await request(app)
      .post('/api/accounts/10/withdraw')
      .set('Authorization', `Bearer ${token()}`)
      .send({ amount: 50 });

    expect(res.statusCode).toBe(400);
    expect(res.body.code).toBe('ACCOUNT_INACTIVE');
  });
});

// ─── Transfer ─────────────────────────────────────────────

describe('POST /api/transactions/transfer', () => {
  it('transfers successfully between two accounts', async () => {
    const fromUpdated = { ...ACCOUNT_A, balance: '900.00' };
    const toUpdated   = { ...ACCOUNT_B, balance: '600.00' };

    // Lock order: id 10 < 20, so A locked first then B
    mockClient([
      { rows: [] },              // BEGIN
      { rows: [ACCOUNT_A] },    // FOR UPDATE id=10 (from)
      { rows: [ACCOUNT_B] },    // FOR UPDATE id=20 (to)
      { rows: [fromUpdated] },  // updateBalance from
      { rows: [toUpdated] },    // updateBalance to
      { rows: [TXN] },          // INSERT transaction
      { rows: [] },              // COMMIT
    ]);
    db.query.mockResolvedValueOnce({ rows: [USER] }); // authenticate

    const res = await request(app)
      .post('/api/transactions/transfer')
      .set('Authorization', `Bearer ${token()}`)
      .send({ fromAccountId: 10, toAccountId: 20, amount: 100, description: 'Rent' });

    expect(res.statusCode).toBe(200);
    expect(res.body.message).toBe('Transfer completed successfully.');
    expect(res.body.data.transaction).toBeDefined();
    expect(res.body.data.fromAccount.balance).toBe('900.00');
    expect(res.body.data.toAccount).toBeUndefined(); // belongs to user 2
  });

  it('returns 400 for self-transfer (validator)', async () => {
    db.query.mockResolvedValueOnce({ rows: [USER] }); // authenticate

    const res = await request(app)
      .post('/api/transactions/transfer')
      .set('Authorization', `Bearer ${token()}`)
      .send({ fromAccountId: 10, toAccountId: 10, amount: 100 });

    expect(res.statusCode).toBe(422);
  });

  it('returns 400 for insufficient funds', async () => {
    const poorAccount = { ...ACCOUNT_A, balance: '20.00' };

    mockClient([
      { rows: [] },             // BEGIN
      { rows: [poorAccount] }, // FOR UPDATE from (locked first, id=10)
      { rows: [ACCOUNT_B] },  // FOR UPDATE to   (id=20)
    ]);
    db.query.mockResolvedValueOnce({ rows: [USER] }); // authenticate

    const res = await request(app)
      .post('/api/transactions/transfer')
      .set('Authorization', `Bearer ${token()}`)
      .send({ fromAccountId: 10, toAccountId: 20, amount: 500 });

    expect(res.statusCode).toBe(400);
    expect(res.body.code).toBe('INSUFFICIENT_FUNDS');
  });

  it('returns 403 when fromAccount belongs to a different user', async () => {
    const notMine = { ...ACCOUNT_A, user_id: 99 };

    mockClient([
      { rows: [] },          // BEGIN
      { rows: [notMine] },  // FOR UPDATE — ownership fails
      { rows: [ACCOUNT_B] },
    ]);
    db.query.mockResolvedValueOnce({ rows: [USER] }); // authenticate

    const res = await request(app)
      .post('/api/transactions/transfer')
      .set('Authorization', `Bearer ${token()}`)
      .send({ fromAccountId: 10, toAccountId: 20, amount: 50 });

    expect(res.statusCode).toBe(403);
    expect(res.body.code).toBe('FORBIDDEN');
  });

  it('returns 404 when destination account does not exist', async () => {
    mockClient([
      { rows: [] },          // BEGIN
      { rows: [ACCOUNT_A] }, // FOR UPDATE from (id=10)
      { rows: [] },          // FOR UPDATE to   — not found
    ]);
    db.query.mockResolvedValueOnce({ rows: [USER] }); // authenticate

    const res = await request(app)
      .post('/api/transactions/transfer')
      .set('Authorization', `Bearer ${token()}`)
      .send({ fromAccountId: 10, toAccountId: 20, amount: 50 });

    expect(res.statusCode).toBe(404);
    expect(res.body.code).toBe('ACCOUNT_NOT_FOUND');
  });

  it('returns 400 when destination account is inactive', async () => {
    const inactiveDest = { ...ACCOUNT_B, is_active: false };

    mockClient([
      { rows: [] },             // BEGIN
      { rows: [ACCOUNT_A] },   // FOR UPDATE from
      { rows: [inactiveDest] }, // FOR UPDATE to
    ]);
    db.query.mockResolvedValueOnce({ rows: [USER] }); // authenticate

    const res = await request(app)
      .post('/api/transactions/transfer')
      .set('Authorization', `Bearer ${token()}`)
      .send({ fromAccountId: 10, toAccountId: 20, amount: 50 });

    expect(res.statusCode).toBe(400);
    expect(res.body.code).toBe('ACCOUNT_INACTIVE');
  });

  it('rolls back on DB error mid-transfer and returns 500', async () => {
    const client = {
      query: jest.fn()
        .mockResolvedValueOnce({ rows: [] })         // BEGIN
        .mockResolvedValueOnce({ rows: [ACCOUNT_A] }) // FOR UPDATE from
        .mockResolvedValueOnce({ rows: [ACCOUNT_B] }) // FOR UPDATE to
        .mockResolvedValueOnce({ rows: [{ ...ACCOUNT_A, balance: '900.00' }] }) // updateBalance from
        .mockRejectedValueOnce(new Error('DB connection lost')) // updateBalance to → crash
        .mockResolvedValueOnce({ rows: [] }),          // ROLLBACK
      release: jest.fn(),
    };
    db.getClient.mockResolvedValue(client);
    db.query.mockResolvedValueOnce({ rows: [USER] }); // authenticate

    const res = await request(app)
      .post('/api/transactions/transfer')
      .set('Authorization', `Bearer ${token()}`)
      .send({ fromAccountId: 10, toAccountId: 20, amount: 100 });

    expect(res.statusCode).toBe(500);
    // ROLLBACK must have been called
    const calls = client.query.mock.calls.map(c => c[0]);
    expect(calls).toContain('ROLLBACK');
    expect(client.release).toHaveBeenCalled();
  });

  it('returns 422 for missing amount', async () => {
    db.query.mockResolvedValueOnce({ rows: [USER] }); // authenticate

    const res = await request(app)
      .post('/api/transactions/transfer')
      .set('Authorization', `Bearer ${token()}`)
      .send({ fromAccountId: 10, toAccountId: 20 });

    expect(res.statusCode).toBe(422);
  });

  it('returns 422 for non-positive amount', async () => {
    db.query.mockResolvedValueOnce({ rows: [USER] }); // authenticate

    const res = await request(app)
      .post('/api/transactions/transfer')
      .set('Authorization', `Bearer ${token()}`)
      .send({ fromAccountId: 10, toAccountId: 20, amount: -10 });

    expect(res.statusCode).toBe(422);
  });
});

// ─── Transaction history ──────────────────────────────────

describe('GET /api/transactions', () => {
  it('returns paginated transaction list', async () => {
    db.query
      .mockResolvedValueOnce({ rows: [USER] })            // authenticate
      .mockResolvedValueOnce({ rows: [{ total: '1' }] })  // COUNT (all user accounts)
      .mockResolvedValueOnce({ rows: [TXN] })             // data
      .mockResolvedValueOnce({ rows: [ACCOUNT_A] });      // own accounts

    const res = await request(app)
      .get('/api/transactions')
      .set('Authorization', `Bearer ${token()}`);

    expect(res.statusCode).toBe(200);
    expect(res.body.data.transactions).toHaveLength(1);
    expect(res.body.data.total).toBe(1);
  });

  it('returns empty list when user has no transactions', async () => {
    db.query
      .mockResolvedValueOnce({ rows: [USER] })            // authenticate
      .mockResolvedValueOnce({ rows: [{ total: '0' }] })  // COUNT
      .mockResolvedValueOnce({ rows: [] });               // data

    const res = await request(app)
      .get('/api/transactions')
      .set('Authorization', `Bearer ${token()}`);

    expect(res.statusCode).toBe(200);
    expect(res.body.data.transactions).toHaveLength(0);
    expect(res.body.data.total).toBe(0);
  });
});

describe('GET /api/transactions/:id', () => {
  it('returns transaction for account owner', async () => {
    db.query
      .mockResolvedValueOnce({ rows: [USER] })        // authenticate
      .mockResolvedValueOnce({ rows: [TXN] })          // findById
      .mockResolvedValueOnce({ rows: [ACCOUNT_A] })    // findByUserId (ownership check)
      .mockResolvedValueOnce({ rows: [ACCOUNT_A] });   // own accounts

    const res = await request(app)
      .get('/api/transactions/1')
      .set('Authorization', `Bearer ${token()}`);

    expect(res.statusCode).toBe(200);
    expect(res.body.data.transaction.id).toBe(1);
  });

  it('returns 403 when transaction belongs to a different user', async () => {
    const otherTxn = { ...TXN, from_account_id: 999, to_account_id: 888 };
    db.query
      .mockResolvedValueOnce({ rows: [USER] })       // authenticate
      .mockResolvedValueOnce({ rows: [otherTxn] })   // findById
      .mockResolvedValueOnce({ rows: [ACCOUNT_A] }); // findByUserId — account IDs don't match

    const res = await request(app)
      .get('/api/transactions/1')
      .set('Authorization', `Bearer ${token()}`);

    expect(res.statusCode).toBe(403);
  });

  it('returns 404 for non-existent transaction', async () => {
    db.query
      .mockResolvedValueOnce({ rows: [USER] }) // authenticate
      .mockResolvedValueOnce({ rows: [] });     // findById → not found

    const res = await request(app)
      .get('/api/transactions/9999')
      .set('Authorization', `Bearer ${token()}`);

    expect(res.statusCode).toBe(404);
  });
});
