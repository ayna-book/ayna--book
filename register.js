
import { registerUser } from "./auth.js";

import {
  auth,
  db
} from "./firebase.js";

import {
  updateProfile
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";

import {
  doc,
  setDoc,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

import {
  uploadProfilePhoto
} from "./upload.js";

// =====================================================
// AYNA BOOK — REGISTRATION SYSTEM
// Firebase SDK 10.12.2
// =====================================================

// DOM ELEMENTS
const form = document.getElementById("registerForm");
const photoInput = document.getElementById("profilePhoto");
const photoPreview = document.getElementById("photoPreview");
const registerButton = document.getElementById("registerButton");
const message = document.getElementById("registerMessage");

// FORM STATE
let selectedPhoto = null;
let previewURL = null;
let accountCreated = false;
let submitting = false;

// DEFAULT PHOTO
const DEFAULT_PHOTO =
  "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='120' height='120'%3E%3Crect width='120' height='120' fill='%23172033'/%3E%3Ccircle cx='60' cy='43' r='22' fill='%23aab4c5'/%3E%3Cpath d='M18 115c3-29 20-43 42-43s39 14 42 43' fill='%23aab4c5'/%3E%3C/svg%3E";

// CHECK REQUIRED HTML ELEMENTS
if (
  !form ||
  !photoInput ||
  !photoPreview ||
  !registerButton ||
  !message
) {
  throw new Error(
    "Registration HTML-এর প্রয়োজনীয় ID পাওয়া যায়নি।"
  );
}

// =====================================================
// MESSAGE
// =====================================================

function showMessage(text, color = "#ffffff") {
  message.textContent = text;
  message.style.color = color;
  message.style.display = "block";
}

// =====================================================
// CLEAN PHOTO PREVIEW
// =====================================================

function clearPhotoPreview() {
  if (previewURL) {
    URL.revokeObjectURL(previewURL);
    previewURL = null;
  }

  photoPreview.src = DEFAULT_PHOTO;
}

// =====================================================
// PHOTO SELECTION
// =====================================================

photoInput.addEventListener("change", () => {
  const file = photoInput.files?.[0];

  if (!file) {
    selectedPhoto = null;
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
      "#ff7777"
    );

    photoInput.value = "";
    selectedPhoto = null;
    clearPhotoPreview();
    return;
  }

  if (
    file.size === 0 ||
    file.size >= 5 * 1024 * 1024
  ) {
    showMessage(
      "ছবির আকার ৫ MB-এর কম হতে হবে।",
      "#ff7777"
    );

    photoInput.value = "";
    selectedPhoto = null;
    clearPhotoPreview();
    return;
  }

  selectedPhoto = file;

  clearPhotoPreview();

  previewURL = URL.createObjectURL(file);
  photoPreview.src = previewURL;

  message.style.display = "none";
});

// =====================================================
// PASSWORD SHOW / HIDE
// =====================================================

document.querySelectorAll("[data-toggle]").forEach(button => {
  button.addEventListener("click", () => {
    const input = document.getElementById(
      button.dataset.toggle
    );

    if (!input) return;

    const show = input.type === "password";

    input.type = show ? "text" : "password";

    button.textContent = show
      ? "লুকান"
      : "দেখুন";
  });
});

// =====================================================
// REGISTRATION VALIDATION
// =====================================================

function validateRegistration(data) {
  if (
    !data.fullName ||
    !data.email ||
    !data.country ||
    !data.phone
  ) {
    throw new Error(
      "সব প্রয়োজনীয় তথ্য পূরণ করুন।"
    );
  }

  if (
    data.password.length < 8 ||
    data.password.length > 50
  ) {
    throw new Error(
      "Password ৮ থেকে ৫০ অক্ষরের মধ্যে হতে হবে।"
    );
  }

  if (data.password !== data.confirmPassword) {
    throw new Error(
      "Password এবং Confirm Password এক নয়।"
    );
  }

  if (!document.getElementById("terms").checked) {
    throw new Error(
      "নিয়মনীতি গ্রহণ করুন।"
    );
  }
}

// =====================================================
// SAVE USER PROFILE
// setDoc + merge prevents updateDoc missing-document error
// =====================================================

async function saveUserProfile(
  user,
  profileData
) {
  await setDoc(
    doc(db, "users", user.uid),
    {
      uid: user.uid,
      fullName: profileData.fullName,
      email: profileData.email,
      country: profileData.country,
      phone: profileData.phone,
      photoURL: profileData.photoURL,
      emailVerified: user.emailVerified,
      status: "active",
      updatedAt: serverTimestamp()
    },
    {
      merge: true
    }
  );
}

// =====================================================
// REGISTRATION SUBMIT
// =====================================================

form.addEventListener("submit", async event => {
  event.preventDefault();

  if (submitting) return;

  if (accountCreated) {
    showMessage(
      "আপনার অ্যাকাউন্ট তৈরি হয়েছে। Login পেজে প্রবেশ করুন।",
      "#70e5a0"
    );
    return;
  }

  const fullName =
    document.getElementById("fullName").value.trim();

  const email =
    document.getElementById("email").value.trim().toLowerCase();

  const country =
    document.getElementById("country").value.trim();

  const phone =
    document.getElementById("phone").value.trim();

  const password =
    document.getElementById("password").value;

  const confirmPassword =
    document.getElementById("confirmPassword").value;

  try {
    validateRegistration({
      fullName,
      email,
      country,
      phone,
      password,
      confirmPassword
    });
  } catch (error) {
    showMessage(error.message, "#ff7777");
    return;
  }

  submitting = true;
  registerButton.disabled = true;

  try {
    registerButton.textContent =
      "অ্যাকাউন্ট তৈরি হচ্ছে...";

    showMessage(
      "আপনার অ্যাকাউন্ট তৈরি করা হচ্ছে..."
    );

    // =================================================
    // STEP 1 — CREATE FIREBASE AUTH ACCOUNT
    // =================================================

    const result = await registerUser({
      fullName,
      email,
      password
    });

    // Detect whether Firebase Auth account exists.
    const user =
      result?.user ||
      (result?.accountCreated ? auth.currentUser : null);

    if (!user) {
      throw new Error(
        result?.error ||
        "অ্যাকাউন্ট তৈরি করা যায়নি।"
      );
    }

    accountCreated = true;

    let photoURL = user.photoURL || "";
    let photoPath = "";

    // =================================================
    // STEP 2 — UPLOAD PROFILE PHOTO
    // =================================================

    if (selectedPhoto) {
      registerButton.textContent =
        "প্রোফাইল ছবি আপলোড হচ্ছে...";

      const uploadResult = await uploadProfilePhoto(
        selectedPhoto,
        percent => {
          registerButton.textContent =
            `ছবি আপলোড হচ্ছে ${percent}%`;
        }
      );

      photoURL = uploadResult.url;
      photoPath = uploadResult.fullPath;
    }

    // =================================================
    // STEP 3 — UPDATE FIREBASE AUTH PROFILE
    // =================================================

    registerButton.textContent =
      "প্রোফাইল আপডেট হচ্ছে...";

    await updateProfile(user, {
      displayName: fullName,
      photoURL: photoURL || null
    });

    // =================================================
    // STEP 4 — SAVE FIRESTORE PROFILE
    // =================================================

    registerButton.textContent =
      "তথ্য সংরক্ষণ হচ্ছে...";

    await saveUserProfile(user, {
      fullName,
      email,
      country,
      phone,
      photoURL
    });

    // =================================================
    // STEP 5 — REGISTRATION RESULT
    // =================================================

    const verificationSent =
      result?.emailVerificationSent === true;

    if (verificationSent) {
      showMessage(
        "অ্যাকাউন্ট তৈরি সফল হয়েছে! Gmail Inbox অথবা Spam ফোল্ডার থেকে Verification সম্পন্ন করুন।",
        "#70e5a0"
      );
    } else {
      showMessage(
        "অ্যাকাউন্ট তৈরি ও প্রোফাইল সংরক্ষণ হয়েছে। তবে Verification Email পাঠানোর বিষয়টি নিশ্চিত নয়। Login করার আগে Verification Email আবার পাঠানোর ব্যবস্থা ব্যবহার করুন।",
        "#ffb86b"
      );
    }

    // =================================================
    // STEP 6 — RESET FORM
    // =================================================

    form.reset();

    selectedPhoto = null;
    photoInput.value = "";

    clearPhotoPreview();

    // Keep accountCreated true to prevent duplicate signup.

  } catch (error) {
    console.error(
      "AYNA BOOK Registration Error:",
      error
    );

    // Account was created but later operation failed.
    if (accountCreated) {
      showMessage(
        "আপনার Firebase অ্যাকাউন্ট তৈরি হয়েছে। কিন্তু ছবি অথবা প্রোফাইল সংরক্ষণে সমস্যা হয়েছে। একই ইমেইল দিয়ে নতুন Registration করবেন না। Login করে প্রোফাইল আপডেট করতে হবে। বিস্তারিত জানতে Console-এর Error পরীক্ষা করুন।",
        "#ffb86b"
      );
    } else {
      showMessage(
        error.message ||
        "Registration ব্যর্থ হয়েছে।",
        "#ff7777"
      );
    }

  } finally {
    submitting = false;

    registerButton.disabled = accountCreated;

    registerButton.textContent = accountCreated
      ? "অ্যাকাউন্ট তৈরি হয়েছে"
      : "অ্যাকাউন্ট তৈরি করুন";
  }
});

// =====================================================
// CLEANUP
// =====================================================

window.addEventListener("pagehide", () => {
  if (previewURL) {
    URL.revokeObjectURL(previewURL);
    previewURL = null;
  }
});

console.log(
  "AYNA BOOK Registration System Ready."
);
