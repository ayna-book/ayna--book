
import {
  auth,
  authPersistenceReady,
  db
} from "./firebase.js";

import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut,
  sendEmailVerification,
  onAuthStateChanged,
  reload,
  updateProfile
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";

import {
  doc,
  setDoc,
  getDoc,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

// =====================================================
// AYNA BOOK — AUTHENTICATION SYSTEM
// Firebase SDK 10.12.2
// =====================================================

await authPersistenceReady;

// ERROR MESSAGE
export function getAuthErrorMessage(error) {
  const code = error?.code || "";

  const messages = {
    "auth/email-already-in-use":
      "এই ইমেইল দিয়ে ইতিমধ্যে অ্যাকাউন্ট আছে।",

    "auth/invalid-email":
      "সঠিক ইমেইল ঠিকানা লিখুন।",

    "auth/weak-password":
      "আরও শক্তিশালী Password ব্যবহার করুন।",

    "auth/operation-not-allowed":
      "Firebase Console-এ Email/Password Login চালু করুন।",

    "auth/api-key-not-valid":
      "Firebase API Key সঠিক নয়।",

    "auth/network-request-failed":
      "ইন্টারনেট সংযোগ পরীক্ষা করুন।",

    "auth/too-many-requests":
      "অনেকবার চেষ্টা করা হয়েছে। কিছুক্ষণ পর চেষ্টা করুন।",

    "auth/invalid-credential":
      "ইমেইল অথবা Password সঠিক নয়।",

    "permission-denied":
      "Firestore Rules অনুমতি দিচ্ছে না।"
  };

  return messages[code] || error?.message || "একটি সমস্যা হয়েছে।";
}

// REGISTER USER
export async function registerUser({
  fullName,
  email,
  password
}) {
  let user = null;

  try {
    if (!fullName || !email || !password) {
      throw new Error("সব প্রয়োজনীয় তথ্য পূরণ করুন।");
    }

    if (password.length < 8 || password.length > 50) {
      throw new Error("Password ৮ থেকে ৫০ অক্ষরের মধ্যে হতে হবে।");
    }

    const normalizedEmail = email.trim().toLowerCase();

    // STEP 1: CREATE AUTH ACCOUNT
    const credential = await createUserWithEmailAndPassword(
      auth,
      normalizedEmail,
      password
    );

    user = credential.user;

    // STEP 2: UPDATE AUTH PROFILE
    await updateProfile(user, {
      displayName: fullName.trim()
    });

    // STEP 3: CREATE FIRESTORE PROFILE
    await setDoc(doc(db, "users", user.uid), {
      uid: user.uid,
      fullName: fullName.trim(),
      email: normalizedEmail,
      country: "",
      phone: "",
      photoURL: "",
      emailVerified: false,
      status: "active",
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp()
    });

    // STEP 4: SEND VERIFICATION EMAIL
    await sendEmailVerification(user);

    return {
      success: true,
      user,
      emailVerificationSent: true
    };

  } catch (error) {
    console.error("Registration Error:", error);

    // Account may already exist even if a later step failed.
    return {
      success: false,
      accountCreated: Boolean(user),
      user,
      error: getAuthErrorMessage(error),
      code: error?.code || "unknown"
    };
  }
}

// LOGIN USER
export async function loginUser({ email, password }) {
  try {
    await authPersistenceReady;

    const credential = await signInWithEmailAndPassword(
      auth,
      email.trim().toLowerCase(),
      password
    );

    const user = credential.user;

    await reload(user);

    if (!user.emailVerified) {
      return {
        success: false,
        verificationRequired: true,
        user,
        error: "আপনার ইমেইল Verification সম্পন্ন করুন।"
      };
    }

    return {
      success: true,
      user
    };

  } catch (error) {
    return {
      success: false,
      error: getAuthErrorMessage(error),
      code: error?.code || "unknown"
    };
  }
}

// RESEND VERIFICATION EMAIL
export async function resendVerificationEmail() {
  try {
    await authPersistenceReady;

    const user = auth.currentUser;

    if (!user) {
      throw new Error("প্রথমে Login করুন।");
    }

    await reload(user);

    if (user.emailVerified) {
      return {
        success: true,
        alreadyVerified: true
      };
    }

    await sendEmailVerification(user);

    return {
      success: true,
      emailVerificationSent: true
    };

  } catch (error) {
    return {
      success: false,
      error: getAuthErrorMessage(error),
      code: error?.code || "unknown"
    };
  }
}

// CHECK VERIFICATION
export async function refreshVerificationStatus() {
  try {
    const user = auth.currentUser;

    if (!user) return false;

    await reload(user);

    if (user.emailVerified) {
      await setDoc(
        doc(db, "users", user.uid),
        {
          emailVerified: true,
          updatedAt: serverTimestamp()
        },
        { merge: true }
      );
    }

    return user.emailVerified;

  } catch (error) {
    console.error("Verification Check Error:", error);
    return false;
  }
}

// GET CURRENT USER
export function getCurrentUser() {
  return auth.currentUser;
}

// OBSERVE AUTH STATE
export function observeAuthState(callback) {
  return onAuthStateChanged(auth, callback);
}

// LOGOUT
export async function logoutUser() {
  try {
    await signOut(auth);
    return { success: true };
  } catch (error) {
    return {
      success: false,
      error: getAuthErrorMessage(error)
    };
  }
}
