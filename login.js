
/* =========================================================
   AYNA BOOK — UNIFIED LOGIN ENGINE
   Version: 2.0.0
   Firebase SDK: 13.5.0

   Compatible with:
   - firebase.js
   - app.js
   - auth-engine.js
   - user-engine.js
========================================================= */

import {
  aynaReady,
  aynaAuth,
  aynaUser
} from './app.js';

/* =========================================================
   1. LOGIN
========================================================= */

export async function loginAccount({
  email,
  password
} = {}) {

  const cleanEmail = String(email ?? '')
    .trim()
    .toLowerCase();

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
    throw new Error('সঠিক ইমেইল ঠিকানা লিখুন।');
  }

  if (
    typeof password !== 'string' ||
    password.length < 8 ||
    password.length > 50
  ) {
    throw new Error('সঠিক পাসওয়ার্ড লিখুন।');
  }

  await aynaReady;

  /* Firebase Authentication */

  const authResult = await aynaAuth.login({
    email: cleanEmail,
    password
  });

  if (!authResult?.success || !authResult.user?.uid) {
    throw new Error('Login সম্পন্ন হয়নি।');
  }

  /* Refresh verification status */

  const refreshedUser = await aynaAuth.refreshUser();

  if (!refreshedUser) {
    throw new Error('ব্যবহারকারীর তথ্য পাওয়া যায়নি।');
  }

  /* Require verified email */

  if (!refreshedUser.emailVerified) {

    let verificationSent = false;

    try {
      await aynaAuth.sendVerification();
      verificationSent = true;
    } catch (error) {
      console.warn(
        '[AYNA] Verification email failed:',
        error
      );
    }

    await aynaAuth.logout();

    throw new Error(
      verificationSent
        ? 'আপনার ইমেইল যাচাই করা হয়নি। ইমেইলে পাঠানো লিংকে ক্লিক করে আবার Login করুন।'
        : 'ইমেইল যাচাই করা হয়নি। Verification email পাঠানো যায়নি। পরে আবার চেষ্টা করুন।'
    );
  }

  /* Load existing profile */

  let profile;

  try {

    profile = await aynaUser.getProfile(
      refreshedUser.uid
    );

  } catch (error) {

    await aynaAuth.logout();

    throw new Error(
      'AYNA Profile পড়া যায়নি। Database Rules ও ইন্টারনেট পরীক্ষা করুন।'
    );
  }

  if (!profile) {

    await aynaAuth.logout();

    throw new Error(
      'আপনার Firebase অ্যাকাউন্ট আছে, কিন্তু AYNA Profile পাওয়া যায়নি। Registration Profile Recovery প্রয়োজন।'
    );
  }

  if (
    profile.uid !== refreshedUser.uid ||
    !profile.aynaId ||
    profile.status !== 'active'
  ) {

    await aynaAuth.logout();

    throw new Error(
      'আপনার AYNA Profile যাচাই করা যায়নি অথবা অ্যাকাউন্ট সক্রিয় নয়।'
    );
  }

  return Object.freeze({
    success: true,
    user: refreshedUser,
    profile,
    aynaId: profile.aynaId,
    message: 'AYNA BOOK Login সফল হয়েছে।'
  });
}

/* =========================================================
   2. LOGOUT
========================================================= */

export async function logoutUser() {

  await aynaReady;

  await aynaAuth.logout();

  return {
    success: true,
    message: 'আপনি নিরাপদে Logout করেছেন।'
  };
}

/* =========================================================
   3. CURRENT LOGIN USER
========================================================= */

export async function getLoginUser() {

  await aynaReady;

  const user = aynaAuth.getCurrentUser();

  if (!user) return null;

  const profile = await aynaUser.getProfile(
    user.uid
  );

  return {
    user,
    profile
  };
}

/* =========================================================
   4. AUTH STATE LISTENER
========================================================= */

export function observeLoginState(callback, onError) {

  if (typeof callback !== 'function') {
    throw new TypeError(
      'Callback function প্রয়োজন।'
    );
  }

  return aynaAuth.observeAuth(
    async user => {

      if (!user) {
        callback(null);
        return;
      }

      try {

        const profile = await aynaUser.getProfile(
          user.uid
        );

        callback({
          user,
          profile
        });

      } catch (error) {

        if (typeof onError === 'function') {
          onError(error);
        } else {
          console.error(
            '[AYNA] Login state error:',
            error
          );
        }
      }
    },

    onError
  );
}

/* =========================================================
   5. PASSWORD RESET
========================================================= */

export async function resetLoginPassword(email) {

  await aynaReady;

  return aynaAuth.resetPassword(email);
}

/* =========================================================
   6. EMAIL VERIFICATION
========================================================= */

export async function resendVerificationEmail() {

  await aynaReady;

  return aynaAuth.sendVerification();
}

/* =========================================================
   END — AYNA LOGIN ENGINE
========================================================= */
