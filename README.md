# 🏦 Secure Banking Transaction System

> A full-stack banking demo focused on moving money safely: atomic transfers that stay correct when many arrive at once, tested against a real PostgreSQL server.

[![Tests](https://github.com/RudraPrakash257/secure-banking-system/actions/workflows/tests.yml/badge.svg)](https://github.com/RudraPrakash257/secure-banking-system/actions/workflows/tests.yml)

**[Live demo](https://secure-banking-system-qus7.onrender.com)** (pretend money; the first visit can be slow while the free server wakes up)

**Tech Stack:** Node.js • Express • PostgreSQL • React • Docker

---

## 🎯 Project Highlights

✅ **Atomic Money Transfers** — Database transactions with row locking prevent double-spending, [tested with many transfers at once](#many-transfers-at-once)  
✅ **Security-First** — bcrypt (12 rounds), JWT auth, SQL injection prevention, rate limiting  
✅ **Layered Architecture** — Routes, controllers, services and models, Docker orchestration, health checks  
✅ **Role-Based Access** — User and admin roles with authorization middleware  
✅ **Tests** — 74 tests with a mocked database, and 9 against real PostgreSQL, run on every push  
✅ **Modern Frontend** — React with Context API, Axios interceptors, responsive design

---

## 📐 Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                      FRONTEND (React + Vite)                │
│  Dashboard • Transfers • Transactions • Profile • Admin     │
└────────────────────┬────────────────────────────────────────┘
                     │ REST API (JSON)
┌────────────────────▼────────────────────────────────────────┐
│                   BACKEND (Node.js + Express)               │
│  Routes → Controllers → Services → Models                   │
│  • JWT Auth Middleware  • Input Validation                  │
│  • Error Handler        • Rate Limiting                     │
└────────────────────┬────────────────────────────────────────┘
                     │ SQL Queries
┌────────────────────▼────────────────────────────────────────┐
│                  DATABASE (PostgreSQL 16)                   │
│  users • accounts • transactions                            │
│  • NUMERIC(15,2) for money  • Row-level locking            │
│  • CHECK constraints        • Audit trail                   │
└─────────────────────────────────────────────────────────────┘
```

### Project Structure

```
banking-system/
├── backend/                   # Node.js + Express REST API
│   ├── config/                # DB pool, env validation
│   ├── controllers/           # Request handlers (thin layer)
│   ├── middleware/            # Auth, validation, error handler
│   ├── models/                # SQL query functions (no ORM)
│   ├── routes/                # Express routers
│   ├── services/              # Business logic (atomic transfers)
│   ├── utils/                 # Logger, response helpers, AppError
│   ├── __tests__/             # API tests with a mocked database
│   ├── __dbtests__/           # Concurrency tests on real PostgreSQL
│   ├── app.js                 # Express app factory
│   ├── server.js              # HTTP entrypoint + graceful shutdown
│   └── Dockerfile
├── frontend/                  # React + Vite (Milestone 5)
│   └── Dockerfile
├── database/
│   ├── migrations/            # Ordered SQL migration files
│   ├── init.sql               # Docker postgres init entrypoint
│   └── seed.sql               # Demo data
├── docker-compose.yml
├── .env.example
└── README.md
```

---

## ✨ Features

| Feature | Status |
|---|---|
| User registration & login | ✅ Milestone 2 |
| JWT access tokens (15 min) | ✅ Milestone 2 |
| USER / ADMIN roles | ✅ Milestone 2 |
| User profile management | ✅ Milestone 2 |
| Account balance & details | ✅ Milestone 3 |
| Deposit / Withdraw simulation | ✅ Milestone 3 |
| Atomic money transfers | ✅ Milestone 3 |
| Transaction history + filters | ✅ Milestone 3 |
| Admin user/account dashboard | ✅ Milestone 4 |
| Enable / disable users | ✅ Milestone 4 |
| Transaction statistics | ✅ Milestone 4 |
| React frontend | ✅ Milestone 5 |

---

## 🗄️ Database Schema (ER Diagram)

```
users
  id PK
  email UNIQUE
  password_hash
  first_name, last_name
  role [user|admin]
  is_active BOOL
  created_at, updated_at
      │
      │ 1:N
      ▼
accounts
  id PK
  user_id FK→users
  account_number UNIQUE
  account_type [checking|savings]
  balance NUMERIC(15,2) ≥ 0
  is_active BOOL
  created_at, updated_at
      │              │
      │ 1:N          │ 1:N
      ▼              ▼
transactions
  id PK
  from_account_id FK→accounts (NULL for deposits)
  to_account_id   FK→accounts (NULL for withdrawals)
  type [deposit|withdrawal|transfer]
  amount NUMERIC(15,2) > 0
  balance_before, balance_after
  description
  status [pending|completed|failed]
  created_at
```

---

## 🔌 API Endpoints

### Auth
| Method | Endpoint | Auth | Description |
|---|---|---|---|
| POST | `/api/auth/register` | — | Create new user |
| POST | `/api/auth/login` | — | Login, receive JWT |
| POST | `/api/auth/logout` | JWT | Log out (the browser discards the token) |

### Users
| Method | Endpoint | Auth | Description |
|---|---|---|---|
| GET | `/api/users/me` | JWT | Get own profile |
| PATCH | `/api/users/me` | JWT | Update own profile |

### Accounts
| Method | Endpoint | Auth | Description |
|---|---|---|---|
| GET | `/api/accounts` | JWT | List my accounts |
| GET | `/api/accounts/:id` | JWT | Account details |
| POST | `/api/accounts/:id/deposit` | JWT | Simulate deposit |
| POST | `/api/accounts/:id/withdraw` | JWT | Simulate withdrawal |

### Transactions
| Method | Endpoint | Auth | Description |
|---|---|---|---|
| POST | `/api/transactions/transfer` | JWT | Atomic transfer |
| GET | `/api/transactions` | JWT | Transaction history |
| GET | `/api/transactions/:id` | JWT | Single transaction |

### Admin
| Method | Endpoint | Auth | Description |
|---|---|---|---|
| GET | `/api/admin/users` | ADMIN | List all users |
| PATCH | `/api/admin/users/:id/status` | ADMIN | Enable/disable user |
| GET | `/api/admin/stats` | ADMIN | System statistics |
| GET | `/api/admin/transactions` | ADMIN | All transactions |

### System
| Method | Endpoint | Auth | Description |
|---|---|---|---|
| GET | `/api/health` | — | Liveness + DB probe |

---

## 🚀 Quick Start

### Prerequisites
- Docker Desktop ≥ 4.x
- Node.js ≥ 20 (for local development)

### With Docker (recommended)

```bash
# 1. Clone the repo
git clone https://github.com/RudraPrakash257/secure-banking-system.git
cd secure-banking-system

# 2. Set your secrets
cp .env.example .env   # set DB_PASSWORD and JWT_SECRET

# 3. Start all services
docker compose up --build -d

# 4. Verify health
curl http://localhost:5000/api/health

# 5. (Optional) Seed demo data
docker compose exec db psql -U bankuser bankdb -f /docker-entrypoint-initdb.d/seed.sql
```

### Local Development (no Docker)

```bash
# 1. Start PostgreSQL locally (or use Docker for DB only)
cp .env.example .env   # set DB_PASSWORD and JWT_SECRET
docker compose up db -d

# 2. Install backend dependencies
cd backend
npm install

# 3. Copy and fill env
cp ../.env.example .env   # use the same DB_PASSWORD as the database

# 4. Start backend
npm run dev
# → http://localhost:5000

# 5. Start frontend (Milestone 5)
cd ../frontend
npm install
npm run dev
# → http://localhost:5173
```

---

## 🌐 Put It Online (free)

One Render web service serves both the website and the API. The database is on Neon, because Render's free database expires after 30 days.

1. Create a project on [Neon](https://neon.com) and copy its connection string.
2. On [Render](https://render.com), choose **New → Blueprint** and pick this repository. It reads `render.yaml`.
3. Paste the connection string when Render asks for `DATABASE_URL`.

The tables are created on the first start. `seed.sql` is never run online, because its admin password is public.

`TRUST_PROXY` is the number of proxies in front of the app. If it is wrong, visitors share one rate limit or can avoid it, so check it after the first deploy.

A free service sleeps after 15 minutes without visitors, and the next visit takes about a minute.

---

## 🐳 Docker Services

| Service | Container | Port | Description |
|---|---|---|---|
| `db` | `banking_db` | 5432 | PostgreSQL 16 |
| `backend` | `banking_backend` | 5000 | Express REST API |
| `frontend` | `banking_frontend` | 3000 | React, served by nginx |

---

## 🧪 Running Tests

```bash
cd backend
npm test              # 74 tests, mocked database
npm run test:db       # 9 tests on a real PostgreSQL 16 (no Docker needed)
npm run test:coverage # With coverage report
```

**Test Coverage:**
- ✅ Auth: register, login, invalid credentials, duplicate email, disabled accounts
- ✅ Transfers: success, insufficient funds, self-transfer, unauthorized, rollback on error
- ✅ Admin: role guards, user management, statistics

### Many transfers at once

`npm run test:db` starts a temporary PostgreSQL 16 server, applies the migrations, runs the tests and removes it.

| Test | Result |
|---|---|
| 100 transfers of $10 at once from an account with $500 | Exactly 50 succeed and 50 are refused; the balance ends at $0 |
| 200 transfers at once in opposite directions | All succeed, no deadlock |
| 1,000 mixed deposits, withdrawals and transfers on 10 accounts | Every balance matches its transaction history to the cent |
| The last step of a transfer fails | Both balances are restored |
| 60 API requests at once from an account with $200 | Exactly 20 succeed |

To check that these tests can fail, I removed each protection in turn:

- **Without `FOR UPDATE`**, all 100 transfers were approved: $1,000 in payments from an account holding $500.
- **Without locking the lower account ID first**, PostgreSQL reported deadlocks and most transfers timed out.

### Known limits

- **Repeated requests.** If a client sends the same transfer twice, it runs twice. An idempotency key would prevent this.
- **Connection pool.** At most 10 transactions run at once. A request that waits over 5 seconds for a connection fails with a server error.
- **Tokens** stay valid until they expire (15 minutes), even after logout.

---

## 🔒 Security Decisions

| Concern | Solution |
|---|---|
| Password storage | bcrypt (12 rounds) |
| Authentication | JWT (short-lived 15 min access tokens) |
| SQL injection | Parameterized queries throughout (no string concat) |
| XSS | Helmet.js security headers |
| Brute force | express-rate-limit (200 req/15 min global) |
| Secrets | `.env` file, gitignored; `.env.example` for docs |
| Balance integrity | DB-level CHECK (balance ≥ 0), atomic transactions |
| Self-transfer | DB-level CHECK constraint |
| Balance privacy | Neither side of a transfer sees the other customer's balance |
| Unauthorized access | JWT middleware on all protected routes |

---

## 💡 Key Engineering Decisions

### Why PostgreSQL over MySQL/MongoDB?
- **ACID transactions** with explicit `BEGIN/COMMIT/ROLLBACK`
- **Row-level locking** (`SELECT ... FOR UPDATE`) prevents race conditions
- **NUMERIC type** for exact decimal arithmetic (no floating-point errors)

### Why raw `pg` instead of an ORM?
Atomic transfers require explicit transaction control and row locking. ORMs abstract this away in ways that make it easy to accidentally break atomicity. Raw SQL keeps transaction boundaries explicit and auditable.

### Why `NUMERIC(15,2)` for money?
Floating-point types (`FLOAT`, `DOUBLE`) have rounding errors unacceptable in financial systems:
```javascript
0.1 + 0.2 === 0.30000000000000004  // ❌ FLOAT
Decimal('0.1') + Decimal('0.2') === Decimal('0.3')  // ✅ NUMERIC
```

### Why short JWT expiry (15 min)?
Access tokens are stateless and can't be invalidated. A short TTL limits the damage window if a token is leaked. Production systems use refresh tokens for longer sessions.

### Why Docker healthcheck on the DB?
`depends_on: db: condition: service_healthy` ensures the backend never starts before Postgres is ready to accept connections, preventing the common "connection refused" race condition.

---

## 🎓 Learning Concepts

**Want to understand every concept in this project?** Read [CONCEPTS.md](./CONCEPTS.md) for a complete walkthrough covering:
- Database design & normalization
- Atomic transactions & row locking
- bcrypt password hashing
- JWT authentication flow
- SQL injection prevention
- Three-tier architecture
- React Context API
- Docker orchestration
- Testing strategy

---

## 🗺️ Milestones

| # | Name | Status |
|---|---|---|
| 1 | Foundation: schema, Express, Docker, health API | ✅ Complete |
| 2 | Auth: register, login, JWT, roles | ✅ Complete |
| 3 | Accounts: balance, deposit, withdraw, atomic transfer | ✅ Complete |
| 4 | Admin: user management, statistics | ✅ Complete |
| 5 | Frontend: React + Vite, all pages | ✅ Complete |
| 6 | Tests, README, polish | ✅ Complete |

---

## 📄 License

MIT
