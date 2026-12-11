
import { auth, authPersistenceReady } from "./firebase-init.js";

import {
  signInWithEmailAndPassword
} from "https://www.gstatic.com/firebasejs/11.10.0/firebase-auth.js";

const form = document.getElementById("loginForm");
const emailInput = document.getElementById("email");
const passwordInput = document.getElementById("password");
const loginBtn = document.getElementById("loginBtn");
const status = document.getElementById("status");

if (!form || !emailInput || !passwordInput || !loginBtn || !status) {
  throw new Error("Login HTML-এর প্রয়োজনীয় element পাওয়া যায়নি।");
}

const errorMessages = {
  "auth/invalid-email": "ইমেইল ঠিকানাটি সঠিক নয়।",
  "auth/user-not-found": "এই ইমেইলে কোনো অ্যাকাউন্ট পাওয়া যায়নি।",
  "auth/wrong-password": "পাসওয়ার্ড সঠিক নয়।",
  "auth/invalid-credential": "ইমেইল অথবা পাসওয়ার্ড সঠিক নয়।",
  "auth/user-disabled": "এই অ্যাকাউন্টটি বন্ধ রয়েছে।",
  "auth/too-many-requests": "অনেকবার চেষ্টা হয়েছে। কিছুক্ষণ পরে চেষ্টা করুন।",
  "auth/network-request-failed": "ইন্টারনেট সংযোগ পরীক্ষা করুন।"
};

form.addEventListener("submit", async (event) => {
  event.preventDefault();

  const email = emailInput.value.trim();
  const password = passwordInput.value;

  if (!email || !password) {
    status.textContent = "ইমেইল ও পাসওয়ার্ড লিখুন।";
    return;
  }

  loginBtn.disabled = true;
  loginBtn.textContent = "লগইন হচ্ছে...";
  status.textContent = "";

  try {
    await authPersistenceReady;

    const result = await signInWithEmailAndPassword(
      auth,
      email,
      password
    );

    if (!result.user.emailVerified) {
      status.textContent = "আপনার ইমেইল ভেরিফাই করা হয়নি।";

      window.location.href = "./verify-email.html";
      return;
    }

    status.textContent = "লগইন সফল হয়েছে!";

    window.location.href = "./index.html";

  } catch (error) {
    console.error("AYNA BOOK Login Error:", error);

    status.textContent =
      errorMessages[error.code] ||
      "লগইন করা যায়নি। আবার চেষ্টা করুন।";

  } finally {
    loginBtn.disabled = false;
    loginBtn.textContent = "লগইন করুন";
  }
});
