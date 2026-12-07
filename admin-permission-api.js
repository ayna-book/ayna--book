/* ============================================================
   AYNA BOOK ★
   FILE: backend/admin-permission-api.js

   SERVER-SIDE ADMIN PERMISSION API
   Firebase Admin SDK + Express + Realtime Database

   Routes:
   GET   /me
   PATCH /users/:uid/role
   PATCH /users/:uid/permissions

   Allowed roles:
   viewer | moderator | admin

   IMPORTANT:
   Super Admin must be assigned manually through a trusted
   server-side process. This API cannot promote anyone to
   Super Admin.
   ============================================================ */

import express from "express";
import {
  applicationDefault,
  getApps,
  initializeApp
} from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { getDatabase } from "firebase-admin/database";

const router = express.Router();

router.use(express.json({ limit: "20kb" }));

/* ------------------------------------------------------------
   1. FIREBASE ADMIN INITIALIZATION
   ------------------------------------------------------------ */

const firebaseApp = getApps().length
  ? getApps()[0]
  : initializeApp({
      credential: applicationDefault(),
      databaseURL: process.env.FIREBASE_DATABASE_URL
    });

const adminAuth = getAuth(firebaseApp);
const database = getDatabase(firebaseApp);

/* ------------------------------------------------------------
   2. ROLE PERMISSIONS
   ------------------------------------------------------------ */

const ROLE_PERMISSIONS = Object.freeze({
  viewer: [
    "activity.read",
    "users.read"
  ],

  moderator: [
    "activity.read",
    "users.read",
    "posts.moderate",
    "reports.review"
  ],

  admin: [
    "activity.read",
    "users.read",
    "posts.moderate",
    "reports.review",
    "users.manage",
    "settings.read"
  ]
});

const ALL_PERMISSIONS = Object.freeze([
  ...new Set(Object.values(ROLE_PERMISSIONS).flat())
]);

const ALLOWED_ROLES = Object.freeze([
  "viewer",
  "moderator",
  "admin"
]);

/* ------------------------------------------------------------
   3. RESPONSE HELPERS
   ------------------------------------------------------------ */

function sendError(res, status, message) {
  return res.status(status).json({
    success: false,
    message
  });
}

function getBearerToken(req) {
  const header = req.headers.authorization || "";
  const match = header.match(/^Bearer\s+(.+)$/i);

  return match ? match[1].trim() : null;
}

/* ------------------------------------------------------------
   4. VERIFY FIREBASE USER TOKEN
   ------------------------------------------------------------ */

async function requireFirebaseUser(req, res, next) {
  try {
    const token = getBearerToken(req);

    if (!token) {
      return sendError(
        res,
        401,
        "Authentication token is required."
      );
    }

    const decoded = await adminAuth.verifyIdToken(
      token,
      true
    );

    req.firebaseUser = decoded;
    next();

  } catch (error) {
    console.error("AYNA AUTH ERROR:", error.message);

    return sendError(
      res,
      401,
      "Invalid, expired, or revoked authentication token."
    );
  }
}

/* ------------------------------------------------------------
   5. GET USER ROLE AND PERMISSIONS
   ------------------------------------------------------------ */

function getUserAccess(claims) {
  const isSuperAdmin = claims.superAdmin === true;

  if (isSuperAdmin) {
    return {
      role: "superadmin",
      isAdmin: true,
      isSuperAdmin: true,
      permissions: ["*"]
    };
  }

  const role = ALLOWED_ROLES.includes(claims.role)
    ? claims.role
    : claims.admin === true
      ? "admin"
      : "viewer";

  const rolePermissions = ROLE_PERMISSIONS[role];

  const extraPermissions = Array.isArray(claims.permissions)
    ? claims.permissions.filter(
        permission =>
          typeof permission === "string" &&
          rolePermissions.includes(permission)
      )
    : [];

  return {
    role,
    isAdmin: role === "admin",
    isSuperAdmin: false,
    permissions: [
      ...new Set([
        ...rolePermissions,
        ...extraPermissions
      ])
    ]
  };
}

/* ------------------------------------------------------------
   6. REQUIRE SUPER ADMIN
   ------------------------------------------------------------ */

function requireSuperAdmin(req, res, next) {
  const access = getUserAccess(req.firebaseUser);

  if (!access.isSuperAdmin) {
    return sendError(
      res,
      403,
      "Super Admin permission is required."
    );
  }

  req.adminAccess = access;
  next();
}

/* ------------------------------------------------------------
   7. SERVER-SIDE AUDIT LOG
   ------------------------------------------------------------ */

async function writeAuditLog({
  actor,
  action,
  targetUid,
  details = {}
}) {
  const logRef = database.ref("adminAuditLogs").push();

  await logRef.set({
    actorUid: actor.uid,
    actorEmail: actor.email || null,
    actorRole: "superadmin",
    action,
    targetUid,
    details,
    createdAt: Date.now()
  });
}

/* ------------------------------------------------------------
   8. GET CURRENT ADMIN PERMISSION
   GET /me
   ------------------------------------------------------------ */

