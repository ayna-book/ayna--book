
"use strict";

/**
 * AYNA BOOK
 * NOTIFICATION SECURITY MODULE
 *
 * File:
 * functions/notification-security.js
 *
 * Requires:
 * firebase-admin
 *
 * Features:
 * - Atomic rate limiting
 * - Idempotency protection
 * - Duplicate request detection
 * - Abuse prevention
 * - Security event logging
 * - Automatic cleanup
 */

const crypto = require("crypto");

/* =====================================================
   1. CONFIGURATION
===================================================== */

const SECURITY_CONFIG = Object.freeze({

  rateLimitPath: "notification_security/rate_limits",

  idempotencyPath: "notification_security/idempotency",

  auditPath: "notification_security/audit_logs",

  maxRequestsPerMinute: 30,

  maxRequestsPerHour: 300,

  maxRequestsPerDay: 1500,

  idempotencyExpiryMs: 24 * 60 * 60 * 1000,

  rateLimitExpiryMs: 48 * 60 * 60 * 1000,

  maxKeyLength: 128

});

/* =====================================================
   2. SAFE KEY GENERATOR
===================================================== */

function safeKey(value) {

  return crypto
    .createHash("sha256")
    .update(String(value))
    .digest("hex");

}

/* =====================================================
   3. VALIDATE USER ID
===================================================== */

function validateUid(uid) {

  if (
    typeof uid !== "string" ||
    uid.length < 1 ||
    uid.length > 128 ||
    !/^[A-Za-z0-9_-]+$/.test(uid)
  ) {
    throw new Error("Invalid user UID.");
  }

  return true;

}

/* =====================================================
   4. VALIDATE IDEMPOTENCY KEY
===================================================== */

function validateIdempotencyKey(key) {

  if (
    typeof key !== "string" ||
    key.length < 16 ||
    key.length > SECURITY_CONFIG.maxKeyLength ||
    !/^[A-Za-z0-9_-]+$/.test(key)
  ) {
    throw new Error("Invalid idempotency key.");
  }

  return true;

}

/* =====================================================
   5. ATOMIC RATE LIMIT
===================================================== */

async function checkRateLimit({
  db,
  uid,
  now = Date.now()
}) {

  if (!db) {
    throw new Error("Firebase database is required.");
  }

  validateUid(uid);

  const minute = Math.floor(now / 60000);
  const hour = Math.floor(now / 3600000);
  const day = Math.floor(now / 86400000);

  const userKey = safeKey(uid);

  const limits = [
    {
      name: "minute",
      key: String(minute),
      maximum: SECURITY_CONFIG.maxRequestsPerMinute
    },
    {
      name: "hour",
      key: String(hour),
      maximum: SECURITY_CONFIG.maxRequestsPerHour
    },
    {
      name: "day",
      key: String(day),
      maximum: SECURITY_CONFIG.maxRequestsPerDay
    }
  ];

  const results = [];

  for (const limit of limits) {

    const path =
      `${SECURITY_CONFIG.rateLimitPath}/${userKey}/${limit.name}/${limit.key}`;

    const reference = db.ref(path);

    const transaction = await reference.transaction(
      current => {

        const count =
          Number(current?.count || 0);

        if (count >= limit.maximum) {
          return;
        }

        return {
          count: count + 1,
          updatedAt: now,
          expiresAt:
            now + SECURITY_CONFIG.rateLimitExpiryMs
        };

      },
      undefined,
      false
    );

    if (!transaction.committed) {

      return {
        allowed: false,
        reason: "RATE_LIMIT_EXCEEDED",
        period: limit.name,
        maximum: limit.maximum
      };

    }

    results.push({
      period: limit.name,
      count: transaction.snapshot.val().count,
      maximum: limit.maximum
    });

  }

  return {
    allowed: true,
    limits: results
  };

}

/* =====================================================
   6. IDEMPOTENCY CHECK
===================================================== */

async function reserveIdempotencyKey({
  db,
  uid,
  key,
  now = Date.now()
}) {

  if (!db) {
    throw new Error("Firebase database is required.");
  }

  validateUid(uid);
  validateIdempotencyKey(key);

  const userKey = safeKey(uid);
  const keyHash = safeKey(key);

  const reference = db.ref(
    `${SECURITY_CONFIG.idempotencyPath}/${userKey}/${keyHash}`
  );

  const transaction = await reference.transaction(
    current => {

      if (
        current &&
        Number(current.expiresAt || 0) > now
      ) {
        return;
      }

      return {
        status: "processing",
        createdAt: now,
        expiresAt:
          now + SECURITY_CONFIG.idempotencyExpiryMs
      };

    },
    undefined,
    false
  );

  if (!transaction.committed) {
    return {
      allowed: false,
      reason: "DUPLICATE_REQUEST"
    };
  }

  return {
    allowed: true,
    userKey,
    keyHash,
    reference
  };

}

