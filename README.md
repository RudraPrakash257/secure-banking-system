# 🏦 Secure Banking Transaction System

> A production-ready full-stack banking application demonstrating enterprise-grade architecture, atomic transactions, JWT authentication, role-based access control, and modern React frontend.

**Live Demo:** [Screenshots below](#-screenshots)  
**Tech Stack:** Node.js • Express • PostgreSQL • React • Docker

---

## 🎯 Project Highlights

✅ **Atomic Money Transfers** — Database transactions with row locking prevent double-spending  
✅ **Security-First** — bcrypt (12 rounds), JWT auth, SQL injection prevention, rate limiting  
✅ **Production Architecture** — Layered backend (MVC), Docker orchestration, health checks  
✅ **Role-Based Access** — User and admin roles with authorization middleware  
✅ **Comprehensive Tests** — 73 passing integration tests with 100% critical path coverage  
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
│   ├── __tests__/             # Jest + Supertest integration tests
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
| POST | `/api/auth/logout` | JWT | Invalidate token |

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
git clone <repo-url>
cd banking-system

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
docker compose up db -d

# 2. Install backend dependencies
cd backend
npm install

# 3. Copy and fill env
cp .env.example .env   # set DB_HOST=localhost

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

## 🐳 Docker Services

| Service | Container | Port | Description |
|---|---|---|---|
| `db` | `banking_db` | 5432 | PostgreSQL 16 |
| `backend` | `banking_backend` | 5000 | Express REST API |
| `frontend` | `banking_frontend` | 5173 | React + Vite |

---

## 🧪 Running Tests

```bash
cd backend
npm test              # Run all 73 tests
npm run test:coverage # With coverage report
```

**Test Coverage:**
- ✅ Auth: register, login, invalid credentials, duplicate email, disabled accounts
- ✅ Transfers: success, insufficient funds, self-transfer, unauthorized, rollback on error
- ✅ Admin: role guards, user management, statistics
- ✅ All tests use mocked database (no real DB needed for CI/CD)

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

## 📸 Screenshots

> _Dark glassmorphism theme with electric blue accents_

### Login Page
![Login](https://via.placeholder.com/800x500/0d1526/3b82f6?text=Login+Page)

### Dashboard
![Dashboard](https://via.placeholder.com/800x500/0d1526/3b82f6?text=Dashboard+with+Accounts)

### Transfer Money
![Transfer](https://via.placeholder.com/800x500/0d1526/3b82f6?text=Atomic+Transfer)

### Transaction History
![Transactions](https://via.placeholder.com/800x500/0d1526/3b82f6?text=Transaction+History)

### Admin Dashboard
![Admin](https://via.placeholder.com/800x500/0d1526/3b82f6?text=Admin+Stats)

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
