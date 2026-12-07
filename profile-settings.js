
/* ============================================================
   AYNA BOOK ★
   FILE: profile-settings.js
   PUBLIC PROFILE PRIVACY MANAGER

   Firebase SDK: 10.12.2

   কাজ:
   1. Auth verification
   2. Public Profile settings load
   3. Public Profile ON/OFF
   4. Public Email permission
   5. Public Bio save
   6. Private information protection
   ============================================================ */

import {
  auth,
  db,
  authPersistenceReady
} from "./firebase.js";

import {
  onAuthStateChanged
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";

import {
  ref,
  get,
  update
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-database.js";

// ============================================================
// 1. HTML ELEMENTS
// ============================================================

const form = document.getElementById("privacySettingsForm");

const publicProfileInput =
  document.getElementById("publicProfile");

const showPublicEmailInput =
  document.getElementById("showPublicEmail");

const publicEmailInput =
  document.getElementById("publicEmail");

const publicBioInput =
  document.getElementById("publicBio");

const saveButton =
  document.getElementById("savePrivacyButton");

const messageBox =
  document.getElementById("settingsMessage");

// ============================================================
// 2. STATE
// ============================================================

let currentUser = null;
let originalEmail = "";

// ============================================================
// 3. MESSAGE
// ============================================================

function showMessage(message, color = "#b9c1d0") {
  if (!messageBox) return;

  messageBox.textContent = message;
  messageBox.style.color = color;
}

// ============================================================
// 4. ENABLE / DISABLE EMAIL INPUT
// ============================================================

function updateEmailField() {
  const enabled = showPublicEmailInput.checked;

  publicEmailInput.disabled = !enabled;

  if (!enabled) {
    publicEmailInput.value = "";
  }
}

// ============================================================
// 5. LOAD PRIVACY SETTINGS
// ============================================================

async function loadPrivacySettings(user) {
  try {
    showMessage("আপনার Settings লোড হচ্ছে...");

    const snapshot = await get(
      ref(db, `users/${user.uid}`)
    );

    if (!snapshot.exists()) {
      showMessage(
        "আপনার প্রোফাইল ডেটা পাওয়া যায়নি।",
        "#ff7777"
      );
      return;
    }

    const data = snapshot.val();

    publicProfileInput.checked =
      data.publicProfile === true;

    showPublicEmailInput.checked =
      data.showPublicEmail === true;

    originalEmail =
      typeof data.publicEmail === "string"
        ? data.publicEmail
        : "";

    publicEmailInput.value =
      showPublicEmailInput.checked
        ? originalEmail
        : "";

    publicBioInput.value =
      typeof data.publicBio === "string"
        ? data.publicBio
        : "";

    updateEmailField();

    showMessage(
      "Privacy Settings লোড হয়েছে।",
      "#32d583"
    );

  } catch (error) {
    console.error("Settings Load Error:", error);

    showMessage(
      "Settings লোড হয়নি। Firebase Rules পরীক্ষা করুন।",
      "#ff7777"
    );
  }
}

// ============================================================
// 6. EMAIL VALIDATION
// ============================================================

function validEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

// ============================================================
// 7. SAVE PRIVACY SETTINGS
// ============================================================

async function savePrivacySettings(event) {
  event.preventDefault();

  if (!currentUser) {
    showMessage(
      "প্রথমে Login করুন।",
      "#ff7777"
    );
    return;
  }

  const publicProfile =
    publicProfileInput.checked;

  const showPublicEmail =
    showPublicEmailInput.checked;

  const publicEmail =
    publicEmailInput.value.trim();

  const publicBio =
    publicBioInput.value.trim();

  if (publicBio.length > 300) {
    showMessage(
      "পরিচিতি সর্বোচ্চ ৩০০ অক্ষরের হতে পারবে।",
      "#ff7777"
    );
    return;
  }

  if (showPublicEmail) {
    if (!publicEmail || !validEmail(publicEmail)) {
      showMessage(
        "সঠিক Public Email লিখুন।",
        "#ff7777"
      );
      publicEmailInput.focus();
      return;
    }
  }

  saveButton.disabled = true;
  saveButton.textContent = "সংরক্ষণ হচ্ছে...";

  try {
    const updates = {
      publicProfile,
      showPublicEmail,
      publicEmail: showPublicEmail ? publicEmail : "",
      publicBio,
      privacyUpdatedAt: Date.now()
    };

    await update(
      ref(db, `users/${currentUser.uid}`),
      updates
    );

    showMessage(
      "আপনার Privacy Settings সফলভাবে সংরক্ষণ হয়েছে।",
      "#32d583"
    );

  } catch (error) {
    console.error("Settings Save Error:", error);

    showMessage(
      "Settings সংরক্ষণ করা যায়নি। Database Rules পরীক্ষা করুন।",
      "#ff7777"
    );

  } finally {
    saveButton.disabled = false;
    saveButton.textContent = "💾 Settings সংরক্ষণ করুন";
  }
}

// ============================================================
// 8. AUTHENTICATION
// ============================================================

async function startSettings() {
  try {
    await authPersistenceReady;

    onAuthStateChanged(auth, async (user) => {
      if (!user) {
        window.location.replace("./login.html");
        return;
      }

      currentUser = user;

      await loadPrivacySettings(user);
    });

  } catch (error) {
    console.error("Auth Error:", error);

    showMessage(
      "Login যাচাই করা যায়নি। আবার চেষ্টা করুন।",
      "#ff7777"
    );
  }
}

// ============================================================
// 9. EVENTS
// ============================================================

showPublicEmailInput.addEventListener(
  "change",
  updateEmailField
);

form.addEventListener(
  "submit",
  savePrivacySettings
);

// ============================================================
// 10. START
// ============================================================

startSettings();
