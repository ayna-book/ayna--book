
"use strict";

/**
 * =========================================================
 * AYNA BOOK
 * ZERO TRUST ACCESS CONTROL
 *
 * File: functions/security-access-control.js
 *
 * Features:
 * - Role Based Access Control
 * - Permission Matrix
 * - Admin Hierarchy
 * - Zero Trust Authorization
 * - Temporary Permissions
 * - Permission Revocation
 * - Access Audit
 *
 * Firebase Admin SDK
 * =========================================================
 */

import crypto from "node:crypto";

import {
  writeNotificationAudit
} from "./notification-audit.js";

/* =========================================================
   1. CONFIGURATION
========================================================= */

const CONFIG = Object.freeze({

  root: "security_access_control",

  rolesPath: "roles",

  assignmentsPath: "assignments",

  permissionPath: "permission_overrides",

  auditPath: "access_audit",

  maxPermissionDuration:
    30 * 24 * 60 * 60 * 1000,

  maxAuditEntries: 100,

  version: "1.0.0"

});

/* =========================================================
   2. ROLE DEFINITIONS
========================================================= */

export const ROLES = Object.freeze({

  USER: "user",

  SUPPORT: "support",

  MODERATOR: "moderator",

  CONTENT_ADMIN: "content_admin",

  SECURITY_ANALYST: "security_analyst",

  ADMIN: "admin",

  SUPER_ADMIN: "super_admin"

});

/* =========================================================
   3. PERMISSION DEFINITIONS
========================================================= */

export const PERMISSIONS = Object.freeze({

  VIEW_OWN_PROFILE: "profile.view.own",

  UPDATE_OWN_PROFILE: "profile.update.own",

  CREATE_POST: "post.create",

  DELETE_OWN_POST: "post.delete.own",

  MODERATE_CONTENT: "content.moderate",

  REMOVE_CONTENT: "content.remove",

  REVIEW_REPORTS: "reports.review",

  VIEW_SUPPORT_REQUESTS: "support.view",

  RESPOND_SUPPORT: "support.respond",

  VIEW_SECURITY_ALERTS: "security.alerts.view",

  INVESTIGATE_SECURITY:
    "security.investigate",

  RESTRICT_ACCOUNT: "account.restrict",

  RELEASE_RESTRICTION:
    "account.restriction.release",

  MANAGE_ROLES: "roles.manage",

  MANAGE_PERMISSIONS:
    "permissions.manage",

  VIEW_AUDIT_LOGS: "audit.view",

  SYSTEM_SETTINGS: "system.settings.manage"

});

/* =========================================================
   4. ROLE PERMISSION MATRIX
========================================================= */

const ROLE_PERMISSIONS = Object.freeze({

  user: [

    PERMISSIONS.VIEW_OWN_PROFILE,

    PERMISSIONS.UPDATE_OWN_PROFILE,

    PERMISSIONS.CREATE_POST,

    PERMISSIONS.DELETE_OWN_POST

  ],

  support: [

    PERMISSIONS.VIEW_SUPPORT_REQUESTS,

    PERMISSIONS.RESPOND_SUPPORT

  ],

  moderator: [

    PERMISSIONS.MODERATE_CONTENT,

    PERMISSIONS.REMOVE_CONTENT,

    PERMISSIONS.REVIEW_REPORTS

  ],

  content_admin: [

    PERMISSIONS.MODERATE_CONTENT,

    PERMISSIONS.REMOVE_CONTENT,

    PERMISSIONS.REVIEW_REPORTS

  ],

  security_analyst: [

    PERMISSIONS.VIEW_SECURITY_ALERTS,

    PERMISSIONS.INVESTIGATE_SECURITY,

    PERMISSIONS.VIEW_AUDIT_LOGS

  ],

  admin: [

    PERMISSIONS.VIEW_SUPPORT_REQUESTS,

    PERMISSIONS.RESPOND_SUPPORT,

    PERMISSIONS.MODERATE_CONTENT,

    PERMISSIONS.REMOVE_CONTENT,

    PERMISSIONS.REVIEW_REPORTS,

    PERMISSIONS.VIEW_SECURITY_ALERTS,

    PERMISSIONS.INVESTIGATE_SECURITY,

    PERMISSIONS.RESTRICT_ACCOUNT,

    PERMISSIONS.RELEASE_RESTRICTION,

    PERMISSIONS.VIEW_AUDIT_LOGS

  ],

  super_admin: Object.values(PERMISSIONS)

});

