
import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut,
  sendPasswordResetEmail,
  updateProfile,
  onAuthStateChanged
} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js";

import {
  doc,
  setDoc,
  getDoc,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";

import {
  ref,
  uploadBytes,
  getDownloadURL
} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-storage.js";

import { auth, db, storage } from "./firebase.js";

// AYNA BOOK Authentication System

const $ = (id) => document.getElementById(id);

function showMessage(message) {
  const box = $("authMessage");

  if (box) {
    box.textContent = message;
    box.style.display = "block";
  } else {
    alert(message);
  }
}

function validEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

function validPhone(phone) {
  return /^[+0-9\s()-]{7,20}$/.test(phone);
}

// REGISTER

async function registerUser() {
  const name = $("regName")?.value.trim() || "";
  const email = $("regEmail")?.value.trim() || "";
  const phone = $("regPhone")?.value.trim() || "";
  const password = $("regPassword")?.value || "";
  const confirmPassword = $("confirmPassword")?.value || "";

  if (name.length < 2) {
    showMessage("সঠিক নাম লিখুন।");
    return;
  }

  if (!validEmail(email)) {
    showMessage("সঠিক Gmail অথবা Email ঠিকানা লিখুন।");
    return;
  }

  if (!validPhone(phone)) {
    showMessage("সঠিক ফোন নম্বর লিখুন।");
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

  try {
    const credential =
      await createUserWithEmailAndPassword(
        auth,
        email,
        password
      );

    await updateProfile(credential.user, {
      displayName: name
    });

    await setDoc(
      doc(db, "users", credential.user.uid),
      {
        uid: credential.user.uid,
        name,
        email,
        phone,
        photoURL: "",
        createdAt: serverTimestamp()
      }
    );

    showMessage("AYNA BOOK-এ আপনার অ্যাকাউন্ট তৈরি হয়েছে!");

  } catch (error) {
    showMessage(getAuthError(error));
  }
}

// LOGIN

async function loginUser() {
  const email = $("loginEmail")?.value.trim() || "";
  const password = $("loginPassword")?.value || "";

  if (!validEmail(email)) {
    showMessage("সঠিক Email ঠিকানা লিখুন।");
    return;
  }

  if (!password) {
    showMessage("পাসওয়ার্ড লিখুন।");
    return;
  }

  try {
    await signInWithEmailAndPassword(
      auth,
      email,
      password
    );

    showMessage("লগইন সফল হয়েছে!");

  } catch (error) {
    showMessage(getAuthError(error));
  }
}

// PASSWORD RESET

async function resetPassword() {
  const email =
    $("resetEmail")?.value.trim() ||
    $("loginEmail")?.value.trim() ||
    "";

  if (!validEmail(email)) {
    showMessage("সঠিক Email ঠিকানা লিখুন।");
    return;
  }

  try {
    await sendPasswordResetEmail(auth, email);

    showMessage(
      "পাসওয়ার্ড পরিবর্তনের নির্দেশনা Email-এ পাঠানো হয়েছে।"
    );

  } catch (error) {
    showMessage(getAuthError(error));
  }
}

// PROFILE PHOTO UPLOAD

async function uploadProfilePhoto(file) {
  if (!auth.currentUser) {
    showMessage("প্রথমে লগইন করুন।");
    return;
  }

  if (!file || !file.type.startsWith("image/")) {
    showMessage("একটি সঠিক ছবি নির্বাচন করুন।");
    return;
  }

  if (file.size > 5 * 1024 * 1024) {
    showMessage("ছবির আকার ৫ MB-এর কম হতে হবে।");
    return;
  }

  try {
    const user = auth.currentUser;

    const imageRef = ref(
      storage,
      `profilePhotos/${user.uid}/${Date.now()}`
    );

    await uploadBytes(imageRef, file);

    const photoURL = await getDownloadURL(imageRef);

    await updateProfile(user, { photoURL });

    await setDoc(
      doc(db, "users", user.uid),
      { photoURL },
      { merge: true }
    );

    showMessage("প্রোফাইল ছবি আপলোড সফল হয়েছে!");

  } catch (error) {
    showMessage(getAuthError(error));
  }
}

// LOGOUT

async function logoutUser() {
  try {
    await signOut(auth);
    showMessage("আপনি সফলভাবে লগআউট করেছেন।");
  } catch (error) {
    showMessage(getAuthError(error));
  }
}

// AUTH STATE

onAuthStateChanged(auth, async (user) => {
  document.body.dataset.auth =
    user ? "logged-in" : "logged-out";

  if (user) {
    const profile = await getDoc(
      doc(db, "users", user.uid)
    );

    window.aynaCurrentUser = {
      uid: user.uid,
      email: user.email,
      name: user.displayName,
      photoURL: user.photoURL,
      profile: profile.exists() ? profile.data() : {}
    };

    document.dispatchEvent(
      new CustomEvent("ayna-auth-changed", {
        detail: { user: window.aynaCurrentUser }
      })
    );

  } else {
    window.aynaCurrentUser = null;

    document.dispatchEvent(
      new CustomEvent("ayna-auth-changed", {
        detail: { user: null }
      })
    );
  }
});

// ERROR TRANSLATION

function getAuthError(error) {
  const errors = {
    "auth/email-already-in-use":
      "এই Email দিয়ে ইতিমধ্যে অ্যাকাউন্ট রয়েছে।",

    "auth/invalid-email":
      "Email ঠিকানা সঠিক নয়।",

    "auth/weak-password":
      "পাসওয়ার্ড আরও শক্তিশালী করুন।",

    "auth/user-not-found":
      "এই Email দিয়ে কোনো অ্যাকাউন্ট পাওয়া যায়নি।",

    "auth/wrong-password":
      "পাসওয়ার্ড সঠিক নয়।",

    "auth/invalid-credential":
      "Email অথবা Password সঠিক নয়।",

    "auth/too-many-requests":
      "অনেকবার চেষ্টা হয়েছে। কিছুক্ষণ পর আবার চেষ্টা করুন।",

    "auth/network-request-failed":
      "ইন্টারনেট সংযোগ পরীক্ষা করুন।"
  };

  return errors[error.code] ||
    "দুঃখিত, কাজটি সম্পন্ন হয়নি। আবার চেষ্টা করুন।";
}

// GLOBAL FUNCTIONS

window.registerUser = registerUser;
window.loginUser = loginUser;
window.resetPassword = resetPassword;
window.uploadProfilePhoto = uploadProfilePhoto;
window.logoutUser = logoutUser;

console.log("AYNA BOOK Authentication System Ready");
