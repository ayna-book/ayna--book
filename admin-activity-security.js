
/* ============================================================
   AYNA BOOK ★
   FILE: admin-activity-security.js

   ADVANCED ADMIN SECURITY MONITORING

   Features:
   - Admin Session Monitoring
   - Suspicious Activity Detection
   - Failed API Request Monitoring
   - Repeated Action Detection
   - Security Event Logging
   - Security Alerts
   - Security Event Export
   - Integration with Admin Activity Center

   IMPORTANT:
   This is client-side monitoring.
   Real authorization, immutable audit logs,
   rate limiting and incident response MUST
   be enforced by the backend.

   ============================================================ */

import {
  auth
} from "./firebase.js";

import {
  verifyAdminSession
} from "./admin-auth.js";

import {
  recordSecurityEvent,
  testActivityAPI
} from "./admin-activity-client.js";


/* ============================================================
   CONFIGURATION
   ============================================================ */

const SECURITY_CONFIG = Object.freeze({

  maxFailedActions: 5,

  failedActionWindow: 60000,

  repeatedActionLimit: 10,

  repeatedActionWindow: 60000,

  sessionCheckInterval: 60000,

  enableClientMonitoring: true,

  enableConsoleWarnings: true,

  exportFileName: "ayna-security-events.csv"

});


/* ============================================================
   SECURITY STATE
   ============================================================ */

const securityState = {

  initialized: false,

  adminVerified: false,

  monitoring: false,

  failedActions: [],

  actionHistory: [],

  events: [],

  lastSessionCheck: null,

  lastAlert: null,

  apiAvailable: false

};


/* ============================================================
   SAFE HELPERS
   ============================================================ */

function safeText(value) {

  return String(value ?? "")
    .slice(0, 500);

}


function getCurrentUID() {

  return auth.currentUser?.uid || null;

}


function getTimestamp() {

  return new Date().toISOString();

}


function emitEvent(name, detail = {}) {

  window.dispatchEvent(

    new CustomEvent(name, {

      detail

    })

  );

}


/* ============================================================
   SECURITY EVENT CREATION
   ============================================================ */

function createSecurityEvent(
  eventType,
  severity,
  description,
  metadata = {}
) {

  const event = {

    eventType: safeText(eventType),

    severity,

    description: safeText(description),

    uid: getCurrentUID(),

    createdAt: getTimestamp(),

    metadata: {

      ...metadata

    }

  };

  securityState.events.unshift(event);

  if (securityState.events.length > 500) {

    securityState.events.length = 500;

  }

  emitEvent(
    "ayna:security-event",
    event
  );

  if (
    SECURITY_CONFIG.enableConsoleWarnings &&
    severity === "critical"
  ) {

    console.warn(
      "[AYNA SECURITY ALERT]",
      event.eventType,
      event.description
    );

  }

  return event;

}


/* ============================================================
   SECURITY ALERT
   ============================================================ */

function showAlert(event) {

  securityState.lastAlert = event;

  const existing = document.getElementById(
    "aynaSecurityAlert"
  );

  if (existing) {

    existing.remove();

  }

  const alert = document.createElement("div");

  alert.id = "aynaSecurityAlert";

  alert.setAttribute(
    "role",
    "alert"
  );

  alert.style.cssText = `
    position:fixed;
    top:16px;
    left:16px;
    right:16px;
    z-index:99999;
    padding:16px;
    border:1px solid #d4af37;
    border-radius:12px;
    background:#071126;
    color:#ffffff;
    box-shadow:0 8px 28px rgba(0,0,0,.45);
    font-family:Arial,sans-serif;
  `;

  const heading = document.createElement("strong");

  heading.textContent =
    "AYNA BOOK SECURITY ALERT";

  const message = document.createElement("p");

  message.textContent =
    event.description;

  message.style.margin = "8px 0";

  const close = document.createElement("button");

  close.type = "button";

  close.textContent = "Close";

  close.style.cssText = `
    padding:8px 16px;
    border:1px solid #d4af37;
    border-radius:8px;
    background:#10264a;
    color:white;
    cursor:pointer;
  `;

  close.addEventListener(
    "click",
    () => alert.remove()
  );

  alert.append(
    heading,
    message,
    close
  );

  document.body.appendChild(alert);

}


/* ============================================================
   RECORD SECURITY EVENT
   ============================================================ */

