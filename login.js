
/* ============================================================
   AYNA BOOK ★ MASTER EDITION
   FILE: login.js
   FIREBASE EMAIL / PASSWORD LOGIN
   Firebase SDK: 10.12.2

   IMPROVEMENTS:
   1. Actual Firebase Error Code
   2. Better Error Diagnosis
   3. Email Verification
   4. Account Status Check
   5. Login Activity
   6. Safe Authentication Handling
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
  sendEmailVerification,
  signOut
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

const loginForm = document.getElementById("loginForm");
const emailInput = document.getElementById("loginEmail");
const passwordInput = document.getElementById("loginPassword");
const rememberMe = document.getElementById("rememberMe");
const loginButton = document.getElementById("loginButton");
const messageBox = document.getElementById("loginMessage");


/* ============================================================
   2. MESSAGE SYSTEM
   ============================================================ */

function showMessage(message, type = "error") {

  if (!messageBox) {
    alert(message);
    return;
  }

  messageBox.textContent = message;
  messageBox.className = "message " + type;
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
   4. ACTUAL FIREBASE ERROR DIAGNOSIS
   ============================================================ */

function getLoginError(error) {

  const code = error?.code || "unknown";
  const message = error?.message || "";

  console.error("Firebase Error Code:", code);
  console.error("Firebase Error Message:", message);

  switch (code) {

    case "auth/invalid-email":
      return "সঠিক Email Address লিখুন।";

    case "auth/user-not-found":
    case "auth/wrong-password":
    case "auth/invalid-credential":
      return "Email অথবা Password সঠিক নয়।";

    case "auth/user-disabled":
      return "এই অ্যাকাউন্টটি Firebase থেকে নিষ্ক্রিয় করা হয়েছে।";

    case "auth/too-many-requests":
      return "অনেকবার চেষ্টা হয়েছে। কিছুক্ষণ পর আবার চেষ্টা করুন।";

    case "auth/network-request-failed":
      return "ইন্টারনেট সংযোগ পরীক্ষা করুন।";

    case "auth/api-key-not-valid":
      return "Firebase API Key ভুল। firebase.js-এর Configuration পরীক্ষা করুন।";

    case "auth/operation-not-allowed":
      return "Firebase Console-এ Email/Password Authentication চালু করুন।";

    case "auth/unauthorized-domain":
      return "Firebase Authentication-এর Authorized Domains-এ ayna-book.github.io যোগ করুন।";

    case "auth/invalid-api-key":
      return "Firebase API Key সঠিক নয়।";

    case "auth/app-not-authorized":
      return "এই ওয়েব অ্যাপ Firebase ব্যবহারের অনুমতি পাচ্ছে না।";

    case "auth/operation-not-supported-in-this-environment":
      return "এই Browser-এ Authentication সমর্থিত নয়।";

    case "auth/invalid-app-credential":
      return "Firebase App Configuration যাচাই করুন।";

    case "database/permission-denied":
      return "Realtime Database Rules অনুমতি দিচ্ছে না।";

    default:
      return "Login ব্যর্থ হয়েছে। Error Code: " + code +
        (message ? " | " + message : "");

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

  const userRef = ref(db, `users/${user.uid}`);
  const snapshot = await get(userRef);

  if (!snapshot.exists()) {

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

  const email = emailInput?.value.trim().toLowerCase() || "";
  const password = passwordInput?.value || "";

  if (!email || !password) {

    showMessage("Email এবং Password দুটোই লিখুন।");
    return;

  }

  if (!navigator.onLine) {

    showMessage("ইন্টারনেট সংযোগ নেই।");
    return;

  }

  setLoading(true);

  let loginUser = null;

  try {

    /* A. FIREBASE READY */

    await authPersistenceReady;

    if (!auth || !db) {
      throw new Error("Firebase Auth অথবা Database পাওয়া যায়নি।");
    }


    /* B. PERSISTENCE */

    await setPersistence(
      auth,
      rememberMe?.checked
        ? browserLocalPersistence
        : browserSessionPersistence
    );


    /* C. SIGN IN */

    const credential = await signInWithEmailAndPassword(
      auth,
      email,
      password
    );

    loginUser = credential.user;


    /* D. EMAIL VERIFICATION */

    await loginUser.reload();

    if (!loginUser.emailVerified) {

      try {

        await sendEmailVerification(loginUser);

      } catch (verificationError) {

        console.warn(
          "Verification email could not be sent:",
          verificationError
        );

      }

      await signOut(auth);
      loginUser = null;

      showMessage(
        "আপনার Email এখনো Verify হয়নি। Gmail Inbox অথবা Spam Folder দেখুন। প্রয়োজন হলে নতুন Verification Link পাঠান।"
      );

      return;

    }


    /* E. ACCOUNT STATUS */

    const account = await checkAccountStatus(loginUser);

    if (!account.allowed) {

      await signOut(auth);
      loginUser = null;

      showMessage(account.reason);
      return;

    }


    /* F. LOGIN ACTIVITY */

    await recordLoginActivity(loginUser);


    /* G. SUCCESS */

    showMessage(
      "স্বাগতম! AYNA BOOK-এ Login সফল হয়েছে।",
      "success"
    );

    window.setTimeout(() => {

      window.location.replace("./index.html");

    }, 1000);


  } catch (error) {

    console.error("AYNA BOOK LOGIN ERROR:", error);

    /*
      Do not leave a partially authenticated session
      when an account check fails.
    */

    if (
      loginUser &&
      !loginUser.emailVerified
    ) {

      try {
        await signOut(auth);
      } catch (signOutError) {
        console.warn(signOutError);
      }

    }

    showMessage(getLoginError(error));

  } finally {

    setLoading(false);

  }

});


/* ============================================================
   8. EXISTING LOGIN CHECK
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

      await signOut(auth);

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

  showMessage("ইন্টারনেট সংযোগ বিচ্ছিন্ন হয়েছে।");

});

window.addEventListener("online", () => {

  clearMessage();

});


/* ============================================================
   END OF AYNA BOOK LOGIN.JS
   ============================================================ */
