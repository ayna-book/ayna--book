
/* ============================================================
   AYNA BOOK ★
   COMPLETE AUTHENTICATION SYSTEM
   File: auth.js
   Firebase SDK: 10.12.2

   FEATURES:
   1. User Registration
   2. Email Verification
   3. User Login
   4. Verified Email Login Protection
   5. Password Reset
   6. Profile Information
   7. Logout
   8. Password Visibility
   9. Profile Photo Validation
   10. Authentication State Management

   IMPORTANT:
   Profile photo is validated and previewed locally.
   Permanent photo upload requires a configured storage service.
   ============================================================ */

import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  sendEmailVerification,
  sendPasswordResetEmail,
  signOut,
  updateProfile,
  reload
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";

import {
  ref,
  set,
  update,
  get
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-database.js";

import {
  auth,
  database,
  authPersistenceReady
} from "./firebase.js";


// ============================================================
// 1. AYNA AUTH CONFIGURATION
// ============================================================

const AYNA_AUTH_CONFIG = Object.freeze({
  appName: "AYNA BOOK",
  version: "1.0.0",
  minimumPasswordLength: 8,
  maximumPasswordLength: 50,
  maximumPhotoSize: 5 * 1024 * 1024,
  allowedPhotoTypes: [
    "image/jpeg",
    "image/png",
    "image/webp"
  ],
  redirectAfterLogin: "./index.html",
  redirectAfterRegister: "./login.html"
});


// ============================================================
// 2. DOM HELPERS
// ============================================================

const $ = (id) => document.getElementById(id);

const $$ = (selector, root = document) =>
  Array.from(root.querySelectorAll(selector));


function firstElement(...ids) {
  for (const id of ids) {
    const element = $(id);
    if (element) return element;
  }

  return null;
}


function getValue(...ids) {
  const element = firstElement(...ids);

  return element
    ? String(element.value || "").trim()
    : "";
}


function setValue(element, value) {
  if (element) element.value = value ?? "";
}


function setMessage(element, message, type = "info") {
  if (!element) {
    console.info("AYNA AUTH:", message);
    return;
  }

  element.textContent = message;
  element.dataset.status = type;
  element.setAttribute("role", "status");
}


function setAuthMessage(message, type = "info") {
  const target = firstElement(
    "authStatus",
    "authMessage",
    "loginStatus",
    "registerStatus",
    "formStatus"
  );

  setMessage(target, message, type);
}


function setButtonLoading(button, loading, loadingText = "অপেক্ষা করুন...") {
  if (!button) return;

  if (loading) {
    button.dataset.originalText = button.textContent;
    button.disabled = true;
    button.textContent = loadingText;
  } else {
    button.disabled = false;

    if (button.dataset.originalText) {
      button.textContent = button.dataset.originalText;
      delete button.dataset.originalText;
    }
  }
}


// ============================================================
// 3. FIREBASE ERROR TRANSLATION
// ============================================================

function getAuthErrorMessage(error) {
  const code = error?.code || "";

  const messages = {
    "auth/email-already-in-use":
      "এই ইমেইল দিয়ে ইতিমধ্যে অ্যাকাউন্ট তৈরি করা হয়েছে।",

    "auth/invalid-email":
      "সঠিক ইমেইল ঠিকানা লিখুন।",

    "auth/weak-password":
      "আরও শক্তিশালী পাসওয়ার্ড ব্যবহার করুন।",

    "auth/user-not-found":
      "এই ইমেইলে কোনো অ্যাকাউন্ট পাওয়া যায়নি।",

    "auth/wrong-password":
      "পাসওয়ার্ড সঠিক নয়।",

    "auth/invalid-credential":
      "ইমেইল অথবা পাসওয়ার্ড সঠিক নয়।",

    "auth/too-many-requests":
      "অনেকবার চেষ্টা করা হয়েছে। কিছুক্ষণ পর আবার চেষ্টা করুন।",

    "auth/network-request-failed":
      "ইন্টারনেট সংযোগ পরীক্ষা করে আবার চেষ্টা করুন।",

    "auth/operation-not-allowed":
      "Firebase Console-এ এই Login Provider চালু করা নেই।",

    "auth/unauthorized-domain":
      "Firebase Authorized Domains-এ এই ওয়েবসাইট যোগ করুন।",

    "auth/requires-recent-login":
      "এই কাজের জন্য আবার Login করতে হবে।",

    "auth/user-disabled":
      "এই অ্যাকাউন্টটি বর্তমানে বন্ধ রয়েছে।",

    "auth/expired-action-code":
      "Verification Link-এর মেয়াদ শেষ হয়েছে।",

    "auth/invalid-action-code":
      "Verification Link সঠিক নয় অথবা ইতিমধ্যে ব্যবহার করা হয়েছে।"
  };

  return messages[code] ||
    error?.message ||
    "একটি সমস্যা হয়েছে। আবার চেষ্টা করুন।";
}


// ============================================================
// 4. VALIDATION
// ============================================================

function validateEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}


