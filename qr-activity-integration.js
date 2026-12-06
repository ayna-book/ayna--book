
/* ============================================================
   AYNA BOOK ★
   FILE #31: qr-activity-integration.js

   AUTOMATIC QR AUDIT INTEGRATION

   Connects:
   #21 qr-global.js
   #23 qr-profile-verification.js
   #24 qr-global-integration.js
   #26 qr-security.js
   #29 qr-audit-log.js

   Firebase SDK: 10.12.2

   IMPORTANT:
   This module records client-side activity.
   It does not create tamper-proof server audit logs.
   ============================================================ */


/* ------------------------------------------------------------
   1. LOAD REQUIRED MODULES
------------------------------------------------------------ */

import "./qr-global.js";

import "./qr-profile-verification.js";

import "./qr-global-integration.js";

import "./qr-security.js";

import "./qr-audit-log.js";


/* ------------------------------------------------------------
   2. CONFIGURATION
------------------------------------------------------------ */

const CONFIG = {
  appName: "AYNA BOOK",

  version: "1.0.0",

  integrationName: "QR ACTIVITY INTEGRATION",

  enabled: true,

  logFailedActions: true,

  maxUIDLength: 128
};


/* ------------------------------------------------------------
   3. STATE
------------------------------------------------------------ */

const STATE = {
  initialized: false,

  patchedMethods: [],

  lastEvent: null,

  errors: [],

  eventCount: 0
};


/* ------------------------------------------------------------
   4. HELPERS
------------------------------------------------------------ */

function getAudit() {
  return window.AYNA_QR_AUDIT || null;
}


function cleanString(value, max = 300) {
  if (typeof value !== "string") {
    return "";
  }

  return value
    .replace(/[\u0000-\u001F\u007F]/g, " ")
    .trim()
    .slice(0, max);
}


function validUID(uid) {
  return (
    typeof uid === "string" &&
    uid.length > 0 &&
    uid.length <= CONFIG.maxUIDLength &&
    /^[A-Za-z0-9_-]+$/.test(uid)
  );
}


function extractUID(value) {
  if (typeof value !== "string") {
    return "";
  }

  try {
    const url = new URL(
      value,
      window.location.href
    );

    return url.searchParams.get("uid") || "";

  } catch {
    return "";
  }
}


function safeTargetUID(value) {
  if (validUID(value)) {
    return value;
  }

  if (typeof value === "string") {
    const uid = extractUID(value);

    return validUID(uid) ? uid : "";
  }

  if (value && typeof value === "object") {
    const possible =
      value.uid ||
      value.targetUID ||
      value.userId ||
      value.userUID;

    return validUID(possible) ? possible : "";
  }

  return "";
}


function getCurrentUID() {
  return (
    window.AYNA_FIREBASE_BRIDGE?.getCurrentUser?.()?.uid ||
    window.AYNA_QR_AUDIT?.state?.currentUser?.uid ||
    ""
  );
}


function record(method, details = {}) {
  const audit = getAudit();

  if (!audit || typeof audit.recordEvent !== "function") {
    return Promise.resolve({
      success: false,
      reason: "AUDIT_MODULE_UNAVAILABLE"
    });
  }

  STATE.eventCount++;

  STATE.lastEvent = {
    method,
    timestamp: Date.now()
  };

  return audit.recordEvent(
    method,
    details
  );
}


function saveError(method, error) {
  const item = {
    method,
    message: cleanString(
      error?.message || "Unknown error"
    ),
    timestamp: Date.now()
  };

  STATE.errors.push(item);

  STATE.errors = STATE.errors.slice(-20);

  console.error(
    "[AYNA QR INTEGRATION]",
    item
  );
}


/* ------------------------------------------------------------
   5. METHOD PATCHING
------------------------------------------------------------ */

