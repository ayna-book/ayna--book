
/* =========================================================
   AYNA BOOK
   LOGIN SYSTEM
   File: login.js
   Firebase SDK: 10.12.2
   ========================================================= */

import { auth } from "./firebase-init.js";

import {
  signInWithEmailAndPassword,
  sendPasswordResetEmail,
  onAuthStateChanged,
  reload
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";


// =========================================================
// HTML ELEMENTS
// =========================================================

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


// =========================================================
// STATE
// =========================================================

let loginInProgress = false;

let resetInProgress = false;

let redirecting = false;


// =========================================================
// MESSAGE
// =========================================================

function showMessage(element, message, type = "error") {

  if (!element) return;

  element.textContent = message;

  element.classList.add("show");

  element.classList.remove(
    "error",
    "success",
    "info"
  );

  element.classList.add(type);

  if (aiMessage && element === loginMessage) {
    aiMessage.textContent = message;
  }
}


// =========================================================
// LOGIN BUTTON LOADING
// =========================================================

function setLoginLoading(loading) {

  if (!loginButton) return;

  loginButton.disabled = loading;

  loginButton.textContent = loading
    ? "⏳ লগইন হচ্ছে..."
    : "লগইন";
}


// =========================================================
// RESET BUTTON LOADING
// =========================================================

function setResetLoading(loading) {

  if (!resetButton) return;

  resetButton.disabled = loading;

  resetButton.textContent = loading
    ? "⏳ পাঠানো হচ্ছে..."
    : "পাসওয়ার্ড রিসেট লিংক পাঠান";
}


// =========================================================
// NORMALIZE EMAIL
// =========================================================

function normalizeEmail(value) {

  return String(value || "")
    .trim()
    .toLowerCase();
}


// =========================================================
// EMAIL VALIDATION
// =========================================================

function isValidEmail(email) {

  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/
    .test(email);
}


// =========================================================
// LOGIN ERROR MESSAGE
// =========================================================

function getLoginErrorMessage(error) {

  if (!error) {
    return "লগইন করা যায়নি। আবার চেষ্টা করুন।";
  }

  console.error(
    "AYNA BOOK Login Error:",
    error.code,
    error.message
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

  return messages[error.code] ||
    "লগইন করা যায়নি। ইমেইল ও পাসওয়ার্ড পরীক্ষা করে আবার চেষ্টা করুন।";
}


// =========================================================
// RESET ERROR MESSAGE
// =========================================================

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


// =========================================================
// REDIRECT USER
// =========================================================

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


// =========================================================
// LOGIN FORM
// =========================================================

if (loginForm) {

  loginForm.addEventListener(
    "submit",
    async function (event) {

      event.preventDefault();

      if (loginInProgress || redirecting) {
        return;
      }

      const email = normalizeEmail(
        emailInput?.value
      );

      const password = String(
        passwordInput?.value || ""
      );


      // -----------------------------------------------------
      // EMPTY VALIDATION
      // -----------------------------------------------------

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


      // -----------------------------------------------------
      // EMAIL VALIDATION
      // -----------------------------------------------------

      if (!isValidEmail(email)) {

        showMessage(
          loginMessage,
          "সঠিক ইমেইল ঠিকানা লিখুন। যেমন: example@gmail.com",
          "error"
        );

        emailInput?.focus();

        return;
      }


      // -----------------------------------------------------
      // LOGIN START
      // -----------------------------------------------------

      loginInProgress = true;

      setLoginLoading(true);

      showMessage(
        loginMessage,
        "আপনার AYNA BOOK অ্যাকাউন্ট যাচাই করা হচ্ছে...",
        "info"
      );


      try {

        // ---------------------------------------------------
        // FIREBASE LOGIN
        // ---------------------------------------------------

        const result =
          await signInWithEmailAndPassword(
            auth,
            email,
            password
          );


        if (!result.user) {

          throw new Error(
            "USER_NOT_FOUND"
          );
        }


        // ---------------------------------------------------
        // REFRESH USER
        // ---------------------------------------------------

        await reload(result.user);

        const currentUser = auth.currentUser;


        if (!currentUser) {

          throw new Error(
            "LOGIN_USER_NOT_FOUND"
          );
        }


        // ---------------------------------------------------
        // EMAIL VERIFICATION
        // ---------------------------------------------------

        if (!currentUser.emailVerified) {

          showMessage(
            loginMessage,
            "আপনার ইমেইল এখনো ভেরিফাই হয়নি। Verification পেজে যান।",
            "info"
          );

          redirecting = true;

          window.location.replace(
            "./verify-email.html"
          );

          return;
        }


        // ---------------------------------------------------
        // LOGIN SUCCESS
        // ---------------------------------------------------

        showMessage(
          loginMessage,
          "লগইন সফল হয়েছে। AYNA BOOK-এ স্বাগতম!",
          "success"
        );

        redirectUser(currentUser);


      } catch (error) {

        console.error(
          "AYNA BOOK Login Failed:",
          error
        );

        showMessage(
          loginMessage,
          getLoginErrorMessage(error),
          "error"
        );

        loginInProgress = false;

        setLoginLoading(false);

        passwordInput?.focus();
      }

    },
    false
  );
}


// =========================================================
// PASSWORD RESET
// =========================================================

if (resetButton) {

  resetButton.addEventListener(
    "click",
    async function () {

      if (resetInProgress) return;

      const email = normalizeEmail(
        resetEmailInput?.value
      );


      // ---------------------------------------------------
      // EMPTY EMAIL
      // ---------------------------------------------------

      if (!email) {

        showMessage(
          resetMessage,
          "প্রথমে আপনার ইমেইল ঠিকানা লিখুন।",
          "error"
        );

        resetEmailInput?.focus();

        return;
      }


      // ---------------------------------------------------
      // EMAIL VALIDATION
      // ---------------------------------------------------

      if (!isValidEmail(email)) {

        showMessage(
          resetMessage,
          "সঠিক ইমেইল ঠিকানা লিখুন।",
          "error"
        );

        resetEmailInput?.focus();

        return;
      }


      // ---------------------------------------------------
      // RESET START
      // ---------------------------------------------------

      resetInProgress = true;

      setResetLoading(true);

      showMessage(
        resetMessage,
        "পাসওয়ার্ড রিসেট লিংক পাঠানো হচ্ছে...",
        "info"
      );


      try {

        // -------------------------------------------------
        // SEND RESET EMAIL
        // -------------------------------------------------

        await sendPasswordResetEmail(
          auth,
          email
        );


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

    }
  );
}


// =========================================================
// AUTH STATE CHECK
// =========================================================

onAuthStateChanged(
  auth,
  async function (user) {

    if (!user) return;

    if (loginInProgress || redirecting) {
      return;
    }

    try {

      await reload(user);

      const currentUser =
        auth.currentUser || user;

      if (currentUser) {

        redirectUser(currentUser);
      }

    } catch (error) {

      console.error(
        "AYNA BOOK Auth State Error:",
        error
      );
    }

  }
);


// =========================================================
// EMAIL INPUT NORMALIZATION
// =========================================================

if (emailInput) {

  emailInput.addEventListener(
    "blur",
    function () {

      emailInput.value =
        normalizeEmail(emailInput.value);

    }
  );
}


// =========================================================
// RESET EMAIL NORMALIZATION
// =========================================================

if (resetEmailInput) {

  resetEmailInput.addEventListener(
    "blur",
    function () {

      resetEmailInput.value =
        normalizeEmail(resetEmailInput.value);

    }
  );
}


// =========================================================
// PASSWORD ENTER KEY SUPPORT
// =========================================================

if (passwordInput) {

  passwordInput.addEventListener(
    "keydown",
    function (event) {

      if (event.key === "Enter") {

        event.preventDefault();

        loginForm?.requestSubmit();
      }

    }
  );
}


// =========================================================
// START
// =========================================================

console.log(
  "AYNA BOOK Login System loaded successfully."
);
