
/* =====================================================
   AYNA BOOK — ACCOUNT REGISTRATION
   Firebase SDK: 13.5.0
===================================================== */

import { auth, database } from "./firebase.js";

import {
  createUserWithEmailAndPassword,
  updateProfile,
  sendEmailVerification
} from "https://www.gstatic.com/firebasejs/13.5.0/firebase-auth.js";

import {
  ref,
  set,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/13.5.0/firebase-database.js";

/* Generate a unique-looking AYNA ID.
   Database rules must prevent users from writing
   other users' records. */

function generateAynaId() {
  const digits = new Uint32Array(2);
  crypto.getRandomValues(digits);

  const value = (
    BigInt(digits[0]) * 4294967296n +
    BigInt(digits[1])
  ).toString().slice(-12).padStart(12, "0");

  return `AYNA-${value}`;
}

export async function registerAccount({
  fullName,
  email,
  password,
  termsAccepted
}) {
  const name = String(fullName || "").trim();
  const cleanEmail = String(email || "").trim().toLowerCase();

  if (name.length < 2 || name.length > 100) {
    throw new Error("নাম ২ থেকে ১০০ অক্ষরের মধ্যে দিন।");
  }

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
    throw new Error("সঠিক ইমেইল ঠিকানা দিন।");
  }

  if (String(password || "").length < 8 ||
      String(password || "").length > 50) {
    throw new Error("পাসওয়ার্ড ৮ থেকে ৫০ অক্ষরের মধ্যে দিন।");
  }

  if (termsAccepted !== true) {
    throw new Error("Terms & Conditions গ্রহণ করুন।");
  }

  const credential = await createUserWithEmailAndPassword(
    auth,
    cleanEmail,
    password
  );

  const user = credential.user;
  const aynaId = generateAynaId();

  try {
    await updateProfile(user, {
      displayName: name
    });

    await set(ref(database, `users/${user.uid}`), {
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
    });

    let verificationSent = false;

    try {
      await sendEmailVerification(user);
      verificationSent = true;
    } catch (verificationError) {
      console.error("Verification email error:", verificationError);
    }

    return {
      success: true,
      user,
      aynaId,
      verificationSent
    };

  } catch (error) {
    console.error("Registration profile error:", error);

    throw new Error(
      "অ্যাকাউন্ট তৈরি হয়েছে, কিন্তু প্রোফাইল সংরক্ষণ হয়নি। Firebase Database Rules পরীক্ষা করুন।"
    );
  }
}
