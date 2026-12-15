
/* =====================================================
   AYNA BOOK — ACCOUNT REGISTRATION
   Firebase SDK: 13.5.0
===================================================== */

import { auth, database } from "./firebase.js";

import {
  createUserWithEmailAndPassword,
  updateProfile,
  sendEmailVerification,
  deleteUser
} from "https://www.gstatic.com/firebasejs/13.5.0/firebase-auth.js";

import {
  ref,
  set,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/13.5.0/firebase-database.js";

/* Generate a hard-to-guess AYNA ID.
   A database-level uniqueness check is still recommended. */
function generateAynaId() {
  const bytes = new Uint8Array(8);
  crypto.getRandomValues(bytes);

  const number = Array.from(bytes)
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("")
    .toUpperCase()
    .slice(0, 12);

  return `AYNA-${number}`;
}

export async function registerAccount({
  fullName,
  email,
  password,
  termsAccepted
}) {
  const name = String(fullName || "").trim();
  const cleanEmail = String(email || "").trim().toLowerCase();
  const cleanPassword = String(password || "");

  if (name.length < 2 || name.length > 100) {
    throw new Error("নাম ২ থেকে ১০০ অক্ষরের মধ্যে দিন।");
  }

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
    throw new Error("সঠিক ইমেইল ঠিকানা দিন।");
  }

  if (cleanPassword.length < 8 || cleanPassword.length > 50) {
    throw new Error("পাসওয়ার্ড ৮ থেকে ৫০ অক্ষরের মধ্যে দিন।");
  }

  if (termsAccepted !== true) {
    throw new Error("Terms & Conditions গ্রহণ করুন।");
  }

  let user = null;

  try {
    const credential = await createUserWithEmailAndPassword(
      auth,
      cleanEmail,
      cleanPassword
    );

    user = credential.user;

    const aynaId = generateAynaId();

    await updateProfile(user, {
      displayName: name
    });

    const profile = {
      uid: user.uid,
      aynaId,
      fullName: name,
      email: cleanEmail,
      accountType: "personal",
      plan: "free",
      status: "active",
      emailVerified: false,
      profileLocked: true,
      createdAt: serverTimestamp()
    };

    await set(ref(database, `users/${user.uid}`), profile);

    let verificationSent = false;

    try {
      await sendEmailVerification(user);
      verificationSent = true;
    } catch (verificationError) {
      console.error(
        "AYNA verification email error:",
        verificationError
      );
    }

    return {
      success: true,
      user,
      aynaId,
      verificationSent
    };

  } catch (error) {
    console.error("AYNA registration error:", error);

    /* Remove newly created Auth account if profile setup failed. */
    if (user) {
      try {
        const profileRef = ref(database, `users/${user.uid}`);
        await set(profileRef, null);
      } catch (cleanupError) {
        console.warn("Profile cleanup failed:", cleanupError);
      }

      try {
        await deleteUser(user);
      } catch (deleteError) {
        console.warn("Auth cleanup failed:", deleteError);
      }
    }

    if (error.code === "auth/email-already-in-use") {
      throw new Error("এই ইমেইল দিয়ে আগে অ্যাকাউন্ট খোলা হয়েছে।");
    }

    if (error.code === "auth/invalid-email") {
      throw new Error("সঠিক ইমেইল ঠিকানা দিন।");
    }

    if (error.code === "auth/weak-password") {
      throw new Error("আরও শক্তিশালী পাসওয়ার্ড ব্যবহার করুন।");
    }

    if (error.code === "auth/network-request-failed") {
      throw new Error("ইন্টারনেট সংযোগ পরীক্ষা করুন।");
    }

    throw new Error(
      error.message || "রেজিস্ট্রেশন সম্পন্ন করা যায়নি।"
    );
  }
}
