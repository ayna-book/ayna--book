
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

const $ = id => document.getElementById(id);
const statusBox = $("authStatus");
let busy = false;

function status(message, type = "info") {
  if (!statusBox) return;
  statusBox.textContent = message;
  statusBox.className = `status show ${type}`;
}

function speak(message) {
  if (!("speechSynthesis" in window)) return;

  window.speechSynthesis.cancel();

  const utterance = new SpeechSynthesisUtterance(message);
  utterance.lang = "bn-BD";
  utterance.rate = 0.92;

  const voice = speechSynthesis.getVoices().find(
    v => v.lang.toLowerCase().startsWith("bn")
  );

  if (voice) utterance.voice = voice;

  speechSynthesis.speak(utterance);
}

function warn(message) {
  status(message, "error");
  speak(message);
}

function digits(value) {
  return String(value).replace(/[০-৯]/g, d =>
    "০১২৩৪৫৬৭৮৯".indexOf(d)
  );
}

function friendlyError(error) {
  const messages = {
    "auth/email-already-in-use": "এই ইমেইলে অ্যাকাউন্ট আগে থেকেই আছে।",
    "auth/invalid-email": "ইমেইল ঠিকানাটি সঠিক নয়।",
    "auth/weak-password": "পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের হতে হবে।",
    "auth/operation-not-allowed": "Firebase Console-এ Email/Password sign-in চালু করুন।",
    "auth/invalid-credential": "ইমেইল অথবা পাসওয়ার্ড ভুল।",
    "auth/user-not-found": "এই ইমেইলে কোনো অ্যাকাউন্ট পাওয়া যায়নি।",
    "auth/wrong-password": "পাসওয়ার্ড সঠিক নয়।",
    "auth/network-request-failed": "ইন্টারনেট সংযোগ পরীক্ষা করুন।",
    "permission-denied": "Firestore Rules অনুমতি দেয়নি।",
    "storage/unauthorized": "Storage Rules অনুমতি দেয়নি।"
  };

  return messages[error.code] ||
    error.message ||
    "অজানা সমস্যা হয়েছে।";
}

// প্রোফাইল ছবি নির্বাচন ও Preview
$("regPhoto")?.addEventListener("change", event => {
  const file = event.target.files?.[0];
  const preview = $("regAvatarPreview");

  if (!file) {
    preview.hidden = true;
    return;
  }

  if (!file.type.startsWith("image/") ||
      file.size > 5 * 1024 * 1024) {
    warn("প্রোফাইল ছবি ৫ MB-এর মধ্যে হতে হবে।");
    event.target.value = "";
    preview.hidden = true;
    return;
  }

  if (preview.dataset.objectUrl) {
    URL.revokeObjectURL(preview.dataset.objectUrl);
  }

  preview.dataset.objectUrl = URL.createObjectURL(file);
  preview.src = preview.dataset.objectUrl;
  preview.hidden = false;
});

// নতুন অ্যাকাউন্ট তৈরি
$("signupForm")?.addEventListener("submit", async event => {
  event.preventDefault();

  if (busy) return;

  const name = $("regName").value.trim();
  const email = $("regEmail").value.trim().toLowerCase();
  const phone = digits($("regPhone").value.trim());
  const password = $("regPass").value;
  const repeat = $("regRePass").value;
  const file = $("regPhoto").files?.[0];

  if (name.length < 2)
    return warn("সঠিক পূর্ণ নাম লিখুন।");

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))
    return warn("সঠিক ইমেইল ঠিকানা লিখুন।");

  if (!/^(?:\+?88)?01[3-9]\d{8}$/.test(phone))
    return warn("সঠিক বাংলাদেশি মোবাইল নম্বর লিখুন।");

  if (password.length < 6)
    return warn("পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের দিন।");

  if (password !== repeat)
    return warn("পাসওয়ার্ড দুটি এক নয়। আবার লিখুন।");

  if (file &&
      (!file.type.startsWith("image/") ||
       file.size > 5 * 1024 * 1024)) {
    return warn("ছবি ৫ MB-এর মধ্যে হতে হবে।");
  }

  busy = true;

  const button = $("registerBtn");
  button.disabled = true;
  button.textContent = "অ্যাকাউন্ট তৈরি হচ্ছে…";

  let userCreated = false;

  try {
    const credential =
      await createUserWithEmailAndPassword(
        auth,
        email,
        password
      );

    const user = credential.user;
    userCreated = true;

    let photoURL = "";

    if (file) {
      try {
        const safeName = file.name.replace(/[^\w.-]/g, "_");

        const imageRef = storageRef(
          storage,
          `profilePhotos/${user.uid}/${Date.now()}_${safeName}`
        );

        await uploadBytes(
          imageRef,
          file,
          { contentType: file.type }
        );

        photoURL = await getDownloadURL(imageRef);

      } catch (uploadError) {
        console.warn(
          "Profile photo upload failed:",
          uploadError
        );
      }
    }

    await updateProfile(user, {
      displayName: name,
      photoURL
    });

    await setDoc(doc(firestore, "users", user.uid), {
      uid: user.uid,
      name,
      email,
      phone,
      photoURL,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp()
    });

    status(
      "অ্যাকাউন্ট তৈরি হয়েছে। এখন লগইন করতে পারবেন।",
      "success"
    );

    $("signupForm").reset();
    $("regAvatarPreview").hidden = true;

  } catch (error) {
    console.error(error);

    status(
      userCreated
        ? "অ্যাকাউন্ট তৈরি হয়েছে, কিন্তু প্রোফাইল সংরক্ষণে সমস্যা হয়েছে। Firebase Firestore Rules ও Database পরীক্ষা করুন: " +
          friendlyError(error)
        : friendlyError(error),
      "error"
    );

  } finally {
    busy = false;
    button.disabled = false;
    button.textContent = "অ্যাকাউন্ট তৈরি করুন";
  }
});

// লগইন
$("loginForm")?.addEventListener("submit", async event => {
  event.preventDefault();

  if (busy) return;

  busy = true;

  const button = $("loginBtn");
  button.disabled = true;

  try {
    await signInWithEmailAndPassword(
      auth,
      $("loginEmail").value.trim(),
      $("loginPass").value
    );

    location.replace("./dashboard.html");

  } catch (error) {
    status(friendlyError(error), "error");

  } finally {
    busy = false;
    button.disabled = false;
  }
});

// পাসওয়ার্ড রিসেট
$("forgotForm")?.addEventListener("submit", async event => {
  event.preventDefault();

  if (busy) return;

  busy = true;

  const button = $("forgotBtn");
  button.disabled = true;

  try {
    await sendPasswordResetEmail(
      auth,
      $("forgotEmail").value.trim()
    );

    status(
      "পাসওয়ার্ড রিসেট লিংক আপনার ইমেইলে পাঠানো হয়েছে।",
      "success"
    );

  } catch (error) {
    status(friendlyError(error), "error");

  } finally {
    busy = false;
    button.disabled = false;
  }
});
