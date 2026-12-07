
/* ============================================================
   AYNA BOOK ★
   FILE: profile-view.js

   কাজ:
   1. QR Code থেকে UID সংগ্রহ
   2. Firebase থেকে Public Profile পড়া
   3. শুধু অনুমোদিত তথ্য দেখানো
   4. Profile Share ও Copy
   5. Private তথ্য প্রকাশ না করা
   ============================================================ */

import { db } from "./firebase.js";

import {
  ref,
  get
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-database.js";

// ============================================================
// 1. HTML ELEMENTS
// ============================================================

const publicPhoto = document.getElementById("publicPhoto");
const publicName = document.getElementById("publicName");
const publicAccountType = document.getElementById("publicAccountType");
const publicVerification = document.getElementById("publicVerification");

const publicCountry = document.getElementById("publicCountry");
const publicBio = document.getElementById("publicBio");
const publicEmail = document.getElementById("publicEmail");

const publicMessage = document.getElementById("publicMessage");

const shareProfileButton =
  document.getElementById("shareProfileButton");

const copyProfileButton =
  document.getElementById("copyProfileButton");

// ============================================================
// 2. MESSAGE
// ============================================================

function showMessage(message, color = "#b9c1d0") {
  if (!publicMessage) return;

  publicMessage.textContent = message;
  publicMessage.style.color = color;
}

// ============================================================
// 3. GET UID FROM QR URL
// ============================================================

const params = new URLSearchParams(window.location.search);
const profileUID = params.get("uid");

// ============================================================
// 4. VALIDATE UID
// ============================================================

function isValidUID(uid) {
  return (
    typeof uid === "string" &&
    uid.length >= 10 &&
    uid.length <= 128 &&
    /^[A-Za-z0-9_-]+$/.test(uid)
  );
}

// ============================================================
// 5. DEFAULT PROFILE PHOTO
// ============================================================

const DEFAULT_PHOTO =
  "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='120' height='120'%3E%3Crect width='120' height='120' fill='%231b2335'/%3E%3Ccircle cx='60' cy='43' r='23' fill='%23aab4c8'/%3E%3Cpath d='M15 120c3-32 19-48 45-48s42 16 45 48' fill='%23aab4c8'/%3E%3C/svg%3E";

// ============================================================
// 6. SAFE TEXT
// ============================================================

function safeText(value, fallback = "—") {
  if (typeof value !== "string") return fallback;

  const clean = value.trim();

  if (!clean) return fallback;

  return clean.slice(0, 300);
}

// ============================================================
// 7. LOAD PUBLIC PROFILE
// ============================================================

async function loadPublicProfile() {
  try {
    if (!profileUID || !isValidUID(profileUID)) {
      showMessage("সঠিক Public Profile UID পাওয়া যায়নি।", "#ff7777");
      publicName.textContent = "Profile Not Found";
      return;
    }

    showMessage("প্রোফাইল লোড হচ্ছে...");

    const snapshot = await get(
      ref(db, `users/${profileUID}`)
    );

    if (!snapshot.exists()) {
      publicName.textContent = "Profile Not Found";
      showMessage("এই ব্যবহারকারীর প্রোফাইল পাওয়া যায়নি।", "#ff7777");
      return;
    }

    const user = snapshot.val();

    // --------------------------------------------------------
    // Public visibility must be explicitly enabled.
    // --------------------------------------------------------

    if (user.publicProfile !== true) {
      publicName.textContent = "Private Profile";
      publicPhoto.src = DEFAULT_PHOTO;
      publicAccountType.textContent = "Private Member";

      showMessage(
        "এই ব্যবহারকারীর প্রোফাইল ব্যক্তিগত রাখা হয়েছে।",
        "#ffcc66"
      );

      return;
    }

    // --------------------------------------------------------
    // Show only explicitly public fields.
    // --------------------------------------------------------

    publicName.textContent =
      safeText(user.fullName, "AYNA BOOK Member");

    publicPhoto.src =
      safeText(user.photoURL, DEFAULT_PHOTO);

    publicPhoto.onerror = () => {
      publicPhoto.src = DEFAULT_PHOTO;
    };

    publicAccountType.textContent =
      safeText(user.accountType, "Personal");

    publicCountry.textContent =
      safeText(user.country);

    publicBio.textContent =
      safeText(user.publicBio);

    // Email is hidden unless user explicitly allows it.
    if (user.showPublicEmail === true) {
      publicEmail.textContent =
        safeText(user.publicEmail);
    } else {
      publicEmail.textContent = "প্রকাশ করা হয়নি";
    }

    publicVerification.textContent =
      user.emailVerified === true
        ? "✓ Verified Email"
        : "";

    showMessage(
      "Public Profile সফলভাবে লোড হয়েছে।",
      "#32d583"
    );

  } catch (error) {
    console.error("Public Profile Error:", error);

    publicName.textContent = "Profile Unavailable";

    showMessage(
      "প্রোফাইল লোড করা যায়নি। Firebase Rules ও সংযোগ পরীক্ষা করুন।",
      "#ff7777"
    );
  }
}

// ============================================================
// 8. PROFILE URL
// ============================================================

function getProfileURL() {
  return window.location.href;
}

// ============================================================
// 9. COPY PROFILE LINK
// ============================================================

copyProfileButton?.addEventListener("click", async () => {
  try {
    await navigator.clipboard.writeText(getProfileURL());
    showMessage("প্রোফাইল লিংক কপি হয়েছে।", "#32d583");
  } catch (error) {
    showMessage(
      "লিংক কপি করা যায়নি। ব্রাউজারের অনুমতি পরীক্ষা করুন।",
      "#ff7777"
    );
  }
});

// ============================================================
// 10. SHARE PROFILE
// ============================================================

shareProfileButton?.addEventListener("click", async () => {
  const shareData = {
    title: "AYNA BOOK Public Profile",
    text: "আমার AYNA BOOK প্রোফাইল দেখুন।",
    url: getProfileURL()
  };

  try {
    if (navigator.share) {
      await navigator.share(shareData);
    } else {
      await navigator.clipboard.writeText(getProfileURL());
      showMessage("প্রোফাইল লিংক কপি হয়েছে।", "#32d583");
    }
  } catch (error) {
    if (error.name !== "AbortError") {
      showMessage("শেয়ার করা যায়নি।", "#ff7777");
    }
  }
});

// ============================================================
// 11. START
// ============================================================

loadPublicProfile();
