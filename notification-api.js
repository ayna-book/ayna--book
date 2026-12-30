
"use strict";

/**
 * =========================================================
 * AYNA BOOK - NOTIFICATION API
 * File: functions/notification-api.js
 *
 * Secure API gateway for:
 * - Firebase Authentication
 * - Action authorization
 * - Rate limiting
 * - Idempotency protection
 * - FCM notification delivery
 * - Security audit logs
 *
 * Runtime: Node.js 20+
 * Module: CommonJS
 * =========================================================
 */

const {
  sendUserNotification
} = require("./notification-backend");

const {
  authorizeNotificationRequest,
  completeIdempotencyKey,
  releaseIdempotencyKey,
  writeSecurityLog
} = require("./notification-security");

/* =========================================================
   1. CONFIGURATION
========================================================= */

const API_CONFIG = Object.freeze({

  maxBodySize: 10 * 1024,

  allowedCategories: [
    "likes",
    "comments",
    "replies",
    "friendRequests",
    "follows",
    "messages",
    "mentions",
    "marketplace",
    "security",
    "system"
  ],

  allowedMethods: ["POST"]

});

/* =========================================================
   2. BASIC HELPERS
========================================================= */

function sendJson(res, status, data) {

  return res
    .status(status)
    .set("Cache-Control", "no-store")
    .json(data);

}

function cleanString(value, maximum = 1000) {

  if (typeof value !== "string") {
    return "";
  }

  return value.trim().slice(0, maximum);

}

function validUid(uid) {

  return (
    typeof uid === "string" &&
    uid.length >= 1 &&
    uid.length <= 128 &&
    /^[A-Za-z0-9_-]+$/.test(uid)
  );

}

function validatePayload(body) {

  if (
    !body ||
    typeof body !== "object" ||
    Array.isArray(body)
  ) {
    throw new Error("Invalid request body.");
  }

  const recipientUid = cleanString(
    body.recipientUid,
    128
  );

  const category = cleanString(
    body.category,
    40
  );

  const title = cleanString(
    body.title,
    150
  );

  const message = cleanString(
    body.body,
    1000
  );

  if (!validUid(recipientUid)) {
    throw new Error("Invalid recipient.");
  }

  if (
    !API_CONFIG.allowedCategories.includes(category)
  ) {
    throw new Error("Invalid notification category.");
  }

  if (!title || !message) {
    throw new Error("Title and message are required.");
  }

  return {
    recipientUid,
    category,
    title,
    body: message,
    targetUrl: cleanString(body.targetUrl, 1000) || "./"
  };

}

/* =========================================================
   3. REQUEST SIZE VALIDATION
========================================================= */

function checkRequestSize(req) {

  const contentLength = Number(
    req.headers["content-length"] || 0
  );

  if (
    Number.isFinite(contentLength) &&
    contentLength > API_CONFIG.maxBodySize
  ) {
    return false;
  }

  return true;

}

/* =========================================================
   4. AUTHENTICATION
========================================================= */

async function authenticateRequest(admin, req) {

  const authorization =
    req.headers.authorization || "";

  if (!authorization.startsWith("Bearer ")) {
    throw new Error("AUTH_REQUIRED");
  }

  const token = authorization.slice(7).trim();

  if (!token) {
    throw new Error("AUTH_REQUIRED");
  }

  const decoded = await admin
    .auth()
    .verifyIdToken(token, true);

  if (!decoded.uid || !validUid(decoded.uid)) {
    throw new Error("INVALID_USER");
  }

  return decoded;

}

/* =========================================================
   5. CREATE API HANDLER
========================================================= */

/**
 * Required dependencies:
 *
 * admin:
 *   Firebase Admin SDK
 *
 * db:
 *   admin.database()
 *
 * messaging:
 *   admin.messaging()
 *
 * authorizeNotification:
 *   Must verify the real originating action.
 *
 * Example:
 * A like notification is permitted only if
 * the like actually exists and belongs to actorUid.
 */

