
/* =====================================================
   AYNA BOOK — LOGIN / LOGOUT
   Firebase SDK: 13.5.0
===================================================== */

import { auth } from "./firebase.js";

import {
  signInWithEmailAndPassword,
  signOut,
  sendEmailVerification
} from "https://www.gstatic.com/firebasejs/13.5.0/firebase-auth.js";

export async function loginAccount({ email, password }) {
  const cleanEmail = String(email || "").trim().toLowerCase();
  const cleanPassword = String(password || "");

  if (!cleanEmail || !cleanPassword) {
    throw new Error("ইমেইল ও পাসওয়ার্ড দিন।");
  }

  try {
    const credential = await signInWithEmailAndPassword(
      auth,
      cleanEmail,
      cleanPassword
    );

    const user = credential.user;

    if (!user.emailVerified) {
      let emailSent = false;

      try {
        await sendEmailVerification(user);
        emailSent = true;
      } catch (emailError) {
        console.error(
          "Verification email could not be sent:",
          emailError
        );
      }

      await signOut(auth);

      throw new Error(
        emailSent
          ? "আপনার ইমেইল যাচাই করা হয়নি। ইমেইলে পাঠানো লিংকে ক্লিক করে আবার লগইন করুন।"
          : "ইমেইল যাচাই করা হয়নি এবং যাচাইয়ের মেইল পাঠানো যায়নি। পরে আবার চেষ্টা করুন।"
      );
    }

    return {
      success: true,
      user
    };

  } catch (error) {
    if (error.message?.includes("ইমেইল যাচাই")) {
      throw error;
    }

    const messages = {
      "auth/invalid-credential":
        "ইমেইল অথবা পাসওয়ার্ড ভুল।",

      "auth/user-disabled":
        "এই অ্যাকাউন্টটি বন্ধ করা হয়েছে।",

      "auth/too-many-requests":
        "অনেকবার চেষ্টা হয়েছে। কিছুক্ষণ পরে আবার চেষ্টা করুন।",

      "auth/network-request-failed":
        "ইন্টারনেট সংযোগ পরীক্ষা করুন।",

      "auth/invalid-email":
        "সঠিক ইমেইল ঠিকানা দিন।",

      "auth/user-not-found":
        "এই ইমেইলে কোনো অ্যাকাউন্ট পাওয়া যায়নি।",

      "auth/wrong-password":
        "পাসওয়ার্ড সঠিক নয়।"
    };

    throw new Error(
      messages[error.code] ||
      error.message ||
      "লগইন করা যায়নি।"
    );
  }
}

export async function logoutUser() {
  await signOut(auth);
  return { success: true };
}
