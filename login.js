
/* =====================================================
   AYNA BOOK — LOGIN MODULE
   Firebase SDK: 13.5.0
===================================================== */

import {
  signInWithEmailAndPassword
} from "https://www.gstatic.com/firebasejs/13.5.0/firebase-auth.js";

import {
  auth
} from "./firebase.js";

export async function loginAccount({
  email,
  password
}) {
  const normalizedEmail = String(email || "")
    .trim()
    .toLowerCase();

  const loginPassword = String(password || "");

  if (!normalizedEmail) {
    throw new Error("আপনার ইমেইল লিখুন।");
  }

  if (!loginPassword) {
    throw new Error("আপনার পাসওয়ার্ড লিখুন।");
  }

  try {
    const credential = await signInWithEmailAndPassword(
      auth,
      normalizedEmail,
      loginPassword
    );

    return credential.user;

  } catch (error) {
    console.error("AYNA login error:", error);

    const messages = {
      "auth/invalid-credential":
        "ইমেইল অথবা পাসওয়ার্ড সঠিক নয়।",

      "auth/user-not-found":
        "এই ইমেইলে কোনো অ্যাকাউন্ট পাওয়া যায়নি।",

      "auth/wrong-password":
        "পাসওয়ার্ড সঠিক নয়।",

      "auth/too-many-requests":
        "অনেকবার চেষ্টা করা হয়েছে। পরে আবার চেষ্টা করুন।",

      "auth/network-request-failed":
        "ইন্টারনেট সংযোগ পরীক্ষা করুন।",

      "auth/invalid-email":
        "ইমেইল ঠিকানাটি সঠিক নয়।"
    };

    throw new Error(
      messages[error.code] ||
      "Login failed. Please try again."
    );
  }
}
