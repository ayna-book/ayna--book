// ============================================================
// AYNA BOOK ★
// LOGIN SYSTEM
// File: login.js
// Firebase SDK: 13.4.0
// ============================================================

import {
  signInWithEmailAndPassword,
  sendPasswordResetEmail,
  reload
} from "https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js";

import {
  auth
} from "./firebase-init.js";


// ============================================================
// DOM
// ============================================================

const $ = (id) =>
  document.getElementById(id);

const loginForm =
  $("loginForm");

const loginEmail =
  $("loginEmail");

const loginPassword =
  $("loginPassword");

const loginButton =
  $("loginButton");

const loginMessage =
  $("loginMessage");

const resetEmail =
  $("resetEmail");

const resetPasswordButton =
  $("resetPasswordButton");

const resetMessage =
  $("resetMessage");

const toggleLoginPassword =
  $("toggleLoginPassword");

const forgotPasswordLink =
  $("forgotPasswordLink");

const aiListenButton =
  $("aiListenButton");

const aiMoreButton =
  $("aiMoreButton");

const aiMessage =
  $("aiMessage");


// ============================================================
// MESSAGE
// ============================================================

function showMessage(
  element,
  message,
  type = "info"
) {

  if (!element) return;

  element.textContent =
    String(message || "");

  element.className =
    "message show " + type;
}


function clearMessage(element) {

  if (!element) return;

  element.textContent = "";

  element.className =
    "message";
}


// ============================================================
// EMAIL
// ============================================================

function normalizeEmail(value) {

  return String(value || "")
    .trim()
    .toLowerCase();
}


function isValidEmail(email) {

  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/
    .test(email);
}


// ============================================================
// FIREBASE ERROR
// ============================================================

function getFirebaseErrorMessage(error) {

  const code =
    String(error?.code || "");

  console.error(
    "AYNA Firebase Error:",
    code,
    error
  );


  switch (code) {

    case "auth/invalid-email":
      return "ইমেইল ঠিকানাটি সঠিক নয়।";


    case "auth/user-not-found":
      return (
        "এই ইমেইল দিয়ে কোনো AYNA BOOK " +
        "অ্যাকাউন্ট পাওয়া যায়নি।"
      );


    case "auth/wrong-password":
      return "পাসওয়ার্ড সঠিক নয়।";


    case "auth/invalid-credential":
      return (
        "ইমেইল অথবা পাসওয়ার্ড সঠিক নয়।"
      );


    case "auth/invalid-api-key":
      return (
        "Firebase API Key সঠিক নয়।\n" +
        "app.js / firebase-init.js পরীক্ষা করুন।"
      );


    case "auth/api-key-not-valid":
      return (
        "Firebase API Key সঠিক নয়।\n" +
        "Firebase Configuration পরীক্ষা করুন।"
      );


    case "auth/network-request-failed":
      return (
        "ইন্টারনেট সংযোগ পরীক্ষা করুন " +
        "এবং আবার চেষ্টা করুন।"
      );


    case "auth/too-many-requests":
      return (
        "অনেকবার চেষ্টা করা হয়েছে।\n" +
        "কিছুক্ষণ পরে আবার চেষ্টা করুন।"
      );


    case "auth/user-disabled":
      return (
        "এই অ্যাকাউন্টটি বর্তমানে " +
        "নিষ্ক্রিয় করা হয়েছে।"
      );


    case "auth/operation-not-allowed":
      return (
        "Firebase Console-এ Email/Password " +
        "Authentication চালু নেই।"
      );


    case "auth/unauthorized-domain":
      return (
        "এই Website Domain Firebase " +
        "Authentication-এ অনুমোদিত নয়।"
      );


    case "auth/weak-password":
      return "পাসওয়ার্ডটি খুব দুর্বল।";


    default:

      return (
        "Login করা যায়নি। আবার চেষ্টা করুন।" +
        (
          code
            ? `\nError: ${code}`
            : ""
        )
      );
  }
}


// ============================================================
// LOGIN BUTTON
// ============================================================

function setLoginLoading(loading) {

  if (!loginButton) return;

  loginButton.disabled =
    Boolean(loading);


  if (loading) {

    loginButton.innerHTML = `
      লগইন হচ্ছে
      <span class="loading-dots">
        <span></span>
        <span></span>
        <span></span>
      </span>
    `;

  } else {

    loginButton.textContent =
      "লগইন";
  }
}


// ============================================================
// RESET BUTTON
// ============================================================