function validatePassword(password) {
  return (
    password.length >= AYNA_AUTH_CONFIG.minimumPasswordLength &&
    password.length <= AYNA_AUTH_CONFIG.maximumPasswordLength
  );
}


function validateRegistration(data) {
  if (!data.fullName) {
    throw new Error("আপনার পূর্ণ নাম লিখুন।");
  }

  if (data.fullName.length < 2) {
    throw new Error("নাম কমপক্ষে ২ অক্ষরের হতে হবে।");
  }

  if (!validateEmail(data.email)) {
    throw new Error("সঠিক Gmail/ইমেইল ঠিকানা লিখুন।");
  }

  if (!data.country) {
    throw new Error("আপনার দেশ নির্বাচন করুন।");
  }

  if (!validatePassword(data.password)) {
    throw new Error(
      "পাসওয়ার্ড ৮ থেকে ৫০ অক্ষরের মধ্যে হতে হবে।"
    );
  }

  if (data.password !== data.confirmPassword) {
    throw new Error("দুটি পাসওয়ার্ড মিলছে না।");
  }

  if (!data.termsAccepted) {
    throw new Error("অ্যাকাউন্ট তৈরি করতে শর্তাবলিতে সম্মতি দিন।");
  }

  if (data.photo) {
    validatePhoto(data.photo);
  }

  return true;
}


function validatePhoto(file) {
  if (!AYNA_AUTH_CONFIG.allowedPhotoTypes.includes(file.type)) {
    throw new Error("শুধু JPG, PNG অথবা WebP ছবি ব্যবহার করুন।");
  }

  if (file.size > AYNA_AUTH_CONFIG.maximumPhotoSize) {
    throw new Error("প্রোফাইল ছবির সর্বোচ্চ সাইজ ৫ MB।");
  }

  return true;
}


// ============================================================
// 5. REGISTRATION FORM DATA
// ============================================================

function getRegistrationData() {
  const photoInput = firstElement(
    "profilePhoto",
    "registerPhoto",
    "profileImage"
  );

  return {
    fullName: getValue(
      "fullName",
      "registerName",
      "displayName",
      "name"
    ),

    email: getValue(
      "registerEmail",
      "email",
      "signupEmail"
    ).toLowerCase(),

    country: getValue(
      "country",
      "registerCountry"
    ),

    phone: getValue(
      "phone",
      "registerPhone"
    ),

    password: getValue(
      "registerPassword",
      "password",
      "signupPassword"
    ),

    confirmPassword: getValue(
      "confirmPassword",
      "registerConfirmPassword"
    ),

    termsAccepted: Boolean(
      firstElement(
        "acceptTerms",
        "terms",
        "termsAccepted"
      )?.checked
    ),

    photo: photoInput?.files?.[0] || null
  };
}


// ============================================================
// 6. SAVE PROFILE TO REALTIME DATABASE
// ============================================================

async function saveUserProfile(user, data) {
  const userRef = ref(
    database,
    `users/${user.uid}`
  );

  const profile = {
    uid: user.uid,
    fullName: data.fullName,
    displayName: data.fullName,
    email: data.email,
    country: data.country,
    phone: data.phone || "",
    emailVerified: false,
    accountType: "personal",
    accountStatus: "active",
    profilePhoto: "",
    createdAt: Date.now(),
    updatedAt: Date.now()
  };

  await set(userRef, profile);

  return profile;
}


// ============================================================
// 7. USER REGISTRATION
// ============================================================

