
"use strict";

/**
 * =========================================================
 * AYNA BOOK
 * ADVANCED SECURITY THREAT RESPONSE
 *
 * File: functions/security-threat-response.js
 *
 * Features:
 * - Admin Authorization
 * - Temporary Account Restriction
 * - Threat Investigation
 * - Incident Management
 * - Account Recovery
 * - Audit Logging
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

  root: "security_threat_response",

  restrictionsPath: "restrictions",

  incidentsPath: "incidents",

  investigationsPath: "investigations",

  recoveryPath: "recovery_requests",

  maxRestrictionMs: 7 * 24 * 60 * 60 * 1000,

  defaultRestrictionMs: 30 * 60 * 1000,

  maxReasonLength: 500,

  version: "1.0.0"

});

/* =========================================================
   2. UTILITIES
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

    throw new Error("Invalid user ID.");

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

/* =========================================================
   3. ADMIN AUTHORIZATION
========================================================= */

/**
 * Call only after Firebase Admin verifies the ID token.
 *
 * Admin authorization is checked on the server.
 * Never trust a client-provided isAdmin property.
 */

export function assertSecurityAdmin(decodedToken) {

  if (
    !decodedToken ||
    decodedToken.admin !== true
  ) {

    throw new Error(
      "Unauthorized security administration."
    );

  }

  if (
    typeof decodedToken.uid !== "string"
  ) {

    throw new Error(
      "Invalid administrator identity."
    );

  }

  return decodedToken.uid;

}

/* =========================================================
   4. CREATE SECURITY INCIDENT
========================================================= */

export async function createSecurityIncident({

  db,

  adminUid,

  targetUid,

  threatType,

  severity = "medium",

  reason,

  metadata = {}

}) {

  validateDatabase(db);

  adminUid = validateUid(adminUid);

  targetUid = validateUid(targetUid);

  if (adminUid === targetUid) {

    throw new Error(
      "Self-targeted security action is not allowed."
    );

  }

  const allowedSeverity = [

    "low",

    "medium",

    "high",

    "critical"

  ];

  if (!allowedSeverity.includes(severity)) {

    throw new Error("Invalid severity.");

  }

  const id = createId();

  const now = Date.now();

  const incident = {

    id,

    adminUid,

    targetUid,

    threatType: safeText(threatType, 100),

    severity,

    reason: safeText(
      reason,
      CONFIG.maxReasonLength
    ),

    metadata: {

      source: safeText(metadata.source, 80),

      threatId: safeText(metadata.threatId, 100)

    },

    status: "open",

    createdAt: now,

    updatedAt: now

  };

  await db.ref(

    `${CONFIG.root}/${CONFIG.incidentsPath}/${id}`

  ).set(incident);

  await writeNotificationAudit({

    db,

    actorUid: adminUid,

    event: "admin_action",

    metadata: {

      action: "create_security_incident",

      incidentId: id,

      targetUid

    }

  });

  return {

    success: true,

    incidentId: id

  };

}

/* =========================================================
   5. TEMPORARY ACCOUNT RESTRICTION
========================================================= */

/**
 * This creates a restriction record.
 *
 * Protected APIs must independently check this record.
 * Creating this record alone does not disable Firebase Auth.
 */

export async function restrictAccount({

  db,

  adminUid,

  targetUid,

  reason,

  durationMs = CONFIG.defaultRestrictionMs,

  incidentId = null

}) {

  validateDatabase(db);

  adminUid = validateUid(adminUid);

  targetUid = validateUid(targetUid);

  if (adminUid === targetUid) {

    throw new Error(
      "Self-restriction is not allowed."
    );

  }

  const duration = Math.min(

    CONFIG.maxRestrictionMs,

    Math.max(60 * 1000, Number(durationMs) || 0)

  );

  const now = Date.now();

  const ref = db.ref(

    `${CONFIG.root}/${CONFIG.restrictionsPath}/${targetUid}`

  );

  let previous = null;

  const transaction = await ref.transaction(current => {

    if (
      current &&
      current.status === "active" &&
      Number(current.expiresAt) > now
    ) {

      return;

    }

    previous = current;

    return {

      status: "active",

      targetUid,

      adminUid,

      reason: safeText(
        reason,
        CONFIG.maxReasonLength
      ),

      incidentId: safeText(incidentId, 100),

      createdAt: now,

      expiresAt: now + duration

    };

  });

  if (!transaction.committed) {

    throw new Error(
      "Account already has an active restriction."
    );

  }

  try {

    await writeNotificationAudit({

      db,

      actorUid: adminUid,

      event: "admin_action",

      metadata: {

        action: "restrict_account",

        targetUid,

        durationMs: duration,

        incidentId

      }

    });

  } catch (error) {

    await ref.set(previous || null);

    throw error;

  }

  return {

    success: true,

    targetUid,

    expiresAt: now + duration

  };

}

