
/* ============================================================
   AYNA BOOK ★
   FILE: register.js
   REGISTRATION & EMAIL VERIFICATION

   Firebase SDK: 10.12.2

   Services:
   1. Firebase Authentication
   2. Realtime Database
   3. Firebase Storage
   4. Email Verification
   ============================================================ */

import {
  auth,
  db,
  storage,
  authPersistenceReady
} from "./firebase.js";

import {
  createUserWithEmailAndPassword,
  updateProfile,
  sendEmailVerification
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";

import {
  ref,
  set,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-database.js";

import {
  ref as storageRef,
  uploadBytes,
  getDownloadURL
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-storage.js";

/* ------------------------------------------------------------
   1. HTML ELEMENTS
------------------------------------------------------------ */

const form = document.getElementById("registerForm");
const photoInput = document.getElementById("profilePhoto");
const nameInput = document.getElementById("fullName");
const emailInput = document.getElementById("email");
const countryInput = document.getElementById("country");
const phoneInput = document.getElementById("phone");
const passwordInput = document.getElementById("password");
const confirmPasswordInput =
  document.getElementById("confirmPassword");

const registerButton =
  document.getElementById("registerButton");

const messageBox =
  document.getElementById("registerMessage");

/* ------------------------------------------------------------
   2. MESSAGE HELPER
------------------------------------------------------------ */

function showMessage(message, type = "info") {
  messageBox.textContent = message;

  const colors = {
    success: "#32d583",
    error: "#ff6464",
    info: "#ffd700"
  };

  messageBox.style.color = colors[type] || colors.info;
}

/* ------------------------------------------------------------
   3. BUTTON LOADING
------------------------------------------------------------ */

function setLoading(loading) {
  registerButton.disabled = loading;

  registerButton.textContent = loading
    ? "অ্যাকাউন্ট তৈরি হচ্ছে..."
    : "★ অ্যাকাউন্ট তৈরি করুন";
}

/* ------------------------------------------------------------
   4. FIREBASE ERROR TRANSLATION
------------------------------------------------------------ */

function getErrorMessage(error) {
  const messages = {
    "auth/email-already-in-use":
      "এই ইমেইল দিয়ে আগে থেকেই অ্যাকাউন্ট রয়েছে।",

    "auth/invalid-email":
      "সঠিক ইমেইল ঠিকানা লিখুন।",

    "auth/weak-password":
      "আরও শক্তিশালী পাসওয়ার্ড ব্যবহার করুন।",

    "auth/network-request-failed":
      "ইন্টারনেট সংযোগ পরীক্ষা করুন।",

    "auth/operation-not-allowed":
      "Firebase Console-এ Email/Password Login চালু করুন।",

    "auth/too-many-requests":
      "অনেকবার চেষ্টা করা হয়েছে। কিছুক্ষণ পর আবার চেষ্টা করুন।",

    "storage/unauthorized":
      "ছবি আপলোডের অনুমতি নেই। Firebase Storage Rules পরীক্ষা করুন।",

    "storage/quota-exceeded":
      "Storage quota শেষ হয়েছে। Firebase Storage পরীক্ষা করুন।",

    "storage/bucket-not-found":
      "Firebase Storage Bucket পাওয়া যায়নি।",

    "database/permission-denied":
      "Realtime Database Rules-এ লেখার অনুমতি নেই।"
  };

  return messages[error.code] ||
    error.message ||
    "অ্যাকাউন্ট তৈরি করা যায়নি। আবার চেষ্টা করুন।";
}

/* ------------------------------------------------------------
   5. PROFILE PHOTO VALIDATION
------------------------------------------------------------ */

function validatePhoto(file) {
  if (!file) {
    throw new Error("প্রোফাইল ছবি নির্বাচন করুন।");
  }

  const allowedTypes = [
    "image/jpeg",
    "image/png",
    "image/webp"
  ];

  if (!allowedTypes.includes(file.type)) {
    throw new Error(
      "শুধু JPG, PNG অথবা WebP ছবি ব্যবহার করুন।"
    );
  }

  if (file.size > 5 * 1024 * 1024) {
    throw new Error(
      "প্রোফাইল ছবির সর্বোচ্চ সাইজ ৫ MB।"
    );
  }
}

/* ------------------------------------------------------------
   6. UPLOAD PROFILE PHOTO
------------------------------------------------------------ */

async function uploadProfilePhoto(user, file) {
  const imagePath =
    `profilePhotos/${user.uid}/profile`;

  const imageReference = storageRef(storage, imagePath);

  const uploadResult = await uploadBytes(
    imageReference,
    file,
    {
      contentType: file.type
    }
  );

  return await getDownloadURL(uploadResult.ref);
}

/* ------------------------------------------------------------
   7. REGISTRATION PROCESS
------------------------------------------------------------ */

form.addEventListener("submit", async (event) => {
  event.preventDefault();

  if (registerButton.disabled) return;

  let createdUser = null;

  try {
    setLoading(true);
    showMessage("তথ্য যাচাই করা হচ্ছে...", "info");

    /* Wait for Firebase Auth persistence setup */
    await authPersistenceReady;

    /* Read form values */
    const fullName = nameInput.value.trim();
    const email = emailInput.value.trim().toLowerCase();
    const country = countryInput.value;
    const phone = phoneInput.value.trim();

    const password = passwordInput.value;
    const confirmPassword = confirmPasswordInput.value;

    const photo = photoInput.files?.[0];

    /* Basic validation */
    if (fullName.length < 2) {
      throw new Error("সম্পূর্ণ নাম লিখুন।");
    }

    if (!email) {
      throw new Error("ইমেইল ঠিকানা লিখুন।");
    }

    if (!country) {
      throw new Error("দেশ নির্বাচন করুন।");
    }

    if (!phone) {
      throw new Error("ফোন নম্বর লিখুন।");
    }

    if (password.length < 8) {
      throw new Error(
        "পাসওয়ার্ড কমপক্ষে ৮ অক্ষরের হতে হবে।"
      );
    }

    if (password !== confirmPassword) {
      throw new Error(
        "দুইটি পাসওয়ার্ড এক নয়।"
      );
    }

    if (!document.getElementById("terms").checked) {
      throw new Error(
        "শর্তাবলি গ্রহণ করতে হবে।"
      );
    }

    validatePhoto(photo);

    /* --------------------------------------------------------
       CREATE FIREBASE AUTH ACCOUNT
    -------------------------------------------------------- */

    showMessage("Firebase অ্যাকাউন্ট তৈরি হচ্ছে...", "info");

    const credential =
      await createUserWithEmailAndPassword(
        auth,
        email,
        password
      );

    createdUser = credential.user;

    /* Update Firebase Auth profile */
    await updateProfile(createdUser, {
      displayName: fullName
    });

    /* --------------------------------------------------------
       UPLOAD PROFILE PHOTO
    -------------------------------------------------------- */

    let photoURL = "";

    try {
      showMessage("প্রোফাইল ছবি আপলোড হচ্ছে...", "info");

      photoURL = await uploadProfilePhoto(
        createdUser,
        photo
      );

    } catch (photoError) {
      console.error(
        "AYNA BOOK photo upload error:",
        photoError
      );

      throw new Error(
        "অ্যাকাউন্ট তৈরি হয়েছে, কিন্তু ছবি আপলোড হয়নি। " +
        "Firebase Storage চালু ও অনুমতি পরীক্ষা করুন। " +
        getErrorMessage(photoError)
      );
    }

    /* --------------------------------------------------------
       SAVE USER PROFILE TO REALTIME DATABASE
    -------------------------------------------------------- */

    showMessage("প্রোফাইল সংরক্ষণ হচ্ছে...", "info");

    const userProfile = {
      uid: createdUser.uid,
      fullName: fullName,
      email: email,
      country: country,
      phone: phone,
      photoURL: photoURL,

      accountType: "personal",
      accountStatus: "active",
      emailVerified: false,

      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp()
    };

    await set(
      ref(db, `users/${createdUser.uid}`),
      userProfile
    );

    /* --------------------------------------------------------
       SEND EMAIL VERIFICATION
    -------------------------------------------------------- */

    showMessage(
      "ইমেইল ভেরিফিকেশন পাঠানো হচ্ছে...",
      "info"
    );

    await sendEmailVerification(createdUser);

    /* --------------------------------------------------------
       SUCCESS
    -------------------------------------------------------- */

    showMessage(
      "অ্যাকাউন্ট তৈরি হয়েছে! আপনার ইমেইলে ভেরিফিকেশন লিংক পাঠানো হয়েছে। লগইন করার আগে ইমেইল যাচাই করুন।",
      "success"
    );

    form.reset();

    const preview = document.getElementById("photoPreview");
    preview.removeAttribute("src");

    setTimeout(() => {
      window.location.href = "./login.html";
    }, 4000);

  } catch (error) {
    console.error("AYNA BOOK registration error:", error);

    showMessage(
      getErrorMessage(error),
      "error"
    );

    /*
      If account creation already happened but a later step failed,
      do not automatically delete the account.
      The user may need to retry the incomplete step.
    */

  } finally {
    setLoading(false);
  }
});

/* ------------------------------------------------------------
   8. INITIAL STATUS
------------------------------------------------------------ */

authPersistenceReady.then(() => {
  console.log("AYNA BOOK Registration Ready.");
}).catch((error) => {
  console.error("Firebase Auth setup error:", error);
  showMessage(
    "Firebase Authentication প্রস্তুত হয়নি।",
    "error"
  );
});
