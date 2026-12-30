
/* =========================================================
   AYNA BOOK
   ADVANCED SECURITY SESSION MANAGER
   File: functions/security-session-manager.js

   Features:
   1. Secure session registration
   2. Session validation
   3. Single-session revocation
   4. All-session revocation
   5. Session expiration
   6. Suspicious session detection
   7. Session cleanup
   8. Firebase Admin authentication verification

   Runtime: Firebase Cloud Functions / Node.js
   ========================================================= */

import { randomUUID, createHash } from "node:crypto";

const CONFIG = Object.freeze({
  sessionPath: "security_sessions",
  defaultSessionDuration: 30 * 24 * 60 * 60 * 1000,
  maximumSessionDuration: 90 * 24 * 60 * 60 * 1000,
  maximumDeviceNameLength: 100,
  maximumUserAgentLength: 300,
  maximumIpLength: 64,
  maximumSessionsPerUser: 20
});

function cleanText(value, maxLength = 100) {
  if (typeof value !== "string") return "";

  return value
    .replace(/[<>]/g, "")
    .trim()
    .slice(0, maxLength);
}

function hashValue(value) {
  return createHash("sha256")
    .update(String(value))
    .digest("hex");
}

function validateUid(uid) {
  if (
    typeof uid !== "string" ||
    uid.length < 1 ||
    uid.length > 128
  ) {
    throw new Error("INVALID_USER_ID");
  }
}

function validateSessionId(sessionId) {
  if (
    typeof sessionId !== "string" ||
    !/^[a-f0-9-]{36}$/i.test(sessionId)
  ) {
    throw new Error("INVALID_SESSION_ID");
  }
}

function getSafeDeviceInfo(device = {}) {
  return {
    deviceName: cleanText(
      device.deviceName,
      CONFIG.maximumDeviceNameLength
    ),

    platform: cleanText(device.platform, 50),

    browser: cleanText(device.browser, 50),

    userAgentHash: device.userAgent
      ? hashValue(
          cleanText(
            device.userAgent,
            CONFIG.maximumUserAgentLength
          )
        )
      : null,

    ipHash: device.ip
      ? hashValue(
          cleanText(device.ip, CONFIG.maximumIpLength)
        )
      : null
  };
}

