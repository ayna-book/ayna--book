
"use strict";

/**
 * =========================================================
 * AYNA BOOK
 * AUTOMATED NOTIFICATION SECURITY MONITOR
 *
 * File: functions/notification-security-monitor.js
 *
 * Runtime:
 * Firebase Cloud Functions
 * Firebase Admin SDK
 *
 * IMPORTANT:
 * This module must run on the trusted server.
 * Never expose Admin SDK credentials to browsers.
 * =========================================================
 */

import crypto from "node:crypto";

import {
  writeNotificationAudit,
  recordSecurityEvent
} from "./notification-audit.js";

/* =========================================================
   1. CONFIGURATION
========================================================= */

const SECURITY_CONFIG = Object.freeze({

  root: "notification_security_monitor",

  alertsPath: "alerts",

  activityPath: "activity",

  blockedPath: "temporary_blocks",

  limits: {

    apiFailures: 10,

    notificationRequests: 30,

    permissionDenials: 5,

    suspiciousTokens: 5

  },

  windows: {

    short: 60000,

    medium: 300000,

    long: 3600000

  },

  blockDuration: 15 * 60 * 1000,

  alertRetentionDays: 90,

  maxMetadataLength: 300

});

/* =========================================================
   2. VALIDATION
========================================================= */

function validateUid(uid) {

  if (
    typeof uid !== "string" ||
    uid.length < 1 ||
    uid.length > 128 ||
    !/^[a-zA-Z0-9_-]+$/.test(uid)
  ) {
    throw new Error("Invalid UID.");
  }

  return uid;

}

function safeText(value, max = 300) {

  if (typeof value !== "string") {
    return "";
  }

  return value
    .replace(/[\u0000-\u001F\u007F]/g, "")
    .slice(0, max);

}

function hashValue(value) {

  return crypto
    .createHash("sha256")
    .update(String(value))
    .digest("hex");

}

function createId() {

  return crypto.randomUUID();

}

/* =========================================================
   3. SEVERITY CLASSIFICATION
========================================================= */

function classifySeverity(type, count) {

  if (
    type === "unauthorized_admin_action" ||
    type === "token_abuse"
  ) {
    return "critical";
  }

  if (count >= 20) {
    return "critical";
  }

  if (count >= 10) {
    return "high";
  }

  if (count >= 5) {
    return "medium";
  }

  return "low";

}

/* =========================================================
   4. RECORD SECURITY ACTIVITY
========================================================= */

export async function recordSecurityActivity({

  db,

  uid,

  type,

  metadata = {}

}) {

  if (!db) {
    throw new Error("Database required.");
  }

  uid = validateUid(uid);

  const allowedTypes = [

    "api_failure",
    "notification_request",
    "permission_denied",
    "suspicious_token",
    "unauthorized_admin_action",
    "login_failure",
    "notification_abuse"

  ];

  if (!allowedTypes.includes(type)) {
    throw new Error("Unsupported security activity.");
  }

  const now = Date.now();

  const userHash = hashValue(uid);

  const safeMetadata = {};

  for (const [key, value] of Object.entries(metadata)) {

    if (
      /token|password|secret|authorization|cookie|session/i
        .test(key)
    ) {
      continue;
    }

    if (
      typeof value === "string" ||
      typeof value === "number" ||
      typeof value === "boolean"
    ) {

      safeMetadata[safeText(key, 60)] =
        typeof value === "string"
          ? safeText(value, SECURITY_CONFIG.maxMetadataLength)
          : value;

    }

  }

  const eventId = createId();

  const ref = db.ref(
    `${SECURITY_CONFIG.root}/${SECURITY_CONFIG.activityPath}/${userHash}/${type}`
  );

  let count = 0;

  await ref.transaction(current => {

    const previous = current || {};

    const windowStart = Number(previous.windowStart || now);

    const recent =
      now - windowStart <= SECURITY_CONFIG.windows.short;

    count = recent
      ? Number(previous.count || 0) + 1
      : 1;

    return {

      count,

      windowStart: recent ? windowStart : now,

      lastEventAt: now,

      lastEventId: eventId

    };

  });

  return {

    eventId,

    count,

    userHash,

    timestamp: now,

    metadata: safeMetadata

  };

}

