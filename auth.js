import { auth, firestore, storage } from "./firebase.js";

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


const $ = id => document.getElementById(id);

let photoFile = null;
let previewURL = null;
let registrationInProgress = false;


// ===============================
// STATUS MESSAGE
// ===============================

function status(message, type = "info") {
  const element = $("authStatus");

  if (!element) return;

  element.textContent = message;
  element.dataset.type = type;
}


// ===============================
// BUTTON LOADING
// ===============================

function setLoading(button, loading, loadingText = "অপেক্ষা করুন...") {
  if (!button) return;

  if (loading) {
    button.dataset.originalText = button.textContent;
    button.textContent = loadingText;
    button.disabled = true;
  } else {
    button.textContent =
      button.dataset.originalText || button.textContent;

    button.disabled = false;
  }
}


// ===============================
// PASSWORD SHOW / HIDE
// ===============================

document.querySelectorAll("[data-toggle-pass]").forEach(button => {

  button.addEventListener("click", () => {

    const input = $(button.dataset.togglePass);

    if (!input) return;

    const showPassword = input.type === "password";

    input.type = showPassword ? "text" : "password";

    button.textContent = showPassword ? "🙈" : "👁️";

    button.setAttribute(
      "aria-label",
      showPassword ? "Hide password" : "Show password"
    );

    button.setAttribute(
      "aria-pressed",
      String(showPassword)
    );

  });

});


// ===============================
// FORM NAVIGATION
// ===============================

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

  loginTab?.classList.toggle(
    "active",
    formId === "loginForm"
  );

  signupTab?.classList.toggle(
    "active",
    formId === "signupForm"
  );

  status("");

}


$("tabLoginBtn")?.addEventListener("click", () => {
  showForm("loginForm");
});


$("tabSignupBtn")?.addEventListener("click", () => {
  showForm("signupForm");
});


$("openForgotBtn")?.addEventListener("click", () => {

  const loginEmail = $("loginEmail")?.value.trim();

  if (loginEmail && $("forgotEmail")) {
    $("forgotEmail").value = loginEmail;
  }

  showForm("forgotForm");

});


$("backToLoginBtn")?.addEventListener("click", () => {
  showForm("loginForm");
});


// ===============================
// PROFILE PHOTO PREVIEW
// ===============================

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
      "ছবির সর্বোচ্চ সাইজ ৫ MB হতে হবে।",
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


// ===============================
// REGISTRATION
// ===============================

$("signupForm")?.addEventListener("submit", async event => {

  event.preventDefault();

  const name = $("regName").value.trim();

  const email = $("regEmail").value.trim().toLowerCase();

  const phone = $("regPhone").value.trim();

  const password = $("regPass").value;

  const repeatPassword = $("regRePass").value;

  const button = event.submitter;

  if (!name || !email || !phone) {

    status("সব প্রয়োজনীয় তথ্য পূরণ করুন।", "error");

    return;

  }

  if (name.length < 2) {

    status("নাম কমপক্ষে ২ অক্ষরের হতে হবে।", "error");

    return;

  }

  if (password.length < 6) {

    status(
      "পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের হতে হবে।",
      "error"
    );

    return;

  }

  if (password !== repeatPassword) {

    status(
      "দুটি পাসওয়ার্ড মিলছে না। আবার পরীক্ষা করুন।",
      "error"
    );

    return;

  }

  if (photoFile && photoFile.size > 5 * 1024 * 1024) {

    status("ছবির সর্বোচ্চ সাইজ ৫ MB।", "error");

    return;

  }

  registrationInProgress = true;

  setLoading(button, true, "অ্যাকাউন্ট তৈরি হচ্ছে...");

  status("আপনার অ্যাকাউন্ট তৈরি করা হচ্ছে...");

  let createdUser = null;

  let uploadedPhotoRef = null;

  try {

    // 1. CREATE FIREBASE AUTH ACCOUNT

    const credential = await createUserWithEmailAndPassword(
      auth,
      email,
      password
    );

    const user = credential.user;

    createdUser = user;

    let photoURL = "";


    // 2. UPLOAD PROFILE PHOTO

    if (photoFile) {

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


    // 3. UPDATE AUTH PROFILE

    await updateProfile(user, {
      displayName: name,
      photoURL: photoURL || null
    });


    // 4. SAVE USER PROFILE TO FIRESTORE

    await setDoc(
      doc(firestore, "users", user.uid),
      {
        uid: user.uid,
        name,
        email,
        phone,
        photoURL,
        bio: "",
        createdAt: serverTimestamp()
      }
    );


    status(
      "অভিনন্দন! আপনার AYNA BOOK অ্যাকাউন্ট তৈরি হয়েছে।",
      "success"
    );


    // 5. REGISTRATION COMPLETED

    location.replace("./dashboard.html");

  } catch (error) {

    console.error("Registration error:", error);


    // CLEAN UP UPLOADED PHOTO IF REGISTRATION FAILS

    if (uploadedPhotoRef) {

      try {
        await deleteObject(uploadedPhotoRef);
      } catch (cleanupError) {
        console.error("Photo cleanup error:", cleanupError);
      }

    }


    // TRY TO REMOVE INCOMPLETE AUTH ACCOUNT

    if (createdUser) {

      try {

        await deleteUser(createdUser);

      } catch (deleteError) {

        console.error("Account cleanup error:", deleteError);

        try {
          await signOut(auth);
        } catch (signOutError) {
          console.error("Sign out error:", signOutError);
        }

      }

    }

    status(
      "অ্যাকাউন্ট তৈরি করা যায়নি: " + friendlyError(error),
      "error"
    );

  } finally {

    registrationInProgress = false;

    setLoading(button, false);

  }

});


// ===============================
// LOGIN
// ===============================

$("loginForm")?.addEventListener("submit", async event => {

  event.preventDefault();

  const email = $("loginEmail").value.trim().toLowerCase();

  const password = $("loginPass").value;

  const button = event.submitter;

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

    status("Login সফল হয়েছে।", "success");

    location.replace("./dashboard.html");

  } catch (error) {

    console.error("Login error:", error);

    status(
      "Login ব্যর্থ: " + friendlyError(error),
      "error"
    );

  } finally {

    setLoading(button, false);

  }

});