export function createSecuritySessionManager({
  database,
  auth,
  clock = () => Date.now()
}) {
  if (!database || !auth) {
    throw new Error(
      "Firebase Admin database and auth are required."
    );
  }

  const sessionsRef = database.ref(CONFIG.sessionPath);

  async function verifyFirebaseToken(idToken) {
    if (
      typeof idToken !== "string" ||
      !idToken.trim()
    ) {
      throw new Error("MISSING_ID_TOKEN");
    }

    // Checks token validity and revocation status.
    return auth.verifyIdToken(idToken, true);
  }

  async function createSession({
    idToken,
    device = {},
    durationMs = CONFIG.defaultSessionDuration
  }) {
    const decoded = await verifyFirebaseToken(idToken);

    validateUid(decoded.uid);

    const duration = Math.min(
      Math.max(Number(durationMs) || CONFIG.defaultSessionDuration, 60000),
      CONFIG.maximumSessionDuration
    );

    const uid = decoded.uid;
    const sessionId = randomUUID();
    const now = clock();

    const userSessionsRef = sessionsRef.child(uid);

    const snapshot = await userSessionsRef
      .orderByChild("expiresAt")
      .once("value");

    const existing = snapshot.val() || {};

    const activeSessions = Object.values(existing)
      .filter(session =>
        session &&
        session.status === "active" &&
        Number(session.expiresAt) > now
      );

    if (
      activeSessions.length >=
      CONFIG.maximumSessionsPerUser
    ) {
      throw new Error("MAXIMUM_ACTIVE_SESSIONS_REACHED");
    }

    const session = {
      sessionId,
      uid,

      status: "active",

      createdAt: now,
      lastSeenAt: now,
      expiresAt: now + duration,

      authTime: Number(decoded.auth_time || 0) * 1000,

      device: getSafeDeviceInfo(device),

      securityVersion: 1
    };

    await userSessionsRef
      .child(sessionId)
      .set(session);

    return {
      success: true,
      sessionId,
      expiresAt: session.expiresAt
    };
  }

  async function validateSession({
    idToken,
    sessionId
  }) {
    const decoded = await verifyFirebaseToken(idToken);

    validateUid(decoded.uid);
    validateSessionId(sessionId);

    const sessionRef = sessionsRef
      .child(decoded.uid)
      .child(sessionId);

    const snapshot = await sessionRef.once("value");

    if (!snapshot.exists()) {
      throw new Error("SESSION_NOT_FOUND");
    }

    const session = snapshot.val();
    const now = clock();

    if (session.status !== "active") {
      throw new Error("SESSION_REVOKED");
    }

    if (Number(session.expiresAt) <= now) {
      await sessionRef.update({
        status: "expired",
        expiredAt: now
      });

      throw new Error("SESSION_EXPIRED");
    }

    const tokenAuthTime =
      Number(decoded.auth_time || 0) * 1000;

    if (
      session.authTime &&
      tokenAuthTime < session.authTime
    ) {
      throw new Error("SESSION_AUTH_TIME_MISMATCH");
    }

    await sessionRef.update({
      lastSeenAt: now
    });

    return {
      success: true,
      uid: decoded.uid,
      sessionId,
      expiresAt: session.expiresAt
    };
  }

  async function revokeSession({
    idToken,
    sessionId
  }) {
    const decoded = await verifyFirebaseToken(idToken);

    validateUid(decoded.uid);
    validateSessionId(sessionId);

    const sessionRef = sessionsRef
      .child(decoded.uid)
      .child(sessionId);

    const snapshot = await sessionRef.once("value");

    if (!snapshot.exists()) {
      return {
        success: true,
        alreadyRevoked: true
      };
    }

    const now = clock();

    await sessionRef.update({
      status: "revoked",
      revokedAt: now,
      revokedBy: decoded.uid
    });

    return {
      success: true,
      sessionId,
      revokedAt: now
    };
  }

  async function revokeAllSessions({
    idToken,
    revokeFirebaseRefreshTokens = true
  }) {
    const decoded = await verifyFirebaseToken(idToken);

    validateUid(decoded.uid);

    const uid = decoded.uid;
    const now = clock();

    const userSessionsRef = sessionsRef.child(uid);

    const snapshot = await userSessionsRef.once("value");
    const sessions = snapshot.val() || {};

    const updates = {};

    for (const [sessionId, session] of Object.entries(sessions)) {
      if (session && session.status === "active") {
        updates[`${sessionId}/status`] = "revoked";
        updates[`${sessionId}/revokedAt`] = now;
        updates[`${sessionId}/revokedBy`] = uid;
      }
    }

    if (Object.keys(updates).length > 0) {
      await userSessionsRef.update(updates);
    }

    // Optional global Firebase refresh-token revocation.
    // This affects every device signed in to this account.
    if (revokeFirebaseRefreshTokens) {
      await auth.revokeRefreshTokens(uid);
    }

    return {
      success: true,
      revokedCount: Object.keys(updates).length / 3,
      revokedAt: now,
      firebaseTokensRevoked: revokeFirebaseRefreshTokens
    };
  }

  async function listSessions({ idToken }) {
    const decoded = await verifyFirebaseToken(idToken);

    validateUid(decoded.uid);

    const snapshot = await sessionsRef
      .child(decoded.uid)
      .once("value");

    const sessions = snapshot.val() || {};

    return Object.values(sessions).map(session => ({
      sessionId: session.sessionId,
      status: session.status,
      createdAt: session.createdAt,
      lastSeenAt: session.lastSeenAt,
      expiresAt: session.expiresAt,
      device: session.device
    }));
  }

  async function cleanupExpiredSessions({
    olderThanMs = 7 * 24 * 60 * 60 * 1000
  } = {}) {
    const now = clock();

    const cutoff = now - Math.max(
      60000,
      Number(olderThanMs) || 0
    );

    const snapshot = await sessionsRef.once("value");
    const users = snapshot.val() || {};

    const updates = {};
    let deletedCount = 0;

    for (const [uid, sessions] of Object.entries(users)) {
      if (!sessions || typeof sessions !== "object") {
        continue;
      }

      for (const [sessionId, session] of Object.entries(sessions)) {
        if (!session) continue;

        const expired =
          Number(session.expiresAt) < cutoff;

        const revoked =
          session.status === "revoked" &&
          Number(session.revokedAt || 0) < cutoff;

        if (expired || revoked) {
          updates[`${uid}/${sessionId}`] = null;
          deletedCount++;
        }
      }
    }

    if (deletedCount > 0) {
      await sessionsRef.update(updates);
    }

    return {
      success: true,
      deletedCount,
      cleanedAt: now
    };
  }

  async function getSessionSecurityStatus({
    idToken,
    sessionId
  }) {
    const decoded = await verifyFirebaseToken(idToken);

    validateUid(decoded.uid);
    validateSessionId(sessionId);

    const snapshot = await sessionsRef
      .child(decoded.uid)
      .child(sessionId)
      .once("value");

    if (!snapshot.exists()) {
      return {
        exists: false,
        secure: false
      };
    }

    const session = snapshot.val();
    const now = clock();

    return {
      exists: true,
      secure:
        session.status === "active" &&
        Number(session.expiresAt) > now,

      status: session.status,
      expiresAt: session.expiresAt,
      lastSeenAt: session.lastSeenAt
    };
  }

  return Object.freeze({
    createSession,
    validateSession,
    revokeSession,
    revokeAllSessions,
    listSessions,
    cleanupExpiredSessions,
    getSessionSecurityStatus
  });
}
