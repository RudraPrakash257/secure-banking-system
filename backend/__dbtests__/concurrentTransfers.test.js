/**
 * Many transfers at the same time, against a real PostgreSQL server.
 * The mocked tests in __tests__ cannot check locks, rollbacks or constraints.
 */

'use strict';

const request = require('supertest');
const app     = require('../app');
const { pool, query } = require('../config/db');
const { deposit, transfer, withdraw } = require('../services/transactionService');
const { generateAccessToken } = require('../services/authService');

let user;

async function createAccounts(...balances) {
  const ids = [];
  for (const balance of balances) {
    const { rows } = await query(
      `INSERT INTO accounts (user_id, account_number, balance)
       VALUES ($1, 'ACC-' || lpad(nextval('accounts_id_seq')::text, 10, '0'), $2) RETURNING id`,
      [user.id, balance]
    );
    ids.push(rows[0].id);
  }
  return ids;
}

/** Balances as text, exactly as PostgreSQL stores them. */
async function balances(ids) {
  const { rows } = await query('SELECT id, balance FROM accounts WHERE id = ANY($1)', [ids]);
  return ids.map((id) => rows.find((row) => row.id === id).balance);
}

async function countTransactions(ids) {
  const { rows } = await query(
    'SELECT count(*)::int AS n FROM transactions WHERE from_account_id = ANY($1) OR to_account_id = ANY($1)',
    [ids]
  );
  return rows[0].n;
}

/** Start everything together and count the outcomes. */
async function runTogether(jobs) {
  const outcomes = {};
  for (const result of await Promise.allSettled(jobs.map((job) => job()))) {
    const name = result.status === 'fulfilled' ? 'ok' : result.reason.code || result.reason.message;
    outcomes[name] = (outcomes[name] || 0) + 1;
  }
  return outcomes;
}

beforeAll(async () => {
  const { rows } = await query(
    `INSERT INTO users (email, password_hash, first_name, last_name)
     VALUES ('race@test.com', 'x', 'Race', 'Tester') RETURNING *`
  );
  user = rows[0];
});

afterAll(() => pool.end());

test('100 transfers cannot spend the same money twice', async () => {
  const [from, to] = await createAccounts(500, 0);

  const outcomes = await runTogether(Array.from({ length: 100 }, () => () =>
    transfer({ fromAccountId: from, toAccountId: to, userId: user.id, amount: 10 })));

  expect(outcomes).toEqual({ ok: 50, INSUFFICIENT_FUNDS: 50 });
  expect(await balances([from, to])).toEqual(['0.00', '500.00']);
  expect(await countTransactions([from, to])).toBe(50);
});

test('200 transfers in opposite directions do not deadlock', async () => {
  const [a, b] = await createAccounts(10_000, 10_000);

  const outcomes = await runTogether(Array.from({ length: 200 }, (_, i) => () => transfer({
    fromAccountId: i % 2 ? a : b,
    toAccountId:   i % 2 ? b : a,
    userId:        user.id,
    amount:        i % 2 ? 0.1 : 0.2,
  })));

  expect(outcomes).toEqual({ ok: 200 });
  expect(await balances([a, b])).toEqual(['10010.00', '9990.00']);
});

test('1000 mixed operations on 10 accounts keep every cent accounted for', async () => {
  const start = 100;
  const ids   = await createAccounts(...Array(10).fill(start));

  const outcomes = await runTogether(Array.from({ length: 1000 }, (_, i) => () => {
    const from   = ids[i % 10];
    const to     = ids[(i * 7 + 3) % 10 === i % 10 ? (i + 1) % 10 : (i * 7 + 3) % 10];
    const amount = ((i * 37) % 4999 + 1) / 100;
    if (i % 20 === 0) return deposit({ accountId: from, userId: user.id, amount });
    if (i % 10 === 5) return withdraw({ accountId: from, userId: user.id, amount });
    return transfer({ fromAccountId: from, toAccountId: to, userId: user.id, amount });
  }));

  // Anything other than a refused payment would be a real failure.
  expect(Object.keys(outcomes).filter((name) => !['ok', 'INSUFFICIENT_FUNDS'].includes(name))).toEqual([]);
  expect(await countTransactions(ids)).toBe(outcomes.ok);

  // Rebuild each balance from the transaction history. PostgreSQL does the sums, so they are exact.
  const { rows } = await query(
    `SELECT a.id FROM accounts a
     WHERE a.id = ANY($1) AND a.balance <> $2
       + COALESCE((SELECT sum(amount) FROM transactions WHERE to_account_id   = a.id), 0)
       - COALESCE((SELECT sum(amount) FROM transactions WHERE from_account_id = a.id), 0)`,
    [ids, start]
  );
  expect(rows).toEqual([]);
});

