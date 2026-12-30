
"use strict";

/**
 * AYNA BOOK
 * NOTIFICATION SCHEDULER
 *
 * File: functions/notification-scheduler.js
 *
 * Runtime: Node.js 20+
 * Requires: firebase-admin
 *
 * IMPORTANT:
 * Run only on a trusted backend.
 */

const crypto = require("crypto");

const SCHEDULER_CONFIG = Object.freeze({

  queuePath: "notification_scheduled_queue",

  maxScheduleDays: 365,

  maxBatchSize: 100,

  maxAttempts: 5,

  retryDelayMs: 60000,

  lockDurationMs: 120000,

  allowedCategories: [
    "likes",
    "comments",
    "replies",
    "friendRequests",
    "follows",
    "messages",
    "mentions",
    "marketplace",
    "security",
    "system"
  ]

});

/* =====================================================
   1. HELPERS
===================================================== */

function createId() {
  return crypto.randomUUID();
}

function validateUid(uid) {
  return (
    typeof uid === "string" &&
    uid.length > 0 &&
    uid.length <= 128 &&
    /^[A-Za-z0-9_-]+$/.test(uid)
  );
}

function cleanString(value, max = 1000) {
  if (typeof value !== "string") return "";
  return value.trim().slice(0, max);
}

function validateScheduleTime(timestamp) {

  const scheduledAt = Number(timestamp);

  if (!Number.isFinite(scheduledAt)) {
    throw new Error("Invalid schedule time.");
  }

  const now = Date.now();

  if (scheduledAt <= now) {
    throw new Error(
      "Scheduled time must be in the future."
    );
  }

  if (
    scheduledAt >
    now + SCHEDULER_CONFIG.maxScheduleDays * 86400000
  ) {
    throw new Error(
      "Schedule time exceeds the allowed limit."
    );
  }

  return scheduledAt;
}

function safeTargetUrl(value) {

  if (typeof value !== "string") return "./";

  if (
    value.startsWith("/") ||
    value.startsWith("./") ||
    value.startsWith("?")
  ) {
    if (value.startsWith("//")) return "./";
    return value.slice(0, 1000);
  }

  return "./";
}

/* =====================================================
   2. VALIDATE SCHEDULE DATA
===================================================== */

function validateSchedule(data) {

  if (!data || typeof data !== "object") {
    throw new Error("Schedule data is required.");
  }

  const recipientUid = cleanString(
    data.recipientUid,
    128
  );

  const category = cleanString(
    data.category,
    40
  );

  const title = cleanString(
    data.title,
    150
  );

  const body = cleanString(
    data.body,
    1000
  );

  if (!validateUid(recipientUid)) {
    throw new Error("Invalid recipient UID.");
  }

  if (
    !SCHEDULER_CONFIG.allowedCategories.includes(
      category
    )
  ) {
    throw new Error("Invalid notification category.");
  }

  if (!title || !body) {
    throw new Error(
      "Notification title and body are required."
    );
  }

  return {
    recipientUid,
    category,
    title,
    body,
    targetUrl: safeTargetUrl(data.targetUrl),
    scheduledAt: validateScheduleTime(data.scheduledAt)
  };
}

/* =====================================================
   3. CREATE SCHEDULE
===================================================== */

/**
 * Call this only after authenticating the user
 * and verifying that they may schedule this event.
 */

