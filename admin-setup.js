
/* ============================================================
   AYNA BOOK ★
   FILE #36: admin-setup.js

   FIRST ADMIN SETUP
   Firebase Admin SDK
   Custom Claims
   Secure Server-side Authorization

   Firebase Project: ayna-book
   Node.js: 20+
   ============================================================ */

import {
  initializeApp,
  applicationDefault
} from "firebase-admin/app";

import {
  getAuth
} from "firebase-admin/auth";

// ============================================================
// CONFIGURATION
// ============================================================

const PROJECT_ID = "ayna-book";

const ADMIN_UID = process.env.AYNA_ADMIN_UID;

const CONFIRMATION =
  process.env.CONFIRM_ADMIN_SETUP;

// ============================================================
// SAFETY CHECKS
// ============================================================

if (!ADMIN_UID) {
  throw new Error(
    "Missing AYNA_ADMIN_UID environment variable."
  );
}

if (CONFIRMATION !== "YES") {
  throw new Error(
    "Set CONFIRM_ADMIN_SETUP=YES to confirm."
  );
}

if (ADMIN_UID.length < 10) {
  throw new Error(
    "The supplied Firebase UID looks invalid."
  );
}

// ============================================================
// FIREBASE ADMIN INITIALIZATION
// ============================================================

initializeApp({
  credential: applicationDefault(),
  projectId: PROJECT_ID
});

const adminAuth = getAuth();

// ============================================================
// CREATE FIRST ADMIN
// ============================================================

async function setupFirstAdmin() {

  try {

    // Find the existing Firebase Auth user
    const user = await adminAuth.getUser(ADMIN_UID);

    if (!user.emailVerified) {
      throw new Error(
        "The selected account email is not verified."
      );
    }

    // Preserve existing custom claims
    const existingClaims = user.customClaims || {};

    // Assign admin claim
    const updatedClaims = {
      ...existingClaims,
      admin: true
    };

    await adminAuth.setCustomUserClaims(
      ADMIN_UID,
      updatedClaims
    );

    // Force the account to obtain a fresh ID token
    await adminAuth.revokeRefreshTokens(ADMIN_UID);

    console.log("----------------------------------");
    console.log("AYNA BOOK ADMIN SETUP SUCCESSFUL");
    console.log("----------------------------------");
    console.log("Project:", PROJECT_ID);
    console.log("UID:", ADMIN_UID);
    console.log("Admin Claim:", true);
    console.log("Email Verified:", user.emailVerified);
    console.log("----------------------------------");
    console.log(
      "Sign in again to refresh the ID token."
    );

  } catch (error) {

    console.error(
      "AYNA BOOK ADMIN SETUP FAILED:",
      error.message
    );

    process.exitCode = 1;
  }
}

// ============================================================
// RUN
// ============================================================

await setupFirstAdmin();