async function registerUser(data) {
  await authPersistenceReady;

  validateRegistration(data);

  let credential = null;

  try {
    credential = await createUserWithEmailAndPassword(
      auth,
      data.email,
      data.password
    );

    const user = credential.user;

    await updateProfile(user, {
      displayName: data.fullName
    });

    let profileSaved = false;

    try {
      await saveUserProfile(user, data);
      profileSaved = true;
    } catch (databaseError) {
      console.error(
        "AYNA BOOK: Profile database save failed:",
        databaseError
      );
    }

    await sendEmailVerification(user, {
      url: new URL(
        "./verify-email.html",
        window.location.href
      ).href,
      handleCodeInApp: false
    });

    /*
      Sign out after registration.
      The user must verify email before normal login.
    */

    await signOut(auth);

    if (!profileSaved) {
      throw new Error(
        "অ্যাকাউন্ট তৈরি হয়েছে এবং Verification Email পাঠানো হয়েছে, " +
        "কিন্তু প্রোফাইল ডেটা সংরক্ষণ হয়নি। Database Rules পরীক্ষা করুন।"
      );
    }

    return {
      success: true,
      email: data.email,
      uid: user.uid,
      message:
        "অ্যাকাউন্ট তৈরি হয়েছে। আপনার Gmail-এর Verification Link খুলুন।"
    };

  } catch (error) {
    console.error(
      "AYNA BOOK: Registration error:",
      error
    );

    /*
      If account creation succeeded but a later step failed,
      do not delete the account automatically.
    */

    throw new Error(getAuthErrorMessage(error));
  }
}


// ============================================================
// 8. REGISTRATION FORM HANDLER
// ============================================================

async function handleRegistration(event) {
  event.preventDefault();

  const form = event.currentTarget;

  const button = firstElement(
    "registerButton",
    "registerSubmit",
    "signupButton"
  ) || form.querySelector('[type="submit"]');

  setButtonLoading(button, true, "অ্যাকাউন্ট তৈরি হচ্ছে...");

  try {
    const data = getRegistrationData();

    const result = await registerUser(data);

    setAuthMessage(result.message, "success");

    if (typeof window.showAynaNotification === "function") {
      window.showAynaNotification(result.message);
    }

    window.dispatchEvent(
      new CustomEvent("ayna:registration-success", {
        detail: result
      })
    );

    /*
      Redirect only when a login page exists in the project.
    */

    if (
      document.body.dataset.redirectAfterRegister === "true"
    ) {
      window.location.href =
        AYNA_AUTH_CONFIG.redirectAfterRegister;
    }

  } catch (error) {
    setAuthMessage(
      error.message || getAuthErrorMessage(error),
      "error"
    );

  } finally {
    setButtonLoading(button, false);
  }
}


// ============================================================
// 9. USER LOGIN
// ============================================================

async function loginUser(email, password) {
  await authPersistenceReady;

  if (!validateEmail(email)) {
    throw new Error("সঠিক ইমেইল ঠিকানা লিখুন।");
  }

  if (!password) {
    throw new Error("পাসওয়ার্ড লিখুন।");
  }

  let credential = null;

  try {
    credential = await signInWithEmailAndPassword(
      auth,
      email,
      password
    );

    const user = credential.user;

    await reload(user);

    if (!user.emailVerified) {
      try {
        await sendEmailVerification(user);
      } catch (verificationError) {
        console.warn(
          "AYNA BOOK: Verification resend failed:",
          verificationError
        );
      }

      await signOut(auth);

      throw new Error(
        "আপনার ইমেইল এখনো যাচাই হয়নি। Gmail-এর Verification Link খুলুন।"
      );
    }

    try {
      await update(
        ref(database, `users/${user.uid}`),
        {
          emailVerified: true,
          lastLoginAt: Date.now(),
          updatedAt: Date.now()
        }
      );
    } catch (databaseError) {
      console.error(
        "AYNA BOOK: Last login update failed:",
        databaseError
      );
    }

    return {
      success: true,
      user,
      message: "AYNA BOOK-এ স্বাগতম!"
    };

  } catch (error) {
    if (
      error.message &&
      error.message.includes("যাচাই হয়নি")
    ) {
      throw error;
    }

    throw new Error(getAuthErrorMessage(error));
  }
}


