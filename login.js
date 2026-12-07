
/* ============================================================
   AYNA BOOK ★ MASTER EDITION
   FILE: login.js

   FIREBASE EMAIL / PASSWORD LOGIN
   Firebase SDK: 10.12.2

   FEATURES:
   1. Email and Password Login
   2. Authentication Persistence
   3. Email Verification Check
   4. User Profile Check
   5. Suspended Account Check
   6. Login Activity Record
   7. Safe Error Messages
   ============================================================ */

import {
  auth,
  db,
  authPersistenceReady
} from "./firebase.js";

import {
  signInWithEmailAndPassword,
  setPersistence,
  browserLocalPersistence,
  browserSessionPersistence,
  sendEmailVerification
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";

import {
  ref,
  get,
  update,
  push,
  set,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-database.js";


/* ============================================================
   1. HTML ELEMENTS
   ============================================================ */

const loginForm =
  document.getElementById("loginForm");

const emailInput =
  document.getElementById("loginEmail");

const passwordInput =
  document.getElementById("loginPassword");

const rememberMe =
  document.getElementById("rememberMe");

const loginButton =
  document.getElementById("loginButton");

const messageBox =
  document.getElementById("loginMessage");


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

  if (!loginButton) return;

  loginButton.disabled = loading;

  loginButton.textContent = loading
    ? "Login হচ্ছে..."
    : "Login করুন";

}


/* ============================================================
   4. SAFE ERROR MESSAGES
   ============================================================ */

function getLoginError(error) {

  const code = error?.code || "";

  switch (code) {

    case "auth/invalid-email":
      return "সঠিক Email Address লিখুন।";

    case "auth/user-not-found":
    case "auth/wrong-password":
    case "auth/invalid-credential":
      return "Email অথবা Password সঠিক নয়।";

    case "auth/user-disabled":
      return "এই অ্যাকাউন্টটি নিষ্ক্রিয় করা হয়েছে।";

    case "auth/too-many-requests":
      return "অনেকবার চেষ্টা হয়েছে। কিছুক্ষণ পর আবার চেষ্টা করুন।";

    case "auth/network-request-failed":
      return "ইন্টারনেট সংযোগ পরীক্ষা করুন।";

    case "auth/api-key-not-valid":
      return "Firebase API Key সঠিক নয়। Firebase Configuration পরীক্ষা করুন।";

    case "auth/operation-not-allowed":
      return "Firebase Console-এ Email/Password Login চালু করুন।";

    default:
      return "Login ব্যর্থ হয়েছে। Firebase Configuration পরীক্ষা করুন।";

  }

}


/* ============================================================
   5. LOGIN ACTIVITY
   ============================================================ */

async function recordLoginActivity(user) {

  try {

    const activityRef = push(
      ref(db, `loginActivity/${user.uid}`)
    );

    await set(activityRef, {

      uid: user.uid,

      email: user.email || "",

      event: "login",

      createdAt: serverTimestamp(),

      userAgent: navigator.userAgent.slice(0, 250)

    });

    await update(
      ref(db, `users/${user.uid}`),
      {
        lastLoginAt: serverTimestamp()
      }
    );

  } catch (error) {

    /*
      Activity logging failure should not
      cancel a valid login.
    */

    console.warn(
      "Login activity could not be recorded:",
      error
    );

  }

}


/* ============================================================
   6. ACCOUNT STATUS CHECK
   ============================================================ */

async function checkAccountStatus(user) {

  const userRef = ref(
    db,
    `users/${user.uid}`
  );

  const snapshot = await get(userRef);

  if (!snapshot.exists()) {

    /*
      The authentication account exists,
      but the profile record may not have
      been created yet.
    */

    return {
      allowed: true,
      profileMissing: true
    };

  }

  const profile = snapshot.val();

  if (
    profile.status === "suspended" ||
    profile.status === "blocked" ||
    profile.disabled === true
  ) {

    return {
      allowed: false,
      reason: "এই অ্যাকাউন্টটি সাময়িকভাবে বন্ধ রয়েছে।"
    };

  }

  return {
    allowed: true,
    profileMissing: false
  };

}


/* ============================================================
   7. LOGIN FORM SUBMIT
   ============================================================ */

loginForm?.addEventListener("submit", async event => {

  event.preventDefault();

  clearMessage();

  const email =
    emailInput.value.trim().toLowerCase();

  const password =
    passwordInput.value;

  if (!email || !password) {

    showMessage(
      "Email এবং Password দুটোই লিখুন।"
    );

    return;

  }

  if (!navigator.onLine) {

    showMessage(
      "ইন্টারনেট সংযোগ নেই।"
    );

    return;

  }

  setLoading(true);

  try {

    /* -----------------------------------------
       A. WAIT FOR FIREBASE
       ----------------------------------------- */

    await authPersistenceReady;


    /* -----------------------------------------
       B. SELECT LOGIN PERSISTENCE
       ----------------------------------------- */

    await setPersistence(
      auth,
      rememberMe?.checked
        ? browserLocalPersistence
        : browserSessionPersistence
    );


    /* -----------------------------------------
       C. SIGN IN
       ----------------------------------------- */

    const credential =
      await signInWithEmailAndPassword(
        auth,
        email,
        password
      );

    const user = credential.user;


    /* -----------------------------------------
       D. EMAIL VERIFICATION
       ----------------------------------------- */

    await user.reload();

    if (!user.emailVerified) {

      showMessage(
        "আপনার Email এখনো Verify হয়নি। " +
        "Verification Link পাঠানো হচ্ছে...",
        "error"
      );

      try {

        await sendEmailVerification(user);

        showMessage(
          "আপনার Email Verify করুন। " +
          "Gmail-এর Inbox অথবা Spam Folder দেখুন।",
          "error"
        );

      } catch (verificationError) {

        console.error(
          "Verification email error:",
          verificationError
        );

        showMessage(
          "Email Verify হয়নি। আবার চেষ্টা করুন অথবা Support-এ যোগাযোগ করুন।"
        );

      }

      /*
        Sign out unverified users so they
        cannot continue into protected pages.
      */

      await auth.signOut();

      return;

    }


    /* -----------------------------------------
       E. CHECK ACCOUNT STATUS
       ----------------------------------------- */

    const account =
      await checkAccountStatus(user);

    if (!account.allowed) {

      await auth.signOut();

      showMessage(account.reason);

      return;

    }


    /* -----------------------------------------
       F. RECORD LOGIN ACTIVITY
       ----------------------------------------- */

    await recordLoginActivity(user);


    /* -----------------------------------------
       G. SUCCESS
       ----------------------------------------- */

    showMessage(
      "স্বাগতম! AYNA BOOK-এ Login সফল হয়েছে।",
      "success"
    );

    setTimeout(() => {

      window.location.href = "./index.html";

    }, 900);


  } catch (error) {

    console.error(
      "AYNA BOOK Login Error:",
      error
    );

    showMessage(
      getLoginError(error)
    );

  } finally {

    setLoading(false);

  }

});


/* ============================================================
   8. CHECK EXISTING LOGIN
   ============================================================ */

async function checkExistingLogin() {

  try {

    await authPersistenceReady;

    const user = auth.currentUser;

    if (!user) return;

    await user.reload();

    if (user.emailVerified) {

      window.location.replace("./index.html");

    } else {

      await auth.signOut();

    }

  } catch (error) {

    console.warn(
      "Existing login check:",
      error
    );

  }

}

checkExistingLogin();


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
   END OF AYNA BOOK LOGIN.JS
   ============================================================ */
