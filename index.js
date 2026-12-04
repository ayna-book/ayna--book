
/* =========================================================
   AYNA BOOK
   Main Application Controller
   File: index.js
   ========================================================= */

/* =========================
   1. FIREBASE IMPORTS
========================= */

import { auth } from "./firebase.js";

import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  sendPasswordResetEmail,
  onAuthStateChanged,
  updateProfile,
  signOut
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";


/* =========================
   2. ELEMENT SELECTOR
========================= */

const $ = (id) => document.getElementById(id);


/* =========================
   3. APPLICATION ELEMENTS
========================= */

const elements = {
  connectionStatus: $("connectionStatus"),

  authSection: $("authSection"),
  dashboardSection: $("dashboardSection"),

  loginForm: $("loginForm"),
  signupForm: $("signupForm"),
  forgotForm: $("forgotForm"),

  showLogin: $("showLogin"),
  showSignup: $("showSignup"),

  loginEmail: $("loginEmail"),
  loginPassword: $("loginPassword"),

  signupName: $("signupName"),
  signupEmail: $("signupEmail"),
  signupPassword: $("signupPassword"),

  forgotEmail: $("forgotEmail"),

  forgotPassword: $("forgotPassword"),
  backToLogin: $("backToLogin"),

  authMessage: $("authMessage"),

  userName: $("userName"),
  userEmail: $("userEmail"),

  logoutButton: $("logoutButton"),

  currentYear: $("currentYear")
};


/* =========================
   4. APPLICATION STATE
========================= */

let isProcessing = false;
let currentUser = null;


/* =========================
   5. INITIAL SETTINGS
========================= */

if (elements.currentYear) {
  elements.currentYear.textContent = new Date().getFullYear();
}


/* =========================
   6. STATUS MESSAGE
========================= */

function showMessage(message, type = "info") {

  if (!elements.authMessage) return;

  elements.authMessage.textContent = message;

  elements.authMessage.className = `message ${type}`;

  elements.authMessage.setAttribute("role", "status");
}


function clearMessage() {

  if (!elements.authMessage) return;

  elements.authMessage.textContent = "";
  elements.authMessage.className = "";

}


/* =========================
   7. CONNECTION STATUS
========================= */

function setConnectionStatus(message, type = "info") {

  if (!elements.connectionStatus) return;

  elements.connectionStatus.textContent = message;

  elements.connectionStatus.dataset.status = type;

}


/* =========================
   8. FIREBASE ERROR HANDLER
========================= */

function getErrorMessage(error) {

  const messages = {

    "auth/email-already-in-use":
      "এই ইমেইলে আগে থেকেই অ্যাকাউন্ট রয়েছে।",

    "auth/invalid-email":
      "সঠিক ইমেইল ঠিকানা লিখুন।",

    "auth/weak-password":
      "পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের হতে হবে।",

    "auth/user-not-found":
      "এই ইমেইলে কোনো অ্যাকাউন্ট পাওয়া যায়নি।",

    "auth/wrong-password":
      "পাসওয়ার্ড সঠিক নয়।",

    "auth/invalid-credential":
      "ইমেইল অথবা পাসওয়ার্ড সঠিক নয়।",

    "auth/too-many-requests":
      "অনেকবার চেষ্টা করা হয়েছে। কিছুক্ষণ পরে আবার চেষ্টা করুন।",

    "auth/network-request-failed":
      "ইন্টারনেট সংযোগ পরীক্ষা করুন।",

    "auth/operation-not-allowed":
      "Firebase Console থেকে Email/Password Login চালু করুন।",

    "auth/invalid-api-key":
      "Firebase API Key সঠিক নয়। firebase.js পরীক্ষা করুন।",

    "auth/configuration-not-found":
      "Firebase Authentication configuration পাওয়া যায়নি।",

    "auth/user-disabled":
      "এই অ্যাকাউন্টটি নিষ্ক্রিয় করা হয়েছে।"

  };

  return messages[error?.code] ||
    error?.message ||
    "দুঃখিত, কাজটি সম্পন্ন করা যায়নি। আবার চেষ্টা করুন।";

}


/* =========================
   9. BUTTON LOADING SYSTEM
========================= */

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
    }

    delete button.dataset.originalText;

  }

}


/* =========================
   10. AUTH PANEL CONTROL
========================= */

