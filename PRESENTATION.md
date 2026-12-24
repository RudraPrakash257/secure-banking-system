# 🎤 Banking System — Presentation Guide

Use this guide to confidently present and explain your project in interviews or demos.

---

## 📝 **30-Second Elevator Pitch**

"I built a full-stack banking application with atomic money transfers, JWT authentication, and role-based access control. The backend uses Node.js with PostgreSQL database transactions to prevent double-spending, while the React frontend provides a modern, secure user experience. The entire stack is containerized with Docker and includes 73 passing integration tests."

---

## 🎯 **What Problem Does It Solve?**

**The Core Challenge:** Preventing double-spending and race conditions in concurrent money transfers.

**Example Scenario:**
```
Account A has $1000
Transfer 1: A → B ($600) ┐
Transfer 2: A → C ($600) ┘  Both happen at the same time
```

**Without proper locking:** Both transfers read balance = $1000 and succeed → A spent $1200 with only $1000!

**My Solution:** Database transactions with `SELECT ... FOR UPDATE` row locking ensure atomic operations.

---

## 💻 **Live Demo Flow**

### 1. **Registration** (30 seconds)
- Show registration form with validation
- Point out: "Password must have uppercase + number (security requirement)"
- Mention: "bcrypt hashes with 12 rounds — computationally expensive to prevent brute-force"
- After registration: "User gets a starter checking account automatically"

### 2. **Dashboard** (45 seconds)
- Show account cards with balances
- "Each account has a unique account number, type, and real-time balance"
- Click deposit: "Simulates adding money from outside the system"
- Show updated balance: "Transaction is atomic — fully succeeds or fully reverts"

### 3. **Transfer Money** (60 seconds)
- "This is the core feature — atomic transfer between accounts"
- Fill form: from account, to account, amount
- **Before submitting, explain:**
  - "Database locks both account rows with FOR UPDATE"
  - "Checks sufficient funds"
  - "Debits sender, credits receiver, logs transaction"
  - "All in one transaction — if any step fails, everything rolls back"
- Submit and show success
- Navigate to transaction history: "Immutable audit trail"

### 4. **Admin Features** (30 seconds)
- Login as admin: `admin@bankapp.com` / `Password123!`
- Show admin dashboard: "System statistics aggregated from database"
- User management: "Can enable/disable accounts"
- Transaction overview: "Admin sees all transactions across all users"

### 5. **Tests** (20 seconds)
- Open terminal: `npm test`
- "73 API tests with a mocked database: auth, transfers, admin, edge cases"
- "7 more tests on real PostgreSQL send up to 1,000 operations at once (`npm run test:db`)"

---

## 🛠️ **Technical Deep Dive Questions**

### **Q: Walk me through how atomic transfers work.**

**Answer:**
```javascript
// 1. Get a dedicated database connection
const client = await pool.connect();

try {
  // 2. Start transaction
  await client.query('BEGIN');
  
  // 3. Lock rows to prevent concurrent modifications
  const fromAccount = await client.query(
    'SELECT * FROM accounts WHERE id = $1 FOR UPDATE',
    [fromAccountId]
  );
  const toAccount = await client.query(
    'SELECT * FROM accounts WHERE id = $1 FOR UPDATE',
    [toAccountId]
  );
  
  // 4. Validate (ownership, funds, active status)
  if (fromAccount.balance < amount) throw new Error('Insufficient funds');
  
  // 5. Debit sender
  await client.query(
    'UPDATE accounts SET balance = balance - $1 WHERE id = $2',
    [amount, fromAccountId]
  );
  
  // 6. Credit receiver
  await client.query(
    'UPDATE accounts SET balance = balance + $1 WHERE id = $2',
    [amount, toAccountId]
  );
  
  // 7. Insert transaction record for audit trail
  await client.query(
    'INSERT INTO transactions (...) VALUES (...)'
  );
  
  // 8. Commit — make all changes permanent
  await client.query('COMMIT');
  
} catch (err) {
  // Any error → undo everything
  await client.query('ROLLBACK');
  throw err;
} finally {
  // Always release connection back to pool
  client.release();
}
```

**Key Points:**
- `FOR UPDATE` locks rows — other transfers block until this one finishes
- All steps succeed or all revert (atomicity)
- Lock ordering (always lock lower ID first) prevents deadlocks

---

### **Q: How do you prevent SQL injection?**

**Answer:**
"Every query uses parameterized placeholders (`$1, $2, ...`) instead of string concatenation."

**Bad (Vulnerable):**
```javascript
db.query(`SELECT * FROM users WHERE email = '${email}'`);
// If email = "' OR '1'='1", returns all users!
```

**Good (Safe):**
```javascript
db.query('SELECT * FROM users WHERE email = $1', [email]);
// PostgreSQL treats $1 as data, not SQL code
```

**All 150+ queries in this project use parameterized queries.**

---

### **Q: Why use NUMERIC instead of FLOAT for money?**

**Answer:**
"Floating-point has rounding errors:"
```javascript
0.1 + 0.2 === 0.30000000000000004  // ❌
```

"NUMERIC stores exact decimal values:"
```sql
CREATE TABLE accounts (
  balance NUMERIC(15,2) CHECK (balance >= 0)
);
-- 15 digits total, 2 after decimal → max $999,999,999,999.99
-- CHECK constraint prevents negative balances at DB level
```

