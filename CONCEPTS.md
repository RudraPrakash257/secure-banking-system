# 🏦 Secure Banking System — Key Concepts Explained

This guide walks through every important concept in this banking application so you can confidently explain the code in interviews or presentations.

---

## 📐 **Architecture Overview**

### **Three-Tier Architecture**
The app follows a **presentation → application → data** pattern:

1. **Frontend (React + Vite)** — User interface that runs in the browser
2. **Backend (Node.js + Express)** — REST API that handles business logic
3. **Database (PostgreSQL)** — Persistent data storage

```
┌─────────────┐       HTTP/JSON        ┌──────────────┐      SQL Queries      ┌────────────┐
│   React     │ ←──────────────────→   │   Express    │ ←──────────────────→  │ PostgreSQL │
│  (Frontend) │    REST API calls      │   (Backend)  │   Parameterized       │ (Database) │
└─────────────┘                        └──────────────┘                        └────────────┘
```

**Why this separation?**
- **Scalability**: Each tier can be scaled independently
- **Security**: Backend validates all requests before touching the database
- **Maintainability**: Clear boundaries make debugging easier

---

## 🗄️ **Database Design**

### **Entity-Relationship Model**

```
users (1) ──────→ (N) accounts (1) ──────→ (N) transactions
   │                                              │
   │                                              │
   └──────────────────────────────────────────────┘
           (A transaction links two accounts)
```

### **Why PostgreSQL over MySQL or MongoDB?**
- **ACID Transactions**: PostgreSQL guarantees atomic money transfers (all-or-nothing)
- **NUMERIC Type**: Exact decimal arithmetic (no floating-point errors on money)
- **Row Locking**: `SELECT … FOR UPDATE` prevents race conditions during transfers

### **Key Tables**

#### `users`
Stores user authentication and profile data.

```sql
CREATE TABLE users (
    id            SERIAL PRIMARY KEY,
    email         VARCHAR(255) UNIQUE NOT NULL,
    password_hash VARCHAR(255) NOT NULL,  -- bcrypt hash, never plain text
    first_name    VARCHAR(100) NOT NULL,
    last_name     VARCHAR(100) NOT NULL,
    role          VARCHAR(10) CHECK (role IN ('user', 'admin')),
    is_active     BOOLEAN DEFAULT TRUE,
    created_at    TIMESTAMPTZ DEFAULT NOW()
);
```

**Key Decisions:**
- `email` is UNIQUE → one account per email
- `password_hash` stores bcrypt output (never the plain password)
- `role` enables role-based access control (RBAC)
- `is_active` allows admins to disable accounts without deletion

#### `accounts`
Bank accounts belong to users. One user can have multiple accounts.

```sql
CREATE TABLE accounts (
    id             SERIAL PRIMARY KEY,
    user_id        INTEGER REFERENCES users(id) ON DELETE CASCADE,
    account_number VARCHAR(20) UNIQUE,
    account_type   VARCHAR(10) CHECK (account_type IN ('checking', 'savings')),
    balance        NUMERIC(15,2) CHECK (balance >= 0),  -- Exact decimal, no negatives
    is_active      BOOLEAN DEFAULT TRUE
);
```

**Why `NUMERIC(15,2)` for balance?**
- FLOAT/DOUBLE have rounding errors: `0.1 + 0.2 = 0.30000000000000004`
- NUMERIC stores exact values: perfect for money
- `(15, 2)` = up to 13 digits before decimal, 2 after → max $999,999,999,999.99

**Why `CHECK (balance >= 0)`?**
- Database-level constraint prevents negative balances
- Even if app code has a bug, the DB won't allow it

#### `transactions`
Immutable audit log of every money movement.

```sql
CREATE TABLE transactions (
    id              SERIAL PRIMARY KEY,
    from_account_id INTEGER REFERENCES accounts(id),  -- NULL for deposits
    to_account_id   INTEGER REFERENCES accounts(id),  -- NULL for withdrawals
    type            VARCHAR(15) CHECK (type IN ('deposit', 'withdrawal', 'transfer')),
    amount          NUMERIC(15,2) CHECK (amount > 0),
    balance_before  NUMERIC(15,2),  -- Snapshot for auditing
    balance_after   NUMERIC(15,2),
    description     VARCHAR(500),
    status          VARCHAR(10) CHECK (status IN ('pending', 'completed', 'failed')),
    created_at      TIMESTAMPTZ DEFAULT NOW()
);
```