async function recordEvent(
  eventType,
  severity,
  description,
  metadata = {}
) {

  const event = createSecurityEvent(
    eventType,
    severity,
    description,
    metadata
  );

  if (
    severity === "critical" ||
    severity === "high"
  ) {

    showAlert(event);

  }

  try {

    await recordSecurityEvent({

      eventType: event.eventType,

      severity: event.severity,

      description: event.description,

      metadata: event.metadata,

      createdAt: event.createdAt

    });

  } catch (error) {

    console.error(
      "Security event server logging failed:",
      error
    );

    emitEvent(
      "ayna:security-log-failed",
      {
        eventType,
        message: "Server logging failed."
      }
    );

  }

  return event;

}


/* ============================================================
   ADMIN AUTHORIZATION CHECK
   ============================================================ */

async function checkAdminAuthorization() {

  const user = auth.currentUser;

  if (!user) {

    securityState.adminVerified = false;

    await recordEvent(

      "ADMIN_SESSION_MISSING",

      "high",

      "Admin session is not available."

    );

    return false;

  }

  if (!user.emailVerified) {

    securityState.adminVerified = false;

    await recordEvent(

      "ADMIN_EMAIL_NOT_VERIFIED",

      "high",

      "Admin email verification is missing."

    );

    return false;

  }

  const result = await verifyAdminSession();

  const authorized =
    result === true ||
    (
      result &&
      typeof result === "object" &&
      (
        result.success === true ||
        result.isAdmin === true
      )
    );

  securityState.adminVerified = authorized;

  if (!authorized) {

    await recordEvent(

      "ADMIN_PERMISSION_DENIED",

      "critical",

      "Admin authorization check failed."

    );

    return false;

  }

  securityState.lastSessionCheck = getTimestamp();

  return true;

}


/* ============================================================
   FAILED ACTION MONITOR
   ============================================================ */

function registerFailedAction(
  actionName,
  reason = "Unknown failure"
) {

  const now = Date.now();

  securityState.failedActions.push({

    action: safeText(actionName),

    reason: safeText(reason),

    time: now

  });

  securityState.failedActions =
    securityState.failedActions.filter(item =>

      now - item.time <=
      SECURITY_CONFIG.failedActionWindow

    );

  if (
    securityState.failedActions.length >=
    SECURITY_CONFIG.maxFailedActions
  ) {

    void recordEvent(

      "REPEATED_FAILED_ACTIONS",

      "high",

      "Multiple failed actions detected.",

      {

        count:
          securityState.failedActions.length

      }

    );

    securityState.failedActions = [];

  }

}


/* ============================================================
   REPEATED ACTION DETECTION
   ============================================================ */

function registerAction(actionName) {

  const now = Date.now();

  const action = safeText(actionName);

  securityState.actionHistory.push({

    action,

    time: now

  });

  securityState.actionHistory =
    securityState.actionHistory.filter(item =>

      now - item.time <=
      SECURITY_CONFIG.repeatedActionWindow

    );

  const repeated = securityState.actionHistory.filter(item =>

    item.action === action

  );

  if (
    repeated.length >=
    SECURITY_CONFIG.repeatedActionLimit
  ) {

    void recordEvent(

      "REPEATED_ADMIN_ACTION",

      "medium",

      "Repeated admin action detected.",

      {

        action,

        count: repeated.length

      }

    );

    securityState.actionHistory =
      securityState.actionHistory.filter(item =>

        item.action !== action

      );

  }

}


/* ============================================================
   API AVAILABILITY MONITOR
   ============================================================ */

async function checkBackendHealth() {

  try {

    const result = await testActivityAPI();

    securityState.apiAvailable =
      result?.success === true;

    if (!securityState.apiAvailable) {

      await recordEvent(

        "ADMIN_API_UNAVAILABLE",

        "high",

        "Admin monitoring API is unavailable."

      );

    }

    return securityState.apiAvailable;

  } catch (error) {

    securityState.apiAvailable = false;

    await recordEvent(

      "ADMIN_API_CONNECTION_ERROR",

      "high",

      "Admin API health check failed."

    );

    return false;

  }

}


/* ============================================================
   SESSION MONITOR
   ============================================================ */

let sessionTimer = null;

async function monitorSession() {

  const authorized =
    await checkAdminAuthorization();

  if (!authorized) {

    securityState.monitoring = false;

    stopMonitoring();

    emitEvent(
      "ayna:admin-session-invalid",
      {}
    );

    return false;

  }

  return true;

}