function patchMethod(target, methodName, options = {}) {
  if (!target || typeof target[methodName] !== "function") {
    return false;
  }

  const original = target[methodName];

  if (original.__aynaAuditPatched) {
    return true;
  }

  const wrapper = function (...args) {
    const self = this;

    let result;

    try {
      result = original.apply(self, args);

    } catch (error) {
      if (CONFIG.logFailedActions) {
        Promise.resolve(
          options.onFailure?.(args, error)
        ).catch(() => {});
      }

      throw error;
    }

    const handleSuccess = async value => {
      try {
        if (options.onSuccess) {
          await options.onSuccess(args, value);
        }
      } catch (error) {
        saveError(methodName, error);
      }

      return value;
    };

    const handleFailure = async error => {
      try {
        if (CONFIG.logFailedActions) {
          await options.onFailure?.(args, error);
        }
      } catch (loggingError) {
        saveError(methodName, loggingError);
      }

      throw error;
    };

    if (result && typeof result.then === "function") {
      return result.then(
        handleSuccess,
        handleFailure
      );
    }

    handleSuccess(result);

    return result;
  };

  wrapper.__aynaAuditPatched = true;

  wrapper.__aynaOriginal = original;

  target[methodName] = wrapper;

  STATE.patchedMethods.push(methodName);

  return true;
}


/* ------------------------------------------------------------
   6. QR GENERATOR INTEGRATION
------------------------------------------------------------ */

function integrateQRGenerator() {
  const qr = window.AYNA_QR;

  if (!qr) return;

  patchMethod(
    qr,
    "generateProfileQR",
    {
      onSuccess: async args => {
        await record(
          "QR_GENERATED",
          {
            result: "success",
            targetUID: safeTargetUID(args[0]),
            source: "QR_GENERATOR"
          }
        );
      },

      onFailure: async (args, error) => {
        await record(
          "QR_GENERATION_FAILED",
          {
            result: "failed",
            reason: cleanString(error?.message),
            source: "QR_GENERATOR"
          }
        );
      }
    }
  );
}


/* ------------------------------------------------------------
   7. DOWNLOAD INTEGRATION
------------------------------------------------------------ */

function integrateQRDownload() {
  const qr = window.AYNA_QR;

  if (!qr) return;

  patchMethod(
    qr,
    "downloadProfileQR",
    {
      onSuccess: async () => {
        await record(
          "QR_DOWNLOADED",
          {
            result: "success",
            source: "QR_GENERATOR"
          }
        );
      },

      onFailure: async (_, error) => {
        await record(
          "QR_DOWNLOAD_FAILED",
          {
            result: "failed",
            reason: cleanString(error?.message)
          }
        );
      }
    }
  );
}


/* ------------------------------------------------------------
   8. COPY LINK INTEGRATION
------------------------------------------------------------ */

function integrateCopyLink() {
  const qr = window.AYNA_QR;

  if (!qr) return;

  patchMethod(
    qr,
    "copyProfileLink",
    {
      onSuccess: async args => {
        await record(
          "PROFILE_LINK_COPIED",
          {
            result: "success",
            targetUID: safeTargetUID(args[0]),
            source: "QR_SYSTEM"
          }
        );
      },

      onFailure: async (_, error) => {
        await record(
          "PROFILE_LINK_COPY_FAILED",
          {
            result: "failed",
            reason: cleanString(error?.message)
          }
        );
      }
    }
  );
}


/* ------------------------------------------------------------
   9. SHARE LINK INTEGRATION
------------------------------------------------------------ */

function integrateShareLink() {
  const qr = window.AYNA_QR;

  if (!qr) return;

  patchMethod(
    qr,
    "shareProfileLink",
    {
      onSuccess: async args => {
        await record(
          "PROFILE_LINK_SHARED",
          {
            result: "success",
            targetUID: safeTargetUID(args[0]),
            source: "QR_SYSTEM"
          }
        );
      },

      onFailure: async (_, error) => {
        await record(
          "PROFILE_LINK_SHARE_FAILED",
          {
            result: "failed",
            reason: cleanString(error?.message)
          }
        );
      }
    }
  );
}


/* ------------------------------------------------------------
   10. SCANNER INTEGRATION
------------------------------------------------------------ */

