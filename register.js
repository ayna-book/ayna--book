
/* ============================================================
   AYNA BOOK
   FILE: register.js
   PURPOSE: Personal Free Account Registration
   VERSION: 1.0
   ============================================================ */

import {
  auth,
  database,
  authReady,
  authPersistenceReady
} from "./firebase.js";

import {
  createUserWithEmailAndPassword,
  updateProfile,
  sendEmailVerification,
  deleteUser
} from "https://www.gstatic.com/firebasejs/13.5.0/firebase-auth.js";

import {
  ref,
  get,
  set,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/13.5.0/firebase-database.js";

/* ------------------------------------------------------------
   1. FIREBASE READY CHECK
   ------------------------------------------------------------ */

async function waitForFirebase() {
  await Promise.all([
    authReady,
    authPersistenceReady
  ]);
}

/* ------------------------------------------------------------
   2. INPUT VALIDATION
   ------------------------------------------------------------ */

function validateName(name) {
  const cleanName = String(name || "").trim();

  if (cleanName.length < 2 || cleanName.length > 80) {
    throw new Error("নাম ২ থেকে ৮০ অক্ষরের মধ্যে লিখুন।");
  }

  return cleanName;
}

function validateEmail(email) {
  const cleanEmail = String(email || "")
    .trim()
    .toLowerCase();

  // AYNA BOOK registration: Gmail addresses only.
  const gmailPattern = /^[a-z0-9._%+-]+@gmail\.com$/i;

  if (!gmailPattern.test(cleanEmail)) {
    throw new Error("রেজিস্ট্রেশনের জন্য Gmail ঠিকানা ব্যবহার করুন।");
  }

  return cleanEmail;
}

function validatePassword(password) {
  if (typeof password !== "string") {
    throw new Error("পাসওয়ার্ড লিখুন।");
  }

  if (password.length < 8 || password.length > 50) {
    throw new Error("পাসওয়ার্ড ৮ থেকে ৫০ অক্ষরের মধ্যে হতে হবে।");
  }

  return password;
}

/* ------------------------------------------------------------
   3. GENERATE AYNA ID
   ------------------------------------------------------------ */

function generateAynaId() {
  const randomBytes = new Uint8Array(6);

  crypto.getRandomValues(randomBytes);

  const code = Array.from(randomBytes)
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("")
    .toUpperCase();

  return `AYNA-${code}`;
}

/* ------------------------------------------------------------
   4. CHECK AYNA ID AVAILABILITY
   ------------------------------------------------------------ */

async function createUniqueAynaId() {
  for (let attempt = 0; attempt < 5; attempt++) {
    const aynaId = generateAynaId();

    const idReference = ref(
      database,
      `aynaIds/${aynaId}`
    );

    const snapshot = await get(idReference);

    if (!snapshot.exists()) {
      return aynaId;
    }
  }

  throw new Error("AYNA ID তৈরি করা যায়নি। আবার চেষ্টা করুন।");
}

/* ------------------------------------------------------------
   5. REGISTER ACCOUNT
   ------------------------------------------------------------ */

export async function registerWithEmail({
  fullName,
  email,
  password,
  termsAccepted
}) {
  await waitForFirebase();

  const cleanName = validateName(fullName);
  const cleanEmail = validateEmail(email);
  const cleanPassword = validatePassword(password);

  if (termsAccepted !== true) {
    throw new Error("নিয়ম ও শর্তে সম্মতি দিতে হবে।");
  }

  if (auth.currentUser) {
    throw new Error(
      "নতুন অ্যাকাউন্ট তৈরির আগে বর্তমান অ্যাকাউন্ট থেকে লগআউট করুন।"
    );
  }

  let newUser = null;
  let databaseWriteStarted = false;

  try {
    // Create Firebase Authentication account.
    const credential = await createUserWithEmailAndPassword(
      auth,
      cleanEmail,
      cleanPassword
    );

    newUser = credential.user;

    // Set account display name.
    await updateProfile(newUser, {
      displayName: cleanName
    });

    // Generate unique AYNA ID.
    const aynaId = await createUniqueAynaId();

    // Initial Personal Free Account data.
    const userData = {
      uid: newUser.uid,
      aynaId,
      fullName: cleanName,
      email: cleanEmail,

      accountType: "personal",
      plan: "free",

      status: "active",
      emailVerified: false,

      createdAt: serverTimestamp()
    };

    // Save user profile.
    databaseWriteStarted = true;

    await set(
      ref(database, `users/${newUser.uid}`),
      userData
    );

    // Reserve AYNA ID.
    await set(
      ref(database, `aynaIds/${aynaId}`),
      newUser.uid
    );

    // Send verification email.
    await sendEmailVerification(newUser);

    return {
      success: true,
      uid: newUser.uid,
      aynaId,
      email: cleanEmail,
      accountType: "personal",
      plan: "free",
      message: "অ্যাকাউন্ট তৈরি হয়েছে। Gmail যাচাই করুন।"
    };

  } catch (error) {
    console.error("AYNA BOOK registration error:", error);

    // Attempt to clean up a partially created account.
    if (newUser) {
      try {
        if (databaseWriteStarted) {
          await set(
            ref(database, `users/${newUser.uid}`),
            null
          );
        }

        await deleteUser(newUser);

      } catch (cleanupError) {
        console.error(
          "Registration cleanup error:",
          cleanupError
        );
      }
    }

    const messages = {
      "auth/email-already-in-use":
        "এই Gmail দিয়ে আগে থেকেই অ্যাকাউন্ট আছে।",

      "auth/invalid-email":
        "Gmail ঠিকানাটি সঠিক নয়।",

      "auth/weak-password":
        "আরও শক্তিশালী পাসওয়ার্ড ব্যবহার করুন।",

      "auth/network-request-failed":
        "ইন্টারনেট সংযোগ পরীক্ষা করুন।",

      "auth/too-many-requests":
        "অনেকবার চেষ্টা হয়েছে। পরে আবার চেষ্টা করুন।",

      "PERMISSION_DENIED":
        "Firebase Database Rules অনুমতি দিচ্ছে না।"
    };

    const message =
      messages[error.code] ||
      error.message ||
      "রেজিস্ট্রেশন সম্পন্ন হয়নি।";

    throw new Error(message);
  }
}

/* ============================================================
   END OF register.js
   ============================================================ */
