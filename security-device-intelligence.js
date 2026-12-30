
/* =========================================================
   AYNA BOOK
   SECURITY DEVICE INTELLIGENCE ENGINE
   File: functions/security-device-intelligence.js

   Features:
   1. Device fingerprint hashing
   2. New device detection
   3. Login history
   4. Suspicious login analysis
   5. Risk scoring
   6. Device trust management
   7. Device revocation
   8. Login anomaly detection
   9. Device history cleanup
   10. AI provider integration interface

   Runtime: Firebase Cloud Functions / Node.js
   ========================================================= */

import {
  createHash,
  randomUUID
} from "node:crypto";

const CONFIG = Object.freeze({
  databasePath: "security_device_intelligence",
  maximumHistory: 50,
  maximumDevices: 30,
  historyRetentionDays: 90,
  trustedDeviceDurationDays: 90,

  riskLevels: {
    low: 25,
    medium: 50,
    high: 75
  },

  suspiciousThreshold: 50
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

function safeTimestamp(value) {
  const timestamp = Number(value);

  if (!Number.isFinite(timestamp) || timestamp <= 0) {
    return Date.now();
  }

  return timestamp;
}

function normalizeDevice(device = {}) {
  const userAgent = clean(device.userAgent, 300);
  const platform = clean(device.platform, 80);
  const browser = clean(device.browser, 80);
  const deviceName = clean(device.deviceName, 100);

  const fingerprintSource = [
    userAgent,
    platform,
    browser
  ].join("|");

  return {
    deviceId: hash(fingerprintSource),
    deviceName: deviceName || "Unknown device",
    platform,
    browser,
    userAgentHash: userAgent ? hash(userAgent) : null,
    ipHash: device.ip ? hash(clean(device.ip, 64)) : null,
    countryCode: clean(device.countryCode, 3).toUpperCase()
  };
}

function calculateRisk({
  isNewDevice,
  ipChanged,
  countryChanged,
  impossibleTravel,
  unusualHour,
  failedAttempts
}) {
  let score = 0;
  const reasons = [];

  if (isNewDevice) {
    score += 25;
    reasons.push("new_device");
  }

  if (ipChanged) {
    score += 10;
    reasons.push("ip_changed");
  }

  if (countryChanged) {
    score += 25;
    reasons.push("country_changed");
  }

  if (impossibleTravel) {
    score += 35;
    reasons.push("impossible_travel");
  }

  if (unusualHour) {
    score += 5;
    reasons.push("unusual_login_hour");
  }

  if (failedAttempts >= 3) {
    score += 20;
    reasons.push("multiple_failed_attempts");
  }

  score = Math.min(100, score);

  let level = "low";

  if (score >= CONFIG.riskLevels.high) {
    level = "high";
  } else if (score >= CONFIG.riskLevels.medium) {
    level = "medium";
  }

  return {
    score,
    level,
    reasons,
    requiresReview:
      score >= CONFIG.suspiciousThreshold
  };
}

export function createDeviceIntelligence({
  database,
  clock = () => Date.now(),
  aiAnalyzer = null
}) {
  if (!database) {
    throw new Error("Firebase database is required.");
  }

  const root = database.ref(CONFIG.databasePath);

  function userRef(uid) {
    if (
      typeof uid !== "string" ||
      !uid.trim() ||
      uid.length > 128
    ) {
      throw new Error("INVALID_USER_ID");
    }

    return root.child(uid);
  }

  async function getPreviousHistory(uid) {
    const snapshot = await userRef(uid)
      .child("login_history")
      .orderByChild("timestamp")
      .limitToLast(CONFIG.maximumHistory)
      .once("value");

    return Object.values(snapshot.val() || {})
      .sort((a, b) => b.timestamp - a.timestamp);
  }

  async function registerLogin({
    uid,
    device = {},
    location = {},
    failedAttempts = 0
  }) {
    const now = clock();

    const normalized = normalizeDevice(device);
    const history = await getPreviousHistory(uid);

    const deviceSnapshot = await userRef(uid)
      .child("devices")
      .child(normalized.deviceId)
      .once("value");

    const previousDevice = deviceSnapshot.val();

    const latestLogin = history[0] || null;

    const isNewDevice = !previousDevice;

    const ipChanged = Boolean(
      latestLogin?.ipHash &&
      normalized.ipHash &&
      latestLogin.ipHash !== normalized.ipHash
    );

    const previousCountry = latestLogin?.countryCode || "";

    const currentCountry = clean(
      location.countryCode || normalized.countryCode,
      3
    ).toUpperCase();

    const countryChanged = Boolean(
      previousCountry &&
      currentCountry &&
      previousCountry !== currentCountry
    );

    // This is only a provider-supplied signal.
    // Do not infer physical travel from IP addresses alone.
    const impossibleTravel =
      location.impossibleTravel === true;

    const hour = new Date(now).getUTCHours();

    const unusualHour =
      hour >= 1 && hour <= 4;

    const risk = calculateRisk({
      isNewDevice,
      ipChanged,
      countryChanged,
      impossibleTravel,
      unusualHour,
      failedAttempts: Math.max(
        0,
        Number(failedAttempts) || 0
      )
    });

    const eventId = randomUUID();

    const record = {
      eventId,
      deviceId: normalized.deviceId,
      timestamp: now,

      ipHash: normalized.ipHash,
      countryCode: currentCountry || null,

      riskScore: risk.score,
      riskLevel: risk.level,
      riskReasons: risk.reasons,

      isNewDevice,
      status: "success"
    };

    const updates = {};

    updates[`login_history/${eventId}`] = record;

    updates[`devices/${normalized.deviceId}`] = {
      ...normalized,
      firstSeenAt: previousDevice?.firstSeenAt || now,
      lastSeenAt: now,
      loginCount: Number(previousDevice?.loginCount || 0) + 1,
      status: previousDevice?.status || "active",
      trustedUntil: previousDevice?.trustedUntil || null
    };

    await userRef(uid).update(updates);

    let aiAssessment = null;

    if (typeof aiAnalyzer === "function") {
      try {
        aiAssessment = await aiAnalyzer({
          uidHash: hash(uid),
          device: {
            deviceId: normalized.deviceId,
            platform: normalized.platform,
            browser: normalized.browser
          },
          risk,
          recentLoginCount: history.length
        });
      } catch {
        aiAssessment = {
          available: false,
          reason: "AI_ANALYSIS_UNAVAILABLE"
        };
      }
    }

    return {
      success: true,
      eventId,
      deviceId: normalized.deviceId,
      isNewDevice,
      risk,
      aiAssessment
    };
  }

  async function getDevices({ uid }) {
    const snapshot = await userRef(uid)
      .child("devices")
      .once("value");

    const devices = snapshot.val() || {};

    return Object.entries(devices).map(
      ([deviceId, device]) => ({
        deviceId,
        deviceName: device.deviceName,
        platform: device.platform,
        browser: device.browser,
        firstSeenAt: device.firstSeenAt,
        lastSeenAt: device.lastSeenAt,
        loginCount: device.loginCount,
        status: device.status,
        trustedUntil: device.trustedUntil
      })
    );
  }

  async function getLoginHistory({
    uid,
    limit = 20
  }) {
    const safeLimit = Math.max(
      1,
      Math.min(50, Number(limit) || 20)
    );

    const snapshot = await userRef(uid)
      .child("login_history")
      .orderByChild("timestamp")
      .limitToLast(safeLimit)
      .once("value");

    return Object.values(snapshot.val() || {})
      .sort((a, b) => b.timestamp - a.timestamp);
  }

  async function trustDevice({
    uid,
    deviceId,
    durationDays = CONFIG.trustedDeviceDurationDays
  }) {
    if (
      typeof deviceId !== "string" ||
      !/^[a-f0-9]{64}$/i.test(deviceId)
    ) {
      throw new Error("INVALID_DEVICE_ID");
    }

    const deviceRef = userRef(uid)
      .child("devices")
      .child(deviceId);

    const snapshot = await deviceRef.once("value");

    if (!snapshot.exists()) {
      throw new Error("DEVICE_NOT_FOUND");
    }

    const device = snapshot.val();

    if (device.status === "revoked") {
      throw new Error("DEVICE_REVOKED");
    }

    const days = Math.max(
      1,
      Math.min(180, Number(durationDays) || 90)
    );

    const now = clock();

    await deviceRef.update({
      trustedUntil: now + days * 24 * 60 * 60 * 1000,
      trustedAt: now
    });

    return {
      success: true,
      deviceId,
      trustedUntil: now + days * 24 * 60 * 60 * 1000
    };
  }

  async function revokeDevice({
    uid,
    deviceId
  }) {
    if (
      typeof deviceId !== "string" ||
      !/^[a-f0-9]{64}$/i.test(deviceId)
    ) {
      throw new Error("INVALID_DEVICE_ID");
    }

    const deviceRef = userRef(uid)
      .child("devices")
      .child(deviceId);

    const snapshot = await deviceRef.once("value");

    if (!snapshot.exists()) {
      throw new Error("DEVICE_NOT_FOUND");
    }

    const now = clock();

    await deviceRef.update({
      status: "revoked",
      revokedAt: now,
      trustedUntil: null
    });

    return {
      success: true,
      deviceId,
      revokedAt: now
    };
  }

  async function cleanupHistory({
    retentionDays = CONFIG.historyRetentionDays
  } = {}) {
    const cutoff =
      clock() -
      Math.max(7, Number(retentionDays) || 90) *
      24 * 60 * 60 * 1000;

    const snapshot = await root.once("value");
    const users = snapshot.val() || {};

    const updates = {};
    let deletedCount = 0;

    for (const [uid, data] of Object.entries(users)) {
      const history = data?.login_history || {};

      for (const [eventId, event] of Object.entries(history)) {
        if (Number(event?.timestamp || 0) < cutoff) {
          updates[`${uid}/login_history/${eventId}`] = null;
          deletedCount++;
        }
      }
    }

    if (deletedCount) {
      await root.update(updates);
    }

    return {
      success: true,
      deletedCount,
      cleanedAt: clock()
    };
  }

  async function getSecuritySummary({ uid }) {
    const [devices, history] = await Promise.all([
      getDevices({ uid }),
      getLoginHistory({ uid, limit: 20 })
    ]);

    const activeDevices = devices.filter(
      device => device.status === "active"
    );

    const trustedDevices = activeDevices.filter(
      device =>
        Number(device.trustedUntil || 0) > clock()
    );

    const suspiciousLogins = history.filter(
      event => Number(event.riskScore || 0) >=
        CONFIG.suspiciousThreshold
    );

    return {
      success: true,

      totalDevices: devices.length,
      activeDevices: activeDevices.length,
      trustedDevices: trustedDevices.length,
      revokedDevices: devices.filter(
        device => device.status === "revoked"
      ).length,

      recentLogins: history.length,
      suspiciousLogins: suspiciousLogins.length,

      latestLogin: history[0] || null
    };
  }

  return Object.freeze({
    registerLogin,
    getDevices,
    getLoginHistory,
    trustDevice,
    revokeDevice,
    cleanupHistory,
    getSecuritySummary
  });
}
