
/* =========================================================
   AYNA BOOK — AUTHENTICATION ENGINE
   Version: 1.0.0
   Firebase SDK: 13.5.0
   Compatible with: app.js + core-engine.js
========================================================= */

import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut,
  onAuthStateChanged,
  sendEmailVerification,
  sendPasswordResetEmail,
  updateProfile,
  reload,
  setPersistence,
  browserLocalPersistence
} from 'https://www.gstatic.com/firebasejs/13.5.0/firebase-auth.js';

/* =========================================================
   1. ERROR MESSAGES
========================================================= */

function getAuthError(error) {
  const messages = {
    'auth/email-already-in-use':
      'এই Email দিয়ে ইতিমধ্যে অ্যাকাউন্ট তৈরি হয়েছে।',
    'auth/invalid-email':
      'সঠিক Email Address লিখুন।',
    'auth/weak-password':
      'Password আরও শক্তিশালী করুন।',
    'auth/invalid-credential':
      'Email অথবা Password সঠিক নয়।',
    'auth/user-disabled':
      'এই অ্যাকাউন্টটি বন্ধ রয়েছে।',
    'auth/too-many-requests':
      'অনেকবার চেষ্টা হয়েছে। কিছুক্ষণ পরে আবার চেষ্টা করুন।',
    'auth/network-request-failed':
      'ইন্টারনেট সংযোগ পরীক্ষা করুন।',
    'auth/operation-not-allowed':
      'Firebase Console-এ Email/Password Login চালু করুন।',
    'auth/requires-recent-login':
      'এই কাজের জন্য আবার Login করতে হবে।'
  };

  return {
    code: error?.code || 'auth/unknown',
    message:
      messages[error?.code] ||
      'Authentication সম্পন্ন হয়নি। আবার চেষ্টা করুন।'
  };
}

/* =========================================================
   2. VALIDATION
========================================================= */

function normalizeEmail(email) {
  return String(email ?? '').trim().toLowerCase();
}

function validateEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

function validatePassword(password) {
  return typeof password === 'string' &&
    password.length >= 8 &&
    password.length <= 50;
}

function validateName(name) {
  const value = String(name ?? '')
    .trim()
    .replace(/\s+/g, ' ');

  return value.length >= 2 && value.length <= 80
    ? value
    : null;
}

/* =========================================================
   3. SAFE USER DATA
========================================================= */

function publicUser(user) {
  if (!user) return null;

  return Object.freeze({
    uid: user.uid,
    email: user.email || null,
    displayName: user.displayName || null,
    photoURL: user.photoURL || null,
    emailVerified: Boolean(user.emailVerified),
    isAnonymous: Boolean(user.isAnonymous)
  });
}

/* =========================================================
   4. CREATE AUTH ENGINE
========================================================= */

