-- ============================================================
-- seed.sql  — optional demo data (run manually)
-- Passwords are bcrypt($2b$12$...) of "Password123!"
-- ============================================================

-- Admin user  (password: Password123!)
INSERT INTO users (email, password_hash, first_name, last_name, role)
VALUES (
    'admin@bankapp.com',
    '$2a$12$ZXn2HdcMsEqWhnpYODnpAu/Od1PiY9X.cspGhadWY7xaBfMR.EMjq',
    'Admin',
    'User',
    'admin'
) ON CONFLICT (email) DO NOTHING;

-- Demo user  (password: Password123!)
INSERT INTO users (email, password_hash, first_name, last_name, role)
VALUES (
    'john.doe@example.com',
    '$2a$12$ZXn2HdcMsEqWhnpYODnpAu/Od1PiY9X.cspGhadWY7xaBfMR.EMjq',
    'John',
    'Doe',
    'user'
) ON CONFLICT (email) DO NOTHING;

-- Checking account for demo user
INSERT INTO accounts (user_id, account_number, account_type, balance)
SELECT id, 'ACC-0000000001', 'checking', 5000.00
FROM users WHERE email = 'john.doe@example.com'
ON CONFLICT (account_number) DO NOTHING;

-- Savings account for demo user
INSERT INTO accounts (user_id, account_number, account_type, balance)
SELECT id, 'ACC-0000000002', 'savings', 12000.00
FROM users WHERE email = 'john.doe@example.com'
ON CONFLICT (account_number) DO NOTHING;
