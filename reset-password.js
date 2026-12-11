
import {
  getAuth,
  verifyPasswordResetCode,
  confirmPasswordReset
} from "https://www.gstatic.com/firebasejs/11.10.0/firebase-auth.js";

import { authPersistenceReady } from "./firebase-init.js";

const auth = getAuth();

const form = document.getElementById("resetPasswordForm");
const passwordInput = document.getElementById("newPassword");
const confirmInput = document.getElementById("confirmPassword");
const message = document.getElementById("message");
const submitButton = document.getElementById("resetBtn");

const params = new URLSearchParams(window.location.search);
const mode = params.get("mode");
const oobCode = params.get("oobCode");

let validCode = false;

function showMessage(text, type = "error") {
  if (!message) return;

  message.textContent = text;
  message.style.color =
    type === "success" ? "#39d98a" : "#ff6b6b";
}

function setFormEnabled(enabled) {
  if (passwordInput) passwordInput.disabled = !enabled;
  if (confirmInput) confirmInput.disabled = !enabled;
  if (submitButton) submitButton.disabled = !enabled;
}

async function checkResetCode() {
  try {
    await authPersistenceReady;

    if (mode !== "resetPassword" || !oobCode) {
      throw new Error("INVALID_LINK");
    }

    // Firebase রিসেট কোডটি সঠিক ও মেয়াদোত্তীর্ণ নয় কি না যাচাই
    await verifyPasswordResetCode(auth, oobCode);

    validCode = true;
    setFormEnabled(true);
    showMessage("লিংকটি সঠিক। এখন নতুন পাসওয়ার্ড দিন।", "success");

  } catch (error) {
    validCode = false;
    setFormEnabled(false);

    if (error.code === "auth/expired-action-code") {
      showMessage("রিসেট লিংকের মেয়াদ শেষ হয়েছে। নতুন রিসেট লিংক নিন।");
    } else if (error.code === "auth/invalid-action-code") {
      showMessage("রিসেট লিংকটি ভুল অথবা ইতিমধ্যে ব্যবহার করা হয়েছে।");
    } else {
      showMessage("রিসেট লিংক যাচাই করা যায়নি। নতুন লিংক নিয়ে চেষ্টা করুন।");
    }

    console.error("Password reset verification error:", error);
  }
}

form?.addEventListener("submit", async (event) => {
  event.preventDefault();

  if (!validCode || !oobCode) {
    showMessage("রিসেট লিংকটি সঠিক নয়।");
    return;
  }

  const newPassword = passwordInput.value;
  const confirmPassword = confirmInput.value;

  if (newPassword.length < 8) {
    showMessage("পাসওয়ার্ড কমপক্ষে ৮ অক্ষরের হতে হবে।");
    return;
  }

  if (newPassword !== confirmPassword) {
    showMessage("দুটি পাসওয়ার্ড মিলছে না।");
    return;
  }

  try {
    submitButton.disabled = true;
    submitButton.textContent = "পাসওয়ার্ড পরিবর্তন হচ্ছে...";

    await confirmPasswordReset(auth, oobCode, newPassword);

    showMessage(
      "পাসওয়ার্ড সফলভাবে পরিবর্তন হয়েছে। এখন লগইন করুন।",
      "success"
    );

    form.reset();
    validCode = false;

    setTimeout(() => {
      window.location.replace("./login.html");
    }, 2000);

  } catch (error) {
    console.error("Password reset error:", error);

    if (error.code === "auth/weak-password") {
      showMessage("আরও শক্তিশালী পাসওয়ার্ড দিন।");
    } else if (
      error.code === "auth/expired-action-code" ||
      error.code === "auth/invalid-action-code"
    ) {
      showMessage("রিসেট লিংকটি মেয়াদোত্তীর্ণ বা ইতিমধ্যে ব্যবহৃত হয়েছে।");
    } else {
      showMessage("পাসওয়ার্ড পরিবর্তন করা যায়নি। আবার চেষ্টা করুন।");
    }

  } finally {
    if (submitButton) {
      submitButton.disabled = !validCode;
      submitButton.textContent = "পাসওয়ার্ড পরিবর্তন করুন";
    }
  }
});

// পেজ চালু হলে প্রথমে রিসেট লিংক যাচাই
setFormEnabled(false);
checkResetCode();
