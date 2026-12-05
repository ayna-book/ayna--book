
/* ============================================================
   AYNA BOOK
   USER REGISTRATION SYSTEM
   File: register.js
   Firebase SDK: 10.12.2
   Works with: register.html and firebase-init.js
   ============================================================ */

import {
  createUserWithEmailAndPassword,
  sendEmailVerification,
  reload
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";

import {
  ref,
  set
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-database.js";

import {
  auth,
  database,
  authReady
} from "./firebase-init.js";

/* ============================================================
   SETTINGS
   ============================================================ */

const MAX_PHOTO_BYTES = 5 * 1024 * 1024;
const MAX_PHOTO_BASE64_LENGTH = 500000;
const OUTPUT_IMAGE_SIZE = 600;

const MIN_PASSWORD_LENGTH = 8;
const MAX_PASSWORD_LENGTH = 50;

/* ============================================================
   HTML ELEMENTS
   ============================================================ */

const registerForm = document.getElementById("registerForm");

const profilePhotoInput =
  document.getElementById("profilePhoto");

const previewImage =
  document.getElementById("previewImage");

const photoPlaceholder =
  document.getElementById("photoPlaceholder");

const regFullName =
  document.getElementById("regFullName");

const regEmail =
  document.getElementById("regEmail");

const regCountry =
  document.getElementById("regCountry");

const regPhone =
  document.getElementById("regPhone");

const regPassword =
  document.getElementById("regPassword");

const regConfirmPassword =
  document.getElementById("regConfirmPassword");

const termsCheckbox =
  document.getElementById("termsCheckbox");

const registerButton =
  document.getElementById("registerButton");

const registerMessage =
  document.getElementById("registerMessage");

const loadingOverlay =
  document.getElementById("loadingOverlay");

const toggleRegPassword =
  document.getElementById("toggleRegPassword");

const toggleRegConfirmPassword =
  document.getElementById("toggleRegConfirmPassword");

/* ============================================================
   STATE
   ============================================================ */

let selectedPhotoBase64 = "";
let selectedPhotoMimeType = "";
let registerBusy = false;

/* ============================================================
   MESSAGE
   ============================================================ */

function showMessage(message, type = "info") {
  if (!registerMessage) {
    console.log(message);
    return;
  }

  registerMessage.textContent = message;

  const colors = {
    success: "#00ff99",
    error: "#ff6b6b",
    warning: "#ffd700",
    info: "#ffffff"
  };

  registerMessage.style.color =
    colors[type] || colors.info;

  registerMessage.setAttribute("role", "status");
  registerMessage.setAttribute("aria-live", "polite");
}

/* ============================================================
   LOADING
   ============================================================ */

function setLoading(isLoading, message = "") {
  if (registerButton) {
    registerButton.disabled = isLoading;

    registerButton.textContent = isLoading
      ? "⏳ Account তৈরি হচ্ছে..."
      : "🚀 Create AYNA BOOK Account";
  }

  if (loadingOverlay) {
    loadingOverlay.style.display =
      isLoading ? "flex" : "none";

    loadingOverlay.setAttribute(
      "aria-hidden",
      isLoading ? "false" : "true"
    );

    const loadingText =
      loadingOverlay.querySelector(".loading-text");

    if (loadingText && message) {
      loadingText.textContent = message;
    }
  }
}

/* ============================================================
   PASSWORD SHOW / HIDE
   ============================================================ */

function setupPasswordToggle(button, input) {
  if (!button || !input) return;

  button.type = "button";

  button.addEventListener("click", (event) => {
    event.preventDefault();

    const show = input.type === "password";

    input.type = show ? "text" : "password";
    button.textContent = show ? "🙈" : "👁";

    button.setAttribute(
      "aria-label",
      show ? "Hide password" : "Show password"
    );
  });
}

setupPasswordToggle(toggleRegPassword, regPassword);

setupPasswordToggle(
  toggleRegConfirmPassword,
  regConfirmPassword
);

/* ============================================================
   IMAGE HELPERS
   ============================================================ */

function isAllowedImageType(type) {
  return [
    "image/jpeg",
    "image/png",
    "image/webp"
  ].includes(type);
}

function readFileAsDataURL(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();

    reader.onload = () => resolve(reader.result);

    reader.onerror = () => {
      reject(new Error("PHOTO_READ_FAILED"));
    };

    reader.readAsDataURL(file);
  });
}

