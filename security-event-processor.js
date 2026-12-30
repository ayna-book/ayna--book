
"use strict";

/**
 * =========================================================
 * AYNA BOOK
 * ADVANCED SECURITY EVENT PROCESSOR
 *
 * File: functions/security-event-processor.js
 *
 * Features:
 * - Background Queue
 * - Atomic Event Claiming
 * - Retry & Backoff
 * - Dead Letter Queue
 * - Processing Locks
 * - Expired Event Cleanup
 * - Queue Health
 *
 * Firebase Admin SDK
 * =========================================================
 */

import crypto from "node:crypto";

import {
  processSecurityEventEngine
} from "./security-event-engine.js";

/* =========================================================
   1. CONFIGURATION
========================================================= */

const CONFIG = Object.freeze({

  root: "security_event_processor",

  queuePath: "queue",

  deadLetterPath: "dead_letters",

  processedPath: "processed",

  lockDurationMs: 2 * 60 * 1000,

  eventExpirationMs: 24 * 60 * 60 * 1000,

  baseRetryDelayMs: 5000,

  maxRetryDelayMs: 60 * 60 * 1000,

  maxAttempts: 5,

  batchSize: 20,

  maxPayloadBytes: 12 * 1024,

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

    throw new Error("Invalid UID.");

  }

  return uid;

}

function validateType(type) {

  const allowed = [

    "login_failure",

    "api_failure",

    "permission_denied",

    "notification_abuse",

    "suspicious_token",

    "unauthorized_admin_action",

    "rate_limit_exceeded",

    "security_alert",

    "settings_updated"

  ];

  if (!allowed.includes(type)) {

    throw new Error(
      "Unsupported security event type."
    );

  }

  return type;

}

function payloadSize(payload) {

  return Buffer.byteLength(
    JSON.stringify(payload),
    "utf8"
  );

}

/* =========================================================
   3. RETRY DELAY
========================================================= */

function calculateRetryDelay(attempt) {

  const exponential =

    CONFIG.baseRetryDelayMs *
    Math.pow(2, Math.max(0, attempt - 1));

  const jitter = Math.random() * 1000;

  return Math.min(

    CONFIG.maxRetryDelayMs,

    exponential + jitter

  );

}

/* =========================================================
   4. VALIDATE EVENT
========================================================= */

function validateEvent(event) {

  if (
    !event ||
    typeof event !== "object" ||
    Array.isArray(event)
  ) {

    throw new Error("Invalid event.");

  }

  const uid = validateUid(event.uid);

  const type = validateType(event.type);

  const metadata =

    event.metadata &&
    typeof event.metadata === "object" &&
    !Array.isArray(event.metadata)

      ? event.metadata

      : {};

  const normalized = {

    uid,

    type,

    metadata,

    contextRisk: Math.max(

      0,

      Math.min(
        100,
        Number(event.contextRisk) || 0
      )

    )

  };

  if (
    payloadSize(normalized) >
    CONFIG.maxPayloadBytes
  ) {

    throw new Error(
      "Event payload exceeds maximum size."
    );

  }

  return normalized;

}

/* =========================================================
   5. ENQUEUE EVENT
========================================================= */

export async function enqueueSecurityEvent({

  db,

  event,

  priority = "normal"

}) {

  if (!db) {

    throw new Error(
      "Firebase database is required."
    );

  }

  const normalized = validateEvent(event);

  const allowedPriority = [

    "low",

    "normal",

    "high",

    "critical"

  ];

  if (!allowedPriority.includes(priority)) {

    throw new Error("Invalid priority.");

  }

  const now = Date.now();

  const id = createId();

  const record = {

    id,

    ...normalized,

    priority,

    status: "pending",

    attempts: 0,

    createdAt: now,

    nextAttemptAt: now,

    expiresAt:
      now + CONFIG.eventExpirationMs,

    lock: null

  };

  await db.ref(

    `${CONFIG.root}/${CONFIG.queuePath}/${id}`

  ).set(record);

  return {

    success: true,

    eventId: id,

    status: "pending"

  };

}

/* =========================================================
   6. CLAIM EVENT
========================================================= */

async function claimEvent({

  db,

  eventId,

  workerId

}) {

  const ref = db.ref(

    `${CONFIG.root}/${CONFIG.queuePath}/${eventId}`

  );

  const now = Date.now();

  const transaction = await ref.transaction(current => {

    if (!current) {
      return;
    }

    if (current.status === "completed") {
      return;
    }

    if (current.status === "dead") {
      return;
    }

    if (
      Number(current.expiresAt) <= now
    ) {

      return;

    }

    if (
      Number(current.nextAttemptAt) > now
    ) {

      return;

    }

    if (
      current.lock &&
      Number(current.lock.expiresAt) > now
    ) {

      return;

    }

    if (
      Number(current.attempts) >=
      CONFIG.maxAttempts
    ) {

      return;

    }

    return {

      ...current,

      status: "processing",

      attempts:
        Number(current.attempts || 0) + 1,

      lock: {

        workerId,

        acquiredAt: now,

        expiresAt:
          now + CONFIG.lockDurationMs

      }

    };

  });

  return {

    claimed: transaction.committed,

    event: transaction.snapshot.val(),

    ref

  };

}

