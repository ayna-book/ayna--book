
/* =========================================
   AYNA BOOK
   File: auth.js
   Firebase SDK: 10.12.2
========================================= */

import { auth, firestore, storage } from "./firebase.js";

import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  sendPasswordResetEmail,
  updateProfile
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";

import {
  doc,
  setDoc,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

import {
  ref as storageRef,
  uploadBytes,
  getDownloadURL
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-storage.js";

/* ELEMENTS */

const $ = id => document.getElementById(id);

const statusBox = $("authStatus");

let busy = false;

/* STATUS MESSAGE */

function status(message, type = "info") {
  if (!statusBox) {
    console.error(message);
    return;
  }

  statusBox.textContent = message;
  statusBox.className = `status show ${type}`;
}

/* BENGALI VOICE WARNING */

function speak(message) {
  if (!("speechSynthesis" in window)) return;

  window.speechSynthesis.cancel();

  const utterance = new SpeechSynthesisUtterance(message);

  utterance.lang = "bn-BD";
  utterance.rate = 0.92;
  utterance.pitch = 1;

  const voice = speechSynthesis.getVoices().find(v =>
    v.lang.toLowerCase().startsWith("bn")
  );

  if (voice) {
    utterance.voice = voice;
  }

  speechSynthesis.speak(utterance);
}

function warn(message) {
  status(message, "error");
  speak(message);
}

/* BANGLA DIGITS TO ENGLISH */

function digits(value) {
  return String(value).replace(/[০-৯]/g, d =>
    "০১২৩৪৫৬৭৮৯".indexOf(d)
  );
}

/* FIREBASE ERROR MESSAGES */

function friendlyError(error) {
  const messages = {
    "auth/email-already-in-use":
      "এই ইমেইলে অ্যাকাউন্ট আগে থেকেই আছে। অন্য ইমেইল ব্যবহার করুন।",

    "auth/invalid-email":
      "ইমেইল ঠিকানাটি সঠিক নয়। আবার পরীক্ষা করুন।",

    "auth/weak-password":
      "পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের হতে হবে।",

    "auth/operation-not-allowed":
      "Firebase Console-এ Email/Password Sign-in চালু করুন।",

    "auth/invalid-credential":
      "ইমেইল অথবা পাসওয়ার্ড ভুল।",

    "auth/user-not-found":
      "এই ইমেইলে কোনো অ্যাকাউন্ট পাওয়া যায়নি।",

    "auth/wrong-password":
      "পাসওয়ার্ড সঠিক নয়।",

    "auth/too-many-requests":
      "অনেকবার চেষ্টা করা হয়েছে। কিছুক্ষণ পর আবার চেষ্টা করুন।",

    "auth/network-request-failed":
      "ইন্টারনেট সংযোগ পরীক্ষা করুন।",

    "auth/invalid-api-key":
      "Firebase API Key সঠিক নয়। firebase.js পরীক্ষা করুন।",

    "permission-denied":
      "Firestore Rules অনুমতি দেয়নি।",

    "storage/unauthorized":
      "Storage Rules অনুমতি দেয়নি।",

    "storage/canceled":
      "ছবি আপলোড বাতিল হয়েছে।"
  };

  return messages[error.code] ||
    error.message ||
    "অজানা সমস্যা হয়েছে।";
}

/* PROFILE PHOTO PREVIEW */

$("regPhoto")?.addEventListener("change", event => {
  const file = event.target.files?.[0];
  const preview = $("regAvatarPreview");

  if (!preview) return;

  if (!file) {
    preview.hidden = true;
    return;
  }

  if (
    !file.type.startsWith("image/") ||
    file.size > 5 * 1024 * 1024
  ) {
    warn("প্রোফাইল ছবি ৫ MB-এর মধ্যে হতে হবে।");

    event.target.value = "";
    preview.hidden = true;

    return;
  }

  if (preview.dataset.objectUrl) {
    URL.revokeObjectURL(preview.dataset.objectUrl);
  }

  const objectUrl = URL.createObjectURL(file);

  preview.dataset.objectUrl = objectUrl;
  preview.src = objectUrl;
  preview.hidden = false;
});

/* REGISTRATION */

$("signupForm")?.addEventListener("submit", async event => {
  event.preventDefault();

  if (busy) return;

  const name = $("regName").value.trim();

  const email = $("regEmail").value
    .trim()
    .toLowerCase();

  const phone = digits(
    $("regPhone").value.trim()
  );

  const password = $("regPass").value;
  const repeat = $("regRePass").value;

  const file = $("regPhoto")?.files?.[0];

  /* NAME VALIDATION */

  if (name.length < 2) {
    return warn("সঠিক পূর্ণ নাম লিখুন।");
  }

  /* EMAIL VALIDATION */

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return warn("সঠিক ইমেইল ঠিকানা লিখুন।");
  }

  /* BANGLADESH PHONE VALIDATION */

  if (!/^(?:\+?88)?01[3-9]\d{8}$/.test(phone)) {
    return warn("সঠিক বাংলাদেশি মোবাইল নম্বর লিখুন।");
  }

  /* PASSWORD VALIDATION */

  if (password.length < 6) {
    return warn("পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের দিন।");
  }

  if (password !== repeat) {
    return warn("পাসওয়ার্ড দুটি এক নয়। আবার লিখুন।");
  }

  /* PHOTO VALIDATION */

  if (
    file &&
    (
      !file.type.startsWith("image/") ||
      file.size > 5 * 1024 * 1024
    )
  ) {
    return warn("ছবি ৫ MB-এর মধ্যে হতে হবে।");
  }

  busy = true;

  const button = $("registerBtn");

  if (button) {
    button.disabled = true;
    button.textContent = "অ্যাকাউন্ট তৈরি হচ্ছে…";
  }

  let userCreated = false;

  try {

    /* CREATE FIREBASE ACCOUNT */

    const credential =
      await createUserWithEmailAndPassword(
        auth,
        email,
        password
      );

    const user = credential.user;

    userCreated = true;

    let photoURL = "";

    /* UPLOAD PROFILE PHOTO */

    if (file) {
      try {
        const safeName = file.name.replace(
          /[^\w.-]/g,
          "_"
        );

        const imageRef = storageRef(
          storage,
          `profilePhotos/${user.uid}/${Date.now()}_${safeName}`
        );

        await uploadBytes(
          imageRef,
          file,
          {
            contentType: file.type
          }
        );

        photoURL = await getDownloadURL(imageRef);

      } catch (uploadError) {
        console.error(
          "Profile photo upload failed:",
          uploadError
        );

        status(
          "অ্যাকাউন্ট তৈরি হয়েছে, কিন্তু ছবি আপলোড হয়নি।",
          "info"
        );
      }
    }

    /* UPDATE AUTH PROFILE */

    await updateProfile(user, {
      displayName: name,
      photoURL: photoURL || null
    });

    /* SAVE USER PROFILE IN FIRESTORE */

    await setDoc(
      doc(firestore, "users", user.uid),
      {
        uid: user.uid,
        name: name,
        email: email,
        phone: phone,
        photoURL: photoURL,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      }
    );

    status(
      "অভিনন্দন! আপনার AYNA BOOK অ্যাকাউন্ট তৈরি হয়েছে। এখন লগইন করতে পারবেন।",
      "success"
    );

    $("signupForm").reset();

    const preview = $("regAvatarPreview");

    if (preview) {
      if (preview.dataset.objectUrl) {
        URL.revokeObjectURL(preview.dataset.objectUrl);
        delete preview.dataset.objectUrl;
      }

      preview.hidden = true;
    }

    speak("আপনার অ্যাকাউন্ট সফলভাবে তৈরি হয়েছে।");

  } catch (error) {

    console.error("Registration error:", error);

    if (userCreated) {
      status(
        "Firebase Authentication-এ অ্যাকাউন্ট তৈরি হয়েছে, কিন্তু প্রোফাইল সম্পূর্ণ সংরক্ষণ হয়নি। Firestore Rules পরীক্ষা করুন। বিস্তারিত: " +
        friendlyError(error),
        "error"
      );
    } else {
      warn(friendlyError(error));
    }

  } finally {

    busy = false;

    if (button) {
      button.disabled = false;
      button.textContent = "অ্যাকাউন্ট তৈরি করুন";
    }
  }
});

/* LOGIN */

$("loginForm")?.addEventListener("submit", async event => {
  event.preventDefault();

  if (busy) return;

  const email = $("loginEmail").value
    .trim()
    .toLowerCase();

  const password = $("loginPass").value;

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return warn("সঠিক ইমেইল ঠিকানা লিখুন।");
  }

  if (!password) {
    return warn("আপনার পাসওয়ার্ড লিখুন।");
  }

  busy = true;

  const button = $("loginBtn");

  if (button) {
    button.disabled = true;
    button.textContent = "লগইন হচ্ছে…";
  }

  try {

    await signInWithEmailAndPassword(
      auth,
      email,
      password
    );

    status("লগইন সফল হয়েছে। ড্যাশবোর্ড খুলছে…", "success");

    location.replace("./dashboard.html");

  } catch (error) {

    console.error("Login error:", error);

    warn(friendlyError(error));

  } finally {

    busy = false;

    if (button) {
      button.disabled = false;
      button.textContent = "লগইন করুন";
    }
  }
});

/* PASSWORD RESET */

$("forgotForm")?.addEventListener("submit", async event => {
  event.preventDefault();

  if (busy) return;

  const email = $("forgotEmail").value
    .trim()
    .toLowerCase();

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return warn("সঠিক ইমেইল ঠিকানা লিখুন।");
  }

  busy = true;

  const button = $("forgotBtn");

  if (button) {
    button.disabled = true;
    button.textContent = "পাঠানো হচ্ছে…";
  }

  try {

    await sendPasswordResetEmail(
      auth,
      email
    );

    status(
      "পাসওয়ার্ড রিসেট লিংক আপনার ইমেইলে পাঠানো হয়েছে। ইমেইল ইনবক্স পরীক্ষা করুন।",
      "success"
    );

    speak("আপনার ইমেইলে পাসওয়ার্ড রিসেট লিংক পাঠানো হয়েছে।");

  } catch (error) {

    console.error("Password reset error:", error);

    warn(friendlyError(error));

  } finally {

    busy = false;

    if (button) {
      button.disabled = false;
      button.textContent = "রিসেট লিংক পাঠান";
    }
  }
});

/* FIREBASE INITIALIZATION MESSAGE */

console.log("AYNA BOOK Authentication module loaded.");
