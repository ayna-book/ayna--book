
/* =====================================================
   AYNA BOOK — ACCOUNT REGISTRATION
   Firebase SDK: 13.5.0
===================================================== */

import {
  createUserWithEmailAndPassword,
  updateProfile,
  sendEmailVerification,
  deleteUser
} from "https://www.gstatic.com/firebasejs/13.5.0/firebase-auth.js";

import {
  ref,
  runTransaction,
  set,
  remove,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/13.5.0/firebase-database.js";

import {
  auth,
  database
} from "./firebase.js";

/* Generate AYNA ID */

function generateAynaId() {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const bytes = new Uint8Array(12);

  crypto.getRandomValues(bytes);

  let code = "";

  for (const byte of bytes) {
    code += alphabet[byte % alphabet.length];
  }

  return `AYNA-${code}`;
}

/* Reserve unique ID */

async function reserveAynaId(uid) {
  for (let attempt = 0; attempt < 10; attempt++) {
    const candidate = generateAynaId();

    const idRef = ref(
      database,
      `aynaIds/${candidate}`
    );

    const result = await runTransaction(
      idRef,
      (existing) => existing === null ? uid : undefined,
      { applyLocally: false }
    );

    if (result.committed) {
      return candidate;
    }
  }

  throw new Error("Could not generate a unique AYNA ID.");
}

/* Register account */

export async function registerAccount({
  fullName,
  email,
  password,
  termsAccepted
}) {
  const name = String(fullName || "").trim();

  const normalizedEmail = String(email || "")
    .trim()
    .toLowerCase();

  const safePassword = String(password || "");

  if (name.length < 2 || name.length > 100) {
    throw new Error("নাম ২ থেকে ১০০ অক্ষরের মধ্যে লিখুন।");
  }

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
    throw new Error("সঠিক ইমেইল ঠিকানা লিখুন।");
  }

  if (safePassword.length < 8 || safePassword.length > 50) {
    throw new Error("পাসওয়ার্ড ৮ থেকে ৫০ অক্ষরের মধ্যে হতে হবে।");
  }

  if (!termsAccepted) {
    throw new Error("শর্তাবলি গ্রহণ করুন।");
  }

  const credential = await createUserWithEmailAndPassword(
    auth,
    normalizedEmail,
    safePassword
  );

  const user = credential.user;

  let aynaId = null;
  let profileSaved = false;

  try {
    await updateProfile(user, {
      displayName: name
    });

    aynaId = await reserveAynaId(user.uid);

    const userRecord = {
      uid: user.uid,
      aynaId,
      fullName: name,
      email: normalizedEmail,
      accountType: "personal",
      plan: "free",
      status: "active",
      emailVerified: false,
      createdAt: serverTimestamp()
    };

    await set(
      ref(database, `users/${user.uid}`),
      userRecord
    );

    profileSaved = true;

  } catch (error) {
    console.error("Registration setup error:", error);

    const cleanupTasks = [];

    if (profileSaved) {
      cleanupTasks.push(
        remove(ref(database, `users/${user.uid}`))
      );
    }

    if (aynaId) {
      cleanupTasks.push(
        remove(ref(database, `aynaIds/${aynaId}`))
      );
    }

    cleanupTasks.push(deleteUser(user));

    const cleanupResults = await Promise.allSettled(cleanupTasks);

    const cleanupFailed = cleanupResults.some(
      result => result.status === "rejected"
    );

    if (cleanupFailed) {
      throw new Error(
        "Registration failed. Some account data may need administrator cleanup."
      );
    }

    throw new Error(
      error.message || "Registration failed."
    );
  }

  /* Verification email */

  let verificationSent = true;

  try {
    await sendEmailVerification(user);
  } catch (error) {
    verificationSent = false;
    console.warn("Verification email failed:", error);
  }

  return {
    user,
    aynaId,
    verificationSent
  };
}