function setResetLoading(loading) {

  if (!resetPasswordButton) {
    return;
  }

  resetPasswordButton.disabled =
    Boolean(loading);


  resetPasswordButton.textContent =
    loading
      ? "রিসেট লিংক পাঠানো হচ্ছে..."
      : "পাসওয়ার্ড রিসেট লিংক পাঠান";
}


// ============================================================
// LOGIN
// ============================================================

async function handleLogin(event) {

  event.preventDefault();

  event.stopPropagation();


  clearMessage(loginMessage);


  const email =
    normalizeEmail(
      loginEmail?.value
    );

  const password =
    String(
      loginPassword?.value || ""
    );


  // ----------------------------------------------------------
  // EMAIL
  // ----------------------------------------------------------

  if (!email) {

    showMessage(
      loginMessage,
      "আপনার Gmail ঠিকানা লিখুন।",
      "error"
    );

    loginEmail?.focus();

    return;
  }


  if (!isValidEmail(email)) {

    showMessage(
      loginMessage,
      "সঠিক Gmail ঠিকানা লিখুন।",
      "error"
    );

    loginEmail?.focus();

    return;
  }


  // ----------------------------------------------------------
  // PASSWORD
  // ----------------------------------------------------------

  if (!password) {

    showMessage(
      loginMessage,
      "আপনার লগইন পাসওয়ার্ড লিখুন।",
      "error"
    );

    loginPassword?.focus();

    return;
  }


  // ----------------------------------------------------------
  // AUTH CHECK
  // ----------------------------------------------------------

  if (!auth) {

    showMessage(
      loginMessage,
      "Firebase Authentication প্রস্তুত নয়।\n" +
      "firebase-init.js পরীক্ষা করুন।",
      "error"
    );

    return;
  }


  // ----------------------------------------------------------
  // LOGIN
  // ----------------------------------------------------------

  setLoginLoading(true);


  try {

    const credential =
      await signInWithEmailAndPassword(
        auth,
        email,
        password
      );


    let user =
      credential.user;


    // --------------------------------------------------------
    // REFRESH
    // --------------------------------------------------------

    try {

      await reload(user);

      user =
        auth.currentUser || user;

    } catch (reloadError) {

      console.warn(
        "User reload warning:",
        reloadError
      );
    }


    // --------------------------------------------------------
    // EMAIL VERIFICATION
    // --------------------------------------------------------

    if (!user.emailVerified) {

      showMessage(
        loginMessage,
        "Login সফল হয়েছে।\n" +
        "আপনার Gmail এখনো Verify করা হয়নি।\n" +
        "Verification page খোলা হচ্ছে...",
        "info"
      );


      setTimeout(
        () => {

          window.location.replace(
            "./verify-email.html"
          );

        },
        700
      );


      return;
    }


    // --------------------------------------------------------
    // SUCCESS
    // --------------------------------------------------------

    showMessage(
      loginMessage,
      "✅ Login সফল হয়েছে।\n" +
      "AYNA BOOK খুলছে...",
      "success"
    );


    setTimeout(
      () => {

        window.location.replace(
          "./profile.html"
        );

      },
      600
    );


  } catch (error) {

    showMessage(
      loginMessage,
      getFirebaseErrorMessage(error),
      "error"
    );

  } finally {

    setLoginLoading(false);
  }
}


// ============================================================
// PASSWORD RESET
// ============================================================

async function handlePasswordReset() {

  clearMessage(resetMessage);


  const email =
    normalizeEmail(
      resetEmail?.value
    );


  if (!email) {

    showMessage(
      resetMessage,
      "Password Reset-এর জন্য " +
      "আপনার Gmail লিখুন।",
      "error"
    );

    resetEmail?.focus();

    return;
  }


  if (!isValidEmail(email)) {

    showMessage(
      resetMessage,
      "সঠিক Gmail ঠিকানা লিখুন।",
      "error"
    );

    resetEmail?.focus();

    return;
  }


  if (!auth) {

    showMessage(
      resetMessage,
      "Firebase Authentication প্রস্তুত নয়।",
      "error"
    );

    return;
  }


  setResetLoading(true);


  try {

    await sendPasswordResetEmail(
      auth,
      email
    );


    showMessage(
      resetMessage,
      "✅ Password Reset Link পাঠানো হয়েছে।\n" +
      "Gmail Inbox এবং Spam/Junk folder পরীক্ষা করুন।",
      "success"
    );


  } catch (error) {

    showMessage(
      resetMessage,
      getFirebaseErrorMessage(error),
      "error"
    );


  } finally {

    setResetLoading(false);
  }
}


// ============================================================
// PASSWORD SHOW / HIDE
// ============================================================

