
/* ============================================================
   AYNA BOOK ★
   FILE #37: admin-management.js

   ADMIN MANAGEMENT SYSTEM
   Promote Admin
   Remove Admin
   Check Admin
   List Admins
   Custom Claims Management
   Revoke Refresh Tokens

   Firebase Project: ayna-book
   Node.js 20+
   ============================================================ */

import {
  initializeApp,
  applicationDefault
} from "firebase-admin/app";

import {
  getAuth
} from "firebase-admin/auth";

// ============================================================
// FIREBASE INITIALIZATION
// ============================================================

initializeApp({
  credential: applicationDefault(),
  projectId: "ayna-book"
});

const auth = getAuth();

// ============================================================
// CONFIGURATION
// ============================================================

const ACTION = process.env.AYNA_ADMIN_ACTION;
const ACTOR_UID = process.env.AYNA_ADMIN_ACTOR_UID;
const TARGET_UID = process.env.AYNA_ADMIN_TARGET_UID;

// ============================================================
// VALIDATION
// ============================================================

function validateUID(uid, name) {
  if (
    typeof uid !== "string" ||
    uid.length < 10 ||
    uid.length > 128
  ) {
    throw new Error(`Invalid ${name}.`);
  }
}

async function verifyOperator() {

  validateUID(ACTOR_UID, "operator UID");

  const operator = await auth.getUser(ACTOR_UID);

  if (!operator.emailVerified) {
    throw new Error(
      "Operator email must be verified."
    );
  }

  if (operator.customClaims?.admin !== true) {
    throw new Error(
      "Permission denied: operator is not an Admin."
    );
  }

  return operator;
}

// ============================================================
// PROMOTE USER TO ADMIN
// ============================================================

async function promoteAdmin(targetUID) {

  validateUID(targetUID, "target UID");

  const target = await auth.getUser(targetUID);

  if (!target.emailVerified) {
    throw new Error(
      "Target account email is not verified."
    );
  }

  const claims = {
    ...(target.customClaims || {}),
    admin: true
  };

  await auth.setCustomUserClaims(
    targetUID,
    claims
  );

  await auth.revokeRefreshTokens(targetUID);

  console.log("ADMIN PROMOTED SUCCESSFULLY");
  console.log("UID:", targetUID);
}

// ============================================================
// REMOVE ADMIN PERMISSION
// ============================================================

async function removeAdmin(targetUID) {

  validateUID(targetUID, "target UID");

  if (targetUID === ACTOR_UID) {
    throw new Error(
      "Self-demotion is disabled in this script."
    );
  }

  const target = await auth.getUser(targetUID);

  const claims = {
    ...(target.customClaims || {})
  };

  delete claims.admin;

  await auth.setCustomUserClaims(
    targetUID,
    claims
  );

  await auth.revokeRefreshTokens(targetUID);

  console.log("ADMIN PERMISSION REMOVED");
  console.log("UID:", targetUID);
}

// ============================================================
// CHECK ADMIN
// ============================================================

async function checkAdmin(targetUID) {

  validateUID(targetUID, "target UID");

  const user = await auth.getUser(targetUID);

  console.log({
    uid: user.uid,
    email: user.email || "",
    emailVerified: user.emailVerified,
    isAdmin: user.customClaims?.admin === true
  });
}

// ============================================================
// LIST ADMIN USERS
// ============================================================

async function listAdmins() {

  let pageToken;

  const admins = [];

  do {

    const result = await auth.listUsers(
      1000,
      pageToken
    );

    for (const user of result.users) {

      if (user.customClaims?.admin === true) {

        admins.push({
          uid: user.uid,
          email: user.email || "",
          emailVerified: user.emailVerified
        });

      }
    }

    pageToken = result.pageToken;

  } while (pageToken);

  console.log("AYNA BOOK ADMIN USERS:");

  console.table(admins);
}

// ============================================================
// MAIN MANAGEMENT CONTROLLER
// ============================================================

async function runAdminManagement() {

  try {

    if (!ACTION) {
      throw new Error(
        "Set AYNA_ADMIN_ACTION."
      );
    }

    // Every action requires an existing Admin operator
    await verifyOperator();

    switch (ACTION) {

      case "promote":

        await promoteAdmin(TARGET_UID);
        break;

      case "remove":

        await removeAdmin(TARGET_UID);
        break;

      case "check":

        await checkAdmin(TARGET_UID);
        break;

      case "list":

        await listAdmins();
        break;

      default:

        throw new Error(
          "Unknown action. Use promote, remove, check or list."
        );
    }

    console.log(
      "AYNA BOOK Admin Management Completed."
    );

  } catch (error) {

    console.error(
      "ADMIN MANAGEMENT FAILED:",
      error.message
    );

    process.exitCode = 1;
  }
}

// ============================================================
// RUN
// ============================================================

await runAdminManagement();
