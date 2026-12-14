
/* ============================================================
   AYNA BOOK
   FILE: login.js
   PURPOSE: Secure Email/Password Login
   VERSION: 1.0
   ============================================================ */

import {
  auth,
  authReady,
  authPersistenceReady
} from "./firebase.js";

import {
  signInWithEmailAndPassword,
  signOut,
  sendEmailVerification,
  reload
} from "https://www.gstatic.com/firebasejs/13.5.0/firebase-auth.js";

/* ------------------------------------------------------------
   1. FIREBASE READY CHECK
   ------------------------------------------------------------ */

async function waitForAuth() {
  await Promise.all([
    authReady,
    authPersistenceReady
  ]);
}

/* ------------------------------------------------------------
   2. EMAIL VALIDATION
   ------------------------------------------------------------ */

function validateEmail(email) {
  const pattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  return pattern.test(email);
}

/* ------------------------------------------------------------
   3. LOGIN
   ------------------------------------------------------------ */

export async function loginWithEmail(email, password) {
  await waitForAuth();

  const cleanEmail = String(email || "")
    .trim()
    .toLowerCase();

  if (!validateEmail(cleanEmail)) {
    throw new Error("সঠিক ইমেইল ঠিকানা লিখুন।");
  }

  if (!password || password.length < 8) {
    throw new Error("সঠিক পাসওয়ার্ড লিখুন।");
  }

  try {
    const result = await signInWithEmailAndPassword(
      auth,
      cleanEmail,
      password
    );

    return {
      success: true,
      user: result.user,
      emailVerified: result.user.emailVerified
    };

  } catch (error) {
    console.error("AYNA BOOK login error:", error);

    const errorMessages = {
      "auth/invalid-email":
        "ইমেইল ঠিকানা সঠিক নয়।",

      "auth/invalid-credential":
        "ইমেইল অথবা পাসওয়ার্ড ভুল।",

      "auth/user-disabled":
        "এই অ্যাকাউন্টটি নিষ্ক্রিয় করা হয়েছে।",

      "auth/user-not-found":
        "এই ইমেইলে কোনো অ্যাকাউন্ট পাওয়া যায়নি।",

      "auth/wrong-password":
        "পাসওয়ার্ড সঠিক নয়।",

      "auth/too-many-requests":
        "অনেকবার চেষ্টা হয়েছে। পরে আবার চেষ্টা করুন।",

      "auth/network-request-failed":
        "ইন্টারনেট সংযোগ পরীক্ষা করুন।"
    };

    throw new Error(
      errorMessages[error.code] ||
      "লগইন ব্যর্থ হয়েছে। আবার চেষ্টা করুন।"
    );
  }
}

/* ------------------------------------------------------------
   4. LOGOUT
   ------------------------------------------------------------ */

export async function logoutUser() {
  await waitForAuth();

  try {
    await signOut(auth);

    return {
      success: true,
      message: "সফলভাবে লগআউট হয়েছে।"
    };

  } catch (error) {
    console.error("AYNA BOOK logout error:", error);

    throw new Error("লগআউট করা যায়নি।");
  }
}

/* ------------------------------------------------------------
   5. EMAIL VERIFICATION
   ------------------------------------------------------------ */

export async function resendVerificationEmail() {
  await waitForAuth();

  const user = auth.currentUser;

  if (!user) {
    throw new Error("প্রথমে লগইন করুন।");
  }

  if (user.emailVerified) {
    return {
      success: true,
      message: "আপনার ইমেইল ইতিমধ্যে যাচাই করা হয়েছে।"
    };
  }

  try {
    await sendEmailVerification(user);

    return {
      success: true,
      message: "যাচাইয়ের ইমেইল পাঠানো হয়েছে।"
    };

  } catch (error) {
    console.error("Verification error:", error);

    throw new Error(
      "যাচাইয়ের ইমেইল পাঠানো যায়নি।"
    );
  }
}

/* ------------------------------------------------------------
   6. REFRESH EMAIL VERIFICATION STATUS
   ------------------------------------------------------------ */

export async function refreshVerificationStatus() {
  await waitForAuth();

  const user = auth.currentUser;

  if (!user) {
    throw new Error("ব্যবহারকারী লগইন করেননি।");
  }

  await reload(user);

  return {
    success: true,
    emailVerified: auth.currentUser.emailVerified
  };
}

/* ------------------------------------------------------------
   7. CURRENT USER
   ------------------------------------------------------------ */

export async function getCurrentUser() {
  await waitForAuth();

  return auth.currentUser;
}

/* ============================================================
   END OF login.js
   ============================================================ */
