
/* =====================================================
   AYNA BOOK — LOGIN SYSTEM
   FILE: login.js
   FIREBASE SDK: 13.5.0
   ===================================================== */

import { auth } from "./firebase.js";

import {
  signInWithEmailAndPassword,
  onAuthStateChanged,
  setPersistence,
  browserLocalPersistence,
  signOut
} from "https://www.gstatic.com/firebasejs/13.5.0/firebase-auth.js";

// HTML ELEMENTS
const loginForm = document.getElementById("loginForm");
const emailInput = document.getElementById("loginEmail");
const passwordInput = document.getElementById("loginPassword");
const loginButton = document.getElementById("loginSubmit");
const messageBox = document.getElementById("loginMessage");
const togglePassword = document.getElementById("togglePassword");

// MESSAGE SYSTEM
function showMessage(message, type = "info") {
  if (!messageBox) return;

  messageBox.textContent = message;
  messageBox.className = type;
}

// BUTTON LOADING
function setLoading(loading) {
  if (!loginButton) return;

  loginButton.disabled = loading;
  loginButton.textContent = loading
    ? "লগইন হচ্ছে..."
    : "LOGIN";
}

// EMAIL VALIDATION
function validEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

// PASSWORD VISIBILITY
if (togglePassword && passwordInput) {
  togglePassword.addEventListener("click", () => {
    const isPassword = passwordInput.type === "password";

    passwordInput.type = isPassword
      ? "text"
      : "password";

    togglePassword.textContent = isPassword
      ? "Hide"
      : "Show";
  });
}

// ALREADY LOGGED IN
onAuthStateChanged(auth, (user) => {
  if (user) {
    window.location.replace("./index.html");
  }
});

// LOGIN SUBMISSION
if (loginForm) {
  loginForm.addEventListener("submit", async (event) => {
    event.preventDefault();

    const email = emailInput?.value.trim().toLowerCase();
    const password = passwordInput?.value;

    showMessage("");

    // CHECK EMAIL
    if (!email || !validEmail(email)) {
      showMessage("সঠিক ইমেইল ঠিকানা লিখুন।", "error");
      emailInput?.focus();
      return;
    }

    // CHECK PASSWORD
    if (!password || password.length < 8) {
      showMessage("সঠিক পাসওয়ার্ড লিখুন।", "error");
      passwordInput?.focus();
      return;
    }

    setLoading(true);

    try {
      // SAVE LOGIN SESSION
      await setPersistence(auth, browserLocalPersistence);

      // FIREBASE LOGIN
      const result = await signInWithEmailAndPassword(
        auth,
        email,
        password
      );

      if (result.user) {
        showMessage(
          "অভিনন্দন! AYNA BOOK-এ লগইন সফল হয়েছে।",
          "success"
        );

        window.location.replace("./index.html");
      }

    } catch (error) {
      console.error("AYNA BOOK LOGIN ERROR:", error);

      let message = "লগইন করা যায়নি। আবার চেষ্টা করুন।";

      switch (error.code) {
        case "auth/invalid-email":
          message = "ইমেইল ঠিকানা সঠিক নয়।";
          break;

        case "auth/user-not-found":
          message = "এই ইমেইলে কোনো অ্যাকাউন্ট পাওয়া যায়নি।";
          break;

        case "auth/wrong-password":
        case "auth/invalid-credential":
          message = "ইমেইল অথবা পাসওয়ার্ড সঠিক নয়।";
          break;

        case "auth/user-disabled":
          message = "এই অ্যাকাউন্টটি সাময়িকভাবে বন্ধ আছে।";
          break;

        case "auth/too-many-requests":
          message = "অনেকবার চেষ্টা হয়েছে। কিছুক্ষণ পর আবার চেষ্টা করুন।";
          break;

        case "auth/network-request-failed":
          message = "ইন্টারনেট সংযোগ পরীক্ষা করুন।";
          break;

        case "auth/operation-not-allowed":
          message = "Firebase Console-এ Email/Password Login চালু করুন।";
          break;
      }

      showMessage(message, "error");

    } finally {
      setLoading(false);
    }
  });
}

// FORGOT PASSWORD HELPER
export async function logoutAYNA() {
  try {
    await signOut(auth);
    window.location.replace("./login.html");
  } catch (error) {
    console.error("Logout error:", error);
  }
}