/* =========================================================
   5. ROLE HIERARCHY
========================================================= */

const ROLE_LEVEL = Object.freeze({

  user: 1,

  support: 2,

  moderator: 3,

  content_admin: 4,

  security_analyst: 4,

  admin: 5,

  super_admin: 6

});

/* =========================================================
   6. UTILITIES
========================================================= */

function createId() {

  return crypto.randomUUID();

}

function safeText(value, max = 300) {

  if (typeof value !== "string") {
    return "";
  }

  return value
    .replace(/[\u0000-\u001F\u007F]/g, "")
    .slice(0, max)
    .trim();

}

function validateUid(uid) {

  if (
    typeof uid !== "string" ||
    uid.length < 1 ||
    uid.length > 128 ||
    !/^[a-zA-Z0-9_-]+$/.test(uid)
  ) {

    throw new Error("Invalid UID.");

  }

  return uid;

}

function validateDatabase(db) {

  if (!db) {

    throw new Error(
      "Firebase database is required."
    );

  }

}

function validateRole(role) {

  if (!Object.values(ROLES).includes(role)) {

    throw new Error("Invalid role.");

  }

  return role;

}

function validatePermission(permission) {

  if (
    !Object.values(PERMISSIONS).includes(permission)
  ) {

    throw new Error(
      "Unknown permission."
    );

  }

  return permission;

}

/* =========================================================
   7. VERIFIED ADMIN IDENTITY
========================================================= */

/**
 * Call after verifying Firebase ID token with Admin SDK.
 *
 * Never accept adminUid or role from an untrusted client.
 */

export function verifyAdminIdentity(decodedToken) {

  if (
    !decodedToken ||
    typeof decodedToken.uid !== "string" ||
    decodedToken.admin !== true
  ) {

    throw new Error(
      "Administrator authentication required."
    );

  }

  return decodedToken.uid;

}

/* =========================================================
   8. GET USER ROLES
========================================================= */

export async function getUserRoles({

  db,

  uid

}) {

  validateDatabase(db);

  uid = validateUid(uid);

  const snapshot = await db.ref(

    `${CONFIG.root}/${CONFIG.assignmentsPath}/${uid}`

  ).get();

  if (!snapshot.exists()) {

    return ["user"];

  }

  const data = snapshot.val();

  const roles = Array.isArray(data.roles)
    ? data.roles
    : [];

  const now = Date.now();

  const activeRoles = roles.filter(item => {

    if (
      !item ||
      !Object.values(ROLES).includes(item.role)
    ) {

      return false;

    }

    if (
      item.expiresAt &&
      Number(item.expiresAt) <= now
    ) {

      return false;

    }

    return true;

  }).map(item => item.role);

  return [

    "user",

    ...new Set(activeRoles)

  ];

}

/* =========================================================
   9. GET USER PERMISSIONS
========================================================= */

export async function getUserPermissions({

  db,

  uid

}) {

  const roles = await getUserRoles({

    db,

    uid

  });

  const permissions = new Set();

  for (const role of roles) {

    const rolePermissions =
      ROLE_PERMISSIONS[role] || [];

    rolePermissions.forEach(permission => {

      permissions.add(permission);

    });

  }

  const overrideSnapshot = await db.ref(

    `${CONFIG.root}/${CONFIG.permissionPath}/${uid}`

  ).get();

  if (overrideSnapshot.exists()) {

    const overrides = overrideSnapshot.val();

    const now = Date.now();

    for (const item of Object.values(overrides)) {

      if (
        !item ||
        item.status !== "active" ||
        Number(item.expiresAt) <= now
      ) {

        continue;

      }

      if (
        item.effect === "allow" &&
        Object.values(PERMISSIONS).includes(item.permission)
      ) {

        permissions.add(item.permission);

      }

      if (
        item.effect === "deny"
      ) {

        permissions.delete(item.permission);

      }

    }

  }

  return {

    roles,

    permissions: [...permissions]

  };

}

/* =========================================================
   10. CHECK PERMISSION
========================================================= */