function createNotificationApi({

  admin,

  db,

  messaging,

  authorizeNotification

}) {

  if (!admin || !db || !messaging) {
    throw new Error(
      "Firebase Admin, Database and Messaging are required."
    );
  }

  if (
    typeof authorizeNotification !== "function"
  ) {
    throw new Error(
      "Action authorization callback is required."
    );
  }

  return async function notificationApi(req, res) {

    let idempotencyReference = null;

    let actorUid = null;

    try {

      /* -----------------------------------------------
         METHOD
      ----------------------------------------------- */

      if (
        !API_CONFIG.allowedMethods.includes(
          req.method
        )
      ) {

        res.set("Allow", "POST");

        return sendJson(res, 405, {
          success: false,
          error: "METHOD_NOT_ALLOWED"
        });

      }

      /* -----------------------------------------------
         CONTENT TYPE
      ----------------------------------------------- */

      const contentType =
        req.headers["content-type"] || "";

      if (
        !contentType.includes("application/json")
      ) {
        return sendJson(res, 415, {
          success: false,
          error: "JSON_REQUIRED"
        });
      }

      /* -----------------------------------------------
         BODY SIZE
      ----------------------------------------------- */

      if (!checkRequestSize(req)) {
        return sendJson(res, 413, {
          success: false,
          error: "REQUEST_TOO_LARGE"
        });
      }

      /* -----------------------------------------------
         AUTHENTICATION
      ----------------------------------------------- */

      let decoded;

      try {

        decoded = await authenticateRequest(
          admin,
          req
        );

      } catch {

        return sendJson(res, 401, {
          success: false,
          error: "AUTHENTICATION_FAILED"
        });

      }

      actorUid = decoded.uid;

      /* -----------------------------------------------
         PAYLOAD
      ----------------------------------------------- */

      let data;

      try {

        data = validatePayload(req.body);

      } catch (error) {

        return sendJson(res, 400, {
          success: false,
          error: "INVALID_NOTIFICATION_DATA",
          message: error.message
        });

      }

      /* -----------------------------------------------
         PREVENT SELF NOTIFICATION ABUSE
      ----------------------------------------------- */

      if (
        actorUid === data.recipientUid &&
        !["security", "system"].includes(
          data.category
        )
      ) {

        return sendJson(res, 403, {
          success: false,
          error: "SELF_NOTIFICATION_NOT_ALLOWED"
        });

      }

      /* -----------------------------------------------
         VERIFY REAL ACTION
      ----------------------------------------------- */

      let authorized = false;

      try {

        authorized = await authorizeNotification({

          actorUid,

          recipientUid: data.recipientUid,

          category: data.category,

          requestData: req.body,

          decodedToken: decoded,

          db

        });

      } catch (error) {

        console.error(
          "Notification authorization failed:",
          error
        );

        return sendJson(res, 403, {
          success: false,
          error: "ACTION_VERIFICATION_FAILED"
        });

      }

      if (authorized !== true) {

        await writeSecurityLog({
          db,
          uid: actorUid,
          event: "unauthorized_request",
          details: {
            category: data.category,
            status: "denied"
          }
        });

        return sendJson(res, 403, {
          success: false,
          error: "ACTION_NOT_AUTHORIZED"
        });

      }

      /* -----------------------------------------------
         IDEMPOTENCY KEY
      ----------------------------------------------- */

      const idempotencyKey = cleanString(
        req.headers["idempotency-key"],
        128
      );

      if (!idempotencyKey) {

        return sendJson(res, 400, {
          success: false,
          error: "IDEMPOTENCY_KEY_REQUIRED"
        });

      }

      /* -----------------------------------------------
         SECURITY AND RATE LIMIT
      ----------------------------------------------- */

      let security;

      try {

        security = await authorizeNotificationRequest({
          db,
          uid: actorUid,
          idempotencyKey
        });

      } catch (error) {

        console.error(
          "Notification security check failed:",
          error
        );

        return sendJson(res, 503, {
          success: false,
          error: "SECURITY_CHECK_UNAVAILABLE"
        });

      }

      if (!security.allowed) {

        const status =
          security.reason === "DUPLICATE_REQUEST"
            ? 409
            : 429;

        return sendJson(res, status, {
          success: false,
          error: security.reason,
          period: security.period || null
        });

      }

      idempotencyReference =
        security.idempotency.reference;

      /* -----------------------------------------------
         SEND NOTIFICATION
      ----------------------------------------------- */

      const result = await sendUserNotification({

        db,

        messaging,

        recipientUid: data.recipientUid,

        category: data.category,

        title: data.title,

        body: data.body,

        targetUrl: data.targetUrl,

        senderUid: actorUid,

        metadata: {}

      });

      /* -----------------------------------------------
         COMPLETE IDEMPOTENCY
      ----------------------------------------------- */

      await completeIdempotencyKey({

        reference: idempotencyReference,

        result

      });

      idempotencyReference = null;

      /* -----------------------------------------------
         AUDIT LOG
      ----------------------------------------------- */

      await writeSecurityLog({
        db,
        uid: actorUid,
        event: "notification_sent",
        details: {
          category: data.category,
          status: "success"
        }
      });

      /* -----------------------------------------------
         RESPONSE
      ----------------------------------------------- */

      return sendJson(res, 200, {

        success: true,

        message: "Notification request processed.",

        data: {
          inAppSaved: result.inAppSaved,
          pushSent: result.pushSent,
          invalidTokensRemoved:
            result.invalidTokensRemoved || 0
        }

      });

    } catch (error) {

      console.error(
        "AYNA BOOK Notification API Error:",
        error
      );

      if (idempotencyReference) {

        try {

          await releaseIdempotencyKey(
            idempotencyReference
          );

        } catch (cleanupError) {

          console.error(
            "Idempotency cleanup failed:",
            cleanupError
          );

        }

      }

      if (actorUid) {

        try {

          await writeSecurityLog({
            db,
            uid: actorUid,
            event: "notification_failed",
            details: {
              status: "failed"
            }
          });

        } catch (logError) {

          console.error(
            "Security log failed:",
            logError
          );

        }

      }

      return sendJson(res, 500, {
        success: false,
        error: "NOTIFICATION_SERVICE_ERROR"
      });

    }

  };

}

/* =====================================================
   6. EXPORTS
===================================================== */

module.exports = {

  API_CONFIG,

  createNotificationApi,

  validatePayload,

  authenticateRequest

};
