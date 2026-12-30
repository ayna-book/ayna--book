
"use strict";

/**
 * =========================================================
 * AYNA BOOK
 * SECURITY ALERT API
 *
 * File: functions/security-alert-api.js
 *
 * Firebase Cloud Functions v2
 * Firebase Admin SDK
 *
 * Connects:
 * 27. notification-security-monitor.js
 * 28. security-alert-dashboard.js
 *
 * Node.js ES Module
 * =========================================================
 */

import { onRequest } from "firebase-functions/v2/https";

import {
  getSecurityAlerts,
  resolveSecurityAlert
} from "./notification-security-monitor.js";

import {
  recordSecurityActivity
} from "./notification-security-monitor.js";

import {
  writeNotificationAudit
} from "./notification-audit.js";

import {
  checkRateLimit
} from "./notification-security.js";

/* =========================================================
   1. CONFIGURATION
========================================================= */

const API_CONFIG = Object.freeze({

  region: "asia-southeast1",

  endpoint: "/api/security-alerts",

  maxRequestBytes: 10000,

  maxAlerts: 200,

  corsOrigins: [],

  allowedMethods: [
    "GET",
    "POST",
    "OPTIONS"
  ]

});

/* =========================================================
   2. RESPONSE HELPERS
========================================================= */

function sendJSON(res, status, data) {

  res.status(status);

  res.set("Content-Type", "application/json");

  res.set("Cache-Control", "no-store");

  res.set("X-Content-Type-Options", "nosniff");

  res.set("Referrer-Policy", "no-referrer");

  return res.json(data);

}

function success(res, data) {

  return sendJSON(res, 200, {

    success: true,

    data

  });

}

function failure(res, status, message) {

  return sendJSON(res, status, {

    success: false,

    error: message

  });

}

/* =========================================================
   3. INPUT VALIDATION
========================================================= */

function safeText(value, max = 300) {

  if (typeof value !== "string") {
    return "";
  }

  return value
    .replace(/[\u0000-\u001F\u007F]/g, "")
    .slice(0, max)
    .trim();

}

function validateAlertId(id) {

  return (
    typeof id === "string" &&
    /^[a-f0-9-]{36}$/i.test(id)
  );

}

/* =========================================================
   4. CORS
========================================================= */

function applyCors(req, res) {

  const origin = req.get("origin");

  if (!origin) {
    return true;
  }

  const allowed = API_CONFIG.corsOrigins.includes(
    origin
  );

  if (!allowed) {
    return false;
  }

  res.set("Access-Control-Allow-Origin", origin);

  res.set("Vary", "Origin");

  res.set(
    "Access-Control-Allow-Headers",
    "Authorization, Content-Type"
  );

  res.set(
    "Access-Control-Allow-Methods",
    "GET, POST, OPTIONS"
  );

  return true;

}

/* =========================================================
   5. AUTHENTICATION
========================================================= */

async function authenticateAdmin(req, adminAuth) {

  const header = req.get("authorization") || "";

  const match = header.match(/^Bearer\s+(.+)$/i);

  if (!match) {

    const error = new Error(
      "Authentication required."
    );

    error.statusCode = 401;

    throw error;

  }

  let decoded;

  try {

    decoded = await adminAuth.verifyIdToken(
      match[1],
      true
    );

  } catch {

    const error = new Error(
      "Invalid or expired authentication token."
    );

    error.statusCode = 401;

    throw error;

  }

  if (decoded.admin !== true) {

    const error = new Error(
      "Administrator permission required."
    );

    error.statusCode = 403;

    throw error;

  }

  return decoded;

}

/* =========================================================
   6. REQUEST SIZE
========================================================= */

function validateRequestSize(req) {

  const length = Number(
    req.get("content-length") || 0
  );

  if (length > API_CONFIG.maxRequestBytes) {

    const error = new Error(
      "Request body too large."
    );

    error.statusCode = 413;

    throw error;

  }

}

/* =========================================================
   7. RATE LIMIT
========================================================= */

async function enforceAdminRateLimit(db, uid) {

  const result = await checkRateLimit({

    db,

    uid,

    action: "security_dashboard",

    limits: {

      minute: 30,

      hour: 300,

      day: 1000

    }

  });

  if (!result.allowed) {

    const error = new Error(
      "Too many dashboard requests."
    );

    error.statusCode = 429;

    throw error;

  }

}

