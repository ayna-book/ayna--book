
/* =========================================================
   AYNA BOOK — LOGIN SYSTEM
   File: login.js
   Firebase SDK: 10.12.2
   Works with: login.html and firebase-init.js
   ========================================================= */

import { auth, authReady } from "./firebase-init.js";

import {
  signInWithEmailAndPassword,
  sendPasswordResetEmail,
  onAuthStateChanged,
  reload
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";

/* ================= HTML ELEMENTS ================= */

const $ = (id) => document.getElementById(id);

const loginForm = $("loginForm");
const emailInput = $("loginEmail");
const passwordInput = $("loginPassword");
const loginButton = $("loginButton");
const loginMessage = $("loginMessage");

const resetEmailInput = $("resetEmail");
const resetButton = $("resetPasswordButton");
const resetMessage = $("resetMessage");

const aiMessage = $("aiMessage");

/* ================= STATE ================= */

let loginInProgress = false;
let resetInProgress = false;
let redirecting = false;

/* ================= MESSAGE ================= */

function showMessage(element, message, type = "error") {
  if (!element) return;

  element.textContent = message;

  element.classList.add("show");
  element.classList.remove("error", "success", "info");
  element.classList.add(type);

  element.setAttribute("role", "status");
  element.setAttribute("aria-live", "polite");

  if (aiMessage && element === loginMessage) {
    aiMessage.textContent = message;
  }
}

/* ================= LOGIN LOADING ================= */

function setLoginLoading(loading) {
  if (!loginButton) return;

  loginButton.disabled = loading;

  loginButton.textContent = loading
    ? "⏳ লগইন হচ্ছে..."
    : "লগইন";
}

/* ================= RESET LOADING ================= */

function setResetLoading(loading) {
  if (!resetButton) return;

  resetButton.disabled = loading;

  resetButton.textContent = loading
    ? "⏳ পাঠানো হচ্ছে..."
    : "পাসওয়ার্ড রিসেট লিংক পাঠান";
}

/* ================= EMAIL NORMALIZATION ================= */

function normalizeEmail(value) {
  return String(value || "")
    .trim()
    .toLowerCase();
}

/* ================= EMAIL VALIDATION ================= */

function isValidEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

/* ================= LOGIN ERROR ================= */

function getLoginErrorMessage(error) {
  console.error(
    "AYNA BOOK Login Error:",
    error?.code,
    error?.message
  );

  const messages = {
    "auth/invalid-email":
      "আপনার ইমেইল ঠিকানা সঠিক নয়।",

    "auth/user-not-found":
      "এই ইমেইলে কোনো অ্যাকাউন্ট পাওয়া যায়নি।",

    "auth/wrong-password":
      "আপনার পাসওয়ার্ড সঠিক নয়।",

    "auth/invalid-credential":
      "ইমেইল অথবা পাসওয়ার্ড সঠিক নয়।",

    "auth/too-many-requests":
      "অনেকবার চেষ্টা হয়েছে। কিছুক্ষণ পরে আবার চেষ্টা করুন।",

    "auth/network-request-failed":
      "ইন্টারনেট সংযোগ পরীক্ষা করুন।",

    "auth/user-disabled":
      "এই অ্যাকাউন্টটি সাময়িকভাবে বন্ধ রয়েছে।",

    "auth/operation-not-allowed":
      "Firebase Console-এ Email/Password Login চালু করুন।",

    "auth/api-key-not-valid":
      "Firebase API Key সঠিক নয়। Firebase Configuration পরীক্ষা করুন।",

    "auth/internal-error":
      "Firebase-এর অভ্যন্তরীণ সমস্যা হয়েছে। আবার চেষ্টা করুন।"
  };

  return messages[error?.code] ||
    "লগইন করা যায়নি। ইমেইল ও পাসওয়ার্ড পরীক্ষা করে আবার চেষ্টা করুন।";
}

/* ================= RESET ERROR ================= */

function getResetErrorMessage(error) {
  console.error(
    "AYNA BOOK Password Reset Error:",
    error?.code,
    error?.message
  );

  const messages = {
    "auth/invalid-email":
      "ইমেইল ঠিকানাটি সঠিক নয়।",

    "auth/user-not-found":
      "এই ইমেইলে অ্যাকাউন্ট পাওয়া যায়নি।",

    "auth/network-request-failed":
      "ইন্টারনেট সংযোগ পরীক্ষা করুন।",

    "auth/too-many-requests":
      "অনেকবার চেষ্টা হয়েছে। কিছুক্ষণ পরে আবার চেষ্টা করুন।",

    "auth/operation-not-allowed":
      "Firebase-এ Password Reset সুবিধা চালু নেই।",

    "auth/api-key-not-valid":
      "Firebase API Key পরীক্ষা করুন।"
  };

  return messages[error?.code] ||
    "পাসওয়ার্ড রিসেট লিংক পাঠানো যায়নি। আবার চেষ্টা করুন।";
}

/* ================= REDIRECT ================= */

function redirectUser(user) {
  if (!user || redirecting) return;

  redirecting = true;

  if (user.emailVerified) {
    showMessage(
      loginMessage,
      "লগইন সফল হয়েছে। AYNA BOOK-এ স্বাগতম!",
      "success"
    );

    window.location.replace("./profile.html");

  } else {
    showMessage(
      loginMessage,
      "আপনার ইমেইল এখনো ভেরিফাই হয়নি। Verification সম্পন্ন করুন।",
      "info"
    );

    window.location.replace("./verify-email.html");
  }
}

/* ================= LOGIN FORM ================= */

if (loginForm) {
  loginForm.addEventListener("submit", async (event) => {
    event.preventDefault();

    if (loginInProgress || redirecting) return;

    const email = normalizeEmail(emailInput?.value);
    const password = String(passwordInput?.value || "");

    if (!email || !password) {
      showMessage(
        loginMessage,
        "আপনার Gmail এবং Password লিখুন।",
        "error"
      );

      if (!email) {
        emailInput?.focus();
      } else {
        passwordInput?.focus();
      }

      return;
    }

    if (!isValidEmail(email)) {
      showMessage(
        loginMessage,
        "সঠিক ইমেইল ঠিকানা লিখুন। যেমন: example@gmail.com",
        "error"
      );

      emailInput?.focus();
      return;
    }

    loginInProgress = true;
    setLoginLoading(true);

    showMessage(
      loginMessage,
      "আপনার AYNA BOOK অ্যাকাউন্ট যাচাই করা হচ্ছে...",
      "info"
    );

    try {
      await authReady;

      const result = await signInWithEmailAndPassword(
        auth,
        email,
        password
      );

      if (!result.user) {
        throw new Error("USER_NOT_FOUND");
      }

      await reload(result.user);

      const currentUser = auth.currentUser;

      if (!currentUser) {
        throw new Error("LOGIN_USER_NOT_FOUND");
      }

      if (!currentUser.emailVerified) {
        showMessage(
          loginMessage,
          "আপনার ইমেইল এখনো ভেরিফাই হয়নি। Verification পেজে যাচ্ছেন...",
          "info"
        );

        redirecting = true;

        window.location.replace("./verify-email.html");
        return;
      }

      showMessage(
        loginMessage,
        "লগইন সফল হয়েছে। AYNA BOOK-এ স্বাগতম!",
        "success"
      );

      redirecting = true;

      window.location.replace("./profile.html");

    } catch (error) {
      console.error("AYNA BOOK Login Failed:", error);

      showMessage(
        loginMessage,
        getLoginErrorMessage(error),
        "error"
      );

      loginInProgress = false;
      setLoginLoading(false);

      passwordInput?.focus();
    }
  });
} else {
  console.error("AYNA BOOK: loginForm পাওয়া যায়নি।");
}

/* ================= PASSWORD RESET ================= */

if (resetButton) {
  resetButton.addEventListener("click", async () => {
    if (resetInProgress) return;

    const email = normalizeEmail(resetEmailInput?.value);

    if (!email) {
      showMessage(
        resetMessage,
        "প্রথমে আপনার ইমেইল ঠিকানা লিখুন।",
        "error"
      );

      resetEmailInput?.focus();
      return;
    }

    if (!isValidEmail(email)) {
      showMessage(
        resetMessage,
        "সঠিক ইমেইল ঠিকানা লিখুন।",
        "error"
      );

      resetEmailInput?.focus();
      return;
    }

    resetInProgress = true;
    setResetLoading(true);

    showMessage(
      resetMessage,
      "পাসওয়ার্ড রিসেট লিংক পাঠানো হচ্ছে...",
      "info"
    );

    try {
      await authReady;

      await sendPasswordResetEmail(auth, email);

      showMessage(
        resetMessage,
        "পাসওয়ার্ড রিসেট লিংক আপনার ইমেইলে পাঠানো হয়েছে। Gmail Inbox ও Spam ফোল্ডার দেখুন।",
        "success"
      );

    } catch (error) {
      showMessage(
        resetMessage,
        getResetErrorMessage(error),
        "error"
      );

    } finally {
      resetInProgress = false;
      setResetLoading(false);
    }
  });
}

/* ================= AUTH STATE CHECK ================= */

onAuthStateChanged(auth, async (user) => {
  if (!user) return;

  if (loginInProgress || redirecting) return;

  try {
    await authReady;
    await reload(user);

    const currentUser = auth.currentUser || user;

    if (currentUser) {
      redirectUser(currentUser);
    }

  } catch (error) {
    console.error("AYNA BOOK Auth State Error:", error);
  }
});

/* ================= EMAIL INPUT ================= */

if (emailInput) {
  emailInput.addEventListener("blur", () => {
    emailInput.value = normalizeEmail(emailInput.value);
  });
}

/* ================= RESET EMAIL INPUT ================= */

if (resetEmailInput) {
  resetEmailInput.addEventListener("blur", () => {
    resetEmailInput.value = normalizeEmail(resetEmailInput.value);
  });
}

/* ================= ENTER KEY ================= */

if (passwordInput) {
  passwordInput.addEventListener("keydown", (event) => {
    if (event.key === "Enter") {
      event.preventDefault();
      loginForm?.requestSubmit();
    }
  });
}

/* ================= START ================= */

console.log("AYNA BOOK Login System loaded successfully.");
