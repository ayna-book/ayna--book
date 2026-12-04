
import { initializeApp } from "https://www.gstatic.com/firebasejs/13.4.0/firebase-app.js";

import {
  getAuth,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  updateProfile,
  onAuthStateChanged,
  signOut
} from "https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js";

import {
  getDatabase,
  ref,
  set
} from "https://www.gstatic.com/firebasejs/13.4.0/firebase-database.js";

// FIREBASE CONFIG
const firebaseConfig = {
  apiKey: "AIzaSyAIW4FK9Il2yct-tOSCKuSodso8KN2UsTA",
  authDomain: "ayna-book.firebaseapp.com",
  databaseURL: "https://ayna-book-default-rtdb.asia-southeast1.firebasedatabase.app",
  projectId: "ayna-book",
  storageBucket: "ayna-book.firebasestorage.app",
  messagingSenderId: "805601138500",
  appId: "1:805601138500:web:47acdc90cb0cb521626911",
  measurementId: "G-RKHHSKNB4B"
};

// INITIALIZE
const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getDatabase(app);

// ELEMENTS
const registrationForm = document.getElementById("registrationForm");
const loginForm = document.getElementById("loginForm");
const registerSection = document.getElementById("registerSection");
const loginSection = document.getElementById("loginSection");
const messageBox = document.getElementById("message");

// MESSAGE
function showMessage(message, success = false) {
  if (!messageBox) {
    alert(message);
    return;
  }

  messageBox.textContent = message;
  messageBox.style.color = success ? "green" : "red";
}

// ERROR
function getErrorMessage(error) {
  const errors = {
    "auth/email-already-in-use": "এই Email দিয়ে আগে অ্যাকাউন্ট তৈরি হয়েছে।",
    "auth/invalid-email": "সঠিক Email Address দিন।",
    "auth/weak-password": "Password কমপক্ষে ৬ অক্ষরের দিন।",
    "auth/invalid-credential": "Email অথবা Password ভুল হয়েছে।",
    "auth/user-not-found": "এই Email দিয়ে অ্যাকাউন্ট পাওয়া যায়নি।",
    "auth/wrong-password": "Password ভুল হয়েছে।",
    "auth/network-request-failed": "Internet Connection পরীক্ষা করুন।",
    "auth/operation-not-allowed": "Firebase-এ Email/Password চালু করুন।",
    "auth/unauthorized-domain": "Firebase Authentication-এ এই Domain যোগ করুন।"
  };

  return errors[error.code] || error.message || "একটি সমস্যা হয়েছে।";
}

// SWITCH TO LOGIN
document.getElementById("showLogin")?.addEventListener("click", (event) => {
  event.preventDefault();

  registerSection.classList.add("hidden");
  loginSection.classList.remove("hidden");

  showMessage("");
});

// SWITCH TO REGISTER
document.getElementById("showRegister")?.addEventListener("click", (event) => {
  event.preventDefault();

  loginSection.classList.add("hidden");
  registerSection.classList.remove("hidden");

  showMessage("");
});

// REGISTRATION
if (registrationForm) {
  registrationForm.addEventListener("submit", async (event) => {
    event.preventDefault();

    const button = registrationForm.querySelector('button[type="submit"]');

    const name = document.getElementById("name").value.trim();
    const email = document.getElementById("email").value.trim();
    const phone = document.getElementById("phone").value.trim();
    const password = document.getElementById("password").value;
    const confirmPassword = document.getElementById("confirmPassword").value;

    if (!name || !email || !phone || !password || !confirmPassword) {
      showMessage("সব তথ্য পূরণ করুন।");
      return;
    }

    if (password !== confirmPassword) {
      showMessage("দুটি Password মিলছে না।");
      return;
    }

    if (password.length < 6) {
      showMessage("Password কমপক্ষে ৬ অক্ষরের হতে হবে।");
      return;
    }

    try {
      button.disabled = true;
      button.textContent = "Registration হচ্ছে...";

      const result = await createUserWithEmailAndPassword(
        auth,
        email,
        password
      );

      const user = result.user;

      await updateProfile(user, {
        displayName: name
      });

      // SAVE PROFILE TO DATABASE
      try {
        await set(ref(db, "users/" + user.uid), {
          uid: user.uid,
          name: name,
          email: email,
          phone: phone,
          createdAt: new Date().toISOString()
        });
      } catch (databaseError) {
        console.error("Database Error:", databaseError);
        showMessage(
          "অ্যাকাউন্ট তৈরি হয়েছে, কিন্তু Database-এ Profile সংরক্ষণ হয়নি। Rules পরীক্ষা করুন।"
        );
        return;
      }

      showMessage("Registration সফল হয়েছে! Dashboard খুলছে...", true);

      window.location.replace("dashboard.html");

    } catch (error) {
      console.error("Registration Error:", error);
      showMessage(getErrorMessage(error));

    } finally {
      button.disabled = false;
      button.textContent = "Register Now";
    }
  });
}

// LOGIN
if (loginForm) {
  loginForm.addEventListener("submit", async (event) => {
    event.preventDefault();

    const button = loginForm.querySelector('button[type="submit"]');

    const email = document.getElementById("loginEmail").value.trim();
    const password = document.getElementById("loginPassword").value;

    if (!email || !password) {
      showMessage("Email এবং Password লিখুন।");
      return;
    }

    try {
      button.disabled = true;
      button.textContent = "Login হচ্ছে...";

      await signInWithEmailAndPassword(auth, email, password);

      showMessage("Login সফল হয়েছে! Dashboard খুলছে...", true);

      window.location.replace("dashboard.html");

    } catch (error) {
      console.error("Login Error:", error);
      showMessage(getErrorMessage(error));

      button.disabled = false;
      button.textContent = "Login";
    }
  });
}

// AUTH STATUS
onAuthStateChanged(auth, (user) => {
  if (user) {
    console.log("Logged in:", user.email);
  } else {
    console.log("No user logged in");
  }
});

// LOGOUT
window.logoutUser = async function () {
  try {
    await signOut(auth);
    window.location.replace("index.html");
  } catch (error) {
    console.error(error);
    alert(getErrorMessage(error));
  }
};

console.log("AYNA BOOK Authentication Loaded!");