// ============================================================
// 10. LOGIN FORM HANDLER
// ============================================================

async function handleLogin(event) {
  event.preventDefault();

  const form = event.currentTarget;

  const button = firstElement(
    "loginButton",
    "loginSubmit",
    "signinButton"
  ) || form.querySelector('[type="submit"]');

  setButtonLoading(button, true, "Login হচ্ছে...");

  try {
    const email = getValue(
      "loginEmail",
      "email",
      "signinEmail"
    ).toLowerCase();

    const password = getValue(
      "loginPassword",
      "password",
      "signinPassword"
    );

    const result = await loginUser(email, password);

    setAuthMessage(result.message, "success");

    window.dispatchEvent(
      new CustomEvent("ayna:login-success", {
        detail: {
          uid: result.user.uid,
          email: result.user.email
        }
      })
    );

    if (
      document.body.dataset.redirectAfterLogin === "true"
    ) {
      window.location.href =
        AYNA_AUTH_CONFIG.redirectAfterLogin;
    }

  } catch (error) {
    setAuthMessage(
      error.message || getAuthErrorMessage(error),
      "error"
    );

  } finally {
    setButtonLoading(button, false);
  }
}


// ============================================================
// 11. RESEND EMAIL VERIFICATION
// ============================================================

async function resendVerificationEmail() {
  await authPersistenceReady;

  const user = auth.currentUser;

  if (!user) {
    throw new Error(
      "প্রথমে আপনার অ্যাকাউন্টে Login করুন।"
    );
  }

  await reload(user);

  if (user.emailVerified) {
    throw new Error(
      "আপনার ইমেইল ইতিমধ্যে যাচাই করা হয়েছে।"
    );
  }

  await sendEmailVerification(user);

  return true;
}


// ============================================================
// 12. CHECK EMAIL VERIFICATION
// ============================================================

async function checkEmailVerification() {
  await authPersistenceReady;

  const user = auth.currentUser;

  if (!user) {
    return {
      authenticated: false,
      verified: false
    };
  }

  await reload(user);

  return {
    authenticated: true,
    verified: Boolean(user.emailVerified),
    email: user.email
  };
}


// ============================================================
// 13. PASSWORD RESET
// ============================================================

async function resetUserPassword(email) {
  await authPersistenceReady;

  if (!validateEmail(email)) {
    throw new Error("সঠিক ইমেইল ঠিকানা লিখুন।");
  }

  await sendPasswordResetEmail(
    auth,
    email,
    {
      url: new URL(
        "./login.html",
        window.location.href
      ).href,
      handleCodeInApp: false
    }
  );

  return {
    success: true,
    message: "Password Reset Link আপনার ইমেইলে পাঠানো হয়েছে।"
  };
}


// ============================================================
// 14. PASSWORD RESET FORM HANDLER
// ============================================================

async function handlePasswordReset(event) {
  event.preventDefault();

  const form = event.currentTarget;

  const button = firstElement(
    "resetPasswordButton",
    "forgotPasswordButton"
  ) || form.querySelector('[type="submit"]');

  setButtonLoading(button, true, "পাঠানো হচ্ছে...");

  try {
    const email = getValue(
      "resetEmail",
      "forgotEmail",
      "email"
    ).toLowerCase();

    const result = await resetUserPassword(email);

    setAuthMessage(result.message, "success");

  } catch (error) {
    setAuthMessage(
      getAuthErrorMessage(error),
      "error"
    );

  } finally {
    setButtonLoading(button, false);
  }
}


// ============================================================
// 15. USER LOGOUT
// ============================================================

async function logoutUser() {
  await signOut(auth);

  window.dispatchEvent(
    new CustomEvent("ayna:logout-success")
  );

  return {
    success: true,
    message: "আপনি নিরাপদে Logout করেছেন।"
  };
}


// ============================================================
// 16. LOGOUT BUTTON
// ============================================================

async function handleLogout() {
  const button = firstElement(
    "logoutButton",
    "signOutButton"
  );

  setButtonLoading(button, true, "Logout হচ্ছে...");

  try {
    await logoutUser();

    setAuthMessage(
      "আপনি Logout করেছেন।",
      "success"
    );

    window.location.href = "./login.html";

  } catch (error) {
    setAuthMessage(
      getAuthErrorMessage(error),
      "error"
    );

  } finally {
    setButtonLoading(button, false);
  }
}


