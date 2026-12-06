
/* ============================================================
   AYNA BOOK ★
   FILE: backend/admin-activity-api.js

   SERVER-SIDE ADMIN ACTIVITY API

   Features:
   1. Admin authentication using Firebase ID Token
   2. Server-side activity logging
   3. Admin activity history
   4. Security event history
   5. Configuration change audit records
   6. Pagination
   7. Input validation
   8. Restricted admin access

   Runtime:
   Node.js 20+
   Express 4+
   Firebase Admin SDK

   IMPORTANT:
   Mount this router inside the existing admin-api.js server.
   Do not initialize a second Express server here.
   ============================================================ */

import express from "express";

import {
  getAuth
} from "firebase-admin/auth";

import {
  getDatabase
} from "firebase-admin/database";


const router = express.Router();


/* ============================================================
   CONFIGURATION
   ============================================================ */

const CONFIG = Object.freeze({

  activityPath: "adminActivityLogs",

  securityPath: "adminSecurityLogs",

  configurationPath: "adminConfigurationLogs",

  maximumLimit: 100,

  defaultLimit: 25,

  maximumTextLength: 500,

  allowedConfigurationKeys: [

    "maintenanceMode",

    "registrationEnabled",

    "publicProfileEnabled",

    "qrSharingEnabled",

    "aiFeatureEnabled"

  ]

});


/* ============================================================
   DATABASE
   ============================================================ */

function database() {

  return getDatabase();

}


/* ============================================================
   SAFE VALUE HELPERS
   ============================================================ */

function cleanText(value, max = CONFIG.maximumTextLength) {

  if (typeof value !== "string") {
    return "";
  }

  return value
    .trim()
    .slice(0, max);

}


function safeLimit(value) {

  const number = Number(value);

  if (!Number.isFinite(number)) {
    return CONFIG.defaultLimit;
  }

  return Math.max(
    1,
    Math.min(
      Math.floor(number),
      CONFIG.maximumLimit
    )
  );

}


function sendError(res, status, message) {

  return res.status(status).json({

    success: false,

    message

  });

}


/* ============================================================
   AUTHENTICATION

   Requires:
   Authorization: Bearer FIREBASE_ID_TOKEN

   Admin access is verified by the Firebase Custom Claim:
   admin === true

   Never trust a client-supplied UID or admin flag.
   ============================================================ */

async function requireAdmin(req, res, next) {

  try {

    const header = req.headers.authorization || "";

    if (!header.startsWith("Bearer ")) {

      return sendError(
        res,
        401,
        "Authentication token required."
      );

    }

    const token = header.slice(7).trim();

    if (!token) {

      return sendError(
        res,
        401,
        "Invalid authentication token."
      );

    }

    const decoded = await getAuth().verifyIdToken(
      token,
      true
    );

    if (!decoded.uid) {

      return sendError(
        res,
        401,
        "Invalid user identity."
      );

    }

    if (decoded.email_verified !== true) {

      return sendError(
        res,
        403,
        "Verified email required."
      );

    }

    if (decoded.admin !== true) {

      return sendError(
        res,
        403,
        "Administrator permission required."
      );

    }

    req.adminUser = {

      uid: decoded.uid,

      email: decoded.email || null

    };

    next();

  } catch (error) {

    console.error(
      "[AYNA ADMIN AUTH]",
      error.message
    );

    return sendError(
      res,
      401,
      "Authentication failed."
    );

  }

}


/* ============================================================
   SERVER-SIDE AUDIT WRITER

   These records are written using Firebase Admin SDK.
   The client cannot directly write through this API.
   ============================================================ */

async function writeAudit(
  path,
  admin,
  eventType,
  details = {}
) {

  const reference = database()
    .ref(path)
    .push();

  const record = {

    eventId: reference.key,

    actorUID: admin.uid,

    actorEmail: admin.email,

    eventType,

    details,

    createdAt: Date.now(),

    source: "server",

    schemaVersion: 1

  };

  await reference.set(record);

  return record;

}


/* ============================================================
   LOG ADMIN API ACCESS

   This records verified admin access to the activity API.
   It does NOT claim to be a complete Firebase login history.
   ============================================================ */

async function logAdminAccess(req) {

  return writeAudit(

    CONFIG.activityPath,

    req.adminUser,

    "ADMIN_ACTIVITY_API_ACCESS",

    {

      method: req.method,

      route: req.path

    }

  );

}


/* ============================================================
   GET ACTIVITY LOGS

   GET /api/admin/activity?limit=25
   ============================================================ */

router.get(
  "/activity",
  requireAdmin,
  async (req, res) => {

    try {

      await logAdminAccess(req);

      const limit = safeLimit(req.query.limit);

      const snapshot = await database()
        .ref(CONFIG.activityPath)
        .orderByChild("createdAt")
        .limitToLast(limit)
        .get();

      const records = [];

      snapshot.forEach(child => {

        records.push(child.val());

      });

      records.reverse();

      return res.json({

        success: true,

        count: records.length,

        records

      });

    } catch (error) {

      console.error(
        "[AYNA ACTIVITY GET]",
        error
      );

      return sendError(
        res,
        500,
        "Unable to load admin activity."
      );

    }

  }
);


