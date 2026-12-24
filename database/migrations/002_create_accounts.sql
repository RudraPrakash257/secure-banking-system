-- ============================================================
-- Migration 002: accounts table
-- ============================================================

CREATE TABLE IF NOT EXISTS accounts (
    id             SERIAL PRIMARY KEY,
    user_id        INTEGER      NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    account_number VARCHAR(20)  NOT NULL UNIQUE,
    account_type   VARCHAR(10)  NOT NULL DEFAULT 'checking'
                     CHECK (account_type IN ('checking', 'savings')),
    -- NUMERIC(15,2) prevents floating-point rounding on money
    balance        NUMERIC(15,2) NOT NULL DEFAULT 0.00
                     CHECK (balance >= 0),
    is_active      BOOLEAN      NOT NULL DEFAULT TRUE,
    created_at     TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    updated_at     TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

CREATE TRIGGER accounts_updated_at
    BEFORE UPDATE ON accounts
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();