// ============================================================
// 17. PASSWORD VISIBILITY
// ============================================================

function initializePasswordVisibility() {
  $$("[data-toggle-password]").forEach((button) => {
    if (button.dataset.passwordToggleReady === "true") {
      return;
    }

    button.dataset.passwordToggleReady = "true";

    button.addEventListener("click", () => {
      const targetId = button.dataset.togglePassword;
      const input = $(targetId);

      if (!input) return;

      const show = input.type === "password";

      input.type = show ? "text" : "password";

      button.setAttribute(
        "aria-label",
        show ? "পাসওয়ার্ড লুকান" : "পাসওয়ার্ড দেখান"
      );

      button.textContent = show ? "লুকান" : "দেখুন";
    });
  });
}


// ============================================================
// 18. PROFILE PHOTO PREVIEW AND VALIDATION
// ============================================================

function initializeProfilePhoto() {
  const input = firstElement(
    "profilePhoto",
    "registerPhoto",
    "profileImage"
  );

  const preview = firstElement(
    "profilePhotoPreview",
    "photoPreview",
    "profilePreview"
  );

  if (!input || input.dataset.photoReady === "true") {
    return;
  }

  input.dataset.photoReady = "true";

  input.addEventListener("change", () => {
    const file = input.files?.[0];

    if (!file) return;

    try {
      validatePhoto(file);

      if (preview) {
        const oldUrl = preview.dataset.objectUrl;

        if (oldUrl) {
          URL.revokeObjectURL(oldUrl);
        }

        const objectUrl = URL.createObjectURL(file);

        preview.src = objectUrl;
        preview.dataset.objectUrl = objectUrl;
        preview.hidden = false;
      }

      setAuthMessage(
        "প্রোফাইল ছবি সঠিকভাবে নির্বাচন করা হয়েছে।",
        "success"
      );

    } catch (error) {
      input.value = "";

      setAuthMessage(
        error.message,
        "error"
      );
    }
  });
}


// ============================================================
// 19. AUTH STATE UI
// ============================================================

function updateAuthUI(user) {
  const loggedIn = Boolean(user);

  const profileName = firstElement(
    "profileName",
    "userName",
    "accountName"
  );

  const profileEmail = firstElement(
    "profileEmail",
    "userEmail",
    "accountEmail"
  );

  const accountStatus = firstElement(
    "accountStatus",
    "userStatus"
  );

  if (profileName) {
    profileName.textContent =
      user?.displayName || "AYNA BOOK User";
  }

  if (profileEmail) {
    profileEmail.textContent =
      user?.email || "অতিথি";
  }

  if (accountStatus) {
    accountStatus.textContent = loggedIn
      ? (user.emailVerified ? "Verified Account" : "Unverified Account")
      : "অতিথি (লগইন নেই)";
  }

  $$("[data-auth-only]").forEach((element) => {
    element.hidden = !loggedIn;
  });

  $$("[data-guest-only]").forEach((element) => {
    element.hidden = loggedIn;
  });

  window.dispatchEvent(
    new CustomEvent("ayna:auth-ui-updated", {
      detail: {
        user,
        authenticated: loggedIn
      }
    })
  );
}


// ============================================================
// 20. AUTH FORM INITIALIZATION
// ============================================================