**Why snapshot `balance_before` and `balance_after`?**
- Audit trail: you can reconstruct what happened at any point in time
- Even if account balance changes later, the transaction record is frozen

**Constraint: Prevent self-transfers**
```sql
ALTER TABLE transactions ADD CONSTRAINT chk_no_self_transfer
  CHECK (from_account_id IS DISTINCT FROM to_account_id);
```

---

## 🔐 **Security Concepts**

### **1. Password Hashing with bcrypt**

**Problem:** Storing passwords in plain text means anyone with DB access sees them.

**Solution:** One-way hash function that's computationally expensive.

```javascript
const bcrypt = require('bcryptjs');

// Registration
const hash = await bcrypt.hash(plainPassword, 12);  // 12 rounds = slow on purpose
await db.query('INSERT INTO users (password_hash) VALUES ($1)', [hash]);

// Login
const match = await bcrypt.compare(plainPassword, storedHash);  // true/false
```

**Why 12 rounds?**
- Each round doubles computation time
- Slows down brute-force attacks (attacker must hash millions of guesses)
- 12 rounds ≈ 250ms per hash (fast enough for users, slow enough for attackers)

### **2. JWT Authentication**

**Problem:** HTTP is stateless. How do we remember logged-in users across requests?

**Solution:** JSON Web Token (JWT) — a cryptographically signed cookie.

```javascript
const jwt = require('jsonwebtoken');

// Login: issue a token
const token = jwt.sign(
  { sub: user.id, email: user.email, role: user.role },
  process.env.JWT_SECRET,
  { expiresIn: '15m' }
);
// Client stores this in localStorage or a cookie

// Protected route: verify token
const decoded = jwt.verify(token, process.env.JWT_SECRET);
const user = await db.query('SELECT * FROM users WHERE id = $1', [decoded.sub]);
```

**JWT Structure:**
```
eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOjEsImVtYWlsIjoiam9obkBleGFtcGxlLmNvbSJ9.signature
│──────── header ──────────────│─────────── payload ─────────────│─ signature ──│
```

**Why 15-minute expiry?**
- JWTs can't be invalidated (they're stateless)
- If stolen, the attacker only has 15 minutes before it expires
- Trade-off: short-lived = secure, but users must re-login often (use refresh tokens in production)

### **3. SQL Injection Prevention**

**Problem:**
```javascript
// 🚨 VULNERABLE CODE
const email = req.body.email;  // Attacker sends: ' OR '1'='1
db.query(`SELECT * FROM users WHERE email = '${email}'`);
// Becomes: SELECT * FROM users WHERE email = '' OR '1'='1'  → returns all users!
```

**Solution:** Parameterized queries
```javascript
// ✅ SAFE CODE
db.query('SELECT * FROM users WHERE email = $1', [email]);
// PostgreSQL treats $1 as data, not SQL code → injection impossible
```

**Every query in this project uses `$1, $2, …` placeholders.**

### **4. Rate Limiting**

Prevents brute-force attacks by limiting requests per IP.

```javascript
const rateLimit = require('express-rate-limit');

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,  // 15 minutes
  max: 20,                    // Max 20 login attempts per 15 minutes
  message: 'Too many attempts. Try again in 15 minutes.'
});

app.use('/api/auth', authLimiter);
```

---

## 💸 **Atomic Transactions** (The Core of the Project)

### **The Double-Spending Problem**

Imagine two transfers happening at the same time from the same account:

```
Account A has $1000

Transfer 1: A → B ($600)  ┐
Transfer 2: A → C ($600)  ┘  Both read balance = $1000 at the same instant
```

**Without locking, both succeed → A spent $1200 but only had $1000!**

### **Solution: Database Transactions with Row Locking**

