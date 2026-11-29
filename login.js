
import { auth } from "./firebase-init.js";

import {
  signInWithEmailAndPassword,
  sendPasswordResetEmail,
  onAuthStateChanged,
  reload
} from "https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js";

const $ = (id) => document.getElementById(id);

const loginForm = $("loginForm");
const loginEmail = $("loginEmail");
const loginPassword = $("loginPassword");
const loginButton = $("loginButton");
const loginMessage = $("loginMessage");

const resetEmail = $("resetEmail");
const resetButton = $("resetPasswordButton");
const resetMessage = $("resetMessage");

let loginInProgress = false;

function showMessage(element, message, type = "info") {
  if (!element) return;
  element.textContent = message;
  element.className = "message show " + type;
}

function clearMessage(element) {
  if (!element) return;
  element.textContent = "";
  element.className = "message";
}

function validEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

function setLoginLoading(loading) {
  if (!loginButton) return;
  loginButton.disabled = loading;
  loginButton.textContent = loading ? "লগইন হচ্ছে..." : "লগইন";
}

function setResetLoading(loading) {
  if (!resetButton) return;
  resetButton.disabled = loading;
  resetButton.textContent = loading
    ? "রিসেট লিংক পাঠানো হচ্ছে..."
    : "পাসওয়ার্ড রিসেট লিংক পাঠান";
}

function firebaseError(error) {
  const code = error?.code || "";

  const messages = {
    "auth/invalid-email": "ইমেইল ঠিকানাটি সঠিক নয়।",
    "auth/user-not-found": "এই ইমেইলে কোনো অ্যাকাউন্ট পাওয়া যায়নি।",
    "auth/wrong-password": "পাসওয়ার্ড সঠিক নয়।",
    "auth/invalid-credential": "ইমেইল অথবা পাসওয়ার্ড সঠিক নয়।",
    "auth/invalid-api-key": "Firebase API Key সঠিক নয়।",
    "auth/api-key-not-valid": "Firebase API Key সঠিক নয়।",
    "auth/network-request-failed": "ইন্টারনেট সংযোগ পরীক্ষা করুন।",
    "auth/too-many-requests": "অনেকবার চেষ্টা হয়েছে। কিছুক্ষণ পরে চেষ্টা করুন।",
    "auth/user-disabled": "এই অ্যাকাউন্টটি নিষ্ক্রিয় করা হয়েছে।",
    "auth/operation-not-allowed": "Firebase Console-এ Email/Password চালু করুন।",
    "auth/unauthorized-domain": "Firebase Authentication-এ এই ডোমেইন অনুমোদন করুন।"
  };

  return messages[code] || ("লগইন করা যায়নি। Error: " + code);
}

async function handleLogin() {
  if (loginInProgress) return;

  clearMessage(loginMessage);

  const email = (loginEmail?.value || "").trim().toLowerCase();
  const password = loginPassword?.value || "";

  if (!email) {
    showMessage(loginMessage, "আপনার Gmail ঠিকানা লিখুন।", "error");
    loginEmail?.focus();
    return;
  }

  if (!validEmail(email)) {
    showMessage(loginMessage, "সঠিক ইমেইল ঠিকানা লিখুন।", "error");
    loginEmail?.focus();
    return;
  }

  if (!password) {
    showMessage(loginMessage, "আপনার পাসওয়ার্ড লিখুন।", "error");
    loginPassword?.focus();
    return;
  }

  if (!auth) {
    showMessage(loginMessage, "Firebase Authentication পাওয়া যায়নি। firebase-init.js পরীক্ষা করুন।", "error");
    return;
  }

  loginInProgress = true;
  setLoginLoading(true);

  try {
    const credential = await signInWithEmailAndPassword(auth, email, password);
    let user = credential.user;

    await reload(user);
    user = auth.currentUser || user;

    if (!user.emailVerified) {
      showMessage(
        loginMessage,
        "লগইন সফল হয়েছে, কিন্তু আপনার ইমেইল Verify করা হয়নি। Verification সম্পন্ন করুন।",
        "info"
      );

      setTimeout(() => {
        window.location.href = "./verify-email.html";
      }, 900);

      return;
    }

    showMessage(loginMessage, "লগইন সফল হয়েছে। AYNA BOOK খুলছে...", "success");

    setTimeout(() => {
      window.location.href = "./profile.html";
    }, 700);

  } catch (error) {
    console.error("AYNA LOGIN ERROR:", error);
    showMessage(loginMessage, firebaseError(error), "error");

  } finally {
    loginInProgress = false;
    setLoginLoading(false);
  }
}

async function handlePasswordReset() {
  clearMessage(resetMessage);

  const email = (resetEmail?.value || "").trim().toLowerCase();

  if (!email) {
    showMessage(resetMessage, "আপনার ইমেইল ঠিকানা লিখুন।", "error");
    resetEmail?.focus();
    return;
  }

  if (!validEmail(email)) {
    showMessage(resetMessage, "সঠিক ইমেইল ঠিকানা লিখুন।", "error");
    resetEmail?.focus();
    return;
  }

  if (!auth) {
    showMessage(resetMessage, "Firebase Authentication পাওয়া যায়নি।", "error");
    return;
  }

  setResetLoading(true);

  try {
    await sendPasswordResetEmail(auth, email);

    showMessage(
      resetMessage,
      "Password Reset Link পাঠানো হয়েছে। Gmail Inbox এবং Spam/Junk পরীক্ষা করুন।",
      "success"
    );

  } catch (error) {
    console.error("PASSWORD RESET ERROR:", error);
    showMessage(resetMessage, firebaseError(error), "error");

  } finally {
    setResetLoading(false);
  }
}

// Form-এর Enter চাপলেও পেজ Reload হবে না।
loginForm?.addEventListener("submit", (event) => {
  event.preventDefault();
  handleLogin();
});

// Login বাটন চাপলে Firebase Login।
loginButton?.addEventListener("click", handleLogin);

// Password Reset।
resetButton?.addEventListener("click", handlePasswordReset);

resetEmail?.addEventListener("keydown", (event) => {
  if (event.key === "Enter") {
    event.preventDefault();
    handlePasswordReset();
  }
});

// আগে থেকেই লগইন করা থাকলে সঠিক পেজে পাঠানো।
onAuthStateChanged(auth, async (user) => {
  if (!user || loginInProgress) return;

  try {
    await reload(user);
    const currentUser = auth.currentUser || user;

    if (currentUser.emailVerified) {
      window.location.replace("./profile.html");
    } else {
      window.location.replace("./verify-email.html");
    }
  } catch (error) {
    console.warn("Auth state check:", error);
  }
});

console.log("AYNA BOOK Login System Ready");
