
/* ============================================================
   AYNA BOOK ★ MASTER EDITION
   FILE: login.js
   FIREBASE EMAIL / PASSWORD LOGIN
   Firebase SDK: 10.12.2

   DATABASE: CLOUD FIRESTORE ONLY

   FEATURES:
   1. Firebase Email / Password Login
   2. Remember Me
   3. Email Verification
   4. Firestore Account Status Check
   5. Login Activity
   6. Last Login Time
   7. Safe Authentication Handling
   8. Existing Login Check
   ============================================================ */


/* ============================================================
   1. FIREBASE IMPORTS
   ============================================================ */

import {
  auth,
  db,
  authPersistenceReady,
  doc,
  getDoc,
  updateDoc,
  collection,
  addDoc,
  serverTimestamp
} from "./firebase.js";


/* ============================================================
   2. AUTH IMPORTS
   ============================================================ */

import {
  signInWithEmailAndPassword,
  setPersistence,
  browserLocalPersistence,
  browserSessionPersistence,
  sendEmailVerification,
  signOut
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";


/* ============================================================
   3. HTML ELEMENTS
   ============================================================ */

const loginForm = document.getElementById("loginForm");

const emailInput = document.getElementById("loginEmail");

const passwordInput = document.getElementById("loginPassword");

const rememberMe = document.getElementById("rememberMe");

const loginButton = document.getElementById("loginButton");

const messageBox = document.getElementById("loginMessage");


/* ============================================================
   4. MESSAGE SYSTEM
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
   5. BUTTON LOADING
   ============================================================ */

function setLoading(loading) {

  if (!loginButton) return;

  loginButton.disabled = loading;

  loginButton.textContent = loading
    ? "Login হচ্ছে..."
    : "Login করুন";

}


/* ============================================================
   6. FIREBASE ERROR DIAGNOSIS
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
      return "এই অ্যাকাউন্টটি নিষ্ক্রিয় করা হয়েছে।";

    case "auth/too-many-requests":
      return "অনেকবার চেষ্টা হয়েছে। কিছুক্ষণ পর আবার চেষ্টা করুন।";

    case "auth/network-request-failed":
      return "ইন্টারনেট সংযোগ পরীক্ষা করুন।";

    case "auth/api-key-not-valid":
    case "auth/invalid-api-key":
      return "Firebase API Key ভুল। firebase.js পরীক্ষা করুন।";

    case "auth/operation-not-allowed":
      return "Firebase Console-এ Email/Password Authentication চালু করুন।";

    case "auth/unauthorized-domain":
      return "Firebase Authorized Domains-এ ayna-book.github.io যোগ করুন।";

    case "auth/app-not-authorized":
      return "এই ওয়েব অ্যাপ Firebase ব্যবহারের অনুমতি পাচ্ছে না।";

    case "permission-denied":
    case "firestore/permission-denied":
      return "Firestore Rules অনুমতি দিচ্ছে না।";

    case "unavailable":
    case "firestore/unavailable":
      return "Firestore সার্ভার পাওয়া যাচ্ছে না। ইন্টারনেট পরীক্ষা করুন।";

    default:
      return "Login ব্যর্থ হয়েছে। Error Code: " + code +
        (message ? " | " + message : "");

  }

}


/* ============================================================
   7. ACCOUNT STATUS CHECK
   CLOUD FIRESTORE
   ============================================================ */

async function checkAccountStatus(user) {

  const userRef = doc(db, "users", user.uid);

  const snapshot = await getDoc(userRef);

  // Profile document does not exist yet.
  if (!snapshot.exists()) {

    return {
      allowed: true,
      profileMissing: true,
      profile: null
    };

  }

  const profile = snapshot.data();

  const status = String(profile.status || "active").toLowerCase();

  if (
    status === "suspended" ||
    status === "blocked" ||
    status === "disabled" ||
    profile.disabled === true
  ) {

    return {
      allowed: false,
      reason: "এই অ্যাকাউন্টটি সাময়িকভাবে বন্ধ রয়েছে। AYNA BOOK Support-এর সঙ্গে যোগাযোগ করুন।"
    };

  }

  return {
    allowed: true,
    profileMissing: false,
    profile
  };

}


/* ============================================================
   8. LOGIN ACTIVITY
   CLOUD FIRESTORE SUBCOLLECTION

   Path:
   users/{uid}/loginActivity/{activityId}
   ============================================================ */

async function recordLoginActivity(user) {

  // Save login activity
  try {

    const activityCollection = collection(
      db,
      "users",
      user.uid,
      "loginActivity"
    );

    await addDoc(activityCollection, {

      uid: user.uid,

      email: user.email || "",

      event: "login",

      createdAt: serverTimestamp(),

      userAgent: navigator.userAgent.slice(0, 250)

    });

  } catch (error) {

    console.warn(
      "Login activity could not be recorded:",
      error
    );

  }


  // Update last login time in user profile
  try {

    const userRef = doc(db, "users", user.uid);

    await updateDoc(userRef, {

      lastLoginAt: serverTimestamp()

    });

  } catch (error) {

    console.warn(
      "Last login time could not be updated:",
      error
    );

  }

}


/* ============================================================
   9. EMAIL VERIFICATION
   ============================================================ */

async function verifyUserEmail(user) {

  await user.reload();

  if (user.emailVerified) {

    return true;

  }

  try {

    await sendEmailVerification(user);

  } catch (error) {

    console.warn(
      "Verification email sending failed:",
      error
    );

  }

  return false;

}


/* ============================================================
   10. LOGIN FORM SUBMIT
   ============================================================ */

loginForm?.addEventListener("submit", async (event) => {

  event.preventDefault();

  clearMessage();

  const email = emailInput?.value.trim().toLowerCase() || "";

  const password = passwordInput?.value || "";


  // Validate input
  if (!email || !password) {

    showMessage("Email এবং Password দুটোই লিখুন।");

    return;

  }


  // Check internet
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

      throw new Error(
        "Firebase Authentication অথবা Firestore পাওয়া যায়নি।"
      );

    }


    /* B. REMEMBER ME PERSISTENCE */

    await setPersistence(
      auth,
      rememberMe?.checked
        ? browserLocalPersistence
        : browserSessionPersistence
    );


    /* C. FIREBASE LOGIN */

    const credential = await signInWithEmailAndPassword(
      auth,
      email,
      password
    );

    loginUser = credential.user;


    /* D. EMAIL VERIFICATION */

    const isVerified = await verifyUserEmail(loginUser);

    if (!isVerified) {

      await signOut(auth);

      loginUser = null;

      showMessage(
        "আপনার Email এখনো Verify হয়নি। Gmail Inbox অথবা Spam Folder দেখুন। নতুন Verification Link পাঠানোর চেষ্টা করা হয়েছে।"
      );

      return;

    }


    /* E. FIRESTORE ACCOUNT STATUS */

    const account = await checkAccountStatus(loginUser);

    if (!account.allowed) {

      await signOut(auth);

      loginUser = null;

      showMessage(account.reason);

      return;

    }


    /* F. LOGIN ACTIVITY */

    await recordLoginActivity(loginUser);


    /* G. LOGIN SUCCESS */

    showMessage(
      "স্বাগতম! AYNA BOOK-এ Login সফল হয়েছে।",
      "success"
    );


    /* H. REDIRECT */

    window.setTimeout(() => {

      window.location.replace("./index.html");

    }, 1000);


  } catch (error) {

    console.error(
      "AYNA BOOK LOGIN ERROR:",
      error
    );


    // Clear session if a post-login check failed
    if (loginUser) {

      try {

        await signOut(auth);

      } catch (signOutError) {

        console.warn(
          "Sign out error:",
          signOutError
        );

      }

    }

    showMessage(getLoginError(error));

  } finally {

    setLoading(false);

  }

});


