
/* =========================================================
   AYNA BOOK
   FILE: auth.js
   FIREBASE AUTHENTICATION
   SDK: 10.12.2
   ========================================================= */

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

// =========================================================
// 1. WAIT FOR AUTH PERSISTENCE
// =========================================================

await authPersistenceReady;

// =========================================================
// 2. REGISTRATION
// =========================================================

export async function registerUser({
  fullName,
  email,
  password
}) {
  try {
    if (!fullName || !email || !password) {
      throw new Error("সব তথ্য পূরণ করুন।");
    }

    if (password.length < 8) {
      throw new Error("Password কমপক্ষে ৮ অক্ষরের হতে হবে।");
    }

    const credential =
      await createUserWithEmailAndPassword(
        auth,
        email.trim(),
        password
      );

    const user = credential.user;

    await updateProfile(user, {
      displayName: fullName.trim()
    });

    await setDoc(doc(db, "users", user.uid), {
      uid: user.uid,
      fullName: fullName.trim(),
      email: user.email,
      emailVerified: false,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp()
    });

    await sendEmailVerification(user);

    return {
      success: true,
      user,
      message: "অ্যাকাউন্ট তৈরি হয়েছে। Gmail যাচাই করুন।"
    };

  } catch (error) {
    console.error("Registration error:", error);

    return {
      success: false,
      error: getAuthErrorMessage(error)
    };
  }
}

// =========================================================
// 3. LOGIN
// =========================================================

export async function loginUser(email, password) {
  try {
    if (!email || !password) {
      throw new Error("Email ও Password লিখুন।");
    }

    const credential =
      await signInWithEmailAndPassword(
        auth,
        email.trim(),
        password
      );

    await reload(credential.user);

    if (!credential.user.emailVerified) {
      await signOut(auth);

      return {
        success: false,
        verificationRequired: true,
        error: "আপনার Gmail এখনো Verify হয়নি।"
      };
    }

    return {
      success: true,
      user: credential.user,
      message: "Login সফল হয়েছে।"
    };

  } catch (error) {
    console.error("Login error:", error);

    return {
      success: false,
      error: getAuthErrorMessage(error)
    };
  }
}

// =========================================================
// 4. RESEND VERIFICATION EMAIL
// =========================================================

export async function resendVerificationEmail(
  email,
  password
) {
  try {
    const credential =
      await signInWithEmailAndPassword(
        auth,
        email.trim(),
        password
      );

    await reload(credential.user);

    if (credential.user.emailVerified) {
      await signOut(auth);

      return {
        success: true,
        message: "আপনার Email ইতিমধ্যে Verify করা হয়েছে।"
      };
    }

    await sendEmailVerification(credential.user);

    await signOut(auth);

    return {
      success: true,
      message: "Verification Email পাঠানো হয়েছে।"
    };

  } catch (error) {
    return {
      success: false,
      error: getAuthErrorMessage(error)
    };
  }
}

// =========================================================
// 5. LOGOUT
// =========================================================

export async function logoutUser() {
  try {
    await signOut(auth);

    return {
      success: true,
      message: "Logout সফল হয়েছে।"
    };

  } catch (error) {
    console.error("Logout error:", error);

    return {
      success: false,
      error: getAuthErrorMessage(error)
    };
  }
}

// =========================================================
// 6. CURRENT USER
// =========================================================

export function getCurrentUser() {
  return auth.currentUser;
}

// =========================================================
// 7. AUTH STATE LISTENER
// =========================================================

export function observeAuthState(callback) {
  return onAuthStateChanged(auth, callback);
}

// =========================================================
// 8. REFRESH EMAIL VERIFICATION STATUS
// =========================================================

export async function refreshVerificationStatus() {
  try {
    const user = auth.currentUser;

    if (!user) {
      return false;
    }

    await reload(user);

    return user.emailVerified;

  } catch (error) {
    console.error(error);
    return false;
  }
}

// =========================================================
// 9. AUTH ERROR MESSAGES
// =========================================================

export function getAuthErrorMessage(error) {
  const messages = {
    "auth/email-already-in-use":
      "এই Email দিয়ে আগে থেকেই অ্যাকাউন্ট আছে।",

    "auth/invalid-email":
      "সঠিক Email Address লিখুন।",

    "auth/weak-password":
      "আরও শক্তিশালী Password ব্যবহার করুন।",

    "auth/invalid-credential":
      "Email অথবা Password সঠিক নয়।",

    "auth/user-not-found":
      "এই Email দিয়ে কোনো অ্যাকাউন্ট পাওয়া যায়নি।",

    "auth/wrong-password":
      "Password সঠিক নয়।",

    "auth/too-many-requests":
      "অনেকবার চেষ্টা হয়েছে। কিছুক্ষণ পর আবার চেষ্টা করুন।",

    "auth/network-request-failed":
      "ইন্টারনেট সংযোগ পরীক্ষা করুন।",

    "auth/api-key-not-valid":
      "Firebase API Key যাচাই করুন।",

    "permission-denied":
      "Firestore Rules অনুমতি দিচ্ছে না।"
  };

  return messages[error.code] ||
    error.message ||
    "একটি সমস্যা হয়েছে। আবার চেষ্টা করুন।";
}

console.log("AYNA BOOK Authentication module loaded.");
