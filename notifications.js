
import {
  getDatabase,
  ref,
  push,
  set,
  get,
  update,
  onValue,
  query,
  orderByChild,
  limitToLast
} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-database.js";

import { auth } from "./firebase.js";

const database = getDatabase();

const NOTIFICATION_LIMIT = 50;

function getNotificationPath() {
  const user = auth.currentUser;

  if (!user) {
    throw new Error("প্রথমে লগইন করুন।");
  }

  return `notifications/${user.uid}`;
}

// CREATE NOTIFICATION

export async function createNotification(
  userId,
  title,
  message,
  type = "general"
) {
  if (!userId || !title || !message) {
    throw new Error("নোটিফিকেশনের তথ্য অসম্পূর্ণ।");
  }

  const notificationRef = push(
    ref(database, `notifications/${userId}`)
  );

  await set(notificationRef, {
    id: notificationRef.key,
    title,
    message,
    type,
    read: false,
    createdAt: Date.now()
  });

  return notificationRef.key;
}

// GET NOTIFICATIONS

export async function getNotifications() {
  const path = getNotificationPath();

  const snapshot = await get(
    query(
      ref(database, path),
      orderByChild("createdAt"),
      limitToLast(NOTIFICATION_LIMIT)
    )
  );

  if (!snapshot.exists()) {
    return [];
  }

  const notifications = [];

  snapshot.forEach((child) => {
    notifications.push(child.val());
  });

  return notifications.reverse();
}

// LISTEN TO NOTIFICATIONS

export function listenNotifications(callback) {
  const user = auth.currentUser;

  if (!user) {
    throw new Error("প্রথমে লগইন করুন।");
  }

  const notificationQuery = query(
    ref(database, `notifications/${user.uid}`),
    orderByChild("createdAt"),
    limitToLast(NOTIFICATION_LIMIT)
  );

  return onValue(notificationQuery, (snapshot) => {
    const notifications = [];

    snapshot.forEach((child) => {
      notifications.push(child.val());
    });

    callback(notifications.reverse());
  });
}

// MARK AS READ

export async function markNotificationRead(notificationId) {
  if (!notificationId) return;

  const path =
    `${getNotificationPath()}/${notificationId}`;

  await update(ref(database, path), {
    read: true
  });
}

// MARK ALL AS READ

export async function markAllNotificationsRead() {
  const notifications = await getNotifications();

  const updates = {};

  notifications.forEach((notification) => {
    if (notification.id) {
      updates[`${notification.id}/read`] = true;
    }
  });

  if (Object.keys(updates).length > 0) {
    await update(
      ref(database, getNotificationPath()),
      updates
    );
  }
}

// UNREAD COUNT

export async function getUnreadCount() {
  const notifications = await getNotifications();

  return notifications.filter(
    notification => !notification.read
  ).length;
}

// DISPLAY NOTIFICATIONS

export function displayNotifications(
  containerId = "notificationList"
) {
  const container = document.getElementById(containerId);

  if (!container) return;

  return listenNotifications((notifications) => {
    container.replaceChildren();

    if (notifications.length === 0) {
      const empty = document.createElement("p");
      empty.textContent = "কোনো নতুন নোটিফিকেশন নেই।";
      container.appendChild(empty);
      return;
    }

    notifications.forEach((notification) => {
      const item = document.createElement("div");

      item.className = notification.read
        ? "notification read"
        : "notification unread";

      const title = document.createElement("h4");
      title.textContent = notification.title || "Notification";

      const message = document.createElement("p");
      message.textContent = notification.message || "";

      const button = document.createElement("button");

      button.textContent = notification.read
        ? "পড়া হয়েছে"
        : "পড়ুন";

      button.disabled = Boolean(notification.read);

      button.addEventListener("click", async () => {
        try {
          await markNotificationRead(notification.id);
        } catch (error) {
          console.error(error);
          alert("নোটিফিকেশন আপডেট করা যায়নি।");
        }
      });

      item.append(title, message, button);
      container.appendChild(item);
    });
  });
}

// GLOBAL ACCESS

window.AYNA_NOTIFICATIONS = {
  createNotification,
  getNotifications,
  listenNotifications,
  markNotificationRead,
  markAllNotificationsRead,
  getUnreadCount,
  displayNotifications
};

console.log("AYNA BOOK Notification System Ready");