/* ============================================================
   11. EXISTING LOGIN CHECK
   ============================================================ */

async function checkExistingLogin() {

  try {

    await authPersistenceReady;

    const user = auth.currentUser;

    if (!user) return;

    await user.reload();


    // Unverified account cannot enter dashboard
    if (!user.emailVerified) {

      await signOut(auth);

      return;

    }


    // Check account status before redirect
    const account = await checkAccountStatus(user);

    if (!account.allowed) {

      await signOut(auth);

      showMessage(account.reason);

      return;

    }


    // Existing valid login
    window.location.replace("./index.html");


  } catch (error) {

    console.warn(
      "Existing login check failed:",
      error
    );

    if (
      error?.code === "permission-denied" ||
      error?.code === "firestore/permission-denied"
    ) {

      showMessage(
        "অ্যাকাউন্ট যাচাই করা যাচ্ছে না। Firestore Rules পরীক্ষা করুন।"
      );

    }

  }

}


/* ============================================================
   12. NETWORK STATUS
   ============================================================ */

window.addEventListener("offline", () => {

  showMessage("ইন্টারনেট সংযোগ বিচ্ছিন্ন হয়েছে।");

});


window.addEventListener("online", () => {

  clearMessage();

});


/* ============================================================
   13. START EXISTING LOGIN CHECK
   ============================================================ */

checkExistingLogin();


/* ============================================================
   END OF AYNA BOOK LOGIN.JS
   CLOUD FIRESTORE VERSION
   ============================================================ */