/* =========================================================
   6. CHECK ACCOUNT RESTRICTION
========================================================= */

export async function checkAccountRestriction({

  db,

  uid

}) {

  validateDatabase(db);

  uid = validateUid(uid);

  const ref = db.ref(

    `${CONFIG.root}/${CONFIG.restrictionsPath}/${uid}`

  );

  const snapshot = await ref.get();

  if (!snapshot.exists()) {

    return {

      restricted: false

    };

  }

  const restriction = snapshot.val();

  const now = Date.now();

  if (
    restriction.status !== "active" ||
    Number(restriction.expiresAt) <= now
  ) {

    if (restriction.status === "active") {

      await ref.transaction(current => {

        if (
          current &&
          current.status === "active" &&
          Number(current.expiresAt) <= Date.now()
        ) {

          return {

            ...current,

            status: "expired",

            expiredAt: Date.now()

          };

        }

        return;

      });

    }

    return {

      restricted: false

    };

  }

  return {

    restricted: true,

    reason: safeText(restriction.reason, 300),

    expiresAt: restriction.expiresAt

  };

}

/* =========================================================
   7. LIFT ACCOUNT RESTRICTION
========================================================= */

export async function liftAccountRestriction({

  db,

  adminUid,

  targetUid,

  reason

}) {

  validateDatabase(db);

  adminUid = validateUid(adminUid);

  targetUid = validateUid(targetUid);

  if (adminUid === targetUid) {

    throw new Error(
      "Self-service admin override is not allowed."
    );

  }

  const ref = db.ref(

    `${CONFIG.root}/${CONFIG.restrictionsPath}/${targetUid}`

  );

  const now = Date.now();

  let previous = null;

  const transaction = await ref.transaction(current => {

    if (
      !current ||
      current.status !== "active"
    ) {

      return;

    }

    previous = current;

    return {

      ...current,

      status: "released",

      releasedAt: now,

      releasedBy: adminUid,

      releaseReason: safeText(reason, 300)

    };

  });

  if (!transaction.committed) {

    throw new Error(
      "No active restriction found."
    );

  }

  try {

    await writeNotificationAudit({

      db,

      actorUid: adminUid,

      event: "admin_action",

      metadata: {

        action: "release_account_restriction",

        targetUid,

        reason: safeText(reason, 300)

      }

    });

  } catch (error) {

    await ref.set(previous);

    throw error;

  }

  return {

    success: true,

    targetUid,

    status: "released"

  };

}

/* =========================================================
   8. CREATE INVESTIGATION
========================================================= */

export async function createSecurityInvestigation({

  db,

  adminUid,

  incidentId,

  notes,

  priority = "normal"

}) {

  validateDatabase(db);

  adminUid = validateUid(adminUid);

  const allowed = [

    "low",

    "normal",

    "high",

    "critical"

  ];

  if (!allowed.includes(priority)) {

    throw new Error(
      "Invalid investigation priority."
    );

  }

  const incidentSnapshot = await db.ref(

    `${CONFIG.root}/${CONFIG.incidentsPath}/${incidentId}`

  ).get();

  if (!incidentSnapshot.exists()) {

    throw new Error(
      "Security incident not found."
    );

  }

  const id = createId();

  const now = Date.now();

  const record = {

    id,

    incidentId,

    adminUid,

    notes: safeText(notes, 3000),

    priority,

    status: "investigating",

    createdAt: now,

    updatedAt: now

  };

  await db.ref(

    `${CONFIG.root}/${CONFIG.investigationsPath}/${id}`

  ).set(record);

  await db.ref(

    `${CONFIG.root}/${CONFIG.incidentsPath}/${incidentId}`

  ).update({

    status: "investigating",

    updatedAt: now

  });

  return {

    success: true,

    investigationId: id

  };

}

