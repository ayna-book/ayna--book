
/* ============================================================
   AYNA BOOK ★
   COMPLETE AUTHENTICATION SYSTEM
   Registration | Login | Email Verification | Profile
   Password Reset | Photo Upload | Logout | AI Bridge

   Firebase SDK: 10.12.2
   Central connection: firebase-init.js
   ============================================================ */

import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut,
  sendPasswordResetEmail,
  sendEmailVerification,
  updateProfile,
  onAuthStateChanged,
  reload
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";

import {
  ref,
  set,
  get,
  update
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-database.js";

import {
  ref as storageRef,
  uploadBytes,
  getDownloadURL
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-storage.js";

import {
  auth,
  database,
  storage,
  authReady
} from "./firebase-init.js";

/* ============================================================
   CONFIGURATION
   ============================================================ */

const DASHBOARD_URL = "./dashboard.html";
const VERIFY_URL = "./verify-email.html";
const HOME_URL = "./index.html";

const MAX_PHOTO_SIZE = 5 * 1024 * 1024;

const ALLOWED_PHOTO_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp"
];

/* ============================================================
   HELPERS
   ============================================================ */

const $ = id => document.getElementById(id);

function getValue(id) {
  return $(id)?.value?.trim() || "";
}

function showMessage(message, type = "info") {
  const output =
    $("loginMessage") ||
    $("authMessage") ||
    $("authStatus") ||
    $("registerMessage");

  if (output) {
    output.textContent = message;
    output.style.display = "block";
    output.className = "message " + type;
  } else {
    console.log("AYNA BOOK:", message);
  }
}

function hideMessage() {
  const ids = [
    "loginMessage",
    "authMessage",
    "authStatus",
    "registerMessage"
  ];

  ids.forEach(id => {
    const element = $(id);
    if (element) {
      element.textContent = "";
      element.style.display = "none";
    }
  });
}

function validEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

function validPhone(phone) {
  return /^\+?[0-9\s()-]{7,20}$/.test(phone);
}

function redirectTo(url) {
  window.location.replace(url);
}

function getErrorMessage(error) {
  const messages = {
    "auth/email-already-in-use":
      "এই ইমেইল দিয়ে ইতিমধ্যে অ্যাকাউন্ট তৈরি হয়েছে।",

    "auth/invalid-email":
      "সঠিক ইমেইল ঠিকানা লিখুন।",

    "auth/weak-password":
      "পাসওয়ার্ড কমপক্ষে ৮ অক্ষরের হতে হবে।",

    "auth/user-not-found":
      "এই ইমেইল দিয়ে কোনো অ্যাকাউন্ট পাওয়া যায়নি।",

    "auth/wrong-password":
      "পাসওয়ার্ড সঠিক নয়।",

    "auth/invalid-credential":
      "ইমেইল অথবা পাসওয়ার্ড সঠিক নয়।",

    "auth/too-many-requests":
      "অনেকবার চেষ্টা করা হয়েছে। কিছুক্ষণ পর আবার চেষ্টা করুন।",

    "auth/network-request-failed":
      "ইন্টারনেট সংযোগ পরীক্ষা করুন।",

    "auth/operation-not-allowed":
      "Firebase Console-এ Email/Password Authentication চালু করুন।",

    "auth/invalid-api-key":
      "Firebase API Key পরীক্ষা করুন।",

    "auth/api-key-not-valid":
      "Firebase API Key সঠিক নয়।",

    "auth/requires-recent-login":
      "নিরাপত্তার জন্য আবার লগইন করুন।",

    "storage/unauthorized":
      "ছবি আপলোডের অনুমতি নেই। Storage Rules পরীক্ষা করুন।",

    "storage/bucket-not-found":
      "Firebase Storage Bucket পাওয়া যায়নি।",

    "PERMISSION_DENIED":
      "Realtime Database Rules অনুমতি দেয়নি।"
  };

  return messages[error?.code] ||
    error?.message ||
    "দুঃখিত, কাজটি সম্পন্ন হয়নি। আবার চেষ্টা করুন।";
}

/* ============================================================
   LOCAL UI SESSION
   এটি Authentication-এর বিকল্প নয়।
   ============================================================ */

function saveLocalSession(user, profile = {}) {
  try {
    localStorage.setItem(
      "ayna_active_session",
      JSON.stringify({
        uid: user.uid,
        email: user.email || "",
        name: user.displayName || profile.fullName || "",
        photoURL: user.photoURL || profile.photoURL || "",
        emailVerified: Boolean(user.emailVerified)
      })
    );
  } catch (error) {
    console.warn("Local session warning:", error);
  }
}

function clearLocalSession() {
  try {
    localStorage.removeItem("ayna_active_session");
    localStorage.removeItem("ayna_verified_session");
  } catch (error) {
    console.warn("Session cleanup warning:", error);
  }
}

/* ============================================================
   AI BRIDGE
   ============================================================ */

async function notifyAI(context, fallback) {
  const output =
    $("aiAssistantOutput") ||
    $("aiMainOutput");

  try {
    if (
      window.AYNA_AI &&
      typeof window.AYNA_AI.ask === "function"
    ) {
      const response = await window.AYNA_AI.ask(context);

      if (response) {
        if (output) output.textContent = response;
        return response;
      }
    }
  } catch (error) {
    console.warn("AYNA AI unavailable:", error);
  }

  if (output) output.textContent = fallback;

  return fallback;
}

/* ============================================================
   PROFILE PHOTO UPLOAD
   ============================================================ */

async function uploadPhoto(file, uid) {
  if (!file) return "";

  if (!storage) {
    throw new Error("Firebase Storage সংযোগ পাওয়া যায়নি।");
  }

  if (!ALLOWED_PHOTO_TYPES.includes(file.type)) {
    throw new Error(
      "শুধু JPG, PNG অথবা WEBP ছবি ব্যবহার করুন।"
    );
  }

  if (file.size > MAX_PHOTO_SIZE) {
    throw new Error(
      "ছবির আকার ৫ MB-এর কম হতে হবে।"
    );
  }

  const extension = file.type.split("/")[1];

  const imageRef = storageRef(
    storage,
    `profilePhotos/${uid}/profile.${extension}`
  );

  await uploadBytes(imageRef, file, {
    contentType: file.type
  });

  return await getDownloadURL(imageRef);
}

/* ============================================================
   CREATE USER PROFILE IN REALTIME DATABASE
   ============================================================ */

async function saveUserProfile(user, data) {
  const userRef = ref(database, `users/${user.uid}`);

  const now = Date.now();

  await set(userRef, {
    uid: user.uid,
    aynaId: data.aynaId,
    fullName: data.fullName,
    email: user.email || "",
    country: data.country,
    phone: data.phone,

    accountType: "personal",
    plan: "free",
    status: "active",

    name: data.fullName,
    photoURL: data.photoURL || "",
    emailVerified: Boolean(user.emailVerified),

    createdAt: data.createdAt || now,
    updatedAt: now,
    lastLoginAt: now
  });
}

/* ============================================================
   REGISTRATION
   ============================================================ */

async function registerUser() {
  const fullName = getValue("regName");
  const email = getValue("regEmail").toLowerCase();
  const phone = getValue("regPhone");

  const country =
    getValue("regCountry") || "Bangladesh";

  const password = $("regPassword")?.value || "";

  const confirmPassword =
    $("confirmPassword")?.value || "";

  const photoFile =
    $("regPhoto")?.files?.[0] || null;

  if (fullName.length < 2) {
    showMessage("আপনার পূর্ণ নাম লিখুন।", "error");
    return;
  }

  if (!validEmail(email)) {
    showMessage("সঠিক ইমেইল ঠিকানা লিখুন।", "error");
    return;
  }

  if (!validPhone(phone)) {
    showMessage("সঠিক মোবাইল নম্বর লিখুন।", "error");
    return;
  }

  if (password.length < 8) {
    showMessage(
      "পাসওয়ার্ড কমপক্ষে ৮ অক্ষরের হতে হবে।",
      "error"
    );
    return;
  }

  if (password !== confirmPassword) {
    showMessage("দুটি পাসওয়ার্ড মিলছে না।", "error");
    return;
  }

  if (
    photoFile &&
    (
      !ALLOWED_PHOTO_TYPES.includes(photoFile.type) ||
      photoFile.size > MAX_PHOTO_SIZE
    )
  ) {
    showMessage(
      "সঠিক JPG, PNG অথবা WEBP ছবি দিন (সর্বোচ্চ ৫ MB)।",
      "error"
    );
    return;
  }

  try {
    hideMessage();

    await authReady;

    const credential =
      await createUserWithEmailAndPassword(
        auth,
        email,
        password
      );

    const user = credential.user;

    let photoURL = "";
    let photoWarning = "";

    if (photoFile) {
      try {
        photoURL = await uploadPhoto(file = photoFile, user.uid);
      } catch (error) {
        console.error("Photo upload:", error);
        photoWarning =
          " ছবি আপলোড হয়নি; পরে Profile থেকে দিতে পারবেন।";
      }
    }

    await updateProfile(user, {
      displayName: fullName,
      ...(photoURL ? { photoURL } : {})
    });

    const now = Date.now();

    const profileData = {
      aynaId: "AYNA-" +
        user.uid.substring(0, 12).toUpperCase(),

      fullName,
      country,
      phone,
      photoURL,
      createdAt: now
    };

    await saveUserProfile(user, profileData);

    saveLocalSession(user, profileData);

    let verificationWarning = "";

    try {
      await sendEmailVerification(user);
    } catch (error) {
      console.error("Verification email:", error);

      verificationWarning =
        " যাচাইকরণ ইমেইল পাঠানো যায়নি। Verify পেজ থেকে আবার পাঠান।";
    }

    showMessage(
      "AYNA BOOK অ্যাকাউন্ট তৈরি হয়েছে। আপনার ইমেইল যাচাই করুন।" +
      photoWarning +
      verificationWarning,
      "success"
    );

    await notifyAI(
      "AYNA BOOK registration completed",
      "স্বাগতম! আপনার AYNA BOOK অ্যাকাউন্ট তৈরি হয়েছে। ইমেইল যাচাই করে অ্যাকাউন্ট চালু করুন।"
    );

    setTimeout(() => {
      redirectTo(VERIFY_URL);
    }, 1200);

  } catch (error) {
    console.error("Registration error:", error);

    const message = getErrorMessage(error);

    showMessage(message, "error");

    await notifyAI(
      "AYNA BOOK registration error: " + error.code,
      "Registration সম্পন্ন হয়নি: " + message
    );
  }
}

/* ============================================================
   LOGIN
   Supports:
   loginUser(email, password)
   loginUser() with login form fields
   ============================================================ */

async function loginUser(emailArg, passwordArg) {
  const email = (
    emailArg || getValue("loginEmail")
  ).trim().toLowerCase();

  const password =
    passwordArg ?? $("loginPassword")?.value ?? "";

  if (!validEmail(email)) {
    showMessage("সঠিক ইমেইল লিখুন।", "error");
    throw new Error("সঠিক ইমেইল ঠিকানা লিখুন।");
  }

  if (!password) {
    showMessage("আপনার পাসওয়ার্ড লিখুন।", "error");
    throw new Error("আপনার পাসওয়ার্ড লিখুন।");
  }

  try {
    hideMessage();

    await authReady;

    const credential =
      await signInWithEmailAndPassword(
        auth,
        email,
        password
      );

    const user = credential.user;

    await reload(user);

    const currentUser = auth.currentUser || user;

    saveLocalSession(currentUser);

    if (!currentUser.emailVerified) {
      showMessage(
        "আপনার ইমেইল যাচাই করা হয়নি। Verify পেজে নিয়ে যাওয়া হচ্ছে।",
        "info"
      );

      setTimeout(() => redirectTo(VERIFY_URL), 700);

      return {
        user: currentUser,
        emailVerified: false
      };
    }

    /*
      Authentication Login সফল।
      Database update ব্যর্থ হলেও Login ব্যর্থ হবে না।
    */

    try {
      const userRef = ref(
        database,
        `users/${currentUser.uid}`
      );

      const snapshot = await get(userRef);

      if (snapshot.exists()) {
        await update(userRef, {
          emailVerified: true,
          lastLoginAt: Date.now(),
          updatedAt: Date.now()
        });
      } else {
        console.warn(
          "User profile missing in Realtime Database."
        );
      }

    } catch (databaseError) {
      console.error(
        "Login profile update warning:",
        databaseError
      );
    }

    saveLocalSession(currentUser);

    showMessage(
      "লগইন সফল! আপনার অ্যাকাউন্ট খুলছে...",
      "success"
    );

    await notifyAI(
      "AYNA BOOK user login successful",
      "স্বাগতম! আপনার AYNA BOOK Dashboard চালু হচ্ছে।"
    );

    return {
      user: currentUser,
      emailVerified: true
    };

  } catch (error) {
    console.error("Login error:", error);

    const message = getErrorMessage(error);

    showMessage(message, "error");

    await notifyAI(
      "AYNA BOOK login error",
      "লগইন হয়নি: " + message
    );

    throw error;
  }
}

/* ============================================================
   EMAIL VERIFICATION
   ============================================================ */

async function resendVerificationEmail() {
  const user = auth.currentUser;

  if (!user) {
    showMessage(
      "প্রথমে আপনার অ্যাকাউন্টে লগইন করুন।",
      "error"
    );
    throw new Error("আপনি লগইন করেননি।");
  }

  try {
    await reload(user);

    if (auth.currentUser?.emailVerified) {
      showMessage(
        "আপনার ইমেইল ইতিমধ্যে যাচাই করা হয়েছে।",
        "success"
      );
      return true;
    }

    await sendEmailVerification(user);

    showMessage(
      "নতুন Verification Email পাঠানো হয়েছে। Inbox ও Spam দেখুন।",
      "success"
    );

    return true;

  } catch (error) {
    console.error("Resend verification:", error);
    showMessage(getErrorMessage(error), "error");
    throw error;
  }
}

async function checkEmailVerification() {
  const user = auth.currentUser;

  if (!user) {
    showMessage("প্রথমে লগইন করুন।", "error");
    return false;
  }

  try {
    await reload(user);

    const currentUser = auth.currentUser || user;

    if (!currentUser.emailVerified) {
      showMessage(
        "এখনো ইমেইল যাচাই হয়নি। Verification Link খুলুন।",
        "error"
      );
      return false;
    }

    try {
      await update(
        ref(database, `users/${currentUser.uid}`),
        {
          emailVerified: true,
          updatedAt: Date.now()
        }
      );
    } catch (databaseError) {
      console.error(
        "Verification profile update warning:",
        databaseError
      );
    }

    saveLocalSession(currentUser);

    showMessage(
      "ইমেইল যাচাই সফল হয়েছে! Dashboard খুলছে...",
      "success"
    );

    setTimeout(() => {
      redirectTo(DASHBOARD_URL);
    }, 700);

    return true;

  } catch (error) {
    console.error("Verification check:", error);
    showMessage(getErrorMessage(error), "error");
    return false;
  }
}

/* ============================================================
   PASSWORD RESET
   ============================================================ */

async function resetPassword(emailArg) {
  const email = (
    emailArg ||
    getValue("resetEmail") ||
    getValue("loginEmail")
  ).trim().toLowerCase();

  if (!validEmail(email)) {
    showMessage(
      "Password Reset করতে সঠিক ইমেইল লিখুন।",
      "error"
    );
    throw new Error("সঠিক ইমেইল ঠিকানা লিখুন।");
  }

  try {
    await sendPasswordResetEmail(auth, email);

    showMessage(
      "Password Reset Link পাঠানো হয়েছে। আপনার Inbox ও Spam দেখুন।",
      "success"
    );

    return true;

  } catch (error) {
    console.error("Password reset:", error);
    showMessage(getErrorMessage(error), "error");
    throw error;
  }
}

/* ============================================================
   UPDATE PROFILE PHOTO
   ============================================================ */

async function uploadProfilePhoto(file) {
  const user = auth.currentUser;

  if (!user) {
    showMessage("প্রথমে লগইন করুন।", "error");
    return null;
  }

  try {
    const photoURL = await uploadPhoto(file, user.uid);

    await updateProfile(user, {
      photoURL
    });

    await update(
      ref(database, `users/${user.uid}`),
      {
        photoURL,
        updatedAt: Date.now()
      }
    );

    saveLocalSession(user, { photoURL });

    showMessage(
      "প্রোফাইল ছবি আপডেট হয়েছে।",
      "success"
    );

    return photoURL;

  } catch (error) {
    console.error("Profile photo update:", error);
    showMessage(getErrorMessage(error), "error");
    return null;
  }
}

/* ============================================================
   LOGOUT
   ============================================================ */

async function logoutUser() {
  try {
    await signOut(auth);

    clearLocalSession();

    window.aynaCurrentUser = null;

    showMessage(
      "আপনি সফলভাবে Logout করেছেন।",
      "success"
    );

    redirectTo(HOME_URL);

    return true;

  } catch (error) {
    console.error("Logout error:", error);
    showMessage(getErrorMessage(error), "error");
    throw error;
  }
}

/* ============================================================
   AUTH STATE & PROFILE LOADING
   ============================================================ */

async function handleAuthState(user) {
  document.body.dataset.auth =
    user ? "logged-in" : "logged-out";

  if (!user) {
    window.aynaCurrentUser = null;

    clearLocalSession();

    document.dispatchEvent(
      new CustomEvent("ayna-auth-changed", {
        detail: { user: null }
      })
    );

    return;
  }

  try {
    const snapshot = await get(
      ref(database, `users/${user.uid}`)
    );

    const profile = snapshot.exists()
      ? snapshot.val()
      : {};

    const currentProfile = {
      uid: user.uid,
      email: user.email || "",
      name: user.displayName || profile.fullName || "",
      photoURL: user.photoURL || profile.photoURL || "",
      emailVerified: Boolean(user.emailVerified),
      aynaId: profile.aynaId || "",
      profile
    };

    window.aynaCurrentUser = currentProfile;

    saveLocalSession(user, profile);

    document.dispatchEvent(
      new CustomEvent("ayna-auth-changed", {
        detail: {
          user: currentProfile
        }
      })
    );

  } catch (error) {
    console.error("Profile loading error:", error);

    window.aynaCurrentUser = {
      uid: user.uid,
      email: user.email || "",
      name: user.displayName || "",
      photoURL: user.photoURL || "",
      emailVerified: Boolean(user.emailVerified),
      profile: {},
      databaseError: true
    };

    document.dispatchEvent(
      new CustomEvent("ayna-auth-changed", {
        detail: {
          user: window.aynaCurrentUser
        }
      })
    );
  }
}

/* ============================================================
   START AUTH LISTENER
   ============================================================ */

const authStateReady = new Promise(resolve => {
  let firstState = true;

  onAuthStateChanged(
    auth,

    async user => {
      await handleAuthState(user);

      if (firstState) {
        firstState = false;
        resolve(user || null);
      }
    },

    error => {
      console.error("Auth state error:", error);

      if (firstState) {
        firstState = false;
        resolve(null);
      }
    }
  );
});

/* ============================================================
   GLOBAL FUNCTIONS
   ============================================================ */

window.registerUser = registerUser;
window.loginUser = loginUser;
window.resetPassword = resetPassword;

window.logoutUser = logoutUser;
window.uploadProfilePhoto = uploadProfilePhoto;

window.resendVerificationEmail =
  resendVerificationEmail;

window.checkEmailVerification =
  checkEmailVerification;

/* ============================================================
   FIREBASE & AUTH BRIDGE
   ============================================================ */

window.AYNA_FIREBASE_BRIDGE =
  window.AYNA_FIREBASE_BRIDGE || {
    version: "2026.3",
    ready: false,
    modules: {},

    registerModule(name, module) {
      this.modules[name] = module;
    }
  };

window.AYNA_FIREBASE_BRIDGE.registerModule(
  "auth",
  {
    registerUser,
    loginUser,
    resetPassword,
    logoutUser,
    uploadProfilePhoto,
    resendVerificationEmail,
    checkEmailVerification,
    authStateReady
  }
);

window.AYNA_AUTH_READY = authStateReady;

console.log(
  "AYNA BOOK ★ Authentication Module Loaded"
);
