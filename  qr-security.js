
/* ============================================================
   AYNA BOOK ★
   FILE #26: qr-security.js

   QR SECURITY & ACCESS CONTROL SYSTEM

   Account Authentication
   Email Verification
   Public Profile Access
   QR URL Validation
   Request Rate Limiting
   Security Event Logging

   Firebase SDK: 10.12.2

   IMPORTANT:
   Client-side security is an additional protection layer.
   Firebase Realtime Database Rules remain essential.
   ============================================================ */

import {
  auth,
  database
} from "./firebase.js";

import {
  onAuthStateChanged
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";

import {
  ref,
  get
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-database.js";


/* ------------------------------------------------------------
   1. CONFIGURATION
------------------------------------------------------------ */

const QR_SECURITY_CONFIG = {
  appName: "AYNA BOOK",

  version: "1.0.0",

  profilePage: "./public-profile.html",

  profileNode: "publicProfiles",

  maxUIDLength: 128,

  maxRequests: 20,

  requestWindowMs: 60 * 1000,

  cooldownMs: 30 * 1000,

  maxURLLength: 2048,

  allowedProtocol: "https:",

  storageKey: "ayna_qr_security_rate_v1",

  requireVerifiedEmailForGeneration: true,

  allowPublicProfileReading: true
};


/* ------------------------------------------------------------
   2. STATE
------------------------------------------------------------ */

const QR_SECURITY_STATE = {
  initialized: false,

  currentUser: null,

  authReady: false,

  requestCount: 0,

  blockedUntil: 0,

  lastSecurityEvent: null,

  lastError: null
};


/* ------------------------------------------------------------
   3. HELPERS
------------------------------------------------------------ */

function securityError(message, code = "QR_SECURITY_ERROR") {
  const error = new Error(message);

  error.code = code;

  QR_SECURITY_STATE.lastError = {
    code,
    message,
    timestamp: Date.now()
  };

  return error;
}


function cleanText(value, maxLength = 500) {
  if (typeof value !== "string") {
    return "";
  }

  return value
    .trim()
    .slice(0, maxLength);
}


function isValidUID(uid) {
  if (typeof uid !== "string") {
    return false;
  }

  const value = uid.trim();

  if (
    !value ||
    value.length > QR_SECURITY_CONFIG.maxUIDLength
  ) {
    return false;
  }

  return /^[A-Za-z0-9_-]+$/.test(value);
}


function getCurrentUser() {
  return QR_SECURITY_STATE.currentUser || auth.currentUser || null;
}


/* ------------------------------------------------------------
   4. SECURITY EVENT LOG
------------------------------------------------------------ */

function recordSecurityEvent(type, details = {}) {
  const event = {
    type: cleanText(type, 80),

    timestamp: Date.now(),

    uid: getCurrentUser()?.uid || null,

    details
  };

  QR_SECURITY_STATE.lastSecurityEvent = event;

  console.info(
    "[AYNA QR SECURITY]",
    event.type,
    event
  );

  window.dispatchEvent(
    new CustomEvent("ayna:qr-security-event", {
      detail: event
    })
  );

  return event;
}


/* ------------------------------------------------------------
   5. AUTHENTICATION CHECK
------------------------------------------------------------ */

function checkAuthentication() {
  const user = getCurrentUser();

  if (!user) {
    throw securityError(
      "এই কাজের জন্য প্রথমে AYNA BOOK-এ লগইন করুন।",
      "AUTH_REQUIRED"
    );
  }

  return user;
}


/* ------------------------------------------------------------
   6. EMAIL VERIFICATION CHECK
------------------------------------------------------------ */

function checkVerifiedAccount() {
  const user = checkAuthentication();

  if (
    QR_SECURITY_CONFIG.requireVerifiedEmailForGeneration &&
    user.emailVerified !== true
  ) {
    throw securityError(
      "QR তৈরি ও শেয়ার করার আগে আপনার ইমেইল যাচাই করুন।",
      "EMAIL_NOT_VERIFIED"
    );
  }

  return user;
}


/* ------------------------------------------------------------
   7. AUTH TOKEN CHECK
------------------------------------------------------------ */

async function getVerifiedAuthToken() {
  const user = checkVerifiedAccount();

  try {
    await user.reload();

    if (!user.emailVerified) {
      throw securityError(
        "আপনার ইমেইল এখনো যাচাই করা হয়নি।",
        "EMAIL_NOT_VERIFIED"
      );
    }

    const tokenResult = await user.getIdTokenResult(true);

    if (tokenResult.claims.email_verified !== true) {
      throw securityError(
        "Firebase Token-এ Email Verification পাওয়া যায়নি।",
        "TOKEN_NOT_VERIFIED"
      );
    }

    return tokenResult.token;

  } catch (error) {
    if (error.code) {
      throw error;
    }

    throw securityError(
      "Firebase পরিচয় যাচাই করা যায়নি।",
      "TOKEN_CHECK_FAILED"
    );
  }
}


/* ------------------------------------------------------------
   8. RATE LIMIT STORAGE
------------------------------------------------------------ */

function readRateLimitData() {
  try {
    const raw = localStorage.getItem(
      QR_SECURITY_CONFIG.storageKey
    );

    if (!raw) {
      return {
        timestamps: [],
        blockedUntil: 0
      };
    }

    const data = JSON.parse(raw);

    return {
      timestamps: Array.isArray(data.timestamps)
        ? data.timestamps.filter(Number.isFinite)
        : [],

      blockedUntil: Number(data.blockedUntil) || 0
    };

  } catch {
    return {
      timestamps: [],
      blockedUntil: 0
    };
  }
}


function saveRateLimitData(data) {
  try {
    localStorage.setItem(
      QR_SECURITY_CONFIG.storageKey,
      JSON.stringify(data)
    );
  } catch (error) {
    console.warn(
      "QR rate limit state could not be saved.",
      error
    );
  }
}


/* ------------------------------------------------------------
   9. RATE LIMIT CHECK
------------------------------------------------------------ */

function checkRateLimit() {
  const now = Date.now();

  const data = readRateLimitData();

  if (data.blockedUntil > now) {
    const seconds = Math.ceil(
      (data.blockedUntil - now) / 1000
    );

    throw securityError(
      `অতিরিক্ত অনুরোধ হয়েছে। ${seconds} সেকেন্ড পরে আবার চেষ্টা করুন।`,
      "RATE_LIMITED"
    );
  }

  const recentRequests = data.timestamps.filter(
    timestamp =>
      now - timestamp <
      QR_SECURITY_CONFIG.requestWindowMs
  );

  if (
    recentRequests.length >=
    QR_SECURITY_CONFIG.maxRequests
  ) {
    data.blockedUntil =
      now + QR_SECURITY_CONFIG.cooldownMs;

    data.timestamps = recentRequests;

    saveRateLimitData(data);

    QR_SECURITY_STATE.blockedUntil =
      data.blockedUntil;

    throw securityError(
      "অল্প সময়ে অনেকগুলো QR অনুরোধ করা হয়েছে। কিছুক্ষণ অপেক্ষা করুন।",
      "RATE_LIMITED"
    );
  }

  recentRequests.push(now);

  data.timestamps = recentRequests;

  saveRateLimitData(data);

  QR_SECURITY_STATE.requestCount =
    recentRequests.length;

  return true;
}


/* ------------------------------------------------------------
   10. SAFE PROFILE URL VALIDATION
------------------------------------------------------------ */

function validateProfileURL(rawURL) {
  if (typeof rawURL !== "string" || !rawURL.trim()) {
    throw securityError(
      "Profile URL পাওয়া যায়নি।",
      "INVALID_URL"
    );
  }

  if (rawURL.length > QR_SECURITY_CONFIG.maxURLLength) {
    throw securityError(
      "Profile URL নির্ধারিত সীমার চেয়ে বড়।",
      "URL_TOO_LONG"
    );
  }

  let parsed;

  try {
    parsed = new URL(rawURL);
  } catch {
    throw securityError(
      "সঠিক Profile URL দিন।",
      "INVALID_URL"
    );
  }

  if (
    parsed.protocol !==
    QR_SECURITY_CONFIG.allowedProtocol
  ) {
    throw securityError(
      "শুধু HTTPS Profile URL গ্রহণযোগ্য।",
      "UNSAFE_PROTOCOL"
    );
  }

  if (parsed.origin !== window.location.origin) {
    throw securityError(
      "অন্য ওয়েবসাইটের QR URL গ্রহণ করা যাবে না।",
      "FOREIGN_ORIGIN"
    );
  }

  const expectedPath = new URL(
    QR_SECURITY_CONFIG.profilePage,
    window.location.href
  ).pathname;

  if (parsed.pathname !== expectedPath) {
    throw securityError(
      "এটি AYNA BOOK Public Profile QR নয়।",
      "INVALID_PROFILE_PATH"
    );
  }

  const uid = parsed.searchParams.get("uid");

  if (!isValidUID(uid)) {
    throw securityError(
      "QR-এ বৈধ User ID পাওয়া যায়নি।",
      "INVALID_UID"
    );
  }

  if (
    parsed.searchParams.size !== 1 ||
    parsed.searchParams.has("redirect") ||
    parsed.searchParams.has("next")
  ) {
    throw securityError(
      "QR URL-এ অপ্রত্যাশিত তথ্য পাওয়া গেছে।",
      "UNEXPECTED_URL_PARAMETERS"
    );
  }

  return {
    valid: true,
    uid: uid.trim(),
    url: parsed.href
  };
}


/* ------------------------------------------------------------
   11. CREATE SAFE PROFILE URL
------------------------------------------------------------ */

function createSafeProfileURL(uid) {
  if (!isValidUID(uid)) {
    throw securityError(
      "বৈধ User ID প্রয়োজন।",
      "INVALID_UID"
    );
  }

  const url = new URL(
    QR_SECURITY_CONFIG.profilePage,
    window.location.href
  );

  url.searchParams.set("uid", uid.trim());

  return url.href;
}


/* ------------------------------------------------------------
   12. PUBLIC PROFILE ACCESS CHECK
------------------------------------------------------------ */

async function checkPublicProfileAccess(uid) {
  if (!QR_SECURITY_CONFIG.allowPublicProfileReading) {
    throw securityError(
      "Public Profile Access বন্ধ রয়েছে।",
      "PUBLIC_ACCESS_DISABLED"
    );
  }

  if (!isValidUID(uid)) {
    throw securityError(
      "বৈধ User ID পাওয়া যায়নি।",
      "INVALID_UID"
    );
  }

  checkRateLimit();

  try {
    const profileRef = ref(
      database,
      `${QR_SECURITY_CONFIG.profileNode}/${uid}`
    );

    const snapshot = await get(profileRef);

    if (!snapshot.exists()) {
      throw securityError(
        "এই Public Profile পাওয়া যায়নি।",
        "PROFILE_NOT_FOUND"
      );
    }

    const profile = snapshot.val();

    if (
      !profile ||
      typeof profile !== "object" ||
      Array.isArray(profile)
    ) {
      throw securityError(
        "Public Profile-এর তথ্য সঠিক নয়।",
        "INVALID_PROFILE_DATA"
      );
    }

    if (
      profile.enabled !== true ||
      profile.visibility !== "public"
    ) {
      throw securityError(
        "এই ব্যবহারকারীর Public Profile প্রকাশিত নয়।",
        "PROFILE_NOT_PUBLIC"
      );
    }

    const displayName = cleanText(
      profile.displayName,
      80
    );

    if (displayName.length < 2) {
      throw securityError(
        "Public Profile-এর নাম সঠিক নয়।",
        "INVALID_PROFILE_NAME"
      );
    }

    recordSecurityEvent(
      "PUBLIC_PROFILE_ACCESS_GRANTED",
      {
        targetUID: uid
      }
    );

    return {
      allowed: true,

      uid,

      displayName,

      profileURL: createSafeProfileURL(uid)
    };

  } catch (error) {
    recordSecurityEvent(
      "PUBLIC_PROFILE_ACCESS_CHECK_FAILED",
      {
        targetUID: uid,
        errorCode: error.code || "UNKNOWN"
      }
    );

    throw error;
  }
}


/* ------------------------------------------------------------
   13. SECURE QR GENERATION PERMISSION
------------------------------------------------------------ */

async function authorizeQRGeneration() {
  try {
    const user = checkVerifiedAccount();

    await getVerifiedAuthToken();

    recordSecurityEvent(
      "QR_GENERATION_AUTHORIZED"
    );

    return {
      allowed: true,

      uid: user.uid,

      displayName: user.displayName || "",

      profileURL: createSafeProfileURL(user.uid)
    };

  } catch (error) {
    recordSecurityEvent(
      "QR_GENERATION_DENIED",
      {
        errorCode: error.code || "UNKNOWN"
      }
    );

    throw error;
  }
}


/* ------------------------------------------------------------
   14. SECURE QR VERIFICATION
------------------------------------------------------------ */

async function verifySecureQR(rawURL) {
  const parsed = validateProfileURL(rawURL);

  const result = await checkPublicProfileAccess(
    parsed.uid
  );

  recordSecurityEvent(
    "QR_VERIFICATION_SUCCESS",
    {
      targetUID: parsed.uid
    }
  );

  return {
    valid: true,

    uid: parsed.uid,

    displayName: result.displayName,

    profileURL: result.profileURL
  };
}


/* ------------------------------------------------------------
   15. AUTH STATE LISTENER
------------------------------------------------------------ */

function initializeSecurityAuth() {
  if (QR_SECURITY_STATE.initialized) {
    return;
  }

  QR_SECURITY_STATE.initialized = true;

  onAuthStateChanged(
    auth,

    user => {
      QR_SECURITY_STATE.currentUser = user;

      QR_SECURITY_STATE.authReady = true;

      window.dispatchEvent(
        new CustomEvent("ayna:qr-security-auth", {
          detail: {
            authenticated: Boolean(user),

            emailVerified: Boolean(
              user?.emailVerified
            ),

            uid: user?.uid || null
          }
        })
      );
    },

    error => {
      QR_SECURITY_STATE.currentUser = null;

      QR_SECURITY_STATE.authReady = true;

      QR_SECURITY_STATE.lastError = {
        code: "AUTH_STATE_ERROR",
        message: error.message,
        timestamp: Date.now()
      };

      console.error(
        "[AYNA QR SECURITY] Auth error:",
        error
      );
    }
  );
}


/* ------------------------------------------------------------
   16. SECURITY STATUS
------------------------------------------------------------ */

function getSecurityStatus() {
  const user = getCurrentUser();

  const rateData = readRateLimitData();

  return {
    appName: QR_SECURITY_CONFIG.appName,

    version: QR_SECURITY_CONFIG.version,

    initialized: QR_SECURITY_STATE.initialized,

    authReady: QR_SECURITY_STATE.authReady,

    authenticated: Boolean(user),

    emailVerified: Boolean(user?.emailVerified),

    qrGenerationAllowed: Boolean(
      user &&
      user.emailVerified
    ),

    requestCount: rateData.timestamps.filter(
      timestamp =>
        Date.now() - timestamp <
        QR_SECURITY_CONFIG.requestWindowMs
    ).length,

    blockedUntil: rateData.blockedUntil,

    lastSecurityEvent:
      QR_SECURITY_STATE.lastSecurityEvent,

    lastError:
      QR_SECURITY_STATE.lastError
  };
}


/* ------------------------------------------------------------
   17. RESET LOCAL RATE LIMIT
------------------------------------------------------------ */

function clearLocalRateLimit() {
  /*
    This only clears this browser's local counter.
    It does NOT reset any server-side security limits.
  */

  try {
    localStorage.removeItem(
      QR_SECURITY_CONFIG.storageKey
    );

    QR_SECURITY_STATE.requestCount = 0;

    QR_SECURITY_STATE.blockedUntil = 0;

    recordSecurityEvent(
      "LOCAL_RATE_LIMIT_CLEARED"
    );

    return true;

  } catch {
    return false;
  }
}


/* ------------------------------------------------------------
   18. PUBLIC SECURITY API
------------------------------------------------------------ */

window.AYNA_QR_SECURITY = {

  config: QR_SECURITY_CONFIG,

  state: QR_SECURITY_STATE,

  checkAuthentication,

  checkVerifiedAccount,

  getVerifiedAuthToken,

  checkRateLimit,

  validateProfileURL,

  createSafeProfileURL,

  checkPublicProfileAccess,

  authorizeQRGeneration,

  verifySecureQR,

  getStatus: getSecurityStatus,

  clearLocalRateLimit
};


/* ------------------------------------------------------------
   19. START SECURITY SYSTEM
------------------------------------------------------------ */

initializeSecurityAuth();


console.log(
  "AYNA BOOK ★ QR Security & Access Control Ready"
);