async function createScheduledNotification({
  db,
  ownerUid,
  data,
  idempotencyKey
}) {

  if (!db) {
    throw new Error("Firebase database is required.");
  }

  if (!validateUid(ownerUid)) {
    throw new Error("Invalid owner UID.");
  }

  if (
    typeof idempotencyKey !== "string" ||
    idempotencyKey.length < 16 ||
    idempotencyKey.length > 128 ||
    !/^[A-Za-z0-9_-]+$/.test(idempotencyKey)
  ) {
    throw new Error("Invalid idempotency key.");
  }

  const notification = validateSchedule(data);

  const id = crypto
    .createHash("sha256")
    .update(`${ownerUid}:${idempotencyKey}`)
    .digest("hex");

  const reference = db.ref(
    `${SCHEDULER_CONFIG.queuePath}/${id}`
  );

  const transaction = await reference.transaction(
    current => {

      if (current) return;

      return {
        scheduleId: id,
        ownerUid,
        recipientUid: notification.recipientUid,
        category: notification.category,
        title: notification.title,
        body: notification.body,
        targetUrl: notification.targetUrl,
        scheduledAt: notification.scheduledAt,
        status: "pending",
        attempts: 0,
        createdAt: Date.now(),
        updatedAt: Date.now()
      };

    },
    undefined,
    false
  );

  if (!transaction.committed) {
    return {
      success: false,
      duplicate: true,
      scheduleId: id
    };
  }

  return {
    success: true,
    scheduleId: id,
    status: "pending",
    scheduledAt: notification.scheduledAt
  };
}

/* =====================================================
   4. CANCEL SCHEDULE
===================================================== */

async function cancelScheduledNotification({
  db,
  ownerUid,
  scheduleId
}) {

  if (!validateUid(ownerUid)) {
    throw new Error("Invalid owner UID.");
  }

  const reference = db.ref(
    `${SCHEDULER_CONFIG.queuePath}/${scheduleId}`
  );

  const result = await reference.transaction(
    current => {

      if (
        !current ||
        current.ownerUid !== ownerUid ||
        current.status !== "pending"
      ) {
        return;
      }

      return {
        ...current,
        status: "cancelled",
        updatedAt: Date.now()
      };

    },
    undefined,
    false
  );

  return {
    success: result.committed,
    cancelled: result.committed
  };
}

/* =====================================================
   5. CLAIM DUE SCHEDULE
===================================================== */

/**
 * A transaction prevents two workers from
 * claiming the same pending job simultaneously.
 */

async function claimScheduledNotification({
  db,
  scheduleId,
  workerId
}) {

  const reference = db.ref(
    `${SCHEDULER_CONFIG.queuePath}/${scheduleId}`
  );

  const now = Date.now();

  const transaction = await reference.transaction(
    current => {

      if (!current) return;

      const expiredLock =
        current.status === "processing" &&
        Number(current.lockUntil || 0) <= now;

      if (
        current.status !== "pending" &&
        !expiredLock
      ) {
        return;
      }

      if (
        Number(current.scheduledAt) > now
      ) {
        return;
      }

      if (
        Number(current.attempts || 0) >=
        SCHEDULER_CONFIG.maxAttempts
      ) {
        return;
      }

      return {
        ...current,
        status: "processing",
        workerId,
        lockUntil:
          now + SCHEDULER_CONFIG.lockDurationMs,
        attempts: Number(current.attempts || 0) + 1,
        updatedAt: now
      };

    },
    undefined,
    false
  );

  if (!transaction.committed) {
    return null;
  }

  return transaction.snapshot.val();
}

/* =====================================================
   6. COMPLETE SCHEDULE
===================================================== */

async function completeScheduledNotification({
  db,
  scheduleId,
  workerId
}) {

  const reference = db.ref(
    `${SCHEDULER_CONFIG.queuePath}/${scheduleId}`
  );

  const result = await reference.transaction(
    current => {

      if (
        !current ||
        current.status !== "processing" ||
        current.workerId !== workerId
      ) {
        return;
      }

      return {
        ...current,
        status: "sent",
        sentAt: Date.now(),
        updatedAt: Date.now(),
        lockUntil: null,
        workerId: null
      };

    },
    undefined,
    false
  );

  return result.committed;
}

/* =====================================================
   7. RETRY FAILED SCHEDULE
===================================================== */

