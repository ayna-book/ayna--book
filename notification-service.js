
/* =========================================================
   AYNA BOOK
   SMART NOTIFICATION SERVICE
   File: notification-service.js

   FEATURES:
   1. Notification API
   2. Authentication
   3. Notification Preferences
   4. Quiet Hours
   5. Category Validation
   6. Secure Server Requests
   7. Error Handling
   8. Request Timeout
   9. Duplicate Request Protection
   10. Event Integration

   IMPORTANT:
   Actual push delivery must be implemented
   on a trusted backend using Firebase Admin SDK.
   ========================================================= */

"use strict";

import { auth } from "./firebase-config.js";

import {
  loadNotificationSettings,
  getCurrentNotificationSettings,
  canReceivePushNotification
} from "./notification-settings.js";

/* =========================================================
   1. CONFIGURATION
   ========================================================= */

const SERVICE_CONFIG = Object.freeze({

  appName: "AYNA BOOK",

  apiEndpoint: "/api/notifications/send",

  timeout: 15000,

  maxTitleLength: 150,

  maxBodyLength: 1000,

  maxUrlLength: 1000,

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

/* =========================================================
   2. INTERNAL STATE
   ========================================================= */

const recentRequests = new Map();

const MAX_REQUEST_HISTORY = 500;

let serviceEnabled = true;

/* =========================================================
   3. VALIDATE INPUT
   ========================================================= */

function validateNotification(data) {

  if (!data || typeof data !== "object") {
    throw new Error("নোটিফিকেশন তথ্য সঠিক নয়।");
  }

  if (
    !SERVICE_CONFIG.allowedCategories.includes(
      data.category
    )
  ) {
    throw new Error(
      "নোটিফিকেশনের ক্যাটাগরি সঠিক নয়।"
    );
  }

  if (
    typeof data.title !== "string" ||
    !data.title.trim()
  ) {
    throw new Error(
      "নোটিফিকেশনের শিরোনাম প্রয়োজন।"
    );
  }

  if (
    typeof data.body !== "string" ||
    !data.body.trim()
  ) {
    throw new Error(
      "নোটিফিকেশনের বার্তা প্রয়োজন।"
    );
  }

  if (
    typeof data.recipientUid !== "string" ||
    !data.recipientUid.trim()
  ) {
    throw new Error(
      "প্রাপকের UID প্রয়োজন।"
    );
  }

  if (
    data.title.length >
    SERVICE_CONFIG.maxTitleLength
  ) {
    throw new Error(
      "নোটিফিকেশনের শিরোনাম অনেক বড়।"
    );
  }

  if (
    data.body.length >
    SERVICE_CONFIG.maxBodyLength
  ) {
    throw new Error(
      "নোটিফিকেশনের বার্তা অনেক বড়।"
    );
  }

  if (
    data.targetUrl &&
    (
      typeof data.targetUrl !== "string" ||
      data.targetUrl.length >
      SERVICE_CONFIG.maxUrlLength
    )
  ) {
    throw new Error(
      "নোটিফিকেশন URL সঠিক নয়।"
    );
  }

  return true;

}

/* =========================================================
   4. REQUEST HASH
   ========================================================= */

async function createRequestHash(data) {

  const raw = JSON.stringify({

    category: data.category,

    recipientUid: data.recipientUid,

    title: data.title,

    body: data.body,

    targetUrl: data.targetUrl || ""

  });

  const bytes = new TextEncoder().encode(raw);

  const hash = await crypto.subtle.digest(
    "SHA-256",
    bytes
  );

  return Array.from(
    new Uint8Array(hash)
  )
    .map(byte =>
      byte.toString(16).padStart(2, "0")
    )
    .join("");

}

/* =========================================================
   5. CHECK DUPLICATE REQUEST
   ========================================================= */

async function isDuplicateRequest(data) {

  const hash = await createRequestHash(data);

  const previous = recentRequests.get(hash);

  const now = Date.now();

  if (
    previous &&
    now - previous < 5000
  ) {
    return true;
  }

  recentRequests.set(hash, now);

  if (
    recentRequests.size >
    MAX_REQUEST_HISTORY
  ) {

    const oldestKey =
      recentRequests.keys().next().value;

    recentRequests.delete(oldestKey);

  }

  return false;

}

/* =========================================================
   6. GET AUTHENTICATION TOKEN
   ========================================================= */

async function getAuthenticationToken() {

  const user = auth.currentUser;

  if (!user) {
    throw new Error(
      "প্রথমে AYNA BOOK-এ লগইন করুন।"
    );
  }

  const token = await user.getIdToken();

  if (!token) {
    throw new Error(
      "Authentication Token পাওয়া যায়নি।"
    );
  }

  return token;

}

/* =========================================================
   7. LOAD USER SETTINGS
   ========================================================= */

async function getUserNotificationSettings() {

  await loadNotificationSettings();

  return getCurrentNotificationSettings();

}

/* =========================================================
   8. CHECK NOTIFICATION PERMISSION
   ========================================================= */

export async function canSendNotification(category) {

  try {

    if (!serviceEnabled) {
      return false;
    }

    if (
      !SERVICE_CONFIG.allowedCategories.includes(
        category
      )
    ) {
      return false;
    }

    const settings =
      await getUserNotificationSettings();

    return canReceivePushNotification(
      category,
      settings
    );

  } catch (error) {

    console.error(
      "Notification permission check failed:",
      error
    );

    return false;

  }

}

/* =========================================================
   9. SEND NOTIFICATION REQUEST
   ========================================================= */

export async function sendNotification(data) {

  try {

    validateNotification(data);

    if (!serviceEnabled) {
      throw new Error(
        "Notification service বন্ধ রয়েছে।"
      );
    }

    const currentUser = auth.currentUser;

    if (!currentUser) {
      throw new Error(
        "প্রথমে লগইন করুন।"
      );
    }

    /*
     * A user cannot use this client API to
     * impersonate another sender.
     */

    const senderUid = currentUser.uid;

    /*
     * A client-side preference check is useful
     * for UX, but backend must enforce recipient
     * preferences independently.
     */

    const settings =
      await getUserNotificationSettings();

    if (
      senderUid === data.recipientUid
    ) {
      // Allow legitimate self-directed security
      // and system notifications only.
      if (
        !["security", "system"].includes(
          data.category
        )
      ) {
        throw new Error(
          "এই ধরনের নোটিফিকেশন নিজের কাছে পাঠানো যাবে না।"
        );
      }
    }

    /*
     * Do not use the sender's settings to decide
     * whether the recipient wants a notification.
     * The trusted server must load recipient settings.
     */

    if (!settings || !settings.enabled) {
      throw new Error(
        "আপনার নোটিফিকেশন সার্ভিস বন্ধ রয়েছে।"
      );
    }

    if (await isDuplicateRequest(data)) {

      return {

        success: false,

        duplicate: true,

        message:
          "একই নোটিফিকেশন অনুরোধ অল্প সময়ের মধ্যে এসেছে।"

      };

    }

    const token =
      await getAuthenticationToken();

    const controller =
      new AbortController();

    const timeoutId = setTimeout(
      () => controller.abort(),
      SERVICE_CONFIG.timeout
    );

    try {

      const response = await fetch(
        SERVICE_CONFIG.apiEndpoint,
        {

          method: "POST",

          headers: {

            "Content-Type": "application/json",

            "Authorization": `Bearer ${token}`,

            "X-App-Name": SERVICE_CONFIG.appName

          },

          body: JSON.stringify({

            recipientUid: data.recipientUid,

            category: data.category,

            title: data.title.trim(),

            body: data.body.trim(),

            targetUrl:
              data.targetUrl || "./",

            metadata:
              data.metadata || {}

          }),

          signal: controller.signal

        }
      );

      if (!response.ok) {

        const errorText =
          await response.text();

        throw new Error(
          `Notification API Error: ${response.status} ${errorText.slice(0, 200)}`
        );

      }

      const result = await response.json();

      return {

        success: true,

        result

      };

    } finally {

      clearTimeout(timeoutId);

    }

  } catch (error) {

    console.error(
      "AYNA BOOK notification send failed:",
      error
    );

    return {

      success: false,

      message:
        error.name === "AbortError"
          ? "নোটিফিকেশন সার্ভারের সময়সীমা শেষ হয়েছে।"
          : error.message

    };

  }

}

/* =========================================================
   10. SEND LIKE NOTIFICATION
   ========================================================= */

export async function notifyLike({
  recipientUid,
  postId
}) {

  return sendNotification({

    recipientUid,

    category: "likes",

    title: "নতুন Like ❤️",

    body: "কেউ আপনার পোস্টে Like দিয়েছেন।",

    targetUrl:
      `./?post=${encodeURIComponent(postId)}`,

    metadata: {
      postId
    }

  });

}

/* =========================================================
   11. SEND COMMENT NOTIFICATION
   ========================================================= */

export async function notifyComment({
  recipientUid,
  postId,
  comment
}) {

  return sendNotification({

    recipientUid,

    category: "comments",

    title: "নতুন Comment 💬",

    body:
      String(comment).slice(0, 300),

    targetUrl:
      `./?post=${encodeURIComponent(postId)}`,

    metadata: {
      postId
    }

  });

}

/* =========================================================
   12. SEND FRIEND REQUEST NOTIFICATION
   ========================================================= */

export async function notifyFriendRequest({
  recipientUid,
  senderName
}) {

  return sendNotification({

    recipientUid,

    category: "friendRequests",

    title: "নতুন Friend Request 👥",

    body:
      `${String(senderName).slice(0, 100)} আপনাকে Friend Request পাঠিয়েছেন।`,

    targetUrl: "./?page=friends"

  });

}

/* =========================================================
   13. SEND FOLLOW NOTIFICATION
   ========================================================= */

export async function notifyFollow({
  recipientUid,
  senderName
}) {

  return sendNotification({

    recipientUid,

    category: "follows",

    title: "নতুন Follower ➕",

    body:
      `${String(senderName).slice(0, 100)} আপনাকে Follow করেছেন।`,

    targetUrl: "./?page=profile"

  });

}

/* =========================================================
   14. SEND MESSAGE NOTIFICATION
   ========================================================= */

export async function notifyMessage({
  recipientUid,
  senderName,
  messagePreview,
  conversationId
}) {

  return sendNotification({

    recipientUid,

    category: "messages",

    title: "নতুন Message ✉️",

    body:
      `${String(senderName).slice(0, 80)}: ${String(messagePreview).slice(0, 200)}`,

    targetUrl:
      `./?conversation=${encodeURIComponent(conversationId)}`,

    metadata: {
      conversationId
    }

  });

}

/* =========================================================
   15. SEND MENTION NOTIFICATION
   ========================================================= */

export async function notifyMention({
  recipientUid,
  senderName,
  postId
}) {

  return sendNotification({

    recipientUid,

    category: "mentions",

    title: "আপনাকে Mention করা হয়েছে @",

    body:
      `${String(senderName).slice(0, 100)} একটি পোস্টে আপনাকে Mention করেছেন।`,

    targetUrl:
      `./?post=${encodeURIComponent(postId)}`,

    metadata: {
      postId
    }

  });

}

/* =========================================================
   16. SEND MARKETPLACE NOTIFICATION
   ========================================================= */

export async function notifyMarketplace({
  recipientUid,
  title,
  body,
  listingId
}) {

  return sendNotification({

    recipientUid,

    category: "marketplace",

    title:
      String(title).slice(0, 150),

    body:
      String(body).slice(0, 500),

    targetUrl:
      `./?listing=${encodeURIComponent(listingId)}`,

    metadata: {
      listingId
    }

  });

}

/* =========================================================
   17. SEND SECURITY ALERT
   ========================================================= */

export async function notifySecurity({
  recipientUid,
  title,
  body
}) {

  return sendNotification({

    recipientUid,

    category: "security",

    title:
      String(title).slice(0, 150),

    body:
      String(body).slice(0, 500),

    targetUrl: "./?page=settings"

  });

}

/* =========================================================
   18. ENABLE / DISABLE SERVICE
   ========================================================= */

export function setNotificationServiceEnabled(
  enabled
) {

  serviceEnabled = Boolean(enabled);

  return serviceEnabled;

}

/* =========================================================
   19. CLEAR DUPLICATE REQUEST CACHE
   ========================================================= */

export function clearNotificationRequestCache() {

  recentRequests.clear();

  return true;

}

/* =========================================================
   20. SERVICE STATUS
   ========================================================= */

export function getNotificationServiceStatus() {

  return {

    enabled: serviceEnabled,

    authenticated:
      Boolean(auth.currentUser),

    recentRequestCount:
      recentRequests.size,

    endpoint:
      SERVICE_CONFIG.apiEndpoint,

    app:
      SERVICE_CONFIG.appName

  };

}

/* =========================================================
   21. INITIALIZATION
   ========================================================= */

console.info(
  "AYNA BOOK Notification Service loaded."
);
