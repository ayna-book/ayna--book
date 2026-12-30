
"use strict";

/**
 * AYNA BOOK
 * NOTIFICATION ANALYTICS
 *
 * File: functions/notification-analytics.js
 *
 * Runs only on trusted backend.
 *
 * Tracks:
 * - Created notifications
 * - Push attempts
 * - Successful FCM sends
 * - Failed FCM sends
 * - Read notifications
 * - Category statistics
 * - Daily analytics
 *
 * IMPORTANT:
 * FCM send success does not prove that a device
 * displayed or received the notification.
 */

const crypto = require("crypto");

const ANALYTICS_CONFIG = Object.freeze({

  analyticsPath: "notification_analytics",

  notificationPath: "user_notifications",

  maxHistoryDays: 90,

  maxReportDays: 31,

  allowedEvents: [
    "created",
    "push_attempted",
    "push_sent",
    "push_failed",
    "read",
    "clicked"
  ],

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

function validUid(uid) {

  return (
    typeof uid === "string" &&
    uid.length > 0 &&
    uid.length <= 128 &&
    /^[A-Za-z0-9_-]+$/.test(uid)
  );

}

function hashUid(uid) {

  return crypto
    .createHash("sha256")
    .update(uid)
    .digest("hex");

}

function getDayKey(timestamp = Date.now()) {

  return new Date(timestamp)
    .toISOString()
    .slice(0, 10);

}

function cleanText(value, max = 100) {

  if (typeof value !== "string") {
    return "";
  }

  return value.trim().slice(0, max);

}

/* =====================================================
   2. RECORD ANALYTICS EVENT
===================================================== */

/**
 * Call this from trusted backend code after
 * the corresponding event actually occurs.
 */

async function recordNotificationEvent({
  db,
  uid,
  category,
  event,
  count = 1,
  timestamp = Date.now()
}) {

  if (!db) {
    throw new Error("Firebase database is required.");
  }

  if (!validUid(uid)) {
    throw new Error("Invalid UID.");
  }

  if (
    !ANALYTICS_CONFIG.allowedCategories.includes(
      category
    )
  ) {
    throw new Error("Invalid category.");
  }

  if (
    !ANALYTICS_CONFIG.allowedEvents.includes(
      event
    )
  ) {
    throw new Error("Invalid event.");
  }

  const safeCount = Number(count);

  if (
    !Number.isInteger(safeCount) ||
    safeCount < 1 ||
    safeCount > 100
  ) {
    throw new Error("Invalid event count.");
  }

  const day = getDayKey(timestamp);

  const userKey = hashUid(uid);

  const path =
    `${ANALYTICS_CONFIG.analyticsPath}/daily/${day}/${category}/${event}`;

  const reference = db.ref(path);

  const transaction = await reference.transaction(
    current => {

      const existing = Number(current || 0);

      if (!Number.isSafeInteger(existing)) {
        return;
      }

      return existing + safeCount;

    },
    undefined,
    false
  );

  if (!transaction.committed) {
    throw new Error(
      "Could not record analytics event."
    );
  }

  // Aggregate per-user activity without storing
  // notification message contents.
  const userPath =
    `${ANALYTICS_CONFIG.analyticsPath}/users/${userKey}/${day}/${event}`;

  await db.ref(userPath).transaction(
    current => {
      return Number(current || 0) + safeCount;
    },
    undefined,
    false
  );

  return {
    success: true,
    category,
    event,
    day
  };

}

/* =====================================================
   3. RECORD PUSH RESULT
===================================================== */

async function recordPushResult({
  db,
  recipientUid,
  category,
  successCount,
  failureCount
}) {

  const results = [];

  if (successCount > 0) {

    results.push(
      await recordNotificationEvent({
        db,
        uid: recipientUid,
        category,
        event: "push_sent",
        count: successCount
      })
    );

  }

  if (failureCount > 0) {

    results.push(
      await recordNotificationEvent({
        db,
        uid: recipientUid,
        category,
        event: "push_failed",
        count: failureCount
      })
    );

  }

  return results;

}

/* =====================================================
   4. RECORD NOTIFICATION READ
===================================================== */

/**
 * Call after the authenticated owner marks
 * a notification as read.
 */

async function recordNotificationRead({
  db,
  uid,
  category
}) {

  return recordNotificationEvent({
    db,
    uid,
    category,
    event: "read"
  });

}

/* =====================================================
   5. RECORD NOTIFICATION CLICK
===================================================== */

async function recordNotificationClick({
  db,
  uid,
  category
}) {

  return recordNotificationEvent({
    db,
    uid,
    category,
    event: "clicked"
  });

}

/* =====================================================
   6. GET DAILY ANALYTICS
===================================================== */

async function getDailyAnalytics({
  db,
  date
}) {

  const day = cleanText(date, 10);

  if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) {
    throw new Error("Invalid date format.");
  }

  const snapshot = await db
    .ref(`${ANALYTICS_CONFIG.analyticsPath}/daily/${day}`)
    .get();

  return snapshot.exists()
    ? snapshot.val()
    : {};

}

/* =====================================================
   7. BUILD ANALYTICS SUMMARY
===================================================== */

function summarizeAnalytics(data) {

  const summary = {

    created: 0,

    pushAttempted: 0,

    pushSent: 0,

    pushFailed: 0,

    read: 0,

    clicked: 0

  };

  const categories = data || {};

  for (const category of Object.values(categories)) {

    if (!category || typeof category !== "object") {
      continue;
    }

    summary.created += Number(
      category.created || 0
    );

    summary.pushAttempted += Number(
      category.push_attempted || 0
    );

    summary.pushSent += Number(
      category.push_sent || 0
    );

    summary.pushFailed += Number(
      category.push_failed || 0
    );

    summary.read += Number(
      category.read || 0
    );

    summary.clicked += Number(
      category.clicked || 0
    );

  }

  const attempted = summary.pushAttempted;

  summary.pushSuccessRate = attempted
    ? Number(
        (summary.pushSent / attempted * 100).toFixed(2)
      )
    : 0;

  summary.readToCreatedRate = summary.created
    ? Number(
        (summary.read / summary.created * 100).toFixed(2)
      )
    : 0;

  return summary;

}

/* =====================================================
   8. GET DATE RANGE REPORT
===================================================== */

async function getNotificationReport({
  db,
  startDate,
  endDate
}) {

  const start = new Date(startDate);
  const end = new Date(endDate);

  if (
    !Number.isFinite(start.getTime()) ||
    !Number.isFinite(end.getTime())
  ) {
    throw new Error("Invalid report dates.");
  }

  if (end < start) {
    throw new Error("Invalid date range.");
  }

  const days = Math.floor(
    (end - start) / 86400000
  ) + 1;

  if (days > ANALYTICS_CONFIG.maxReportDays) {
    throw new Error(
      "Report range exceeds maximum allowed days."
    );
  }

  const reports = [];

  for (let i = 0; i < days; i++) {

    const date = new Date(
      start.getTime() + i * 86400000
    );

    const day = getDayKey(date.getTime());

    const data = await getDailyAnalytics({
      db,
      date: day
    });

    reports.push({
      date: day,
      ...summarizeAnalytics(data)
    });

  }

  return {
    startDate: getDayKey(start.getTime()),
    endDate: getDayKey(end.getTime()),
    days: reports.length,
    reports
  };

}

/* =====================================================
   9. GET CATEGORY REPORT
===================================================== */

async function getCategoryAnalytics({
  db,
  date
}) {

  const data = await getDailyAnalytics({
    db,
    date
  });

  return Object.entries(data).map(
    ([category, events]) => ({
      category,
      ...events
    })
  );

}

/* =====================================================
   10. CLEAN OLD ANALYTICS
===================================================== */

/**
 * Run through a scheduled trusted backend job.
 */

async function cleanupOldAnalytics({
  db,
  now = Date.now()
}) {

  const cutoff = new Date(
    now - ANALYTICS_CONFIG.maxHistoryDays * 86400000
  );

  const cutoffDay = getDayKey(cutoff.getTime());

  const reference = db.ref(
    `${ANALYTICS_CONFIG.analyticsPath}/daily`
  );

  const snapshot = await reference.get();

  if (!snapshot.exists()) {
    return {
      removed: 0
    };
  }

  const updates = {};

  snapshot.forEach(child => {

    if (child.key < cutoffDay) {
      updates[child.key] = null;
    }

  });

  const removed = Object.keys(updates).length;

  if (removed > 0) {
    await reference.update(updates);
  }

  return {
    removed
  };

}

/* =====================================================
   11. EXPORTS
===================================================== */

module.exports = {

  ANALYTICS_CONFIG,

  recordNotificationEvent,

  recordPushResult,

  recordNotificationRead,

  recordNotificationClick,

  getDailyAnalytics,

  summarizeAnalytics,

  getNotificationReport,

  getCategoryAnalytics,

  cleanupOldAnalytics

};
