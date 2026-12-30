
"use strict";

/**
 * =========================================================
 * AYNA BOOK
 * INTELLIGENT SECURITY EVENT ENGINE
 *
 * File: functions/security-event-engine.js
 *
 * Runtime:
 * Firebase Cloud Functions
 * Firebase Admin SDK
 *
 * Integrations:
 * notification-audit.js
 * notification-security-monitor.js
 * notification-security.js
 *
 * =========================================================
 */

import crypto from "node:crypto";

import {
  writeNotificationAudit
} from "./notification-audit.js";

import {
  processSecurityEvent,
  createSecurityAlert
} from "./notification-security-monitor.js";

/* =========================================================
   1. CONFIGURATION
========================================================= */

const ENGINE_CONFIG = Object.freeze({

  root: "security_event_engine",

  eventsPath: "events",

  processedPath: "processed",

  correlationPath: "correlations",

  maxEventsPerRequest: 20,

  eventRetentionDays: 90,

  duplicateWindowMs: 5 * 60 * 1000,

  correlationWindowMs: 10 * 60 * 1000,

  maxMetadataEntries: 20,

  version: "1.0.0"

});

/* =========================================================
   2. EVENT DEFINITIONS
========================================================= */

const EVENT_TYPES = Object.freeze({

  LOGIN_FAILURE: "login_failure",

  API_FAILURE: "api_failure",

  PERMISSION_DENIED: "permission_denied",

  NOTIFICATION_ABUSE: "notification_abuse",

  SUSPICIOUS_TOKEN: "suspicious_token",

  UNAUTHORIZED_ADMIN_ACTION:
    "unauthorized_admin_action",

  RATE_LIMIT_EXCEEDED:
    "rate_limit_exceeded",

  SECURITY_ALERT:
    "security_alert",

  SETTINGS_UPDATED:
    "settings_updated"

});

const EVENT_RISK = Object.freeze({

  login_failure: 15,

  api_failure: 10,

  permission_denied: 25,

  notification_abuse: 35,

  suspicious_token: 70,

  unauthorized_admin_action: 100,

  rate_limit_exceeded: 30,

  security_alert: 50,

  settings_updated: 5

});

/* =========================================================
   3. VALIDATION
========================================================= */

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

function safeText(value, max = 300) {

  if (typeof value !== "string") {
    return "";
  }

  return value
    .replace(/[\u0000-\u001F\u007F]/g, "")
    .slice(0, max)
    .trim();

}

function hash(value) {

  return crypto
    .createHash("sha256")
    .update(String(value))
    .digest("hex");

}

function createId() {

  return crypto.randomUUID();

}

/* =========================================================
   4. METADATA SANITIZATION
========================================================= */

function sanitizeMetadata(metadata = {}) {

  const result = {};

  if (
    !metadata ||
    typeof metadata !== "object" ||
    Array.isArray(metadata)
  ) {

    return result;

  }

  const entries = Object.entries(metadata)
    .slice(0, ENGINE_CONFIG.maxMetadataEntries);

  for (const [key, value] of entries) {

    if (
      /password|token|secret|cookie|authorization|session|privatekey|apikey/i
        .test(key)
    ) {

      continue;

    }

    const safeKey = safeText(key, 60);

    if (!safeKey) continue;

    if (
      typeof value === "string" ||
      typeof value === "number" ||
      typeof value === "boolean"
    ) {

      result[safeKey] =
        typeof value === "string"
          ? safeText(value, 200)
          : value;

    }

  }

  return result;

}

/* =========================================================
   5. EVENT VALIDATION
========================================================= */

function validateEventType(type) {

  const allowed = Object.values(EVENT_TYPES);

  if (!allowed.includes(type)) {

    throw new Error(
      "Unsupported security event type."
    );

  }

  return type;

}

/* =========================================================
   6. RISK SCORE ENGINE
========================================================= */

function calculateRiskScore({

  type,

  frequency = 1,

  contextRisk = 0

}) {

  const base = EVENT_RISK[type] || 5;

  const frequencyScore = Math.min(
    30,
    Math.max(0, frequency - 1) * 3
  );

  const contextScore = Math.min(
    30,
    Math.max(0, Number(contextRisk) || 0)
  );

  return Math.min(

    100,

    Math.round(
      base + frequencyScore + contextScore
    )

  );

}

