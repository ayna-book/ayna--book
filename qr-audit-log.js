
/* ============================================================
   AYNA BOOK ★
   FILE #29: qr-audit-log.js

   QR ACTIVITY & SECURITY AUDIT LOG SYSTEM

   QR Generation
   QR Scanning
   Profile Verification
   Link Copy / Share
   Security Events
   User Audit History

   Firebase SDK: 10.12.2

   SECURITY:
   - Never store passwords or ID tokens.
   - Never store private profile data.
   - Client logs are not tamper-proof.
   - Admin audit records require trusted server code.
   ============================================================ */

import {
  auth,
  database
} from "./firebase.js";

import {
  ref,
  push,
  set,
  get,
  query,
  orderByChild,
  limitToLast
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-database.js";

import {
  onAuthStateChanged
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";


/* ------------------------------------------------------------
   1. CONFIGURATION
------------------------------------------------------------ */

const QR_AUDIT_CONFIG = {
  appName: "AYNA BOOK",

  version: "1.0.0",

  databaseNode: "qrAuditLogs",

  maxHistoryRecords: 100,

  maxDetailLength: 300,

  maxEventTypeLength: 80,

  uploadEnabled: true,

  localBackupEnabled: true,

  localStorageKey: "ayna_qr_audit_backup_v1"
};


/* ------------------------------------------------------------
   2. STATE
------------------------------------------------------------ */

const QR_AUDIT_STATE = {
  initialized: false,

  currentUser: null,

  authReady: false,

  pendingEvents: [],

  lastEvent: null,

  lastError: null,

  uploading: false
};


/* ------------------------------------------------------------
   3. SAFE HELPERS
------------------------------------------------------------ */

function cleanString(value, maxLength = 300) {
  if (typeof value !== "string") {
    return "";
  }

  return value
    .replace(/[\u0000-\u001F\u007F]/g, " ")
    .trim()
    .slice(0, maxLength);
}


function getCurrentUser() {
  return QR_AUDIT_STATE.currentUser ||
    auth.currentUser ||
    null;
}


function createEventID() {
  return (
    Date.now().toString(36) +
    "-" +
    Math.random().toString(36).slice(2, 10)
  );
}


function safeDetails(details = {}) {
  if (
    !details ||
    typeof details !== "object" ||
    Array.isArray(details)
  ) {
    return {};
  }

  const allowedKeys = [
    "targetUID",
    "result",
    "reason",
    "source",
    "profileVisibility",
    "scannerType",
    "deviceType",
    "errorCode"
  ];

  const output = {};

  for (const key of allowedKeys) {
    if (!(key in details)) continue;

    const value = details[key];

    if (
      typeof value === "string" ||
      typeof value === "number" ||
      typeof value === "boolean"
    ) {
      output[key] =
        typeof value === "string"
          ? cleanString(
              value,
              QR_AUDIT_CONFIG.maxDetailLength
            )
          : value;
    }
  }

  return output;
}


/* ------------------------------------------------------------
   4. LOCAL BACKUP
------------------------------------------------------------ */

function readLocalBackup() {
  try {
    const raw = localStorage.getItem(
      QR_AUDIT_CONFIG.localStorageKey
    );

    if (!raw) return [];

    const parsed = JSON.parse(raw);

    return Array.isArray(parsed)
      ? parsed.slice(-QR_AUDIT_CONFIG.maxHistoryRecords)
      : [];

  } catch {
    return [];
  }
}


function saveLocalBackup(event) {
  if (!QR_AUDIT_CONFIG.localBackupEnabled) {
    return;
  }

  try {
    const logs = readLocalBackup();

    logs.push(event);

    localStorage.setItem(
      QR_AUDIT_CONFIG.localStorageKey,

      JSON.stringify(
        logs.slice(-QR_AUDIT_CONFIG.maxHistoryRecords)
      )
    );

  } catch (error) {
    console.warn(
      "[AYNA AUDIT] Local backup failed:",
      error
    );
  }
}


/* ------------------------------------------------------------
   5. BUILD AUDIT EVENT
------------------------------------------------------------ */

function buildAuditEvent(type, details = {}) {
  const user = getCurrentUser();

  const event = {
    eventId: createEventID(),

    eventType: cleanString(
      type,
      QR_AUDIT_CONFIG.maxEventTypeLength
    ),

    uid: user?.uid || null,

    timestamp: Date.now(),

    createdAt: new Date().toISOString(),

    app: QR_AUDIT_CONFIG.appName,

    version: QR_AUDIT_CONFIG.version,

    details: safeDetails(details)
  };

  return event;
}


/* ------------------------------------------------------------
   6. SAVE AUDIT EVENT TO FIREBASE
------------------------------------------------------------ */

async function uploadAuditEvent(event) {
  const user = getCurrentUser();

  if (!user) {
    return {
      saved: false,
      reason: "LOGIN_REQUIRED"
    };
  }

  if (!QR_AUDIT_CONFIG.uploadEnabled) {
    return {
      saved: false,
      reason: "UPLOAD_DISABLED"
    };
  }

  const auditRef = push(
    ref(
      database,
      `${QR_AUDIT_CONFIG.databaseNode}/${user.uid}`
    )
  );

  await set(auditRef, event);

  return {
    saved: true,
    eventId: auditRef.key
  };
}


/* ------------------------------------------------------------
   7. RECORD EVENT
------------------------------------------------------------ */

async function recordEvent(type, details = {}) {
  const event = buildAuditEvent(type, details);

  QR_AUDIT_STATE.lastEvent = event;

  saveLocalBackup(event);

  window.dispatchEvent(
    new CustomEvent("ayna:qr-audit-recorded", {
      detail: event
    })
  );

  if (!getCurrentUser()) {
    QR_AUDIT_STATE.pendingEvents.push(event);

    QR_AUDIT_STATE.pendingEvents =
      QR_AUDIT_STATE.pendingEvents.slice(-20);

    return {
      success: true,
      saved: false,
      localOnly: true,
      event
    };
  }

  try {
    const result = await uploadAuditEvent(event);

    return {
      success: true,
      ...result,
      event
    };

  } catch (error) {
    QR_AUDIT_STATE.lastError = {
      message: error.message,
      timestamp: Date.now()
    };

    QR_AUDIT_STATE.pendingEvents.push(event);

    QR_AUDIT_STATE.pendingEvents =
      QR_AUDIT_STATE.pendingEvents.slice(-20);

    console.error(
      "[AYNA AUDIT] Upload failed:",
      error
    );

    return {
      success: false,
      saved: false,
      localOnly: true,
      error: error.message,
      event
    };
  }
}


/* ------------------------------------------------------------
   8. STANDARD EVENT METHODS
------------------------------------------------------------ */

function logQRGenerated(details = {}) {
  return recordEvent(
    "QR_GENERATED",
    {
      ...details,
      result: "success"
    }
  );
}


function logQRScanned(details = {}) {
  return recordEvent(
    "QR_SCANNED",
    details
  );
}


function logProfileVerified(details = {}) {
  return recordEvent(
    "PUBLIC_PROFILE_VERIFIED",
    {
      ...details,
      result: "success"
    }
  );
}


function logProfileVerificationFailed(details = {}) {
  return recordEvent(
    "PUBLIC_PROFILE_VERIFICATION_FAILED",
    {
      ...details,
      result: "failed"
    }
  );
}


function logLinkCopied(details = {}) {
  return recordEvent(
    "PROFILE_LINK_COPIED",
    details
  );
}


function logLinkShared(details = {}) {
  return recordEvent(
    "PROFILE_LINK_SHARED",
    details
  );
}


function logSecurityDenied(details = {}) {
  return recordEvent(
    "SECURITY_ACCESS_DENIED",
    {
      ...details,
      result: "denied"
    }
  );
}


function logScannerStarted(details = {}) {
  return recordEvent(
    "QR_SCANNER_STARTED",
    details
  );
}


function logScannerStopped(details = {}) {
  return recordEvent(
    "QR_SCANNER_STOPPED",
    details
  );
}


/* ------------------------------------------------------------
   9. READ MY AUDIT HISTORY
------------------------------------------------------------ */

async function getMyAuditHistory(maxRecords = 50) {
  const user = getCurrentUser();

  if (!user) {
    throw new Error(
      "Audit History দেখতে লগইন করুন।"
    );
  }

  const count = Math.max(
    1,
    Math.min(
      Number(maxRecords) || 50,
      QR_AUDIT_CONFIG.maxHistoryRecords
    )
  );

  const auditQuery = query(
    ref(
      database,
      `${QR_AUDIT_CONFIG.databaseNode}/${user.uid}`
    ),

    orderByChild("timestamp"),

    limitToLast(count)
  );

  const snapshot = await get(auditQuery);

  if (!snapshot.exists()) {
    return [];
  }

  const output = [];

  snapshot.forEach(child => {
    output.push({
      ...child.val(),
      databaseKey: child.key
    });
  });

  return output.sort(
    (a, b) => b.timestamp - a.timestamp
  );
}


/* ------------------------------------------------------------
   10. PENDING EVENT RETRY
------------------------------------------------------------ */

async function retryPendingEvents() {
  const user = getCurrentUser();

  if (!user) {
    return {
      success: false,
      reason: "LOGIN_REQUIRED"
    };
  }

  if (QR_AUDIT_STATE.uploading) {
    return {
      success: false,
      reason: "UPLOAD_IN_PROGRESS"
    };
  }

  QR_AUDIT_STATE.uploading = true;

  const pending = [
    ...QR_AUDIT_STATE.pendingEvents
  ];

  const remaining = [];

  let uploaded = 0;

  try {
    for (const event of pending) {
      const updatedEvent = {
        ...event,
        uid: user.uid
      };

      try {
        await uploadAuditEvent(updatedEvent);

        uploaded++;

      } catch {
        remaining.push(event);
      }
    }

    QR_AUDIT_STATE.pendingEvents = remaining;

    return {
      success: remaining.length === 0,

      uploaded,

      remaining: remaining.length
    };

  } finally {
    QR_AUDIT_STATE.uploading = false;
  }
}


/* ------------------------------------------------------------
   11. AUDIT SUMMARY
------------------------------------------------------------ */

function getAuditSummary() {
  const localLogs = readLocalBackup();

  const counts = {};

  for (const event of localLogs) {
    const type = event.eventType || "UNKNOWN";

    counts[type] = (counts[type] || 0) + 1;
  }

  return {
    authenticated: Boolean(getCurrentUser()),

    uid: getCurrentUser()?.uid || null,

    localRecordCount: localLogs.length,

    pendingRecordCount:
      QR_AUDIT_STATE.pendingEvents.length,

    eventCounts: counts,

    lastEvent: QR_AUDIT_STATE.lastEvent,

    lastError: QR_AUDIT_STATE.lastError
  };
}


/* ------------------------------------------------------------
   12. AUTH STATE
------------------------------------------------------------ */

function initializeAuditAuth() {
  if (QR_AUDIT_STATE.initialized) {
    return;
  }

  QR_AUDIT_STATE.initialized = true;

  onAuthStateChanged(
    auth,

    async user => {
      QR_AUDIT_STATE.currentUser = user;

      QR_AUDIT_STATE.authReady = true;

      window.dispatchEvent(
        new CustomEvent("ayna:qr-audit-auth-ready", {
          detail: {
            authenticated: Boolean(user),

            uid: user?.uid || null
          }
        })
      );

      if (user && QR_AUDIT_STATE.pendingEvents.length) {
        await retryPendingEvents();
      }
    },

    error => {
      QR_AUDIT_STATE.lastError = {
        message: error.message,
        timestamp: Date.now()
      };

      console.error(
        "[AYNA AUDIT] Auth state error:",
        error
      );
    }
  );
}


/* ------------------------------------------------------------
   13. GLOBAL API
------------------------------------------------------------ */

window.AYNA_QR_AUDIT = {

  config: QR_AUDIT_CONFIG,

  state: QR_AUDIT_STATE,

  recordEvent,

  logQRGenerated,

  logQRScanned,

  logProfileVerified,

  logProfileVerificationFailed,

  logLinkCopied,

  logLinkShared,

  logSecurityDenied,

  logScannerStarted,

  logScannerStopped,

  getMyHistory: getMyAuditHistory,

  retryPendingEvents,

  getSummary: getAuditSummary
};


/* ------------------------------------------------------------
   14. START SYSTEM
------------------------------------------------------------ */

initializeAuditAuth();


console.log(
  "AYNA BOOK ★ QR Activity & Audit Log System Ready"
);
