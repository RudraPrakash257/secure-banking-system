/**
 * utils/logger.js
 * Minimal structured logger.
 * Replace console calls with winston/pino later without changing call sites.
 */

'use strict';

const isDev  = process.env.NODE_ENV !== 'production';
const isTest = process.env.NODE_ENV === 'test';

function formatMessage(level, msg, ...args) {
  const ts = new Date().toISOString();
  return [`[${ts}] [${level.toUpperCase()}] ${msg}`, ...args].join(' ');
}

const logger = {
  info(...args) {
    if (!isTest) console.info(formatMessage('info', ...args));
  },
  warn(...args) {
    if (!isTest) console.warn(formatMessage('warn', ...args));
  },
  error(...args) {
    if (!isTest) console.error(formatMessage('error', ...args));
  },
  /** Only emitted in development */
  debug(...args) {
    if (isDev && !isTest) {
      console.debug(formatMessage('debug', ...args));
    }
  },
};

module.exports = logger;