/* =========================================================
   7. SEVERITY CLASSIFICATION
========================================================= */

function classifyRisk(score) {

  if (score >= 85) {
    return "critical";
  }

  if (score >= 65) {
    return "high";
  }

  if (score >= 35) {
    return "medium";
  }

  return "low";

}

/* =========================================================
   8. DUPLICATE PROTECTION
========================================================= */

async function reserveEvent({

  db,

  eventKey

}) {

  const ref = db.ref(
    `${ENGINE_CONFIG.root}/${ENGINE_CONFIG.processedPath}/${eventKey}`
  );

  const now = Date.now();

  const result = await ref.transaction(current => {

    if (
      current &&
      Number(current.expiresAt) > now
    ) {

      return;

    }

    return {

      status: "processing",

      createdAt: now,

      expiresAt:
        now + ENGINE_CONFIG.duplicateWindowMs

    };

  });

  return {

    reserved: result.committed,

    ref

  };

}

/* =========================================================
   9. COMPLETE EVENT
========================================================= */

async function completeEvent(ref, status, details = {}) {

  await ref.update({

    status,

    completedAt: Date.now(),

    details

  });

}

/* =========================================================
   10. CORRELATION ENGINE
========================================================= */

async function correlateEvent({

  db,

  userHash,

  type

}) {

  const ref = db.ref(
    `${ENGINE_CONFIG.root}/${ENGINE_CONFIG.correlationPath}/${userHash}`
  );

  const now = Date.now();

  let events = [];

  await ref.transaction(current => {

    const previous = Array.isArray(current)
      ? current
      : [];

    events = previous.filter(item =>

      now - Number(item.timestamp) <=
      ENGINE_CONFIG.correlationWindowMs

    );

    events.push({

      type,

      timestamp: now

    });

    return events.slice(-50);

  });

  return {

    eventCount: events.length,

    uniqueTypes: [
      ...new Set(events.map(item => item.type))
    ],

    correlated: events.length >= 3

  };

}

/* =========================================================
   11. PROCESS SECURITY EVENT
========================================================= */

export async function processSecurityEventEngine({

  db,

  uid,

  type,

  metadata = {},

  contextRisk = 0,

  idempotencyKey = null

}) {

  if (!db) {

    throw new Error(
      "Firebase database is required."
    );

  }

  uid = validateUid(uid);

  type = validateEventType(type);

  const safeMetadata = sanitizeMetadata(metadata);

  const userHash = hash(uid);

  const now = Date.now();

  const eventId = createId();

  const eventKey = idempotencyKey

    ? hash(
        `${uid}:${safeText(idempotencyKey, 128)}`
      )

    : hash(
        `${uid}:${type}:${JSON.stringify(safeMetadata)}`
      );

  /* Duplicate protection */

  const reservation = await reserveEvent({

    db,

    eventKey

  });

  if (!reservation.reserved) {

    return {

      success: true,

      duplicate: true,

      message: "Duplicate event ignored."

    };

  }

  try {

    /* Correlation */

    const correlation = await correlateEvent({

      db,

      userHash,

      type

    });

    /* Risk score */

    const riskScore = calculateRiskScore({

      type,

      frequency: correlation.eventCount,

      contextRisk

    });

    const severity = classifyRisk(
      riskScore
    );

    /* Event record */

    const event = {

      id: eventId,

      type,

      userHash,

      riskScore,

      severity,

      metadata: safeMetadata,

      correlation,

      timestamp: now,

      status: "processed"

    };

    await db.ref(

      `${ENGINE_CONFIG.root}/${ENGINE_CONFIG.eventsPath}/${eventId}`

    ).set(event);

    /* Audit record */

    await writeNotificationAudit({

      db,

      actorUid: uid,

      event: "security_alert",

      metadata: {

        eventId,

        type,

        riskScore,

        severity

      }

    });

    /* Security monitor integration */

    let monitorResult = null;

    const monitorTypes = [

      "login_failure",

      "api_failure",

      "permission_denied",

      "notification_abuse",

      "suspicious_token",

      "unauthorized_admin_action"

    ];

    if (monitorTypes.includes(type)) {

      monitorResult = await processSecurityEvent({

        db,

        uid,

        type,

        metadata: safeMetadata

      });

    }

    /* Alert creation */

    let alert = null;

    if (
      riskScore >= 65 ||
      severity === "critical"
    ) {

      alert = await createSecurityAlert({

        db,

        uid,

        type,

        count: correlation.eventCount,

        metadata: {

          eventId,

          riskScore,

          severity,

          correlationCount:
            correlation.eventCount

        }

      });

    }

    await completeEvent(

      reservation.ref,

      "completed",

      {

        eventId,

        riskScore,

        severity

      }

    );

    return {

      success: true,

      duplicate: false,

      eventId,

      riskScore,

      severity,

      correlation,

      alertId: alert?.id || null,

      monitorResult

    };

  } catch (error) {

    await completeEvent(

      reservation.ref,

      "failed",

      {

        error: safeText(error.message, 200)

      }

    );

    throw error;

  }

}

