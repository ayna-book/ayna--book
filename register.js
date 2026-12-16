
/* =========================================================
   AYNA BOOK — REGISTRATION ENGINE
   Version: 3.0.0
   Requires: app.js, auth-engine.js, user-engine.js

   Registration flow:
   1. Validate input
   2. Create Firebase Auth account
   3. Create unique AYNA ID
   4. Create RTDB profile
   5. Send email verification
========================================================= */

import {
  aynaReady,
  aynaAuth,
  aynaUser
} from "./app.js";

/* =========================================================
   1. VALIDATE REGISTRATION
========================================================= */

function validateRegistration({
  fullName,
  email,
  password,
  termsAccepted
} = {}) {
  const name = String(fullName ?? "")
    .trim()
    .replace(/\s+/g, " ");

  const cleanEmail = String(email ?? "")
    .trim()
    .toLowerCase();

  if (name.length < 2 || name.length > 80) {
    throw new Error("নাম ২ থেকে ৮০ অক্ষরের মধ্যে লিখুন।");
  }

  if (/[<>\u0000-\u001F]/.test(name)) {
    throw new Error("নামে অসমর্থিত অক্ষর রয়েছে।");
  }

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
    throw new Error("সঠিক ইমেইল ঠিকানা লিখুন।");
  }

  if (
    typeof password !== "string" ||
    password.length < 8 ||
    password.length > 50
  ) {
    throw new Error(
      "পাসওয়ার্ড ৮ থেকে ৫০ অক্ষরের মধ্যে হতে হবে।"
    );
  }

  if (termsAccepted !== true) {
    throw new Error("Terms & Conditions গ্রহণ করুন।");
  }

  return {
    fullName: name,
    email: cleanEmail,
    password
  };
}

/* =========================================================
   2. REGISTER ACCOUNT
========================================================= */

export async function registerAccount(input = {}) {
  const details = validateRegistration(input);

  await aynaReady;

  if (aynaAuth.getCurrentUser()) {
    throw new Error(
      "আপনি ইতিমধ্যে Login করা অবস্থায় আছেন।"
    );
  }

  /* Create Firebase Authentication account */

  const authResult = await aynaAuth.register({
    email: details.email,
    password: details.password,
    displayName: details.fullName
  });

  if (!authResult?.success || !authResult.user?.uid) {
    throw new Error(
      "Firebase Authentication account তৈরি হয়নি।"
    );
  }

  /* Create AYNA user profile */

  let profileResult;

  try {
    profileResult = await aynaUser.createProfile({
      fullName: details.fullName
    });

  } catch (error) {
    const recoveryError = new Error(
      "Firebase অ্যাকাউন্ট তৈরি হয়েছে, কিন্তু AYNA Profile তৈরি হয়নি। " +
      "একই অ্যাকাউন্ট দিয়ে Profile Recovery চেষ্টা করুন।"
    );

    recoveryError.code = "AYNA_PROFILE_CREATION_FAILED";
    recoveryError.cause = error;
    recoveryError.uid = authResult.user.uid;

    throw recoveryError;
  }

  if (!profileResult?.profile?.aynaId) {
    throw new Error(
      "AYNA ID তৈরি হয়নি। Profile Recovery প্রয়োজন।"
    );
  }

  return Object.freeze({
    success: true,
    uid: authResult.user.uid,
    aynaId: profileResult.profile.aynaId,
    profile: profileResult.profile,
    profileCreated: profileResult.created,
    verificationSent: Boolean(authResult.verificationSent),
    message: "AYNA BOOK অ্যাকাউন্ট তৈরি হয়েছে।"
  });
}

/* =========================================================
   3. COMPLETE FAILED PROFILE CREATION
========================================================= */

export async function completeRegistrationProfile({
  fullName
} = {}) {
  await aynaReady;

  const currentUser = aynaAuth.getCurrentUser();

  if (!currentUser) {
    throw new Error(
      "আগে তৈরি করা অ্যাকাউন্টে Login করুন।"
    );
  }

  const result = await aynaUser.ensureProfile({
    fullName: fullName || currentUser.displayName
  });

  if (!result?.profile?.aynaId) {
    throw new Error(
      "AYNA ID পাওয়া যায়নি। আবার চেষ্টা করুন।"
    );
  }

  return Object.freeze({
    success: true,
    uid: result.profile.uid,
    aynaId: result.profile.aynaId,
    profile: result.profile,
    created: result.created
  });
}

/* =========================================================
   4. CHECK REGISTRATION STATUS
========================================================= */

export async function getRegistrationStatus() {
  await aynaReady;

  const user = aynaAuth.getCurrentUser();

  if (!user) {
    return {
      authenticated: false,
      profileExists: false,
      emailVerified: false
    };
  }

  const profile = await aynaUser.getProfile(user.uid);

  return {
    authenticated: true,
    profileExists: Boolean(profile),
    emailVerified: Boolean(user.emailVerified),
    uid: user.uid,
    aynaId: profile?.aynaId || null,
    profile
  };
}

/* =========================================================
   END — AYNA REGISTRATION ENGINE 3.0.0
========================================================= */
