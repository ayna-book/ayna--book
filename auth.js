
import { auth, firestore, storage } from "./firebase.js";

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
  ref,
  uploadBytes,
  getDownloadURL
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-storage.js";

const $ = id => document.getElementById(id);

let photoFile = null;

function status(message) {
  if ($("authStatus")) {
    $("authStatus").textContent = message;
  }
}

// PASSWORD SHOW / HIDE
document.querySelectorAll("[data-toggle-pass]").forEach(btn => {
  btn.addEventListener("click", () => {
    const input = $(btn.dataset.togglePass);
    if (!input) return;

    input.type =
      input.type === "password" ? "text" : "password";

    btn.textContent =
      input.type === "password" ? "👁️" : "🙈";
  });
});

// AUTH FORM NAVIGATION
function showForm(formId) {
  ["loginForm", "signupForm", "forgotForm"].forEach(id => {
    $(id)?.classList.toggle("hidden", id !== formId);
  });

  $("tabLoginBtn")?.classList.toggle(
    "gold-btn", formId === "loginForm"
  );

  $("tabSignupBtn")?.classList.toggle(
    "gold-btn", formId === "signupForm"
  );

  $("tabLoginBtn")?.classList.toggle(
    "secondary", formId !== "loginForm"
  );

  $("tabSignupBtn")?.classList.toggle(
    "secondary", formId !== "signupForm"
  );

  status("");
}

$("tabLoginBtn")?.addEventListener("click", () => {
  showForm("loginForm");
});

$("tabSignupBtn")?.addEventListener("click", () => {
  showForm("signupForm");
});

$("openForgotBtn")?.addEventListener("click", () => {
  showForm("forgotForm");
});

$("backToLoginBtn")?.addEventListener("click", () => {
  showForm("loginForm");
});

// PROFILE PHOTO PREVIEW
$("regPhoto")?.addEventListener("change", event => {
  photoFile = event.target.files?.[0] || null;

  if (!photoFile) return;

  if (!photoFile.type.startsWith("image/")) {
    photoFile = null;
    return status("শুধু ছবি নির্বাচন করুন।");
  }

  if (photoFile.size > 5 * 1024 * 1024) {
    photoFile = null;
    return status("ছবির সর্বোচ্চ সাইজ ৫ MB।");
  }

  const preview = $("regAvatarPreview");

  preview.src = URL.createObjectURL(photoFile);
  preview.classList.remove("hidden");
});

// REGISTRATION
$("signupForm")?.addEventListener("submit", async event => {
  event.preventDefault();

  const name = $("regName").value.trim();
  const email = $("regEmail").value.trim().toLowerCase();
  const phone = $("regPhone").value.trim();
  const password = $("regPass").value;
  const repeatPassword = $("regRePass").value;

  if (!name || !email || !phone) {
    return status("সব তথ্য পূরণ করুন।");
  }

  if (password.length < 6) {
    return status("পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের হতে হবে।");
  }

  if (password !== repeatPassword) {
    return status("❌ দুটি পাসওয়ার্ড মিলছে না।");
  }

  const button = event.submitter;
  if (button) button.disabled = true;

  try {
    const credential =
      await createUserWithEmailAndPassword(
        auth,
        email,
        password
      );

    const user = credential.user;

    let photoURL = "";

    if (photoFile) {
      const photoRef = ref(
        storage,
        `profilePhotos/${user.uid}/${Date.now()}_${photoFile.name}`
      );

      await uploadBytes(photoRef, photoFile);

      photoURL = await getDownloadURL(photoRef);
    }

    await updateProfile(user, {
      displayName: name,
      photoURL: photoURL || null
    });

    await setDoc(doc(firestore, "users", user.uid), {
      uid: user.uid,
      name,
      email,
      phone,
      photoURL,
      bio: "",
      createdAt: serverTimestamp()
    });

    status("✅ অ্যাকাউন্ট তৈরি হয়েছে।");

    location.replace("./dashboard.html");

  } catch (error) {
    status("❌ " + friendlyError(error));

  } finally {
    if (button) button.disabled = false;
  }
});

// LOGIN
$("loginForm")?.addEventListener("submit", async event => {
  event.preventDefault();

  const email = $("loginEmail").value.trim().toLowerCase();
  const password = $("loginPass").value;

  const button = event.submitter;
  if (button) button.disabled = true;

  try {
    await signInWithEmailAndPassword(
      auth,
      email,
      password
    );

    location.replace("./dashboard.html");

  } catch (error) {
    status("❌ " + friendlyError(error));

  } finally {
    if (button) button.disabled = false;
  }
});

// FORGOT PASSWORD
$("forgotForm")?.addEventListener("submit", async event => {
  event.preventDefault();

  const email = $("forgotEmail").value.trim().toLowerCase();

  try {
    await sendPasswordResetEmail(auth, email);

    status(
      "✅ পাসওয়ার্ড রিসেট লিংক আপনার ইমেইলে পাঠানো হয়েছে।"
    );

  } catch (error) {
    status("❌ " + friendlyError(error));
  }
});

// ERROR TRANSLATION
function friendlyError(error) {
  const messages = {
    "auth/email-already-in-use":
      "এই ইমেইলে ইতিমধ্যে অ্যাকাউন্ট রয়েছে।",

    "auth/invalid-email":
      "সঠিক ইমেইল ঠিকানা দিন।",

    "auth/weak-password":
      "আরও শক্তিশালী পাসওয়ার্ড দিন।",

    "auth/invalid-credential":
      "ইমেইল অথবা পাসওয়ার্ড সঠিক নয়।",

    "auth/too-many-requests":
      "অনেকবার চেষ্টা হয়েছে। পরে আবার চেষ্টা করুন।",

    "auth/network-request-failed":
      "ইন্টারনেট সংযোগ পরীক্ষা করুন।"
  };

  return messages[error.code] || error.message;
}

// AUTH SESSION CHECK
onAuthStateChanged(auth, user => {
  if (user && location.pathname.endsWith("index.html")) {
    location.replace("./dashboard.html");
  }
});
