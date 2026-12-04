
import {
  auth,
  firestore,
  database,
  storage
} from "./firebase.js";

import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  sendPasswordResetEmail,
  updateProfile,
  onAuthStateChanged
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";

import {
  doc,
  setDoc,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

import {
  ref as storageRef,
  uploadBytes,
  getDownloadURL
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-storage.js";

import {
  ref as databaseRef,
  set
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-database.js";

const $ = id => document.getElementById(id);

const statusBox = $("authStatus");

let registering = false;

function showStatus(message, type = "info") {
  if (!statusBox) return;

  statusBox.textContent = message;
  statusBox.className = `status show ${type}`;
}

function normalizePhone(value) {
  return value.replace(/[০-৯]/g, digit =>
    "০১২৩৪৫৬৭৮৯".indexOf(digit)
  );
}

function getErrorMessage(error) {
  const messages = {
    "auth/email-already-in-use":
      "এই ইমেইলে অ্যাকাউন্ট আগে থেকেই আছে।",

    "auth/invalid-email":
      "ইমেইল ঠিকানা সঠিক নয়।",

    "auth/weak-password":
      "পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের হতে হবে।",

    "auth/operation-not-allowed":
      "Firebase Console থেকে Email/Password sign-in চালু করুন।",

    "auth/invalid-credential":
      "ইমেইল অথবা পাসওয়ার্ড ভুল।",

    "auth/user-not-found":
      "এই ইমেইলে কোনো অ্যাকাউন্ট পাওয়া যায়নি।",

    "auth/wrong-password":
      "পাসওয়ার্ড সঠিক নয়।",

    "permission-denied":
      "Database Rules অনুমতি দেয়নি।",

    "storage/unauthorized":
      "Firebase Storage Rules অনুমতি দেয়নি।"
  };

  return messages[error.code] ||
    error.message ||
    "একটি অজানা সমস্যা হয়েছে।";
}

// Profile photo preview
$("regPhoto")?.addEventListener("change", event => {
  const file = event.target.files[0];
  const preview = $("regAvatarPreview");

  if (!file) {
    preview.hidden = true;
    return;
  }

  if (
    !file.type.startsWith("image/") ||
    file.size > 5 * 1024 * 1024
  ) {
    showStatus(
      "ছবির সাইজ ৫ MB-এর মধ্যে হতে হবে।",
      "error"
    );

    event.target.value = "";
    preview.hidden = true;
    return;
  }

  preview.src = URL.createObjectURL(file);
  preview.hidden = false;
});

// Registration
$("signupForm")?.addEventListener("submit", async event => {
  event.preventDefault();

  if (registering) return;

  const name = $("regName").value.trim();
  const email = $("regEmail").value.trim().toLowerCase();
  const phone = normalizePhone($("regPhone").value.trim());
  const password = $("regPass").value;
  const confirmPassword = $("regRePass").value;
  const file = $("regPhoto").files[0];

  if (name.length < 2) {
    return showStatus(
      "কমপক্ষে ২ অক্ষরের নাম লিখুন।",
      "error"
    );
  }

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return showStatus("সঠিক ইমেইল লিখুন।", "error");
  }

  if (!/^(?:\+?88)?01[3-9]\d{8}$/.test(phone)) {
    return showStatus(
      "সঠিক বাংলাদেশি মোবাইল নম্বর লিখুন।",
      "error"
    );
  }

  if (password.length < 6) {
    return showStatus(
      "পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের দিন।",
      "error"
    );
  }

  if (password !== confirmPassword) {
    return showStatus(
      "পাসওয়ার্ড দুটি মিলছে না।",
      "error"
    );
  }

  if (
    file &&
    (
      !file.type.startsWith("image/") ||
      file.size > 5 * 1024 * 1024
    )
  ) {
    return showStatus(
      "ছবি ৫ MB-এর মধ্যে হতে হবে।",
      "error"
    );
  }

  registering = true;

  const button = $("registerBtn");
  button.disabled = true;
  button.textContent = "অপেক্ষা করুন...";

  let credential = null;
  let photoURL = "";
  let warning = "";

  try {
    // Create Firebase Authentication account
    credential = await createUserWithEmailAndPassword(
      auth,
      email,
      password
    );

    const user = credential.user;

    // Upload profile photo
    if (file) {
      try {
        const imageRef = storageRef(
          storage,
          `profilePhotos/${user.uid}/${Date.now()}_${file.name.replace(/[^\w.-]/g, "_")}`
        );

        await uploadBytes(imageRef, file);

        photoURL = await getDownloadURL(imageRef);

      } catch (error) {
        console.error("Photo upload error:", error);

        warning =
          " ছবি আপলোড হয়নি: " +
          getErrorMessage(error);
      }
    }

    // Update Firebase Auth profile
    await updateProfile(user, {
      displayName: name,
      photoURL: photoURL
    });

    // Save profile in Cloud Firestore
    await setDoc(
      doc(firestore, "users", user.uid),
      {
        uid: user.uid,
        name: name,
        email: email,
        phone: phone,
        photoURL: photoURL,
        createdAt: serverTimestamp()
      }
    );

    // Save profile in Realtime Database
    await set(
      databaseRef(database, `users/${user.uid}/profile`),
      {
        uid: user.uid,
        name: name,
        email: email,
        phone: phone,
        photoURL: photoURL,
        updatedAt: Date.now()
      }
    );

    showStatus(
      "অ্যাকাউন্ট তৈরি হয়েছে। এখন লগইন করুন।" + warning,
      warning ? "info" : "success"
    );

    $("signupForm").reset();

    if ($("regAvatarPreview")) {
      $("regAvatarPreview").hidden = true;
    }

  } catch (error) {
    console.error("Registration error:", error);

    if (credential?.user) {
      showStatus(
        "Authentication অ্যাকাউন্ট তৈরি হয়েছে, কিন্তু পরের ধাপে সমস্যা হয়েছে। অ্যাকাউন্ট মুছে ফেলা হয়নি। " +
        getErrorMessage(error),
        "error"
      );
    } else {
      showStatus(getErrorMessage(error), "error");
    }

  } finally {
    registering = false;

    button.disabled = false;
    button.textContent = "অ্যাকাউন্ট তৈরি করুন";
  }
});

// Login
$("loginForm")?.addEventListener("submit", async event => {
  event.preventDefault();

  const button = $("loginBtn");
  button.disabled = true;

  try {
    const email = $("loginEmail").value.trim();
    const password = $("loginPass").value;

    await signInWithEmailAndPassword(
      auth,
      email,
      password
    );

    location.href = "./dashboard.html";

  } catch (error) {
    console.error("Login error:", error);

    showStatus(
      getErrorMessage(error),
      "error"
    );

  } finally {
    button.disabled = false;
  }
});

// Password reset
$("forgotForm")?.addEventListener("submit", async event => {
  event.preventDefault();

  const button = $("forgotBtn");
  button.disabled = true;

  try {
    const email = $("forgotEmail").value.trim();

    await sendPasswordResetEmail(auth, email);

    showStatus(
      "পাসওয়ার্ড রিসেট লিংক আপনার ইমেইলে পাঠানো হয়েছে।",
      "success"
    );

  } catch (error) {
    console.error("Password reset error:", error);

    showStatus(
      getErrorMessage(error),
      "error"
    );

  } finally {
    button.disabled = false;
  }
});

// Authentication state
onAuthStateChanged(auth, user => {
  if (
    user &&
    location.pathname.endsWith("dashboard.html")
  ) {
    // Dashboard authentication is handled by dashboard.js.
  }
});