function loadImage(dataURL) {
  return new Promise((resolve, reject) => {
    const image = new Image();

    image.onload = () => resolve(image);

    image.onerror = () => {
      reject(new Error("PHOTO_INVALID"));
    };

    image.src = dataURL;
  });
}

/* ============================================================
   COMPRESS PROFILE PHOTO
   ============================================================ */

async function compressProfilePhoto(file) {
  if (!file) {
    throw new Error("PHOTO_REQUIRED");
  }

  if (!isAllowedImageType(file.type)) {
    throw new Error("PHOTO_TYPE");
  }

  if (file.size > MAX_PHOTO_BYTES) {
    throw new Error("PHOTO_TOO_LARGE");
  }

  const originalDataURL =
    await readFileAsDataURL(file);

  const image =
    await loadImage(originalDataURL);

  const width = image.naturalWidth;
  const height = image.naturalHeight;

  if (!width || !height) {
    throw new Error("PHOTO_INVALID");
  }

  const squareSize = Math.min(width, height);

  const sourceX = Math.floor((width - squareSize) / 2);
  const sourceY = Math.floor((height - squareSize) / 2);

  const canvas = document.createElement("canvas");

  canvas.width = OUTPUT_IMAGE_SIZE;
  canvas.height = OUTPUT_IMAGE_SIZE;

  const context = canvas.getContext("2d", {
    alpha: false
  });

  if (!context) {
    throw new Error("CANVAS_FAILED");
  }

  context.fillStyle = "#080d1a";

  context.fillRect(
    0,
    0,
    OUTPUT_IMAGE_SIZE,
    OUTPUT_IMAGE_SIZE
  );

  context.drawImage(
    image,
    sourceX,
    sourceY,
    squareSize,
    squareSize,
    0,
    0,
    OUTPUT_IMAGE_SIZE,
    OUTPUT_IMAGE_SIZE
  );

  let quality = 0.82;

  let dataURL = canvas.toDataURL(
    "image/jpeg",
    quality
  );

  while (
    dataURL.length > MAX_PHOTO_BASE64_LENGTH &&
    quality > 0.35
  ) {
    quality -= 0.07;

    dataURL = canvas.toDataURL(
      "image/jpeg",
      quality
    );
  }

  if (dataURL.length > MAX_PHOTO_BASE64_LENGTH) {
    throw new Error("PHOTO_COMPRESS_FAILED");
  }

  return {
    dataURL,
    mimeType: "image/jpeg",
    width: OUTPUT_IMAGE_SIZE,
    height: OUTPUT_IMAGE_SIZE
  };
}

/* ============================================================
   PHOTO SELECTION
   ============================================================ */

if (profilePhotoInput) {
  profilePhotoInput.addEventListener(
    "change",
    async () => {
      const file = profilePhotoInput.files?.[0];

      if (!file) return;

      showMessage(
        "⏳ Profile Photo প্রস্তুত করা হচ্ছে...",
        "info"
      );

      try {
        const result =
          await compressProfilePhoto(file);

        selectedPhotoBase64 = result.dataURL;
        selectedPhotoMimeType = result.mimeType;

        if (previewImage) {
          previewImage.src = selectedPhotoBase64;
          previewImage.style.display = "block";
        }

        if (photoPlaceholder) {
          photoPlaceholder.style.display = "none";
        }

        showMessage(
          "✅ Profile Photo প্রস্তুত হয়েছে।",
          "success"
        );

      } catch (error) {
        console.error("Photo error:", error);

        selectedPhotoBase64 = "";
        selectedPhotoMimeType = "";

        profilePhotoInput.value = "";

        if (previewImage) {
          previewImage.src = "";
          previewImage.style.display = "none";
        }

        if (photoPlaceholder) {
          photoPlaceholder.style.display = "flex";
        }

        const messages = {
          PHOTO_TYPE:
            "শুধু JPG, PNG অথবা WebP ছবি ব্যবহার করুন।",

          PHOTO_TOO_LARGE:
            "Profile Photo সর্বোচ্চ 5 MB হতে পারবে।",

          PHOTO_COMPRESS_FAILED:
            "ছবিটি ছোট করা যায়নি। অন্য ছবি ব্যবহার করুন।",

          PHOTO_INVALID:
            "ছবিটি সঠিক নয়। অন্য ছবি ব্যবহার করুন।",

          PHOTO_READ_FAILED:
            "ছবি পড়া যায়নি। আবার চেষ্টা করুন।"
        };

        showMessage(
          messages[error.message] ||
          "Profile Photo প্রস্তুত করা যায়নি।",
          "error"
        );
      }
    }
  );
}

