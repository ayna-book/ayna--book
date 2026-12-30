
/* =========================================================
   AYNA BOOK
   SECURITY LOGIN ANOMALY DETECTOR
   File: functions/security-login-anomaly-detector.js

   Features:
   1. Failed login analysis
   2. Login frequency analysis
   3. New device detection
   4. Location change detection
   5. Impossible travel signal analysis
   6. Suspicious login scoring
   7. Brute-force pattern detection
   8. Security recommendations
   9. Optional AI analysis adapter

   Runtime: Firebase Cloud Functions / Node.js

   IMPORTANT:
   This is a rule-based detector, not a trained AI model.
   ========================================================= */

import { createHash } from "node:crypto";

const CONFIG = Object.freeze({
  databasePath: "security_login_anomalies",

  limits: {
    failedLoginWindowMs: 15 * 60 * 1000,
    rapidLoginWindowMs: 5 * 60 * 1000,
    historyWindowMs: 24 * 60 * 60 * 1000
  },

  thresholds: {
    failedLogins: 5,
    rapidLogins: 8,
    highRisk: 75,
    mediumRisk: 45
  },

  retentionDays: 90,
  maximumHistory: 100
});

function hash(value) {
  return createHash("sha256")
    .update(String(value))
    .digest("hex");
}

function clean(value, max = 150) {
  if (typeof value !== "string") return "";

  return value
    .replace(/[<>]/g, "")
    .trim()
    .slice(0, max);
}

function validUid(uid) {
  if (
    typeof uid !== "string" ||
    uid.length < 1 ||
    uid.length > 128
  ) {
    throw new Error("INVALID_USER_ID");
  }
}

function safeNumber(value, fallback = 0) {
  const number = Number(value);

  return Number.isFinite(number)
    ? number
    : fallback;
}

function calculateRisk({
  failedLoginCount,
  rapidLoginCount,
  newDevice,
  newCountry,
  ipChanged,
  impossibleTravel,
  suspiciousUserAgent,
  unusualHour
}) {
  let score = 0;
  const indicators = [];

  if (failedLoginCount >= CONFIG.thresholds.failedLogins) {
    score += 30;
    indicators.push("multiple_failed_logins");
  }

  if (rapidLoginCount >= CONFIG.thresholds.rapidLogins) {
    score += 25;
    indicators.push("rapid_login_activity");
  }

  if (newDevice) {
    score += 15;
    indicators.push("new_device");
  }

  if (newCountry) {
    score += 25;
    indicators.push("new_country");
  }

  if (ipChanged) {
    score += 10;
    indicators.push("ip_address_changed");
  }

  if (impossibleTravel) {
    score += 35;
    indicators.push("impossible_travel_signal");
  }

  if (suspiciousUserAgent) {
    score += 15;
    indicators.push("suspicious_user_agent");
  }

  if (unusualHour) {
    score += 5;
    indicators.push("unusual_login_time");
  }

  score = Math.min(100, score);

  let level = "low";

  if (score >= CONFIG.thresholds.highRisk) {
    level = "high";
  } else if (score >= CONFIG.thresholds.mediumRisk) {
    level = "medium";
  }

  return {
    score,
    level,
    indicators
  };
}

