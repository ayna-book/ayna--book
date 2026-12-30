
"use strict";

/**
 * =========================================================
 * AYNA BOOK
 * NOTIFICATION SECURITY AUDIT
 *
 * File: functions/notification-audit.js
 *
 * Environment:
 * Firebase Cloud Functions
 * Firebase Admin SDK
 *
 * Features:
 * - Security audit logs
 * - Notification activity history
 * - Admin activity tracking
 * - Suspicious activity detection
 * - Immutable-style append-only records
 * - Sensitive data filtering
 * - Audit log verification
 * - Retention cleanup
 * =========================================================
 */

import crypto from "node:crypto";

/* =========================================================
   1. CONFIGURATION
========================================================= */

const AUDIT_CONFIG = Object.freeze({

  rootPath: "notification_audit",

  maxTextLength: 500,

  retentionDays: 180,

  suspiciousThreshold: 10,

  allowedEvents: [

    "notification_created",
    "notification_sent",
    "notification_failed",
    "notification_read",
    "notification_clicked",
    "notification_deleted",
    "notification_scheduled",
    "notification_cancelled",

    "admin_login",
    "admin_action",
    "permission_denied",

    "rate_limit_exceeded",
    "invalid_token",
    "suspicious_activity",

    "settings_updated",
    "security_alert"

  ]

});

/* =========================================================
   2. VALIDATION
========================================================= */

function validateText(value, max = 500) {

  if (typeof value !== "string") {
    return "";
  }

  return value
    .replace(/[\u0000-\u001F\u007F]/g, "")
    .slice(0, max);

}

function validateUid(uid) {

  if (
    typeof uid !== "string" ||
    uid.length < 1 ||
    uid.length > 128 ||
    !/^[a-zA-Z0-9_-]+$/.test(uid)
  ) {
    throw new Error("Invalid user ID.");
  }

  return uid;

}

function validateEvent(event) {

  if (
    !AUDIT_CONFIG.allowedEvents.includes(event)
  ) {
    throw new Error("Invalid audit event.");
  }

  return event;

}

function createAuditId() {

  return crypto.randomUUID();

}

function hashUid(uid) {

  return crypto
    .createHash("sha256")
    .update(uid)
    .digest("hex");

}

/* =========================================================
   3. SENSITIVE DATA FILTER
========================================================= */

function sanitizeMetadata(input = {}) {

  const blockedKeys = [

    "password",
    "token",
    "accessToken",
    "refreshToken",
    "authorization",
    "apiKey",
    "secret",
    "privateKey",
    "fcmToken",
    "cookie",
    "session"

  ];

  const output = {};

  if (
    !input ||
    typeof input !== "object" ||
    Array.isArray(input)
  ) {
    return output;
  }

  for (const [key, value] of Object.entries(input)) {

    const normalized = key.toLowerCase();

    if (
      blockedKeys.some(item =>
        normalized.includes(item.toLowerCase())
      )
    ) {
      continue;
    }

    if (
      value === null ||
      ["string", "number", "boolean"].includes(
        typeof value
      )
    ) {

      output[validateText(key, 80)] =
        typeof value === "string"
          ? validateText(value, 200)
          : value;

    }

  }

  return output;

}

/* =========================================================
   4. HASH CHAIN
========================================================= */

function createRecordHash(record, previousHash) {

  const payload = JSON.stringify({

    id: record.id,

    event: record.event,

    actorHash: record.actorHash,

    targetHash: record.targetHash,

    timestamp: record.timestamp,

    metadata: record.metadata,

    previousHash

  });

  return crypto
    .createHash("sha256")
    .update(payload)
    .digest("hex");

}

/* =========================================================
   5. WRITE AUDIT RECORD
========================================================= */

export async function writeNotificationAudit({

  db,

  actorUid,

  targetUid = null,

  event,

  metadata = {},

  ipAddress = null,

  userAgent = null

}) {

  if (!db) {
    throw new Error("Firebase Admin database required.");
  }

  actorUid = validateUid(actorUid);

  if (targetUid !== null) {
    targetUid = validateUid(targetUid);
  }

  validateEvent(event);

  const id = createAuditId();

  const now = Date.now();

  const safeMetadata = sanitizeMetadata(metadata);

  const actorHash = hashUid(actorUid);

  const targetHash = targetUid
    ? hashUid(targetUid)
    : null;

  const safeIp = validateText(
    ipAddress || "",
    100
  );

  const safeAgent = validateText(
    userAgent || "",
    250
  );

  const root = db.ref(
    AUDIT_CONFIG.rootPath
  );

  const latestRef = root.child("chain/latest");

  let savedRecord = null;

  await latestRef.transaction(current => {

    const previousHash = current?.hash || "GENESIS";

    const record = {

      id,

      event,

      actorHash,

      targetHash,

      timestamp: now,

      metadata: safeMetadata,

      ipAddress: safeIp,

      userAgent: safeAgent,

      previousHash,

      hash: null

    };

    record.hash = createRecordHash(
      record,
      previousHash
    );

    savedRecord = record;

    return {

      id,

      hash: record.hash,

      timestamp: now

    };

  });

  if (!savedRecord) {
    throw new Error("Audit chain transaction failed.");
  }

  await root.child(`records/${id}`).set(
    savedRecord
  );

  await root.child(
    `events/${event}/${id}`
  ).set({

    id,

    timestamp: now,

    actorHash,

    targetHash

  });

  return {

    success: true,

    auditId: id,

    hash: savedRecord.hash,

    timestamp: now

  };

}

