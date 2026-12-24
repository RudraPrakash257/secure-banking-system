-- ============================================================
-- Migration 004: indexes for query performance
-- ============================================================

-- Users
CREATE INDEX IF NOT EXISTS idx_users_email      ON users(email);
CREATE INDEX IF NOT EXISTS idx_users_role        ON users(role);
CREATE INDEX IF NOT EXISTS idx_users_is_active   ON users(is_active);

-- Accounts
CREATE INDEX IF NOT EXISTS idx_accounts_user_id      ON accounts(user_id);
CREATE INDEX IF NOT EXISTS idx_accounts_account_number ON accounts(account_number);
CREATE INDEX IF NOT EXISTS idx_accounts_is_active    ON accounts(is_active);

-- Transactions — most queries filter by account + time range
CREATE INDEX IF NOT EXISTS idx_transactions_from_account ON transactions(from_account_id);
CREATE INDEX IF NOT EXISTS idx_transactions_to_account   ON transactions(to_account_id);
CREATE INDEX IF NOT EXISTS idx_transactions_created_at   ON transactions(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_transactions_type         ON transactions(type);
CREATE INDEX IF NOT EXISTS idx_transactions_status       ON transactions(status);

-- Composite: fetch all transactions for a given account efficiently
CREATE INDEX IF NOT EXISTS idx_transactions_account_time
    ON transactions(from_account_id, created_at DESC);
