
/* =====================================================
   AYNA BOOK — REGISTRATION MODULE
   File: register.js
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

import { auth, database } from "./firebase.js";

/* Generate a unique AYNA ID */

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

/* Reserve AYNA ID safely */

async function reserveAynaId(uid) {
  for (let attempt = 0; attempt < 10; attempt++) {
    const candidate = generateAynaId();
    const idRef = ref(database, `aynaIds/${candidate}`);

    const result = await runTransaction(
      idRef,
      (existing) => {
        return existing === null ? uid : undefined;
      },
      { applyLocally: false }
    );

    if (result.committed) {
      return candidate;
    }
  }

  throw new Error("Unique AYNA ID could not be generated.");
}

/* Registration */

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

  if (name.length < 2 || name.length > 100) {
    throw new Error("Name must contain 2 to 100 characters.");
  }

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
    throw new Error("Please enter a valid email address.");
  }

  if (String(password || "").length < 8) {
    throw new Error("Password must contain at least 8 characters.");
  }

  if (!termsAccepted) {
    throw new Error("Please accept the Terms and Privacy Policy.");
  }

  const credential = await createUserWithEmailAndPassword(
    auth,
    normalizedEmail,
    password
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
    console.error("Registration setup failed:", error);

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
      (result) => result.status === "rejected"
    );

    if (cleanupFailed) {
      console.error(
        "Some registration cleanup operations failed."
      );
    }

    throw new Error(
      cleanupFailed
        ? "Registration failed. Some account data may need administrator cleanup. " + error.message
        : error.message || "Registration failed."
    );
  }

  /*
   * Email verification is separate from account creation.
   * If sending fails, keep the account and AYNA ID.
   */

  let verificationSent = true;

  try {
    await sendEmailVerification(user);
  } catch (error) {
    verificationSent = false;
    console.warn("Verification email could not be sent:", error);
  }

  return {
    user,
    aynaId,
    verificationSent
  };
}
