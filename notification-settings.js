
/* =========================================================
   AYNA BOOK
   SMART NOTIFICATION SETTINGS
   File: notification-settings.js

   FEATURES:
   1. Like Notifications
   2. Comment Notifications
   3. Friend Notifications
   4. Follow Notifications
   5. Message Notifications
   6. Mention Notifications
   7. Marketplace Notifications
   8. Security Alerts
   9. System Updates
   10. Push Notifications
   11. Quiet Hours
   12. Firebase Realtime Database
   ========================================================= */

"use strict";

import {
  auth,
  database,
  ref,
  get,
  set,
  update,
  databaseTimestamp
} from "./firebase-config.js";

/* =========================================================
   1. CONFIGURATION
   ========================================================= */

const SETTINGS_CONFIG = Object.freeze({
  databasePath: "user_notification_settings",
  version: 1,
  appName: "AYNA BOOK"
});

/* =========================================================
   2. DEFAULT SETTINGS
   ========================================================= */

export const DEFAULT_NOTIFICATION_SETTINGS = Object.freeze({

  enabled: true,

  pushEnabled: true,

  emailEnabled: false,

  soundEnabled: true,

  vibrationEnabled: true,

  categories: {

    likes: true,

    comments: true,

    replies: true,

    friendRequests: true,

    follows: true,

    messages: true,

    mentions: true,

    marketplace: true,

    security: true,

    system: true

  },

  quietHours: {

    enabled: false,

    start: "22:00",

    end: "07:00",

    timezone: "Asia/Dhaka"

  },

  updatedAt: null,

  version: SETTINGS_CONFIG.version

});

/* =========================================================
   3. CURRENT STATE
   ========================================================= */

let currentSettings = null;

let currentUserId = null;

/* =========================================================
   4. AUTHENTICATION
   ========================================================= */

function requireUser() {

  const user = auth.currentUser;

  if (!user?.uid) {
    throw new Error(
      "প্রথমে AYNA BOOK-এ লগইন করুন।"
    );
  }

  return user;

}

/* =========================================================
   5. DEEP COPY DEFAULT SETTINGS
   ========================================================= */

function getDefaultSettings() {

  return JSON.parse(
    JSON.stringify(
      DEFAULT_NOTIFICATION_SETTINGS
    )
  );

}

/* =========================================================
   6. SANITIZE SETTINGS
   ========================================================= */

function sanitizeSettings(data = {}) {

  const defaults = getDefaultSettings();

  const categories = {
    ...defaults.categories,
    ...(data.categories || {})
  };

  for (const key of Object.keys(categories)) {
    categories[key] = Boolean(categories[key]);
  }

  const quiet = data.quietHours || {};

  return {

    enabled:
      data.enabled !== false,

    pushEnabled:
      data.pushEnabled !== false,

    emailEnabled:
      Boolean(data.emailEnabled),

    soundEnabled:
      data.soundEnabled !== false,

    vibrationEnabled:
      data.vibrationEnabled !== false,

    categories,

    quietHours: {

      enabled:
        Boolean(quiet.enabled),

      start:
        isValidTime(quiet.start)
          ? quiet.start
          : defaults.quietHours.start,

      end:
        isValidTime(quiet.end)
          ? quiet.end
          : defaults.quietHours.end,

      timezone:
        typeof quiet.timezone === "string"
          ? quiet.timezone
          : defaults.quietHours.timezone

    },

    updatedAt:
      data.updatedAt || null,

    version:
      SETTINGS_CONFIG.version

  };

}

/* =========================================================
   7. TIME VALIDATION
   ========================================================= */

function isValidTime(value) {

  return (
    typeof value === "string" &&
    /^([01]\d|2[0-3]):([0-5]\d)$/.test(value)
  );

}

/* =========================================================
   8. LOAD SETTINGS
   ========================================================= */

export async function loadNotificationSettings() {

  try {

    const user = requireUser();

    const settingsRef = ref(
      database,
      `${SETTINGS_CONFIG.databasePath}/${user.uid}`
    );

    const snapshot = await get(settingsRef);

    if (!snapshot.exists()) {

      currentSettings = getDefaultSettings();

      currentUserId = user.uid;

      await saveNotificationSettings(
        currentSettings
      );

      return currentSettings;

    }

    currentSettings = sanitizeSettings(
      snapshot.val()
    );

    currentUserId = user.uid;

    return getCurrentNotificationSettings();

  } catch (error) {

    console.error(
      "Notification settings load failed:",
      error
    );

    throw error;

  }

}

/* =========================================================
   9. SAVE SETTINGS
   ========================================================= */

export async function saveNotificationSettings(settings) {

  try {

    const user = requireUser();

    const sanitized = sanitizeSettings(
      settings
    );

    sanitized.updatedAt =
      databaseTimestamp();

    const settingsRef = ref(
      database,
      `${SETTINGS_CONFIG.databasePath}/${user.uid}`
    );

    await set(
      settingsRef,
      sanitized
    );

    currentSettings = sanitized;

    currentUserId = user.uid;

    return {

      success: true,

      settings:
        getCurrentNotificationSettings()

    };

  } catch (error) {

    console.error(
      "Notification settings save failed:",
      error
    );

    return {

      success: false,

      message: error.message

    };

  }

}

/* =========================================================
   10. UPDATE ONE CATEGORY
   ========================================================= */

export async function updateNotificationCategory(
  category,
  enabled
) {

  try {

    const user = requireUser();

    if (
      !Object.prototype.hasOwnProperty.call(
        DEFAULT_NOTIFICATION_SETTINGS.categories,
        category
      )
    ) {

      throw new Error(
        "অজানা নোটিফিকেশন ক্যাটাগরি।"
      );

    }

    if (!currentSettings || currentUserId !== user.uid) {
      await loadNotificationSettings();
    }

    currentSettings.categories[category] =
      Boolean(enabled);

    return await saveNotificationSettings(
      currentSettings
    );

  } catch (error) {

    console.error(error);

    return {
      success: false,
      message: error.message
    };

  }

}