/* =========================================================
   9. UPDATE INVESTIGATION
========================================================= */

export async function updateSecurityInvestigation({

  db,

  adminUid,

  investigationId,

  notes,

  status

}) {

  validateDatabase(db);

  adminUid = validateUid(adminUid);

  const allowed = [

    "investigating",

    "resolved",

    "dismissed"

  ];

  if (!allowed.includes(status)) {

    throw new Error(
      "Invalid investigation status."
    );

  }

  const ref = db.ref(

    `${CONFIG.root}/${CONFIG.investigationsPath}/${investigationId}`

  );

  const snapshot = await ref.get();

  if (!snapshot.exists()) {

    throw new Error(
      "Investigation not found."
    );

  }

  const current = snapshot.val();

  const now = Date.now();

  await ref.update({

    notes: safeText(notes, 3000),

    status,

    updatedBy: adminUid,

    updatedAt: now

  });

  if (
    status === "resolved" ||
    status === "dismissed"
  ) {

    await db.ref(

      `${CONFIG.root}/${CONFIG.incidentsPath}/${current.incidentId}`

    ).update({

      status,

      updatedAt: now

    });

  }

  await writeNotificationAudit({

    db,

    actorUid: adminUid,

    event: "admin_action",

    metadata: {

      action: "update_security_investigation",

      investigationId,

      status

    }

  });

  return {

    success: true,

    investigationId,

    status

  };

}

/* =========================================================
   10. ACCOUNT RECOVERY REQUEST
========================================================= */

export async function createAccountRecoveryRequest({

  db,

  uid,

  reason

}) {

  validateDatabase(db);

  uid = validateUid(uid);

  const restriction = await checkAccountRestriction({

    db,

    uid

  });

  const id = createId();

  const now = Date.now();

  const request = {

    id,

    uid,

    reason: safeText(reason, 1000),

    status: "pending",

    restrictionActive: restriction.restricted,

    createdAt: now,

    updatedAt: now

  };

  await db.ref(

    `${CONFIG.root}/${CONFIG.recoveryPath}/${id}`

  ).set(request);

  return {

    success: true,

    requestId: id,

    status: "pending"

  };

}

/* =========================================================
   11. REVIEW ACCOUNT RECOVERY
========================================================= */

export async function reviewAccountRecovery({

  db,

  adminUid,

  requestId,

  decision,

  reason

}) {

  validateDatabase(db);

  adminUid = validateUid(adminUid);

  if (!["approved", "rejected"].includes(decision)) {

    throw new Error(
      "Invalid recovery decision."
    );

  }

  const ref = db.ref(

    `${CONFIG.root}/${CONFIG.recoveryPath}/${requestId}`

  );

  let previous = null;

  const now = Date.now();

  const transaction = await ref.transaction(current => {

    if (
      !current ||
      current.status !== "pending"
    ) {

      return;

    }

    previous = current;

    return {

      ...current,

      status: decision,

      reviewedBy: adminUid,

      reviewReason: safeText(reason, 500),

      reviewedAt: now,

      updatedAt: now

    };

  });

  if (!transaction.committed) {

    throw new Error(
      "Recovery request is not pending."
    );

  }

  try {

    await writeNotificationAudit({

      db,

      actorUid: adminUid,

      event: "admin_action",

      metadata: {

        action: "review_account_recovery",

        requestId,

        decision

      }

    });

  } catch (error) {

    await ref.set(previous);

    throw error;

  }

  return {

    success: true,

    requestId,

    decision

  };

}

/* =========================================================
   12. SECURITY RESPONSE HEALTH
========================================================= */

export async function getSecurityResponseHealth({

  db

}) {

  validateDatabase(db);

  const snapshot = await db.ref(

    CONFIG.root

  ).get();

  return {

    available: true,

    databaseHasResponseData:
      snapshot.exists(),

    version: CONFIG.version,

    checkedAt: Date.now()

  };

}

/* =========================================================
   END OF MODULE
========================================================= */
