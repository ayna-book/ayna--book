
import { auth, firestore, storage } from "./firebase.js";

import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  sendPasswordResetEmail,
  updateProfile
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

const $ = id => document.getElementById(id);

const statusBox = $("authStatus");
let busy = false;

function status(message, type = "info") {
  if (!statusBox) return;

  statusBox.textContent = message;
  statusBox.className = `status show ${type}`;
}

function speak(message) {
  if (!("speechSynthesis" in window)) return;

  window.speechSynthesis.cancel();

  const utterance = new SpeechSynthesisUtterance(message);
  utterance.lang = "bn-BD";
  utterance.rate = 0.90;
  utterance.pitch = 1.05;

  const voices = window.speechSynthesis.getVoices();

  const bengaliVoice = voices.find(v =>
    v.lang.toLowerCase().startsWith("bn")
  );

  if (bengaliVoice) {
    utterance.voice = bengaliVoice;
  }

  window.speechSynthesis.speak(utterance);
}

function warn(message) {
  status(message, "error");
  speak(message);
}

function digits(value) {
  return String(value).replace(/[০-৯]/g, d =>
    "০১২৩৪৫৬৭৮৯".indexOf(d)
  );
}

function friendlyError(error) {
  const messages = {
    "auth/email-already-in-use":
      "এই ইমেইলে অ্যাকাউন্ট আগে থেকেই আছে।",

    "auth/invalid-email":
      "সঠিক ইমেইল ঠিকানা লিখুন।",

    "auth/weak-password":
      "পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের হতে হবে।",

    "auth/operation-not-allowed":
      "Firebase Console-এ Email/Password চালু করুন।",

    "auth/invalid-credential":
      "ইমেইল অথবা পাসওয়ার্ড ভুল।",

    "auth/user-not-found":
      "এই ইমেইলে কোনো অ্যাকাউন্ট পাওয়া যায়নি।",

    "auth/wrong-password":
      "পাসওয়ার্ড সঠিক নয়।",

    "auth/network-request-failed":
      "ইন্টারনেট সংযোগ পরীক্ষা করুন।",

    "permission-denied":
      "Firestore Rules অনুমতি দেয়নি।",

    "storage/unauthorized":
      "Storage Rules অনুমতি দেয়নি।",

    "storage/canceled":
      "ছবি আপলোড বাতিল হয়েছে।"
  };

  return messages[error.code] ||
    error.message ||
    "অজানা সমস্যা হয়েছে।";
}

// প্রোফাইল ছবির প্রিভিউ
$("regPhoto")?.addEventListener("change", event => {
  const file = event.target.files?.[0];
  const preview = $("regAvatarPreview");

  if (!preview) return;

  if (!file) {
    preview.hidden = true;
    return;
  }

  if (
    !file.type.startsWith("image/") ||
    file.size > 5 * 1024 * 1024
  ) {
    warn("প্রোফাইল ছবি ৫ MB-এর মধ্যে হতে হবে।");

    event.target.value = "";
    preview.hidden = true;
    return;
  }

  if (preview.dataset.objectUrl) {
    URL.revokeObjectURL(preview.dataset.objectUrl);
  }

  const objectUrl = URL.createObjectURL(file);

  preview.dataset.objectUrl = objectUrl;
  preview.src = objectUrl;
  preview.hidden = false;
});