function integrateScanner() {
  const qr = window.AYNA_QR;

  if (!qr) return;

  patchMethod(
    qr,
    "startScanner",
    {
      onSuccess: async args => {
        await record(
          "QR_SCANNER_STARTED",
          {
            result: "success",
            source: "QR_SCANNER"
          }
        );
      },

      onFailure: async (_, error) => {
        await record(
          "QR_SCANNER_START_FAILED",
          {
            result: "failed",
            reason: cleanString(error?.message)
          }
        );
      }
    }
  );

  patchMethod(
    qr,
    "stopScanner",
    {
      onSuccess: async () => {
        await record(
          "QR_SCANNER_STOPPED",
          {
            result: "success",
            source: "QR_SCANNER"
          }
        );
      }
    }
  );
}


/* ------------------------------------------------------------
   11. SCANNED PROFILE INTEGRATION
------------------------------------------------------------ */

function integrateScannedProfile() {
  const qr = window.AYNA_QR;

  if (!qr) return;

  patchMethod(
    qr,
    "openScannedProfile",
    {
      onSuccess: async args => {
        const targetUID =
          safeTargetUID(args[0]);

        await record(
          "QR_SCANNED",
          {
            result: "success",
            targetUID,
            source: "QR_SCANNER"
          }
        );
      },

      onFailure: async (args, error) => {
        await record(
          "QR_SCAN_OPEN_FAILED",
          {
            result: "failed",
            targetUID: safeTargetUID(args[0]),
            reason: cleanString(error?.message)
          }
        );
      }
    }
  );
}


/* ------------------------------------------------------------
   12. PROFILE VERIFICATION INTEGRATION
------------------------------------------------------------ */

function integrateProfileVerification() {
  const integration =
    window.AYNA_QR_INTEGRATION;

  if (!integration) return;

  patchMethod(
    integration,
    "verifyProfile",
    {
      onSuccess: async (args, result) => {
        const targetUID =
          safeTargetUID(args[0]);

        const success =
          result?.valid === true ||
          result?.success === true;

        await record(
          success
            ? "PUBLIC_PROFILE_VERIFIED"
            : "PUBLIC_PROFILE_VERIFICATION_FAILED",
          {
            result: success ? "success" : "failed",
            targetUID,
            source: "PROFILE_VERIFICATION"
          }
        );
      },

      onFailure: async (args, error) => {
        await record(
          "PUBLIC_PROFILE_VERIFICATION_FAILED",
          {
            result: "failed",
            targetUID: safeTargetUID(args[0]),
            reason: cleanString(error?.message),
            source: "PROFILE_VERIFICATION"
          }
        );
      }
    }
  );
}


/* ------------------------------------------------------------
   13. VERIFIED PROFILE OPENING
------------------------------------------------------------ */

function integrateVerifiedProfileOpening() {
  const integration =
    window.AYNA_QR_INTEGRATION;

  if (!integration) return;

  patchMethod(
    integration,
    "openVerifiedProfile",
    {
      onSuccess: async args => {
        await record(
          "VERIFIED_PROFILE_OPENED",
          {
            result: "success",
            targetUID: safeTargetUID(args[0]),
            source: "VERIFIED_PROFILE"
          }
        );
      },

      onFailure: async (args, error) => {
        await record(
          "VERIFIED_PROFILE_OPEN_FAILED",
          {
            result: "failed",
            targetUID: safeTargetUID(args[0]),
            reason: cleanString(error?.message)
          }
        );
      }
    }
  );
}


/* ------------------------------------------------------------
   14. SECURITY EVENT INTEGRATION
------------------------------------------------------------ */

function integrateSecurityEvents() {
  const security = window.AYNA_QR_SECURITY;

  if (!security) return;

  patchMethod(
    security,
    "verifySecureQR",
    {
      onSuccess: async (args, result) => {
        const success =
          result?.valid === true ||
          result?.success === true;

        await record(
          success
            ? "SECURE_QR_VERIFIED"
            : "SECURITY_ACCESS_DENIED",
          {
            result: success ? "success" : "denied",
            targetUID: safeTargetUID(args[0]),
            source: "QR_SECURITY"
          }
        );
      },

      onFailure: async (args, error) => {
        await record(
          "SECURITY_ACCESS_DENIED",
          {
            result: "denied",
            targetUID: safeTargetUID(args[0]),
            reason: cleanString(error?.message),
            source: "QR_SECURITY"
          }
        );
      }
    }
  );
}


