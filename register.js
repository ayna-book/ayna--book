
/* =====================================================
   AYNA BOOK — SECURE ACCOUNT REGISTRATION
   Firebase SDK: 13.5.0
   Unique AYNA ID reservation
===================================================== */

import {
  auth,
  database
} from "./firebase.js";

import {
  createUserWithEmailAndPassword,
  updateProfile,
  sendEmailVerification,
  deleteUser
} from "https://www.gstatic.com/firebasejs/13.5.0/firebase-auth.js";

import {
  ref,
  set,
  get,
  remove,
  runTransaction,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/13.5.0/firebase-database.js";

/* Generate a random AYNA ID */
function generateAynaId() {
  const bytes = new Uint8Array(8);
  crypto.getRandomValues(bytes);

  const value = Array.from(bytes)
    .map(byte => byte.toString(16).padStart(2, "0"))
    .join("")
    .toUpperCase()
    .slice(0, 12);

  return `AYNA-${value}`;
}

/* Validate registration details */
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

  if (name.length < 2 || name.length > 80) {
    throw new Error("নাম ২ থেকে ৮০ অক্ষরের মধ্যে দিন।");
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

  return {
    name,
    cleanEmail,
    cleanPassword
  };
}

/* Reserve a unique ID in RTDB */
async function reserveUniqueAynaId(uid) {
  for (let attempt = 0; attempt < 10; attempt++) {
    const aynaId = generateAynaId();

    const idRef = ref(
      database,
      `aynaIds/${aynaId}`
    );

    const result = await runTransaction(
      idRef,
      currentValue => {
        if (currentValue === null) {
          return uid;
        }

        return;
      },
      {
        applyLocally: false
      }
    );

    if (result.committed && result.snapshot.val() === uid) {
      return aynaId;
    }
  }

  throw new Error(
    "ইউনিক AYNA ID তৈরি করা যায়নি। আবার চেষ্টা করুন।"
  );
}

/* Main registration */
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
  let aynaId = null;
  let profileCreated = false;

  try {
    /* 1. Create Authentication account */
    const credential = await createUserWithEmailAndPassword(
      auth,
      cleanEmail,
      cleanPassword
    );

    user = credential.user;

    /* 2. Reserve unique AYNA ID */
    aynaId = await reserveUniqueAynaId(user.uid);

    /* 3. Set Auth display name */
    await updateProfile(user, {
      displayName: name
    });

    /* 4. Create user profile */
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

    /* 5. Send verification email */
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
    console.error("AYNA registration error:", error);

    /* Remove incomplete profile */
    if (user && profileCreated) {
      try {
        await remove(
          ref(database, `users/${user.uid}`)
        );
      } catch (cleanupError) {
        console.warn("Profile cleanup failed:", cleanupError);
      }
    }

    /* Release reserved ID */
    if (user && aynaId) {
      try {
        const idRef = ref(
          database,
          `aynaIds/${aynaId}`
        );

        const snapshot = await get(idRef);

        if (snapshot.val() === user.uid) {
          await remove(idRef);
        }
      } catch (cleanupError) {
        console.warn("AYNA ID cleanup failed:", cleanupError);
      }
    }

    /* Delete incomplete Auth account */
    if (user) {
      try {
        await deleteUser(user);
      } catch (deleteError) {
        console.warn("Auth cleanup failed:", deleteError);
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
        "Firebase Database Rules পরীক্ষা করুন।"
    };

    throw new Error(
      messages[error.code] ||
      error.message ||
      "রেজিস্ট্রেশন সম্পন্ন করা যায়নি।"
    );
  }
}