async function retryScheduledNotification({
  db,
  scheduleId,
  workerId,
  errorMessage
}) {

  const reference = db.ref(
    `${SCHEDULER_CONFIG.queuePath}/${scheduleId}`
  );

  const now = Date.now();

  const result = await reference.transaction(
    current => {

      if (
        !current ||
        current.status !== "processing" ||
        current.workerId !== workerId
      ) {
        return;
      }

      const attempts = Number(current.attempts || 0);

      const failedPermanently =
        attempts >= SCHEDULER_CONFIG.maxAttempts;

      return {
        ...current,
        status: failedPermanently
          ? "failed"
          : "pending",

        scheduledAt: failedPermanently
          ? current.scheduledAt
          : now + Math.min(
              SCHEDULER_CONFIG.retryDelayMs *
                Math.pow(2, attempts - 1),
              3600000
            ),

        lastError: cleanString(errorMessage, 300),

        updatedAt: now,
        lockUntil: null,
        workerId: null
      };

    },
    undefined,
    false
  );

  return result.committed;
}

/* =====================================================
   8. PROCESS ONE SCHEDULE
===================================================== */

async function processScheduledNotification({
  db,
  scheduleId,
  workerId,
  sendUserNotification
}) {

  if (
    typeof sendUserNotification !== "function"
  ) {
    throw new Error(
      "Notification delivery function is required."
    );
  }

  const job = await claimScheduledNotification({
    db,
    scheduleId,
    workerId
  });

  if (!job) {
    return {
      success: false,
      reason: "NOT_CLAIMED"
    };
  }

  try {

    await sendUserNotification({
      db,
      recipientUid: job.recipientUid,
      category: job.category,
      title: job.title,
      body: job.body,
      targetUrl: job.targetUrl,
      senderUid: job.ownerUid
    });

    const completed =
      await completeScheduledNotification({
        db,
        scheduleId,
        workerId
      });

    if (!completed) {
      throw new Error(
        "Could not complete scheduled job."
      );
    }

    return {
      success: true,
      scheduleId
    };

  } catch (error) {

    await retryScheduledNotification({
      db,
      scheduleId,
      workerId,
      errorMessage: error.message
    });

    return {
      success: false,
      scheduleId,
      retrying: true
    };

  }
}

/* =====================================================
   9. PROCESS DUE QUEUE
===================================================== */

/**
 * Invoke from a trusted scheduled worker.
 * A production deployment should use Cloud Tasks
 * or another durable job queue for high volume.
 */

async function processDueNotifications({
  db,
  messaging,
  workerId = createId(),
  maximumItems = SCHEDULER_CONFIG.maxBatchSize
}) {

  const now = Date.now();

  const snapshot = await db
    .ref(SCHEDULER_CONFIG.queuePath)
    .orderByChild("scheduledAt")
    .endAt(now)
    .limitToFirst(maximumItems)
    .get();

  if (!snapshot.exists()) {
    return {
      processed: 0,
      results: []
    };
  }

  const jobs = [];

  snapshot.forEach(child => {
    jobs.push({
      scheduleId: child.key,
      status: child.val()?.status
    });
  });

  const results = [];

  for (const job of jobs) {

    if (
      job.status !== "pending" &&
      job.status !== "processing"
    ) {
      continue;
    }

    const result =
      await processScheduledNotification({
        db,
        scheduleId: job.scheduleId,
        workerId,
        sendUserNotification: async payload => {

          const {
            messaging: unusedMessaging,
            ...notificationData
          } = payload;

          const backend = require(
            "./notification-backend"
          );

          return backend.sendUserNotification({
            ...notificationData,
            messaging
          });

        }
      });

    results.push(result);

  }

  return {
    processed: results.length,
    results
  };
}

/* =====================================================
   10. EXPORTS
===================================================== */

module.exports = {

  SCHEDULER_CONFIG,

  validateSchedule,

  createScheduledNotification,

  cancelScheduledNotification,

  claimScheduledNotification,

  completeScheduledNotification,

  retryScheduledNotification,

  processScheduledNotification,

  processDueNotifications

};
