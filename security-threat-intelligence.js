
"use strict";

/**
 * =========================================================
 * AYNA BOOK
 * SECURITY THREAT INTELLIGENCE ENGINE
 *
 * File: functions/security-threat-intelligence.js
 *
 * Features:
 * - Threat Analysis
 * - Suspicious Activity Detection
 * - Risk Scoring
 * - Brute Force Indicators
 * - Account Takeover Indicators
 * - IP Reputation Provider Interface
 * - Threat History
 *
 * Firebase Admin SDK
 * =========================================================
 */

import crypto from "node:crypto";

import {
  createSecurityAlert
} from "./notification-security-monitor.js";

/* =========================================================
   1. CONFIGURATION
========================================================= */

const CONFIG = Object.freeze({

  root: "security_threat_intelligence",

  threatsPath: "threats",

  historyPath: "history",

  indicatorsPath: "indicators",

  maxHistory: 100,

  analysisWindowMs: 15 * 60 * 1000,

  thresholds: {

    low: 20,

    medium: 40,

    high: 65,

    critical: 85

  },

  version: "1.0.0"

});

/* =========================================================
   2. UTILITIES
========================================================= */

function createId() {

  return crypto.randomUUID();

}

function safeText(value, max = 200) {

  if (typeof value !== "string") {
    return "";
  }

  return value
    .replace(/[\u0000-\u001F\u007F]/g, "")
    .slice(0, max)
    .trim();

}

