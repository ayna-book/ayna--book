
/* ==========================================
   AYNA BOOK - AUTHENTICATION SYSTEM
   File: auth.js
   ========================================== */

import {
  auth,
  firestore,
  storage
} from "./firebase.js";

import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  sendPasswordResetEmail,
  sendEmailVerification,
  updateProfile
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";

import {
  doc,
  setDoc,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

import {
  ref,
  uploadBytes,
  getDownloadURL
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-storage.js";

// ==========================================
// ELEMENTS
// ==========================================

const signupForm = document.getElementById("signupForm");
const loginForm = document.getElementById("loginForm");
const forgotForm = document.getElementById("forgotForm");

const statusBox = document.getElementById("authStatus");

const registerBtn = document.getElementById("registerBtn");
const loginBtn = document.getElementById("loginBtn");
const forgotBtn = document.getElementById("forgotBtn");

const photoInput = document.getElementById("regPhoto");
const photoPreview = document.getElementById("regAvatarPreview");

// Prevent duplicate submissions
let isSubmitting = false;

// ==========================================
// BANGLA VOICE MESSAGE
// ==========================================

function speakBangla(message) {
  if (!("speechSynthesis" in window)) return;

  window.speechSynthesis.cancel();

  const speech = new SpeechSynthesisUtterance(message);

  speech.lang = "bn-BD";
  speech.rate = 0.9;
  speech.pitch = 1.05;
  speech.volume = 1;

  const voices = window.speechSynthesis.getVoices();

  const banglaVoice = voices.find(voice =>
    voice.lang.toLowerCase().startsWith("bn")
  );

  if (banglaVoice) {
    speech.voice = banglaVoice;
  }

  window.speechSynthesis.speak(speech);
}

// ==========================================
// SHOW MESSAGE
// ==========================================

function showMessage(message, type = "info", voice = false) {
  if (statusBox) {
    statusBox.textContent = message;
    statusBox.className = "status " + type;
  }

  if (voice) {
    speakBangla(message);
  }
}

// ==========================================
// BUTTON LOADING
// ==========================================

function setLoading(button, loading, originalText) {
  if (!button) return;

  button.disabled = loading;
  button.textContent = loading ? "অপেক্ষা করুন..." : originalText;
}

// ==========================================
// INPUT VALIDATION
// ==========================================

function validateEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

function validatePhone(phone) {
  const clean = phone.replace(/[\s-]/g, "");
  return /^(\+?8801|01)[3-9]\d{8}$/.test(clean);
}

function validateName(name) {
  return name.length >= 2 && name.length <= 60;
}

function validatePassword(password) {
  return password.length >= 6;
}

// ==========================================
// ERROR TRANSLATION
// ==========================================

function friendlyError(error) {
  const code = error?.code || "";

  const messages = {
    "auth/email-already-in-use":
      "এই ইমেইল দিয়ে আগে অ্যাকাউন্ট খোলা হয়েছে। অন্য ইমেইল ব্যবহার করুন।",

    "auth/invalid-email":
      "ইমেইল ঠিকানাটি সঠিক নয়। আবার পরীক্ষা করুন।",

    "auth/weak-password":
      "পাসওয়ার্ড দুর্বল। কমপক্ষে ৬ অক্ষর ব্যবহার করুন।",

    "auth/user-not-found":
      "এই ইমেইলে কোনো অ্যাকাউন্ট পাওয়া যায়নি।",

    "auth/wrong-password":
      "পাসওয়ার্ড ভুল হয়েছে। আবার চেষ্টা করুন।",

    "auth/invalid-credential":
      "ইমেইল অথবা পাসওয়ার্ড সঠিক নয়।",

    "auth/too-many-requests":
      "অনেকবার চেষ্টা করা হয়েছে। কিছুক্ষণ পরে আবার চেষ্টা করুন।",

    "auth/network-request-failed":
      "ইন্টারনেট সংযোগ পরীক্ষা করুন।",

    "auth/operation-not-allowed":
      "Firebase Console-এ এই লগইন পদ্ধতি চালু করা হয়নি।",

    "auth/configuration-not-found":
      "Firebase Authentication কনফিগারেশন পাওয়া যায়নি।"
  };

  return messages[code] ||
    "দুঃখিত, কাজটি সম্পন্ন হয়নি। আবার চেষ্টা করুন।";
}

// ==========================================
// PROFILE PHOTO PREVIEW
// ==========================================

if (photoInput) {
  photoInput.addEventListener("change", () => {
    const file = photoInput.files?.[0];

    if (!file) {
      if (photoPreview) photoPreview.hidden = true;
      return;
    }

    if (!file.type.startsWith("image/")) {
      photoInput.value = "";
      showMessage(
        "অনুগ্রহ করে একটি ছবি নির্বাচন করুন।",
        "error",
        true
      );
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      photoInput.value = "";
      showMessage(
        "ছবির আকার ৫ মেগাবাইটের কম হতে হবে।",
        "error",
        true
      );
      return;
    }

    if (photoPreview) {
      photoPreview.src = URL.createObjectURL(file);
      photoPreview.hidden = false;
    }
  });
}

// ==========================================
// UPLOAD PROFILE PHOTO
// ==========================================

async function uploadProfilePhoto(user, file) {
  if (!file) return "";

  const imageRef = ref(
    storage,
    `profilePhotos/${user.uid}/profile`
  );

  await uploadBytes(imageRef, file, {
    contentType: file.type
  });

  return await getDownloadURL(imageRef);
}

// ==========================================
// REGISTRATION
// ==========================================

if (signupForm) {
  signupForm.addEventListener("submit", async event => {
    event.preventDefault();

    if (isSubmitting) return;

    const name = document.getElementById("regName")
      .value.trim();

    const email = document.getElementById("regEmail")
      .value.trim().toLowerCase();

    const phone = document.getElementById("regPhone")
      .value.trim();

    const password = document.getElementById("regPass")
      .value;

    const confirmPassword = document.getElementById("regRePass")
      .value;

    const photo = photoInput?.files?.[0] || null;

    // Validation
    if (!validateName(name)) {
      showMessage(
        "সঠিক নাম লিখুন। নাম কমপক্ষে ২ অক্ষরের হতে হবে।",
        "error",
        true
      );
      return;
    }

    if (!validateEmail(email)) {
      showMessage(
        "আপনার ইমেইল ঠিকানাটি ভুল। সঠিক Gmail বা ইমেইল লিখুন।",
        "error",
        true
      );
      return;
    }

    if (!validatePhone(phone)) {
      showMessage(
        "বাংলাদেশের সঠিক মোবাইল নম্বর লিখুন।",
        "error",
        true
      );
      return;
    }

    if (!validatePassword(password)) {
      showMessage(
        "পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের হতে হবে।",
        "error",
        true
      );
      return;
    }

    if (password !== confirmPassword) {
      showMessage(
        "দুটি পাসওয়ার্ড মিলছে না। আবার লিখুন।",
        "error",
        true
      );
      return;
    }

    if (photo && (
      !photo.type.startsWith("image/") ||
      photo.size > 5 * 1024 * 1024
    )) {
      showMessage(
        "সঠিক ছবি নির্বাচন করুন। ছবির আকার ৫ MB-এর কম হতে হবে।",
        "error",
        true
      );
      return;
    }

    isSubmitting = true;
    setLoading(registerBtn, true, "অ্যাকাউন্ট তৈরি করুন");

    try {
      const credential =
        await createUserWithEmailAndPassword(
          auth,
          email,
          password
        );

      const user = credential.user;

      let photoURL = "";

      if (photo) {
        photoURL = await uploadProfilePhoto(user, photo);
      }

      await updateProfile(user, {
        displayName: name,
        photoURL: photoURL || null
      });

      await setDoc(doc(firestore, "users", user.uid), {
        uid: user.uid,
        name: name,
        email: email,
        phone: phone,
        photoURL: photoURL,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      });

      await sendEmailVerification(user);

      showMessage(
        "অ্যাকাউন্ট তৈরি হয়েছে। আপনার ইমেইল যাচাই করার জন্য মেইল পাঠানো হয়েছে।",
        "success",
        true
      );

      signupForm.reset();

      if (photoPreview) {
        photoPreview.hidden = true;
        photoPreview.removeAttribute("src");
      }

    } catch (error) {
      console.error("Registration error:", error);

      showMessage(
        friendlyError(error),
        "error",
        true
      );

    } finally {
      isSubmitting = false;
      setLoading(
        registerBtn,
        false,
        "অ্যাকাউন্ট তৈরি করুন"
      );
    }
  });
}

// ==========================================
// LOGIN
// ==========================================

if (loginForm) {
  loginForm.addEventListener("submit", async event => {
    event.preventDefault();

    if (isSubmitting) return;

    const email = document.getElementById("loginEmail")
      .value.trim().toLowerCase();

    const password = document.getElementById("loginPass")
      .value;

    if (!validateEmail(email) || !password) {
      showMessage(
        "সঠিক ইমেইল এবং পাসওয়ার্ড লিখুন।",
        "error",
        true
      );
      return;
    }

    isSubmitting = true;
    setLoading(loginBtn, true, "লগইন");

    try {
      const credential =
        await signInWithEmailAndPassword(
          auth,
          email,
          password
        );

      showMessage(
        "লগইন সফল হয়েছে। স্বাগতম!",
        "success",
        true
      );

      // Dashboard redirect
      window.location.href = "./dashboard.html";

    } catch (error) {
      console.error("Login error:", error);

      showMessage(
        friendlyError(error),
        "error",
        true
      );

    } finally {
      isSubmitting = false;
      setLoading(loginBtn, false, "লগইন");
    }
  });
}

// ==========================================
// PASSWORD RESET
// ==========================================

if (forgotForm) {
  forgotForm.addEventListener("submit", async event => {
    event.preventDefault();

    if (isSubmitting) return;

    const email = document.getElementById("forgotEmail")
      .value.trim().toLowerCase();

    if (!validateEmail(email)) {
      showMessage(
        "পাসওয়ার্ড রিসেটের জন্য সঠিক ইমেইল লিখুন।",
        "error",
        true
      );
      return;
    }

    isSubmitting = true;
    setLoading(forgotBtn, true, "রিসেট লিংক পাঠান");

    try {
      await sendPasswordResetEmail(auth, email);

      showMessage(
        "পাসওয়ার্ড রিসেট লিংক আপনার ইমেইলে পাঠানো হয়েছে।",
        "success",
        true
      );

      forgotForm.reset();

    } catch (error) {
      console.error("Password reset error:", error);

      showMessage(
        friendlyError(error),
        "error",
        true
      );

    } finally {
      isSubmitting = false;
      setLoading(
        forgotBtn,
        false,
        "রিসেট লিংক পাঠান"
      );
    }
  });
}

console.log("AYNA BOOK Authentication module loaded.");
