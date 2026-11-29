
import { auth } from "./firebase-init.js";

import {
  signInWithEmailAndPassword,
  sendPasswordResetEmail,
  onAuthStateChanged,
  reload,
  signOut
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

function showMessage(element, message, success = false) {
  if (!element) return;

  element.textContent = message;
  element.style.color = success ? "#39d98a" : "#ff7777";
}

function setLoading(loading) {
  if (!loginButton) return;

  loginButton.disabled = loading;
  loginButton.textContent = loading ? "Logging in..." : "Login";
}

function redirectUser(user) {
  if (!user || redirecting) return;

  redirecting = true;

  if (user.emailVerified) {
    window.location.replace("./profile.html");
  } else {
    window.location.replace("./verify-email.html");
  }
}

// Login form
loginForm?.addEventListener("submit", async (event) => {
  event.preventDefault();

  if (loginInProgress) return;

  const email = emailInput?.value.trim().toLowerCase() || "";
  const password = passwordInput?.value || "";

  if (!email || !password) {
    showMessage(loginMessage, "ইমেইল ও পাসওয়ার্ড লিখুন।");
    return;
  }

  loginInProgress = true;
  setLoading(true);
  showMessage(loginMessage, "লগইন হচ্ছে...", true);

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
      showMessage(loginMessage, "লগইন সফল হয়েছে।", true);
      redirectUser(currentUser);
    } else {
      showMessage(
        loginMessage,
        "আপনার ইমেইল যাচাই করা হয়নি। যাচাই করুন।"
      );

      window.location.replace("./verify-email.html");
    }

  } catch (error) {
    console.error("Login error:", error);

    const messages = {
      "auth/invalid-email": "সঠিক ইমেইল ঠিকানা লিখুন।",
      "auth/user-not-found": "এই ইমেইলে কোনো অ্যাকাউন্ট পাওয়া যায়নি।",
      "auth/wrong-password": "পাসওয়ার্ড সঠিক নয়।",
      "auth/invalid-credential": "ইমেইল অথবা পাসওয়ার্ড সঠিক নয়।",
      "auth/too-many-requests": "অনেকবার চেষ্টা হয়েছে। কিছুক্ষণ পর চেষ্টা করুন।",
      "auth/network-request-failed": "ইন্টারনেট সংযোগ পরীক্ষা করুন।",
      "auth/user-disabled": "এই অ্যাকাউন্টটি বন্ধ রয়েছে।"
    };

    showMessage(
      loginMessage,
      messages[error.code] || error.message || "লগইন করা যায়নি।"
    );

    loginInProgress = false;
    setLoading(false);
  }
});

// Password reset
resetButton?.addEventListener("click", async () => {
  const email = resetEmailInput?.value.trim().toLowerCase() || "";

  if (!email) {
    showMessage(resetMessage, "প্রথমে আপনার ইমেইল লিখুন।");
    return;
  }

  resetButton.disabled = true;
  showMessage(resetMessage, "রিসেট ইমেইল পাঠানো হচ্ছে...", true);

  try {
    await sendPasswordResetEmail(auth, email);

    showMessage(
      resetMessage,
      "পাসওয়ার্ড রিসেট লিংক আপনার ইমেইলে পাঠানো হয়েছে।",
      true
    );

  } catch (error) {
    console.error("Password reset error:", error);

    showMessage(
      resetMessage,
      error.code === "auth/user-not-found"
        ? "এই ইমেইলে অ্যাকাউন্ট পাওয়া যায়নি।"
        : error.message || "রিসেট ইমেইল পাঠানো যায়নি।"
    );

  } finally {
    resetButton.disabled = false;
  }
});

// Already logged-in user
onAuthStateChanged(auth, async (user) => {
  if (!user || loginInProgress || redirecting) return;

  try {
    await reload(user);
    redirectUser(auth.currentUser || user);
  } catch (error) {
    console.error("Auth check error:", error);
  }
});

// Show/hide password
const togglePassword = $("togglePassword");

togglePassword?.addEventListener("click", () => {
  if (!passwordInput) return;

  const isPassword = passwordInput.type === "password";

  passwordInput.type = isPassword ? "text" : "password";
  togglePassword.textContent = isPassword ? "Hide" : "Show";
});
