const Redis = require('ioredis');
const { REDIS_URL, REDIS_PORT, REDIS_PASSWORD, NODE_ENV } = require('../config/');

// Redis is a cache, not a source of truth. A missing or unreachable Redis must
// never crash the API: the client reconnects in the background, logs a warning
// (throttled), fails commands fast, and the helpers below degrade to `null`
// / `false` so callers fall back to MongoDB.
const CLIENT_OPTIONS = {
  lazyConnect: false,
  connectTimeout: 3000,
  maxRetriesPerRequest: 1,
  enableOfflineQueue: false,
  retryStrategy(times) {
    return Math.min(times * 500, 5000);
  },
};

function createRedisClient() {
  const rawUrl = typeof REDIS_URL === 'string' ? REDIS_URL.trim() : '';

  if (/^rediss?:\/\//i.test(rawUrl)) {
    // Full connection string, e.g. redis://redis:6379 (the compose-local
    // service). Credentials, when present, come from the URL itself.
    return new Redis(rawUrl, CLIENT_OPTIONS);
  }

  // Bare host form (legacy REDIS_URL=<host> or no REDIS_URL at all).
  const host = process.env.REDIS_URL
    ? rawUrl || 'redis'
    : process.env.REDIS_HOST || (NODE_ENV === 'production' ? 'redis' : '127.0.0.1');

  return new Redis({
    host,
    port: Number(REDIS_PORT) || 6379,
    password: REDIS_PASSWORD || undefined,
    ...CLIENT_OPTIONS,
  });
}

const redisClient = createRedisClient();

let lastWarningAt = 0;
const warn = (message) => {
  const now = Date.now();
  if (now - lastWarningAt < 30000) return;
  lastWarningAt = now;
  console.warn(`[redis] ${message}`);
};

redisClient.on('error', (error) => {
  warn(`unavailable (non-fatal): ${error.message || error}`);
});
redisClient.on('ready', () => {
  lastWarningAt = 0;
  console.log('[redis] connected');
});

const setDataInRedis = async (id, data) => {
  try {
    await redisClient.set(id, JSON.stringify(data));
    return true;
  } catch (error) {
    warn(`set failed (non-fatal): ${error.message || error}`);
    return false;
  }
};

const setDataInRedisWithDuration = async (id, duration, data) => {
  try {
    await redisClient.set(id, data, 'EX', duration);
    return true;
  } catch (error) {
    warn(`set (with TTL) failed (non-fatal): ${error.message || error}`);
    return false;
  }
};

const getDataFromRedis = async (id) => {
  try {
    const data = await redisClient.get(id);
    return data;
  } catch (error) {
    warn(`get failed (non-fatal): ${error.message || error}`);
    return null;
  }
};

module.exports = {
  setDataInRedis,
  getDataFromRedis,
  setDataInRedisWithDuration,
};