/* =========================================================
   7. MARK COMPLETED
========================================================= */

async function markCompleted({

  db,

  eventId,

  workerId,

  result

}) {

  const ref = db.ref(

    `${CONFIG.root}/${CONFIG.queuePath}/${eventId}`

  );

  const transaction = await ref.transaction(current => {

    if (
      !current ||
      current.status !== "processing" ||
      current.lock?.workerId !== workerId
    ) {

      return;

    }

    return {

      ...current,

      status: "completed",

      completedAt: Date.now(),

      lock: null,

      result: {

        success: Boolean(result?.success),

        eventId: result?.eventId || null,

        severity: result?.severity || null

      }

    };

  });

  return transaction.committed;

}

/* =========================================================
   8. MOVE TO DEAD LETTER QUEUE
========================================================= */

async function moveToDeadLetter({

  db,

  eventId,

  reason

}) {

  const queueRef = db.ref(

    `${CONFIG.root}/${CONFIG.queuePath}/${eventId}`

  );

  const snapshot = await queueRef.get();

  if (!snapshot.exists()) {
    return false;
  }

  const event = snapshot.val();

  const deadRecord = {

    ...event,

    status: "dead",

    failureReason: safeText(reason, 300),

    failedAt: Date.now(),

    lock: null

  };

  const updates = {};

  updates[
    `${CONFIG.root}/${CONFIG.deadLetterPath}/${eventId}`
  ] = deadRecord;

  updates[
    `${CONFIG.root}/${CONFIG.queuePath}/${eventId}`
  ] = null;

  await db.ref().update(updates);

  return true;

}

/* =========================================================
   9. RETRY EVENT
========================================================= */

async function retryEvent({

  db,

  eventId,

  workerId,

  error

}) {

  const ref = db.ref(

    `${CONFIG.root}/${CONFIG.queuePath}/${eventId}`

  );

  const now = Date.now();

  let dead = false;

  const transaction = await ref.transaction(current => {

    if (
      !current ||
      current.status !== "processing" ||
      current.lock?.workerId !== workerId
    ) {

      return;

    }

    const attempts = Number(current.attempts || 0);

    if (
      attempts >= CONFIG.maxAttempts ||
      Number(current.expiresAt) <= now
    ) {

      dead = true;

      return {

        ...current,

        status: "dead_pending",

        lock: null,

        failureReason:
          safeText(error?.message, 300),

        updatedAt: now

      };

    }

    return {

      ...current,

      status: "pending",

      nextAttemptAt:
        now + calculateRetryDelay(attempts),

      lock: null,

      lastError:
        safeText(error?.message, 300),

      updatedAt: now

    };

  });

  if (!transaction.committed) {

    return {

      success: false,

      message: "Retry state was not updated."

    };

  }

  if (dead) {

    await moveToDeadLetter({

      db,

      eventId,

      reason: error?.message ||
        "Maximum retry attempts reached."

    });

  }

  return {

    success: true,

    deadLetter: dead

  };

}

/* =========================================================
   10. PROCESS SINGLE EVENT
========================================================= */

export async function processQueuedSecurityEvent({

  db,

  eventId,

  workerId = createId()

}) {

  if (!db || !eventId) {

    throw new Error(
      "Database and event ID are required."
    );

  }

  const claim = await claimEvent({

    db,

    eventId,

    workerId

  });

  if (!claim.claimed) {

    return {

      success: false,

      skipped: true,

      reason: "Event could not be claimed."

    };

  }

  try {

    const result = await processSecurityEventEngine({

      db,

      uid: claim.event.uid,

      type: claim.event.type,

      metadata: claim.event.metadata,

      contextRisk: claim.event.contextRisk,

      idempotencyKey: claim.event.id

    });

    const completed = await markCompleted({

      db,

      eventId,

      workerId,

      result

    });

    if (!completed) {

      throw new Error(
        "Processing lock was lost before completion."
      );

    }

    return {

      success: true,

      eventId,

      result

    };

  } catch (error) {

    const retry = await retryEvent({

      db,

      eventId,

      workerId,

      error

    });

    return {

      success: false,

      eventId,

      retry,

      error: safeText(error.message, 300)

    };

  }

}

/* =========================================================
   11. PROCESS QUEUE BATCH
========================================================= */