// ===============================
// FORGOT PASSWORD
// ===============================

$("forgotForm")?.addEventListener("submit", async event => {

  event.preventDefault();

  const email = $("forgotEmail").value.trim().toLowerCase();

  const button = event.submitter;

  if (!email) {

    status("আপনার ইমেইল ঠিকানা লিখুন।", "error");

    return;

  }

  setLoading(button, true, "ইমেইল পাঠানো হচ্ছে...");

  try {

    await sendPasswordResetEmail(auth, email);

    status(
      "পাসওয়ার্ড রিসেটের নির্দেশনা পাঠানোর অনুরোধ গ্রহণ করা হয়েছে। আপনার ইমেইল ইনবক্স পরীক্ষা করুন।",
      "success"
    );

  } catch (error) {

    console.error("Password reset error:", error);

    status(
      "রিসেট ইমেইল পাঠানো যায়নি: " + friendlyError(error),
      "error"
    );

  } finally {

    setLoading(button, false);

  }

});


// ===============================
// FIREBASE ERROR TRANSLATION
// ===============================

function friendlyError(error) {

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
      "Firebase Console-এ Email/Password Login চালু করুন।",

    "storage/unauthorized":
      "ছবি আপলোড করার অনুমতি নেই। Storage Rules পরীক্ষা করুন।",

    "storage/canceled":
      "ছবি আপলোড বাতিল হয়েছে।",

    "storage/quota-exceeded":
      "Firebase Storage-এর নির্ধারিত সীমা অতিক্রম হয়েছে।",

    "permission-denied":
      "Firestore Rules অনুযায়ী এই কাজের অনুমতি নেই।"

  };

  return messages[error.code] ||
    error.message ||
    "অজানা সমস্যা হয়েছে। আবার চেষ্টা করুন।";

}


// ===============================
// AUTH SESSION CHECK
// ===============================

onAuthStateChanged(auth, user => {

  if (!user) return;

  const currentPage = location.pathname;

  const isAuthPage =
    currentPage.endsWith("index.html") ||
    currentPage === "/" ||
    currentPage.endsWith("/");

  // Registration must finish before redirecting.
  if (isAuthPage && !registrationInProgress) {

    location.replace("./dashboard.html");

  }

});


// ===============================
// CLEAN UP PHOTO PREVIEW
// ===============================

window.addEventListener("beforeunload", () => {

  if (previewURL) {
    URL.revokeObjectURL(previewURL);
  }

});