
/* ============================================================
   AYNA BOOK ★
   FILE: forgot-password.js
   FIREBASE PASSWORD RESET SYSTEM

   Firebase SDK: 10.12.2

   কাজ:
   1. Email validation
   2. Firebase password reset email
   3. বাংলা error messages
   4. Loading and success status
   ============================================================ */

import {
  auth,
  authPersistenceReady
} from "./firebase.js";

import {
  sendPasswordResetEmail
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";

/* ------------------------------------------------------------
   1. HTML ELEMENTS
------------------------------------------------------------ */

const resetForm = document.getElementById("resetForm");
const emailInput = document.getElementById("email");
const resetButton = document.getElementById("resetButton");
const resetMessage = document.getElementById("resetMessage");

/* ------------------------------------------------------------
   2. MESSAGE HELPER
------------------------------------------------------------ */

function showMessage(message, type = "info") {
  resetMessage.textContent = message;

  const colors = {
    success: "#32d583",
    error: "#ff6464",
    info: "#ffd700"
  };

  resetMessage.style.color = colors[type] || colors.info;
}

/* ------------------------------------------------------------
   3. LOADING STATUS
------------------------------------------------------------ */

function setLoading(loading) {
  resetButton.disabled = loading;

  resetButton.textContent = loading
    ? "ইমেইল পাঠানো হচ্ছে..."
    : "★ Reset Password Link পাঠান";
}

/* ------------------------------------------------------------
   4. ERROR HANDLER
------------------------------------------------------------ */

function getErrorMessage(error) {
  const messages = {
    "auth/invalid-email":
      "সঠিক ইমেইল ঠিকানা লিখুন।",

    "auth/user-not-found":
      "এই ইমেইলে কোনো অ্যাকাউন্ট পাওয়া যায়নি।",

    "auth/too-many-requests":
      "অনেকবার চেষ্টা করা হয়েছে। কিছুক্ষণ পর আবার চেষ্টা করুন।",

    "auth/network-request-failed":
      "ইন্টারনেট সংযোগ পরীক্ষা করুন।",

    "auth/operation-not-allowed":
      "Firebase Console-এ Email/Password Authentication চালু করুন।"
  };

  return messages[error.code] ||
    "Reset Email পাঠানো যায়নি। আবার চেষ্টা করুন।";
}

/* ------------------------------------------------------------
   5. PASSWORD RESET FORM
------------------------------------------------------------ */

resetForm.addEventListener("submit", async (event) => {
  event.preventDefault();

  if (resetButton.disabled) return;

  try {
    setLoading(true);

    showMessage(
      "Firebase সংযোগ প্রস্তুত হচ্ছে...",
      "info"
    );

    await authPersistenceReady;

    const email = emailInput.value.trim().toLowerCase();

    if (!email) {
      throw new Error("আপনার ইমেইল ঠিকানা লিখুন।");
    }

    /* --------------------------------------------------------
       SEND PASSWORD RESET EMAIL
    -------------------------------------------------------- */

    showMessage(
      "পাসওয়ার্ড পরিবর্তনের লিংক পাঠানো হচ্ছে...",
      "info"
    );

    await sendPasswordResetEmail(auth, email);

    showMessage(
      "অনুরোধ সফল হয়েছে। আপনার ইমেইল Inbox ও Spam ফোল্ডার পরীক্ষা করুন।",
      "success"
    );

    resetForm.reset();

  } catch (error) {
    console.error(
      "AYNA BOOK Password Reset Error:",
      error
    );

    showMessage(
      getErrorMessage(error),
      "error"
    );

  } finally {
    setLoading(false);
  }
});

/* ------------------------------------------------------------
   6. INITIALIZATION
------------------------------------------------------------ */

authPersistenceReady
  .then(() => {
    console.log("AYNA BOOK Password Reset Ready.");
  })
  .catch((error) => {
    console.error(
      "AYNA BOOK Firebase Auth Error:",
      error
    );

    showMessage(
      "Firebase Authentication প্রস্তুত হয়নি।",
      "error"
    );
  });