function showAuthPanel(panel) {

  if (elements.loginForm) {
    elements.loginForm.hidden = panel !== "login";
  }

  if (elements.signupForm) {
    elements.signupForm.hidden = panel !== "signup";
  }

  if (elements.forgotForm) {
    elements.forgotForm.hidden = panel !== "forgot";
  }

  elements.showLogin?.classList.toggle(
    "active",
    panel === "login"
  );

  elements.showSignup?.classList.toggle(
    "active",
    panel === "signup"
  );

  clearMessage();

}


/* =========================
   11. LOGIN TAB
========================= */

elements.showLogin?.addEventListener("click", () => {

  showAuthPanel("login");

});


/* =========================
   12. SIGNUP TAB
========================= */

elements.showSignup?.addEventListener("click", () => {

  showAuthPanel("signup");

});


/* =========================
   13. FORGOT PASSWORD PANEL
========================= */

elements.forgotPassword?.addEventListener("click", () => {

  if (elements.loginEmail && elements.forgotEmail) {

    elements.forgotEmail.value =
      elements.loginEmail.value.trim();

  }

  showAuthPanel("forgot");

});


/* =========================
   14. BACK TO LOGIN
========================= */

elements.backToLogin?.addEventListener("click", () => {

  showAuthPanel("login");

});


/* =========================
   15. CREATE ACCOUNT
========================= */

elements.signupForm?.addEventListener("submit", async (event) => {

  event.preventDefault();

  if (isProcessing) return;

  const name = elements.signupName?.value.trim() || "";

  const email =
    elements.signupEmail?.value.trim().toLowerCase() || "";

  const password =
    elements.signupPassword?.value || "";

  if (name.length < 2) {

    showMessage(
      "আপনার সম্পূর্ণ নাম লিখুন।",
      "error"
    );

    return;

  }

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {

    showMessage(
      "সঠিক ইমেইল ঠিকানা লিখুন।",
      "error"
    );

    return;

  }

  if (password.length < 6) {

    showMessage(
      "পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের হতে হবে।",
      "error"
    );

    return;

  }

  isProcessing = true;

  const button =
    elements.signupForm.querySelector('button[type="submit"]');

  setButtonLoading(
    button,
    true,
    "অ্যাকাউন্ট তৈরি হচ্ছে..."
  );

  showMessage(
    "আপনার অ্যাকাউন্ট তৈরি করা হচ্ছে...",
    "info"
  );

  try {

    const credential =
      await createUserWithEmailAndPassword(
        auth,
        email,
        password
      );

    await updateProfile(credential.user, {
      displayName: name
    });

    await credential.user.reload();

    currentUser = auth.currentUser;

    elements.signupForm.reset();

    showMessage(
      "অ্যাকাউন্ট সফলভাবে তৈরি হয়েছে।",
      "success"
    );

    renderDashboard(currentUser);

  } catch (error) {

    console.error("AYNA BOOK Signup Error:", error);

    showMessage(
      getErrorMessage(error),
      "error"
    );

  } finally {

    isProcessing = false;

    setButtonLoading(button, false);

  }

});


/* =========================
   16. USER LOGIN
========================= */

elements.loginForm?.addEventListener("submit", async (event) => {

  event.preventDefault();

  if (isProcessing) return;

  const email =
    elements.loginEmail?.value.trim().toLowerCase() || "";

  const password =
    elements.loginPassword?.value || "";

  if (!email || !password) {

    showMessage(
      "ইমেইল ও পাসওয়ার্ড লিখুন।",
      "error"
    );

    return;

  }

  isProcessing = true;

  const button =
    elements.loginForm.querySelector('button[type="submit"]');

  setButtonLoading(
    button,
    true,
    "লগইন হচ্ছে..."
  );

  showMessage(
    "আপনার অ্যাকাউন্ট যাচাই করা হচ্ছে...",
    "info"
  );

  try {

    const credential =
      await signInWithEmailAndPassword(
        auth,
        email,
        password
      );

    currentUser = credential.user;

    elements.loginForm.reset();

    showMessage(
      "লগইন সফল হয়েছে।",
      "success"
    );

    renderDashboard(currentUser);

  } catch (error) {

    console.error("AYNA BOOK Login Error:", error);

    showMessage(
      getErrorMessage(error),
      "error"
    );

  } finally {

    isProcessing = false;

    setButtonLoading(button, false);

  }

});


