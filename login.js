// ============================================================
// AYNA BOOK ★
// LOGIN SYSTEM
// File: login.js
// Firebase SDK: 13.4.0
// ============================================================

import {
  signInWithEmailAndPassword,
  sendPasswordResetEmail,
  onAuthStateChanged,
  reload
} from "https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js";

import {
  auth
} from "./firebase-init.js";


// ============================================================
// DOM
// ============================================================

const $ = (id) => document.getElementById(id);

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


// ============================================================
// MESSAGE
// ============================================================

function showMessage(
  element,
  message,
  type = "info"
) {

  if (!element) return;

  element.textContent = message;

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
// LOGIN LOADING
// ============================================================

function setLoginLoading(loading) {

  if (!loginButton) return;

  loginButton.disabled =
    loading;

  if (loading) {

    loginButton.innerHTML =
      `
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
// RESET LOADING
// ============================================================

function setResetLoading(loading) {

  if (!resetPasswordButton) return;

  resetPasswordButton.disabled =
    loading;

  resetPasswordButton.textContent =
    loading
      ? "রিসেট লিংক পাঠানো হচ্ছে..."
      : "পাসওয়ার্ড রিসেট লিংক পাঠান";
}


// ============================================================
// EMAIL
// ============================================================

function isValidEmail(email) {

  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/
    .test(email);

}


// ============================================================
// FIREBASE ERROR
// ============================================================

function getFirebaseErrorMessage(error) {

  const code =
    error?.code || "";

  console.error(
    "Firebase error:",
    code,
    error
  );


  switch (code) {

    case "auth/invalid-email":
      return "ইমেইল ঠিকানাটি সঠিক নয়।";


    case "auth/user-not-found":
      return "এই ইমেইল দিয়ে কোনো AYNA BOOK অ্যাকাউন্ট পাওয়া যায়নি।";


    case "auth/wrong-password":
      return "পাসওয়ার্ড সঠিক নয়।";


    case "auth/invalid-credential":
      return "ইমেইল অথবা পাসওয়ার্ড সঠিক নয়।";


    case "auth/api-key-not-valid":
    case "auth/invalid-api-key":
      return "Firebase API Key সঠিক নয়। firebase configuration পরীক্ষা করুন।";


    case "auth/network-request-failed":
      return "ইন্টারনেট সংযোগ পরীক্ষা করুন।";


    case "auth/too-many-requests":
      return "অনেকবার চেষ্টা করা হয়েছে। কিছুক্ষণ পরে আবার চেষ্টা করুন।";


    case "auth/user-disabled":
      return "এই অ্যাকাউন্টটি নিষ্ক্রিয় করা হয়েছে।";


    case "auth/operation-not-allowed":
      return "Firebase Console-এ Email/Password Authentication চালু করুন।";


    case "auth/unauthorized-domain":
      return "GitHub Pages domain Firebase Authentication-এ অনুমোদিত নয়।";


    case "auth/weak-password":
      return "পাসওয়ার্ডটি আরও শক্তিশালী করুন।";


    default:

      return (
        "Login করা যায়নি। আবার চেষ্টা করুন।" +
        (
          code
            ? "\nError: " + code
            : ""
        )
      );
  }
}


// ============================================================
// EXISTING SESSION
// ============================================================

async function checkExistingUser() {

  if (!auth) return;

  const user =
    auth.currentUser;

  if (!user) return;


  try {

    await reload(user);

    const currentUser =
      auth.currentUser;

    if (!currentUser) return;


    if (!currentUser.emailVerified) {

      window.location.replace(
        "./verify-email.html"
      );

      return;
    }


    /*
      Existing verified session
      থাকলে profile.html
    */

    window.location.replace(
      "./profile.html"
    );

  } catch (error) {

    console.warn(
      "Existing session check:",
      error
    );
  }
}


// ============================================================
// LOGIN
// ============================================================

async function handleLogin() {

  clearMessage(
    loginMessage
  );


  const email =
    String(
      loginEmail?.value || ""
    )
    .trim()
    .toLowerCase();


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
  // FIREBASE
  // ----------------------------------------------------------

  if (!auth) {

    showMessage(
      loginMessage,
      "Firebase Authentication প্রস্তুত নয়।",
      "error"
    );

    return;
  }


  // ----------------------------------------------------------
  // LOGIN
  // ----------------------------------------------------------

  setLoginLoading(true);


  try {

    const result =
      await signInWithEmailAndPassword(
        auth,
        email,
        password
      );


    let user =
      result.user;


    // --------------------------------------------------------
    // Reload
    // --------------------------------------------------------

    try {

      await reload(user);

      user =
        auth.currentUser || user;

    } catch (reloadError) {

      console.warn(
        "Reload warning:",
        reloadError
      );
    }


    // --------------------------------------------------------
    // EMAIL VERIFY
    // --------------------------------------------------------

    if (!user.emailVerified) {

      showMessage(
        loginMessage,
        "Login সফল হয়েছে।\n" +
        "আপনার Gmail এখনো Verify করা হয়নি।\n" +
        "Verification সম্পন্ন করুন।",
        "info"
      );


      setTimeout(
        () => {

          window.location.replace(
            "./verify-email.html"
          );

        },
        900
      );

      return;
    }


    // --------------------------------------------------------
    // SUCCESS
    // --------------------------------------------------------

    showMessage(
      loginMessage,
      "✅ Login সফল হয়েছে।\nAYNA BOOK খুলছে...",
      "success"
    );


    setTimeout(
      () => {

        window.location.replace(
          "./profile.html"
        );

      },
      500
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

  clearMessage(
    resetMessage
  );


  const email =
    String(
      resetEmail?.value || ""
    )
    .trim()
    .toLowerCase();


  if (!email) {

    showMessage(
      resetMessage,
      "Password Reset-এর জন্য আপনার Gmail লিখুন।",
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
      "✅ Password Reset Link আপনার Gmail-এ পাঠানো হয়েছে।\n" +
      "Inbox এবং Spam/Junk folder পরীক্ষা করুন।",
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
// FORGOT LINK
// ============================================================

function setupForgotLink() {

  if (!forgotPasswordLink) return;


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
// ENTER KEY
// ============================================================

function setupKeyboard() {

  if (loginPassword) {

    loginPassword.addEventListener(
      "keydown",
      (event) => {

        if (event.key === "Enter") {

          event.preventDefault();

          handleLogin();
        }
      }
    );
  }


  if (resetEmail) {

    resetEmail.addEventListener(
      "keydown",
      (event) => {

        if (event.key === "Enter") {

          event.preventDefault();

          handlePasswordReset();
        }
      }
    );
  }
}


// ============================================================
// AI VOICE
// ============================================================

function setupAI() {

  const listen =
    document.getElementById(
      "aiListenButton"
    );

  const more =
    document.getElementById(
      "aiMoreButton"
    );

  const message =
    document.getElementById(
      "aiMessage"
    );


  if (listen && message) {

    listen.addEventListener(
      "click",
      () => {

        if (
          !("speechSynthesis" in window)
        ) {

          message.textContent =
            "আপনার ফোনে Voice Assistant সমর্থিত নয়।";

          return;
        }


        speechSynthesis.cancel();


        const speech =
          new SpeechSynthesisUtterance(
            message.textContent
          );


        speech.lang =
          "bn-BD";

        speech.rate =
          0.9;

        speech.pitch =
          1;


        speechSynthesis.speak(
          speech
        );
      }
    );
  }


  if (more && message) {

    more.addEventListener(
      "click",
      () => {

        message.textContent =
          "আপনার Gmail এবং পাসওয়ার্ড সঠিকভাবে দিন। " +
          "পাসওয়ার্ড ভুলে গেলে Password Reset ব্যবহার করুন। " +
          "নতুন সদস্য হলে রেজিস্ট্রেশন করুন।";
      }
    );
  }
}


// ============================================================
// AUTH OBSERVER
// ============================================================

function setupAuthObserver() {

  if (!auth) return;


  onAuthStateChanged(
    auth,
    async (user) => {

      if (!user) return;


      /*
        এখানে Login button চাপার আগেই redirect করা হবে না।
        শুধু Firebase session change হলে পরীক্ষা করা হবে।
      */

      try {

        await reload(user);

        const currentUser =
          auth.currentUser;

        if (!currentUser) return;


        /*
          Login page-এ থাকা অবস্থায় verified session
          থাকলে profile-এ পাঠানো হবে।
        */

        if (
          currentUser.emailVerified &&
          !loginButton?.disabled
        ) {

          window.location.replace(
            "./profile.html"
          );
        }

      } catch (error) {

        console.warn(
          "Auth observer:",
          error
        );
      }
    }
  );
}


// ============================================================
// START
// ============================================================

function start() {

  console.log(
    "AYNA BOOK Login starting..."
  );


  // Login button
  if (loginButton) {

    loginButton.addEventListener(
      "click",
      handleLogin
    );
  }


  // Password reset
  if (resetPasswordButton) {

    resetPasswordButton.addEventListener(
      "click",
      handlePasswordReset
    );
  }


  setupPasswordToggle();

  setupForgotLink();

  setupKeyboard();

  setupAI();

  setupAuthObserver();


  /*
    Existing Firebase session
    check করা হবে একটু পরে।
  */

  setTimeout(
    checkExistingUser,
    300
  );


  console.log(
    "AYNA BOOK Login ready."
  );
}


// ============================================================
// RUN
// ============================================================

start();