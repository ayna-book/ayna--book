
import { registerUser } from "./auth.js";
import { auth, db } from "./firebase.js";

import {
  updateProfile
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";

import {
  doc,
  setDoc,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

import { uploadProfilePhoto } from "./upload.js";

const form = document.getElementById("registerForm");
const photoInput = document.getElementById("profilePhoto");
const photoPreview = document.getElementById("photoPreview");
const registerButton = document.getElementById("registerButton");
const message = document.getElementById("registerMessage");

let selectedPhoto = null;
let previewURL = null;
let accountCreated = false;
let submitting = false;

const DEFAULT_PHOTO =
  "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='120' height='120'%3E%3Crect width='120' height='120' fill='%23172033'/%3E%3Ccircle cx='60' cy='43' r='22' fill='%23aab4c5'/%3E%3Cpath d='M18 115c3-29 20-43 42-43s39 14 42 43' fill='%23aab4c5'/%3E%3C/svg%3E";

if (!form || !photoInput || !photoPreview || !registerButton || !message) {
  throw new Error("Registration HTML-এর প্রয়োজনীয় ID পাওয়া যায়নি।");
}

function showMessage(text, color = "#ffffff") {
  message.textContent = text;
  message.style.display = "block";
  message.style.color = color;
}

function clearPhotoPreview() {
  if (previewURL) {
    URL.revokeObjectURL(previewURL);
    previewURL = null;
  }

  photoPreview.src = DEFAULT_PHOTO;
}

// PHOTO SELECTION
photoInput.addEventListener("change", () => {
  const file = photoInput.files?.[0];

  if (!file) {
    selectedPhoto = null;
    return;
  }

  const allowedTypes = ["image/jpeg", "image/png", "image/webp"];

  if (!allowedTypes.includes(file.type)) {
    showMessage("শুধু JPG, PNG অথবা WebP ছবি নির্বাচন করুন।", "#ff7777");
    photoInput.value = "";
    selectedPhoto = null;
    clearPhotoPreview();
    return;
  }

  if (file.size === 0 || file.size >= 5 * 1024 * 1024) {
    showMessage("ছবির আকার ৫ MB-এর কম হতে হবে।", "#ff7777");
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

// PASSWORD SHOW / HIDE
document.querySelectorAll("[data-toggle]").forEach(button => {
  button.addEventListener("click", () => {
    const input = document.getElementById(button.dataset.toggle);
    if (!input) return;

    const show = input.type === "password";
    input.type = show ? "text" : "password";
    button.textContent = show ? "লুকান" : "দেখুন";
  });
});

function validateRegistration(data) {
  if (!data.fullName || !data.email || !data.country || !data.phone) {
    throw new Error("সব প্রয়োজনীয় তথ্য পূরণ করুন।");
  }

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.email)) {
    throw new Error("সঠিক Email Address লিখুন।");
  }

  if (data.password.length < 8 || data.password.length > 50) {
    throw new Error("Password ৮ থেকে ৫০ অক্ষরের মধ্যে হতে হবে।");
  }

  if (data.password !== data.confirmPassword) {
    throw new Error("Password এবং Confirm Password এক নয়।");
  }

  const terms = document.getElementById("terms");
  if (!terms?.checked) {
    throw new Error("নিয়মনীতি গ্রহণ করুন।");
  }
}

async function saveUserProfile(user, profileData) {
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
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp()
    },
    { merge: true }
  );
}

// REGISTRATION SUBMIT
form.addEventListener("submit", async event => {
  event.preventDefault();

  if (submitting || accountCreated) return;

  const fullName = document.getElementById("fullName").value.trim();
  const email = document.getElementById("email").value.trim().toLowerCase();
  const country = document.getElementById("country").value.trim();
  const phone = document.getElementById("phone").value.trim();
  const password = document.getElementById("password").value;
  const confirmPassword = document.getElementById("confirmPassword").value;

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

  let user = null;

  try {
    registerButton.textContent = "অ্যাকাউন্ট তৈরি হচ্ছে...";
    showMessage("আপনার অ্যাকাউন্ট তৈরি করা হচ্ছে...");

    // 1. CREATE FIREBASE AUTH ACCOUNT
    const result = await registerUser({ fullName, email, password });

    if (!result?.success || !result.user) {
      throw new Error(result?.error || "অ্যাকাউন্ট তৈরি করা যায়নি।");
    }

    user = result.user;
    accountCreated = true;

    let photoURL = user.photoURL || "";

    // 2. UPLOAD PROFILE PHOTO
    if (selectedPhoto) {
      registerButton.textContent = "প্রোফাইল ছবি আপলোড হচ্ছে...";

      const uploadResult = await uploadProfilePhoto(
        selectedPhoto,
        percent => {
          registerButton.textContent = `ছবি আপলোড হচ্ছে ${percent}%`;
        }
      );

      photoURL = uploadResult.url;
    }

    // 3. UPDATE AUTH PROFILE
    registerButton.textContent = "প্রোফাইল আপডেট হচ্ছে...";

    await updateProfile(user, {
      displayName: fullName,
      photoURL: photoURL || null
    });

    // 4. SAVE FIRESTORE PROFILE
    registerButton.textContent = "তথ্য সংরক্ষণ হচ্ছে...";

    await saveUserProfile(user, {
      fullName,
      email,
      country,
      phone,
      photoURL
    });

    // 5. RESULT
    if (result.emailVerificationSent) {
      showMessage(
        "অ্যাকাউন্ট তৈরি সফল হয়েছে! Gmail Inbox অথবা Spam Folder থেকে Email Verify করুন।",
        "#70e5a0"
      );
    } else {
      showMessage(
        "অ্যাকাউন্ট তৈরি হয়েছে এবং প্রোফাইল সংরক্ষিত হয়েছে। তবে Verification Email পাঠানো যায়নি। কিছুক্ষণ পর আবার Verification Email পাঠানোর চেষ্টা করুন।",
        "#ffb86b"
      );
    }

    form.reset();
    selectedPhoto = null;
    photoInput.value = "";
    clearPhotoPreview();

  } catch (error) {
    console.error("AYNA BOOK Registration Error:", error);

    if (accountCreated) {
      showMessage(
        "আপনার Firebase অ্যাকাউন্ট তৈরি হয়েছে, কিন্তু পরবর্তী কোনো ধাপে সমস্যা হয়েছে। একই Gmail দিয়ে আবার Registration করবেন না। Error: " +
        (error.message || "অজানা সমস্যা"),
        "#ffb86b"
      );
    } else {
      showMessage(
        error.message || "Registration ব্যর্থ হয়েছে।",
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

window.addEventListener("pagehide", () => {
  if (previewURL) {
    URL.revokeObjectURL(previewURL);
    previewURL = null;
  }
});

console.log("AYNA BOOK Registration System Ready.");
