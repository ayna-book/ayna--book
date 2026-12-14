
/* ==========================================
   AYNA BOOK — BACKGROUND ENGINE
   Version: 1.0.0
   PWA Background Task Manager
========================================== */

const AYNA_BACKGROUND = {
  version: "1.0.0",
  enabled: true,
  syncInterval: 60 * 60 * 1000,
  workerPath: "./service-worker.js"
};

let workerRegistration = null;

// ১. Background Engine চালু
async function startBackgroundEngine() {
  if (!("serviceWorker" in navigator)) {
    console.warn("Service Worker not supported.");
    return false;
  }

  try {
    workerRegistration =
      await navigator.serviceWorker.register(
        AYNA_BACKGROUND.workerPath
      );

    console.log("AYNA Background Engine ready.");

    await registerPeriodicSync();

    return true;

  } catch (error) {
    console.error("Background Engine:", error);
    return false;
  }
}

// ২. ঘণ্টাভিত্তিক Periodic Sync অনুরোধ
async function registerPeriodicSync() {
  if (!workerRegistration) return false;

  if (!("periodicSync" in workerRegistration)) {
    console.warn("Periodic Sync not supported.");
    return false;
  }

  try {
    const status =
      await navigator.permissions.query({
        name: "periodic-background-sync"
      });

    if (status.state !== "granted") {
      console.warn("Periodic Sync permission unavailable.");
      return false;
    }

    await workerRegistration.periodicSync.register(
      "ayna-hourly-update",
      {
        minInterval: AYNA_BACKGROUND.syncInterval
      }
    );

    console.log("Hourly sync requested.");
    return true;

  } catch (error) {
    console.error("Periodic Sync error:", error);
    return false;
  }
}

// ৩. Notification Permission
async function enableNotifications() {
  if (!("Notification" in window)) {
    throw new Error("Notifications not supported.");
  }

  const permission =
    await Notification.requestPermission();

  return permission === "granted";
}

// ৪. ব্যবহারকারীকে নোটিফিকেশন দেখানো
async function showAynaNotification(title, message) {
  if (!("Notification" in window)) return false;
  if (Notification.permission !== "granted") return false;

  if (workerRegistration) {
    await workerRegistration.showNotification(title, {
      body: message,
      icon: "./icon-192.png",
      badge: "./icon-192.png",
      tag: "ayna-update"
    });
  } else {
    new Notification(title, { body: message });
  }

  return true;
}

// ৫. Service Worker থেকে আপডেট গ্রহণ
navigator.serviceWorker?.addEventListener(
  "message",
  event => {
    if (event.data?.type === "AYNA_BACKGROUND_UPDATE") {
      window.dispatchEvent(
        new CustomEvent("ayna:background-update", {
          detail: event.data.payload
        })
      );
    }
  }
);

// ৬. Background Engine বন্ধ
async function stopBackgroundEngine() {
  if (!workerRegistration) return;

  try {
    if ("periodicSync" in workerRegistration) {
      await workerRegistration.periodicSync.unregister(
        "ayna-hourly-update"
      );
    }

    console.log("AYNA Background Engine stopped.");

  } catch (error) {
    console.error(error);
  }
}

// ৭. Export
export {
  AYNA_BACKGROUND,
  startBackgroundEngine,
  stopBackgroundEngine,
  enableNotifications,
  showAynaNotification
};
