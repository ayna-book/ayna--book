/* ============================================================
   AYNA BOOK — COMPLETE AUTHENTICATION SYSTEM + DIRECT ACCOUNT + AI
   Firebase SDK: 10.12.2
   Compatible with:
   firebase.js / firebase-init.js
   index.html / dashboard.html / verify-email.html
   ============================================================ */

import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut,
  sendPasswordResetEmail,
  sendEmailVerification,
  updateProfile,
  onAuthStateChanged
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
  storage
} from "./firebase.js";

const DIRECT_ACCOUNT_URL = "./dashboard.html";
const VERIFY_EMAIL_URL = "./verify-email.html";
const HOME_HUB_URL = "./index.html";

/* ============================================================
   COMMON HELPERS & AI BRIDGE
   ============================================================ */

const $ = (id) => document.getElementById(id);

function showMessage(message) {
  const status = $("authStatus");
  const output = $("authMessage");

  if (output) {
    output.textContent = message;
  }

  if (status) {
    status.style.display = "block";
  } else {
    alert(message);
  }
}

function hideMessage() {
  const status = $("authStatus");
  const output = $("authMessage");

  if (output) output.textContent = "";
  if (status) status.style.display = "none";
}

async function notifyAuthAi(contextKey, fallbackText) {
  const aiOut = $("aiAssistantOutput") || $("aiMainOutput");
  if (!aiOut) return fallbackText;

  try {
    if (window.AYNA_AI && typeof window.AYNA_AI.ask === "function") {
      const reply = await window.AYNA_AI.ask(contextKey);
      if (reply) {
        aiOut.textContent = reply;
        return reply;
      }
    }
  } catch (err) {
    console.warn("AYNA AI auth assist fallback:", err);
  }

  aiOut.textContent = fallbackText;
  return fallbackText;
}

function persistLocalSession(user, extra = {}) {
  try {
    localStorage.setItem(
      "ayna_active_session",
      JSON.stringify({
        uid: user?.uid || "",
        email: user?.email || "",
        name: user?.displayName || extra.name || "",
        photoURL: user?.photoURL || extra.photoURL || "",
        emailVerified: Boolean(user?.emailVerified),
        updatedAt: Date.now()
      })
    );
  } catch (e) {}
}

function clearLocalSession() {
  try {
    localStorage.removeItem("ayna_active_session");
    localStorage.removeItem("ayna_verified_session");
  } catch (e) {}
}

function validEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

function validPhone(phone) {
  return /^\+?[0-9\s()-]{7,20}$/.test(phone);
}

function getValue(id) {
  return $(id)?.value.trim() || "";
}

function getAuthError(error) {
  const errors = {
    "auth/email-already-in-use":
      "এই ইমেইল দিয়ে ইতিমধ্যে অ্যাকাউন্ট তৈরি হয়েছে। লগইন ট্যাবে গিয়ে সাইন ইন করুন।",

    "auth/invalid-email":
      "সঠিক ইমেইল ঠিকানা লিখুন।",

    "auth/weak-password":
      "পাসওয়ার্ড আরও শক্তিশালী করুন (কমপক্ষে ৮ অক্ষর)।",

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
      "Firebase API Configuration পরীক্ষা করুন।",

    "storage/unauthorized":
      "ছবি আপলোডের অনুমতি নেই। Storage Rules পরীক্ষা করুন।",

    "storage/canceled":
      "ছবি আপলোড বাতিল হয়েছে।",

    "PERMISSION_DENIED":
      "Database Rules অনুমতি দেয়নি। Firebase Rules পরীক্ষা করুন।"
  };

  return errors[error.code] ||
    "দুঃখিত, কাজটি সম্পন্ন হয়নি। আবার চেষ্টা করুন।";
}

function redirectTo(url, delayMs = 250) {
  setTimeout(() => {
    window.location.replace(url);
  }, delayMs);
}

/* ============================================================
   PROFILE PHOTO UPLOAD
   ============================================================ */

async function uploadPhoto(file, uid) {
  if (!file) return "";

  const allowedTypes = [
    "image/jpeg",
    "image/png",
    "image/webp"
  ];

  if (!allowedTypes.includes(file.type)) {
    throw new Error("JPG, PNG অথবা WEBP ছবি নির্বাচন করুন।");
  }

  if (file.size > 5 * 1024 * 1024) {
    throw new Error("ছবির আকার ৫ MB-এর কম হতে হবে।");
  }

  const extension = file.type.split("/")[1];

  const imageReference = storageRef(
    storage,
    `profilePhotos/${uid}/profile.${extension}`
  );

  await uploadBytes(imageReference, file, {
    contentType: file.type
  });

  return await getDownloadURL(imageReference);
}

/* ============================================================
   REGISTER USER
   ============================================================ */

