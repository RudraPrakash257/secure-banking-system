-- ============================================================
-- init.sql  — executed once by postgres Docker entrypoint
-- Sources all migrations in order
-- ============================================================

\i /docker-entrypoint-initdb.d/migrations/001_create_users.sql
\i /docker-entrypoint-initdb.d/migrations/002_create_accounts.sql
\i /docker-entrypoint-initdb.d/migrations/003_create_transactions.sql
\i /docker-entrypoint-initdb.d/migrations/004_create_indexes.sql