/* =========================================================
   6. SECURITY EVENT
========================================================= */

export async function recordSecurityEvent({

  db,

  actorUid,

  targetUid = null,

  reason,

  metadata = {}

}) {

  return writeNotificationAudit({

    db,

    actorUid,

    targetUid,

    event: "security_alert",

    metadata: {

      reason: validateText(reason, 200),

      ...metadata

    }

  });

}

/* =========================================================
   7. ADMIN ACTION
========================================================= */

export async function recordAdminAction({

  db,

  adminUid,

  action,

  targetUid = null,

  metadata = {}

}) {

  return writeNotificationAudit({

    db,

    actorUid: adminUid,

    targetUid,

    event: "admin_action",

    metadata: {

      action: validateText(action, 150),

      ...metadata

    }

  });

}

/* =========================================================
   8. PERMISSION DENIED
========================================================= */

export async function recordPermissionDenied({

  db,

  actorUid,

  resource,

  metadata = {}

}) {

  return writeNotificationAudit({

    db,

    actorUid,

    event: "permission_denied",

    metadata: {

      resource: validateText(resource, 150),

      ...metadata

    }

  });

}

/* =========================================================
   9. SUSPICIOUS ACTIVITY
========================================================= */

export async function detectSuspiciousActivity({

  db,

  actorUid,

  eventType

}) {

  actorUid = validateUid(actorUid);

  const actorHash = hashUid(actorUid);

  const now = Date.now();

  const windowStart = now - 60000;

  const ref = db.ref(
    `${AUDIT_CONFIG.rootPath}/activity/${actorHash}`
  );

  let count = 0;

  await ref.transaction(current => {

    const data = current || {};

    const recent = Number(data.windowStart) >= windowStart
      ? Number(data.count || 0)
      : 0;

    count = recent + 1;

    return {

      count,

      windowStart: now,

      lastEvent: validateText(eventType, 100)

    };

  });

  if (count >= AUDIT_CONFIG.suspiciousThreshold) {

    await writeNotificationAudit({

      db,

      actorUid,

      event: "suspicious_activity",

      metadata: {

        eventType: validateText(eventType, 100),

        eventCount: count,

        window: "60 seconds"

      }

    });

    return {

      suspicious: true,

      count

    };

  }

  return {

    suspicious: false,

    count

  };

}

/* =========================================================
   10. VERIFY AUDIT RECORD
========================================================= */

export async function verifyAuditRecord({

  db,

  auditId

}) {

  if (
    typeof auditId !== "string" ||
    !/^[a-f0-9-]{36}$/i.test(auditId)
  ) {
    throw new Error("Invalid audit ID.");
  }

  const snapshot = await db.ref(
    `${AUDIT_CONFIG.rootPath}/records/${auditId}`
  ).get();

  if (!snapshot.exists()) {

    return {
      valid: false,
      reason: "Record not found."
    };

  }

  const record = snapshot.val();

  const expectedHash = createRecordHash(
    record,
    record.previousHash
  );

  return {

    valid: expectedHash === record.hash,

    auditId,

    timestamp: record.timestamp

  };

}

/* =========================================================
   11. GET AUDIT RECORDS
========================================================= */

export async function getNotificationAuditRecords({

  db,

  limit = 50,

  event = null

}) {

  const safeLimit = Math.min(
    200,
    Math.max(1, Number(limit) || 50)
  );

  let query = db.ref(
    `${AUDIT_CONFIG.rootPath}/records`
  );

  query = query
    .orderByChild("timestamp")
    .limitToLast(safeLimit);

  const snapshot = await query.get();

  if (!snapshot.exists()) {
    return [];
  }

  const records = [];

  snapshot.forEach(child => {

    const record = child.val();

    if (
      !event ||
      record.event === event
    ) {
      records.push(record);
    }

  });

  return records.sort(
    (a, b) => b.timestamp - a.timestamp
  );

}

/* =========================================================
   12. RETENTION CLEANUP
========================================================= */

export async function cleanupNotificationAudit({

  db,

  olderThanDays = AUDIT_CONFIG.retentionDays

}) {

  const days = Math.min(
    365,
    Math.max(30, Number(olderThanDays) || 180)
  );

  const cutoff = Date.now() -
    days * 86400000;

  const ref = db.ref(
    `${AUDIT_CONFIG.rootPath}/records`
  );

  const snapshot = await ref
    .orderByChild("timestamp")
    .endAt(cutoff)
    .get();

  if (!snapshot.exists()) {
    return {
      deleted: 0
    };
  }

  const updates = {};

  snapshot.forEach(child => {

    updates[child.key] = null;

  });

  await ref.update(updates);

  return {

    deleted: Object.keys(updates).length,

    cutoff

  };

}

/* =========================================================
   13. AUDIT HEALTH
========================================================= */

export async function getNotificationAuditHealth({

  db

}) {

  const snapshot = await db.ref(
    `${AUDIT_CONFIG.rootPath}/chain/latest`
  ).get();

  const latest = snapshot.val();

  return {

    available: Boolean(latest),

    latestTimestamp: latest?.timestamp || null,

    latestHash: latest?.hash || null

  };

}
