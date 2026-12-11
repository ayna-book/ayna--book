
import {
  collection,
  query,
  where,
  orderBy,
  limit,
  onSnapshot,
  doc,
  updateDoc,
  writeBatch,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/11.10.0/firebase-firestore.js";

import {
  onAuthStateChanged
} from "https://www.gstatic.com/firebasejs/11.10.0/firebase-auth.js";

import {
  auth,
  firestore
} from "./firebase-init.js";

const notificationList =
  document.getElementById("notificationList");

const notificationBadge =
  document.getElementById("notificationBadge");

const markAllButton =
  document.getElementById("markAllNotificationsRead");

let stopNotifications = null;
let currentNotifications = [];

function createElement(tag, text = "", className = "") {
  const element = document.createElement(tag);
  element.textContent = text;

  if (className) element.className = className;

  return element;
}

function formatNotificationDate(timestamp) {
  if (!timestamp?.toDate) return "";

  return timestamp.toDate().toLocaleString("bn-BD", {
    dateStyle: "short",
    timeStyle: "short"
  });
}

function updateBadge(unreadCount) {
  if (!notificationBadge) return;

  notificationBadge.textContent =
    unreadCount > 99 ? "99+" : String(unreadCount);

  notificationBadge.hidden = unreadCount === 0;
}

function renderNotifications(notifications) {
  if (!notificationList) return;

  notificationList.replaceChildren();

  if (notifications.length === 0) {
    notificationList.appendChild(
      createElement("p", "আপনার কোনো নতুন বিজ্ঞপ্তি নেই।")
    );
    return;
  }

  notifications.forEach((item) => {
    const card = document.createElement("article");
    card.className = "notification-item";

    if (!item.read) {
      card.classList.add("unread");
    }

    const title = createElement(
      "strong",
      item.title || "নতুন বিজ্ঞপ্তি"
    );

    const message = createElement(
      "p",
      item.message || ""
    );

    const date = createElement(
      "small",
      formatNotificationDate(item.createdAt)
    );

    card.append(title, message, date);

    if (!item.read) {
      const readButton = createElement(
        "button",
        "পড়া হয়েছে"
      );

      readButton.type = "button";

      readButton.addEventListener("click", () => {
        markNotificationRead(item.id);
      });

      card.appendChild(readButton);
    }

    notificationList.appendChild(card);
  });
}

function startNotificationListener(user) {
  if (stopNotifications) {
    stopNotifications();
    stopNotifications = null;
  }

  const notificationsRef = collection(
    firestore,
    "notifications"
  );

  const notificationsQuery = query(
    notificationsRef,
    where("recipientId", "==", user.uid),
    orderBy("createdAt", "desc"),
    limit(50)
  );

  stopNotifications = onSnapshot(
    notificationsQuery,
    (snapshot) => {
      currentNotifications = snapshot.docs.map((item) => ({
        id: item.id,
        ...item.data()
      }));

      const unreadCount = currentNotifications.filter(
        (item) => item.read !== true
      ).length;

      updateBadge(unreadCount);
      renderNotifications(currentNotifications);
    },
    (error) => {
      console.error("Notification listener error:", error);

      if (notificationList) {
        notificationList.textContent =
          "বিজ্ঞপ্তি লোড করা যায়নি।";
      }
    }
  );
}

async function markNotificationRead(notificationId) {
  const user = auth.currentUser;

  if (!user) return;

  try {
    const notificationRef = doc(
      firestore,
      "notifications",
      notificationId
    );

    await updateDoc(notificationRef, {
      read: true,
      readAt: serverTimestamp()
    });

  } catch (error) {
    console.error("Mark read error:", error);
    alert("বিজ্ঞপ্তি আপডেট করা যায়নি।");
  }
}

async function markAllNotificationsAsRead() {
  const user = auth.currentUser;

  if (!user) return;

  const unreadItems = currentNotifications.filter(
    (item) => item.read !== true
  );

  if (unreadItems.length === 0) return;

  try {
    const batch = writeBatch(firestore);

    unreadItems.forEach((item) => {
      const notificationRef = doc(
        firestore,
        "notifications",
        item.id
      );

      batch.update(notificationRef, {
        read: true,
        readAt: serverTimestamp()
      });
    });

    await batch.commit();

  } catch (error) {
    console.error("Mark all read error:", error);
    alert("সব বিজ্ঞপ্তি আপডেট করা যায়নি।");
  }
}

markAllButton?.addEventListener(
  "click",
  markAllNotificationsAsRead
);

onAuthStateChanged(auth, (user) => {
  if (stopNotifications) {
    stopNotifications();
    stopNotifications = null;
  }

  currentNotifications = [];
  updateBadge(0);

  if (!user) {
    if (notificationList) {
      notificationList.textContent =
        "বিজ্ঞপ্তি দেখতে লগইন করুন।";
    }
    return;
  }

  startNotificationListener(user);
});

export {
  markNotificationRead,
  markAllNotificationsAsRead
};
