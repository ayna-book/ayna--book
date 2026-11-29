
import { auth } from "./firebase-init.js";

import {
  signInWithEmailAndPassword,
  sendPasswordResetEmail,
  onAuthStateChanged,
  reload
} from "https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js";

const $ = (id) => document.getElementById(id);

const loginForm = $("loginForm");
const emailInput = $("loginEmail");
const passwordInput = $("loginPassword");
const loginButton = $("loginButton");
const loginMessage = $("loginMessage");

const resetEmailInput = $("resetEmail");
const resetButton = $("resetPasswordButton");
const resetMessage = $("resetMessage");

let loginInProgress = false;
let redirecting = false;

// Show message
function showMessage(element, message, type = "error") {
  if (!element) return;

  element.textContent = message;
  element.classList.add("show");
  element.classList.remove("error", "success", "info");
  element.classList.add(type);
}

// Button loading
function setLoading(loading) {
  if (!loginButton) return;

  loginButton.disabled = loading;
  loginButton.textContent = loading ? "লগইন হচ্ছে..." : "লগইন";
}

// Redirect after login
function redirectUser(user) {
  if (!user || redirecting) return;

  redirecting = true;

  if (user.emailVerified) {
    window.location.replace("./profile.html");
  } else {
    window.location.replace("./verify-email.html");
  }
}

// Login
if (loginForm) {
  loginForm.addEventListener("submit", async (event) => {
    event.preventDefault();

    if (loginInProgress) return;

    const email = emailInput?.value.trim().toLowerCase() || "";
    const password = passwordInput?.value || "";

    if (!email || !password) {
      showMessage(
        loginMessage,
        "ইমেইল ও পাসওয়ার্ড লিখুন।",
        "error"
      );
      return;
    }

    if (!emailInput.checkValidity()) {
      showMessage(
        loginMessage,
        "সঠিক ইমেইল ঠিকানা লিখুন।",
        "error"
      );
      return;
    }

    loginInProgress = true;
    setLoading(true);

    showMessage(
      loginMessage,
      "আপনার অ্যাকাউন্ট যাচাই করা হচ্ছে...",
      "info"
    );

    try {
      const result = await signInWithEmailAndPassword(
        auth,
        email,
        password
      );

      await reload(result.user);

      const currentUser = auth.currentUser;

      if (!currentUser) {
        throw new Error("লগইন সম্পন্ন হয়নি। আবার চেষ্টা করুন।");
      }

      if (currentUser.emailVerified) {
        showMessage(
          loginMessage,
          "লগইন সফল হয়েছে। AYNA BOOK-এ স্বাগতম!",
          "success"
        );

        redirectUser(currentUser);

      } else {
        showMessage(
          loginMessage,
          "আপনার ইমেইল এখনো যাচাই করা হয়নি। ইমেইল যাচাই করুন।",
          "error"
        );

        window.location.replace("./verify-email.html");
      }

    } catch (error) {
      console.error("AYNA Login Error:", error);

      const messages = {
        "auth/invalid-email":
          "সঠিক ইমেইল ঠিকানা লিখুন।",

        "auth/user-not-found":
          "এই ইমেইলে কোনো অ্যাকাউন্ট পাওয়া যায়নি।",

        "auth/wrong-password":
          "আপনার পাসওয়ার্ড সঠিক নয়।",

        "auth/invalid-credential":
          "ইমেইল অথবা পাসওয়ার্ড সঠিক নয়।",

        "auth/too-many-requests":
          "অনেকবার চেষ্টা হয়েছে। কিছুক্ষণ পর আবার চেষ্টা করুন।",

        "auth/network-request-failed":
          "ইন্টারনেট সংযোগ পরীক্ষা করুন।",

        "auth/user-disabled":
          "এই অ্যাকাউন্টটি বন্ধ রয়েছে।",

        "auth/operation-not-allowed":
          "Firebase-এ Email/Password Login চালু নেই।"
      };

      showMessage(
        loginMessage,
        messages[error.code] ||
        "লগইন করা যায়নি। আবার চেষ্টা করুন।",
        "error"
      );

      loginInProgress = false;
      setLoading(false);
    }
  });
}

// Password reset
if (resetButton) {
  resetButton.addEventListener("click", async () => {
    const email =
      resetEmailInput?.value.trim().toLowerCase() || "";

    if (!email) {
      showMessage(
        resetMessage,
        "প্রথমে আপনার ইমেইল লিখুন।",
        "error"
      );
      return;
    }

    if (!resetEmailInput.checkValidity()) {
      showMessage(
        resetMessage,
        "সঠিক ইমেইল ঠিকানা লিখুন।",
        "error"
      );
      return;
    }

    resetButton.disabled = true;
    resetButton.textContent = "পাঠানো হচ্ছে...";

    showMessage(
      resetMessage,
      "রিসেট লিংক পাঠানো হচ্ছে...",
      "info"
    );

    try {
      await sendPasswordResetEmail(auth, email);

      showMessage(
        resetMessage,
        "পাসওয়ার্ড রিসেট লিংক আপনার ইমেইলে পাঠানো হয়েছে। Gmail Inbox ও Spam ফোল্ডার দেখুন।",
        "success"
      );

    } catch (error) {
      console.error("Password Reset Error:", error);

      const message =
        error.code === "auth/user-not-found"
          ? "এই ইমেইলে অ্যাকাউন্ট পাওয়া যায়নি।"
          : error.code === "auth/network-request-failed"
          ? "ইন্টারনেট সংযোগ পরীক্ষা করুন।"
          : "রিসেট লিংক পাঠানো যায়নি। আবার চেষ্টা করুন।";

      showMessage(resetMessage, message, "error");

    } finally {
      resetButton.disabled = false;
      resetButton.textContent = "পাসওয়ার্ড রিসেট লিংক পাঠান";
    }
  });
}

// Already logged-in user
onAuthStateChanged(auth, async (user) => {
  if (!user || loginInProgress || redirecting) return;

  try {
    await reload(user);
    redirectUser(auth.currentUser || user);

  } catch (error) {
    console.error("Authentication Check Error:", error);
  }
});

// Show / Hide password
const togglePassword = $("togglePassword");

if (togglePassword && passwordInput) {
  togglePassword.addEventListener("click", () => {
    const show = passwordInput.type === "password";

    passwordInput.type = show ? "text" : "password";
    togglePassword.textContent = show ? "লুকান" : "দেখুন";
  });
}

console.log("AYNA BOOK Login System Loaded");