/* =========================================================
   11. UPDATE GENERAL SETTINGS
   ========================================================= */

export async function updateGeneralNotificationSetting(
  setting,
  value
) {

  try {

    const allowed = [
      "enabled",
      "pushEnabled",
      "emailEnabled",
      "soundEnabled",
      "vibrationEnabled"
    ];

    if (!allowed.includes(setting)) {

      throw new Error(
        "এই সেটিং পরিবর্তন করা যাবে না।"
      );

    }

    const user = requireUser();

    if (!currentSettings || currentUserId !== user.uid) {
      await loadNotificationSettings();
    }

    currentSettings[setting] =
      Boolean(value);

    return await saveNotificationSettings(
      currentSettings
    );

  } catch (error) {

    return {
      success: false,
      message: error.message
    };

  }

}

/* =========================================================
   12. UPDATE QUIET HOURS
   ========================================================= */

export async function updateQuietHours({
  enabled,
  start,
  end,
  timezone
}) {

  try {

    const user = requireUser();

    if (!isValidTime(start) || !isValidTime(end)) {

      throw new Error(
        "নীরব সময়ের সময়সূচি সঠিক নয়।"
      );

    }

    if (!currentSettings || currentUserId !== user.uid) {
      await loadNotificationSettings();
    }

    currentSettings.quietHours = {

      enabled: Boolean(enabled),

      start,

      end,

      timezone:
        timezone || "Asia/Dhaka"

    };

    return await saveNotificationSettings(
      currentSettings
    );

  } catch (error) {

    return {
      success: false,
      message: error.message
    };

  }

}

/* =========================================================
   13. CHECK QUIET HOURS
   ========================================================= */

export function isQuietHours(
  settings = currentSettings,
  now = new Date()
) {

  if (!settings?.quietHours?.enabled) {
    return false;
  }

  const quiet = settings.quietHours;

  try {

    const parts = new Intl.DateTimeFormat(
      "en-GB",
      {
        timeZone: quiet.timezone,
        hour: "2-digit",
        minute: "2-digit",
        hourCycle: "h23"
      }
    ).formatToParts(now);

    const hour = Number(
      parts.find(part => part.type === "hour").value
    );

    const minute = Number(
      parts.find(part => part.type === "minute").value
    );

    const current = hour * 60 + minute;

    const [startHour, startMinute] =
      quiet.start.split(":").map(Number);

    const [endHour, endMinute] =
      quiet.end.split(":").map(Number);

    const start =
      startHour * 60 + startMinute;

    const end =
      endHour * 60 + endMinute;

    if (start === end) {
      return true;
    }

    if (start < end) {
      return current >= start && current < end;
    }

    return current >= start || current < end;

  } catch (error) {

    console.error(
      "Quiet hours timezone error:",
      error
    );

    return false;

  }

}

/* =========================================================
   14. CHECK NOTIFICATION CATEGORY
   ========================================================= */

export function canReceiveNotification(
  category,
  settings = currentSettings
) {

  if (!settings) {
    return false;
  }

  if (!settings.enabled) {
    return false;
  }

  if (
    !Object.prototype.hasOwnProperty.call(
      settings.categories,
      category
    )
  ) {
    return false;
  }

  if (!settings.categories[category]) {
    return false;
  }

  return true;

}

/* =========================================================
   15. CHECK PUSH DELIVERY
   ========================================================= */

export function canReceivePushNotification(
  category,
  settings = currentSettings,
  now = new Date()
) {

  if (!settings) {
    return false;
  }

  if (!settings.enabled || !settings.pushEnabled) {
    return false;
  }

  if (!canReceiveNotification(category, settings)) {
    return false;
  }

  if (isQuietHours(settings, now)) {
    return false;
  }

  return true;

}

/* =========================================================
   16. GET SETTINGS
   ========================================================= */

export function getCurrentNotificationSettings() {

  if (!currentSettings) {
    return getDefaultSettings();
  }

  return JSON.parse(
    JSON.stringify(currentSettings)
  );

}

/* =========================================================
   17. RESET SETTINGS
   ========================================================= */

export async function resetNotificationSettings() {

  const defaults = getDefaultSettings();

  return await saveNotificationSettings(
    defaults
  );

}

/* =========================================================
   18. DELETE SETTINGS
   ========================================================= */

export async function deleteNotificationSettings() {

  try {

    const user = requireUser();

    await set(
      ref(
        database,
        `${SETTINGS_CONFIG.databasePath}/${user.uid}`
      ),
      null
    );

    currentSettings = null;

    currentUserId = null;

    return true;

  } catch (error) {

    console.error(error);

    return false;

  }

}

/* =========================================================
   19. SETTINGS SUMMARY
   ========================================================= */

export function getNotificationSettingsSummary() {

  const settings =
    getCurrentNotificationSettings();

  return {

    enabled: settings.enabled,

    pushEnabled: settings.pushEnabled,

    soundEnabled: settings.soundEnabled,

    quietHoursEnabled:
      settings.quietHours.enabled,

    activeCategories:
      Object.entries(settings.categories)
        .filter(([, enabled]) => enabled)
        .map(([category]) => category)

  };

}

/* =========================================================
   20. LOGOUT CLEANUP
   ========================================================= */

export function clearNotificationSettingsMemory() {

  currentSettings = null;

  currentUserId = null;

}

/* =========================================================
   21. INITIALIZATION
   ========================================================= */

console.info(
  "AYNA BOOK Notification Settings loaded."
);
