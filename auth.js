
import { auth, db, storage } from "./firebase.js";

import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  sendPasswordResetEmail,
  updateProfile
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";

import {
  ref as dbRef,
  get,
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

function busy(form, value, label = "অপেক্ষা করুন…") {
  const button = form?.querySelector('button[type="submit"]');
  if (!button) return;

  if (value) {
    button.dataset.oldText = button.textContent;
    button.disabled = true;
    button.textContent = label;
  } else {
    button.disabled = false;
    if (button.dataset.oldText) {
      button.textContent = button.dataset.oldText;
    }
    delete button.dataset.oldText;
  }
}

function errorText(error) {
  const messages = {
    "auth/email-already-in-use":
      "এই ইমেইলে অ্যাকাউন্ট আগে থেকেই আছে। নতুন অ্যাকাউন্ট না খুলে লগইন করুন।",

    "auth/invalid-email":
      "সঠিক ইমেইল ঠিকানা লিখুন।",

    "auth/weak-password":
      "পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের হতে হবে।",

    "auth/user-not-found":
      "এই ইমেইলে কোনো অ্যাকাউন্ট পাওয়া যায়নি।",

    "auth/wrong-password":
      "পাসওয়ার্ড সঠিক নয়।",

    "auth/invalid-credential":
      "ইমেইল অথবা পাসওয়ার্ড সঠিক নয়।",

    "auth/too-many-requests":
      "অনেকবার চেষ্টা হয়েছে। কিছুক্ষণ পর আবার চেষ্টা করুন।",

    "auth/network-request-failed":
      "ইন্টারনেট সংযোগ পরীক্ষা করুন।",

    "database/permission-denied":
      "Firebase Database Rules অনুমতি দিচ্ছে না।",

    "storage/unauthorized":
      "ছবি আপলোডের অনুমতি নেই।"
  };

  return messages[error?.code] ||
    error?.message ||
    "কাজটি সম্পন্ন হয়নি। আবার চেষ্টা করুন।";
}

// প্যানেল পরিবর্তন
function showPanel(which) {
  if ($("signupPanel")) $("signupPanel").hidden = which !== "signup";
  if ($("loginPanel")) $("loginPanel").hidden = which !== "login";
  if ($("forgotPanel")) $("forgotPanel").hidden = which !== "forgot";

  $("tabSignupBtn")?.classList.toggle("active", which === "signup");
  $("tabLoginBtn")?.classList.toggle("active", which === "login");

  say("");
}

$("tabSignupBtn")?.addEventListener("click", () => showPanel("signup"));
$("tabLoginBtn")?.addEventListener("click", () => showPanel("login"));
$("openForgotBtn")?.addEventListener("click", () => showPanel("forgot"));
$("openForgotBtnLogin")?.addEventListener("click", () => showPanel("forgot"));
$("backToLoginBtn")?.addEventListener("click", () => showPanel("login"));

// পাসওয়ার্ড দেখানো ও লুকানো
document.querySelectorAll("[data-toggle-pass]").forEach(button => {
  button.addEventListener("click", () => {
    const field = $(button.dataset.togglePass);
    if (!field) return;

    field.type =
      field.type === "password" ? "text" : "password";

    button.textContent =
      field.type === "password" ? "দেখুন" : "লুকান";
  });
});

// প্রোফাইল ছবির Preview
const photoInput = $("regPhoto");

photoInput?.addEventListener("change", () => {
  const file = photoInput.files?.[0];
  const preview = $("regAvatarPreview");
  const placeholder = $("regAvatarPlaceholder");

  if (!file) {
    if (preview) {
      preview.removeAttribute("src");
      preview.hidden = true;
    }
    if (placeholder) placeholder.hidden = false;
    return;
  }

  if (!file.type.startsWith("image/") ||
      file.size > 5 * 1024 * 1024) {
    photoInput.value = "";
    say("শুধু ছবি নির্বাচন করুন। ছবির আকার ৫ MB-এর কম রাখুন।");
    return;
  }

  if (preview) {
    if (preview.dataset.objectUrl) {
      URL.revokeObjectURL(preview.dataset.objectUrl);
    }

    preview.dataset.objectUrl = URL.createObjectURL(file);
    preview.src = preview.dataset.objectUrl;
    preview.hidden = false;
  }

  if (placeholder) placeholder.hidden = true;
  say("");
});

// ছবি আপলোড ব্যর্থ হলেও নাম সংরক্ষণ চলবে
async function uploadProfilePhoto(user, file) {
  if (!file) return "";

  try {
    const extension = file.type === "image/png"
      ? "png"
      : file.type === "image/webp"
        ? "webp"
        : "jpg";

    const photoPath =
      `profilePhotos/${user.uid}/profile.${extension}`;

    const target = storageRef(storage, photoPath);

    const uploaded = await uploadBytes(target, file, {
      contentType: file.type
    });

    return await getDownloadURL(uploaded.ref);

  } catch (error) {
    console.error("AYNA BOOK photo upload error:", error);
    say("নাম সংরক্ষিত হচ্ছে। ছবি আপলোড হয়নি; পরে যোগ করতে পারবেন।");
    return "";
  }
}

// Authentication এবং Database-এ নাম নিশ্চিত করা
async function saveUserProfile(user, name, phone = "", photoURL = "") {
  const cleanName = String(name || "").trim();

  if (!cleanName) {
    throw new Error("প্রোফাইলের নাম পাওয়া যায়নি।");
  }

  // প্রথমে Firebase Authentication-এ নাম সংরক্ষণ
  await updateProfile(user, {
    displayName: cleanName,
    ...(photoURL ? { photoURL } : {})
  });

  // আগের তথ্য না মুছে শুধু প্রয়োজনীয় তথ্য আপডেট
  const profileRef = dbRef(db, `users/${user.uid}`);

  const snapshot = await get(profileRef);
  const oldProfile = snapshot.exists() ? snapshot.val() : {};

  const profileData = {
    uid: user.uid,
    name: cleanName,
    email: user.email || "",
    profileUpdatedAt: serverTimestamp()
  };

  if (phone) profileData.phone = phone;
  if (photoURL) profileData.photoURL = photoURL;

  if (!oldProfile.createdAt) {
    profileData.createdAt = serverTimestamp();
  }

  await update(profileRef, profileData);

  return cleanName;
}

// নতুন অ্যাকাউন্ট তৈরি
$("signupForm")?.addEventListener("submit", async event => {
  event.preventDefault();

  const form = event.currentTarget;

  const name = $("regName")?.value.trim() || "";
  const email = $("regEmail")?.value.trim() || "";
  const phone = $("regPhone")?.value.trim() || "";
  const password = $("regPass")?.value || "";
  const confirm = $("regRePass")?.value || "";
  const file = photoInput?.files?.[0] || null;

  if (!name || !email || !password || !confirm) {
    return say("প্রয়োজনীয় সব তথ্য পূরণ করুন।");
  }

  if (password.length < 6) {
    return say("পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের হতে হবে।");
  }

  if (password !== confirm) {
    return say("দুটি পাসওয়ার্ড মিলছে না।");
  }

  busy(form, true, "অ্যাকাউন্ট তৈরি হচ্ছে…");
  say("অ্যাকাউন্ট তৈরি হচ্ছে…");

  let createdUser = null;

  try {
    const result = await createUserWithEmailAndPassword(
      auth,
      email,
      password
    );

    createdUser = result.user;

    // ছবির আগে নাম Authentication-এ সংরক্ষণ
    await updateProfile(createdUser, {
      displayName: name
    });

    say("নাম সংরক্ষিত হয়েছে। প্রোফাইল তৈরি হচ্ছে…");

    // ছবি ঐচ্ছিক
    let photoURL = "";

    if (file) {
      photoURL = await uploadProfilePhoto(createdUser, file);
    }

    // Database-এ প্রোফাইল সংরক্ষণ
    await saveUserProfile(
      createdUser,
      name,
      phone,
      photoURL
    );

    say("অ্যাকাউন্ট ও নাম সফলভাবে সংরক্ষিত হয়েছে।");

    window.location.href = "./dashboard.html";

  } catch (error) {
    console.error("AYNA BOOK signup error:", error);

    if (createdUser) {
      say(
        "অ্যাকাউন্ট তৈরি হয়েছে, কিন্তু প্রোফাইল সম্পূর্ণ সংরক্ষণ হয়নি। " +
        "একই ইমেইল ও পাসওয়ার্ড দিয়ে লগইন করে নাম পুনরুদ্ধার করুন। " +
        errorText(error)
      );
    } else {
      say(errorText(error));
    }

  } finally {
    busy(form, false);
  }
});

// পুরোনো নামবিহীন অ্যাকাউন্ট পুনরুদ্ধারসহ Login
$("loginForm")?.addEventListener("submit", async event => {
  event.preventDefault();

  const form = event.currentTarget;

  const email = $("loginEmail")?.value.trim() || "";
  const password = $("loginPass")?.value || "";

  busy(form, true, "লগইন হচ্ছে…");
  say("লগইন হচ্ছে…");

  try {
    const result = await signInWithEmailAndPassword(
      auth,
      email,
      password
    );

    const user = result.user;

    // Authentication-এ আগে থেকেই নাম আছে কি না
    let name = user.displayName || "";

    // নাম না থাকলে ব্যবহারকারীর কাছ থেকে নাম নেওয়া
    if (!name) {
      name = window.prompt(
        "আপনার AYNA BOOK প্রোফাইলের নাম লিখুন:"
      ) || "";

      name = name.trim();

      if (!name) {
        say("নাম না দিলে প্রোফাইল সম্পূর্ণ করা যাবে না।");
        return;
      }
    }

    // পুরোনো Database প্রোফাইল থাকলে ফোন নম্বর ধরে রাখা
    const oldSnapshot = await get(
      dbRef(db, `users/${user.uid}`)
    );

    const oldProfile = oldSnapshot.exists()
      ? oldSnapshot.val()
      : {};

    await saveUserProfile(
      user,
      name,
      oldProfile.phone || "",
      user.photoURL || oldProfile.photoURL || ""
    );

    say("লগইন সফল। আপনার নাম ও প্রোফাইল যাচাই হয়েছে।");

    window.location.href = "./dashboard.html";

  } catch (error) {
    console.error("AYNA BOOK login/profile error:", error);
    say(errorText(error));

  } finally {
    busy(form, false);
  }
});

// পাসওয়ার্ড রিসেট
$("forgotForm")?.addEventListener("submit", async event => {
  event.preventDefault();

  const form = event.currentTarget;
  const email = $("forgotEmail")?.value.trim() || "";

  busy(form, true, "পাঠানো হচ্ছে…");
  say("রিসেট লিংক পাঠানো হচ্ছে…");

  try {
    await sendPasswordResetEmail(auth, email);

    say("পাসওয়ার্ড রিসেট লিংক আপনার ইমেইলে পাঠানো হয়েছে।");

  } catch (error) {
    console.error("AYNA BOOK password reset error:", error);
    say(errorText(error));

  } finally {
    busy(form, false);
  }
});