test('a failure after both balances changed undoes everything', async () => {
  const [from, to] = await createAccounts(100, 100);

  // The description is too long for its column, so the last INSERT fails.
  await expect(
    transfer({ fromAccountId: from, toAccountId: to, userId: user.id, amount: 25, description: 'x'.repeat(501) })
  ).rejects.toThrow('too long');

  expect(await balances([from, to])).toEqual(['100.00', '100.00']);
  expect(await countTransactions([from, to])).toBe(0);
});

test('large balances stay exact to the cent', async () => {
  const [from, to] = await createAccounts('9999999999999.99', '0.01');
  await transfer({ fromAccountId: from, toAccountId: to, userId: user.id, amount: 9_999_999_999_999.98 });
  expect(await balances([from, to])).toEqual(['0.01', '9999999999999.99']);
});

test('an amount that would overflow the balance is refused, not a server error', async () => {
  const [from, to] = await createAccounts(100, '9999999999999.99');
  const response = await request(app)
    .post('/api/transactions/transfer')
    .set('Authorization', `Bearer ${generateAccessToken(user)}`)
    .send({ fromAccountId: from, toAccountId: to, amount: 1 });

  expect(response.status).toBe(400);
  expect(await balances([from, to])).toEqual(['100.00', '9999999999999.99']);
});

test('neither side of a transfer sees the other customer\'s balance', async () => {
  const { rows: [other] } = await query(
    `INSERT INTO users (email, password_hash, first_name, last_name)
     VALUES ('other@test.com', 'x', 'Other', 'Person') RETURNING *`
  );
  const [from, own, to] = await createAccounts(100, 0, 700);
  await query('UPDATE accounts SET user_id = $1 WHERE id = $2', [other.id, to]);
  const { rows: [{ account_number: toAccountNumber }] } =
    await query('SELECT account_number FROM accounts WHERE id = $1', [to]);
  const as = (u, call) => call.set('Authorization', `Bearer ${generateAccessToken(u)}`);

  const sent = await as(user, request(app).post('/api/transactions/transfer'))
    .send({ fromAccountId: from, toAccountNumber, amount: 10 });
  expect(sent.status).toBe(200);
  expect(sent.body.data.fromAccount.balance).toBe('90.00');
  expect(sent.body.data.toAccount).toBeUndefined();

  const { id } = sent.body.data.transaction;
  const seen = [
    (await as(other, request(app).get('/api/transactions'))).body.data.transactions[0],
    (await as(other, request(app).get(`/api/transactions?accountId=${to}`))).body.data.transactions[0],
    (await as(other, request(app).get(`/api/transactions/${id}`))).body.data.transaction,
  ];
  for (const txn of seen) expect(txn).toMatchObject({ id, balance_before: null, balance_after: null });

  // Between your own accounts, both balances are yours to see
  const mine = await as(user, request(app).post('/api/transactions/transfer'))
    .send({ fromAccountId: from, toAccountId: own, amount: 10 });
  expect(mine.body.data.toAccount.balance).toBe('10.00');
});

test('the full API refuses to overspend when 60 requests arrive together', async () => {
  const [from, to] = await createAccounts(200, 0);
  const token = generateAccessToken(user);

  const responses = await Promise.all(Array.from({ length: 60 }, () => request(app)
    .post('/api/transactions/transfer')
    .set('Authorization', `Bearer ${token}`)
    .send({ fromAccountId: from, toAccountId: to, amount: 10 })));

  const statuses = responses.map((response) => response.status);
  expect(statuses.filter((status) => status === 200)).toHaveLength(20);
  expect(statuses.filter((status) => status === 400)).toHaveLength(40);
  expect(await balances([from, to])).toEqual(['0.00', '200.00']);
});
