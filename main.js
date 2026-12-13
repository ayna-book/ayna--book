
/* ============================================================
   AYNA BOOK
   MAIN.JS — COMPLETE FIREBASE AUTHENTICATION SYSTEM
   Firebase SDK 13.5.0
   Login | Registration | Logout | User Profile
   ============================================================ */

import {
  auth,
  firestore,
  authPersistenceReady
} from "./firebase-init.js";

import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut,
  onAuthStateChanged,
  updateProfile
} from "https://www.gstatic.com/firebasejs/13.5.0/firebase-auth.js";

import {
  doc,
  setDoc,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/13.5.0/firebase-firestore.js";

/* ============================================================
   1. ELEMENT SELECTOR
   ============================================================ */

const $ = (id) => document.getElementById(id);

const authGate = $("authGate");
const loginForm = $("loginForm");
const registerForm = $("registerForm");

const loginTab = $("tabLoginBtn");
const registerTab = $("tabRegisterBtn");

const feedback = $("authFeedback");

/* ============================================================
   2. MESSAGE SYSTEM
   ============================================================ */

function showMessage(message, success = false) {
  if (!feedback) {
    console.log(message);
    return;
  }

  feedback.textContent = message;
  feedback.style.color = success ? "#00dd88" : "#ffcc66";
}

/* ============================================================
   3. BUTTON LOADING
   ============================================================ */

function setLoading(form, loading) {
  if (!form) return;

  const buttons = form.querySelectorAll(
    'button[type="submit"]'
  );

  buttons.forEach((button) => {
    button.disabled = loading;
    button.style.opacity = loading ? "0.6" : "1";
    button.textContent = loading
      ? "অপেক্ষা করুন..."
      : button.dataset.originalText || button.textContent;
  });
}

/* ============================================================
   4. SAVE ORIGINAL BUTTON TEXT
   ============================================================ */

document.querySelectorAll(
  'form button[type="submit"]'
).forEach((button) => {
  button.dataset.originalText = button.textContent;
});

/* ============================================================
   5. OPEN LOGIN / REGISTER
   ============================================================ */

function openAuth(mode = "login") {
  if (!authGate) return;

  authGate.hidden = false;

  const isRegister = mode === "register";

  if (loginForm) {
    loginForm.hidden = isRegister;
  }

  if (registerForm) {
    registerForm.hidden = !isRegister;
  }

  loginTab?.classList.toggle("active", !isRegister);
  registerTab?.classList.toggle("active", isRegister);

  showMessage("");
}

/* ============================================================
   6. CLOSE AUTH
   ============================================================ */

function closeAuth() {
  if (authGate) {
    authGate.hidden = true;
  }
}

/* ============================================================
   7. FIREBASE ERROR HANDLER
   ============================================================ */

function getErrorMessage(error) {
  const code = error?.code || "";

  const errorMessages = {
    "auth/email-already-in-use":
      "এই ইমেইল দিয়ে আগে থেকেই অ্যাকাউন্ট খোলা হয়েছে।",

    "auth/invalid-email":
      "সঠিক ইমেইল ঠিকানা লিখুন।",

    "auth/weak-password":
      "পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের হতে হবে।",

    "auth/user-not-found":
      "এই ইমেইলে কোনো অ্যাকাউন্ট পাওয়া যায়নি।",

    "auth/wrong-password":
      "আপনার পাসওয়ার্ড সঠিক নয়।",

    "auth/invalid-credential":
      "ইমেইল অথবা পাসওয়ার্ড সঠিক নয়।",

    "auth/too-many-requests":
      "অনেকবার চেষ্টা করা হয়েছে। কিছুক্ষণ পরে চেষ্টা করুন।",

    "auth/network-request-failed":
      "ইন্টারনেট সংযোগ পরীক্ষা করুন।",

    "auth/operation-not-allowed":
      "Firebase Console-এ Email/Password চালু করুন।",

    "permission-denied":
      "Firebase Database Rules অনুমতি দিচ্ছে না।"
  };

  return errorMessages[code] ||
    error?.message ||
    "দুঃখিত, একটি সমস্যা হয়েছে। আবার চেষ্টা করুন।";
}

/* ============================================================
   8. SAVE USER PROFILE TO FIRESTORE
   ============================================================ */

async function saveUserProfile(user, fullName = "") {
  try {
    const userRef = doc(
      firestore,
      "users",
      user.uid
    );

    await setDoc(userRef, {
      uid: user.uid,
      fullName:
        fullName ||
        user.displayName ||
        "AYNA Member",

      email: user.email || "",
      country: "Bangladesh",
      accountType: "personal",
      plan: "free",
      status: "active",
      updatedAt: serverTimestamp()

    }, {
      merge: true
    });

    return true;

  } catch (error) {
    console.error(
      "AYNA Profile Save Error:",
      error
    );

    return false;
  }
}

/* ============================================================
   9. UPDATE USER INTERFACE
   ============================================================ */

function updateUserInterface(user) {
  const banner = $("activeUserBanner");
  const profileBox = $("profileDetailBox");

  if (user) {
    const name =
      user.displayName || "AYNA Member";

    const email =
      user.email || "";

    if (banner) {
      banner.textContent =
        `অ্যাকাউন্ট: ${name} • ${email}`;
    }

    if (profileBox) {
      profileBox.textContent =
        `নাম: ${name} | ইমেইল: ${email} | AYNA ID: ${user.uid}`;
    }

    closeAuth();

  } else {
    if (banner) {
      banner.textContent =
        "অ্যাকাউন্ট: Guest";
    }

    if (profileBox) {
      profileBox.textContent =
        "প্রোফাইল ও অ্যাকাউন্ট তথ্য এখানে দেখা যাবে।";
    }
  }
}

/* ============================================================
   10. REGISTRATION SYSTEM
   ============================================================ */

if (registerForm) {
  registerForm.addEventListener(
    "submit",
    async (event) => {

      event.preventDefault();

      const name =
        $("regName")?.value.trim() || "";

      const email =
        $("regEmail")?.value.trim().toLowerCase() || "";

      const password =
        $("regPassword")?.value || "";

      if (!name || !email || !password) {
        showMessage("সব তথ্য পূরণ করুন।");
        return;
      }

      if (name.length < 2) {
        showMessage("আপনার পূর্ণ নাম লিখুন।");
        return;
      }

      if (!email.includes("@")) {
        showMessage("সঠিক ইমেইল ঠিকানা লিখুন।");
        return;
      }

      if (password.length < 6) {
        showMessage(
          "পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের হতে হবে।"
        );
        return;
      }

      setLoading(registerForm, true);

      showMessage("আপনার অ্যাকাউন্ট তৈরি হচ্ছে...");

      try {
        const persistenceReady =
          await authPersistenceReady;

        if (!persistenceReady) {
          throw new Error(
            "Firebase Login Persistence চালু হয়নি।"
          );
        }

        const credential =
          await createUserWithEmailAndPassword(
            auth,
            email,
            password
          );

        await updateProfile(
          credential.user,
          {
            displayName: name
          }
        );

        await saveUserProfile(
          credential.user,
          name
        );

        showMessage(
          "অভিনন্দন! AYNA BOOK অ্যাকাউন্ট তৈরি হয়েছে।",
          true
        );

        registerForm.reset();

        closeAuth();

      } catch (error) {
        console.error(
          "AYNA Registration Error:",
          error
        );

        showMessage(
          getErrorMessage(error)
        );

      } finally {
        setLoading(registerForm, false);
      }
    }
  );
}

/* ============================================================
   11. LOGIN SYSTEM
   ============================================================ */

if (loginForm) {
  loginForm.addEventListener(
    "submit",
    async (event) => {

      event.preventDefault();

      const email =
        $("loginEmail")?.value.trim().toLowerCase() || "";

      const password =
        $("loginPassword")?.value || "";

      if (!email || !password) {
        showMessage(
          "ইমেইল ও পাসওয়ার্ড লিখুন।"
        );
        return;
      }

      if (!email.includes("@")) {
        showMessage(
          "Firebase Login-এর জন্য নিবন্ধিত ইমেইল ব্যবহার করুন।"
        );
        return;
      }

      setLoading(loginForm, true);

      showMessage("লগইন হচ্ছে...");

      try {
        const persistenceReady =
          await authPersistenceReady;

        if (!persistenceReady) {
          throw new Error(
            "Firebase Login Persistence চালু হয়নি।"
          );
        }

        const credential =
          await signInWithEmailAndPassword(
            auth,
            email,
            password
          );

        await saveUserProfile(
          credential.user
        );

        showMessage(
          "AYNA BOOK-এ সফলভাবে লগইন হয়েছে!",
          true
        );

        loginForm.reset();

        closeAuth();

      } catch (error) {
        console.error(
          "AYNA Login Error:",
          error
        );

        showMessage(
          getErrorMessage(error)
        );

      } finally {
        setLoading(loginForm, false);
      }
    }
  );
}

/* ============================================================
   12. LOGOUT SYSTEM
   ============================================================ */

const logoutButton = $("logoutButton");

logoutButton?.addEventListener(
  "click",
  async () => {

    try {
      await signOut(auth);

      showMessage(
        "আপনি সফলভাবে লগআউট করেছেন।",
        true
      );

      openAuth("login");

    } catch (error) {
      console.error(
        "AYNA Logout Error:",
        error
      );

      showMessage(
        getErrorMessage(error)
      );
    }
  }
);

/* ============================================================
   13. AUTH BUTTON EVENTS
   ============================================================ */

$("openAuthHeaderBtn")?.addEventListener(
  "click",
  () => openAuth("login")
);

$("openAuthHomeBtn")?.addEventListener(
  "click",
  () => openAuth("login")
);

$("profAuthBtn")?.addEventListener(
  "click",
  () => openAuth("login")
);

$("closeAuthBtn")?.addEventListener(
  "click",
  closeAuth
);

loginTab?.addEventListener(
  "click",
  () => openAuth("login")
);

registerTab?.addEventListener(
  "click",
  () => openAuth("register")
);

$("guestEnterBtn")?.addEventListener(
  "click",
  closeAuth
);

/* ============================================================
   14. FIREBASE AUTH STATE LISTENER
   ============================================================ */

onAuthStateChanged(
  auth,
  (user) => {

    updateUserInterface(user);

    if (user) {
      console.log(
        "AYNA BOOK User Logged In:",
        user.uid
      );
    } else {
      console.log(
        "AYNA BOOK Guest Mode"
      );
    }
  },

  (error) => {
    console.error(
      "Firebase Auth State Error:",
      error
    );

    showMessage(
      getErrorMessage(error)
    );
  }
);

/* ============================================================
   15. INITIALIZATION
   ============================================================ */

async function initializeAYNA() {
  try {
    await authPersistenceReady;

    console.log(
      "AYNA BOOK Firebase Authentication Ready"
    );

  } catch (error) {
    console.error(
      "AYNA BOOK Initialization Error:",
      error
    );
  }
}

initializeAYNA();

/* ============================================================
   END OF AYNA BOOK MAIN.JS
   ============================================================ */
