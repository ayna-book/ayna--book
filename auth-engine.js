
/* =========================================================
   AYNA BOOK — AUTHENTICATION ENGINE
   Version: 3.1.0
   Firebase SDK: 13.5.0
========================================================= */

import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut,
  onAuthStateChanged,
  sendEmailVerification,
  sendPasswordResetEmail,
  updateProfile,
  reload
} from "https://www.gstatic.com/firebasejs/13.5.0/firebase-auth.js";

/* 1. ERROR MESSAGES */

function getAuthError(error) {
  const messages = {
    "auth/email-already-in-use": "এই Email দিয়ে অ্যাকাউন্ট রয়েছে।",
    "auth/invalid-email": "সঠিক Email Address লিখুন।",
    "auth/weak-password": "Password আরও শক্তিশালী করুন।",
    "auth/invalid-credential": "Email অথবা Password সঠিক নয়।",
    "auth/user-not-found": "এই Email দিয়ে অ্যাকাউন্ট পাওয়া যায়নি।",
    "auth/wrong-password": "Password সঠিক নয়।",
    "auth/user-disabled": "এই অ্যাকাউন্টটি বন্ধ রয়েছে।",
    "auth/too-many-requests": "অনেকবার চেষ্টা হয়েছে। পরে আবার চেষ্টা করুন।",
    "auth/network-request-failed": "ইন্টারনেট সংযোগ পরীক্ষা করুন।",
    "auth/operation-not-allowed": "Firebase Console-এ Email/Password Login চালু করুন।",
    "auth/requires-recent-login": "এই কাজের জন্য আবার Login করতে হবে।",
    "auth/invalid-action-code": "Verification Code সঠিক নয় অথবা মেয়াদ শেষ হয়েছে।"
  };

  return {
    code: error?.code || "auth/unknown",
    message: messages[error?.code] ||
      error?.message ||
      "Authentication সম্পন্ন হয়নি। আবার চেষ্টা করুন।"
  };
}

/* 2. VALIDATION */

function normalizeEmail(email) {
  return String(email ?? "").trim().toLowerCase();
}

function validateEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

function validatePassword(password) {
  return typeof password === "string" &&
    password.length >= 8 &&
    password.length <= 50;
}

function validateName(name) {
  const value = String(name ?? "")
    .trim()
    .replace(/\s+/g, " ");

  return value.length >= 2 && value.length <= 80
    ? value
    : null;
}

/* 3. SAFE USER OBJECT */

function publicUser(user) {
  if (!user) return null;

  return Object.freeze({
    uid: user.uid,
    email: user.email || null,
    displayName: user.displayName || null,
    photoURL: user.photoURL || null,
    emailVerified: Boolean(user.emailVerified),
    isAnonymous: Boolean(user.isAnonymous)
  });
}

/* 4. CREATE AUTH ENGINE */

