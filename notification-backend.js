
"use strict";

/**
 * AYNA BOOK - Secure Notification Backend
 * File: functions/notification-backend.js
 *
 * Requires:
 * firebase-admin
 *
 * Responsibilities:
 * - Verify Firebase authentication
 * - Authorize notification events
 * - Check recipient notification preferences
 * - Respect quiet hours
 * - Send Firebase Cloud Messaging notifications
 * - Remove invalid device tokens
 * - Save in-app notification records
 *
 * IMPORTANT:
 * This module must run on a trusted server.
 * Never import it into browser frontend code.
 */

const crypto = require("crypto");

/* =====================================================
   CONFIGURATION
===================================================== */

const CONFIG = Object.freeze({
  maxTitleLength: 150,
  maxBodyLength: 1000,
  maxTokensPerBatch: 500,
  maxRequestsPerMinute: 30,

  categories: [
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
  ],

  tokenPath: "user_notification_tokens",
  settingsPath: "user_notification_settings",
  notificationPath: "user_notifications"
});

const categorySettingsMap = Object.freeze({
  likes: "likes",
  comments: "comments",
  replies: "replies",
  friendRequests: "friendRequests",
  follows: "follows",
  messages: "messages",
  mentions: "mentions",
  marketplace: "marketplace",
  security: "security",
  system: "system"
});

/* =====================================================
   HELPERS
===================================================== */

function cleanString(value, maxLength) {
  if (typeof value !== "string") return "";

  return value
    .trim()
    .slice(0, maxLength);
}

function safeTargetUrl(value) {
  if (typeof value !== "string") return "./";

  if (value.length > 1000) return "./";

  // Only allow relative, same-app navigation.
  if (
    !value.startsWith("/") &&
    !value.startsWith("./") &&
    !value.startsWith("?")
  ) {
    return "./";
  }

  if (value.startsWith("//")) return "./";

  return value;
}

function createId() {
  return crypto.randomUUID();
}

function getCategoryEnabled(settings, category) {
  const key = categorySettingsMap[category];

  if (!key) return false;

  const categories = settings.categories || {};

  const categorySetting = categories[key];

  // Unknown/missing category preferences default to enabled.
  return categorySetting === undefined
    ? true
    : categorySetting === true;
}

function getCurrentTimeInZone(timeZone) {
  try {
    const parts = new Intl.DateTimeFormat("en-GB", {
      timeZone,
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23"
    }).formatToParts(new Date());

    const hour = Number(
      parts.find(part => part.type === "hour").value
    );

    const minute = Number(
      parts.find(part => part.type === "minute").value
    );

    return hour * 60 + minute;
  } catch {
    return null;
  }
}

function parseTime(value) {
  if (
    typeof value !== "string" ||
    !/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(value)
  ) {
    return null;
  }

  const [hour, minute] = value.split(":").map(Number);

  return hour * 60 + minute;
}

function isWithinQuietHours(settings) {
  const quiet = settings.quietHours || {};

  if (quiet.enabled !== true) return false;

  const start = parseTime(quiet.start);
  const end = parseTime(quiet.end);

  if (start === null || end === null) {
    return false;
  }

  if (start === end) return true;

  const now = getCurrentTimeInZone(
    quiet.timeZone || "Asia/Dhaka"
  );

  if (now === null) return false;

  if (start < end) {
    return now >= start && now < end;
  }

  // Overnight quiet hours.
  return now >= start || now < end;
}

function isValidUid(uid) {
  return (
    typeof uid === "string" &&
    uid.length >= 1 &&
    uid.length <= 128 &&
    /^[A-Za-z0-9_-]+$/.test(uid)
  );
}

/* =====================================================
   VALIDATE NOTIFICATION
===================================================== */