/* =========================================================
   8. LIST ALERTS
========================================================= */

async function listAlerts(db, query) {

  const limit = Math.min(

    API_CONFIG.maxAlerts,

    Math.max(1, Number(query.limit) || 50)

  );

  const status = query.status || "open";

  if (
    !["open", "resolved", "all"].includes(status)
  ) {

    const error = new Error(
      "Invalid alert status."
    );

    error.statusCode = 400;

    throw error;

  }

  const alerts = await getSecurityAlerts({

    db,

    limit,

    status

  });

  return {

    alerts,

    count: alerts.length,

    status

  };

}

/* =========================================================
   9. RESOLVE ALERT
========================================================= */

async function resolveAlert(db, uid, body) {

  const alertId = body.alertId;

  const resolution = safeText(
    body.resolution,
    300
  );

  if (!validateAlertId(alertId)) {

    const error = new Error(
      "Invalid alert ID."
    );

    error.statusCode = 400;

    throw error;

  }

  if (resolution.length < 5) {

    const error = new Error(
      "Resolution details are required."
    );

    error.statusCode = 400;

    throw error;

  }

  const result = await resolveSecurityAlert({

    db,

    alertId,

    adminUid: uid,

    resolution

  });

  return result;

}

/* =========================================================
   10. MAIN HANDLER
========================================================= */

export function createSecurityAlertApi({

  db,

  adminAuth

}) {

  if (!db || !adminAuth) {

    throw new Error(
      "Firebase Admin database and auth are required."
    );

  }

  return async function securityAlertHandler(
    req,
    res
  ) {

    try {

      /* CORS */

      if (!applyCors(req, res)) {

        return failure(
          res,
          403,
          "Origin not allowed."
        );

      }

      /* OPTIONS */

      if (req.method === "OPTIONS") {

        return res.status(204).send("");

      }

      /* Method */

      if (
        !API_CONFIG.allowedMethods.includes(req.method)
      ) {

        res.set("Allow", "GET, POST, OPTIONS");

        return failure(
          res,
          405,
          "Method not allowed."
        );

      }

      /* Request size */

      validateRequestSize(req);

      /* Authentication */

      const admin = await authenticateAdmin(
        req,
        adminAuth
      );

      /* Rate limit */

      await enforceAdminRateLimit(
        db,
        admin.uid
      );

      /* GET */

      if (req.method === "GET") {

        const action = safeText(
          req.query.action,
          50
        );

        if (action === "list") {

          const data = await listAlerts(
            db,
            req.query
          );

          return success(res, data);

        }

        return failure(
          res,
          400,
          "Unknown GET action."
        );

      }

      /* POST */

      if (req.method === "POST") {

        const body = req.body || {};

        const action = safeText(
          body.action,
          50
        );

        if (action === "resolve") {

          const result = await resolveAlert(
            db,
            admin.uid,
            body
          );

          await recordSecurityActivity({

            db,

            uid: admin.uid,

            type: "notification_request",

            metadata: {

              action: "security_alert_resolved",

              alertId: body.alertId

            }

          });

          await writeNotificationAudit({

            db,

            actorUid: admin.uid,

            event: "admin_action",

            metadata: {

              action: "security_alert_resolved",

              alertId: body.alertId

            }

          });

          return success(res, result);

        }

        return failure(
          res,
          400,
          "Unknown POST action."
        );

      }

    } catch (error) {

      const status = Number(
        error.statusCode
      ) || 500;

      if (status >= 500) {

        console.error(
          "Security Alert API Error:",
          error.message
        );

      }

      return failure(

        res,

        status,

        status >= 500
          ? "Internal server error."
          : error.message

      );

    }

  };

}

/* =========================================================
   11. FIREBASE FUNCTION EXPORT
========================================================= */

import { getDatabase } from "firebase-admin/database";

import { getAuth } from "firebase-admin/auth";

const database = getDatabase();

const adminAuth = getAuth();

export const securityAlertApi = onRequest(

  {

    region: API_CONFIG.region,

    timeoutSeconds: 30,

    memory: "256MiB",

    maxInstances: 5,

    cors: false

  },

  createSecurityAlertApi({

    db: database,

    adminAuth

  })

);