export function createAynaAuthEngine({
  auth,
  language = "bn"
} = {}) {
  if (!auth) {
    throw new Error("AYNA Auth: Firebase Auth instance is required.");
  }

  auth.languageCode = language;

  let initialized = false;

  /* 5. INITIALIZE
     Persistence is handled only by firebase.js.
  */

  async function initialize() {
    if (initialized) return true;

    initialized = true;
    console.info("[AYNA AUTH] Engine initialized.");

    return true;
  }

  /* 6. REGISTER */

  async function register({
    email,
    password,
    displayName
  } = {}) {
    await initialize();

    const cleanEmail = normalizeEmail(email);
    const cleanName = validateName(displayName);

    if (!validateEmail(cleanEmail)) {
      throw new Error("সঠিক Email Address লিখুন।");
    }

    if (!validatePassword(password)) {
      throw new Error("Password ৮ থেকে ৫০ অক্ষরের মধ্যে হতে হবে।");
    }

    if (!cleanName) {
      throw new Error("নাম ২ থেকে ৮০ অক্ষরের মধ্যে লিখুন।");
    }

    try {
      const credential = await createUserWithEmailAndPassword(
        auth,
        cleanEmail,
        password
      );

      await updateProfile(credential.user, {
        displayName: cleanName
      });

      let verificationSent = false;

      try {
        await sendEmailVerification(credential.user);
        verificationSent = true;
      } catch (error) {
        console.error("[AYNA AUTH] Verification email failed:", error);
      }

      return {
        success: true,
        user: publicUser(credential.user),
        verificationSent
      };
    } catch (error) {
      const result = getAuthError(error);
      console.error("[AYNA AUTH] Registration failed:", error);
      throw new Error(result.message);
    }
  }

  /* 7. LOGIN */

  async function login({ email, password } = {}) {
    await initialize();

    const cleanEmail = normalizeEmail(email);

    if (!validateEmail(cleanEmail)) {
      throw new Error("সঠিক Email Address লিখুন।");
    }

    if (!validatePassword(password)) {
      throw new Error("Password সঠিকভাবে লিখুন।");
    }

    try {
      const credential = await signInWithEmailAndPassword(
        auth,
        cleanEmail,
        password
      );

      return {
        success: true,
        user: publicUser(credential.user)
      };
    } catch (error) {
      const result = getAuthError(error);
      console.error("[AYNA AUTH] Login failed:", error);
      throw new Error(result.message);
    }
  }

  /* 8. LOGOUT */

  async function logout() {
    try {
      await signOut(auth);
      return {
        success: true,
        message: "Logout successful."
      };
    } catch (error) {
      const result = getAuthError(error);
      throw new Error(result.message);
    }
  }

  /* 9. EMAIL VERIFICATION */

  async function sendVerification() {
    const user = auth.currentUser;

    if (!user) throw new Error("আগে Login করুন।");

    if (user.emailVerified) {
      return {
        success: true,
        alreadyVerified: true,
        message: "Email ইতিমধ্যে Verified হয়েছে।"
      };
    }

    try {
      await sendEmailVerification(user);

      return {
        success: true,
        message: "Verification email পাঠানো হয়েছে।"
      };
    } catch (error) {
      const result = getAuthError(error);
      throw new Error(result.message);
    }
  }

  /* 10. PASSWORD RESET */

  async function resetPassword(email) {
    const cleanEmail = normalizeEmail(email);

    if (!validateEmail(cleanEmail)) {
      throw new Error("সঠিক Email Address লিখুন।");
    }

    try {
      await sendPasswordResetEmail(auth, cleanEmail);

      return {
        success: true,
        message: "Password reset email পাঠানো হয়েছে।"
      };
    } catch (error) {
      const result = getAuthError(error);
      throw new Error(result.message);
    }
  }

  /* 11. REFRESH USER */

  async function refreshUser() {
    const user = auth.currentUser;

    if (!user) return null;

    try {
      await reload(user);
      return publicUser(auth.currentUser);
    } catch (error) {
      const result = getAuthError(error);
      throw new Error(result.message);
    }
  }

  /* 12. CURRENT USER */

  function getCurrentUser() {
    return publicUser(auth.currentUser);
  }

  /* 13. AUTH OBSERVER */

  function observeAuth(callback, onError) {
    if (typeof callback !== "function") {
      throw new TypeError("Auth callback must be a function.");
    }

    return onAuthStateChanged(
      auth,
      user => callback(publicUser(user)),
      error => {
        if (typeof onError === "function") {
          onError(getAuthError(error));
        } else {
          console.error("[AYNA AUTH] Observer error:", error);
        }
      }
    );
  }

  /* 14. CORE ADAPTER */

  const adapter = Object.freeze({
    onAuthStateChanged(next, error) {
      return onAuthStateChanged(auth, next, error);
    }
  });

  /* 15. PUBLIC API */

  return Object.freeze({
    initialize,
    register,
    login,
    logout,
    sendVerification,
    resetPassword,
    refreshUser,
    getCurrentUser,
    observeAuth,
    adapter
  });
}

/* END AUTH ENGINE */
