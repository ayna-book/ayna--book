
/* ============================================================
   AYNA BOOK ★
   FILE: login.js
   FIREBASE LOGIN & EMAIL VERIFICATION

   Firebase SDK: 10.12.2
   ============================================================ */

import {
  auth,
  db,
  authPersistenceReady
} from "./firebase.js";

import {
  signInWithEmailAndPassword,
  setPersistence,
  browserLocalPersistence,
  browserSessionPersistence,
  sendEmailVerification,
  signOut
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";

import {
  ref,
  get
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-database.js";

/* ------------------------------------------------------------
   1. HTML ELEMENTS
------------------------------------------------------------ */

const loginForm = document.getElementById("loginForm");
const emailInput = document.getElementById("email");
const passwordInput = document.getElementById("password");
const rememberMe = document.getElementById("rememberMe");
const loginButton = document.getElementById("loginButton");
const loginMessage = document.getElementById("loginMessage");

/* ------------------------------------------------------------
   2. MESSAGE HELPER
------------------------------------------------------------ */

function showMessage(message, type = "info") {
  loginMessage.textContent = message;

  const colors = {
    success: "#32d583",
    error: "#ff6464",
    info: "#ffd700"
  };

  loginMessage.style.color = colors[type] || colors.info;
}

/* ------------------------------------------------------------
   3. LOADING BUTTON
------------------------------------------------------------ */

function setLoading(loading) {
  loginButton.disabled = loading;

  loginButton.textContent = loading
    ? "লগইন হচ্ছে..."
    : "★ লগইন করুন";
}

/* ------------------------------------------------------------
   4. FIREBASE ERROR MESSAGES
------------------------------------------------------------ */

function getErrorMessage(error) {
  const messages = {
    "auth/invalid-email":
      "সঠিক ইমেইল ঠিকানা লিখুন।",

    "auth/user-not-found":
      "এই ইমেইলে কোনো অ্যাকাউন্ট পাওয়া যায়নি।",

    "auth/wrong-password":
      "পাসওয়ার্ড সঠিক নয়।",

    "auth/invalid-credential":
      "ইমেইল অথবা পাসওয়ার্ড সঠিক নয়।",

    "auth/too-many-requests":
      "অনেকবার চেষ্টা করেছেন। কিছুক্ষণ পরে আবার চেষ্টা করুন।",

    "auth/network-request-failed":
      "ইন্টারনেট সংযোগ পরীক্ষা করুন।",

    "auth/user-disabled":
      "এই অ্যাকাউন্টটি নিষ্ক্রিয় করা হয়েছে।",

    "auth/operation-not-allowed":
      "Firebase Console-এ Email/Password Login চালু করুন।"
  };

  return messages[error.code] ||
    error.message ||
    "লগইন করা যায়নি। আবার চেষ্টা করুন।";
}

/* ------------------------------------------------------------
   5. LOGIN FORM SUBMISSION
------------------------------------------------------------ */

loginForm.addEventListener("submit", async (event) => {
  event.preventDefault();

  if (loginButton.disabled) return;

  try {
    setLoading(true);

    showMessage("Firebase সংযোগ প্রস্তুত হচ্ছে...", "info");

    await authPersistenceReady;

    const email = emailInput.value.trim().toLowerCase();
    const password = passwordInput.value;

    if (!email || !password) {
      throw new Error("ইমেইল ও পাসওয়ার্ড লিখুন।");
    }

    /* --------------------------------------------------------
       SET LOGIN PERSISTENCE
    -------------------------------------------------------- */

    const persistence = rememberMe.checked
      ? browserLocalPersistence
      : browserSessionPersistence;

    await setPersistence(auth, persistence);

    /* --------------------------------------------------------
       SIGN IN
    -------------------------------------------------------- */

    showMessage("অ্যাকাউন্ট যাচাই হচ্ছে...", "info");

    const credential = await signInWithEmailAndPassword(
      auth,
      email,
      password
    );

    const user = credential.user;

    /* --------------------------------------------------------
       EMAIL VERIFICATION CHECK
    -------------------------------------------------------- */

    await user.reload();

    if (!auth.currentUser.emailVerified) {
      try {
        await sendEmailVerification(auth.currentUser);

        showMessage(
          "আপনার ইমেইল এখনো ভেরিফাই হয়নি। নতুন ভেরিফিকেশন লিংক পাঠানো হয়েছে। Gmail Inbox বা Spam পরীক্ষা করুন।",
          "error"
        );

      } catch (verificationError) {
        showMessage(
          "ইমেইল ভেরিফাই হয়নি। কিছুক্ষণ পর আবার চেষ্টা করুন।",
          "error"
        );
      }

      await signOut(auth);
      return;
    }

    /* --------------------------------------------------------
       CHECK USER PROFILE
    -------------------------------------------------------- */

    showMessage("আপনার প্রোফাইল যাচাই হচ্ছে...", "info");

    const profileSnapshot = await get(
      ref(db, `users/${user.uid}`)
    );

    if (!profileSnapshot.exists()) {
      await signOut(auth);

      throw new Error(
        "আপনার প্রোফাইল ডেটা পাওয়া যায়নি। রেজিস্ট্রেশন সম্পন্ন হয়েছে কি না পরীক্ষা করুন।"
      );
    }

    const profile = profileSnapshot.val();

    if (profile.accountStatus === "suspended") {
      await signOut(auth);

      throw new Error(
        "আপনার অ্যাকাউন্ট সাময়িকভাবে স্থগিত রয়েছে।"
      );
    }

    /* --------------------------------------------------------
       SUCCESS
    -------------------------------------------------------- */

    showMessage(
      "লগইন সফল হয়েছে! AYNA BOOK-এ স্বাগতম।",
      "success"
    );

    loginForm.reset();

    setTimeout(() => {
      window.location.href = "./index.html";
    }, 1000);

  } catch (error) {
    console.error("AYNA BOOK Login Error:", error);

    showMessage(
      getErrorMessage(error),
      "error"
    );

  } finally {
    setLoading(false);
  }
});

/* ------------------------------------------------------------
   6. INITIAL STATUS
------------------------------------------------------------ */

authPersistenceReady
  .then(() => {
    console.log("AYNA BOOK Login Ready.");
  })
  .catch((error) => {
    console.error("AYNA BOOK Auth Error:", error);

    showMessage(
      "Firebase Authentication প্রস্তুত হয়নি।",
      "error"
    );
  });