export async function hasPermission({

  db,

  uid,

  permission

}) {

  validatePermission(permission);

  const result = await getUserPermissions({

    db,

    uid

  });

  return result.permissions.includes(
    permission
  );

}

/* =========================================================
   11. ZERO TRUST AUTHORIZATION
========================================================= */

/**
 * Always call this inside protected server-side operations.
 *
 * This checks:
 * - Verified Firebase identity
 * - Current role assignment
 * - Permission
 * - Account restriction
 * - Resource ownership
 */

export async function authorizeAccess({

  db,

  decodedToken,

  permission,

  resourceOwnerUid = null,

  restrictionChecker = null

}) {

  validateDatabase(db);

  if (
    !decodedToken ||
    typeof decodedToken.uid !== "string"
  ) {

    throw new Error(
      "Authentication required."
    );

  }

  const uid = validateUid(decodedToken.uid);

  validatePermission(permission);

  if (restrictionChecker) {

    const restriction = await restrictionChecker({

      db,

      uid

    });

    if (restriction.restricted) {

      throw new Error(
        "Account access is temporarily restricted."
      );

    }

  }

  const ownershipPermission = [

    PERMISSIONS.VIEW_OWN_PROFILE,

    PERMISSIONS.UPDATE_OWN_PROFILE,

    PERMISSIONS.DELETE_OWN_POST

  ];

  if (
    ownershipPermission.includes(permission) &&
    resourceOwnerUid !== null &&
    resourceOwnerUid !== uid
  ) {

    throw new Error(
      "Resource ownership verification failed."
    );

  }

  const allowed = await hasPermission({

    db,

    uid,

    permission

  });

  if (!allowed) {

    throw new Error(
      "Access denied: insufficient permission."
    );

  }

  return {

    authorized: true,

    uid,

    permission

  };

}

/* =========================================================
   12. ASSIGN ROLE
========================================================= */

export async function assignUserRole({

  db,

  decodedToken,

  targetUid,

  role,

  durationMs = null

}) {

  validateDatabase(db);

  const adminUid =
    verifyAdminIdentity(decodedToken);

  targetUid = validateUid(targetUid);

  role = validateRole(role);

  if (role === ROLES.SUPER_ADMIN) {

    throw new Error(
      "Super Admin assignment requires a separate secure provisioning process."
    );

  }

  if (
    ROLE_LEVEL[role] >= ROLE_LEVEL.admin
  ) {

    if (
      decodedToken.superAdmin !== true
    ) {

      throw new Error(
        "Only Super Admin can assign elevated admin roles."
      );

    }

  }

  if (adminUid === targetUid) {

    throw new Error(
      "Self-role assignment is not allowed."
    );

  }

  const duration = durationMs === null

    ? null

    : Math.min(

        CONFIG.maxPermissionDuration,

        Math.max(60 * 1000, Number(durationMs) || 0)

      );

  const now = Date.now();

  const ref = db.ref(

    `${CONFIG.root}/${CONFIG.assignmentsPath}/${targetUid}/roles`

  );

  const transaction = await ref.transaction(current => {

    const roles = Array.isArray(current)
      ? current
      : [];

    const filtered = roles.filter(item =>

      item?.role !== role

    );

    filtered.push({

      role,

      assignedBy: adminUid,

      assignedAt: now,

      expiresAt: duration
        ? now + duration
        : null

    });

    return filtered;

  });

  if (!transaction.committed) {

    throw new Error(
      "Role assignment failed."
    );

  }

  await writeNotificationAudit({

    db,

    actorUid: adminUid,

    event: "admin_action",

    metadata: {

      action: "assign_user_role",

      targetUid,

      role

    }

  });

  return {

    success: true,

    targetUid,

    role

  };

}

/* =========================================================
   13. REVOKE ROLE
========================================================= */