/* ============================================================
   NORMALIZATION
   ============================================================ */

function normalizeEmail(value) {
  return String(value || "")
    .trim()
    .toLowerCase();
}

function normalizePhone(value) {
  return String(value || "")
    .trim()
    .replace(/[()\s-]/g, "");
}

/* ============================================================
   VALIDATION
   ============================================================ */

function validateName(name) {
  const value = String(name || "").trim();

  if (value.length < 2) {
    return "Full Name কমপক্ষে 2 অক্ষরের হতে হবে।";
  }

  if (value.length > 100) {
    return "Full Name সর্বোচ্চ 100 অক্ষরের হতে পারবে।";
  }

  return "";
}

function validateEmail(email) {
  const pattern =
    /^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@gmail\.com$/i;

  if (!pattern.test(email)) {
    return "সঠিক Gmail address লিখুন। যেমন: example@gmail.com";
  }

  return "";
}

function validateCountry(country) {
  const value = String(country || "").trim();

  if (!value) {
    return "Country নির্বাচন করুন।";
  }

  if (value.length > 80) {
    return "Country-এর নাম সঠিকভাবে লিখুন।";
  }

  return "";
}

function validatePhone(phone) {
  const value = normalizePhone(phone);

  if (!/^\+?[0-9]{10,15}$/.test(value)) {
    return "সঠিক Phone Number লিখুন। Country code সহ নম্বর দিন।";
  }

  return "";
}

function validatePassword(password) {
  if (password.length < MIN_PASSWORD_LENGTH) {
    return "Password কমপক্ষে 8 অক্ষরের হতে হবে।";
  }

  if (password.length > MAX_PASSWORD_LENGTH) {
    return "Password সর্বোচ্চ 50 অক্ষরের হতে পারবে।";
  }

  return "";
}

function generateAynaId() {
  let randomPart = "";

  if (
    typeof crypto !== "undefined" &&
    typeof crypto.randomUUID === "function"
  ) {
    randomPart = crypto.randomUUID();
  } else {
    randomPart =
      Date.now().toString(36) +
      Math.random().toString(36).substring(2, 12);
  }

  return (
    "AYNA-" +
    randomPart
      .replace(/-/g, "")
      .substring(0, 12)
      .toUpperCase()
  );
}

/* ============================================================
   FORM VALIDATION
   ============================================================ */

function validateForm() {
  const fullName =
    String(regFullName?.value || "").trim();

  const email =
    normalizeEmail(regEmail?.value);

  const country =
    String(regCountry?.value || "").trim();

  const phone =
    normalizePhone(regPhone?.value);

  const password =
    String(regPassword?.value || "");

  const confirmPassword =
    String(regConfirmPassword?.value || "");

  if (!selectedPhotoBase64) {
    showMessage(
      "📷 Profile Photo নির্বাচন করুন।",
      "error"
    );

    profilePhotoInput?.focus();
    return null;
  }

  const nameError = validateName(fullName);

  if (nameError) {
    showMessage(nameError, "error");
    regFullName?.focus();
    return null;
  }

  const emailError = validateEmail(email);

  if (emailError) {
    showMessage(emailError, "error");
    regEmail?.focus();
    return null;
  }

  const countryError = validateCountry(country);

  if (countryError) {
    showMessage(countryError, "error");
    regCountry?.focus();
    return null;
  }

  const phoneError = validatePhone(phone);

  if (phoneError) {
    showMessage(phoneError, "error");
    regPhone?.focus();
    return null;
  }

  const passwordError = validatePassword(password);

  if (passwordError) {
    showMessage(passwordError, "error");
    regPassword?.focus();
    return null;
  }

  if (password !== confirmPassword) {
    showMessage(
      "Password এবং Confirm Password একই নয়।",
      "error"
    );

    regConfirmPassword?.focus();
    return null;
  }

  if (!termsCheckbox?.checked) {
    showMessage(
      "Registration করার আগে Terms ও Privacy গ্রহণ করুন।",
      "error"
    );

    termsCheckbox?.focus();
    return null;
  }

  return {
    fullName,
    email,
    country,
    phone,
    password
  };
}