function setupPasswordToggle() {

  if (
    !toggleLoginPassword ||
    !loginPassword
  ) {
    return;
  }


  toggleLoginPassword.addEventListener(
    "click",
    (event) => {

      event.preventDefault();

      event.stopPropagation();


      const hidden =
        loginPassword.type === "password";


      loginPassword.type =
        hidden
          ? "text"
          : "password";


      toggleLoginPassword.textContent =
        hidden
          ? "লুকান"
          : "দেখুন";
    }
  );
}


// ============================================================
// FORGOT PASSWORD LINK
// ============================================================

function setupForgotLink() {

  if (!forgotPasswordLink) {
    return;
  }


  forgotPasswordLink.addEventListener(
    "click",
    (event) => {

      event.preventDefault();


      const reset =
        document.getElementById("reset");


      if (reset) {

        reset.scrollIntoView({
          behavior: "smooth",
          block: "start"
        });
      }


      setTimeout(
        () => {

          resetEmail?.focus();

        },
        400
      );
    }
  );
}


// ============================================================
// RESET ENTER
// ============================================================

function setupResetKeyboard() {

  if (!resetEmail) {
    return;
  }


  resetEmail.addEventListener(
    "keydown",
    (event) => {

      if (
        event.key === "Enter"
      ) {

        event.preventDefault();

        handlePasswordReset();
      }
    }
  );
}


// ============================================================
// AI VOICE
// ============================================================

function setupAI() {

  if (
    aiListenButton &&
    aiMessage
  ) {

    aiListenButton.addEventListener(
      "click",
      (event) => {

        event.preventDefault();


        if (
          !("speechSynthesis" in window)
        ) {

          aiMessage.textContent =
            "আপনার ডিভাইসে Voice Assistant সমর্থিত নয়।";

          return;
        }


        window.speechSynthesis.cancel();


        const utterance =
          new SpeechSynthesisUtterance(
            aiMessage.textContent
          );


        utterance.lang =
          "bn-BD";

        utterance.rate =
          0.9;

        utterance.pitch =
          1;


        window.speechSynthesis.speak(
          utterance
        );
      }
    );
  }


  if (
    aiMoreButton &&
    aiMessage
  ) {

    aiMoreButton.addEventListener(
      "click",
      (event) => {

        event.preventDefault();


        aiMessage.textContent =
          "Gmail এবং পাসওয়ার্ড সঠিকভাবে দিন। " +
          "পাসওয়ার্ড ভুলে গেলে Password Reset ব্যবহার করুন। " +
          "নতুন সদস্য হলে Registration করুন।";
      }
    );
  }
}


// ============================================================
// CHECK EXISTING AUTH
// ============================================================

async function checkExistingAuth() {

  if (!auth) {
    return;
  }


  const user =
    auth.currentUser;


  if (!user) {
    return;
  }


  try {

    await reload(user);


    const currentUser =
      auth.currentUser;


    if (!currentUser) {
      return;
    }


    if (
      currentUser.emailVerified
    ) {

      window.location.replace(
        "./profile.html"
      );

      return;
    }


    /*
      Unverified user-কে verify page-এ পাঠানো হবে।
    */

    window.location.replace(
      "./verify-email.html"
    );


  } catch (error) {

    console.warn(
      "Existing authentication check:",
      error
    );
  }
}


// ============================================================
// FORM SUBMIT
// ============================================================

function setupLoginForm() {

  if (!loginForm) {

    console.error(
      "loginForm not found."
    );

    return;
  }


  loginForm.addEventListener(
    "submit",
    handleLogin
  );
}


// ============================================================
// START
// ============================================================

async function start() {

  console.log(
    "AYNA BOOK Login starting..."
  );


  /*
    প্রথমে Firebase object আছে কিনা পরীক্ষা।
    authReady ব্যবহার করা হচ্ছে না।
    তাই firebase-init.js-এ authReady না থাকলেও
    login.js ভাঙবে না।
  */

  if (!auth) {

    showMessage(
      loginMessage,
      "Firebase Authentication পাওয়া যায়নি।\n" +
      "firebase-init.js পরীক্ষা করুন।",
      "error"
    );

    return;
  }


  setupPasswordToggle();

  setupForgotLink();

  setupResetKeyboard();

  setupAI();

  setupLoginForm();


  /*
    Existing login check একটু পরে।
    এতে নতুন Login submit-এর সঙ্গে
    অপ্রয়োজনীয় conflict হবে না।
  */

  setTimeout(
    () => {

      checkExistingAuth();

    },
    150
  );


  console.log(
    "AYNA BOOK Login ready."
  );
}


// ============================================================
// RUN
// ============================================================

start();