router.get(
  "/me",
  requireFirebaseUser,
  async (req, res) => {
    try {
      const access = getUserAccess(req.firebaseUser);

      return res.json({
        success: true,
        uid: req.firebaseUser.uid,
        email: req.firebaseUser.email || null,
        emailVerified: req.firebaseUser.email_verified === true,
        ...access
      });

    } catch (error) {
      console.error("PERMISSION CHECK ERROR:", error);

      return sendError(
        res,
        500,
        "Unable to verify permissions."
      );
    }
  }
);

/* ------------------------------------------------------------
   9. CHANGE USER ROLE
   PATCH /users/:uid/role

   JSON:
   {
     "role": "moderator"
   }

   Only Super Admin can use this endpoint.
   Super Admin cannot be assigned through this endpoint.
   ------------------------------------------------------------ */

router.patch(
  "/users/:uid/role",
  requireFirebaseUser,
  requireSuperAdmin,
  async (req, res) => {
    try {
      const targetUid = String(req.params.uid || "").trim();
      const role = req.body?.role;

      if (!targetUid || targetUid.length > 128) {
        return sendError(res, 400, "Invalid user ID.");
      }

      if (!ALLOWED_ROLES.includes(role)) {
        return sendError(
          res,
          400,
          "Role must be viewer, moderator, or admin."
        );
      }

      const targetUser = await adminAuth.getUser(targetUid);

      if (targetUser.customClaims?.superAdmin === true) {
        return sendError(
          res,
          403,
          "This API cannot change a Super Admin account."
        );
      }

      const oldClaims = targetUser.customClaims || {};

      const newClaims = {
        ...oldClaims,
        role,
        admin: role === "admin",
        permissions: ROLE_PERMISSIONS[role]
      };

      await adminAuth.setCustomUserClaims(
        targetUid,
        newClaims
      );

      await writeAuditLog({
        actor: req.firebaseUser,
        action: "USER_ROLE_UPDATED",
        targetUid,
        details: {
          previousRole: oldClaims.role || "viewer",
          newRole: role
        }
      });

      return res.json({
        success: true,
        message: "User role updated successfully.",
        uid: targetUid,
        role,
        permissions: ROLE_PERMISSIONS[role],
        note: "The user must refresh their ID token to receive updated claims."
      });

    } catch (error) {
      console.error("ROLE UPDATE ERROR:", error);

      return sendError(
        res,
        500,
        "Unable to update user role."
      );
    }
  }
);

/* ------------------------------------------------------------
   10. CHANGE USER PERMISSIONS
   PATCH /users/:uid/permissions

   JSON:
   {
     "permissions": [
       "activity.read",
       "users.read"
     ]
   }

   Only permissions allowed by the user's role are accepted.
   ------------------------------------------------------------ */

router.patch(
  "/users/:uid/permissions",
  requireFirebaseUser,
  requireSuperAdmin,
  async (req, res) => {
    try {
      const targetUid = String(req.params.uid || "").trim();
      const requested = req.body?.permissions;

      if (!targetUid || targetUid.length > 128) {
        return sendError(res, 400, "Invalid user ID.");
      }

      if (
        !Array.isArray(requested) ||
        requested.length > ALL_PERMISSIONS.length
      ) {
        return sendError(
          res,
          400,
          "A valid permissions array is required."
        );
      }

      if (
        !requested.every(
          permission =>
            typeof permission === "string" &&
            ALL_PERMISSIONS.includes(permission)
        )
      ) {
        return sendError(
          res,
          400,
          "One or more permissions are not recognized."
        );
      }

      const targetUser = await adminAuth.getUser(targetUid);
      const oldClaims = targetUser.customClaims || {};

      if (oldClaims.superAdmin === true) {
        return sendError(
          res,
          403,
          "Super Admin permissions cannot be changed here."
        );
      }

      const role = ALLOWED_ROLES.includes(oldClaims.role)
        ? oldClaims.role
        : oldClaims.admin === true
          ? "admin"
          : "viewer";

      const allowedForRole = ROLE_PERMISSIONS[role];

      const invalidForRole = requested.filter(
        permission => !allowedForRole.includes(permission)
      );

      if (invalidForRole.length) {
        return sendError(
          res,
          400,
          "Requested permissions exceed the user's role."
        );
      }

      const newPermissions = [...new Set(requested)];

      await adminAuth.setCustomUserClaims(targetUid, {
        ...oldClaims,
        role,
        admin: role === "admin",
        permissions: newPermissions
      });

      await writeAuditLog({
        actor: req.firebaseUser,
        action: "USER_PERMISSIONS_UPDATED",
        targetUid,
        details: {
          role,
          permissions: newPermissions
        }
      });

      return res.json({
        success: true,
        message: "Permissions updated successfully.",
        uid: targetUid,
        role,
        permissions: newPermissions,
        note: "The user must refresh their ID token to receive updated claims."
      });

    } catch (error) {
      console.error("PERMISSION UPDATE ERROR:", error);

      return sendError(
        res,
        500,
        "Unable to update user permissions."
      );
    }
  }
);

/* ------------------------------------------------------------
   11. GET ALLOWED ROLE DEFINITIONS
   GET /roles
   ------------------------------------------------------------ */

router.get(
  "/roles",
  requireFirebaseUser,
  requireSuperAdmin,
  (req, res) => {
    return res.json({
      success: true,
      roles: ROLE_PERMISSIONS
    });
  }
);

/* ------------------------------------------------------------
   12. EXPORT ROUTER
   ------------------------------------------------------------ */

export default router;