/* =========================================================
   12. BATCH PROCESSING
========================================================= */

export async function processSecurityEventBatch({

  db,

  events

}) {

  if (!Array.isArray(events)) {

    throw new Error(
      "Events must be an array."
    );

  }

  if (
    events.length < 1 ||
    events.length > ENGINE_CONFIG.maxEventsPerRequest
  ) {

    throw new Error(
      "Invalid event batch size."
    );

  }

  const results = [];

  for (const event of events) {

    try {

      const result = await processSecurityEventEngine({

        db,

        uid: event.uid,

        type: event.type,

        metadata: event.metadata,

        contextRisk: event.contextRisk,

        idempotencyKey: event.idempotencyKey

      });

      results.push(result);

    } catch (error) {

      results.push({

        success: false,

        error: safeText(error.message, 200)

      });

    }

  }

  return {

    total: events.length,

    successful: results.filter(
      item => item.success
    ).length,

    failed: results.filter(
      item => !item.success
    ).length,

    results

  };

}

/* =========================================================
   13. GET EVENT HISTORY
========================================================= */

export async function getSecurityEventHistory({

  db,

  limit = 50,

  severity = "all"

}) {

  const safeLimit = Math.min(

    200,

    Math.max(1, Number(limit) || 50)

  );

  let query = db.ref(

    `${ENGINE_CONFIG.root}/${ENGINE_CONFIG.eventsPath}`

  );

  query = query
    .orderByChild("timestamp")
    .limitToLast(safeLimit);

  const snapshot = await query.get();

  if (!snapshot.exists()) {
    return [];
  }

  const events = [];

  snapshot.forEach(child => {

    const event = child.val();

    if (
      severity === "all" ||
      event.severity === severity
    ) {

      events.push(event);

    }

  });

  return events.sort(

    (a, b) => b.timestamp - a.timestamp

  );

}

/* =========================================================
   14. ENGINE STATISTICS
========================================================= */

export async function getSecurityEngineStatistics({

  db

}) {

  const events = await getSecurityEventHistory({

    db,

    limit: 200,

    severity: "all"

  });

  return {

    version: ENGINE_CONFIG.version,

    totalEvents: events.length,

    critical: events.filter(
      item => item.severity === "critical"
    ).length,

    high: events.filter(
      item => item.severity === "high"
    ).length,

    medium: events.filter(
      item => item.severity === "medium"
    ).length,

    low: events.filter(
      item => item.severity === "low"
    ).length,

    checkedAt: Date.now()

  };

}

/* =========================================================
   15. ENGINE HEALTH
========================================================= */

export async function getSecurityEngineHealth({

  db

}) {

  const snapshot = await db.ref(
    ENGINE_CONFIG.root
  ).get();

  return {

    available: Boolean(db),

    databaseAvailable: snapshot.exists(),

    version: ENGINE_CONFIG.version,

    checkedAt: Date.now()

  };

}
