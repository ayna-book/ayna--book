
import { auth, authPersistenceReady } from "./firebase-init.js";

import {
  createUserWithEmailAndPassword,
  updateProfile,
  sendEmailVerification
} from "https://www.gstatic.com/firebasejs/11.10.0/firebase-auth.js";

const form = document.getElementById("registerForm");
const nameInput = document.getElementById("displayName");
const emailInput = document.getElementById("email");
const passwordInput = document.getElementById("password");
const confirmPasswordInput = document.getElementById("confirmPassword");
const registerBtn = document.getElementById("registerBtn");
const status = document.getElementById("status");

if (
  !form ||
  !nameInput ||
  !emailInput ||
  !passwordInput ||
  !confirmPasswordInput ||
  !registerBtn ||
  !status
) {
  throw new Error("Registration HTML-এর প্রয়োজনীয় element পাওয়া যায়নি।");
}

const errorMessages = {
  "auth/invalid-email": "সঠিক ইমেইল ঠিকানা লিখুন।",
  "auth/email-already-in-use": "এই ইমেইলে আগে থেকেই অ্যাকাউন্ট আছে। লগইন করুন।",
  "auth/weak-password": "আরও শক্তিশালী পাসওয়ার্ড ব্যবহার করুন।",
  "auth/operation-not-allowed": "Firebase Console-এ Email/Password Authentication চালু করুন।",
  "auth/network-request-failed": "ইন্টারনেট সংযোগ পরীক্ষা করুন।",
  "auth/too-many-requests": "অনেকবার চেষ্টা হয়েছে। কিছুক্ষণ পরে আবার চেষ্টা করুন।"
};

form.addEventListener("submit", async (event) => {
  event.preventDefault();

  const displayName = nameInput.value.trim();
  const email = emailInput.value.trim();
  const password = passwordInput.value;
  const confirmPassword = confirmPasswordInput.value;

  if (displayName.length < 2) {
    status.textContent = "আপনার নাম কমপক্ষে ২ অক্ষরের হতে হবে।";
    return;
  }

  if (password.length < 8) {
    status.textContent = "পাসওয়ার্ড কমপক্ষে ৮ অক্ষরের হতে হবে।";
    return;
  }

  if (password !== confirmPassword) {
    status.textContent = "দুটি পাসওয়ার্ড মিলছে না।";
    return;
  }

  registerBtn.disabled = true;
  registerBtn.textContent = "অ্যাকাউন্ট তৈরি হচ্ছে...";
  status.textContent = "";

  try {
    await authPersistenceReady;

    // Firebase-এ নতুন অ্যাকাউন্ট তৈরি
    const credential = await createUserWithEmailAndPassword(
      auth,
      email,
      password
    );

    const user = credential.user;

    // ব্যবহারকারীর নাম Firebase Auth profile-এ সংরক্ষণ
    await updateProfile(user, {
      displayName: displayName
    });

    status.textContent = "অ্যাকাউন্ট তৈরি হয়েছে। ভেরিফিকেশন ইমেইল পাঠানো হচ্ছে...";

    // Gmail-এ verification link পাঠানো
    try {
      await sendEmailVerification(user);

      status.textContent =
        "রেজিস্ট্রেশন সফল! আপনার Gmail-এর Inbox অথবা Spam/Junk ফোল্ডার দেখুন।";

      window.location.href = "./verify-email.html";

    } catch (emailError) {
      console.error("Verification Email Error:", emailError);

      status.textContent =
        "অ্যাকাউন্ট তৈরি হয়েছে, কিন্তু ভেরিফিকেশন ইমেইল পাঠানো যায়নি। " +
        "ইন্টারনেট ও Firebase Email Template পরীক্ষা করে ভেরিফিকেশন পেজ থেকে আবার চেষ্টা করুন।";

      // ব্যবহারকারী লগইন অবস্থায় থাকবেন।
      // verify-email.html থেকে আবার ইমেইল পাঠানো যাবে।
    }

  } catch (error) {
    console.error("AYNA BOOK Registration Error:", error);

    status.textContent =
      errorMessages[error.code] ||
      "রেজিস্ট্রেশন সম্পন্ন হয়নি। আবার চেষ্টা করুন।";

  } finally {
    registerBtn.disabled = false;
    registerBtn.textContent = "রেজিস্ট্রেশন করুন";
  }
});
