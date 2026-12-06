
/* ============================================================
   AYNA BOOK ★
   FILE #35: admin-auth.js

   Admin Authentication
   Firebase Login Verification
   Email Verification
   Custom Claims Verification
   Secure Admin Access
   Session Monitoring

   Firebase SDK: 10.12.2
   ============================================================ */

import {
  auth,
  authPersistenceReady
} from "./firebase.js";

import {
  onAuthStateChanged,
  getIdTokenResult,
  signOut
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";

// ============================================================
// CONFIGURATION
// ============================================================

const ADMIN_CONFIG = {
  appName: "AYNA BOOK",
  dashboard: "./qr-activity-admin.html",
  loginPage: "./login.html",
  claimName: "admin",
  requireEmailVerification: true
};

// ============================================================
// STATE
// ============================================================

let currentAdmin = null;
let authObserverStarted = false;

// ============================================================
// HELPERS
// ============================================================

function emitAdminEvent(name, detail = {}) {
  window.dispatchEvent(
    new CustomEvent(name, { detail })
  );
}

function showStatus(message, type = "info") {
  emitAdminEvent("ayna:admin-status", {
    message,
    type
  });

  const element = document.getElementById("adminAuthStatus");

  if (element) {
    element.textContent = message;
    element.dataset.status = type;
  }
}

// ============================================================
// AUTHENTICATION CHECK
// ============================================================

export async function verifyAdminSession(options = {}) {

  const redirect = options.redirect !== false;

  try {

    await authPersistenceReady;

    const user = auth.currentUser;

    if (!user) {
      currentAdmin = null;

      showStatus("Please log in first.", "error");

      if (redirect) {
        window.location.replace(ADMIN_CONFIG.loginPage);
      }

      return {
        success: false,
        reason: "NOT_LOGGED_IN"
      };
    }

    // Refresh user information
    await user.reload();

    if (
      ADMIN_CONFIG.requireEmailVerification &&
      !user.emailVerified
    ) {
      currentAdmin = null;

      showStatus("Email verification required.", "error");

      if (redirect) {
        window.location.replace(ADMIN_CONFIG.loginPage);
      }

      return {
        success: false,
        reason: "EMAIL_NOT_VERIFIED"
      };
    }

    // Force refresh token to get latest custom claims
    const tokenResult = await getIdTokenResult(
      user,
      true
    );

    const claims = tokenResult.claims;

    // Verify server-issued admin claim
    if (claims[ADMIN_CONFIG.claimName] !== true) {

      currentAdmin = null;

      showStatus("Admin permission denied.", "error");

      emitAdminEvent("ayna:admin-denied", {
        uid: user.uid,
        reason: "MISSING_ADMIN_CLAIM"
      });

      return {
        success: false,
        reason: "NOT_ADMIN"
      };
    }

    currentAdmin = {
      uid: user.uid,
      email: user.email || "",
      emailVerified: user.emailVerified,
      admin: true
    };

    showStatus("AYNA BOOK Admin verified.", "success");

    emitAdminEvent("ayna:admin-verified", {
      uid: user.uid
    });

    return {
      success: true,
      admin: currentAdmin
    };

  } catch (error) {

    currentAdmin = null;

    console.error(
      "AYNA BOOK Admin Authentication Error:",
      error
    );

    showStatus(
      "Admin verification failed. Please try again.",
      "error"
    );

    return {
      success: false,
      reason: "VERIFICATION_ERROR",
      errorCode: error.code || "unknown"
    };
  }
}

// ============================================================
// WAIT FOR AUTH STATE
// ============================================================

export function waitForAdminAuth() {

  return new Promise((resolve) => {

    if (authObserverStarted) {
      resolve(auth.currentUser);
      return;
    }

    authObserverStarted = true;

    onAuthStateChanged(auth, (user) => {
      resolve(user);
    });

  });
}

// ============================================================
// ADMIN PAGE GUARD
// ============================================================

export async function protectAdminPage() {

  await waitForAdminAuth();

  const result = await verifyAdminSession({
    redirect: true
  });

  if (!result.success) {
    return false;
  }

  return true;
}

// ============================================================
// CURRENT ADMIN
// ============================================================

export function getCurrentAdmin() {
  return currentAdmin;
}

// ============================================================
// ADMIN LOGOUT
// ============================================================

export async function adminLogout() {

  try {

    currentAdmin = null;

    await signOut(auth);

    showStatus("Admin logged out.", "success");

    window.location.replace(
      ADMIN_CONFIG.loginPage
    );

    return true;

  } catch (error) {

    console.error("Admin logout failed:", error);

    showStatus(
      "Logout failed. Please try again.",
      "error"
    );

    return false;
  }
}

// ============================================================
// AUTO INITIALIZATION
// ============================================================

export async function initializeAdminAuth() {

  await waitForAdminAuth();

  const result = await verifyAdminSession({
    redirect: false
  });

  return result;
}

// ============================================================
// GLOBAL API
// ============================================================

window.AYNA_ADMIN_AUTH = {
  verifyAdminSession,
  protectAdminPage,
  getCurrentAdmin,
  adminLogout,
  initializeAdminAuth
};

console.log(
  "AYNA BOOK ★ Admin Authentication Module Loaded"
);
