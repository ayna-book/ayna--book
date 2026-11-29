// ============================================================
// AYNA BOOK ★
// LOGIN ACTIVITY
// File: login-activity.js
// Firebase SDK: 13.4.0
// ============================================================

import {
  auth,
  database
} from "./app.js";

import {
  onAuthStateChanged
} from "https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js";

import {
  ref,
  push,
  set
} from "https://www.gstatic.com/firebasejs/13.4.0/firebase-database.js";


// ============================================================
// DEVICE
// ============================================================

function getDevice() {

  const ua =
    navigator.userAgent || "";

  if (/Android/i.test(ua)) {
    return "Android";
  }

  if (/iPhone|iPad|iPod/i.test(ua)) {
    return "iPhone/iPad";
  }

  if (/Windows/i.test(ua)) {
    return "Windows";
  }

  if (/Macintosh/i.test(ua)) {
    return "Mac";
  }

  if (/Linux/i.test(ua)) {
    return "Linux";
  }

  return "Unknown";
}


// ============================================================
// BROWSER
// ============================================================

function getBrowser() {

  const ua =
    navigator.userAgent || "";

  if (/Edg/i.test(ua)) {
    return "Microsoft Edge";
  }

  if (/Chrome/i.test(ua)) {
    return "Google Chrome";
  }

  if (/Firefox/i.test(ua)) {
    return "Mozilla Firefox";
  }

  if (/Safari/i.test(ua)) {
    return "Safari";
  }

  return "Unknown Browser";
}


// ============================================================
// SAVE LOGIN ACTIVITY
// ============================================================

export async function recordLoginActivity(user) {

  if (!user || !user.uid) {
    return;
  }

  try {

    const activityRef =
      push(
        ref(
          database,
          "loginActivity/" + user.uid
        )
      );


    await set(
      activityRef,
      {

        // Firebase UID
        uid: user.uid,

        // Registered email
        email: user.email || "",

        // Email verification status
        emailVerified:
          Boolean(user.emailVerified),

        // Device
        device:
          getDevice(),

        // Browser
        browser:
          getBrowser(),

        // Language
        language:
          navigator.language || "",

        // Platform
        platform:
          navigator.platform || "",

        // Screen size
        screen:
          window.screen
            ? `${window.screen.width}x${window.screen.height}`
            : "",

        // Login time
        loginAt:
          Date.now()

      }
    );

  } catch (error) {

    // Login activity save fail হলেও
    // main login process বন্ধ হবে না।

    console.error(
      "AYNA BOOK Login Activity Error:",
      error
    );

  }
}


// ============================================================
// AUTOMATIC LOGIN ACTIVITY
// ============================================================

onAuthStateChanged(
  auth,
  async (user) => {

    if (!user) {
      return;
    }


    // দিনে একবার automatic record
    const storageKey =
      "ayna_login_activity_date";


    const today =
      new Date()
        .toISOString()
        .slice(0, 10);


    const lastRecorded =
      localStorage.getItem(
        storageKey
      );


    if (lastRecorded === today) {
      return;
    }


    await recordLoginActivity(
      user
    );


    localStorage.setItem(
      storageKey,
      today
    );

  }
);