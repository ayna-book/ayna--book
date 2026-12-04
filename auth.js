
import { auth, db, storage } from "./firebase.js";

import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  sendPasswordResetEmail,
  updateProfile
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";

import {
  ref,
  set,
  update,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-database.js";

import {
  ref as storageRef,
  uploadBytes,
  getDownloadURL
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-storage.js";

const $ = (id) => document.getElementById(id);

const status = $("authStatus");

function say(message) {
  if (status) status.textContent = message;
}

function setLoading(form, loading) {
  const button = form?.querySelector('button[type="submit"]');
  if (button) {
    button.disabled = loading;
    button.textContent = loading ? "অপেক্ষা করুন..." : button.dataset.originalText;
  }
}

document.querySelectorAll('button[type="submit"]').forEach((button) => {
  button.dataset.originalText = button.textContent;
});

// ----------------------------------
// প্যানেল পরিবর্তন
// ----------------------------------

function showPanel(panelName) {
  $("signupPanel").hidden = panelName !== "signup";
  $("loginPanel").hidden = panelName !== "login";
  $("forgotPanel").hidden = panelName !== "forgot";

  $("tabSignupBtn").classList.toggle("active", panelName === "signup");
  $("tabLoginBtn").classList.toggle("active", panelName === "login");

  say("");
}

$("tabSignupBtn").addEventListener("click", () => {
  showPanel("signup");
});

$("tabLoginBtn").addEventListener("click", () => {
  showPanel("login");
});

$("openForgotBtn").addEventListener("click", () => {
  showPanel("forgot");
});

$("openForgotBtnLogin").addEventListener("click", () => {
  showPanel("forgot");
});

$("backToLoginBtn").addEventListener("click", () => {
  showPanel("login");
});

// ----------------------------------
// পাসওয়ার্ড দেখানো / লুকানো
// ----------------------------------

document.querySelectorAll("[data-toggle-pass]").forEach((button) => {
  button.addEventListener("click", () => {
    const input = $(button.dataset.togglePass);

    if (!input) return;

    const showing = input.type === "password";

    input.type = showing ? "text" : "password";
    button.textContent = showing ? "লুকান" : "দেখুন";
    button.setAttribute(
      "aria-label",
      showing ? "পাসওয়ার্ড লুকান" : "পাসওয়ার্ড দেখুন"
    );
  });
});

// ----------------------------------
// প্রোফাইল ছবি প্রিভিউ
// ----------------------------------

let previewUrl = null;

$("regPhoto").addEventListener("change", () => {
  const file = $("regPhoto").files[0];
  const preview = $("regAvatarPreview");
  const placeholder = $("regAvatarPlaceholder");

  if (previewUrl) {
    URL.revokeObjectURL(previewUrl);
    previewUrl = null;
  }

  if (!file) {
    preview.hidden = true;
    placeholder.hidden = false;
    preview.removeAttribute("src");
    return;
  }

  if (!file.type.startsWith("image/")) {
    say("অনুগ্রহ করে একটি ছবি নির্বাচন করুন।");
    $("regPhoto").value = "";
    return;
  }

  if (file.size > 5 * 1024 * 1024) {
    say("ছবির আকার ৫ MB-এর কম হতে হবে।");
    $("regPhoto").value = "";
    return;
  }

  previewUrl = URL.createObjectURL(file);
  preview.src = previewUrl;
  preview.hidden = false;
  placeholder.hidden = true;
});

// ----------------------------------
// ব্যবহারকারীর প্রোফাইল সংরক্ষণ
// ----------------------------------

async function saveUserProfile(user, profile) {
  await set(ref(db, `users/${user.uid}`), {
    uid: user.uid,
    name: profile.name,
    email: user.email || "",
    phone: profile.phone || "",
    photoURL: profile.photoURL || "",
    bio: "",
    createdAt: serverTimestamp(),
    profileUpdatedAt: Date.now()
  });
}

// ----------------------------------
// নতুন অ্যাকাউন্ট তৈরি
// ----------------------------------

$("signupForm").addEventListener("submit", async (event) => {
  event.preventDefault();

  const form = event.currentTarget;

  const name = $("regName").value.trim();
  const email = $("regEmail").value.trim();
  const phone = $("regPhone").value.trim();
  const password = $("regPass").value;
  const confirmPassword = $("regRePass").value;
  const photo = $("regPhoto").files[0];

  if (!name || !email || !password) {
    say("সব প্রয়োজনীয় তথ্য পূরণ করুন।");
    return;
  }

  if (password.length < 6) {
    say("পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের হতে হবে।");
    return;
  }

  if (password !== confirmPassword) {
    say("দুটি পাসওয়ার্ড মিলছে না।");
    return;
  }

  if (photo) {
    if (!photo.type.startsWith("image/")) {
      say("প্রোফাইল ছবির ফাইল সঠিক নয়।");
      return;
    }

    if (photo.size > 5 * 1024 * 1024) {
      say("প্রোফাইল ছবির আকার ৫ MB-এর কম হতে হবে।");
      return;
    }
  }

  setLoading(form, true);
  say("অ্যাকাউন্ট তৈরি হচ্ছে...");

  let accountCreated = false;

  try {
    const credential = await createUserWithEmailAndPassword(
      auth,
      email,
      password
    );

    const user = credential.user;
    accountCreated = true;

    await updateProfile(user, {
      displayName: name
    });

    let photoURL = "";

    // প্রথমে সাধারণ প্রোফাইল সংরক্ষণ
    await saveUserProfile(user, {
      name,
      phone,
      photoURL
    });

    // ঐচ্ছিক প্রোফাইল ছবি আপলোড
    if (photo) {
      const safeName = photo.name.replace(/[^a-zA-Z0-9._-]/g, "_");

      const imageRef = storageRef(
        storage,
        `profile-photos/${user.uid}/${Date.now()}_${safeName}`
      );

      await uploadBytes(imageRef, photo, {
        contentType: photo.type
      });

      photoURL = await getDownloadURL(imageRef);

      await updateProfile(user, {
        photoURL
      });

      await update(ref(db, `users/${user.uid}`), {
        photoURL,
        profileUpdatedAt: Date.now()
      });
    }

    say("অ্যাকাউন্ট তৈরি হয়েছে। ড্যাশবোর্ডে নেওয়া হচ্ছে...");

    window.location.replace("./dashboard.html");

  } catch (error) {
    console.error("Signup error:", error);

    if (accountCreated) {
      say(
        "অ্যাকাউন্ট তৈরি হয়েছে, কিন্তু কিছু প্রোফাইল তথ্য সংরক্ষণ হয়নি। আবার লগইন করে চেষ্টা করুন।"
      );
    } else {
      say(getFriendlyError(error));
    }

  } finally {
    setLoading(form, false);
  }
});

// ----------------------------------
// লগইন
// ----------------------------------

$("loginForm").addEventListener("submit", async (event) => {
  event.preventDefault();

  const form = event.currentTarget;

  const email = $("loginEmail").value.trim();
  const password = $("loginPass").value;

  if (!email || !password) {
    say("ইমেইল ও পাসওয়ার্ড লিখুন।");
    return;
  }

  setLoading(form, true);
  say("লগইন করা হচ্ছে...");

  try {
    await signInWithEmailAndPassword(auth, email, password);

    say("লগইন সফল হয়েছে।");

    window.location.replace("./dashboard.html");

  } catch (error) {
    console.error("Login error:", error);
    say(getFriendlyError(error));

  } finally {
    setLoading(form, false);
  }
});

// ----------------------------------
// পাসওয়ার্ড রিসেট
// ----------------------------------

$("forgotForm").addEventListener("submit", async (event) => {
  event.preventDefault();

  const form = event.currentTarget;
  const email = $("forgotEmail").value.trim();

  if (!email) {
    say("আপনার ইমেইল ঠিকানা লিখুন।");
    return;
  }

  setLoading(form, true);
  say("রিসেট লিংক পাঠানো হচ্ছে...");

  try {
    await sendPasswordResetEmail(auth, email);

    say("ইমেইলটি সঠিক হলে পাসওয়ার্ড রিসেট লিংক পাঠানো হয়েছে।");

  } catch (error) {
    console.error("Password reset error:", error);
    say(getFriendlyError(error));

  } finally {
    setLoading(form, false);
  }
});

// ----------------------------------
// Firebase error message
// ----------------------------------

function getFriendlyError(error) {
  const code = error?.code || "";

  const messages = {
    "auth/email-already-in-use":
      "এই ইমেইল দিয়ে আগে থেকেই অ্যাকাউন্ট আছে।",

    "auth/invalid-email":
      "ইমেইল ঠিকানাটি সঠিক নয়।",

    "auth/weak-password":
      "আরও শক্তিশালী পাসওয়ার্ড ব্যবহার করুন।",

    "auth/user-not-found":
      "এই ইমেইলে কোনো অ্যাকাউন্ট পাওয়া যায়নি।",

    "auth/wrong-password":
      "পাসওয়ার্ড সঠিক নয়।",

    "auth/invalid-credential":
      "ইমেইল অথবা পাসওয়ার্ড সঠিক নয়।",

    "auth/too-many-requests":
      "অনেকবার চেষ্টা করা হয়েছে। কিছুক্ষণ পরে আবার চেষ্টা করুন।",

    "auth/network-request-failed":
      "ইন্টারনেট সংযোগ পরীক্ষা করে আবার চেষ্টা করুন।",

    "auth/operation-not-allowed":
      "Firebase Console-এ Email/Password Login চালু করতে হবে।"
  };

  return messages[code] || "কাজটি সম্পন্ন হয়নি। Firebase সংযোগ ও সেটিং পরীক্ষা করুন।";
}