function startMonitoring() {

  if (securityState.monitoring) return;

  securityState.monitoring = true;

  sessionTimer = window.setInterval(

    () => {

      void monitorSession();

    },

    SECURITY_CONFIG.sessionCheckInterval

  );

}


function stopMonitoring() {

  if (sessionTimer !== null) {

    window.clearInterval(sessionTimer);

    sessionTimer = null;

  }

  securityState.monitoring = false;

}


/* ============================================================
   SECURITY EVENT EXPORT
   ============================================================ */

function escapeCSV(value) {

  return '"' +
    String(value ?? "")
      .replace(/"/g, '""') +
    '"';

}


function exportSecurityEvents() {

  if (!securityState.events.length) {

    return false;

  }

  const headers = [

    "Event Type",

    "Severity",

    "Description",

    "UID",

    "Timestamp"

  ];

  const rows = securityState.events.map(event => [

    event.eventType,

    event.severity,

    event.description,

    event.uid,

    event.createdAt

  ]);

  const csv = "\uFEFF" + [

    headers,

    ...rows

  ].map(row =>

    row.map(escapeCSV).join(",")

  ).join("\r\n");

  const blob = new Blob(

    [csv],

    {
      type: "text/csv;charset=utf-8"
    }

  );

  const url = URL.createObjectURL(blob);

  const link = document.createElement("a");

  link.href = url;

  link.download =
    SECURITY_CONFIG.exportFileName;

  document.body.appendChild(link);

  link.click();

  link.remove();

  URL.revokeObjectURL(url);

  return true;

}


/* ============================================================
   DASHBOARD INTEGRATION
   ============================================================ */

function bindSecurityDashboard() {

  const exportButton = document.getElementById(
    "securityExportButton"
  );

  exportButton?.addEventListener(
    "click",
    exportSecurityEvents
  );

  const refreshButton = document.getElementById(
    "securityCheckButton"
  );

  refreshButton?.addEventListener(
    "click",
    async () => {

      const authorized =
        await checkAdminAuthorization();

      if (authorized) {

        await checkBackendHealth();

      }

    }
  );

}


/* ============================================================
   AUTH STATE LISTENER
   ============================================================ */

let unsubscribeAuth = null;

function observeAuthState() {

  if (unsubscribeAuth) return;

  unsubscribeAuth = auth.onAuthStateChanged
    ? auth.onAuthStateChanged(async user => {

        if (!user) {

          securityState.adminVerified = false;

          stopMonitoring();

          return;

        }

        if (user.emailVerified) {

          const authorized =
            await checkAdminAuthorization();

          if (authorized) {

            startMonitoring();

          }

        }

      })
    : null;

}


/* ============================================================
   INITIALIZE SECURITY SYSTEM
   ============================================================ */

async function initializeSecurity() {

  if (securityState.initialized) return;

  securityState.initialized = true;

  if (!SECURITY_CONFIG.enableClientMonitoring) {
    return;
  }

  bindSecurityDashboard();

  observeAuthState();

  const authorized =
    await checkAdminAuthorization();

  if (!authorized) {

    return;

  }

  await checkBackendHealth();

  startMonitoring();

  emitEvent(
    "ayna:security-monitoring-ready",
    {
      timestamp: getTimestamp()
    }
  );

}


/* ============================================================
   PUBLIC API
   ============================================================ */

window.AYNA_ADMIN_SECURITY = Object.freeze({

  initialize: initializeSecurity,

  checkAuthorization: checkAdminAuthorization,

  checkBackendHealth,

  registerFailedAction,

  registerAction,

  recordEvent,

  exportSecurityEvents,

  startMonitoring,

  stopMonitoring,

  getState() {

    return {

      adminVerified:
        securityState.adminVerified,

      monitoring:
        securityState.monitoring,

      apiAvailable:
        securityState.apiAvailable,

      eventCount:
        securityState.events.length,

      failedActions:
        securityState.failedActions.length,

      lastSessionCheck:
        securityState.lastSessionCheck

    };

  }

});


/* ============================================================
   START
   ============================================================ */

if (document.readyState === "loading") {

  document.addEventListener(

    "DOMContentLoaded",

    initializeSecurity,

    { once: true }

  );

} else {

  initializeSecurity();

}


/* ============================================================
   END OF AYNA BOOK SECURITY MONITORING
   ============================================================ */