export async function processSecurityQueue({

  db,

  batchSize = CONFIG.batchSize,

  workerId = createId()

}) {

  const limit = Math.min(

    CONFIG.batchSize,

    Math.max(1, Number(batchSize) || 1)

  );

  const now = Date.now();

  const snapshot = await db.ref(

    `${CONFIG.root}/${CONFIG.queuePath}`

  )

    .orderByChild("nextAttemptAt")

    .endAt(now)

    .limitToFirst(limit)

    .get();

  if (!snapshot.exists()) {

    return {

      success: true,

      total: 0,

      processed: 0,

      failed: 0

    };

  }

  const ids = [];

  snapshot.forEach(child => {

    ids.push(child.key);

  });

  const results = [];

  for (const eventId of ids) {

    const result = await processQueuedSecurityEvent({

      db,

      eventId,

      workerId

    });

    results.push(result);

  }

  return {

    success: true,

    total: results.length,

    processed: results.filter(
      item => item.success
    ).length,

    failed: results.filter(
      item => !item.success && !item.skipped
    ).length,

    skipped: results.filter(
      item => item.skipped
    ).length

  };

}

/* =========================================================
   12. CLEANUP EXPIRED EVENTS
========================================================= */

export async function cleanupExpiredSecurityEvents({

  db,

  limit = 500

}) {

  const now = Date.now();

  const snapshot = await db.ref(

    `${CONFIG.root}/${CONFIG.queuePath}`

  ).get();

  if (!snapshot.exists()) {

    return {

      deleted: 0,

      movedToDeadLetter: 0

    };

  }

  const updates = {};

  let deleted = 0;

  let moved = 0;

  let processed = 0;

  snapshot.forEach(child => {

    if (processed >= limit) {
      return;
    }

    processed++;

    const event = child.val();

    if (
      Number(event.expiresAt) > now
    ) {

      return;

    }

    if (event.status === "processing") {

      if (
        event.lock &&
        Number(event.lock.expiresAt) > now
      ) {

        return;

      }

    }

    if (
      event.status === "completed"
    ) {

      updates[
        `${CONFIG.root}/${CONFIG.queuePath}/${child.key}`
      ] = null;

      deleted++;

      return;

    }

    updates[
      `${CONFIG.root}/${CONFIG.deadLetterPath}/${child.key}`
    ] = {

      ...event,

      status: "dead",

      failureReason: "Event expired.",

      failedAt: now,

      lock: null

    };

    updates[
      `${CONFIG.root}/${CONFIG.queuePath}/${child.key}`
    ] = null;

    moved++;

  });

  if (Object.keys(updates).length > 0) {

    await db.ref().update(updates);

  }

  return {

    deleted,

    movedToDeadLetter: moved

  };

}

/* =========================================================
   13. QUEUE HEALTH
========================================================= */

export async function getSecurityQueueHealth({

  db

}) {

  const snapshot = await db.ref(

    `${CONFIG.root}/${CONFIG.queuePath}`

  ).get();

  const counts = {

    pending: 0,

    processing: 0,

    completed: 0,

    dead: 0,

    expired: 0

  };

  const now = Date.now();

  if (snapshot.exists()) {

    snapshot.forEach(child => {

      const event = child.val();

      if (
        Number(event.expiresAt) <= now
      ) {

        counts.expired++;

      }

      if (counts[event.status] !== undefined) {

        counts[event.status]++;

      }

    });

  }

  return {

    version: CONFIG.version,

    available: Boolean(db),

    counts,

    checkedAt: now

  };

}

/* =========================================================
   14. DEAD LETTER LIST
========================================================= */

export async function getSecurityDeadLetters({

  db,

  limit = 50

}) {

  const safeLimit = Math.min(

    200,

    Math.max(1, Number(limit) || 50)

  );

  const snapshot = await db.ref(

    `${CONFIG.root}/${CONFIG.deadLetterPath}`

  )

    .limitToLast(safeLimit)

    .get();

  if (!snapshot.exists()) {
    return [];
  }

  const results = [];

  snapshot.forEach(child => {

    results.push({

      id: child.key,

      ...child.val()

    });

  });

  return results.reverse();

}

/* =========================================================
   15. MANUAL DEAD LETTER REPLAY
========================================================= */

export async function replayDeadLetter({

  db,

  eventId

}) {

  if (
    typeof eventId !== "string" ||
    !/^[a-f0-9-]{36}$/i.test(eventId)
  ) {

    throw new Error("Invalid event ID.");

  }

  const ref = db.ref(

    `${CONFIG.root}/${CONFIG.deadLetterPath}/${eventId}`

  );

  const snapshot = await ref.get();

  if (!snapshot.exists()) {

    throw new Error(
      "Dead letter event not found."
    );

  }

  const event = snapshot.val();

  const normalized = validateEvent(event);

  const newId = createId();

  const now = Date.now();

  const record = {

    ...normalized,

    id: newId,

    priority: "high",

    status: "pending",

    attempts: 0,

    createdAt: now,

    nextAttemptAt: now,

    expiresAt:
      now + CONFIG.eventExpirationMs,

    lock: null,

    replayedFrom: eventId

  };

  await db.ref(

    `${CONFIG.root}/${CONFIG.queuePath}/${newId}`

  ).set(record);

  return {

    success: true,

    newEventId: newId,

    replayedFrom: eventId

  };

}