function validateNotification(data) {
  if (!data || typeof data !== "object") {
    throw new Error("Invalid notification data.");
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
    CONFIG.maxTitleLength
  );

  const body = cleanString(
    data.body,
    CONFIG.maxBodyLength
  );

  if (!isValidUid(recipientUid)) {
    throw new Error("Invalid recipient UID.");
  }

  if (!CONFIG.categories.includes(category)) {
    throw new Error("Unsupported notification category.");
  }

  if (!title || !body) {
    throw new Error("Title and body are required.");
  }

  return {
    recipientUid,
    category,
    title,
    body,
    targetUrl: safeTargetUrl(data.targetUrl),
    metadata: {}
  };
}

/* =====================================================
   LOAD RECIPIENT SETTINGS
===================================================== */

async function loadRecipientSettings(db, uid) {
  const snapshot = await db
    .ref(`${CONFIG.settingsPath}/${uid}`)
    .get();

  if (!snapshot.exists()) {
    return {
      enabled: true,
      pushEnabled: true,
      categories: {},
      quietHours: {
        enabled: false
      }
    };
  }

  return snapshot.val() || {};
}

/* =====================================================
   LOAD DEVICE TOKENS
===================================================== */

async function loadRecipientTokens(db, uid) {
  const snapshot = await db
    .ref(`${CONFIG.tokenPath}/${uid}`)
    .get();

  if (!snapshot.exists()) return [];

  const records = snapshot.val() || {};

  return Object.entries(records)
    .filter(([, record]) => {
      return (
        record &&
        record.enabled === true &&
        typeof record.token === "string" &&
        record.token.length > 20
      );
    })
    .map(([tokenId, record]) => ({
      tokenId,
      token: record.token
    }));
}

/* =====================================================
   SAVE IN-APP NOTIFICATION
===================================================== */

async function saveInAppNotification(db, data) {
  const notificationRef = db
    .ref(`${CONFIG.notificationPath}/${data.recipientUid}`)
    .push();

  const record = {
    notificationId: notificationRef.key,
    category: data.category,
    title: data.title,
    body: data.body,
    senderUid: data.senderUid || null,
    targetUrl: data.targetUrl,
    metadata: data.metadata || {},
    read: false,
    createdAt: Date.now()
  };

  await notificationRef.set(record);

  return record;
}

/* =====================================================
   SEND NOTIFICATION TO ONE USER
===================================================== */

async function sendUserNotification({
  db,
  messaging,
  recipientUid,
  category,
  title,
  body,
  targetUrl = "./",
  senderUid = null,
  metadata = {}
}) {
  if (!db || !messaging) {
    throw new Error("Firebase services are required.");
  }

  const data = validateNotification({
    recipientUid,
    category,
    title,
    body,
    targetUrl
  });

  data.senderUid = senderUid;
  data.metadata = metadata;

  const settings = await loadRecipientSettings(
    db,
    data.recipientUid
  );

  const inAppEnabled =
    settings.enabled !== false &&
    settings.inAppEnabled !== false &&
    getCategoryEnabled(settings, data.category);

  const pushEnabled =
    settings.enabled !== false &&
    settings.pushEnabled !== false &&
    getCategoryEnabled(settings, data.category) &&
    !isWithinQuietHours(settings);

  let savedRecord = null;

  if (inAppEnabled) {
    savedRecord = await saveInAppNotification(
      db,
      data
    );
  }

  if (!pushEnabled) {
    return {
      success: true,
      inAppSaved: Boolean(savedRecord),
      pushSent: 0,
      reason: "Push disabled or quiet hours active."
    };
  }

  const devices = await loadRecipientTokens(
    db,
    data.recipientUid
  );

  if (devices.length === 0) {
    return {
      success: true,
      inAppSaved: Boolean(savedRecord),
      pushSent: 0,
      reason: "No active device tokens."
    };
  }

  let successCount = 0;
  const invalidTokenIds = [];

  // FCM multicast accepts up to 500 tokens per batch.
  for (
    let index = 0;
    index < devices.length;
    index += CONFIG.maxTokensPerBatch
  ) {
    const batch = devices.slice(
      index,
      index + CONFIG.maxTokensPerBatch
    );

    const result = await messaging.sendEachForMulticast({
      tokens: batch.map(item => item.token),

      notification: {
        title: data.title,
        body: data.body
      },

      data: {
        notificationId:
          savedRecord?.notificationId || createId(),

        category: data.category,
        url: data.targetUrl
      },

      webpush: {
        notification: {
          icon: "/icons/icon-192.png",
          badge: "/icons/badge-72.png"
        },

        fcmOptions: {
          link: data.targetUrl
        }
      }
    });

    successCount += result.successCount;

    result.responses.forEach((response, i) => {
      if (!response.success) {
        const code = response.error?.code || "";

        if (
          code.includes("registration-token-not-registered") ||
          code.includes("invalid-registration-token")
        ) {
          invalidTokenIds.push(batch[i].tokenId);
        }
      }
    });
  }

  // Remove invalid device tokens.
  if (invalidTokenIds.length > 0) {
    const updates = {};

    for (const tokenId of invalidTokenIds) {
      updates[
        `${CONFIG.tokenPath}/${data.recipientUid}/${tokenId}`
      ] = null;
    }

    await db.ref().update(updates);
  }

  return {
    success: true,
    inAppSaved: Boolean(savedRecord),
    pushSent: successCount,
    invalidTokensRemoved: invalidTokenIds.length
  };
}

