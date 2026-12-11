
import { auth, authPersistenceReady } from "./firebase-init.js";

import {
  sendPasswordResetEmail
} from "https://www.gstatic.com/firebasejs/11.10.0/firebase-auth.js";

const form = document.getElementById("resetForm");
const emailInput = document.getElementById("email");
const resetBtn = document.getElementById("resetBtn");
const status = document.getElementById("status");

if (!form || !emailInput || !resetBtn || !status) {
  throw new Error("Password Reset HTML-এর প্রয়োজনীয় element পাওয়া যায়নি।");
}

form.addEventListener("submit", async (event) => {
  event.preventDefault();

  const email = emailInput.value.trim();

  if (!email) {
    status.textContent = "আপনার ইমেইল ঠিকানা লিখুন।";
    return;
  }

  resetBtn.disabled = true;
  resetBtn.textContent = "লিংক পাঠানো হচ্ছে...";
  status.textContent = "";

  try {
    await authPersistenceReady;

    await sendPasswordResetEmail(auth, email);

    status.textContent =
      "যদি এই ইমেইলে AYNA BOOK অ্যাকাউন্ট থাকে, " +
      "তাহলে পাসওয়ার্ড রিসেট লিংক পাঠানো হয়েছে। " +
      "আপনার Inbox ও Spam/Junk ফোল্ডার পরীক্ষা করুন।";

    form.reset();

  } catch (error) {
    console.error("Password Reset Error:", error);

    const messages = {
      "auth/invalid-email":
        "সঠিক ইমেইল ঠিকানা লিখুন।",

      "auth/too-many-requests":
        "অনেকবার চেষ্টা হয়েছে। কিছুক্ষণ পরে আবার চেষ্টা করুন।",

      "auth/network-request-failed":
        "ইন্টারনেট সংযোগ পরীক্ষা করুন।",

      "auth/operation-not-allowed":
        "Firebase Console-এ Email/Password Authentication চালু করুন।"
    };

    status.textContent =
      messages[error.code] ||
      "রিসেট ইমেইল পাঠানো যায়নি। আবার চেষ্টা করুন।";

  } finally {
    resetBtn.disabled = false;
    resetBtn.textContent = "রিসেট লিংক পাঠান";
  }
});
