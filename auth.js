import {
  auth,
  firestore,
  storage,
  app
} from "./firebase.js";

import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  sendPasswordResetEmail,
  updateProfile,
  onAuthStateChanged,
  deleteUser,
  signOut
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";

import {
  doc,
  setDoc,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

import {
  ref,
  uploadBytes,
  getDownloadURL,
  deleteObject
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-storage.js";


// ======================================
// AYNA BOOK AUTHENTICATION
// ======================================

const $ = id => document.getElementById(id);

let photoFile = null;
let previewURL = null;
let registrationInProgress = false;


// ======================================
// STATUS
// ======================================

function status(message, type = "info") {

  const element = $("authStatus");

  if (!element) return;

  element.textContent = message;
  element.dataset.type = type;

}


// ======================================
// LOADING BUTTON
// ======================================

function setLoading(button, loading, loadingText = "অপেক্ষা করুন...") {

  if (!button) return;

  if (loading) {

    if (!button.dataset.originalText) {
      button.dataset.originalText = button.textContent;
    }

    button.textContent = loadingText;
    button.disabled = true;

  } else {

    button.textContent =
      button.dataset.originalText || button.textContent;

    delete button.dataset.originalText;
    button.disabled = false;

  }

}


// ======================================
// GET FORM SUBMIT BUTTON
// ======================================

function getSubmitButton(form, event) {

  return event.submitter ||
    form.querySelector('button[type="submit"]');

}


// ======================================
// BANGLA DIGITS TO ENGLISH DIGITS
// ======================================

function normalizeDigits(value) {

  const banglaDigits = "০১২৩৪৫৬৭৮৯";

  return String(value).replace(/[০-৯]/g, digit => {
    return String(banglaDigits.indexOf(digit));
  });

}


// ======================================
// PASSWORD SHOW / HIDE
// ======================================

document.querySelectorAll("[data-toggle-pass]").forEach(button => {

  button.addEventListener("click", () => {

    const input = $(button.dataset.togglePass);

    if (!input) return;

    const showPassword = input.type === "password";

    input.type = showPassword ? "text" : "password";

    button.textContent = showPassword ? "🙈" : "👁️";

    button.setAttribute(
      "aria-label",
      showPassword ? "পাসওয়ার্ড লুকান" : "পাসওয়ার্ড দেখান"
    );

    button.setAttribute(
      "aria-pressed",
      String(showPassword)
    );

  });

});


// ======================================
// FORM NAVIGATION
// ======================================

function showForm(formId) {

  const formIds = [
    "loginForm",
    "signupForm",
    "forgotForm"
  ];

  formIds.forEach(id => {

    const form = $(id);

    if (form) {
      form.classList.toggle("hidden", id !== formId);
    }

  });


  const loginTab = $("tabLoginBtn");
  const signupTab = $("tabSignupBtn");

  if (loginTab) {

    const active = formId === "loginForm";

    loginTab.classList.toggle("gold-btn", active);
    loginTab.classList.toggle("secondary-btn", !active);
    loginTab.classList.toggle("active", active);

  }

  if (signupTab) {

    const active = formId === "signupForm";

    signupTab.classList.toggle("gold-btn", active);
    signupTab.classList.toggle("secondary-btn", !active);
    signupTab.classList.toggle("active", active);

  }

  status("");

}


$("tabLoginBtn")?.addEventListener("click", () => {
  showForm("loginForm");
});


$("tabSignupBtn")?.addEventListener("click", () => {
  showForm("signupForm");
});


$("openForgotBtn")?.addEventListener("click", () => {

  const email = $("loginEmail")?.value.trim();

  if (email && $("forgotEmail")) {
    $("forgotEmail").value = email;
  }

  showForm("forgotForm");

});


$("backToLoginBtn")?.addEventListener("click", () => {
  showForm("loginForm");
});


// ======================================
// PROFILE PHOTO PREVIEW
// ======================================

$("regPhoto")?.addEventListener("change", event => {

  const file = event.target.files?.[0] || null;

  const preview = $("regAvatarPreview");
  const placeholder = $("regAvatarPlaceholder");

  photoFile = null;

  if (previewURL) {
    URL.revokeObjectURL(previewURL);
    previewURL = null;
  }

  if (preview) {
    preview.removeAttribute("src");
    preview.classList.add("hidden");
  }

  placeholder?.classList.remove("hidden");

  if (!file) return;

  const allowedTypes = [
    "image/jpeg",
    "image/png",
    "image/webp"
  ];

  if (!allowedTypes.includes(file.type)) {

    event.target.value = "";

    status(
      "শুধু JPG, PNG অথবা WEBP ছবি নির্বাচন করুন।",
      "error"
    );

    return;

  }

  if (file.size > 5 * 1024 * 1024) {

    event.target.value = "";

    status(
      "ছবির সর্বোচ্চ সাইজ ৫ MB।",
      "error"
    );

    return;

  }

  photoFile = file;

  previewURL = URL.createObjectURL(file);

  if (preview) {
    preview.src = previewURL;
    preview.classList.remove("hidden");
  }

  placeholder?.classList.add("hidden");

  status("প্রোফাইল ছবি নির্বাচন করা হয়েছে।");

});


// ======================================
// REGISTRATION
// ======================================

$("signupForm")?.addEventListener("submit", async event => {

  event.preventDefault();

  if (registrationInProgress) return;


  const form = event.currentTarget;

  const name = $("regName")?.value.trim() || "";

  const inputEmail =
    $("regEmail")?.value.trim().toLowerCase() || "";

  const rawPhone = $("regPhone")?.value.trim() || "";

  const phone = normalizeDigits(rawPhone)
    .replace(/[\s()-]/g, "");

  const password = $("regPass")?.value || "";

  const repeatPassword = $("regRePass")?.value || "";

  const button = getSubmitButton(form, event);


  // BASIC VALIDATION

  if (name.length < 2) {

    status("পূর্ণ নাম কমপক্ষে ২ অক্ষরের হতে হবে।", "error");

    $("regName")?.focus();

    return;

  }


  if (!inputEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(inputEmail)) {

    status("সঠিক Gmail / Email ঠিকানা লিখুন।", "error");

    $("regEmail")?.focus();

    return;

  }


  if (!/^\+?[0-9]{7,15}$/.test(phone)) {

    status(
      "Phone Number ঘরে সঠিক ফোন নম্বর লিখুন। ইমেইল ঠিকানা নয়।",
      "error"
    );

    $("regPhone")?.focus();

    return;

  }


  if (password.length < 6) {

    status("পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের হতে হবে।", "error");

    $("regPass")?.focus();

    return;

  }


  if (password !== repeatPassword) {

    status("দুটি পাসওয়ার্ড মিলছে না।", "error");

    $("regRePass")?.focus();

    return;

  }


  if (photoFile && photoFile.size > 5 * 1024 * 1024) {

    status("ছবির সর্বোচ্চ সাইজ ৫ MB।", "error");

    return;

  }


  registrationInProgress = true;

  setLoading(button, true, "অ্যাকাউন্ট তৈরি হচ্ছে...");

  status("ধাপ ১/৪: Firebase Authentication প্রস্তুত হচ্ছে...");


  let createdUser = null;

  let uploadedPhotoRef = null;

  let currentStep = "Firebase Authentication";

  let cleanupFailed = false;


  try {

    // ----------------------------------
    // STEP 1: FIREBASE AUTHENTICATION
    // ----------------------------------

    const credential = await createUserWithEmailAndPassword(
      auth,
      inputEmail,
      password
    );

    const user = credential.user;

    createdUser = user;

    // Use Firebase Authentication's own email.
    const email = user.email;

    if (!email) {
      throw new Error("Firebase Authentication থেকে ইমেইল পাওয়া যায়নি।");
    }


    // Refresh the authenticated user's token.
    await user.getIdToken(true);


    // ----------------------------------
    // STEP 2: PROFILE PHOTO UPLOAD
    // ----------------------------------

    currentStep = "Profile Photo Upload";

    let photoURL = "";

    if (photoFile) {

      status("ধাপ ২/৪: প্রোফাইল ছবি আপলোড হচ্ছে...");

      const safeFileName = photoFile.name
        .replace(/[^a-zA-Z0-9._-]/g, "_")
        .slice(-100);

      uploadedPhotoRef = ref(
        storage,
        `profilePhotos/${user.uid}/${Date.now()}_${safeFileName}`
      );

      await uploadBytes(
        uploadedPhotoRef,
        photoFile,
        {
          contentType: photoFile.type
        }
      );

      photoURL = await getDownloadURL(uploadedPhotoRef);

    }


    // ----------------------------------
    // STEP 3: UPDATE AUTH PROFILE
    // ----------------------------------

    currentStep = "Authentication Profile";

    status("ধাপ ৩/৪: প্রোফাইল তথ্য প্রস্তুত হচ্ছে...");

    await updateProfile(user, {
      displayName: name,
      photoURL: photoURL || null
    });


    // ----------------------------------
    // STEP 4: FIRESTORE PROFILE
    // ----------------------------------

    currentStep = "Firestore Profile Save";

    status("ধাপ ৪/৪: Firestore-এ প্রোফাইল সংরক্ষণ হচ্ছে...");


    const profileData = {

      uid: user.uid,

      name: name,

      email: email,

      phone: phone,

      photoURL: photoURL,

      bio: "",

      createdAt: serverTimestamp()

    };


    await setDoc(
      doc(firestore, "users", user.uid),
      profileData
    );


    // ----------------------------------
    // REGISTRATION SUCCESS
    // ----------------------------------

    status(
      "✅ অভিনন্দন! AYNA BOOK অ্যাকাউন্ট তৈরি হয়েছে।",
      "success"
    );

    location.replace("./dashboard.html");

  } catch (error) {

    console.error("AYNA BOOK Registration Error:", {

      step: currentStep,

      code: error.code || "unknown",

      message: error.message,

      projectId: app.options.projectId,

      userUid: createdUser?.uid || null,

      userEmail: createdUser?.email || null

    });


    // ----------------------------------
    // CLEAN UP PROFILE PHOTO
    // ----------------------------------

    if (uploadedPhotoRef) {

      try {

        await deleteObject(uploadedPhotoRef);

      } catch (cleanupError) {

        cleanupFailed = true;

        console.error(
          "Profile photo cleanup failed:",
          cleanupError
        );

      }

    }


    // ----------------------------------
    // CLEAN UP INCOMPLETE AUTH ACCOUNT
    // ----------------------------------

    if (createdUser) {

      try {

        await deleteUser(createdUser);

      } catch (deleteError) {

        cleanupFailed = true;

        console.error(
          "Incomplete account cleanup failed:",
          deleteError
        );

        try {

          await signOut(auth);

        } catch (signOutError) {

          console.error(
            "Sign out failed:",
            signOutError
          );

        }

      }

    }


    let message = friendlyError(error, currentStep);

    if (cleanupFailed) {

      message +=
        " অসম্পূর্ণ অ্যাকাউন্ট পরিষ্কার করা সম্ভব হয়নি। একই ইমেইল দিয়ে পুনরায় Registration-এর আগে Firebase Authentication পরীক্ষা করুন।";

    }

    status("❌ " + message, "error");

  } finally {

    registrationInProgress = false;

    setLoading(button, false);

  }

});


// ======================================
// LOGIN
// ======================================

$("loginForm")?.addEventListener("submit", async event => {

  event.preventDefault();

  const form = event.currentTarget;

  const email =
    $("loginEmail")?.value.trim().toLowerCase() || "";

  const password = $("loginPass")?.value || "";

  const button = getSubmitButton(form, event);


  if (!email || !password) {

    status("ইমেইল ও পাসওয়ার্ড লিখুন।", "error");

    return;

  }


  setLoading(button, true, "Login হচ্ছে...");

  status("আপনার অ্যাকাউন্ট যাচাই করা হচ্ছে...");


  try {

    await signInWithEmailAndPassword(
      auth,
      email,
      password
    );

    status("✅ Login সফল হয়েছে।", "success");

    location.replace("./dashboard.html");

  } catch (error) {

    console.error("AYNA BOOK Login Error:", error);

    status(
      "❌ Login ব্যর্থ: " + friendlyError(error, "Login"),
      "error"
    );

  } finally {

    setLoading(button, false);

  }

});


// ======================================
// FORGOT PASSWORD
// ======================================

$("forgotForm")?.addEventListener("submit", async event => {

  event.preventDefault();

  const form = event.currentTarget;

  const email =
    $("forgotEmail")?.value.trim().toLowerCase() || "";

  const button = getSubmitButton(form, event);


  if (!email) {

    status("আপনার ইমেইল ঠিকানা লিখুন।", "error");

    return;

  }


  setLoading(button, true, "ইমেইল পাঠানো হচ্ছে...");

  status("পাসওয়ার্ড রিসেটের অনুরোধ পাঠানো হচ্ছে...");


  try {

    await sendPasswordResetEmail(auth, email);

    status(
      "✅ পাসওয়ার্ড রিসেটের অনুরোধ পাঠানো হয়েছে। আপনার ইমেইল ইনবক্স পরীক্ষা করুন।",
      "success"
    );

  } catch (error) {

    console.error("Password Reset Error:", error);

    status(
      "❌ রিসেট ইমেইল পাঠানো যায়নি: " +
      friendlyError(error, "Password Reset"),
      "error"
    );

  } finally {

    setLoading(button, false);

  }

});


// ======================================
// FIREBASE ERROR TRANSLATION
// ======================================

function friendlyError(error, step = "") {

  const code = error.code || "";


  if (code === "permission-denied") {

    if (step === "Firestore Profile Save") {

      return (
        "Firestore users/{uid} ডকুমেন্ট তৈরি করতে অনুমতি দেয়নি। " +
        "Firestore Rules সঠিক Firebase Project-এ Publish হয়েছে কি না পরীক্ষা করুন। " +
        "বর্তমান Project ID: " + app.options.projectId
      );

    }

    return "Firebase Security Rules এই কাজের অনুমতি দেয়নি।";

  }


  const messages = {

    "auth/email-already-in-use":
      "এই ইমেইলে ইতিমধ্যে অ্যাকাউন্ট রয়েছে। Login করুন।",

    "auth/invalid-email":
      "সঠিক ইমেইল ঠিকানা দিন।",

    "auth/weak-password":
      "আরও শক্তিশালী পাসওয়ার্ড ব্যবহার করুন।",

    "auth/invalid-credential":
      "ইমেইল অথবা পাসওয়ার্ড সঠিক নয়।",

    "auth/user-disabled":
      "এই অ্যাকাউন্টটি নিষ্ক্রিয় করা হয়েছে।",

    "auth/user-not-found":
      "এই ইমেইলে কোনো অ্যাকাউন্ট পাওয়া যায়নি।",

    "auth/wrong-password":
      "পাসওয়ার্ড সঠিক নয়।",

    "auth/too-many-requests":
      "অনেকবার চেষ্টা করা হয়েছে। কিছুক্ষণ পর আবার চেষ্টা করুন।",

    "auth/network-request-failed":
      "ইন্টারনেট সংযোগ পরীক্ষা করুন।",

    "auth/operation-not-allowed":
      "Firebase Console-এ Email/Password Authentication চালু করুন।",

    "storage/unauthorized":
      "Storage Rules অনুযায়ী প্রোফাইল ছবি আপলোডের অনুমতি নেই।",

    "storage/canceled":
      "ছবি আপলোড বাতিল হয়েছে।",

    "storage/quota-exceeded":
      "Firebase Storage-এর নির্ধারিত সীমা অতিক্রম হয়েছে।"

  };


  return messages[code] ||
    error.message ||
    "অজানা সমস্যা হয়েছে। আবার চেষ্টা করুন।";

}


// ======================================
// AUTH SESSION CHECK
// ======================================

onAuthStateChanged(auth, user => {

  if (!user) return;

  if (registrationInProgress) return;

  const path = location.pathname;

  const isAuthPage =
    path.endsWith("index.html") ||
    path === "/" ||
    path.endsWith("/");

  if (isAuthPage) {

    location.replace("./dashboard.html");

  }

});


// ======================================
// CLEAN UP PHOTO PREVIEW
// ======================================

window.addEventListener("beforeunload", () => {

  if (previewURL) {

    URL.revokeObjectURL(previewURL);

  }

});