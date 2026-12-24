-- ============================================================
-- Migration 003: transactions table
-- ============================================================

CREATE TABLE IF NOT EXISTS transactions (
    id              SERIAL PRIMARY KEY,
    -- NULL for deposits (no source account outside system)
    from_account_id INTEGER      REFERENCES accounts(id) ON DELETE SET NULL,
    -- NULL for withdrawals (no destination outside system)
    to_account_id   INTEGER      REFERENCES accounts(id) ON DELETE SET NULL,
    type            VARCHAR(15)  NOT NULL
                      CHECK (type IN ('deposit', 'withdrawal', 'transfer')),
    amount          NUMERIC(15,2) NOT NULL CHECK (amount > 0),
    -- Snapshot balances for auditing; stored at transaction time
    balance_before  NUMERIC(15,2) NOT NULL,
    balance_after   NUMERIC(15,2) NOT NULL,
    description     VARCHAR(500),
    status          VARCHAR(10)  NOT NULL DEFAULT 'completed'
                      CHECK (status IN ('pending', 'completed', 'failed')),
    created_at      TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

-- Enforce: a transfer must have both from and to;
--          a deposit must have only to_account_id;
--          a withdrawal must have only from_account_id.
ALTER TABLE transactions ADD CONSTRAINT chk_transaction_accounts CHECK (
    (type = 'transfer'    AND from_account_id IS NOT NULL AND to_account_id IS NOT NULL) OR
    (type = 'deposit'     AND from_account_id IS NULL     AND to_account_id IS NOT NULL) OR
    (type = 'withdrawal'  AND from_account_id IS NOT NULL AND to_account_id IS NULL)
);

-- Prevent self-transfer at the DB level
ALTER TABLE transactions ADD CONSTRAINT chk_no_self_transfer CHECK (
    from_account_id IS DISTINCT FROM to_account_id
);