/* ============================================================
   FIREBASE DATABASE PROFILE
   ============================================================ */

async function createUserRecord(user, profileData) {
  const userRef = ref(
    database,
    `users/${user.uid}`
  );

  const now = Date.now();

  const userData = {
    uid: user.uid,

    aynaId: profileData.aynaId,

    fullName: profileData.fullName,

    email: user.email,

    phone: profileData.phone,

    country: profileData.country,

    photoURL: selectedPhotoBase64 || "",

    photoMimeType: selectedPhotoMimeType || "",

    accountType: "personal",

    plan: "free",

    emailVerified: false,

    createdAt: now,

    updatedAt: now,

    profileLocked: true,

    status: "active"
  };

  await set(userRef, userData);

  return userData;
}

/* ============================================================
   FIREBASE ERROR MESSAGES
   ============================================================ */

function getFirebaseErrorMessage(error) {
  console.error(
    "Firebase error:",
    error?.code,
    error?.message
  );

  const messages = {
    "auth/email-already-in-use":
      "এই Gmail দিয়ে ইতিমধ্যে AYNA BOOK account আছে। Login করুন।",

    "auth/invalid-email":
      "Gmail address সঠিক নয়।",

    "auth/weak-password":
      "Password আরও শক্তিশালী দিন।",

    "auth/network-request-failed":
      "ইন্টারনেট সংযোগ পরীক্ষা করুন।",

    "auth/operation-not-allowed":
      "Firebase Console-এ Email/Password Sign-in চালু করুন।",

    "auth/api-key-not-valid":
      "Firebase API Key সঠিক নয়। firebase.js পরীক্ষা করুন।",

    "auth/too-many-requests":
      "অনেকবার চেষ্টা হয়েছে। কিছুক্ষণ পরে আবার চেষ্টা করুন।",

    "auth/quota-exceeded":
      "Firebase quota সীমা অতিক্রম হয়েছে। পরে আবার চেষ্টা করুন।",

    "database/permission-denied":
      "Realtime Database permission denied। Database Rules পরীক্ষা করুন।",

    "auth/internal-error":
      "Firebase-এর অভ্যন্তরীণ সমস্যা হয়েছে। আবার চেষ্টা করুন।"
  };

  if (messages[error?.code]) {
    return messages[error.code];
  }

  if (
    error?.message?.includes("PERMISSION_DENIED") ||
    error?.message?.includes("permission_denied")
  ) {
    return "Database permission denied। Database Rules পরীক্ষা করুন।";
  }

  return (
    "Registration ব্যর্থ হয়েছে। " +
    (error?.message || "আবার চেষ্টা করুন।")
  );
}

/* ============================================================
   REGISTER USER
   ============================================================ */