export function createAynaAuthEngine({
  auth,
  rememberUser = true,
  language = 'en'
} = {}) {

  if (!auth) {
    throw new Error(
      'AYNA Auth: Firebase Auth instance is required.'
    );
  }

  auth.languageCode = language;

  let initialized = false;
  let initializePromise = null;

  /* =======================================================
     5. INITIALIZE
  ======================================================= */

  async function initialize() {
    if (initialized) return true;

    if (initializePromise) {
      return initializePromise;
    }

    initializePromise = (async () => {
      if (rememberUser) {
        await setPersistence(
          auth,
          browserLocalPersistence
        );
      }

      initialized = true;
      return true;
    })();

    try {
      return await initializePromise;
    } catch (error) {
      initializePromise = null;
      throw new Error(getAuthError(error).message);
    }
  }

  /* =======================================================
     6. REGISTER
  ======================================================= */

  async function register({
    email,
    password,
    displayName
  } = {}) {

    await initialize();

    const cleanEmail = normalizeEmail(email);
    const cleanName = validateName(displayName);

    if (!validateEmail(cleanEmail)) {
      throw new Error('সঠিক Email Address লিখুন।');
    }

    if (!validatePassword(password)) {
      throw new Error(
        'Password ৮ থেকে ৫০ অক্ষরের মধ্যে হতে হবে।'
      );
    }

    if (!cleanName) {
      throw new Error(
        'নাম ২ থেকে ৮০ অক্ষরের মধ্যে লিখুন।'
      );
    }

    try {
      const credential =
        await createUserWithEmailAndPassword(
          auth,
          cleanEmail,
          password
        );

      const user = credential.user;

      await updateProfile(user, {
        displayName: cleanName
      });

      let verificationSent = false;

      try {
        await sendEmailVerification(user);
        verificationSent = true;
      } catch (verificationError) {
        console.error(
          '[AYNA] Verification email error:',
          verificationError
        );
      }

      return {
        success: true,
        user: publicUser(user),
        verificationSent
      };

    } catch (error) {
      throw new Error(getAuthError(error).message);
    }
  }

  /* =======================================================
     7. LOGIN
  ======================================================= */

  async function login({
    email,
    password
  } = {}) {

    await initialize();

    const cleanEmail = normalizeEmail(email);

    if (!validateEmail(cleanEmail)) {
      throw new Error('সঠিক Email Address লিখুন।');
    }

    if (!validatePassword(password)) {
      throw new Error('সঠিক Password লিখুন।');
    }

    try {
      const credential =
        await signInWithEmailAndPassword(
          auth,
          cleanEmail,
          password
        );

      return {
        success: true,
        user: publicUser(credential.user)
      };

    } catch (error) {
      throw new Error(getAuthError(error).message);
    }
  }

  /* =======================================================
     8. LOGOUT
  ======================================================= */

  async function logout() {
    await signOut(auth);

    return {
      success: true,
      message: 'Logout successful.'
    };
  }

  /* =======================================================
     9. EMAIL VERIFICATION
  ======================================================= */

  async function sendVerification() {
    const user = auth.currentUser;

    if (!user) {
      throw new Error('আগে Login করুন।');
    }

    if (user.emailVerified) {
      return {
        success: true,
        alreadyVerified: true
      };
    }

    try {
      await sendEmailVerification(user);

      return {
        success: true,
        message: 'Verification email পাঠানো হয়েছে।'
      };
    } catch (error) {
      throw new Error(getAuthError(error).message);
    }
  }

  /* =======================================================
     10. PASSWORD RESET
  ======================================================= */

  async function resetPassword(email) {
    const cleanEmail = normalizeEmail(email);

    if (!validateEmail(cleanEmail)) {
      throw new Error('সঠিক Email Address লিখুন।');
    }

    try {
      await sendPasswordResetEmail(
        auth,
        cleanEmail
      );

      return {
        success: true,
        message: 'Password reset email পাঠানো হয়েছে।'
      };
    } catch (error) {
      throw new Error(getAuthError(error).message);
    }
  }

  /* =======================================================
     11. REFRESH USER
  ======================================================= */

  async function refreshUser() {
    const user = auth.currentUser;

    if (!user) return null;

    await reload(user);

    return publicUser(auth.currentUser);
  }

  /* =======================================================
     12. CURRENT USER
  ======================================================= */

  function getCurrentUser() {
    return publicUser(auth.currentUser);
  }

  /* =======================================================
     13. AUTH STATE OBSERVER
  ======================================================= */

  function observeAuth(callback, onError) {
    if (typeof callback !== 'function') {
      throw new TypeError(
        'Auth callback must be a function.'
      );
    }

    return onAuthStateChanged(
      auth,
      user => callback(publicUser(user)),
      error => {
        if (typeof onError === 'function') {
          onError(getAuthError(error));
        } else {
          console.error('[AYNA] Auth observer:', error);
        }
      }
    );
  }

  /* =======================================================
     14. CORE ENGINE ADAPTER
  ======================================================= */

  const adapter = Object.freeze({
    onAuthStateChanged(next, error) {
      return onAuthStateChanged(
        auth,
        next,
        error
      );
    }
  });

  /* =======================================================
     15. PUBLIC API
  ======================================================= */

  return Object.freeze({
    initialize,
    register,
    login,
    logout,
    sendVerification,
    resetPassword,
    refreshUser,
    getCurrentUser,
    observeAuth,
    adapter
  });
}

/* =========================================================
   END — AYNA BOOK AUTH ENGINE
========================================================= */