/* =====================================================
   7. COMPLETE IDEMPOTENCY REQUEST
===================================================== */

async function completeIdempotencyKey({
  reference,
  result,
  now = Date.now()
}) {

  if (!reference) {
    throw new Error("Idempotency reference required.");
  }

  await reference.update({

    status: "completed",

    completedAt: now,

    result: {
      success: Boolean(result?.success),
      notificationId:
        result?.notificationId || null
    }

  });

  return true;

}

/* =====================================================
   8. RELEASE FAILED REQUEST
===================================================== */

async function releaseIdempotencyKey(reference) {

  if (!reference) return false;

  await reference.remove();

  return true;

}

/* =====================================================
   9. SECURITY AUDIT LOG
===================================================== */

async function writeSecurityLog({
  db,
  uid,
  event,
  details = {},
  now = Date.now()
}) {

  if (!db) {
    throw new Error("Firebase database is required.");
  }

  validateUid(uid);

  const allowedEvents = [
    "notification_request",
    "rate_limit_exceeded",
    "duplicate_request",
    "unauthorized_request",
    "notification_sent",
    "notification_failed"
  ];

  if (!allowedEvents.includes(event)) {
    throw new Error("Invalid security event.");
  }

  const logRef = db.ref(
    `${SECURITY_CONFIG.auditPath}/${safeKey(uid)}`
  ).push();

  await logRef.set({

    event,

    timestamp: now,

    details: {
      category:
        typeof details.category === "string"
          ? details.category.slice(0, 40)
          : null,

      status:
        typeof details.status === "string"
          ? details.status.slice(0, 40)
          : null,

      requestId:
        typeof details.requestId === "string"
          ? details.requestId.slice(0, 128)
          : null

    }

  });

  return logRef.key;

}

/* =====================================================
   10. CLEAN EXPIRED RECORDS
===================================================== */

/**
 * Call from a scheduled trusted backend job.
 *
 * Do not call this on every notification request.
 */

async function cleanupExpiredRecords({
  db,
  path,
  now = Date.now(),
  maximumItems = 500
}) {

  if (!db) {
    throw new Error("Firebase database is required.");
  }

  const reference = db.ref(path);

  const snapshot = await reference
    .orderByChild("expiresAt")
    .endAt(now)
    .limitToFirst(maximumItems)
    .get();

  if (!snapshot.exists()) {
    return {
      removed: 0
    };
  }

  const updates = {};

  snapshot.forEach(child => {
    updates[child.key] = null;
  });

  await reference.update(updates);

  return {
    removed: Object.keys(updates).length
  };

}

/* =====================================================
   11. COMPLETE SECURITY CHECK
===================================================== */

async function authorizeNotificationRequest({
  db,
  uid,
  idempotencyKey
}) {

  validateUid(uid);

  const rate = await checkRateLimit({
    db,
    uid
  });

  if (!rate.allowed) {

    await writeSecurityLog({
      db,
      uid,
      event: "rate_limit_exceeded",
      details: {
        status: rate.reason
      }
    });

    return {
      allowed: false,
      reason: rate.reason,
      period: rate.period
    };

  }

  const idempotency =
    await reserveIdempotencyKey({
      db,
      uid,
      key: idempotencyKey
    });

  if (!idempotency.allowed) {

    await writeSecurityLog({
      db,
      uid,
      event: "duplicate_request",
      details: {
        status: idempotency.reason
      }
    });

    return {
      allowed: false,
      reason: idempotency.reason
    };

  }

  return {
    allowed: true,
    rate,
    idempotency
  };

}

/* =====================================================
   12. EXPORT MODULE
===================================================== */

module.exports = {

  SECURITY_CONFIG,

  safeKey,

  validateUid,

  validateIdempotencyKey,

  checkRateLimit,

  reserveIdempotencyKey,

  completeIdempotencyKey,

  releaseIdempotencyKey,

  writeSecurityLog,

  cleanupExpiredRecords,

  authorizeNotificationRequest

};
