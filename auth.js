
import { auth, firestore, database, storage } from "./firebase.js";

import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  sendPasswordResetEmail,
  sendEmailVerification,
  updateProfile
} from "https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js";

import {
  doc,
  setDoc,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/13.4.0/firebase-firestore.js";

import {
  ref as storageRef,
  uploadBytes,
  getDownloadURL
} from "https://www.gstatic.com/firebasejs/13.4.0/firebase-storage.js";

import {
  ref as databaseRef,
  set
} from "https://www.gstatic.com/firebasejs/13.4.0/firebase-database.js";

const $ = (id) => document.getElementById(id);
const statusBox = $("authStatus");
let registering = false;

function showStatus(message, type = "info") {
  if (!statusBox) return;
  statusBox.textContent = message;
  statusBox.className = `status show ${type}`;
}

function normalizeBanglaDigits(value) {
  return value.replace(/[০-৯]/g, (digit) => "০১২৩৪৫৬৭৮৯".indexOf(digit));
}

function friendlyError(error) {
  const messages = {
    "auth/email-already-in-use": "এই ইমেইলে অ্যাকাউন্ট আগে থেকেই আছে।",
    "auth/invalid-email": "সঠিক ইমেইল ঠিকানা লিখুন।",
    "auth/weak-password": "পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের হতে হবে।",
    "auth/operation-not-allowed": "Firebase Authentication-এ Email/Password চালু করুন।",
    "auth/invalid-credential": "ইমেইল অথবা পাসওয়ার্ড ভুল।",
    "auth/too-many-requests": "অনেকবার চেষ্টা হয়েছে। কিছুক্ষণ পরে আবার চেষ্টা করুন।",
    "auth/network-request-failed": "ইন্টারনেট সংযোগ পরীক্ষা করুন।",
    "permission-denied": "Firebase Database Rules অনুমতি দেয়নি।",
    "storage/unauthorized": "Firebase Storage Rules অনুমতি দেয়নি।"
  };
  return messages[error.code] || error.message || "অজানা সমস্যা হয়েছে।";
}

$("regPhoto")?.addEventListener("change", (event) => {
  const file = event.target.files?.[0];
  const preview = $("regAvatarPreview");
  if (!file) {
    if (preview) preview.hidden = true;
    return;
  }
  if (!file.type.startsWith("image/") || file.size > 5 * 1024 * 1024) {
    showStatus("ছবিটি ৫ MB-এর মধ্যে এবং image ফাইল হতে হবে।", "error");
    event.target.value = "";
    if (preview) preview.hidden = true;
    return;
  }
  if (preview) {
    preview.src = URL.createObjectURL(file);
    preview.hidden = false;
  }
});

$("signupForm")?.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (registering) return;

  const name = $("regName").value.trim();
  const email = $("regEmail").value.trim().toLowerCase();
  const phone = normalizeBanglaDigits($("regPhone").value.trim());
  const password = $("regPass").value;
  const confirmPassword = $("regRePass").value;
  const file = $("regPhoto")?.files?.[0] || null;

  if (name.length < 2 || name.length > 100) {
    showStatus("নাম ২ থেকে ১০০ অক্ষরের মধ্যে লিখুন।", "error");
    return;
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    showStatus("সঠিক ইমেইল ঠিকানা লিখুন।", "error");
    return;
  }
  if (!/^(?:\+?88)?01[3-9]\d{8}$/.test(phone)) {
    showStatus("সঠিক বাংলাদেশি মোবাইল নম্বর লিখুন।", "error");
    return;
  }
  if (password.length < 6) {
    showStatus("পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের দিন।", "error");
    return;
  }
  if (password !== confirmPassword) {
    showStatus("পাসওয়ার্ড দুটি মিলছে না।", "error");
    return;
  }
  if (file && (!file.type.startsWith("image/") || file.size > 5 * 1024 * 1024)) {
    showStatus("ছবিটি ৫ MB-এর মধ্যে হতে হবে।", "error");
    return;
  }

  registering = true;
  const button = $("registerBtn");
  if (button) {
    button.disabled = true;
    button.textContent = "অ্যাকাউন্ট তৈরি হচ্ছে...";
  }

  let createdUser = null;
  let photoURL = "";

  try {
    const credential = await createUserWithEmailAndPassword(auth, email, password);
    createdUser = credential.user;

    if (file) {
      const safeName = file.name.replace(/[^\w.-]/g, "_");
      const imageRef = storageRef(storage, `profilePhotos/${createdUser.uid}/${Date.now()}_${safeName}`);
      await uploadBytes(imageRef, file, { contentType: file.type });
      photoURL = await getDownloadURL(imageRef);
    }

    await updateProfile(createdUser, { displayName: name, photoURL });

    const profile = {
      uid: createdUser.uid,
      name,
      email,
      phone,
      photoURL,
      emailVerified: false,
      accountType: "personal",
      plan: "free",
      status: "active",
      profileLocked: true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp()
    };

    await Promise.all([
      setDoc(doc(firestore, "users", createdUser.uid), profile),
      set(databaseRef(database, `users/${createdUser.uid}/profile`), {
        uid: createdUser.uid,
        name,
        email,
        phone,
        photoURL,
        emailVerified: false,
        accountType: "personal",
        plan: "free",
        status: "active",
        profileLocked: true,
        createdAt: Date.now(),
        updatedAt: Date.now()
      })
    ]);

    await sendEmailVerification(createdUser);
    showStatus("অ্যাকাউন্ট তৈরি হয়েছে। আপনার ইমেইলে পাঠানো ভেরিফিকেশন লিংক খুলুন।", "success");
    window.location.href = "./verify-email.html";
  } catch (error) {
    console.error("Registration error:", error);
    const prefix = createdUser
      ? "অ্যাকাউন্ট তৈরি হয়েছে, কিন্তু পরের ধাপে সমস্যা হয়েছে। একই ইমেইল দিয়ে আবার রেজিস্ট্রেশন করবেন না। "
      : "";
    showStatus(prefix + friendlyError(error), "error");
  } finally {
    registering = false;
    if (button) {
      button.disabled = false;
      button.textContent = "অ্যাকাউন্ট তৈরি করুন";
    }
  }
});

$("loginForm")?.addEventListener("submit", async (event) => {
  event.preventDefault();
  const button = $("loginBtn");
  if (button) button.disabled = true;

  try {
    const credential = await signInWithEmailAndPassword(
      auth,
      $("loginEmail").value.trim().toLowerCase(),
      $("loginPass").value
    );

    if (!credential.user.emailVerified) {
      window.location.href = "./verify-email.html";
      return;
    }

    window.location.href = "./dashboard.html";
  } catch (error) {
    console.error("Login error:", error);
    showStatus(friendlyError(error), "error");
  } finally {
    if (button) button.disabled = false;
  }
});

$("forgotForm")?.addEventListener("submit", async (event) => {
  event.preventDefault();
  const button = $("forgotBtn");
  if (button) button.disabled = true;

  try {
    await sendPasswordResetEmail(auth, $("forgotEmail").value.trim().toLowerCase());
    showStatus("পাসওয়ার্ড রিসেট লিংক আপনার ইমেইলে পাঠানো হয়েছে।", "success");
  } catch (error) {
    console.error("Password reset error:", error);
    showStatus(friendlyError(error), "error");
  } finally {
    if (button) button.disabled = false;
  }
});