```javascript
async function transfer({ fromAccountId, toAccountId, amount }) {
  const client = await pool.connect();  // Dedicated connection
  try {
    await client.query('BEGIN');  // Start transaction

    // 🔒 Lock the row — other transfers must wait
    const from = await client.query(
      'SELECT * FROM accounts WHERE id = $1 FOR UPDATE',
      [fromAccountId]
    );

    if (from.rows[0].balance < amount) {
      throw new Error('Insufficient funds');
    }

    // Debit sender
    await client.query(
      'UPDATE accounts SET balance = balance - $1 WHERE id = $2',
      [amount, fromAccountId]
    );

    // Credit receiver
    await client.query(
      'UPDATE accounts SET balance = balance + $1 WHERE id = $2',
      [amount, toAccountId]
    );

    // Insert transaction record
    await client.query(
      'INSERT INTO transactions (from_account_id, to_account_id, amount, type) VALUES ($1, $2, $3, $4)',
      [fromAccountId, toAccountId, amount, 'transfer']
    );

    await client.query('COMMIT');  // Success → make changes permanent
  } catch (err) {
    await client.query('ROLLBACK');  // Failure → undo everything
    throw err;
  } finally {
    client.release();  // Return connection to pool
  }
}
```

### **Key Concepts:**

1. **`BEGIN` / `COMMIT` / `ROLLBACK`**
   - All queries between BEGIN and COMMIT are atomic
   - If any step fails, ROLLBACK undoes all changes

2. **`FOR UPDATE`**
   - Locks the row so no other transaction can read/modify it
   - Other transfers block until this one finishes (like a mutex in threading)

3. **Deterministic Lock Ordering**
   - Always lock account with lower ID first to prevent deadlocks:
   ```javascript
   const [first, second] = fromId < toId ? [fromId, toId] : [toId, fromId];
   await lock(first);
   await lock(second);
   ```
   - Without this, two concurrent transfers could deadlock each other

---

## 🏗️ **Backend Architecture Patterns**

### **MVC-Inspired Layering**

```
routes/         → Define HTTP endpoints
    ↓
controllers/    → Parse request, call services, send response
    ↓
services/       → Business logic (atomic transfers)
    ↓
models/         → SQL queries (data access)
    ↓
database        → PostgreSQL
```

**Why layers?**
- **Separation of Concerns**: Each layer has one job
- **Testability**: Mock the DB layer to test controllers without a real database
- **Reusability**: Services can be called from multiple controllers

### **Example: Transfer Flow**

```javascript
// 1. ROUTE: routes/transactions.js
router.post('/transfer', authenticate, validate, transactionController.transfer);

// 2. CONTROLLER: controllers/transactionController.js
async function transfer(req, res, next) {
  const result = await transactionService.transfer({
    fromAccountId: req.body.fromAccountId,
    toAccountId: req.body.toAccountId,
    amount: req.body.amount,
    userId: req.user.id
  });
  return res.json({ success: true, data: result });
}

// 3. SERVICE: services/transactionService.js
async function transfer({ fromAccountId, toAccountId, amount, userId }) {
  const client = await getClient();
  try {
    await client.query('BEGIN');
    // ... atomic transfer logic ...
    await client.query('COMMIT');
    return { fromAccount, toAccount, transaction };
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  }
}

// 4. MODEL: models/accountModel.js
async function findByIdForUpdate(client, id) {
  const result = await client.query(
    'SELECT * FROM accounts WHERE id = $1 FOR UPDATE',
    [id]
  );
  return result.rows[0];
}
```

---

## 🎨 **Frontend Architecture**

### **React Component Tree**

```
App.jsx (Router + AuthProvider)
  ├── LoginPage / RegisterPage (Guest routes)
  ├── AppLayout (Sidebar + main content)
  │     ├── Sidebar (Navigation)
  │     └── DashboardPage / TransferPage / TransactionsPage / ProfilePage / AdminPage
  └── ProtectedRoute / AdminRoute (Route guards)
```

### **Context API for Global State**

