
/* ============================================================
   AYNA BOOK ★ MASTER EDITION
   FILE: register.js

   FIREBASE REGISTRATION SYSTEM
   Firebase SDK: 10.12.2

   FEATURES:
   1. Create Firebase Account
   2. Upload Profile Photo
   3. Save User Profile in RTDB
   4. Send Email Verification
   5. Validate Registration Form
   6. Handle Registration Errors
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
  sendEmailVerification,
  signOut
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


/* ============================================================
   1. HTML ELEMENTS
   ============================================================ */

const registerForm =
  document.getElementById("registerForm");

const photoInput =
  document.getElementById("profilePhoto");

const fullNameInput =
  document.getElementById("fullName");

const emailInput =
  document.getElementById("registerEmail");

const countryInput =
  document.getElementById("country");

const phoneInput =
  document.getElementById("phone");

const passwordInput =
  document.getElementById("registerPassword");

const confirmPasswordInput =
  document.getElementById("confirmPassword");

const termsInput =
  document.getElementById("acceptTerms");

const registerButton =
  document.getElementById("registerButton");

const messageBox =
  document.getElementById("registerMessage");


/* ============================================================
   2. MESSAGE SYSTEM
   ============================================================ */

function showMessage(message, type = "error") {

  if (!messageBox) return;

  messageBox.textContent = message;

  messageBox.className =
    "message " + type;

  messageBox.style.display = "block";

}

function clearMessage() {

  if (!messageBox) return;

  messageBox.textContent = "";

  messageBox.className = "message";

  messageBox.style.display = "none";

}


/* ============================================================
   3. BUTTON LOADING
   ============================================================ */

function setLoading(loading) {

  if (!registerButton) return;

  registerButton.disabled = loading;

  registerButton.textContent = loading
    ? "অ্যাকাউন্ট তৈরি হচ্ছে..."
    : "Create Account";

}


/* ============================================================
   4. ERROR MESSAGE
   ============================================================ */

function getRegistrationError(error) {

  const code = error?.code || "";

  switch (code) {

    case "auth/email-already-in-use":
      return "এই Email দিয়ে আগে থেকেই অ্যাকাউন্ট রয়েছে। Login করুন।";

    case "auth/invalid-email":
      return "সঠিক Email Address লিখুন।";

    case "auth/weak-password":
      return "Password আরও শক্তিশালী করুন।";

    case "auth/operation-not-allowed":
      return "Firebase Console-এ Email/Password Authentication চালু করুন।";

    case "auth/network-request-failed":
      return "ইন্টারনেট সংযোগ পরীক্ষা করুন।";

    case "auth/api-key-not-valid":
      return "Firebase API Key সঠিক নয়।";

    case "storage/unauthorized":
      return "Firebase Storage Rules ছবি Upload করার অনুমতি দিচ্ছে না।";

    case "storage/quota-exceeded":
      return "Firebase Storage-এর ব্যবহারসীমা অতিক্রম হয়েছে।";

    case "storage/bucket-not-found":
      return "Firebase Storage Bucket পাওয়া যায়নি।";

    case "database/permission-denied":
      return "Realtime Database Rules তথ্য সংরক্ষণের অনুমতি দিচ্ছে না।";

    default:
      return error?.message ||
        "Registration ব্যর্থ হয়েছে। আবার চেষ্টা করুন।";

  }

}


/* ============================================================
   5. VALIDATE FORM
   ============================================================ */

function validateRegistration() {

  const fullName =
    fullNameInput.value.trim();

  const email =
    emailInput.value.trim();

  const country =
    countryInput.value;

  const phone =
    phoneInput.value.trim();

  const password =
    passwordInput.value;

  const confirmPassword =
    confirmPasswordInput.value;

  const photo =
    photoInput.files[0];

  if (fullName.length < 2) {
    throw new Error("পূর্ণ নাম কমপক্ষে ২ অক্ষরের হতে হবে।");
  }

  if (!email) {
    throw new Error("Email Address লিখুন।");
  }

  if (!country) {
    throw new Error("আপনার দেশ নির্বাচন করুন।");
  }

  if (!phone) {
    throw new Error("ফোন নম্বর লিখুন।");
  }

  if (!photo) {
    throw new Error("প্রোফাইল ছবি নির্বাচন করুন।");
  }

  const allowedTypes = [
    "image/jpeg",
    "image/png",
    "image/webp"
  ];

  if (!allowedTypes.includes(photo.type)) {
    throw new Error("শুধু JPG, PNG অথবা WebP ছবি গ্রহণযোগ্য।");
  }

  if (photo.size > 5 * 1024 * 1024) {
    throw new Error("প্রোফাইল ছবির সাইজ সর্বোচ্চ ৫ MB।");
  }

  if (password.length < 8 || password.length > 50) {
    throw new Error("Password ৮ থেকে ৫০ অক্ষরের মধ্যে হতে হবে।");
  }

  if (password !== confirmPassword) {
    throw new Error("Password এবং Confirm Password মিলছে না।");
  }

  if (!termsInput.checked) {
    throw new Error("Terms & Conditions গ্রহণ করুন।");
  }

  return {
    fullName,
    email,
    country,
    phone,
    password,
    photo
  };

}