---

### **Q: Explain your authentication flow.**

**Answer:**

**Registration:**
1. User submits password
2. Backend hashes with bcrypt (12 rounds ≈ 250ms)
3. Store hash in database, never plain text
4. Generate JWT token, send to client

**Login:**
1. User submits email + password
2. Fetch stored hash from database
3. `bcrypt.compare(plainPassword, hash)` — constant-time comparison
4. If match, generate JWT and send to client
5. Client stores JWT in localStorage

**Protected Routes:**
1. Client sends JWT in `Authorization: Bearer <token>` header
2. Backend middleware verifies signature with secret key
3. If valid, decode payload → `{ sub: userId, role: 'user' }`
4. Fetch user from DB (catches deactivated accounts)
5. Attach `req.user` for controllers to use

**Why 15-minute expiry?**
- JWTs can't be invalidated (stateless)
- Shorter TTL limits damage if stolen
- Production uses refresh tokens for longer sessions

---

### **Q: How did you structure the backend?**

**Answer:**
"Layered architecture inspired by MVC:"

```
routes/         → HTTP endpoint definitions
    ↓
controllers/    → Parse request, call services, format response
    ↓
services/       → Business logic (atomic transfers, validation)
    ↓
models/         → SQL queries (data access layer)
    ↓
database        → PostgreSQL
```

**Benefits:**
- **Separation of concerns**: Each layer has one job
- **Testability**: Mock the data layer to test business logic
- **Reusability**: Services can be called from multiple controllers

---

### **Q: How does the frontend manage state?**

**Answer:**
"React Context API for global auth state:"

```javascript
// 1. AuthContext wraps the entire app
<AuthProvider>
  <App />
</AuthProvider>

// 2. Login updates context + localStorage
const login = (user, token) => {
  setUser(user);
  setToken(token);
  localStorage.setItem('token', token);
};

// 3. Any component can access auth
function Dashboard() {
  const { user } = useAuth();
  return <h1>Welcome, {user.first_name}!</h1>;
}

// 4. Axios interceptor attaches JWT to every request
api.interceptors.request.use(config => {
  const token = localStorage.getItem('token');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});
```

**Why Context over Redux?**
- Simpler for auth-only state
- No boilerplate (actions, reducers, middleware)
- Built into React

---

### **Q: How do you handle errors?**

**Answer:**
"Centralized error handler middleware catches all errors:"

```javascript
// Custom error class
class AppError extends Error {
  constructor(message, statusCode, code) {
    super(message);
    this.statusCode = statusCode;  // HTTP status
    this.code = code;              // Machine-readable code
  }
}

// Throw in services/controllers
if (balance < amount) {
  throw new AppError('Insufficient funds', 400, 'INSUFFICIENT_FUNDS');
}

// Centralized handler (registered last in Express)
function errorHandler(err, req, res, next) {
  // Map PostgreSQL errors
  if (err.code === '23505') {
    return res.status(409).json({ error: 'Duplicate entry' });
  }
  
  // Map JWT errors
  if (err.name === 'TokenExpiredError') {
    return res.status(401).json({ error: 'Token expired' });
  }
  
  // AppError
  if (err.statusCode) {
    return res.status(err.statusCode).json({
      error: err.message,
      code: err.code
    });
  }
  
  // Unknown error
  return res.status(500).json({ error: 'Internal server error' });
}
```

**Benefits:**
- Single place for error handling
- Consistent error format for frontend
- Never leak stack traces in production

---

## 🚀 **Why This Project Stands Out**

1. ✅ **Real-world problem**: Atomic transactions prevent actual bugs in financial systems
2. ✅ **Production patterns**: Layered architecture, Docker, health checks, tests
3. ✅ **Security-first**: bcrypt, JWT, parameterized queries, rate limiting
4. ✅ **Demonstrable**: Can run locally or in Docker, has working demo accounts
5. ✅ **Well-documented**: Inline comments, README, CONCEPTS.md, tests

---

## 🎤 **Closing Statement**

"This project demonstrates my ability to build full-stack applications with a focus on security, data integrity, and clean architecture. I'm comfortable working across the stack — from database design and backend API development to frontend UI and Docker orchestration. The atomic transaction logic shows I understand concurrency challenges, while the comprehensive tests prove I write maintainable, reliable code."

---

## 📌 **Quick Reference**

**Demo Credentials:**
- User: `john.doe@example.com` / `Password123!`
- Admin: `admin@bankapp.com` / `Password123!`

**Key Files to Show:**
- `backend/services/transactionService.js` — Atomic transfer logic
- `backend/controllers/authController.js` — JWT + bcrypt auth
- `backend/__tests__/transactions.test.js` — Rollback test
- `frontend/src/context/AuthContext.jsx` — Global state management
- `docker-compose.yml` — Multi-container orchestration

**One-Liners:**
- "73 API tests with a mocked database, plus 7 on real PostgreSQL"
- "PostgreSQL transactions with row-level locking"
- "bcrypt hashing with 12 rounds"
- "JWT authentication with 15-minute expiry"
- "Fully Dockerized with health checks"

---

**You're now ready to present this project with confidence!** 🎯
