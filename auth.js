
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

// Firebase Configuration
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

// Initialize Firebase
const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getDatabase(app);

// Show message
function showMessage(message, success = false) {
  const messageBox = document.getElementById("message");

  if (messageBox) {
    messageBox.textContent = message;
    messageBox.style.color = success ? "green" : "red";
  } else {
    alert(message);
  }
}

// Registration
const registrationForm = document.getElementById("registrationForm");

if (registrationForm) {
  registrationForm.addEventListener("submit", async (event) => {
    event.preventDefault();

    const name = document.getElementById("name")?.value.trim();
    const email = document.getElementById("email")?.value.trim();
    const phone = document.getElementById("phone")?.value.trim();
    const password = document.getElementById("password")?.value;
    const confirmPassword = document.getElementById("confirmPassword")?.value;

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
      const userCredential = await createUserWithEmailAndPassword(
        auth,
        email,
        password
      );

      const user = userCredential.user;

      await updateProfile(user, {
        displayName: name
      });

      await set(ref(db, "users/" + user.uid), {
        name: name,
        email: email,
        phone: phone,
        createdAt: new Date().toISOString()
      });

      showMessage("Registration সফল হয়েছে!", true);

      setTimeout(() => {
        window.location.href = "dashboard.html";
      }, 1000);

    } catch (error) {
      console.error(error);
      showMessage(error.message);
    }
  });
}

// Login
const loginForm = document.getElementById("loginForm");

if (loginForm) {
  loginForm.addEventListener("submit", async (event) => {
    event.preventDefault();

    const email = document.getElementById("loginEmail")?.value.trim();
    const password = document.getElementById("loginPassword")?.value;

    if (!email || !password) {
      showMessage("Email এবং Password লিখুন।");
      return;
    }

    try {
      await signInWithEmailAndPassword(auth, email, password);

      showMessage("Login সফল হয়েছে! Dashboard খুলছে...", true);

      setTimeout(() => {
        window.location.href = "dashboard.html";
      }, 1000);

    } catch (error) {
      console.error(error);
      showMessage(error.message);
    }
  });
}

// Switch Login and Registration
document.getElementById("showLogin")?.addEventListener("click", () => {
  document.getElementById("registerSection")?.style.setProperty("display", "none");
  document.getElementById("loginSection")?.style.setProperty("display", "block");
});

document.getElementById("showRegister")?.addEventListener("click", () => {
  document.getElementById("loginSection")?.style.setProperty("display", "none");
  document.getElementById("registerSection")?.style.setProperty("display", "block");
});

// Check login status
onAuthStateChanged(auth, (user) => {
  if (user) {
    console.log("Logged in:", user.email);
  } else {
    console.log("No user logged in");
  }
});

// Logout
window.logoutUser = async function () {
  try {
    await signOut(auth);
    window.location.href = "index.html";
  } catch (error) {
    console.error(error);
    alert("Logout করতে সমস্যা হয়েছে: " + error.message);
  }
};
