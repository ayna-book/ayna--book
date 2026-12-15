
/* =====================================================
   AYNA BOOK — AUDIT LOG ENGINE
   Version: 1.0.0
   Purpose: Record important application activities
   Client-side event preparation and logging
===================================================== */

import { auth, database } from "./firebase.js";

import {
  ref,
  push,
  set,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/13.5.0/firebase-database.js";

const AUDIT_PATH = "auditLogs";

const ALLOWED_EVENTS = new Set([
  "ACCOUNT_CREATED",
  "LOGIN_SUCCESS",
  "LOGIN_FAILED",
  "LOGOUT",
  "PROFILE_UPDATED",
  "POST_CREATED",
  "POST_UPDATED",
  "POST_DELETED",
  "COMMENT_CREATED",
  "MESSAGE_SENT",
  "MEDIA_UPLOADED",
  "FRIEND_REQUEST_SENT",
  "FRIEND_REQUEST_ACCEPTED",
  "REPORT_SUBMITTED",
  "ACCOUNT_SECURITY_ALERT",
  "RATE_LIMIT_TRIGGERED"
]);

const MAX_DETAILS_LENGTH = 1000;

function cleanText(value, maxLength = 200) {
  if (typeof value !== "string") return "";

  return value
    .replace(/[<>]/g, "")
    .trim()
    .slice(0, maxLength);
}

function validateEvent(event) {
  if (!ALLOWED_EVENTS.has(event)) {
    throw new Error("Unsupported audit event.");
  }
}

function safeDetails(details = {}) {
  if (
    !details ||
    typeof details !== "object" ||
    Array.isArray(details)
  ) {
    throw new Error("Audit details must be an object.");
  }

  const blockedKeys = new Set([
    "password",
    "token",
    "accessToken",
    "refreshToken",
    "authorization",
    "cookie",
    "secret",
    "otp"
  ]);

  const result = {};

  for (const [key, value] of Object.entries(details)) {
    if (blockedKeys.has(key)) continue;

    if (!/^[a-zA-Z0-9_-]{1,40}$/.test(key)) {
      continue;
    }

    if (
      typeof value === "string" ||
      typeof value === "number" ||
      typeof value === "boolean"
    ) {
      result[key] = typeof value === "string"
        ? cleanText(value, 200)
        : value;
    }
  }

  const serialized = JSON.stringify(result);

  if (serialized.length > MAX_DETAILS_LENGTH) {
    throw new Error("Audit details are too large.");
  }

  return result;
}

export function createAynaAuditLogEngine({
  enabled = true,
  onError = null
} = {}) {

  async function log(event, details = {}) {
    if (!enabled) {
      return {
        success: false,
        reason: "AUDIT_LOG_DISABLED"
      };
    }

    validateEvent(event);

    const user = auth.currentUser;

    if (!user) {
      return {
        success: false,
        reason: "AUTHENTICATION_REQUIRED"
      };
    }

    const uid = user.uid;
    const safeData = safeDetails(details);

    const record = {
      event,
      actorUid: uid,
      details: safeData,
      createdAt: serverTimestamp(),
      source: "ayna-client"
    };

    try {
      const logsRef = ref(
        database,
        `${AUDIT_PATH}/${uid}`
      );

      const newLogRef = push(logsRef);

      await set(newLogRef, record);

      return {
        success: true,
        logId: newLogRef.key,
        event
      };

    } catch (error) {
      if (typeof onError === "function") {
        try {
          onError(error, event);
        } catch {
          // Ignore callback errors.
        }
      }

      console.error("AYNA audit log failed:", error);

      return {
        success: false,
        reason: "AUDIT_WRITE_FAILED"
      };
    }
  }

  async function logSecurityEvent(event, details = {}) {
    const securityEvents = new Set([
      "LOGIN_FAILED",
      "ACCOUNT_SECURITY_ALERT",
      "RATE_LIMIT_TRIGGERED",
      "REPORT_SUBMITTED"
    ]);

    if (!securityEvents.has(event)) {
      throw new Error("Invalid security audit event.");
    }

    return log(event, details);
  }

  return Object.freeze({
    log,
    logSecurityEvent
  });
}

export const aynaAuditLog =
  createAynaAuditLogEngine();