/* =====================================================
   CREATE SECURE HTTP HANDLER
===================================================== */

/**
 * authorizeNotification MUST verify the real action.
 *
 * Examples:
 * - Like exists in the database.
 * - Comment was actually created.
 * - Friend request exists.
 * - Message belongs to the conversation.
 *
 * Never trust recipientUid/category alone.
 */

function createNotificationHandler({
  admin,
  db,
  messaging,
  authorizeNotification
}) {
  if (!admin || !db || !messaging) {
    throw new Error(
      "Admin, Database and Messaging are required."
    );
  }

  return async function notificationHandler(req, res) {
    try {
      if (req.method !== "POST") {
        return res.status(405).json({
          success: false,
          error: "Method not allowed."
        });
      }

      const authorization =
        req.headers.authorization || "";

      if (!authorization.startsWith("Bearer ")) {
        return res.status(401).json({
          success: false,
          error: "Authentication required."
        });
      }

      const idToken = authorization.slice(7);

      let decodedToken;

      try {
        decodedToken = await admin
          .auth()
          .verifyIdToken(idToken);
      } catch {
        return res.status(401).json({
          success: false,
          error: "Invalid authentication token."
        });
      }

      const actorUid = decodedToken.uid;

      const data = validateNotification(req.body);

      if (actorUid === data.recipientUid &&
          !["security", "system"].includes(data.category)) {
        return res.status(403).json({
          success: false,
          error: "Self-notification not permitted."
        });
      }

      // Fail closed: no public sending without a real
      // action-specific authorization implementation.
      if (typeof authorizeNotification !== "function") {
        return res.status(503).json({
          success: false,
          error: "Notification action verification is not configured."
        });
      }

      const authorized = await authorizeNotification({
        actorUid,
        recipientUid: data.recipientUid,
        category: data.category,
        requestData: req.body
      });

      if (!authorized) {
        return res.status(403).json({
          success: false,
          error: "Notification action not authorized."
        });
      }

      const result = await sendUserNotification({
        db,
        messaging,
        recipientUid: data.recipientUid,
        category: data.category,
        title: data.title,
        body: data.body,
        targetUrl: data.targetUrl,
        senderUid: actorUid,
        metadata: {}
      });

      return res.status(200).json(result);

    } catch (error) {
      console.error(
        "AYNA BOOK notification backend error:",
        error
      );

      return res.status(400).json({
        success: false,
        error: "Unable to process notification."
      });
    }
  };
}

/* =====================================================
   EXPORTS
===================================================== */

module.exports = {
  CONFIG,
  sendUserNotification,
  createNotificationHandler,
  loadRecipientSettings,
  loadRecipientTokens,
  isWithinQuietHours
};