async function registerUser() {
  const name = getValue("regName");
  const email = getValue("regEmail").toLowerCase();
  const phone = getValue("regPhone");
  const password = $("regPassword")?.value || "";
  const confirmPassword = $("confirmPassword")?.value || "";

  const photoFile = $("regPhoto")?.files?.[0] || null;

  if (name.length < 2) {
    showMessage("আপনার সঠিক পূর্ণ নাম লিখুন।");
    return;
  }

  if (!validEmail(email)) {
    showMessage("সঠিক ইমেইল ঠিকানা লিখুন।");
    return;
  }

  if (!validPhone(phone)) {
    showMessage("সঠিক মোবাইল নম্বর লিখুন।");
    return;
  }

  if (password.length < 8) {
    showMessage("পাসওয়ার্ড কমপক্ষে ৮ অক্ষরের হতে হবে।");
    return;
  }

  if (password !== confirmPassword) {
    showMessage("দুটি পাসওয়ার্ড মিলছে না।");
    return;
  }

  if (photoFile) {
    const allowedTypes = [
      "image/jpeg",
      "image/png",
      "image/webp"
    ];

    if (!allowedTypes.includes(photoFile.type)) {
      showMessage("JPG, PNG অথবা WEBP ছবি নির্বাচন করুন।");
      return;
    }

    if (photoFile.size > 5 * 1024 * 1024) {
      showMessage("ছবির আকার ৫ MB-এর কম হতে হবে।");
      return;
    }
  }

  try {
    hideMessage();

    const credential = await createUserWithEmailAndPassword(
      auth,
      email,
      password
    );

    const user = credential.user;

    let photoURL = "";
    let photoWarning = "";

    if (photoFile) {
      try {
        photoURL = await uploadPhoto(photoFile, user.uid);
      } catch (photoError) {
        console.error("Profile photo upload error:", photoError);
        photoWarning = " ছবি আপলোড হয়নি; পরে প্রোফাইল থেকে দিতে পারবেন।";
      }
    }

    await updateProfile(user, {
      displayName: name,
      photoURL: photoURL || null
    });

    const userData = {
      uid: user.uid,
      name: name,
      email: email,
      phone: phone,
      photoURL: photoURL,
      emailVerified: Boolean(user.emailVerified),
      accountStatus: "active",
      lastLoginAt: Date.now(),
      createdAt: Date.now(),
      updatedAt: Date.now()
    };

    try {
      await set(
        ref(database, `users/${user.uid}`),
        userData
      );
    } catch (dbErr) {
      console.warn("Realtime DB profile save warning:", dbErr);
    }

    persistLocalSession(user, { name, photoURL });

    let verificationWarning = "";
    try {
      await sendEmailVerification(user);
    } catch (verificationError) {
      console.error(
        "Email verification sending error:",
        verificationError
      );
      verificationWarning =
        " যাচাইকরণ ইমেইল পাঠানো যায়নি। যাচাই পেজ থেকে আবার পাঠাতে পারবেন।";
    }

    showMessage(
      "অ্যাকাউন্ট তৈরি হয়েছে। আপনার ইমেইল যাচাই করে সরাসরি অ্যাকাউন্ট চালু করুন।" +
      photoWarning +
      verificationWarning
    );

    await notifyAuthAi(
      "Registration complete, guiding user to verify email and open account",
      "✨ AYNA AI: অ্যাকাউন্ট তৈরি হয়েছে! ইমেইলের ভেরিফিকেশন লিংকে ক্লিক করলে সরাসরি আপনার অ্যাকাউন্ট খুলে যাবে।"
    );

    redirectTo(VERIFY_EMAIL_URL, 300);

  } catch (error) {
    console.error("AYNA BOOK Registration Error:", error);
    const errMsg = getAuthError(error);
    showMessage(errMsg);
    await notifyAuthAi(`Registration error: ${error.code || error.message}`, `🤖 AYNA AI: ${errMsg}`);
  }
}

/* ============================================================
   LOGIN USER (DIRECT ACCOUNT OPEN WHEN VERIFIED)
   ============================================================ */

async function loginUser() {
  const email = getValue("loginEmail").toLowerCase();
  const password = $("loginPassword")?.value || "";

  if (!validEmail(email)) {
    showMessage("সঠিক ইমেইল ঠিকানা লিখুন।");
    return;
  }

  if (!password) {
    showMessage("আপনার পাসওয়ার্ড লিখুন।");
    return;
  }

  try {
    hideMessage();

    const credential = await signInWithEmailAndPassword(
      auth,
      email,
      password
    );

    try {
      await credential.user.reload();
    } catch (reloadErr) {
      console.warn("User reload warning:", reloadErr);
    }

    const user = auth.currentUser || credential.user;
    persistLocalSession(user);

    try {
      await update(ref(database, `users/${user.uid}`), {
        emailVerified: Boolean(user.emailVerified),
        lastLoginAt: Date.now(),
        updatedAt: Date.now()
      });
    } catch (dbErr) {
      console.warn("Login DB update warning:", dbErr);
    }

    if (!user.emailVerified) {
      showMessage(
        "আপনার ইমেইল এখনো যাচাই হয়নি। ভেরিফিকেশন পেজে নিয়ে যাওয়া হচ্ছে..."
      );
      redirectTo(VERIFY_EMAIL_URL, 250);
      return;
    }

    showMessage("লগইন সফল হয়েছে। সরাসরি অ্যাকাউন্ট খোলা হচ্ছে...");
    await notifyAuthAi(
      "User logged in, opening account dashboard",
      "✨ AYNA AI: স্বাগতম! আপনার অ্যাকাউন্ট ড্যাশবোর্ড চালু হচ্ছে।"
    );

    redirectTo(DIRECT_ACCOUNT_URL, 250);

  } catch (error) {
    console.error("AYNA BOOK Login Error:", error);
    const errMsg = getAuthError(error);
    showMessage(errMsg);
    await notifyAuthAi(`Login error: ${error.code || error.message}`, `🤖 AYNA AI: ${errMsg}`);
  }
}

