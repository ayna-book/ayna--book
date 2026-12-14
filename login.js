
import {
  auth,
  database,
  authPersistenceReady
} from "./firebase.js";

import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut,
  onAuthStateChanged,
  sendEmailVerification
} from "https://www.gstatic.com/firebasejs/13.5.0/firebase-auth.js";

import {
  ref,
  get,
  update
} from "https://www.gstatic.com/firebasejs/13.5.0/firebase-database.js";

// AYNA BOOK Login System

const $ = (id) => document.getElementById(id);

const loginForm = $("loginForm");
const registerForm = $("registerForm");
const loginTab = $("loginTab");
const registerTab = $("registerTab");
const accountPanel = $("accountPanel");
const messageBox = $("message");

let currentUser = null;

function showMessage(message) {
  messageBox.textContent = message;
  messageBox.classList.add("show");
}

function clearMessage() {
  messageBox.textContent = "";
  messageBox.classList.remove("show");
}

function showLogin() {
  clearMessage();
  loginForm.classList.remove("hidden");
  registerForm.classList.add("hidden");
  accountPanel.classList.add("hidden");

  loginTab.classList.add("active");
  registerTab.classList.remove("active");
}

function showRegister() {
  clearMessage();
  loginForm.classList.add("hidden");
  registerForm.classList.remove("hidden");
  accountPanel.classList.add("hidden");

  loginTab.classList.remove("active");
  registerTab.classList.add("active");
}

loginTab.addEventListener("click", showLogin);
registerTab.addEventListener("click", showRegister);

// Show / Hide Password
document.querySelectorAll(".eye").forEach(button => {
  button.addEventListener("click", () => {
    const field = $(button.dataset.target);

    if (!field) return;

    const visible = field.type === "text";
    field.type = visible ? "password" : "text";
    button.textContent = visible ? "SHOW" : "HIDE";
  });
});

function validGmail(email) {
  return /^[a-zA-Z0-9._%+-]+@gmail\.com$/i.test(email);
}

function friendlyError(error) {
  const errors = {
    "auth/email-already-in-use": "এই Gmail দিয়ে আগে থেকেই অ্যাকাউন্ট আছে।",
    "auth/invalid-email": "সঠিক Email Address দিন।",
    "auth/weak-password": "Password কমপক্ষে ৮ অক্ষরের হতে হবে।",
    "auth/invalid-credential": "Gmail অথবা Password সঠিক নয়।",
    "auth/user-not-found": "এই অ্যাকাউন্ট পাওয়া যায়নি।",
    "auth/wrong-password": "Password সঠিক নয়।",
    "auth/network-request-failed": "ইন্টারনেট সংযোগ পরীক্ষা করুন।",
    "auth/too-many-requests": "অনেকবার চেষ্টা হয়েছে। কিছুক্ষণ পর আবার চেষ্টা করুন।",
    "auth/operation-not-allowed": "Firebase Console-এ Email/Password Authentication চালু করুন।",
    "auth/unauthorized-domain": "Firebase Authentication-এর Authorized Domains পরীক্ষা করুন।"
  };

  return errors[error.code] || error.message || "একটি সমস্যা হয়েছে। আবার চেষ্টা করুন।";
}

function makeAccountNumber(uid) {
  // Official Account 0001 is reserved.
  // This is a stable member ID, not a sequential number.
  return "AYNA-" + uid.substring(0, 12).toUpperCase();
}

function setBusy(button, busy, label) {
  button.disabled = busy;
  button.textContent = busy ? "PLEASE WAIT..." : label;
}