/* ============================================================
   6. PROFILE PHOTO UPLOAD
   ============================================================ */

async function uploadProfilePhoto(user, photo) {

  const extension = photo.type === "image/png"
    ? "png"
    : photo.type === "image/webp"
      ? "webp"
      : "jpg";

  const photoPath =
    `profilePhotos/${user.uid}/profile.${extension}`;

  const photoReference =
    storageRef(storage, photoPath);

  const uploadResult = await uploadBytes(
    photoReference,
    photo,
    {
      contentType: photo.type,
      customMetadata: {
        ownerUid: user.uid,
        purpose: "profile-photo"
      }
    }
  );

  const photoURL =
    await getDownloadURL(uploadResult.ref);

  return {
    photoURL,
    photoPath
  };

}


/* ============================================================
   7. SAVE USER PROFILE
   ============================================================ */

async function saveUserProfile(user, data, photoData) {

  const userReference = ref(
    db,
    `users/${user.uid}`
  );

  const profileData = {

    uid: user.uid,

    fullName: data.fullName,

    email: user.email,

    country: data.country,

    phone: data.phone,

    photoURL: photoData.photoURL,

    photoPath: photoData.photoPath,

    accountType: "personal",

    membership: "free",

    status: "active",

    emailVerified: false,

    publicProfile: false,

    createdAt: serverTimestamp(),

    updatedAt: serverTimestamp()

  };

  await set(userReference, profileData);

}


/* ============================================================
   8. REGISTRATION FORM SUBMIT
   ============================================================ */

registerForm?.addEventListener("submit", async event => {

  event.preventDefault();

  clearMessage();

  let createdUser = null;

  setLoading(true);

  try {

    /* -----------------------------------------
       A. VALIDATE
       ----------------------------------------- */

    const data = validateRegistration();


    /* -----------------------------------------
       B. CHECK INTERNET
       ----------------------------------------- */

    if (!navigator.onLine) {
      throw new Error("ইন্টারনেট সংযোগ নেই।");
    }


    /* -----------------------------------------
       C. WAIT FOR FIREBASE
       ----------------------------------------- */

    await authPersistenceReady;


    /* -----------------------------------------
       D. CREATE AUTH ACCOUNT
       ----------------------------------------- */

    const credential =
      await createUserWithEmailAndPassword(
        auth,
        data.email,
        data.password
      );

    createdUser = credential.user;


    /* -----------------------------------------
       E. UPLOAD PROFILE PHOTO
       ----------------------------------------- */

    showMessage(
      "প্রোফাইল ছবি Upload হচ্ছে...",
      "success"
    );

    const photoData =
      await uploadProfilePhoto(
        createdUser,
        data.photo
      );


    /* -----------------------------------------
       F. UPDATE AUTH PROFILE
       ----------------------------------------- */

    await updateProfile(createdUser, {

      displayName: data.fullName,

      photoURL: photoData.photoURL

    });


    /* -----------------------------------------
       G. SAVE DATABASE PROFILE
       ----------------------------------------- */

    await saveUserProfile(
      createdUser,
      data,
      photoData
    );


    /* -----------------------------------------
       H. SEND EMAIL VERIFICATION
       ----------------------------------------- */

    await sendEmailVerification(createdUser);


    /* -----------------------------------------
       I. SIGN OUT UNVERIFIED USER
       ----------------------------------------- */

    await signOut(auth);


    /* -----------------------------------------
       J. SUCCESS
       ----------------------------------------- */

    showMessage(
      "আপনার অ্যাকাউন্ট তৈরি হয়েছে! Gmail-এর Inbox অথবা Spam Folder থেকে Email Verify করুন। এরপর Login করুন।",
      "success"
    );

    registerForm.reset();

    const preview =
      document.getElementById("photoPreview");

    if (preview) {
      preview.textContent = "👤";
    }

    setTimeout(() => {

      window.location.href = "./login.html";

    }, 3500);


  } catch (error) {

    console.error(
      "AYNA BOOK Registration Error:",
      error
    );

    /*
      If an Auth account was created but a later
      upload/database step failed, do not silently
      delete the account. The user may need to
      complete setup or contact support.
    */

    if (createdUser) {

      showMessage(
        "আপনার Authentication Account তৈরি হয়েছে, " +
        "কিন্তু Profile Setup সম্পূর্ণ হয়নি। " +
        "এই Email দিয়ে আবার Registration করবেন না। " +
        "সমস্যাটি সমাধান করে Profile Setup সম্পন্ন করতে হবে। " +
        "কারণ: " + getRegistrationError(error)
      );

    } else {

      showMessage(
        getRegistrationError(error)
      );

    }

  } finally {

    setLoading(false);

  }

});


/* ============================================================
   9. NETWORK STATUS
   ============================================================ */

window.addEventListener("offline", () => {

  showMessage(
    "ইন্টারনেট সংযোগ বিচ্ছিন্ন হয়েছে।"
  );

});

window.addEventListener("online", () => {

  clearMessage();

});


/* ============================================================
   END OF AYNA BOOK REGISTER.JS
   ============================================================ */