/* =========================================================
   5. CREATE SECURITY ALERT
========================================================= */

export async function createSecurityAlert({

  db,

  uid,

  type,

  count = 1,

  metadata = {}

}) {

  uid = validateUid(uid);

  const alertId = createId();

  const severity = classifySeverity(type, count);

  const now = Date.now();

  const userHash = hashValue(uid);

  const alert = {

    id: alertId,

    type: safeText(type, 100),

    severity,

    userHash,

    count: Number(count),

    metadata,

    status: "open",

    createdAt: now,

    updatedAt: now

  };

  await db.ref(
    `${SECURITY_CONFIG.root}/${SECURITY_CONFIG.alertsPath}/${alertId}`
  ).set(alert);

  await writeNotificationAudit({

    db,

    actorUid: uid,

    event: "security_alert",

    metadata: {

      alertId,

      type,

      severity,

      count

    }

  });

  return alert;

}

/* =========================================================
   6. TEMPORARY USER BLOCK
========================================================= */

export async function createTemporaryBlock({

  db,

  uid,

  reason,

  duration = SECURITY_CONFIG.blockDuration

}) {

  uid = validateUid(uid);

  const now = Date.now();

  const safeDuration = Math.min(
    60 * 60 * 1000,
    Math.max(60 * 1000, Number(duration))
  );

  const block = {

    userHash: hashValue(uid),

    reason: safeText(reason, 200),

    createdAt: now,

    expiresAt: now + safeDuration,

    status: "active"

  };

  await db.ref(
    `${SECURITY_CONFIG.root}/${SECURITY_CONFIG.blockedPath}/${hashValue(uid)}`
  ).set(block);

  return {

    blocked: true,

    expiresAt: block.expiresAt

  };

}

/* =========================================================
   7. CHECK TEMPORARY BLOCK
========================================================= */

export async function isUserTemporarilyBlocked({

  db,

  uid

}) {

  uid = validateUid(uid);

  const userHash = hashValue(uid);

  const ref = db.ref(
    `${SECURITY_CONFIG.root}/${SECURITY_CONFIG.blockedPath}/${userHash}`
  );

  const snapshot = await ref.get();

  if (!snapshot.exists()) {
    return false;
  }

  const block = snapshot.val();

  if (
    block.status !== "active" ||
    Number(block.expiresAt) <= Date.now()
  ) {

    await ref.remove();

    return false;

  }

  return {

    blocked: true,

    expiresAt: block.expiresAt,

    reason: block.reason

  };

}

/* =========================================================
   8. DETECT ABUSE
========================================================= */

export async function monitorNotificationAbuse({

  db,

  uid,

  type,

  metadata = {}

}) {

  const activity = await recordSecurityActivity({

    db,

    uid,

    type,

    metadata

  });

  const limit =
    SECURITY_CONFIG.limits[type] || 10;

  if (activity.count < limit) {

    return {

      suspicious: false,

      count: activity.count

    };

  }

  const alert = await createSecurityAlert({

    db,

    uid,

    type,

    count: activity.count,

    metadata: activity.metadata

  });

  return {

    suspicious: true,

    alertId: alert.id,

    severity: alert.severity,

    count: activity.count

  };

}

/* =========================================================
   9. CHECK USER SECURITY STATUS
========================================================= */

export async function checkUserSecurityStatus({

  db,

  uid

}) {

  uid = validateUid(uid);

  const block = await isUserTemporarilyBlocked({

    db,

    uid

  });

  if (block) {

    return {

      allowed: false,

      reason: "Temporary security restriction.",

      expiresAt: block.expiresAt

    };

  }

  return {

    allowed: true

  };

}

/* =========================================================
   10. PROCESS SECURITY EVENT
========================================================= */

