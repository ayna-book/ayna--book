
/* =====================================================
   AYNA BOOK
   NOTIFICATION CENTER
   File: notification-center.js
   ===================================================== */

"use strict";

import {
  auth,
  database,
  ref,
  push,
  set,
  get,
  update,
  remove,
  onValue,
  query,
  orderByChild,
  limitToLast,
  databaseTimestamp
} from "./firebase-config.js";

/* 1. CONFIGURATION */

const CONFIG = Object.freeze({
  path: "user_notifications",
  maxItems: 100,
  appName: "AYNA BOOK"
});

/* 2. INTERNAL STATE */

let unsubscribeNotifications = null;
let currentUserId = null;
let notificationItems = [];

/* 3. VALIDATE USER */

function requireUser() {
  const user = auth.currentUser;

  if (!user?.uid) {
    throw new Error("প্রথমে লগইন করুন।");
  }

  return user;
}

/* 4. CREATE NOTIFICATION */

export async function createNotification({
  recipientUid,
  type = "general",
  title,
  body,
  senderUid = null,
  targetUrl = "./",
  metadata = {}
}) {
  try {
    requireUser();

    if (!recipientUid || !title || !body) {
      throw new Error(
        "প্রয়োজনীয় নোটিফিকেশন তথ্য পাওয়া যায়নি।"
      );
    }

    const safeTypes = [
      "general",
      "like",
      "comment",
      "reply",
      "friend",
      "follow",
      "message",
      "mention",
      "marketplace",
      "security",
      "system"
    ];

    if (!safeTypes.includes(type)) {
      throw new Error("নোটিফিকেশনের ধরন সঠিক নয়।");
    }

    const notificationRef = push(
      ref(
        database,
        `${CONFIG.path}/${recipientUid}`
      )
    );

    await set(notificationRef, {
      id: notificationRef.key,
      type,
      title: String(title).slice(0, 150),
      body: String(body).slice(0, 1000),
      senderUid,
      targetUrl: String(targetUrl).slice(0, 1000),
      metadata,
      read: false,
      createdAt: databaseTimestamp(),
      app: CONFIG.appName
    });

    return {
      success: true,
      id: notificationRef.key
    };

  } catch (error) {
    console.error(
      "AYNA BOOK notification creation failed:",
      error
    );

    return {
      success: false,
      message: error.message
    };
  }
}

/* 5. SUBSCRIBE TO NOTIFICATIONS */

export function subscribeNotifications(callback) {
  try {
    const user = requireUser();

    if (typeof callback !== "function") {
      throw new Error("Callback function প্রয়োজন।");
    }

    unsubscribeNotifications?.();

    currentUserId = user.uid;

    const notificationsQuery = query(
      ref(database, `${CONFIG.path}/${user.uid}`),
      orderByChild("createdAt"),
      limitToLast(CONFIG.maxItems)
    );

    unsubscribeNotifications = onValue(
      notificationsQuery,
      snapshot => {
        const result = [];

        snapshot.forEach(child => {
          result.push({
            id: child.key,
            ...child.val()
          });
        });

        result.sort(
          (a, b) =>
            Number(b.createdAt || 0) -
            Number(a.createdAt || 0)
        );

        notificationItems = result;

        callback({
          items: result,
          total: result.length,
          unread: result.filter(item => !item.read).length
        });
      },
      error => {
        console.error(
          "Notification subscription error:",
          error
        );

        callback({
          items: [],
          total: 0,
          unread: 0,
          error: error.message
        });
      }
    );

    return unsubscribeNotifications;

  } catch (error) {
    console.error(error);

    return null;
  }
}

/* 6. MARK ONE AS READ */

export async function markNotificationRead(id) {
  try {
    const user = requireUser();

    if (!id) {
      throw new Error("Notification ID প্রয়োজন।");
    }

    await update(
      ref(
        database,
        `${CONFIG.path}/${user.uid}/${id}`
      ),
      {
        read: true,
        readAt: databaseTimestamp()
      }
    );

    return true;

  } catch (error) {
    console.error(error);
    return false;
  }
}

/* 7. MARK ALL AS READ */

export async function markAllNotificationsRead() {
  try {
    const user = requireUser();

    const snapshot = await get(
      ref(
        database,
        `${CONFIG.path}/${user.uid}`
      )
    );

    if (!snapshot.exists()) {
      return true;
    }

    const updates = {};

    snapshot.forEach(child => {
      if (!child.child("read").val()) {
        updates[`${child.key}/read`] = true;
        updates[`${child.key}/readAt`] =
          databaseTimestamp();
      }
    });

    if (Object.keys(updates).length > 0) {
      await update(
        ref(
          database,
          `${CONFIG.path}/${user.uid}`
        ),
        updates
      );
    }

    return true;

  } catch (error) {
    console.error(error);
    return false;
  }
}

/* 8. DELETE ONE NOTIFICATION */

export async function deleteNotification(id) {
  try {
    const user = requireUser();

    if (!id) {
      throw new Error("Notification ID প্রয়োজন।");
    }

    await remove(
      ref(
        database,
        `${CONFIG.path}/${user.uid}/${id}`
      )
    );

    return true;

  } catch (error) {
    console.error(error);
    return false;
  }
}

/* 9. CLEAR ALL NOTIFICATIONS */

export async function clearAllNotifications() {
  try {
    const user = requireUser();

    await remove(
      ref(
        database,
        `${CONFIG.path}/${user.uid}`
      )
    );

    return true;

  } catch (error) {
    console.error(error);
    return false;
  }
}

/* 10. GET CURRENT NOTIFICATIONS */

export function getCurrentNotifications() {
  return [...notificationItems];
}

/* 11. GET UNREAD COUNT */

export function getUnreadCount() {
  return notificationItems.filter(
    item => !item.read
  ).length;
}

/* 12. OPEN NOTIFICATION */

export async function openNotification(item) {
  if (!item?.id) {
    return false;
  }

  await markNotificationRead(item.id);

  const target = new URL(
    item.targetUrl || "./",
    window.location.origin
  );

  if (target.origin !== window.location.origin) {
    return false;
  }

  window.location.assign(target.href);

  return true;
}

/* 13. STOP SUBSCRIPTION */

export function stopNotificationSubscription() {
  unsubscribeNotifications?.();

  unsubscribeNotifications = null;
  currentUserId = null;
  notificationItems = [];
}

/* 14. AUTH CHANGE CLEANUP */

auth.onAuthStateChanged?.(user => {
  if (!user || user.uid !== currentUserId) {
    stopNotificationSubscription();
  }
});

/* 15. SYSTEM INFORMATION */

export function getNotificationCenterInfo() {
  return {
    app: CONFIG.appName,
    userId: currentUserId,
    total: notificationItems.length,
    unread: getUnreadCount(),
    connected: Boolean(unsubscribeNotifications)
  };
}

console.info(
  "AYNA BOOK Notification Center loaded."
);
