
/* =========================================================
   AYNA BOOK — UNIFIED REGISTRATION
   Version: 2.0.0
   Firebase SDK: 13.5.0

   Uses:
   - app.js
   - auth-engine.js
   - user-engine.js

   One Auth account + One AYNA ID + One user profile
========================================================= */

import {
  aynaReady,
  aynaAuth,
  aynaUser
} from './app.js';

/* =========================================================
   1. VALIDATE REGISTRATION INPUT
========================================================= */

function validateRegistration({
  fullName,
  email,
  password,
  termsAccepted
} = {}) {

  const name = String(fullName ?? '')
    .trim()
    .replace(/\s+/g, ' ');

  const cleanEmail = String(email ?? '')
    .trim()
    .toLowerCase();

  if (name.length < 2 || name.length > 80) {
    throw new Error(
      'নাম ২ থেকে ৮০ অক্ষরের মধ্যে লিখুন।'
    );
  }

  if (/[<>\u0000-\u001F]/.test(name)) {
    throw new Error(
      'নামে অসমর্থিত অক্ষর রয়েছে।'
    );
  }

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
    throw new Error(
      'সঠিক ইমেইল ঠিকানা লিখুন।'
    );
  }

  if (
    typeof password !== 'string' ||
    password.length < 8 ||
    password.length > 50
  ) {
    throw new Error(
      'পাসওয়ার্ড ৮ থেকে ৫০ অক্ষরের মধ্যে হতে হবে।'
    );
  }

  if (termsAccepted !== true) {
    throw new Error(
      'Terms & Conditions গ্রহণ করুন।'
    );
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

  /* Validate before contacting Firebase */

  const details = validateRegistration(input);

  /* Wait until all application engines are ready */

  await aynaReady;

  /* Prevent accidental duplicate registration */

  if (aynaAuth.getCurrentUser()) {
    throw new Error(
      'আপনি ইতিমধ্যে Login করা অবস্থায় আছেন।'
    );
  }

  /* Step 1: Create Firebase Authentication account */

  const authResult = await aynaAuth.register({
    email: details.email,
    password: details.password,
    displayName: details.fullName
  });

  if (!authResult?.success || !authResult.user?.uid) {
    throw new Error(
      'Firebase Authentication account তৈরি হয়নি।'
    );
  }

  /* Step 2: Create unique AYNA ID and RTDB profile */

  let profileResult;

  try {

    profileResult = await aynaUser.createProfile({
      fullName: details.fullName
    });

  } catch (error) {

    /*
      Auth account is intentionally NOT deleted here.
      The user can retry profile creation without
      registering another account.
    */

    const recoveryError = new Error(
      'অ্যাকাউন্ট তৈরি হয়েছে, কিন্তু AYNA Profile সম্পন্ন হয়নি। ' +
      'ইন্টারনেট ও Firebase Database Rules পরীক্ষা করে ' +
      'completeRegistrationProfile() দিয়ে আবার চেষ্টা করুন।'
    );

    recoveryError.code = 'AYNA_PROFILE_CREATION_FAILED';
    recoveryError.cause = error;
    recoveryError.uid = authResult.user.uid;

    throw recoveryError;
  }

  /* Step 3: Return registration result */

  return Object.freeze({
    success: true,

    uid: authResult.user.uid,

    aynaId: profileResult.profile.aynaId,

    profile: profileResult.profile,

    profileCreated: profileResult.created,

    verificationSent: authResult.verificationSent,

    message: 'AYNA BOOK অ্যাকাউন্ট তৈরি হয়েছে।'
  });
}

/* =========================================================
   3. RETRY PROFILE CREATION
   Use if Auth succeeded but profile creation failed.
========================================================= */

export async function completeRegistrationProfile({
  fullName
} = {}) {

  await aynaReady;

  const currentUser = aynaAuth.getCurrentUser();

  if (!currentUser) {
    throw new Error(
      'আগে তৈরি করা অ্যাকাউন্টে Login করুন।'
    );
  }

  const result = await aynaUser.ensureProfile({
    fullName: fullName || currentUser.displayName
  });

  if (!result?.profile?.aynaId) {
    throw new Error(
      'AYNA ID পাওয়া যায়নি। আবার চেষ্টা করুন।'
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
   4. END — UNIFIED REGISTRATION ENGINE
========================================================= */
