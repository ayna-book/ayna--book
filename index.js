
import { auth } from "./firebase.js";

import {
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  updateProfile,
  sendPasswordResetEmail,
  onAuthStateChanged
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";

// =====================================
// AYNA BOOK AUTHENTICATION SYSTEM
// =====================================

const $ = id => document.getElementById(id);

const form = $("authForm");
const emailInput = $("email");
const passwordInput = $("password");
const confirmPasswordInput = $("confirmPassword");

const confirmField = $("confirmField");
const passwordWarning = $("passwordWarning");

const loginTab = $("loginTab");
const registerTab = $("registerTab");

const submitBtn = $("submitBtn");
const forgotBtn = $("forgotBtn");
const message = $("message");

let mode = "login";
let submitting = false;
let authInitialized = false;

// =====================================
// MESSAGE
// =====================================

function showMessage(text, type = "") {
  message.textContent = text;
  message.className = type;
}

// =====================================
// DASHBOARD REDIRECT
// =====================================

function goDashboard() {
  window.location.replace("./dashboard.html");
}

// =====================================
// BUTTON LOADING
// =====================================

function setBusy(value) {
  submitting = value;

  submitBtn.disabled = value;
  loginTab.disabled = value;
  registerTab.disabled = value;

  if (value) {
    submitBtn.textContent = "অপেক্ষা করুন...";
  } else {
    submitBtn.textContent =
      mode === "login" ? "Login" : "Create Account";
  }
}

// =====================================
// LOGIN / REGISTRATION MODE
// =====================================

function setMode(newMode) {
  mode = newMode;

  loginTab.classList.toggle("active", mode === "login");
  registerTab.classList.toggle("active", mode === "register");

  submitBtn.textContent =
    mode === "login" ? "Login" : "Create Account";

  confirmField.classList.toggle(
    "hidden",
    mode !== "register"
  );

  forgotBtn.classList.toggle(
    "hidden",
    mode !== "login"
  );

  passwordInput.autocomplete =
    mode === "login"
      ? "current-password"
      : "new-password";

  confirmPasswordInput.required =
    mode === "register";

  passwordWarning.classList.add("hidden");

  showMessage("");
}

// =====================================
// TAB EVENTS
// =====================================

loginTab.addEventListener("click", () => {
  if (!submitting) setMode("login");
});

registerTab.addEventListener("click", () => {
  if (!submitting) setMode("register");
});

// =====================================
// PASSWORD SHOW / HIDE
// =====================================

document.querySelectorAll(".eye").forEach(button => {
  button.addEventListener("click", () => {
    const input = $(button.dataset.target);

    const visible = input.type === "password";

    input.type = visible ? "text" : "password";

    button.textContent = visible ? "🙈" : "👁️";

    button.setAttribute(
      "aria-label",
      visible ? "Hide password" : "Show password"
    );
  });
});

// =====================================
// PASSWORD MATCHING
// =====================================

function checkPasswordMatch() {
  const mismatch =
    mode === "register" &&
    confirmPasswordInput.value.length > 0 &&
    passwordInput.value !== confirmPasswordInput.value;

  passwordWarning.classList.toggle(
    "hidden",
    !mismatch
  );

  return !mismatch;
}

confirmPasswordInput.addEventListener(
  "input",
  checkPasswordMatch
);

passwordInput.addEventListener(
  "input",
  checkPasswordMatch
);

// =====================================
// FIREBASE AUTH STATE
// =====================================

onAuthStateChanged(
  auth,
  user => {
    authInitialized = true;

    if (user && !submitting) {
      goDashboard();
    }
  },
  error => {
    console.error("Authentication State Error:", error);

    showMessage(
      "লগইন অবস্থা যাচাই করা যায়নি। আবার চেষ্টা করুন।",
      "error"
    );
  }
);

// =====================================
// FIREBASE ERROR MESSAGES
// =====================================

const errors = {
  "auth/invalid-email":
    "Email Address সঠিক নয়।",

  "auth/invalid-credential":
    "Email অথবা Password সঠিক নয়।",

  "auth/user-not-found":
    "এই Email দিয়ে অ্যাকাউন্ট পাওয়া যায়নি।",

  "auth/wrong-password":
    "Password সঠিক নয়।",

  "auth/email-already-in-use":
    "এই Email দিয়ে আগে অ্যাকাউন্ট খোলা হয়েছে।",

  "auth/weak-password":
    "আরও শক্তিশালী Password দিন।",

  "auth/network-request-failed":
    "ইন্টারনেট সংযোগ পরীক্ষা করুন।",

  "auth/operation-not-allowed":
    "Firebase-এ Email/Password Login চালু করুন।",

  "auth/api-key-not-valid":
    "Firebase API Key পরীক্ষা করুন।",

  "auth/too-many-requests":
    "অনেকবার চেষ্টা হয়েছে। কিছুক্ষণ পরে চেষ্টা করুন।"
};

// =====================================
// LOGIN / REGISTRATION
// =====================================

form.addEventListener("submit", async event => {
  event.preventDefault();

  if (submitting) return;

  if (!authInitialized) {
    showMessage(
      "Firebase সংযোগ যাচাই হচ্ছে। একটু অপেক্ষা করুন।",
      "info"
    );
    return;
  }

  const email = emailInput.value.trim();
  const password = passwordInput.value;
  const confirmPassword = confirmPasswordInput.value;

  if (password.length < 6) {
    showMessage(
      "Password কমপক্ষে ৬ অক্ষরের হতে হবে।",
      "error"
    );
    return;
  }

  if (mode === "register") {
    if (password !== confirmPassword) {
      passwordWarning.classList.remove("hidden");

      showMessage(
        "দুটি Password একই হতে হবে।",
        "error"
      );
      return;
    }
  }

  setBusy(true);

  try {
    if (mode === "login") {
      await signInWithEmailAndPassword(
        auth,
        email,
        password
      );
    } else {
      const result = await createUserWithEmailAndPassword(
        auth,
        email,
        password
      );

      const displayName = email
        .split("@")[0]
        .slice(0, 80);

      try {
        await updateProfile(result.user, {
          displayName
        });
      } catch (profileError) {
        console.warn(
          "Profile Update Warning:",
          profileError
        );
      }
    }

    showMessage(
      "সফল হয়েছে! AYNA BOOK খুলছে...",
      "success"
    );

    goDashboard();

  } catch (error) {
    console.error("Authentication Error:", error);

    showMessage(
      errors[error.code] ||
      "সমস্যা হয়েছে। আবার চেষ্টা করুন।",
      "error"
    );

  } finally {
    setBusy(false);
  }
});

// =====================================
// FORGOT PASSWORD
// =====================================

forgotBtn.addEventListener("click", async () => {
  if (submitting) return;

  const email = emailInput.value.trim();

  if (!email) {
    showMessage(
      "Password Reset করার আগে Email Address লিখুন।",
      "error"
    );

    emailInput.focus();
    return;
  }

  if (!emailInput.checkValidity()) {
    showMessage(
      "সঠিক Email Address লিখুন।",
      "error"
    );
    return;
  }

  forgotBtn.disabled = true;

  showMessage(
    "Password Reset Email পাঠানো হচ্ছে...",
    "info"
  );

  try {
    await sendPasswordResetEmail(auth, email);

    showMessage(
      "যদি এই Email দিয়ে অ্যাকাউন্ট থাকে, Reset নির্দেশনা পাঠানো হয়েছে।",
      "success"
    );

  } catch (error) {
    console.error("Password Reset Error:", error);

    showMessage(
      errors[error.code] ||
      "Reset Email পাঠানো যায়নি।",
      "error"
    );

  } finally {
    forgotBtn.disabled = false;
  }
});

// =====================================
// INITIALIZE
// =====================================

setMode("login");
