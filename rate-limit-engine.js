
/* =====================================================
   AYNA BOOK — RATE LIMIT ENGINE
   Version: 1.0.0
   Purpose: Request frequency control
   Client-side protection only
===================================================== */

const DEFAULT_LIMITS = {
  post:         { max: 5,  windowMs: 60_000 },
  comment:      { max: 15, windowMs: 60_000 },
  like:         { max: 40, windowMs: 60_000 },
  share:        { max: 10, windowMs: 60_000 },
  message:      { max: 20, windowMs: 60_000 },
  login:        { max: 5,  windowMs: 300_000 },
  register:     { max: 3,  windowMs: 3_600_000 },
  upload:       { max: 5,  windowMs: 300_000 },
  search:       { max: 30, windowMs: 60_000 },
  report:       { max: 5,  windowMs: 3_600_000 }
};

export function createAynaRateLimitEngine({
  limits = {},
  onLimit = null
} = {}) {
  const rules = {
    ...DEFAULT_LIMITS,
    ...limits
  };

  const buckets = new Map();

  function validateAction(action) {
    if (
      typeof action !== "string" ||
      !/^[a-zA-Z0-9_-]{1,50}$/.test(action)
    ) {
      throw new Error("Invalid rate-limit action.");
    }
  }

  function validateUser(uid) {
    if (
      typeof uid !== "string" ||
      uid.length < 1 ||
      uid.length > 128
    ) {
      throw new Error("Valid user ID is required.");
    }
  }

  function getRule(action) {
    const rule = rules[action];

    if (!rule) {
      throw new Error(`No rate-limit rule for: ${action}`);
    }

    const max = Number(rule.max);
    const windowMs = Number(rule.windowMs);

    if (
      !Number.isInteger(max) ||
      max < 1 ||
      !Number.isFinite(windowMs) ||
      windowMs < 1
    ) {
      throw new Error("Invalid rate-limit configuration.");
    }

    return { max, windowMs };
  }

  function getBucket(uid, action) {
    const key = `${uid}:${action}`;
    const now = Date.now();
    const rule = getRule(action);

    let bucket = buckets.get(key);

    if (!bucket || now - bucket.startedAt >= rule.windowMs) {
      bucket = {
        count: 0,
        startedAt: now,
        expiresAt: now + rule.windowMs
      };

      buckets.set(key, bucket);
    }

    return { key, bucket, rule, now };
  }

  function check(uid, action) {
    validateUser(uid);
    validateAction(action);

    const { bucket, rule, now } = getBucket(uid, action);
    const allowed = bucket.count < rule.max;

    return {
      allowed,
      action,
      remaining: Math.max(0, rule.max - bucket.count),
      limit: rule.max,
      resetAt: bucket.expiresAt,
      retryAfterMs: allowed
        ? 0
        : Math.max(0, bucket.expiresAt - now)
    };
  }

  function consume(uid, action) {
    validateUser(uid);
    validateAction(action);

    const { key, bucket, rule, now } = getBucket(uid, action);

    if (bucket.count >= rule.max) {
      const result = {
        allowed: false,
        action,
        remaining: 0,
        limit: rule.max,
        resetAt: bucket.expiresAt,
        retryAfterMs: Math.max(0, bucket.expiresAt - now)
      };

      if (typeof onLimit === "function") {
        try {
          onLimit(result);
        } catch (error) {
          console.error("AYNA rate-limit callback:", error);
        }
      }

      return result;
    }

    bucket.count += 1;

    return {
      allowed: true,
      action,
      remaining: rule.max - bucket.count,
      limit: rule.max,
      resetAt: bucket.expiresAt,
      retryAfterMs: 0
    };
  }

  function reset(uid, action) {
    validateUser(uid);
    validateAction(action);

    buckets.delete(`${uid}:${action}`);
    return true;
  }

  function resetUser(uid) {
    validateUser(uid);

    for (const key of buckets.keys()) {
      if (key.startsWith(`${uid}:`)) {
        buckets.delete(key);
      }
    }

    return true;
  }

  function cleanup() {
    const now = Date.now();

    for (const [key, bucket] of buckets.entries()) {
      if (now >= bucket.expiresAt) {
        buckets.delete(key);
      }
    }
  }

  function getStatus(uid) {
    validateUser(uid);

    const result = {};

    for (const action of Object.keys(rules)) {
      result[action] = check(uid, action);
    }

    return result;
  }

  function destroy() {
    buckets.clear();
  }

  return Object.freeze({
    check,
    consume,
    reset,
    resetUser,
    cleanup,
    getStatus,
    destroy
  });
}

export const aynaRateLimit =
  createAynaRateLimitEngine();