export async function revokeUserRole({

  db,

  decodedToken,

  targetUid,

  role

}) {

  validateDatabase(db);

  const adminUid =
    verifyAdminIdentity(decodedToken);

  targetUid = validateUid(targetUid);

  role = validateRole(role);

  if (
    role === ROLES.SUPER_ADMIN
  ) {

    throw new Error(
      "Super Admin role cannot be revoked through this endpoint."
    );

  }

  if (
    ROLE_LEVEL[role] >= ROLE_LEVEL.admin &&
    decodedToken.superAdmin !== true
  ) {

    throw new Error(
      "Super Admin approval required."
    );

  }

  const ref = db.ref(

    `${CONFIG.root}/${CONFIG.assignmentsPath}/${targetUid}/roles`

  );

  let previous = null;

  const transaction = await ref.transaction(current => {

    if (!Array.isArray(current)) {
      return;
    }

    previous = current;

    return current.filter(item =>

      item?.role !== role

    );

  });

  if (!transaction.committed) {

    throw new Error(
      "Role not found or already revoked."
    );

  }

  await writeNotificationAudit({

    db,

    actorUid: adminUid,

    event: "admin_action",

    metadata: {

      action: "revoke_user_role",

      targetUid,

      role

    }

  });

  return {

    success: true,

    targetUid,

    role

  };

}

/* =========================================================
   14. TEMPORARY PERMISSION OVERRIDE
========================================================= */

export async function grantTemporaryPermission({

  db,

  decodedToken,

  targetUid,

  permission,

  effect = "allow",

  durationMs = 60 * 60 * 1000

}) {

  validateDatabase(db);

  const adminUid =
    verifyAdminIdentity(decodedToken);

  targetUid = validateUid(targetUid);

  validatePermission(permission);

  if (!["allow", "deny"].includes(effect)) {

    throw new Error(
      "Invalid permission effect."
    );

  }

  if (
    effect === "allow" &&
    decodedToken.superAdmin !== true
  ) {

    throw new Error(
      "Super Admin approval required for permission grants."
    );

  }

  const duration = Math.min(

    CONFIG.maxPermissionDuration,

    Math.max(60 * 1000, Number(durationMs) || 0)

  );

  const id = createId();

  const now = Date.now();

  await db.ref(

    `${CONFIG.root}/${CONFIG.permissionPath}/${targetUid}/${id}`

  ).set({

    permission,

    effect,

    status: "active",

    assignedBy: adminUid,

    createdAt: now,

    expiresAt: now + duration

  });

  await writeNotificationAudit({

    db,

    actorUid: adminUid,

    event: "admin_action",

    metadata: {

      action: "temporary_permission",

      targetUid,

      permission,

      effect

    }

  });

  return {

    success: true,

    permissionId: id,

    expiresAt: now + duration

  };

}

/* =========================================================
   15. REVOKE TEMPORARY PERMISSION
========================================================= */

export async function revokeTemporaryPermission({

  db,

  decodedToken,

  targetUid,

  permissionId

}) {

  validateDatabase(db);

  const adminUid =
    verifyAdminIdentity(decodedToken);

  targetUid = validateUid(targetUid);

  const ref = db.ref(

    `${CONFIG.root}/${CONFIG.permissionPath}/${targetUid}/${permissionId}`

  );

  const snapshot = await ref.get();

  if (!snapshot.exists()) {

    throw new Error(
      "Permission override not found."
    );

  }

  await ref.update({

    status: "revoked",

    revokedBy: adminUid,

    revokedAt: Date.now()

  });

  await writeNotificationAudit({

    db,

    actorUid: adminUid,

    event: "admin_action",

    metadata: {

      action: "revoke_temporary_permission",

      targetUid,

      permissionId

    }

  });

  return {

    success: true,

    permissionId

  };

}

/* =========================================================
   16. ACCESS AUDIT
========================================================= */

export async function recordAccessDecision({

  db,

  uid,

  permission,

  allowed,

  reason = ""

}) {

  validateDatabase(db);

  uid = validateUid(uid);

  validatePermission(permission);

  const id = createId();

  const now = Date.now();

  const record = {

    id,

    uid,

    permission,

    allowed: Boolean(allowed),

    reason: safeText(reason, 300),

    timestamp: now

  };

  await db.ref(

    `${CONFIG.root}/${CONFIG.auditPath}/${id}`

  ).set(record);

  return {

    success: true,

    auditId: id

  };

}

/* =========================================================
   17. ACCESS CONTROL HEALTH
========================================================= */

export async function getAccessControlHealth({

  db

}) {

  validateDatabase(db);

  const snapshot = await db.ref(

    CONFIG.root

  ).get();

  return {

    available: true,

    databaseHasAccessData:
      snapshot.exists(),

    version: CONFIG.version,

    checkedAt: Date.now()

  };

}

/* =========================================================
   END
========================================================= */