/* ============================================================
   GET SECURITY EVENTS

   GET /api/admin/activity/security?limit=25
   ============================================================ */

router.get(
  "/activity/security",
  requireAdmin,
  async (req, res) => {

    try {

      await logAdminAccess(req);

      const limit = safeLimit(req.query.limit);

      const snapshot = await database()
        .ref(CONFIG.securityPath)
        .orderByChild("createdAt")
        .limitToLast(limit)
        .get();

      const records = [];

      snapshot.forEach(child => {

        records.push(child.val());

      });

      records.reverse();

      return res.json({

        success: true,

        count: records.length,

        records

      });

    } catch (error) {

      console.error(
        "[AYNA SECURITY GET]",
        error
      );

      return sendError(
        res,
        500,
        "Unable to load security events."
      );

    }

  }
);


/* ============================================================
   CREATE SERVER-RECORDED SECURITY EVENT

   POST /api/admin/activity/security

   This records an event submitted by an authenticated Admin.
   It does not independently prove the described incident.
   ============================================================ */

router.post(
  "/activity/security",
  requireAdmin,
  async (req, res) => {

    try {

      const eventType = cleanText(
        req.body?.eventType,
        100
      );

      const description = cleanText(
        req.body?.description,
        300
      );

      if (!eventType) {

        return sendError(
          res,
          400,
          "Event type is required."
        );

      }

      const record = await writeAudit(

        CONFIG.securityPath,

        req.adminUser,

        eventType,

        {

          description,

          submittedByAdmin: true

        }

      );

      return res.status(201).json({

        success: true,

        message: "Security event recorded.",

        record

      });

    } catch (error) {

      console.error(
        "[AYNA SECURITY WRITE]",
        error
      );

      return sendError(
        res,
        500,
        "Unable to record security event."
      );

    }

  }
);


/* ============================================================
   CONFIGURATION CHANGE AUDIT

   POST /api/admin/activity/configuration

   This endpoint records a change request for auditing.
   It DOES NOT change the actual application configuration.

   Actual configuration changes must be implemented through
   a separate authorized server-side configuration service.
   ============================================================ */

router.post(
  "/activity/configuration",
  requireAdmin,
  async (req, res) => {

    try {

      const key = cleanText(
        req.body?.key,
        100
      );

      const description = cleanText(
        req.body?.description,
        300
      );

      if (
        !CONFIG.allowedConfigurationKeys.includes(key)
      ) {

        return sendError(
          res,
          400,
          "Configuration key is not allowed."
        );

      }

      const record = await writeAudit(

        CONFIG.configurationPath,

        req.adminUser,

        "CONFIGURATION_CHANGE_REQUESTED",

        {

          key,

          description,

          submittedByAdmin: true,

          applied: false

        }

      );

      return res.status(201).json({

        success: true,

        message:
          "Configuration audit request recorded. " +
          "No configuration was changed.",

        record

      });

    } catch (error) {

      console.error(
        "[AYNA CONFIG AUDIT]",
        error
      );

      return sendError(
        res,
        500,
        "Unable to record configuration audit."
      );

    }

  }
);


/* ============================================================
   GET CONFIGURATION HISTORY

   GET /api/admin/activity/configuration?limit=25
   ============================================================ */

router.get(
  "/activity/configuration",
  requireAdmin,
  async (req, res) => {

    try {

      await logAdminAccess(req);

      const limit = safeLimit(req.query.limit);

      const snapshot = await database()
        .ref(CONFIG.configurationPath)
        .orderByChild("createdAt")
        .limitToLast(limit)
        .get();

      const records = [];

      snapshot.forEach(child => {

        records.push(child.val());

      });

      records.reverse();

      return res.json({

        success: true,

        count: records.length,

        records

      });

    } catch (error) {

      console.error(
        "[AYNA CONFIG HISTORY]",
        error
      );

      return sendError(
        res,
        500,
        "Unable to load configuration history."
      );

    }

  }
);


/* ============================================================
   ADMIN ACTIVITY SUMMARY

   GET /api/admin/activity/summary
   ============================================================ */

router.get(
  "/activity/summary",
  requireAdmin,
  async (req, res) => {

    try {

      const [
        activitySnapshot,
        securitySnapshot,
        configurationSnapshot
      ] = await Promise.all([

        database()
          .ref(CONFIG.activityPath)
          .get(),

        database()
          .ref(CONFIG.securityPath)
          .get(),

        database()
          .ref(CONFIG.configurationPath)
          .get()

      ]);

      return res.json({

        success: true,

        summary: {

          adminActivityRecords:
            activitySnapshot.numChildren(),

          securityEventRecords:
            securitySnapshot.numChildren(),

          configurationAuditRecords:
            configurationSnapshot.numChildren()

        },

        generatedAt: Date.now()

      });

    } catch (error) {

      console.error(
        "[AYNA ACTIVITY SUMMARY]",
        error
      );

      return sendError(
        res,
        500,
        "Unable to load activity summary."
      );

    }

  }
);


/* ============================================================
   EXPORT ROUTER
   ============================================================ */

export default router;


/* ============================================================
   END OF FILE
   ============================================================ */