export function createLoginAnomalyDetector({
  database,
  clock = () => Date.now(),
  aiAnalyzer = null
}) {
  if (!database) {
    throw new Error("Firebase database is required.");
  }

  const root = database.ref(CONFIG.databasePath);

  function getUserRef(uid) {
    validUid(uid);
    return root.child(uid);
  }

  async function getRecentEvents(uid, since) {
    const snapshot = await getUserRef(uid)
      .child("events")
      .orderByChild("timestamp")
      .startAt(since)
      .limitToLast(CONFIG.maximumHistory)
      .once("value");

    return Object.values(snapshot.val() || {});
  }

  async function analyzeLogin({
    uid,
    eventType = "success",
    device = {},
    location = {},
    failedLoginCount = 0
  }) {
    validUid(uid);

    const now = clock();

    const safeEventType = clean(eventType, 30);

    if (!["success", "failed"].includes(safeEventType)) {
      throw new Error("INVALID_EVENT_TYPE");
    }

    const ipHash = device.ip
      ? hash(clean(device.ip, 64))
      : null;

    const deviceHash = hash([
      clean(device.userAgent, 300),
      clean(device.platform, 80),
      clean(device.browser, 80)
    ].join("|"));

    const countryCode = clean(
      location.countryCode || "",
      3
    ).toUpperCase();

    const [recentEvents, previousEvents] = await Promise.all([
      getRecentEvents(
        uid,
        now - CONFIG.limits.failedLoginWindowMs
      ),
      getRecentEvents(
        uid,
        now - CONFIG.limits.historyWindowMs
      )
    ]);

    const failedEvents = recentEvents.filter(
      event => event.eventType === "failed"
    );

    const rapidEvents = recentEvents.filter(
      event => event.eventType === "success"
    );

    const previousSuccess = previousEvents.find(
      event => event.eventType === "success"
    );

    const newDevice = Boolean(
      previousSuccess &&
      previousSuccess.deviceHash !== deviceHash
    );

    const newCountry = Boolean(
      previousSuccess?.countryCode &&
      countryCode &&
      previousSuccess.countryCode !== countryCode
    );

    const ipChanged = Boolean(
      previousSuccess?.ipHash &&
      ipHash &&
      previousSuccess.ipHash !== ipHash
    );

    // Only a trusted external provider may set this signal.
    const impossibleTravel =
      location.impossibleTravel === true;

    const userAgent = clean(device.userAgent, 300);

    const suspiciousUserAgent =
      !userAgent ||
      /headless|crawler|scraper|bot/i.test(userAgent);

    const hour = new Date(now).getUTCHours();

    const unusualHour =
      hour >= 1 && hour <= 4;

    const risk = calculateRisk({
      failedLoginCount: Math.max(
        failedEvents.length,
        safeNumber(failedLoginCount)
      ),

      rapidLoginCount: rapidEvents.length + 1,
      newDevice,
      newCountry,
      ipChanged,
      impossibleTravel,
      suspiciousUserAgent,
      unusualHour
    });

    const eventRef = getUserRef(uid)
      .child("events")
      .push();

    const event = {
      eventId: eventRef.key,
      timestamp: now,
      eventType: safeEventType,

      deviceHash,
      ipHash,
      countryCode: countryCode || null,

      riskScore: risk.score,
      riskLevel: risk.level,
      indicators: risk.indicators
    };

    await eventRef.set(event);

    let aiAssessment = null;

    if (typeof aiAnalyzer === "function") {
      try {
        aiAssessment = await aiAnalyzer({
          uidHash: hash(uid),
          event: {
            eventType: safeEventType,
            deviceHash,
            countryCode
          },
          risk,
          historyCount: previousEvents.length
        });
      } catch {
        aiAssessment = {
          available: false,
          reason: "AI_PROVIDER_UNAVAILABLE"
        };
      }
    }

    const recommendations = [];

    if (risk.level === "high") {
      recommendations.push("require_additional_verification");
      recommendations.push("notify_account_owner");
      recommendations.push("review_recent_sessions");
    } else if (risk.level === "medium") {
      recommendations.push("monitor_next_login");
      recommendations.push("notify_if_activity_continues");
    } else {
      recommendations.push("continue_normal_monitoring");
    }

    return {
      success: true,
      eventId: eventRef.key,
      risk,
      recommendations,
      aiAssessment
    };
  }

  async function getAnomalyHistory({
    uid,
    limit = 30
  }) {
    validUid(uid);

    const safeLimit = Math.max(
      1,
      Math.min(100, Number(limit) || 30)
    );

    const snapshot = await getUserRef(uid)
      .child("events")
      .orderByChild("timestamp")
      .limitToLast(safeLimit)
      .once("value");

    return Object.values(snapshot.val() || {})
      .sort((a, b) => b.timestamp - a.timestamp);
  }

  async function getRiskSummary({ uid }) {
    const history = await getAnomalyHistory({
      uid,
      limit: 100
    });

    const highRisk = history.filter(
      event => event.riskLevel === "high"
    );

    const mediumRisk = history.filter(
      event => event.riskLevel === "medium"
    );

    const failed = history.filter(
      event => event.eventType === "failed"
    );

    return {
      success: true,
      totalEvents: history.length,
      failedLogins: failed.length,
      highRiskEvents: highRisk.length,
      mediumRiskEvents: mediumRisk.length,
      latestEvent: history[0] || null
    };
  }

  async function cleanupOldEvents({
    retentionDays = CONFIG.retentionDays
  } = {}) {
    const days = Math.max(
      7,
      Math.min(365, Number(retentionDays) || 90)
    );

    const cutoff =
      clock() - days * 24 * 60 * 60 * 1000;

    const snapshot = await root.once("value");
    const users = snapshot.val() || {};

    const updates = {};
    let deletedCount = 0;

    for (const [uid, data] of Object.entries(users)) {
      const events = data?.events || {};

      for (const [eventId, event] of Object.entries(events)) {
        if (safeNumber(event?.timestamp) < cutoff) {
          updates[`${uid}/events/${eventId}`] = null;
          deletedCount++;
        }
      }
    }

    if (deletedCount > 0) {
      await root.update(updates);
    }

    return {
      success: true,
      deletedCount,
      cleanedAt: clock()
    };
  }

  return Object.freeze({
    analyzeLogin,
    getAnomalyHistory,
    getRiskSummary,
    cleanupOldEvents
  });
}