/* ------------------------------------------------------------
   15. SECURITY EVENT LISTENER
------------------------------------------------------------ */

function listenForSecurityEvents() {
  window.addEventListener(
    "ayna:qr-security-event",

    event => {
      const details = event.detail || {};

      record(
        "SECURITY_ACCESS_DENIED",
        {
          result: "denied",
          reason: cleanString(
            details.reason ||
            details.message ||
            "Security event"
          ),
          source: "QR_SECURITY_EVENT"
        }
      );
    }
  );
}


/* ------------------------------------------------------------
   16. MANUAL EVENT API
------------------------------------------------------------ */

function logManualEvent(type, details = {}) {
  const allowed = [
    "QR_GENERATED",
    "QR_DOWNLOADED",
    "QR_SCANNED",
    "PUBLIC_PROFILE_VERIFIED",
    "PUBLIC_PROFILE_VERIFICATION_FAILED",
    "PROFILE_LINK_COPIED",
    "PROFILE_LINK_SHARED",
    "SECURITY_ACCESS_DENIED",
    "QR_SCANNER_STARTED",
    "QR_SCANNER_STOPPED",
    "VERIFIED_PROFILE_OPENED"
  ];

  if (!allowed.includes(type)) {
    return Promise.resolve({
      success: false,
      reason: "EVENT_NOT_ALLOWED"
    });
  }

  const safe = {
    result: cleanString(details.result || ""),
    targetUID: safeTargetUID(details.targetUID),
    source: cleanString(details.source || "MANUAL")
  };

  return record(type, safe);
}


/* ------------------------------------------------------------
   17. INTEGRATION STATUS
------------------------------------------------------------ */

function getStatus() {
  return {
    appName: CONFIG.appName,

    enabled: CONFIG.enabled,

    initialized: STATE.initialized,

    currentUID: getCurrentUID(),

    auditAvailable: Boolean(getAudit()),

    qrAvailable: Boolean(window.AYNA_QR),

    profileVerificationAvailable:
      Boolean(window.AYNA_PROFILE_VERIFY),

    qrIntegrationAvailable:
      Boolean(window.AYNA_QR_INTEGRATION),

    securityAvailable:
      Boolean(window.AYNA_QR_SECURITY),

    patchedMethods: [
      ...STATE.patchedMethods
    ],

    eventCount: STATE.eventCount,

    lastEvent: STATE.lastEvent,

    errors: [
      ...STATE.errors
    ]
  };
}


/* ------------------------------------------------------------
   18. INITIALIZE ALL INTEGRATIONS
------------------------------------------------------------ */

function initializeQRActivityIntegration() {
  if (STATE.initialized) {
    return getStatus();
  }

  if (!CONFIG.enabled) {
    return getStatus();
  }

  integrateQRGenerator();

  integrateQRDownload();

  integrateCopyLink();

  integrateShareLink();

  integrateScanner();

  integrateScannedProfile();

  integrateProfileVerification();

  integrateVerifiedProfileOpening();

  integrateSecurityEvents();

  listenForSecurityEvents();

  STATE.initialized = true;

  window.dispatchEvent(
    new CustomEvent(
      "ayna:qr-activity-integration-ready",
      {
        detail: getStatus()
      }
    )
  );

  console.log(
    "AYNA BOOK ★ QR Activity Integration Ready",
    getStatus()
  );

  return getStatus();
}


/* ------------------------------------------------------------
   19. GLOBAL API
------------------------------------------------------------ */

window.AYNA_QR_ACTIVITY_INTEGRATION = {

  config: CONFIG,

  state: STATE,

  initialize: initializeQRActivityIntegration,

  logEvent: logManualEvent,

  getStatus
};


/* ------------------------------------------------------------
   20. START
------------------------------------------------------------ */

initializeQRActivityIntegration();