function initializeAuthForms() {
  const registerForm = firstElement(
    "registerForm",
    "registrationForm",
    "signupForm"
  );

  const loginForm = firstElement(
    "loginForm",
    "signinForm"
  );

  const resetForm = firstElement(
    "resetPasswordForm",
    "forgotPasswordForm"
  );

  if (
    registerForm &&
    registerForm.dataset.authReady !== "true"
  ) {
    registerForm.dataset.authReady = "true";

    registerForm.addEventListener(
      "submit",
      handleRegistration
    );
  }

  if (
    loginForm &&
    loginForm.dataset.authReady !== "true"
  ) {
    loginForm.dataset.authReady = "true";

    loginForm.addEventListener(
      "submit",
      handleLogin
    );
  }

  if (
    resetForm &&
    resetForm.dataset.authReady !== "true"
  ) {
    resetForm.dataset.authReady = "true";

    resetForm.addEventListener(
      "submit",
      handlePasswordReset
    );
  }

  const logoutButton = firstElement(
    "logoutButton",
    "signOutButton"
  );

  if (
    logoutButton &&
    logoutButton.dataset.authReady !== "true"
  ) {
    logoutButton.dataset.authReady = "true";

    logoutButton.addEventListener(
      "click",
      handleLogout
    );
  }

  const resendButton = firstElement(
    "resendVerificationButton",
    "resendEmailButton"
  );

  if (
    resendButton &&
    resendButton.dataset.authReady !== "true"
  ) {
    resendButton.dataset.authReady = "true";

    resendButton.addEventListener("click", async () => {
      setButtonLoading(
        resendButton,
        true,
        "পাঠানো হচ্ছে..."
      );

      try {
        await resendVerificationEmail();

        setAuthMessage(
          "Verification Email আবার পাঠানো হয়েছে।",
          "success"
        );

      } catch (error) {
        setAuthMessage(
          getAuthErrorMessage(error),
          "error"
        );

      } finally {
        setButtonLoading(resendButton, false);
      }
    });
  }

  const checkButton = firstElement(
    "checkVerificationButton",
    "verifyEmailButton"
  );

  if (
    checkButton &&
    checkButton.dataset.authReady !== "true"
  ) {
    checkButton.dataset.authReady = "true";

    checkButton.addEventListener("click", async () => {
      try {
        const result = await checkEmailVerification();

        if (result.verified) {
          setAuthMessage(
            "আপনার ইমেইল যাচাই সম্পন্ন হয়েছে।",
            "success"
          );
        } else {
          setAuthMessage(
            "এখনো ইমেইল যাচাই হয়নি। Gmail-এর Link খুলুন।",
            "warning"
          );
        }

      } catch (error) {
        setAuthMessage(
          getAuthErrorMessage(error),
          "error"
        );
      }
    });
  }
}


// ============================================================
// 21. AUTH STATE LISTENER
// ============================================================

function initializeAuthStateListener() {
  if (window.AYNA_FIREBASE_BRIDGE?.waitForAuth) {
    window.AYNA_FIREBASE_BRIDGE.waitForAuth()
      .then((user) => {
        updateAuthUI(user);
      })
      .catch((error) => {
        console.error(
          "AYNA BOOK: Auth state initialization error:",
          error
        );
      });
  }

  window.addEventListener(
    "ayna:authstate",
    (event) => {
      updateAuthUI(event.detail?.user || null);
    }
  );
}


// ============================================================
// 22. GLOBAL AUTH API
// ============================================================

const AYNA_AUTH = Object.freeze({

  register: registerUser,

  login: loginUser,

  logout: logoutUser,

  resetPassword: resetUserPassword,

  resendVerification: resendVerificationEmail,

  checkEmailVerification,

  getCurrentUser: () => auth.currentUser || null,

  isAuthenticated: () => Boolean(auth.currentUser),

  isEmailVerified: () =>
    Boolean(auth.currentUser?.emailVerified),

  getConfig: () => AYNA_AUTH_CONFIG

});


// ============================================================
// 23. GLOBAL EXPORT
// ============================================================

window.AYNA_AUTH = AYNA_AUTH;


// ============================================================
// 24. INITIALIZE AUTH SYSTEM
// ============================================================

function initializeAynaAuth() {
  initializeAuthForms();

  initializePasswordVisibility();

  initializeProfilePhoto();

  initializeAuthStateListener();

  console.info(
    "🌐 AYNA BOOK ★ Authentication System Ready."
  );
}


if (document.readyState === "loading") {
  document.addEventListener(
    "DOMContentLoaded",
    initializeAynaAuth,
    { once: true }
  );
} else {
  initializeAynaAuth();
}


// ============================================================
// 25. MODULE EXPORTS
// ============================================================

export {
  AYNA_AUTH,
  AYNA_AUTH_CONFIG,
  registerUser,
  loginUser,
  logoutUser,
  resetUserPassword,
  resendVerificationEmail,
  checkEmailVerification,
  getAuthErrorMessage
};

console.info(
  "AYNA BOOK ★ auth.js loaded successfully."
);
