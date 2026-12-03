 
import { auth } from "./firebase.js";

import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  updateProfile,
  sendPasswordResetEmail,
  onAuthStateChanged
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";

// HTML Elements
const loginForm = document.getElementById("loginForm");
const registerForm = document.getElementById("registerForm");

const loginEmail = document.getElementById("loginEmail");
const loginPassword = document.getElementById("loginPassword");

const registerName = document.getElementById("registerName");
const registerEmail = document.getElementById("registerEmail");
const registerPassword = document.getElementById("registerPassword");
const confirmPassword = document.getElementById("confirmPassword");

const loginBtn = document.getElementById("loginBtn");
const registerBtn = document.getElementById("registerBtn");

const forgotPassword = document.getElementById("forgotPassword");
const authMessage = document.getElementById("authMessage");

// Dashboard page
const DASHBOARD_PAGE = "./dashboard.html";

// Show message
function showMessage(text, type = "error") {
  if (!authMessage) return;

  authMessage.textContent = text;

  authMessage.style.color =
    type === "success" ? "#7CFFB2" :
    type === "error" ? "#ff8585" :
    "#ffffff";
}

// Button loading
function setLoading(button, loading, normalText) {
  if (!button) return;

  button.disabled = loading;
  button.textContent = loading ? "অপেক্ষা করুন..." : normalText;
}

// Firebase error messages
function getErrorMessage(error) {
  const code = error?.code || "";

  const errors = {
    "auth/invalid-email": "সঠিক ইমেইল ঠিকানা লিখুন।",
    "auth/user-not-found": "এই ইমেইলে কোনো অ্যাকাউন্ট পাওয়া যায়নি।",
    "auth/wrong-password": "পাসওয়ার্ড সঠিক নয়।",
    "auth/invalid-credential": "ইমেইল অথবা পাসওয়ার্ড সঠিক নয়।",
    "auth/email-already-in-use": "এই ইমেইলে আগে থেকেই অ্যাকাউন্ট আছে।",
    "auth/weak-password": "আরও শক্তিশালী পাসওয়ার্ড ব্যবহার করুন।",
    "auth/network-request-failed": "ইন্টারনেট সংযোগ পরীক্ষা করুন।",
    "auth/too-many-requests": "অনেকবার চেষ্টা করা হয়েছে। কিছুক্ষণ পর আবার চেষ্টা করুন।",
    "auth/operation-not-allowed": "Firebase Console-এ Email/Password Authentication চালু করুন।"
  };

  return errors[code] || "কাজটি সম্পন্ন হয়নি। আবার চেষ্টা করুন।";
}

// Check login status
onAuthStateChanged(auth, (user) => {
  if (user) {
    window.location.replace(DASHBOARD_PAGE);
  }
});

// LOGIN
if (loginForm) {
  loginForm.addEventListener("submit", async (event) => {
    event.preventDefault();

    const email = loginEmail.value.trim();
    const password = loginPassword.value;

    if (!email || !password) {
      showMessage("ইমেইল ও পাসওয়ার্ড লিখুন।");
      return;
    }

    setLoading(loginBtn, true, "লগইন করুন");
    showMessage("লগইন করা হচ্ছে...", "info");

    try {
      await signInWithEmailAndPassword(auth, email, password);

      showMessage("লগইন সফল হয়েছে।", "success");

      window.location.replace(DASHBOARD_PAGE);

    } catch (error) {
      console.error("Login error:", error);
      showMessage(getErrorMessage(error));

    } finally {
      setLoading(loginBtn, false, "লগইন করুন");
    }
  });
}

// REGISTER
if (registerForm) {
  registerForm.addEventListener("submit", async (event) => {
    event.preventDefault();

    const name = registerName.value.trim();
    const email = registerEmail.value.trim();
    const password = registerPassword.value;
    const confirm = confirmPassword.value;

    if (!name || !email || !password || !confirm) {
      showMessage("সব তথ্য পূরণ করুন।");
      return;
    }

    if (name.length < 2) {
      showMessage("নাম কমপক্ষে ২ অক্ষরের হতে হবে।");
      return;
    }

    if (password.length < 6) {
      showMessage("পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের হতে হবে।");
      return;
    }

    if (password !== confirm) {
      showMessage("দুইটি পাসওয়ার্ড মিলছে না।");
      return;
    }

    setLoading(registerBtn, true, "অ্যাকাউন্ট তৈরি করুন");
    showMessage("অ্যাকাউন্ট তৈরি করা হচ্ছে...", "info");

    try {
      const result = await createUserWithEmailAndPassword(
        auth,
        email,
        password
      );

      await updateProfile(result.user, {
        displayName: name
      });

      showMessage("অ্যাকাউন্ট সফলভাবে তৈরি হয়েছে।", "success");

      window.location.replace(DASHBOARD_PAGE);

    } catch (error) {
      console.error("Registration error:", error);
      showMessage(getErrorMessage(error));

    } finally {
      setLoading(registerBtn, false, "অ্যাকাউন্ট তৈরি করুন");
    }
  });
}

// FORGOT PASSWORD
if (forgotPassword) {
  forgotPassword.addEventListener("click", async (event) => {
    event.preventDefault();

    const email = loginEmail.value.trim();

    if (!email) {
      showMessage("প্রথমে আপনার ইমেইল লিখুন।");
      loginEmail.focus();
      return;
    }

    try {
      await sendPasswordResetEmail(auth, email);

      showMessage(
        "পাসওয়ার্ড পরিবর্তনের লিংক আপনার ইমেইলে পাঠানো হয়েছে।",
        "success"
      );

    } catch (error) {
      console.error("Password reset error:", error);
      showMessage(getErrorMessage(error));
    }
  });
}

console.log("AYNA BOOK Authentication initialized.");
