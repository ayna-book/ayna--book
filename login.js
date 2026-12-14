
import { auth } from "./firebase.js";

import {
  signInWithEmailAndPassword,
  signOut,
  sendEmailVerification
} from "https://www.gstatic.com/firebasejs/13.5.0/firebase-auth.js";

export async function loginUser(email, password) {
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
      await sendEmailVerification(user);
      await signOut(auth);

      throw new Error(
        "আপনার ইমেইল এখনো যাচাই হয়নি। ইমেইলে পাঠানো লিংকে ক্লিক করুন।"
      );
    }

    return {
      success: true,
      user
    };

  } catch (error) {
    if (error.code) {
      const messages = {
        "auth/invalid-credential": "ইমেইল অথবা পাসওয়ার্ড ভুল।",
        "auth/user-disabled": "এই অ্যাকাউন্টটি বন্ধ করা হয়েছে।",
        "auth/too-many-requests": "অনেকবার চেষ্টা হয়েছে। পরে আবার চেষ্টা করুন।",
        "auth/network-request-failed": "ইন্টারনেট সংযোগ পরীক্ষা করুন।"
      };

      throw new Error(
        messages[error.code] || "লগইন করা যায়নি। আবার চেষ্টা করুন।"
      );
    }

    throw error;
  }
}

export async function logoutUser() {
  await signOut(auth);
  return { success: true };
}
