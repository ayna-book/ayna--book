
import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  sendPasswordResetEmail,
  updateProfile
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";

import {
  ref,
  set,
  update
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-database.js";

import {
  ref as storageRef,
  uploadBytes,
  getDownloadURL
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-storage.js";

import { auth, db, storage } from "./firebase.js";

const $ = (id) => document.getElementById(id);

const signupForm = $("signupForm");
const loginForm = $("loginForm");
const forgotForm = $("forgotForm");
const statusBox = $("authStatus");

let busy = false;
let voiceList = [];

if ("speechSynthesis" in window) {
  voiceList = window.speechSynthesis.getVoices();

  window.speechSynthesis.onvoiceschanged = () => {
    voiceList = window.speechSynthesis.getVoices();
  };
}

// ------------------------------------
// বাংলা সতর্কবার্তা ও Voice
// ------------------------------------

function speakBangla(message) {
  const enabled = $("voiceEnabled");

  if (enabled && !enabled.checked) return;
  if (!("speechSynthesis" in window)) return;

  window.speechSynthesis.cancel();

  const utterance = new SpeechSynthesisUtterance(message);
  utterance.lang = "bn-BD";
  utterance.rate = 0.88;
  utterance.pitch = 1.12;
  utterance.volume = 1;

  const bengaliVoices = voiceList.filter(v =>
    /^bn([-_]|$)/i.test(v.lang)
  );

  const femaleVoice = bengaliVoices.find(v =>
    /female|woman|zira|heera|priya|sara/i.test(v.name)
  );

  const selectedVoice = femaleVoice || bengaliVoices[0];

  if (selectedVoice) {
    utterance.voice = selectedVoice;
  }

  window.speechSynthesis.speak(utterance);
}

// ------------------------------------
// Status message
// ------------------------------------

function showMessage(message, type = "info", speak = false) {
  if (!statusBox) return;

  statusBox.textContent = message;
  statusBox.className = `status ${type}`;

  if (speak) speakBangla(message);
}

function clearMessage() {
  if (statusBox) {
    statusBox.textContent = "";
    statusBox.className = "status";
  }
}

// ------------------------------------
// Panel switching
// ------------------------------------

function showPanel(panelName) {
  $("signupPanel").hidden = panelName !== "signup";
  $("loginPanel").hidden = panelName !== "login";
  $("forgotPanel").hidden = panelName !== "forgot";

  $("tabSignupBtn").classList.toggle(
    "active",
    panelName === "signup"
  );

  $("tabLoginBtn").classList.toggle(
    "active",
    panelName === "login"
  );

  clearMessage();
}

$("tabSignupBtn").addEventListener("click", () => {
  showPanel("signup");
});

$("tabLoginBtn").addEventListener("click", () => {
  showPanel("login");
});

$("openForgotBtn").addEventListener("click", () => {
  showPanel("forgot");
});

$("openForgotBtnLogin").addEventListener("click", () => {
  showPanel("forgot");
});

$("backToLoginBtn").addEventListener("click", () => {
  showPanel("login");
});

// ------------------------------------
// Password show / hide
// ------------------------------------

document.querySelectorAll("[data-toggle-pass]").forEach(button => {
  button.addEventListener("click", () => {
    const input = $(button.dataset.togglePass);

    if (!input) return;

    const showing = input.type === "text";

    input.type = showing ? "password" : "text";
    button.textContent = showing ? "দেখুন" : "লুকান";
  });
});

// ------------------------------------
// Button lock: prevent repeated clicks
// ------------------------------------

function setBusy(button, value, busyText = "অপেক্ষা করুন...") {
  if (!button) return;

  button.disabled = value;

  if (value) {
    button.dataset.originalText = button.textContent;
    button.textContent = busyText;
    button.classList.add("is-loading");
  } else {
    button.textContent =
      button.dataset.originalText || button.textContent;

    button.classList.remove("is-loading");
  }
}

// ------------------------------------
// Name validation
// ------------------------------------

function validateName(name) {
  const value = name.trim().replace(/\s+/g, " ");

  if (value.length < 2) {
    return "আপনার নাম কমপক্ষে ২ অক্ষরের হতে হবে।";
  }

  if (value.length > 60) {
    return "আপনার নাম ৬০ অক্ষরের মধ্যে লিখুন।";
  }

  // বাংলা ও ইংরেজি অক্ষর, ফাঁকা জায়গা এবং সাধারণ নামের চিহ্ন
  const valid = /^[\p{L}\p{M}][\p{L}\p{M}\s.'’-]*$/u.test(value);

  if (!valid) {
    return "নামে অপ্রয়োজনীয় সংখ্যা বা চিহ্ন রয়েছে। সঠিক নাম লিখুন।";
  }

  return "";
}

// ------------------------------------
// Email validation and typo suggestions
// ------------------------------------

function validateEmail(email) {
  const value = email.trim().toLowerCase();

  if (!value) {
    return "আপনার ইমেইল ঠিকানা লিখুন।";
  }

  const emailPattern =
    /^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9-]+(?:\.[a-zA-Z0-9-]+)+$/;

  if (!emailPattern.test(value)) {
    return "ইমেইল ঠিকানাটি সঠিক নয়। আবার পরীক্ষা করুন।";
  }

  const typoDomains = {
    "gmial.com": "gmail.com",
    "gamil.com": "gmail.com",
    "gmai.com": "gmail.com",
    "gmail.co": "gmail.com",
    "yaho.com": "yahoo.com",
    "yahoo.co": "yahoo.com",
    "outlok.com": "outlook.com",
    "hotmai.com": "hotmail.com"
  };

  const parts = value.split("@");
  const domain = parts[1];

  if (typoDomains[domain]) {
    return `আপনি কি ${parts[0]}@${typoDomains[domain]} লিখতে চেয়েছেন? ইমেইলটি যাচাই করুন।`;
  }

  return "";
}

// ------------------------------------
// Phone validation
// ------------------------------------

function validatePhone(phone) {
  const value = phone.trim();

  // ফোন নম্বর ঐচ্ছিক
  if (!value) return "";

  const normalized = value.replace(/[\s()-]/g, "");

  // বাংলাদেশি নম্বর: 01XXXXXXXXX অথবা +8801XXXXXXXXX
  const bangladesh =
    /^(?:\+?8801|01)[3-9]\d{8}$/;

  // সাধারণ আন্তর্জাতিক E.164 নম্বর
  const international =
    /^\+[1-9]\d{7,14}$/;

  if (!bangladesh.test(normalized) &&
      !international.test(normalized)) {
    return "মোবাইল নম্বরটি সঠিক নয়। বাংলাদেশের নম্বর হলে 01XXXXXXXXX অথবা +8801XXXXXXXXX লিখুন।";
  }

  return "";
}

// ------------------------------------
// Password strength
// ------------------------------------

function getPasswordStrength(password) {
  let score = 0;

  if (password.length >= 8) score++;
  if (password.length >= 12) score++;
  if (/[a-z]/.test(password)) score++;
  if (/[A-Z]/.test(password)) score++;
  if (/[0-9]/.test(password)) score++;
  if (/[^A-Za-z0-9]/.test(password)) score++;

  return score;
}

function updatePasswordMeter() {
  const password = $("regPass").value;
  const score = getPasswordStrength(password);

  const bar = $("passwordStrengthBar");
  const text = $("passwordStrengthText");

  if (!bar || !text) return;

  const percent = Math.min(100, (score / 6) * 100);

  bar.style.width = `${percent}%`;

  if (!password) {
    text.textContent =
      "বড় হাতের অক্ষর, ছোট হাতের অক্ষর, সংখ্যা ও চিহ্ন ব্যবহার করুন।";
  } else if (score <= 2) {
    text.textContent = "দুর্বল পাসওয়ার্ড। আরও শক্তিশালী করুন।";
  } else if (score <= 4) {
    text.textContent = "মাঝারি পাসওয়ার্ড। আরও শক্তিশালী করা ভালো।";
  } else {
    text.textContent = "শক্তিশালী পাসওয়ার্ড।";
  }
}

$("regPass").addEventListener("input", updatePasswordMeter);

// ------------------------------------
// Profile photo preview
// ------------------------------------

$("regPhoto").addEventListener("change", () => {
  const file = $("regPhoto").files[0];

  if (!file) return;

  const allowedTypes = [
    "image/jpeg",
    "image/png",
    "image/webp"
  ];

  if (!allowedTypes.includes(file.type)) {
    showMessage(
      "ছবির ফরম্যাট JPG, PNG অথবা WEBP হতে হবে।",
      "error",
      true
    );

    $("regPhoto").value = "";
    return;
  }

  if (file.size > 5 * 1024 * 1024) {
    showMessage(
      "ছবির আকার ৫ MB-এর কম হতে হবে।",
      "error",
      true
    );

    $("regPhoto").value = "";
    return;
  }

  const preview = $("regAvatarPreview");
  const placeholder = $("regAvatarPlaceholder");

  preview.src = URL.createObjectURL(file);
  preview.hidden = false;
  placeholder.hidden = true;
});

// ------------------------------------
// Firebase error messages
// ------------------------------------

function friendlyFirebaseError(error) {
  const code = error?.code || "";

  const messages = {
    "auth/email-already-in-use":
      "এই ইমেইল দিয়ে আগে থেকেই অ্যাকাউন্ট রয়েছে। লগইন করুন।",

    "auth/invalid-email":
      "ইমেইল ঠিকানাটি সঠিক নয়।",

    "auth/weak-password":
      "পাসওয়ার্ডটি দুর্বল। আরও শক্তিশালী পাসওয়ার্ড দিন।",

    "auth/user-not-found":
      "এই ইমেইলে অ্যাকাউন্ট পাওয়া যায়নি।",

    "auth/wrong-password":
      "ইমেইল অথবা পাসওয়ার্ড সঠিক নয়।",

    "auth/invalid-credential":
      "ইমেইল অথবা পাসওয়ার্ড সঠিক নয়।",

    "auth/too-many-requests":
      "অনেকবার চেষ্টা করা হয়েছে। কিছুক্ষণ পরে আবার চেষ্টা করুন।",

    "auth/network-request-failed":
      "ইন্টারনেট সংযোগ পরীক্ষা করে আবার চেষ্টা করুন।",

    "auth/operation-not-allowed":
      "Firebase Console-এ এই Login পদ্ধতি চালু করা নেই।"
  };

  return messages[code] ||
    "অনুরোধটি সম্পন্ন হয়নি। আবার চেষ্টা করুন।";
}

// ------------------------------------
// Registration
// ------------------------------------

signupForm.addEventListener("submit", async (event) => {
  event.preventDefault();

  if (busy) return;

  const button = $("signupSubmitBtn");

  const name = $("regName").value.trim();
  const email = $("regEmail").value.trim().toLowerCase();
  const phone = $("regPhone").value.trim();
  const password = $("regPass").value;
  const confirmPassword = $("regRePass").value;
  const photo = $("regPhoto").files[0];

  // Name check
  const nameError = validateName(name);

  if (nameError) {
    showMessage(nameError, "error", true);
    $("regName").focus();
    return;
  }

  // Email check
  const emailError = validateEmail(email);

  if (emailError) {
    showMessage(emailError, "error", true);
    $("regEmail").focus();
    return;
  }

  // Phone check
  const phoneError = validatePhone(phone);

  if (phoneError) {
    showMessage(phoneError, "error", true);
    $("regPhone").focus();
    return;
  }

  // Password check
  if (password.length < 8) {
    showMessage(
      "পাসওয়ার্ড কমপক্ষে ৮ অক্ষরের হতে হবে।",
      "error",
      true
    );

    $("regPass").focus();
    return;
  }

  if (getPasswordStrength(password) < 4) {
    showMessage(
      "আপনার পাসওয়ার্ড আরও শক্তিশালী করুন। বড় ও ছোট অক্ষর, সংখ্যা এবং চিহ্ন ব্যবহার করুন।",
      "error",
      true
    );

    $("regPass").focus();
    return;
  }

  if (password !== confirmPassword) {
    showMessage(
      "আপনার দেওয়া দুটি পাসওয়ার্ড মিলছে না। আবার লিখুন।",
      "error",
      true
    );

    $("regRePass").focus();
    return;
  }

  if (photo && photo.size > 5 * 1024 * 1024) {
    showMessage(
      "প্রোফাইল ছবির আকার ৫ MB-এর কম হতে হবে।",
      "error",
      true
    );
    return;
  }

  busy = true;
  setBusy(button, true, "অ্যাকাউন্ট তৈরি হচ্ছে...");

  try {
    const credential =
      await createUserWithEmailAndPassword(
        auth,
        email,
        password
      );

    const user = credential.user;

    let photoURL = "";

    // Optional profile photo upload
    if (photo) {
      const safeName = photo.name.replace(/[^a-zA-Z0-9._-]/g, "_");

      const imageRef = storageRef(
        storage,
        `profile-photos/${user.uid}/${Date.now()}-${safeName}`
      );

      await uploadBytes(imageRef, photo, {
        contentType: photo.type
      });

      photoURL = await getDownloadURL(imageRef);
    }

    await updateProfile(user, {
      displayName: name,
      photoURL: photoURL || null
    });

    const userData = {
      uid: user.uid,
      name,
      email,
      phone,
      photoURL,
      bio: "",
      createdAt: Date.now(),
      profileUpdatedAt: Date.now()
    };

    await set(ref(db, `users/${user.uid}`), userData);

    showMessage(
      "অভিনন্দন! আপনার AYNA BOOK অ্যাকাউন্ট তৈরি হয়েছে।",
      "success",
      true
    );

    setTimeout(() => {
      window.location.href = "./dashboard.html";
    }, 1200);

  } catch (error) {
    console.error("Registration error:", error);

    showMessage(
      friendlyFirebaseError(error),
      "error",
      true
    );

  } finally {
    busy = false;
    setBusy(button, false);
  }
});

// ------------------------------------
// Login
// ------------------------------------

loginForm.addEventListener("submit", async (event) => {
  event.preventDefault();

  if (busy) return;

  const button = $("loginSubmitBtn");

  const email = $("loginEmail").value.trim().toLowerCase();
  const password = $("loginPass").value;

  const emailError = validateEmail(email);

  if (emailError) {
    showMessage(emailError, "error", true);
    $("loginEmail").focus();
    return;
  }

  if (!password) {
    showMessage(
      "আপনার পাসওয়ার্ড লিখুন।",
      "error",
      true
    );
    $("loginPass").focus();
    return;
  }

  busy = true;
  setBusy(button, true, "লগইন হচ্ছে...");

  try {
    await signInWithEmailAndPassword(
      auth,
      email,
      password
    );

    showMessage(
      "লগইন সফল হয়েছে। AYNA BOOK-এ স্বাগতম।",
      "success",
      true
    );

    setTimeout(() => {
      window.location.href = "./dashboard.html";
    }, 700);

  } catch (error) {
    console.error("Login error:", error);

    showMessage(
      friendlyFirebaseError(error),
      "error",
      true
    );

  } finally {
    busy = false;
    setBusy(button, false);
  }
});

// ------------------------------------
// Password reset
// ------------------------------------

forgotForm.addEventListener("submit", async (event) => {
  event.preventDefault();

  if (busy) return;

  const button = $("forgotSubmitBtn");
  const email = $("forgotEmail").value.trim().toLowerCase();

  const emailError = validateEmail(email);

  if (emailError) {
    showMessage(emailError, "error", true);
    $("forgotEmail").focus();
    return;
  }

  busy = true;
  setBusy(button, true, "পাঠানো হচ্ছে...");

  try {
    await sendPasswordResetEmail(auth, email);

    showMessage(
      "যদি এই ইমেইলে অ্যাকাউন্ট থাকে, পাসওয়ার্ড রিসেটের নির্দেশনা পাঠানো হয়েছে।",
      "success",
      true
    );

  } catch (error) {
    console.error("Password reset error:", error);

    showMessage(
      friendlyFirebaseError(error),
      "error",
      true
    );

  } finally {
    busy = false;
    setBusy(button, false);
  }
});

// ------------------------------------
// Initial state
// ------------------------------------

showPanel("signup");
updatePasswordMeter();