async function registerUser(event) {
  event.preventDefault();
  event.stopPropagation();

  if (registerBusy) {
    return;
  }

  registerBusy = true;

  showMessage("");

  const formData = validateForm();

  if (!formData) {
    registerBusy = false;
    return;
  }

  setLoading(
    true,
    "আপনার AYNA BOOK Account তৈরি করা হচ্ছে..."
  );

  let createdUser = null;

  try {
    /* Wait for Firebase Auth initialization */

    if (authReady) {
      await authReady;
    }

    /* STEP 1: Create Authentication Account */

    setLoading(
      true,
      "ধাপ ১/৪: Firebase Account তৈরি হচ্ছে..."
    );

    const credential =
      await createUserWithEmailAndPassword(
        auth,
        formData.email,
        formData.password
      );

    createdUser = credential.user;

    if (!createdUser) {
      throw new Error("USER_CREATION_FAILED");
    }

    /* STEP 2: Save Profile */

    setLoading(
      true,
      "ধাপ ২/৪: Profile Database-এ সংরক্ষণ হচ্ছে..."
    );

    const aynaId = generateAynaId();

    await createUserRecord(
      createdUser,
      {
        aynaId,
        fullName: formData.fullName,
        phone: formData.phone,
        country: formData.country
      }
    );

    /* STEP 3: Send Verification Email */

    setLoading(
      true,
      "ধাপ ৩/৪: Verification Email পাঠানো হচ্ছে..."
    );

    let verificationSent = true;

    try {
      await sendEmailVerification(createdUser);
    } catch (emailError) {
      verificationSent = false;

      console.error(
        "Verification email error:",
        emailError
      );
    }

    /* STEP 4: Reload Auth User */

    setLoading(
      true,
      "ধাপ ৪/৪: Account যাচাই করা হচ্ছে..."
    );

    try {
      await reload(createdUser);
    } catch (reloadError) {
      console.warn(
        "User reload warning:",
        reloadError
      );
    }

    /* SUCCESS */

    if (regPassword) {
      regPassword.value = "";
    }

    if (regConfirmPassword) {
      regConfirmPassword.value = "";
    }

    if (verificationSent) {
      showMessage(
        "✅ AYNA BOOK Account তৈরি হয়েছে। আপনার Gmail-এ Verification Link পাঠানো হয়েছে।",
        "success"
      );

      setTimeout(() => {
        window.location.replace("./verify-email.html");
      }, 1500);

    } else {
      showMessage(
        "Account তৈরি হয়েছে, কিন্তু Verification Email পাঠানো যায়নি। ইন্টারনেট পরীক্ষা করে Verification পেজ থেকে আবার চেষ্টা করুন।",
        "warning"
      );

      setTimeout(() => {
        window.location.replace("./verify-email.html");
      }, 2500);
    }

  } catch (error) {
    console.error(
      "AYNA BOOK registration error:",
      error
    );

    /*
      IMPORTANT:
      Automatically deleting the Auth user here can leave
      inconsistent Database data or destroy a recoverable
      account. Keep the account and show the actual error.
      If the Database write failed, the profile may need
      recovery before the user can use the app.
    */

    showMessage(
      getFirebaseErrorMessage(error),
      "error"
    );

  } finally {
    registerBusy = false;
    setLoading(false);
  }
}

/* ============================================================
   FORM SUBMIT
   ============================================================ */

if (registerForm) {
  registerForm.addEventListener(
    "submit",
    registerUser,
    false
  );
} else {
  console.error(
    "AYNA BOOK: registerForm not found in register.html"
  );
}

/* ============================================================
   LIVE PASSWORD MATCH CHECK
   ============================================================ */

if (regConfirmPassword) {
  regConfirmPassword.addEventListener(
    "input",
    () => {
      const password = regPassword?.value || "";
      const confirm = regConfirmPassword.value || "";

      if (!confirm) {
        regConfirmPassword.style.borderColor = "";
        return;
      }

      regConfirmPassword.style.borderColor =
        password === confirm
          ? "#00ff99"
          : "#ff6b6b";
    }
  );
}

/* ============================================================
   EMAIL NORMALIZATION
   ============================================================ */

if (regEmail) {
  regEmail.addEventListener(
    "blur",
    () => {
      regEmail.value = normalizeEmail(regEmail.value);
    }
  );
}

/* ============================================================
   PHONE NORMALIZATION
   ============================================================ */

if (regPhone) {
  regPhone.addEventListener(
    "blur",
    () => {
      regPhone.value = normalizePhone(regPhone.value);
    }
  );
}

/* ============================================================
   START
   ============================================================ */

console.log(
  "AYNA BOOK registration system loaded successfully."
);
