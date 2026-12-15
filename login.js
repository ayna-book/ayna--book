
/* =====================================================
   AYNA BOOK — ACCOUNT LOGIN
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

  if (!cleanEmail || !password) {
    throw new Error("ইমেইল ও পাসওয়ার্ড দিন।");
  }

  try {
    const credential = await signInWithEmailAndPassword(
      auth,
      cleanEmail,
      password
    );

    const user = credential.user;

    if (!user.emailVerified) {
      try {
        await sendEmailVerification(user);
      } finally {
        await signOut(auth);
      }

      throw new Error(
        "আপনার ইমেইল যাচাই করা হয়নি। ইমেইলে পাঠানো লিংকে ক্লিক করে আবার লগইন করুন।"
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
      "auth/invalid-credential": "ইমেইল অথবা পাসওয়ার্ড ভুল।",
      "auth/user-disabled": "এই অ্যাকাউন্টটি বন্ধ করা হয়েছে।",
      "auth/too-many-requests": "অনেকবার চেষ্টা হয়েছে। পরে আবার চেষ্টা করুন।",
      "auth/network-request-failed": "ইন্টারনেট সংযোগ পরীক্ষা করুন।",
      "auth/invalid-email": "সঠিক ইমেইল ঠিকানা দিন।"
    };

    throw new Error(
      messages[error.code] || error.message || "লগইন করা যায়নি।"
    );
  }
}

export async function logoutUser() {
  await signOut(auth);
  return { success: true };
}