/* =========================
   17. FORGOT PASSWORD
========================= */

elements.forgotForm?.addEventListener("submit", async (event) => {

  event.preventDefault();

  if (isProcessing) return;

  const email =
    elements.forgotEmail?.value.trim().toLowerCase() || "";

  if (!email) {

    showMessage(
      "আপনার ইমেইল ঠিকানা লিখুন।",
      "error"
    );

    return;

  }

  isProcessing = true;

  const button =
    elements.forgotForm.querySelector('button[type="submit"]');

  setButtonLoading(
    button,
    true,
    "লিংক পাঠানো হচ্ছে..."
  );

  try {

    await sendPasswordResetEmail(auth, email);

    showMessage(
      "পাসওয়ার্ড রিসেট লিংক আপনার ইমেইলে পাঠানো হয়েছে।",
      "success"
    );

  } catch (error) {

    console.error("Password Reset Error:", error);

    showMessage(
      getErrorMessage(error),
      "error"
    );

  } finally {

    isProcessing = false;

    setButtonLoading(button, false);

  }

});


/* =========================
   18. SHOW DASHBOARD
========================= */

function renderDashboard(user) {

  if (!user) return;

  currentUser = user;

  if (elements.authSection) {
    elements.authSection.hidden = true;
  }

  if (elements.dashboardSection) {
    elements.dashboardSection.hidden = false;
  }

  if (elements.userName) {

    elements.userName.textContent =
      user.displayName || "AYNA BOOK User";

  }

  if (elements.userEmail) {

    elements.userEmail.textContent =
      user.email || "";

  }

  setConnectionStatus(
    "Firebase Connected",
    "success"
  );

  window.scrollTo({
    top: 0,
    behavior: "smooth"
  });

}


/* =========================
   19. SHOW AUTHENTICATION
========================= */

function renderLogin() {

  currentUser = null;

  if (elements.authSection) {
    elements.authSection.hidden = false;
  }

  if (elements.dashboardSection) {
    elements.dashboardSection.hidden = true;
  }

  showAuthPanel("login");

  setConnectionStatus(
    "Connected",
    "success"
  );

}


/* =========================
   20. USER LOGOUT
========================= */

elements.logoutButton?.addEventListener("click", async () => {

  if (isProcessing) return;

  isProcessing = true;

  setButtonLoading(
    elements.logoutButton,
    true,
    "Logout হচ্ছে..."
  );

  try {

    await signOut(auth);

    currentUser = null;

    renderLogin();

    showMessage(
      "আপনি সফলভাবে Logout করেছেন।",
      "success"
    );

  } catch (error) {

    console.error("AYNA BOOK Logout Error:", error);

    showMessage(
      getErrorMessage(error),
      "error"
    );

  } finally {

    isProcessing = false;

    setButtonLoading(
      elements.logoutButton,
      false
    );

  }

});


/* =========================
   21. FIREBASE AUTH STATE
========================= */

setConnectionStatus(
  "Connecting to Firebase...",
  "info"
);

onAuthStateChanged(
  auth,

  (user) => {

    if (user) {

      currentUser = user;

      renderDashboard(user);

    } else {

      currentUser = null;

      renderLogin();

    }

  },

  (error) => {

    console.error(
      "Firebase Authentication Listener Error:",
      error
    );

    setConnectionStatus(
      "Authentication Error",
      "error"
    );

    showMessage(
      getErrorMessage(error),
      "error"
    );

  }

);


/* =========================
   22. INTERNET CONNECTION
========================= */

window.addEventListener("online", () => {

  setConnectionStatus(
    "Internet Connected",
    "success"
  );

});


window.addEventListener("offline", () => {

  setConnectionStatus(
    "Internet Disconnected",
    "error"
  );

});


/* =========================
   23. INITIAL APPLICATION
========================= */

document.addEventListener("DOMContentLoaded", () => {

  if (elements.currentYear) {

    elements.currentYear.textContent =
      new Date().getFullYear();

  }

  if (elements.authSection && elements.dashboardSection) {

    // Firebase Auth listener controls the visible section.

    elements.authSection.hidden = false;

    elements.dashboardSection.hidden = true;

  }

});


/* =========================
   24. AYNA BOOK READY
========================= */

console.info(
  "AYNA BOOK Application Controller Loaded Successfully."
);
