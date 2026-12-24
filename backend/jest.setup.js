// jest.setup.js — runs before each test file
// Sets NODE_ENV=test so the logger suppresses console output during tests
process.env.NODE_ENV = 'test';
// Tests must not depend on a private .env file
process.env.JWT_SECRET = 'test-only-secret-that-is-32-characters';
process.env.JWT_EXPIRES_IN = '15m';
