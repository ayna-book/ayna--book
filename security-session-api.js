
/* =========================================================
   AYNA BOOK
   SECURITY SESSION API
   File: functions/security-session-api.js

   Features:
   1. List active sessions
   2. Validate current session
   3. Revoke one session
   4. Revoke all sessions
   5. Security response headers
   6. Request validation
   7. Rate limiting hook
   8. Firebase ID token verification

   Runtime: Firebase Cloud Functions v2
   ========================================================= */

import { onRequest } from "firebase-functions/v2/https";

import {
  createSecuritySessionManager
} from "./security-session-manager.js";

const API_CONFIG = Object.freeze({
  region: "asia-southeast1",
  maxBodySize: 10 * 1024,
  maxRequestsPerMinute: 30,
  allowedMethods: ["GET", "POST", "OPTIONS"]
});

function sendJSON(res, status, data) {
  if (res.headersSent) return;

  res.status(status).json({
    application: "AYNA BOOK",
    success: status >= 200 && status < 300,
    timestamp: Date.now(),
    ...data
  });
}

function setSecurityHeaders(res) {
  res.set("X-Content-Type-Options", "nosniff");
  res.set("X-Frame-Options", "DENY");
  res.set("Referrer-Policy", "no-referrer");
  res.set("Cache-Control", "no-store");
  res.set("Pragma", "no-cache");
  res.set("Strict-Transport-Security", "max-age=31536000; includeSubDomains");
  res.set("Content-Security-Policy", "default-src 'none'; frame-ancestors 'none'");
}

function getBearerToken(req) {
  const header = req.get("authorization") || "";

  const match = header.match(/^Bearer\s+(.+)$/i);

  return match ? match[1].trim() : null;
}

function getRequestAction(req) {
  if (req.method === "GET") {
    return String(req.query.action || "list");
  }

  return String(req.body?.action || "");
}

function validateBody(req) {
  const contentLength = Number(
    req.get("content-length") || 0
  );

  if (contentLength > API_CONFIG.maxBodySize) {
    throw new Error("REQUEST_TOO_LARGE");
  }

  if (
    req.body &&
    typeof req.body !== "object"
  ) {
    throw new Error("INVALID_REQUEST_BODY");
  }
}

function createMemoryRateLimiter() {
  const requests = new Map();

  return function checkRateLimit(uid) {
    const now = Date.now();
    const windowMs = 60 * 1000;

    const current = requests.get(uid);

    if (!current || now - current.start >= windowMs) {
      requests.set(uid, {
        start: now,
        count: 1
      });

      return true;
    }

    current.count++;

    if (current.count > API_CONFIG.maxRequestsPerMinute) {
      return false;
    }

    return true;
  };
}

function getClientDevice(req) {
  return {
    deviceName: String(
      req.body?.device?.deviceName || "Unknown device"
    ).slice(0, 100),

    platform: String(
      req.body?.device?.platform || "Unknown"
    ).slice(0, 50),

    browser: String(
      req.body?.device?.browser || "Unknown"
    ).slice(0, 50),

    userAgent: String(
      req.get("user-agent") || ""
    ).slice(0, 300),

    // IP is hashed by the session manager.
    ip: String(
      req.ip || ""
    ).slice(0, 64)
  };
}

function mapError(error) {
  const code = String(error?.message || "");

  const errors = {
    MISSING_ID_TOKEN: [401, "Authentication required."],
    INVALID_USER_ID: [401, "Invalid user identity."],
    INVALID_SESSION_ID: [400, "Invalid session identifier."],
    SESSION_NOT_FOUND: [404, "Session not found."],
    SESSION_REVOKED: [401, "Session has been revoked."],
    SESSION_EXPIRED: [401, "Session has expired."],
    SESSION_AUTH_TIME_MISMATCH: [401, "Session authentication mismatch."],
    MAXIMUM_ACTIVE_SESSIONS_REACHED: [429, "Maximum active sessions reached."],
    REQUEST_TOO_LARGE: [413, "Request is too large."],
    INVALID_REQUEST_BODY: [400, "Invalid request body."]
  };

  return errors[code] || [500, "Internal server error."];
}

export function createSecuritySessionApi({
  database,
  auth
}) {
  if (!database || !auth) {
    throw new Error(
      "Firebase Admin database and auth are required."
    );
  }

  const sessionManager = createSecuritySessionManager({
    database,
    auth
  });

  const rateLimit = createMemoryRateLimiter();

  return onRequest(
    {
      region: API_CONFIG.region,
      cors: false,
      timeoutSeconds: 30,
      memory: "256MiB"
    },
    async (req, res) => {
      setSecurityHeaders(res);

      try {
        if (req.method === "OPTIONS") {
          return sendJSON(res, 405, {
            error: "Method not allowed."
          });
        }

        if (!API_CONFIG.allowedMethods.includes(req.method)) {
          return sendJSON(res, 405, {
            error: "Method not allowed."
          });
        }

        validateBody(req);

        const idToken = getBearerToken(req);

        if (!idToken) {
          return sendJSON(res, 401, {
            error: "Authentication required."
          });
        }

        // Firebase Admin verifies the token.
        const decoded = await auth.verifyIdToken(
          idToken,
          true
        );

        if (!decoded?.uid) {
          return sendJSON(res, 401, {
            error: "Invalid authentication."
          });
        }

        if (!rateLimit(decoded.uid)) {
          return sendJSON(res, 429, {
            error: "Too many requests."
          });
        }

        const action = getRequestAction(req);

        switch (action) {
          case "list": {
            const sessions = await sessionManager.listSessions({
              idToken
            });

            return sendJSON(res, 200, {
              action,
              sessions
            });
          }

          case "create": {
            if (req.method !== "POST") {
              return sendJSON(res, 405, {
                error: "POST required."
              });
            }

            const result = await sessionManager.createSession({
              idToken,
              device: getClientDevice(req)
            });

            return sendJSON(res, 201, {
              action,
              ...result
            });
          }

          case "validate": {
            if (req.method !== "POST") {
              return sendJSON(res, 405, {
                error: "POST required."
              });
            }

            const result = await sessionManager.validateSession({
              idToken,
              sessionId: req.body?.sessionId
            });

            return sendJSON(res, 200, {
              action,
              ...result
            });
          }

          case "revoke": {
            if (req.method !== "POST") {
              return sendJSON(res, 405, {
                error: "POST required."
              });
            }

            const result = await sessionManager.revokeSession({
              idToken,
              sessionId: req.body?.sessionId
            });

            return sendJSON(res, 200, {
              action,
              ...result
            });
          }

          case "revoke-all": {
            if (req.method !== "POST") {
              return sendJSON(res, 405, {
                error: "POST required."
              });
            }

            const result = await sessionManager.revokeAllSessions({
              idToken,
              revokeFirebaseRefreshTokens: true
            });

            return sendJSON(res, 200, {
              action,
              ...result
            });
          }

          case "status": {
            if (req.method !== "POST") {
              return sendJSON(res, 405, {
                error: "POST required."
              });
            }

            const result =
              await sessionManager.getSessionSecurityStatus({
                idToken,
                sessionId: req.body?.sessionId
              });

            return sendJSON(res, 200, {
              action,
              ...result
            });
          }

          default:
            return sendJSON(res, 400, {
              error: "Unknown session action."
            });
        }
      } catch (error) {
        const [status, message] = mapError(error);

        // Do not expose internal stack traces or secrets.
        return sendJSON(res, status, {
          error: message
        });
      }
    }
  );
}
