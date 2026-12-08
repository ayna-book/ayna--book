
import {
  auth,
  authPersistenceReady
} from "./firebase.js";

import {
  sendPasswordResetEmail
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";

const resetForm = document.getElementById("resetForm");
const emailInput = document.getElementById("email");
const resetButton = document.getElementById("resetButton");
const resetMessage = document.getElementById("resetMessage");

function showMessage(message, type = "info") {
  if (!resetMessage) return;

  resetMessage.textContent = message;
  resetMessage.style.display = "block";

  const colors = {
    success: "#32d583",
    error: "#ff6464",
    info: "#ffd700"
  };

  resetMessage.style.color = colors[type] || colors.info;
}

function getErrorMessage(error) {
  const messages = {
    "auth/invalid-email": "সঠিক ইমেইল ঠিকানা লিখুন।",
    "auth/user-not-found": "এই ইমেইলে কোনো অ্যাকাউন্ট পাওয়া যায়নি।",
    "auth/too-many-requests": "অনেকবার চেষ্টা হয়েছে। কিছুক্ষণ পর আবার চেষ্টা করুন।",
    "auth/network-request-failed": "ইন্টারনেট সংযোগ পরীক্ষা করুন।",
    "auth/operation-not-allowed": "Firebase Console-এ Email/Password Authentication চালু করুন।",
    "auth/api-key-not-valid": "Firebase API Key যাচাই করুন।"
  };

  return messages[error?.code] ||
    error?.message ||
    "Reset Email পাঠানো যায়নি। আবার চেষ্টা করুন।";
}

if (resetForm && emailInput && resetButton && resetMessage) {
  resetForm.addEventListener("submit", async event => {
    event.preventDefault();

    if (resetButton.disabled) return;

    try {
      resetButton.disabled = true;
      resetButton.textContent = "ইমেইল পাঠানো হচ্ছে...";

      showMessage("Firebase সংযোগ প্রস্তুত হচ্ছে...", "info");

      await authPersistenceReady;

      const email = emailInput.value.trim().toLowerCase();

      if (!email) {
        throw new Error("আপনার ইমেইল ঠিকানা লিখুন।");
      }

      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        throw new Error("সঠিক Email Address লিখুন।");
      }

      await sendPasswordResetEmail(auth, email);

      showMessage(
        "Password Reset Link পাঠানো হয়েছে। Gmail Inbox ও Spam Folder পরীক্ষা করুন।",
        "success"
      );

      resetForm.reset();

    } catch (error) {
      console.error("AYNA BOOK Password Reset Error:", error);
      showMessage(getErrorMessage(error), "error");

    } finally {
      resetButton.disabled = false;
      resetButton.textContent = "Reset Password Link পাঠান";
    }
  });
} else {
  console.error("Password Recovery HTML-এর প্রয়োজনীয় ID পাওয়া যায়নি।");
}
