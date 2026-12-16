
/* =========================================================
   AYNA BOOK — LOGIN ENGINE
   Version: 3.0.0
   Requires: app.js, auth-engine.js, user-engine.js
========================================================= */

import {
  aynaReady,
  aynaAuth,
  aynaUser
} from "./app.js";

/* =========================================================
   1. INPUT VALIDATION
========================================================= */

function validateLoginInput({ email, password } = {}) {
  const cleanEmail = String(email ?? "")
    .trim()
    .toLowerCase();

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
    throw new Error("সঠিক ইমেইল ঠিকানা লিখুন।");
  }

  if (
    typeof password !== "string" ||
    password.length < 8 ||
    password.length > 50
  ) {
    throw new Error("পাসওয়ার্ড সঠিক নয়।");
  }

  return { email: cleanEmail, password };
}

/* =========================================================
   2. LOGIN ACCOUNT
========================================================= */

export async function loginAccount(input = {}) {
  const details = validateLoginInput(input);

  await aynaReady;

  if (aynaAuth.getCurrentUser()) {
    throw new Error("আপনি ইতিমধ্যে Login করা অবস্থায় আছেন।");
  }

  const authResult = await aynaAuth.login(details);

  if (!authResult?.success || !authResult.user?.uid) {
    throw new Error("Login সম্পন্ন হয়নি।");
  }

  try {
    const user = await aynaAuth.refreshUser();

    if (!user) {
      throw new Error("ব্যবহারকারীর তথ্য পাওয়া যায়নি।");
    }

    if (!user.emailVerified) {
      let sent = false;

      try {
        await aynaAuth.sendVerification();
        sent = true;
      } catch (error) {
        console.warn("[AYNA] Verification email failed:", error);
      }

      await aynaAuth.logout();

      throw new Error(
        sent
          ? "আপনার ইমেইল যাচাই করা হয়নি। ইমেইলের লিংকে ক্লিক করে আবার Login করুন।"
          : "ইমেইল যাচাই হয়নি এবং Verification email পাঠানো যায়নি।"
      );
    }

    const profile = await aynaUser.getProfile(user.uid);

    if (!profile) {
      throw new Error(
        "AYNA Profile পাওয়া যায়নি। Profile Recovery প্রয়োজন।"
      );
    }

    if (
      profile.uid !== user.uid ||
      !/^AYNA-[A-F0-9]{12}$/.test(profile.aynaId || "") ||
      profile.status !== "active"
    ) {
      throw new Error(
        "AYNA Profile যাচাই করা যায়নি অথবা অ্যাকাউন্ট সক্রিয় নয়।"
      );
    }

    return Object.freeze({
      success: true,
      user,
      profile,
      aynaId: profile.aynaId,
      message: "AYNA BOOK Login সফল হয়েছে।"
    });

  } catch (error) {
    await aynaAuth.logout().catch(logoutError => {
      console.error("[AYNA] Logout after login failure:", logoutError);
    });

    throw error;
  }
}

/* =========================================================
   3. LOGOUT
========================================================= */

export async function logoutUser() {
  await aynaReady;

  await aynaAuth.logout();

  return {
    success: true,
    message: "আপনি নিরাপদে Logout করেছেন।"
  };
}

/* =========================================================
   4. GET CURRENT USER
========================================================= */

export async function getLoginUser() {
  await aynaReady;

  const user = aynaAuth.getCurrentUser();

  if (!user) return null;

  const profile = await aynaUser.getProfile(user.uid);

  return {
    user,
    profile
  };
}

/* =========================================================
   5. AUTH STATE OBSERVER
========================================================= */

export function observeLoginState(callback, onError) {
  if (typeof callback !== "function") {
    throw new TypeError("Callback function প্রয়োজন।");
  }

  return aynaAuth.observeAuth(
    async user => {
      if (!user) {
        callback(null);
        return;
      }

      try {
        const profile = await aynaUser.getProfile(user.uid);

        callback({
          user,
          profile
        });

      } catch (error) {
        if (typeof onError === "function") {
          onError(error);
        } else {
          console.error("[AYNA] Login observer:", error);
        }
      }
    },
    onError
  );
}

/* =========================================================
   6. PASSWORD RESET
========================================================= */

export async function resetLoginPassword(email) {
  await aynaReady;

  const cleanEmail = String(email ?? "")
    .trim()
    .toLowerCase();

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
    throw new Error("সঠিক ইমেইল ঠিকানা লিখুন।");
  }

  return aynaAuth.resetPassword(cleanEmail);
}

/* =========================================================
   7. RESEND EMAIL VERIFICATION
========================================================= */

export async function resendVerificationEmail() {
  await aynaReady;

  const user = aynaAuth.getCurrentUser();

  if (!user) {
    throw new Error("আগে আপনার অ্যাকাউন্টে Login করুন।");
  }

  if (user.emailVerified) {
    throw new Error("আপনার ইমেইল ইতিমধ্যে যাচাই করা হয়েছে।");
  }

  return aynaAuth.sendVerification();
}

/* =========================================================
   END — AYNA LOGIN ENGINE 3.0.0
========================================================= */