export async function processSecurityEvent({

  db,

  uid,

  type,

  metadata = {}

}) {

  const status = await checkUserSecurityStatus({

    db,

    uid

  });

  if (!status.allowed) {
    return status;
  }

  const result = await monitorNotificationAbuse({

    db,

    uid,

    type,

    metadata

  });

  if (!result.suspicious) {
    return {
      allowed: true,
      ...result
    };
  }

  const shouldBlock = [
    "unauthorized_admin_action",
    "suspicious_token"
  ].includes(type);

  if (shouldBlock) {

    const block = await createTemporaryBlock({

      db,

      uid,

      reason: `Repeated security event: ${type}`

    });

    return {

      allowed: false,

      suspicious: true,

      alertId: result.alertId,

      severity: result.severity,

      block

    };

  }

  return {

    allowed: true,

    suspicious: true,

    alertId: result.alertId,

    severity: result.severity

  };

}

/* =========================================================
   11. RESOLVE SECURITY ALERT
========================================================= */

export async function resolveSecurityAlert({

  db,

  alertId,

  adminUid,

  resolution

}) {

  validateUid(adminUid);

  if (
    typeof alertId !== "string" ||
    !/^[a-f0-9-]{36}$/i.test(alertId)
  ) {
    throw new Error("Invalid alert ID.");
  }

  const ref = db.ref(
    `${SECURITY_CONFIG.root}/${SECURITY_CONFIG.alertsPath}/${alertId}`
  );

  const snapshot = await ref.get();

  if (!snapshot.exists()) {
    throw new Error("Security alert not found.");
  }

  await ref.update({

    status: "resolved",

    resolution: safeText(resolution, 300),

    resolvedBy: hashValue(adminUid),

    resolvedAt: Date.now(),

    updatedAt: Date.now()

  });

  await recordSecurityEvent({

    db,

    actorUid: adminUid,

    reason: "Security alert resolved",

    metadata: {

      alertId,

      resolution: safeText(resolution, 200)

    }

  });

  return {

    success: true,

    alertId

  };

}

/* =========================================================
   12. GET SECURITY ALERTS
========================================================= */

export async function getSecurityAlerts({

  db,

  limit = 50,

  status = "open"

}) {

  const safeLimit = Math.min(
    200,
    Math.max(1, Number(limit) || 50)
  );

  let query = db.ref(
    `${SECURITY_CONFIG.root}/${SECURITY_CONFIG.alertsPath}`
  );

  query = query
    .orderByChild("createdAt")
    .limitToLast(safeLimit);

  const snapshot = await query.get();

  if (!snapshot.exists()) {
    return [];
  }

  const alerts = [];

  snapshot.forEach(child => {

    const alert = child.val();

    if (
      status === "all" ||
      alert.status === status
    ) {
      alerts.push(alert);
    }

  });

  return alerts.sort(
    (a, b) => b.createdAt - a.createdAt
  );

}

/* =========================================================
   13. SECURITY MONITOR HEALTH
========================================================= */

export async function getSecurityMonitorHealth({

  db

}) {

  const snapshot = await db.ref(
    SECURITY_CONFIG.root
  ).get();

  return {

    available: true,

    databaseConnected: snapshot.exists(),

    checkedAt: Date.now(),

    version: "1.0.0"

  };

}

/* =========================================================
   14. EXPIRE TEMPORARY BLOCKS
========================================================= */

export async function cleanupExpiredSecurityBlocks({

  db

}) {

  const ref = db.ref(
    `${SECURITY_CONFIG.root}/${SECURITY_CONFIG.blockedPath}`
  );

  const snapshot = await ref.get();

  if (!snapshot.exists()) {
    return {
      deleted: 0
    };
  }

  const updates = {};

  const now = Date.now();

  snapshot.forEach(child => {

    const block = child.val();

    if (
      Number(block.expiresAt) <= now
    ) {

      updates[child.key] = null;

    }

  });

  if (!Object.keys(updates).length) {
    return {
      deleted: 0
    };
  }

  await ref.update(updates);

  return {

    deleted: Object.keys(updates).length

  };

}