```javascript
// context/AuthContext.jsx
const AuthContext = createContext();

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(localStorage.getItem('token'));

  const login = (userData, accessToken) => {
    setUser(userData);
    setToken(accessToken);
    localStorage.setItem('token', accessToken);
  };

  const logout = () => {
    setUser(null);
    setToken(null);
    localStorage.removeItem('token');
  };

  return (
    <AuthContext.Provider value={{ user, token, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

// Any component can access auth state:
function DashboardPage() {
  const { user, logout } = useAuth();
  return <h1>Welcome, {user.first_name}!</h1>;
}
```

**Why Context over Redux?**
- Simpler for small apps
- No boilerplate (actions, reducers, middleware)
- Built into React

### **API Client with Axios**

```javascript
// api/client.js
import axios from 'axios';

const api = axios.create({
  baseURL: '/api',
  timeout: 10000
});

// Interceptor: attach JWT to every request
api.interceptors.request.use(config => {
  const token = localStorage.getItem('token');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

// Interceptor: auto-logout on 401
api.interceptors.response.use(
  res => res,
  err => {
    if (err.response?.status === 401) {
      localStorage.removeItem('token');
      window.location.href = '/login';
    }
    return Promise.reject(err);
  }
);

export const accountsAPI = {
  list: () => api.get('/accounts'),
  deposit: (id, data) => api.post(`/accounts/${id}/deposit`, data)
};
```

---

## 🐳 **Docker & Deployment**

### **Multi-Container Setup**

```yaml
# docker-compose.yml
services:
  db:           # PostgreSQL database
  backend:      # Node.js API
  frontend:     # React app (production build served by nginx)
```

**Why Docker?**
- **Reproducible Environment**: Same setup on every machine
- **Isolation**: Each service runs in its own container
- **Easy Deployment**: `docker compose up` starts everything

### **Health Checks**

```yaml
db:
  healthcheck:
    test: ["CMD-SHELL", "pg_isready -U bankuser"]
    interval: 10s

backend:
  depends_on:
    db:
      condition: service_healthy  # Wait for DB before starting
  healthcheck:
    test: ["CMD", "wget", "-qO-", "http://localhost:5000/api/health"]
```

**Why health checks?**
- Backend shouldn't start until DB is ready
- Frontend shouldn't start until backend is ready
- Prevents "connection refused" errors during startup

---

## 🧪 **Testing Strategy**

### **Unit Tests with Jest + Supertest**

```javascript
// __tests__/auth.test.js
describe('POST /api/auth/login', () => {
  it('returns 200 and a token on valid credentials', async () => {
    // Mock DB response
    db.query.mockResolvedValueOnce({ rows: [mockUser] });
    bcrypt.compare.mockResolvedValueOnce(true);

    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: 'john@example.com', password: 'Password1' });

    expect(res.statusCode).toBe(200);
    expect(res.body.data.token).toBeDefined();
  });
});
```

**Mocking the Database:**
```javascript
jest.mock('../config/db', () => ({
  query: jest.fn(),
  getClient: jest.fn()
}));
```

**Why mock?**
- Tests run fast (no real DB needed)
- Tests are isolated (don't affect each other)
- Can simulate error conditions (DB down, network failure)

---

## 🔑 **Key Takeaways for Explaining**

1. **Atomic Transfers:** Use database transactions + row locking to prevent double-spending
2. **Security:** bcrypt for passwords, JWT for auth, parameterized queries for SQL injection
3. **Architecture:** Three-tier (frontend/backend/database), MVC-inspired layers
4. **Money Handling:** `NUMERIC` type, CHECK constraints, never use floats
5. **Testing:** Mock dependencies, test edge cases (insufficient funds, disabled accounts)
6. **Docker:** Reproducible environment, health checks for startup ordering

---

## 📚 **Further Reading**

- **ACID Transactions:** https://en.wikipedia.org/wiki/ACID
- **JWT Best Practices:** https://tools.ietf.org/html/rfc8725
- **bcrypt Algorithm:** https://en.wikipedia.org/wiki/Bcrypt
- **SQL Injection OWASP:** https://owasp.org/www-community/attacks/SQL_Injection
- **React Context API:** https://react.dev/reference/react/useContext

---

**You now have every concept needed to walk through this codebase with confidence!** 🚀