function hashValue(value) {

  return crypto
    .createHash("sha256")
    .update(String(value))
    .digest("hex");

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

/* =========================================================
   3. THREAT TYPES
========================================================= */

const THREAT_TYPES = Object.freeze({

  BRUTE_FORCE: "brute_force",

  ACCOUNT_TAKEOVER: "account_takeover",

  API_ABUSE: "api_abuse",

  SUSPICIOUS_LOGIN: "suspicious_login",

  TOKEN_ABUSE: "token_abuse",

  PRIVILEGE_ABUSE: "privilege_abuse",

  AUTOMATED_ACTIVITY: "automated_activity",

  UNKNOWN: "unknown"

});

/* =========================================================
   4. SEVERITY
========================================================= */

function classifySeverity(score) {

  if (score >= CONFIG.thresholds.critical) {
    return "critical";
  }

  if (score >= CONFIG.thresholds.high) {
    return "high";
  }

  if (score >= CONFIG.thresholds.medium) {
    return "medium";
  }

  if (score >= CONFIG.thresholds.low) {
    return "low";
  }

  return "informational";

}

/* =========================================================
   5. EVENT NORMALIZATION
========================================================= */

function normalizeEvents(events) {

  if (!Array.isArray(events)) {
    return [];
  }

  const now = Date.now();

  return events

    .filter(event =>

      event &&
      typeof event === "object" &&
      Number.isFinite(Number(event.timestamp)) &&
      now - Number(event.timestamp) <=
        CONFIG.analysisWindowMs

    )

    .map(event => ({

      type: safeText(event.type, 80),

      timestamp: Number(event.timestamp),

      success: event.success === true,

      risk: Math.max(

        0,

        Math.min(
          100,
          Number(event.risk) || 0
        )

      )

    }));

}

/* =========================================================
   6. BRUTE FORCE DETECTION
========================================================= */

function detectBruteForce(events) {

  const failures = events.filter(event =>

    [

      "login_failure",

      "authentication_failure",

      "password_failure"

    ].includes(event.type) &&
    !event.success

  );

  return {

    detected: failures.length >= 5,

    failureCount: failures.length,

    risk: Math.min(
      100,
      failures.length * 12
    )

  };

}

/* =========================================================
   7. ACCOUNT TAKEOVER DETECTION
========================================================= */

function detectAccountTakeover(events) {

  const suspicious = events.filter(event =>

    [

      "password_changed",

      "email_changed",

      "recovery_changed",

      "suspicious_login",

      "session_anomaly"

    ].includes(event.type)

  );

  const failedLogins = events.filter(event =>

    event.type === "login_failure" &&
    !event.success

  );

  const score = Math.min(

    100,

    suspicious.length * 20 +
    Math.min(40, failedLogins.length * 5)

  );

  return {

    detected:
      suspicious.length >= 2 &&
      score >= 40,

    suspiciousChanges: suspicious.length,

    failedLogins: failedLogins.length,

    risk: score

  };

}

/* =========================================================
   8. API ABUSE DETECTION
========================================================= */

function detectApiAbuse(events) {

  const failures = events.filter(event =>

    [

      "api_failure",

      "permission_denied",

      "rate_limit_exceeded"

    ].includes(event.type)

  );

  const score = Math.min(

    100,

    failures.length * 8

  );

  return {

    detected: failures.length >= 8,

    requestFailures: failures.length,

    risk: score

  };

}

/* =========================================================
   9. AUTOMATED ACTIVITY DETECTION
========================================================= */

function detectAutomatedActivity(events) {

  if (events.length < 8) {

    return {

      detected: false,

      risk: 0

    };

  }

  const timestamps = events

    .map(event => event.timestamp)

    .sort((a, b) => a - b);

  const intervals = [];

  for (
    let i = 1;
    i < timestamps.length;
    i++
  ) {

    intervals.push(

      timestamps[i] - timestamps[i - 1]

    );

  }

  const average = intervals.reduce(

    (sum, value) => sum + value,

    0

  ) / Math.max(1, intervals.length);

  const rapidEvents = intervals.filter(

    value => value < 1000

  ).length;

  const ratio = rapidEvents /
    Math.max(1, intervals.length);

  return {

    detected:
      average < 1000 &&
      ratio >= 0.7,

    averageIntervalMs: Math.round(average),

    risk: Math.round(ratio * 70)

  };

}

/* =========================================================
   10. THREAT SCORE
========================================================= */

function calculateThreatScore({

  bruteForce,

  accountTakeover,

  apiAbuse,

  automated

}) {

  const scores = [

    bruteForce.risk,

    accountTakeover.risk,

    apiAbuse.risk,

    automated.risk

  ];

  const highest = Math.max(...scores);

  const combined = Math.min(

    100,

    scores.reduce(
      (sum, value) => sum + value,
      0
    ) * 0.65

  );

  return Math.round(

    Math.max(highest, combined)

  );

}

/* =========================================================
   11. THREAT ANALYSIS
========================================================= */

export function analyzeThreatActivity(events) {

  const normalized = normalizeEvents(events);

  const bruteForce =
    detectBruteForce(normalized);

  const accountTakeover =
    detectAccountTakeover(normalized);

  const apiAbuse =
    detectApiAbuse(normalized);

  const automated =
    detectAutomatedActivity(normalized);

  const score = calculateThreatScore({

    bruteForce,

    accountTakeover,

    apiAbuse,

    automated

  });

  const detected = [

    bruteForce.detected,

    accountTakeover.detected,

    apiAbuse.detected,

    automated.detected

  ].some(Boolean);

  let type = THREAT_TYPES.UNKNOWN;

  if (accountTakeover.detected) {

    type = THREAT_TYPES.ACCOUNT_TAKEOVER;

  } else if (bruteForce.detected) {

    type = THREAT_TYPES.BRUTE_FORCE;

  } else if (apiAbuse.detected) {

    type = THREAT_TYPES.API_ABUSE;

  } else if (automated.detected) {

    type = THREAT_TYPES.AUTOMATED_ACTIVITY;

  }

  return {

    detected,

    type,

    score,

    severity: classifySeverity(score),

    indicators: {

      bruteForce,

      accountTakeover,

      apiAbuse,

      automated

    },

    analyzedEvents: normalized.length,

    analyzedAt: Date.now()

  };

}

/* =========================================================
   12. IP REPUTATION PROVIDER INTERFACE
========================================================= */

/**
 * No external IP reputation service is enabled here.
 *
 * Supply a trusted server-side provider adapter.
 * Never accept reputation scores from a browser client.
 */

export async function evaluateIpReputation({

  ipHash,

  provider = null

}) {

  if (
    typeof ipHash !== "string" ||
    !/^[a-f0-9]{64}$/i.test(ipHash)
  ) {

    throw new Error("Invalid IP hash.");

  }

  if (typeof provider !== "function") {

    return {

      available: false,

      reputation: "unknown",

      score: null,

      message:
        "No IP reputation provider configured."

    };

  }

  const result = await provider(ipHash);

  const score = Math.max(

    0,

    Math.min(
      100,
      Number(result?.score) || 0
    )

  );

  return {

    available: true,

    reputation:
      safeText(result?.reputation, 40) ||
      "unknown",

    score

  };

}

/* =========================================================
   13. SAVE THREAT RECORD
========================================================= */

export async function saveThreatRecord({

  db,

  uid,

  analysis,

  source = "security_engine"

}) {

  if (!db) {

    throw new Error(
      "Firebase database is required."
    );

  }

  uid = validateUid(uid);

  if (
    !analysis ||
    typeof analysis !== "object"
  ) {

    throw new Error("Invalid threat analysis.");

  }

  const id = createId();

  const now = Date.now();

  const record = {

    id,

    userHash: hashValue(uid),

    source: safeText(source, 60),

    detected: Boolean(analysis.detected),

    type: safeText(analysis.type, 80),

    score: Math.max(

      0,

      Math.min(
        100,
        Number(analysis.score) || 0
      )

    ),

    severity: safeText(
      analysis.severity,
      30
    ),

    indicators: analysis.indicators || {},

    analyzedEvents:
      Number(analysis.analyzedEvents) || 0,

    createdAt: now

  };

  await db.ref(

    `${CONFIG.root}/${CONFIG.threatsPath}/${id}`

  ).set(record);

  await db.ref(

    `${CONFIG.root}/${CONFIG.historyPath}/${hashValue(uid)}`

  ).push({

    threatId: id,

    type: record.type,

    score: record.score,

    severity: record.severity,

    createdAt: now

  });

  return {

    success: true,

    threatId: id,

    severity: record.severity

  };

}

/* =========================================================
   14. THREAT ALERT
========================================================= */

export async function generateThreatAlert({

  db,

  uid,

  analysis

}) {

  if (!analysis?.detected) {

    return {

      created: false,

      reason: "No threat detected."

    };

  }

  if (
    analysis.score <
    CONFIG.thresholds.high
  ) {

    return {

      created: false,

      reason: "Below alert threshold."

    };

  }

  const result = await createSecurityAlert({

    db,

    uid,

    type: "security_alert",

    count: analysis.analyzedEvents,

    metadata: {

      threatType: analysis.type,

      riskScore: analysis.score,

      severity: analysis.severity

    }

  });

  return {

    created: true,

    alert: result

  };

}

/* =========================================================
   15. COMPLETE THREAT ASSESSMENT
========================================================= */

export async function assessSecurityThreat({

  db,

  uid,

  events,

  source = "security_engine"

}) {

  uid = validateUid(uid);

  const analysis = analyzeThreatActivity(events);

  const saved = await saveThreatRecord({

    db,

    uid,

    analysis,

    source

  });

  const alert = await generateThreatAlert({

    db,

    uid,

    analysis

  });

  return {

    success: true,

    analysis,

    saved,

    alert

  };

}

/* =========================================================
   16. THREAT HISTORY
========================================================= */

export async function getUserThreatHistory({

  db,

  uid,

  limit = 50

}) {

  uid = validateUid(uid);

  const safeLimit = Math.min(

    200,

    Math.max(1, Number(limit) || 50)

  );

  const userHash = hashValue(uid);

  const snapshot = await db.ref(

    `${CONFIG.root}/${CONFIG.historyPath}/${userHash}`

  )

    .limitToLast(safeLimit)

    .get();

  if (!snapshot.exists()) {
    return [];
  }

  const results = [];

  snapshot.forEach(child => {

    results.push({

      id: child.key,

      ...child.val()

    });

  });

  return results.reverse();

}

/* =========================================================
   17. THREAT ENGINE HEALTH
========================================================= */

export async function getThreatIntelligenceHealth({

  db

}) {

  if (!db) {

    return {

      available: false,

      version: CONFIG.version

    };

  }

  const snapshot = await db.ref(

    CONFIG.root

  ).get();

  return {

    available: true,

    databaseHasThreatData:
      snapshot.exists(),

    version: CONFIG.version,

    checkedAt: Date.now()

  };

}

/* =========================================================
   END
========================================================= */