// রেজিস্ট্রেশন
$("signupForm")?.addEventListener("submit", async event => {
  event.preventDefault();

  if (busy) return;

  const name = $("regName").value.trim();
  const email = $("regEmail").value.trim().toLowerCase();
  const phone = digits($("regPhone").value.trim());
  const password = $("regPass").value;
  const repeat = $("regRePass").value;
  const file = $("regPhoto").files?.[0];

  // নাম যাচাই
  if (name.length < 2) {
    return warn("সঠিক পূর্ণ নাম লিখুন।");
  }

  // ইমেইল যাচাই
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return warn("সঠিক ইমেইল ঠিকানা লিখুন।");
  }

  // বাংলাদেশি মোবাইল নম্বর যাচাই
  if (!/^(?:\+?88)?01[3-9]\d{8}$/.test(phone)) {
    return warn("সঠিক বাংলাদেশি মোবাইল নম্বর লিখুন।");
  }

  // পাসওয়ার্ড যাচাই
  if (password.length < 6) {
    return warn("পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের দিন।");
  }

  if (password !== repeat) {
    return warn("পাসওয়ার্ড দুটি এক নয়। আবার লিখুন।");
  }

  // ছবি যাচাই
  if (
    file &&
    (
      !file.type.startsWith("image/") ||
      file.size > 5 * 1024 * 1024
    )
  ) {
    return warn("ছবি ৫ MB-এর মধ্যে হতে হবে।");
  }

  busy = true;

  const button = $("registerBtn");

  if (button) {
    button.disabled = true;
    button.textContent = "অ্যাকাউন্ট তৈরি হচ্ছে…";
  }

  let userCreated = false;

  try {
    // Firebase Authentication অ্যাকাউন্ট তৈরি
    const credential = await createUserWithEmailAndPassword(
      auth,
      email,
      password
    );

    const user = credential.user;
    userCreated = true;

    let photoURL = "";

    // ঐচ্ছিক ছবি আপলোড
    if (file) {
      try {
        const safeName = file.name.replace(/[^\w.-]/g, "_");

        const imageRef = storageRef(
          storage,
          `profilePhotos/${user.uid}/${Date.now()}_${safeName}`
        );

        await uploadBytes(imageRef, file, {
          contentType: file.type
        });

        photoURL = await getDownloadURL(imageRef);

      } catch (uploadError) {
        console.warn("Profile photo upload failed:", uploadError);
        status(
          "অ্যাকাউন্ট তৈরি হচ্ছে, তবে ছবি আপলোড হয়নি।",
          "error"
        );
      }
    }

    // Firebase Auth প্রোফাইল আপডেট
    await updateProfile(user, {
      displayName: name,
      photoURL
    });

    // Firestore-এ ব্যবহারকারীর তথ্য সংরক্ষণ
    await setDoc(
      doc(firestore, "users", user.uid),
      {
        uid: user.uid,
        name,
        email,
        phone,
        photoURL,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      }
    );

    status(
      "অ্যাকাউন্ট সফলভাবে তৈরি হয়েছে। ড্যাশবোর্ডে নেওয়া হচ্ছে…",
      "success"
    );

    $("signupForm").reset();

    const preview = $("regAvatarPreview");

    if (preview) {
      preview.hidden = true;

      if (preview.dataset.objectUrl) {
        URL.revokeObjectURL(preview.dataset.objectUrl);
        delete preview.dataset.objectUrl;
      }
    }

    // createUserWithEmailAndPassword ব্যবহারকারীকে লগইনও করে।
    setTimeout(() => {
      location.replace("./dashboard.html");
    }, 900);

  } catch (error) {
    console.error("Registration error:", error);

    if (userCreated) {
      status(
        "Authentication অ্যাকাউন্ট তৈরি হয়েছে, কিন্তু Firestore-এ প্রোফাইল সংরক্ষণ হয়নি। Firebase Firestore Rules পরীক্ষা করুন। " +
        friendlyError(error),
        "error"
      );
    } else {
      warn(friendlyError(error));
    }

  } finally {
    busy = false;

    if (button) {
      button.disabled = false;
      button.textContent = "অ্যাকাউন্ট তৈরি করুন";
    }
  }
});

// লগইন
$("loginForm")?.addEventListener("submit", async event => {
  event.preventDefault();

  if (busy) return;

  const email = $("loginEmail").value.trim().toLowerCase();
  const password = $("loginPass").value;

  if (!email || !password) {
    return warn("ইমেইল ও পাসওয়ার্ড লিখুন।");
  }

  busy = true;

  const button = $("loginBtn");

  if (button) {
    button.disabled = true;
    button.textContent = "লগইন হচ্ছে…";
  }

  try {
    await signInWithEmailAndPassword(
      auth,
      email,
      password
    );

    status("লগইন সফল হয়েছে।", "success");

    location.replace("./dashboard.html");

  } catch (error) {
    console.error("Login error:", error);
    warn(friendlyError(error));

  } finally {
    busy = false;

    if (button) {
      button.disabled = false;
      button.textContent = "লগইন";
    }
  }
});

// পাসওয়ার্ড রিসেট
$("forgotForm")?.addEventListener("submit", async event => {
  event.preventDefault();

  if (busy) return;

  const email = $("forgotEmail").value.trim().toLowerCase();

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return warn("সঠিক ইমেইল ঠিকানা লিখুন।");
  }

  busy = true;

  const button = $("forgotBtn");

  if (button) {
    button.disabled = true;
    button.textContent = "পাঠানো হচ্ছে…";
  }

  try {
    await sendPasswordResetEmail(auth, email);

    status(
      "পাসওয়ার্ড রিসেট লিংক আপনার ইমেইলে পাঠানো হয়েছে।",
      "success"
    );

  } catch (error) {
    console.error("Password reset error:", error);
    warn(friendlyError(error));

  } finally {
    busy = false;

    if (button) {
      button.disabled = false;
      button.textContent = "রিসেট লিংক পাঠান";
    }
  }
});