/* ============================================================
   PASSWORD RESET
   ============================================================ */

async function resetPassword() {
  const email = getValue("resetEmail").toLowerCase();

  if (!validEmail(email)) {
    showMessage("পাসওয়ার্ড রিসেটের জন্য সঠিক ইমেইল লিখুন।");
    return;
  }

  try {
    hideMessage();

    await sendPasswordResetEmail(auth, email);

    showMessage(
      "পাসওয়ার্ড পরিবর্তনের লিংক আপনার ইমেইলে পাঠানো হয়েছে। Inbox ও Spam ফোল্ডার দেখুন।"
    );
    await notifyAuthAi(
      "Password reset email sent",
      "✨ AYNA AI: পাসওয়ার্ড রিসেট লিংক পাঠানো হয়েছে। লিংক খুলে নতুন পাসওয়ার্ড সেট করে লগইন করুন।"
    );

  } catch (error) {
    console.error("Password Reset Error:", error);
    showMessage(getAuthError(error));
  }
}

/* ============================================================
   UPDATE PROFILE PHOTO
   ============================================================ */

async function uploadProfilePhoto(file) {
  const user = auth.currentUser;

  if (!user) {
    showMessage("প্রথমে লগইন করুন।");
    return;
  }

  if (!file) {
    showMessage("একটি ছবি নির্বাচন করুন।");
    return;
  }

  try {
    const photoURL = await uploadPhoto(file, user.uid);

    await updateProfile(user, {
      photoURL: photoURL
    });

    await update(
      ref(database, `users/${user.uid}`),
      {
        photoURL: photoURL,
        updatedAt: Date.now()
      }
    );

    persistLocalSession(auth.currentUser || user, { photoURL });
    showMessage("প্রোফাইল ছবি সফলভাবে আপডেট হয়েছে।");

    return photoURL;

  } catch (error) {
    console.error("Photo Update Error:", error);

    showMessage(
      error.message || getAuthError(error)
    );
  }
}

/* ============================================================
   LOGOUT
   ============================================================ */

async function logoutUser() {
  try {
    await signOut(auth);

    window.aynaCurrentUser = null;
    clearLocalSession();

    showMessage("আপনি সফলভাবে লগআউট করেছেন।");

    redirectTo(HOME_HUB_URL, 200);

  } catch (error) {
    console.error("Logout Error:", error);
    showMessage(getAuthError(error));
  }
}

/* ============================================================
   AUTHENTICATION STATE
   ============================================================ */

onAuthStateChanged(auth, async (user) => {
  document.body.dataset.auth =
    user ? "logged-in" : "logged-out";

  if (!user) {
    window.aynaCurrentUser = null;

    document.dispatchEvent(
      new CustomEvent("ayna-auth-changed", {
        detail: {
          user: null
        }
      })
    );

    return;
  }

  persistLocalSession(user);

  try {
    const snapshot = await get(
      ref(database, `users/${user.uid}`)
    );

    const profile = snapshot.exists()
      ? snapshot.val()
      : {};

    window.aynaCurrentUser = {
      uid: user.uid,
      email: user.email,
      name: user.displayName || profile.name || "",
      photoURL: user.photoURL || profile.photoURL || "",
      emailVerified: user.emailVerified,
      profile: profile
    };

    document.dispatchEvent(
      new CustomEvent("ayna-auth-changed", {
        detail: {
          user: window.aynaCurrentUser
        }
      })
    );

  } catch (error) {
    console.error("User Profile Read Error:", error);

    window.aynaCurrentUser = {
      uid: user.uid,
      email: user.email,
      name: user.displayName || "",
      photoURL: user.photoURL || "",
      emailVerified: user.emailVerified,
      profile: {}
    };
  }
});

/* ============================================================
   GLOBAL FUNCTIONS & BRIDGE REGISTRATION
   ============================================================ */

window.registerUser = registerUser;
window.loginUser = loginUser;
window.resetPassword = resetPassword;
window.uploadProfilePhoto = uploadProfilePhoto;
window.logoutUser = logoutUser;

if (window.AYNA_FIREBASE_BRIDGE && typeof window.AYNA_FIREBASE_BRIDGE.registerModule === "function") {
  window.AYNA_FIREBASE_BRIDGE.registerModule("auth", {
    registerUser,
    loginUser,
    resetPassword,
    uploadProfilePhoto,
    logoutUser
  });
}

console.log(
  "AYNA BOOK Authentication System Ready (Direct Account + AI Bridge)."
);