// Registration
registerForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  clearMessage();

  const button = $("registerSubmit");

  const fullName = $("fullName").value.trim();
  const email = $("registerEmail").value.trim().toLowerCase();
  const phone = $("phone").value.trim();
  const country = $("country").value.trim();
  const birthday = $("birthday").value;
  const anniversary = $("anniversary").value;
  const password = $("registerPassword").value;
  const confirmPassword = $("confirmPassword").value;
  const termsAccepted = $("terms").checked;
  const greetingsConsent = $("greetingsConsent").checked;

  if (!fullName || !email || !password) {
    showMessage("সব প্রয়োজনীয় তথ্য পূরণ করুন।");
    return;
  }

  if (!validGmail(email)) {
    showMessage("Personal Registration-এর জন্য Gmail Address ব্যবহার করুন।");
    return;
  }

  if (password.length < 8) {
    showMessage("Password কমপক্ষে ৮ অক্ষরের হতে হবে।");
    return;
  }

  if (password !== confirmPassword) {
    showMessage("দুটি Password মিলছে না।");
    return;
  }

  if (!termsAccepted) {
    showMessage("Terms & Privacy Policy-তে সম্মতি প্রয়োজন।");
    return;
  }

  setBusy(button, true, "CREATE FREE ACCOUNT");

  try {
    await authPersistenceReady;

    const credential = await createUserWithEmailAndPassword(
      auth,
      email,
      password
    );

    const user = credential.user;
    const accountNumber = makeAccountNumber(user.uid);

    const profile = {
      uid: user.uid,
      accountNumber,
      fullName,
      email,
      phone,
      country: country || "Not specified",
      birthday: birthday || null,
      weddingAnniversary: anniversary || null,
      accountType: "personal",
      plan: "free",
      status: "active",
      profileLocked: false,
      greetingsConsent,
      createdAt: Date.now(),
      updatedAt: Date.now()
    };

    try {
      await update(
        ref(database, "users/" + user.uid),
        profile
      );
    } catch (databaseError) {
      console.error("Profile save error:", databaseError);

      showMessage(
        "Firebase Authentication-এ অ্যাকাউন্ট তৈরি হয়েছে, " +
        "কিন্তু Profile সংরক্ষণ হয়নি। পুনরায় Login করে সহায়তা নিন।"
      );

      return;
    }

    let verificationMessage = "আপনার অ্যাকাউন্ট তৈরি হয়েছে।";

    try {
      await sendEmailVerification(user);
      verificationMessage += " Gmail-এ Verification Link পাঠানো হয়েছে।";
    } catch (verificationError) {
      console.warn("Verification email error:", verificationError);
      verificationMessage += " তবে Verification Email পাঠানো যায়নি।";
    }

    showMessage(
      verificationMessage + " Account ID: " + accountNumber
    );

  } catch (error) {
    console.error("Registration error:", error);
    showMessage(friendlyError(error));
  } finally {
    setBusy(button, false, "CREATE FREE ACCOUNT");
  }
});

// Login
loginForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  clearMessage();

  const button = $("loginSubmit");
  const email = $("loginEmail").value.trim().toLowerCase();
  const password = $("loginPassword").value;

  if (!validGmail(email)) {
    showMessage("সঠিক Gmail Address দিন।");
    return;
  }

  setBusy(button, true, "LOGIN");

  try {
    await authPersistenceReady;

    await signInWithEmailAndPassword(
      auth,
      email,
      password
    );

    showMessage("AYNA BOOK-এ স্বাগতম। Login সফল হয়েছে।");

  } catch (error) {
    console.error("Login error:", error);
    showMessage(friendlyError(error));
  } finally {
    setBusy(button, false, "LOGIN");
  }
});

// Show authenticated account
async function displayAccount(user) {
  loginForm.classList.add("hidden");
  registerForm.classList.add("hidden");
  loginTab.classList.remove("active");
  registerTab.classList.remove("active");
  accountPanel.classList.remove("hidden");

  $("accountEmail").textContent = user.email || "";

  try {
    const snapshot = await get(
      ref(database, "users/" + user.uid)
    );

    if (!snapshot.exists()) {
      $("accountName").textContent = "Profile information unavailable.";
      $("accountNumber").textContent = makeAccountNumber(user.uid);
      return;
    }

    const profile = snapshot.val();

    $("accountName").textContent =
      profile.fullName || user.displayName || "AYNA BOOK Member";

    $("accountNumber").textContent =
      profile.accountNumber || makeAccountNumber(user.uid);

    $("verificationStatus").textContent =
      user.emailVerified
        ? "Email Verified"
        : "Email Not Verified — Gmail Inbox পরীক্ষা করুন।";

  } catch (error) {
    console.error("Profile loading error:", error);
    showMessage("Profile লোড করা যায়নি। Database Rules পরীক্ষা করুন।");
  }
}

// Authentication state
onAuthStateChanged(auth, async (user) => {
  currentUser = user;

  if (user) {
    await displayAccount(user);
  } else {
    accountPanel.classList.add("hidden");
    showLogin();
  }
});

// Logout
$("logoutButton").addEventListener("click", async () => {
  try {
    await signOut(auth);
    showMessage("আপনি সফলভাবে Logout করেছেন।");
  } catch (error) {
    showMessage(friendlyError(error));
  }
});
