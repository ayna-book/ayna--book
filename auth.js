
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
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

await authPersistenceReady;

// Firebase Error Message
export function getAuthErrorMessage(error) {
  const messages = {
    "auth/email-already-in-use": "এই ইমেইল দিয়ে ইতিমধ্যে অ্যাকাউন্ট আছে। Login করুন।",
    "auth/invalid-email": "সঠিক ইমেইল ঠিকানা লিখুন।",
    "auth/weak-password": "আরও শক্তিশালী Password ব্যবহার করুন।",
    "auth/operation-not-allowed": "Firebase Console-এ Email/Password Login চালু করুন।",
    "auth/api-key-not-valid": "Firebase API Key সঠিক নয়।",
    "auth/network-request-failed": "ইন্টারনেট সংযোগ পরীক্ষা করুন।",
    "auth/too-many-requests": "অনেকবার চেষ্টা হয়েছে। কিছুক্ষণ পর আবার চেষ্টা করুন।",
    "auth/invalid-credential": "ইমেইল অথবা Password সঠিক নয়।",
    "auth/user-disabled": "এই অ্যাকাউন্টটি বন্ধ করা হয়েছে।",
    "auth/user-not-found": "এই ইমেইলে কোনো অ্যাকাউন্ট পাওয়া যায়নি।",
    "auth/wrong-password": "Password সঠিক নয়।",
    "permission-denied": "Firestore Rules অনুমতি দিচ্ছে না।"
  };

  return messages[error?.code] || error?.message || "একটি সমস্যা হয়েছে।";
}

// REGISTER USER
export async function registerUser({ fullName, email, password }) {
  let user = null;

  try {
    await authPersistenceReady;

    const normalizedEmail = String(email || "").trim().toLowerCase();
    const normalizedName = String(fullName || "").trim();

    if (!normalizedName || !normalizedEmail || !password) {
      throw new Error("সব প্রয়োজনীয় তথ্য পূরণ করুন।");
    }

    if (password.length < 8 || password.length > 50) {
      throw new Error("Password ৮ থেকে ৫০ অক্ষরের মধ্যে হতে হবে।");
    }

    const credential = await createUserWithEmailAndPassword(
      auth,
      normalizedEmail,
      password
    );

    user = credential.user;

    // Auth profile update
    try {
      await updateProfile(user, {
        displayName: normalizedName
      });
    } catch (error) {
      console.error("Auth profile update error:", error);
    }

    // Verification email is independent of account creation.
    let emailVerificationSent = false;
    let verificationError = null;

    try {
      await sendEmailVerification(user);
      emailVerificationSent = true;
    } catch (error) {
      verificationError = getAuthErrorMessage(error);
      console.error("Verification email error:", error);
    }

    return {
      success: true,
      user,
      accountCreated: true,
      emailVerificationSent,
      verificationError
    };

  } catch (error) {
    console.error("Registration Error:", error);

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

    const normalizedEmail = String(email || "").trim().toLowerCase();

    const credential = await signInWithEmailAndPassword(
      auth,
      normalizedEmail,
      password
    );

    const user = credential.user;

    await reload(user);

    if (!user.emailVerified) {
      return {
        success: false,
        verificationRequired: true,
        user,
        error: "আপনার ইমেইল এখনো Verify হয়নি। Gmail Inbox ও Spam পরীক্ষা করুন।"
      };
    }

    return {
      success: true,
      user
    };

  } catch (error) {
    console.error("Login Error:", error);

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
      return { success: true, alreadyVerified: true };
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

// CURRENT USER
export function getCurrentUser() {
  return auth.currentUser;
}

// AUTH STATE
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
