
/* =========================================================
   AYNA BOOK — REGISTRATION ENGINE
   FILE: register.js
   FIREBASE SDK: 13.5.0

   FEATURES:
   1. Firebase Authentication
   2. Unique AYNA ID Generation
   3. User Profile Creation
   4. Profile Photo Upload
   5. Email Verification
   6. Realtime Database
   7. Form Validation
   ========================================================= */

import { auth, database, storage } from "./firebase.js";

import {
  createUserWithEmailAndPassword,
  sendEmailVerification,
  updateProfile
} from "https://www.gstatic.com/firebasejs/13.5.0/firebase-auth.js";

import {
  ref as databaseRef,
  set,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/13.5.0/firebase-database.js";

import {
  ref as storageRef,
  uploadBytes,
  getDownloadURL
} from "https://www.gstatic.com/firebasejs/13.5.0/firebase-storage.js";

/* =========================================================
   HTML ELEMENTS
========================================================= */

const registerForm = document.getElementById("registerForm");

const nameInput = document.getElementById("registerName");
const emailInput = document.getElementById("registerEmail");
const phoneInput = document.getElementById("registerPhone");
const countryInput = document.getElementById("registerCountry");

const passwordInput = document.getElementById("registerPassword");
const confirmPasswordInput = document.getElementById("confirmPassword");

const photoInput = document.getElementById("registerPhoto");
const photoPreview = document.getElementById("photoPreview");

const termsCheckbox = document.getElementById("agreeTerms");

const registerButton = document.getElementById("registerSubmit");
const messageBox = document.getElementById("registerMessage");

const togglePassword = document.getElementById(
  "toggleRegisterPassword"
);

/* =========================================================
   MESSAGE
========================================================= */

function showMessage(message, type = "info") {
  if (!messageBox) return;

  messageBox.textContent = message;
  messageBox.className = type;
}

/* =========================================================
   LOADING BUTTON
========================================================= */

function setLoading(loading) {
  if (!registerButton) return;

  registerButton.disabled = loading;

  registerButton.textContent = loading
    ? "ACCOUNT CREATING..."
    : "CREATE ACCOUNT";
}

/* =========================================================
   GENERATE UNIQUE AYNA ID
========================================================= */

function generateAYNAID() {
  const randomNumber = Math.floor(
    100000000000 +
    Math.random() * 900000000000
  );

  return "AYNA-" + randomNumber;
}

/* =========================================================
   VALIDATE EMAIL
========================================================= */

function isValidEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

/* =========================================================
   VALIDATE PHONE
========================================================= */

function isValidPhone(phone) {
  const cleaned = phone.replace(/[\s()-]/g, "");

  return /^\+?[0-9]{10,15}$/.test(cleaned);
}

/* =========================================================
   PASSWORD SHOW / HIDE
========================================================= */

if (togglePassword && passwordInput) {
  togglePassword.addEventListener("click", () => {
    const hidden = passwordInput.type === "password";

    passwordInput.type = hidden
      ? "text"
      : "password";

    togglePassword.textContent = hidden
      ? "Hide"
      : "Show";
  });
}

/* =========================================================
   PROFILE PHOTO PREVIEW
========================================================= */

if (photoInput) {
  photoInput.addEventListener("change", () => {
    const file = photoInput.files?.[0];

    if (!file) {
      if (photoPreview) photoPreview.innerHTML = "";
      return;
    }

    const allowedTypes = [
      "image/jpeg",
      "image/png",
      "image/webp"
    ];

    if (!allowedTypes.includes(file.type)) {
      showMessage(
        "শুধু JPG, PNG অথবা WebP ছবি নির্বাচন করুন।",
        "error"
      );

      photoInput.value = "";
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      showMessage(
        "ছবির সর্বোচ্চ সাইজ ৫ MB হতে পারবে।",
        "error"
      );

      photoInput.value = "";
      return;
    }

    if (photoPreview) {
      const imageURL = URL.createObjectURL(file);

      photoPreview.innerHTML = "";

      const image = document.createElement("img");

      image.src = imageURL;
      image.alt = "Profile photo preview";

      image.style.width = "110px";
      image.style.height = "110px";
      image.style.objectFit = "cover";
      image.style.borderRadius = "50%";
      image.style.border = "2px solid #FFD700";
      image.style.margin = "12px auto";
      image.style.display = "block";

      photoPreview.appendChild(image);
    }
  });
}

/* =========================================================
   UPLOAD PROFILE PHOTO
========================================================= */

async function uploadProfilePhoto(user, file) {
  if (!file) return "";

  const filePath =
    `users/${user.uid}/profile/profile_${Date.now()}`;

  const fileReference = storageRef(storage, filePath);

  const uploadResult = await uploadBytes(
    fileReference,
    file,
    {
      contentType: file.type
    }
  );

  return await getDownloadURL(uploadResult.ref);
}

/* =========================================================
   REGISTER FORM
========================================================= */

if (registerForm) {

  registerForm.addEventListener("submit", async (event) => {

    event.preventDefault();

    showMessage("");

    const fullName = nameInput.value.trim();
    const email = emailInput.value.trim().toLowerCase();
    const phone = phoneInput.value.trim();
    const country = countryInput.value.trim();

    const password = passwordInput.value;
    const confirmPassword = confirmPasswordInput.value;

    const photoFile = photoInput?.files?.[0] || null;

    /* NAME VALIDATION */

    if (fullName.length < 2 || fullName.length > 80) {
      showMessage(
        "আপনার সঠিক পূর্ণ নাম লিখুন।",
        "error"
      );

      nameInput.focus();
      return;
    }

    /* EMAIL VALIDATION */

    if (!isValidEmail(email)) {
      showMessage(
        "সঠিক ইমেইল ঠিকানা লিখুন।",
        "error"
      );

      emailInput.focus();
      return;
    }

    /* PHONE VALIDATION */

    if (!isValidPhone(phone)) {
      showMessage(
        "সঠিক মোবাইল নম্বর লিখুন।",
        "error"
      );

      phoneInput.focus();
      return;
    }

    /* COUNTRY VALIDATION */

    if (!country) {
      showMessage(
        "আপনার দেশের নাম লিখুন।",
        "error"
      );

      countryInput.focus();
      return;
    }

    /* PASSWORD VALIDATION */

    if (password.length < 8 || password.length > 50) {
      showMessage(
        "পাসওয়ার্ড ৮ থেকে ৫০ অক্ষরের মধ্যে হতে হবে।",
        "error"
      );

      passwordInput.focus();
      return;
    }

    if (password !== confirmPassword) {
      showMessage(
        "দুটি পাসওয়ার্ড মিলছে না।",
        "error"
      );

      confirmPasswordInput.focus();
      return;
    }

    /* TERMS VALIDATION */

    if (!termsCheckbox.checked) {
      showMessage(
        "অ্যাকাউন্ট তৈরি করতে শর্তাবলিতে সম্মতি দিন।",
        "error"
      );

      return;
    }

    /* PHOTO VALIDATION */

    if (photoFile) {

      const allowedTypes = [
        "image/jpeg",
        "image/png",
        "image/webp"
      ];

      if (!allowedTypes.includes(photoFile.type)) {
        showMessage(
          "ছবির ফরম্যাট JPG, PNG অথবা WebP হতে হবে।",
          "error"
        );

        return;
      }

      if (photoFile.size > 5 * 1024 * 1024) {
        showMessage(
          "ছবির সাইজ ৫ MB-এর বেশি হতে পারবে না।",
          "error"
        );

        return;
      }
    }

    setLoading(true);

    let createdUser = null;

    try {

      /* 1. CREATE FIREBASE ACCOUNT */

      const credential =
        await createUserWithEmailAndPassword(
          auth,
          email,
          password
        );

      createdUser = credential.user;

      /* 2. GENERATE AYNA ID */

      const aynaId = generateAYNAID();

      /* 3. UPLOAD PROFILE PHOTO */

      let photoURL = "";

      if (photoFile) {

        try {

          photoURL = await uploadProfilePhoto(
            createdUser,
            photoFile
          );

        } catch (photoError) {

          console.error(
            "Profile photo upload error:",
            photoError
          );

          showMessage(
            "অ্যাকাউন্ট তৈরি হচ্ছে। ছবি আপলোড করা যায়নি; পরে যোগ করতে পারবেন।",
            "info"
          );
        }
      }

      /* 4. UPDATE AUTH PROFILE */

      await updateProfile(createdUser, {
        displayName: fullName,
        photoURL: photoURL || null
      });

      /* 5. USER DATABASE RECORD */

      const userData = {

        uid: createdUser.uid,

        aynaId: aynaId,

        fullName: fullName,

        email: email,

        phone: phone,

        country: country,

        photoURL: photoURL,

        accountType: "personal",

        plan: "free",

        emailVerified: false,

        profileLocked: true,

        status: "active",

        createdAt: serverTimestamp()

      };

      /* 6. SAVE USER DATA */

      await set(
        databaseRef(
          database,
          "users/" + createdUser.uid
        ),
        userData
      );

      /* 7. SEND EMAIL VERIFICATION */

      await sendEmailVerification(createdUser);

      /* 8. SUCCESS */

      showMessage(
        "অভিনন্দন! আপনার AYNA BOOK অ্যাকাউন্ট তৈরি হয়েছে। আপনার ইমেইল যাচাই করুন।",
        "success"
      );

      registerForm.reset();

      if (photoPreview) {
        photoPreview.innerHTML = "";
      }

      /* 9. REDIRECT */

      setTimeout(() => {
        window.location.replace("./index.html");
      }, 3500);

    } catch (error) {

      console.error(
        "AYNA BOOK REGISTRATION ERROR:",
        error
      );

      let message =
        "অ্যাকাউন্ট তৈরি করা যায়নি। আবার চেষ্টা করুন।";

      switch (error.code) {

        case "auth/email-already-in-use":
          message =
            "এই ইমেইল দিয়ে আগে থেকেই অ্যাকাউন্ট রয়েছে।";
          break;

        case "auth/invalid-email":
          message =
            "ইমেইল ঠিকানা সঠিক নয়।";
          break;

        case "auth/weak-password":
          message =
            "আরও শক্তিশালী পাসওয়ার্ড ব্যবহার করুন।";
          break;

        case "auth/network-request-failed":
          message =
            "ইন্টারনেট সংযোগ পরীক্ষা করুন।";
          break;

        case "auth/operation-not-allowed":
          message =
            "Firebase Console-এ Email/Password Authentication চালু করুন।";
          break;

        case "auth/too-many-requests":
          message =
            "অনেকবার চেষ্টা হয়েছে। পরে আবার চেষ্টা করুন।";
          break;
      }

      if (createdUser && error.code !== "auth/email-already-in-use") {
        message +=
          " Firebase অ্যাকাউন্ট তৈরি হয়ে থাকতে পারে, কিন্তু প্রোফাইল সম্পূর্ণ সংরক্ষণ হয়নি। একই ইমেইলে আবার রেজিস্ট্রেশন না করে আগে লগইন পরীক্ষা করুন।";
      }

      showMessage(message, "error");

    } finally {

      setLoading(false);

    }

  });

}
