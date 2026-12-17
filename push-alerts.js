export function canUseBrowserNotifications() {
  return typeof window !== "undefined" && "Notification" in window;
}

export async function requestAlertPermission() {
  if (!canUseBrowserNotifications()) {
    return { granted: false, reason: "এই ব্রাউজারে Notification API সমর্থিত নয়।" };
  }
  if (Notification.permission === "granted") {
    return { granted: true, reason: "নোটিফিকেশন অনুমতি আগেই দেওয়া আছে।" };
  }
  if (Notification.permission === "denied") {
    return { granted: false, reason: "ব্রাউজার সেটিংস থেকে নোটিফিকেশন ব্লক করা আছে।" };
  }
  const permission = await Notification.requestPermission();
  return {
    granted: permission === "granted",
    reason: permission === "granted" ? "নোটিফিকেশন চালু হয়েছে!" : "অনুমতি দেওয়া হয়নি।"
  };
}

export async function sendAynaAlert(title, body, tag = "ayna-general") {
  if (!canUseBrowserNotifications() || Notification.permission !== "granted") {
    return false;
  }
  try {
    if ("serviceWorker" in navigator) {
      const reg = await navigator.serviceWorker.getRegistration();
      if (reg && typeof reg.showNotification === "function") {
        await reg.showNotification(title, {
          body,
          tag,
          icon: "./icon-192.png",
          badge: "./icon-192.png"
        });
        return true;
      }
    }
    new Notification(title, { body, tag });
    return true;
  } catch (_) {
    return false;
  }
}