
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

/* Generate unique-format AYNA ID */
function generateAynaId() {
  const bytes = new Uint8Array(8);
  crypto.getRandomValues(bytes);

  const value = Array.from(bytes)
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("")
    .toUpperCase()
    .slice(0, 12);

  return `AYNA-${value}`;
}

/* Validate registration input */
function validateRegistration({
  fullName,
  email,
  password,
  termsAccepted
}) {
  const name = String(fullName || "").trim();

  const cleanEmail = String(email || "")
    .trim()
    .toLowerCase();

  const cleanPassword = String(password || "");

  /* Must match database.rules.json: max 80 */
  if (name.length < 2 || name.length > 80) {
    throw new Error("নাম ২ থেকে ৮০ অক্ষরের মধ্যে দিন।");
  }

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
    throw new Error("সঠিক ইমেইল ঠিকানা দিন।");
  }

  if (
    cleanPassword.length < 8 ||
    cleanPassword.length > 50
  ) {
    throw new Error(
      "পাসওয়ার্ড ৮ থেকে ৫০ অক্ষরের মধ্যে দিন।"
    );
  }

  if (termsAccepted !== true) {
    throw new Error(
      "Terms & Conditions গ্রহণ করুন।"
    );
  }

  return {
    name,
    cleanEmail,
    cleanPassword
  };
}

/* Main registration function */
export async function registerAccount({
  fullName,
  email,
  password,
  termsAccepted
}) {
  const {
    name,
    cleanEmail,
    cleanPassword
  } = validateRegistration({
    fullName,
    email,
    password,
    termsAccepted
  });

  let user = null;
  let profileCreated = false;

  try {
    /* 1. Create Firebase Authentication account */
    const credential =
      await createUserWithEmailAndPassword(
        auth,
        cleanEmail,
        cleanPassword
      );

    user = credential.user;

    /* 2. Generate AYNA ID */
    const aynaId = generateAynaId();

    /* 3. Update Firebase Auth display name */
    await updateProfile(user, {
      displayName: name
    });

    /* 4. Create RTDB profile */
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

    await set(
      ref(database, `users/${user.uid}`),
      profile
    );

    profileCreated = true;

    /* 5. Send email verification */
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
      uid: user.uid,
      aynaId,
      verificationSent
    };

  } catch (error) {
    console.error(
      "AYNA registration error:",
      error
    );

    /* Remove incomplete profile if setup failed */
    if (user) {
      if (profileCreated) {
        try {
          await set(
            ref(database, `users/${user.uid}`),
            null
          );
        } catch (cleanupError) {
          console.warn(
            "Profile cleanup failed:",
            cleanupError
          );
        }
      }

      try {
        await deleteUser(user);
      } catch (deleteError) {
        console.warn(
          "Auth cleanup failed:",
          deleteError
        );
      }
    }

    const messages = {
      "auth/email-already-in-use":
        "এই ইমেইল দিয়ে আগে অ্যাকাউন্ট খোলা হয়েছে।",

      "auth/invalid-email":
        "সঠিক ইমেইল ঠিকানা দিন।",

      "auth/weak-password":
        "আরও শক্তিশালী পাসওয়ার্ড ব্যবহার করুন।",

      "auth/network-request-failed":
        "ইন্টারনেট সংযোগ পরীক্ষা করুন।",

      "PERMISSION_DENIED":
        "Firebase RTDB Rules পরীক্ষা করুন।"
    };

    throw new Error(
      messages[error.code] ||
      error.message ||
      "রেজিস্ট্রেশন সম্পন্ন করা যায়নি।"
    );
  }
}
