
import { auth, authPersistenceReady } from "./firebase-init.js";

import {
  onAuthStateChanged,
  reload,
  updateProfile,
  signOut
} from "https://www.gstatic.com/firebasejs/11.10.0/firebase-auth.js";

const avatar = document.getElementById("avatar");
const avatarInitial = document.getElementById("avatarInitial");

const profileName = document.getElementById("profileName");
const profileEmail = document.getElementById("profileEmail");

const infoName = document.getElementById("infoName");
const infoEmail = document.getElementById("infoEmail");
const infoVerification = document.getElementById("infoVerification");
const infoUid = document.getElementById("infoUid");

const editProfileBtn = document.getElementById("editProfileBtn");
const homeBtn = document.getElementById("homeBtn");
const logoutBtn = document.getElementById("logoutBtn");
const status = document.getElementById("status");

if (
  !avatar ||
  !avatarInitial ||
  !profileName ||
  !profileEmail ||
  !infoName ||
  !infoEmail ||
  !infoVerification ||
  !infoUid ||
  !editProfileBtn ||
  !homeBtn ||
  !logoutBtn ||
  !status
) {
  throw new Error("Profile HTML-এর প্রয়োজনীয় element পাওয়া যায়নি।");
}

let currentUser = null;
let profileReady = false;

function showStatus(message) {
  status.textContent = message;
}

function displayProfile(user) {
  const name = user.displayName || "AYNA BOOK ব্যবহারকারী";

  profileName.textContent = name;
  profileEmail.textContent = user.email || "ইমেইল পাওয়া যায়নি";

  infoName.textContent = name;
  infoEmail.textContent = user.email || "পাওয়া যায়নি";

  infoVerification.textContent = user.emailVerified
    ? "ভেরিফাই করা হয়েছে"
    : "ভেরিফাই করা হয়নি";

  infoUid.textContent = user.uid;

  avatarInitial.textContent = name.charAt(0).toUpperCase();

  // Firebase Auth-এ photoURL থাকলে ছবি দেখাবে
  if (user.photoURL) {
    const image = document.createElement("img");
    image.src = user.photoURL;
    image.alt = "প্রোফাইল ছবি";

    image.onerror = () => {
      image.remove();
      avatarInitial.hidden = false;
    };

    avatarInitial.hidden = true;
    avatar.replaceChildren(image);
  } else {
    avatar.replaceChildren(avatarInitial);
    avatarInitial.hidden = false;
  }
}

// লগইন অবস্থা পরীক্ষা
async function initializeProfile() {
  try {
    await authPersistenceReady;

    onAuthStateChanged(auth, async (user) => {
      currentUser = user;
      profileReady = false;

      if (!user) {
        window.location.replace("./login.html");
        return;
      }

      try {
        await reload(user);

        // নতুন করে রিলোডের পর ব্যবহারকারীর তথ্য নিন
        currentUser = auth.currentUser;

        if (!currentUser) {
          window.location.replace("./login.html");
          return;
        }

        // ইমেইল ভেরিফাই না হলে প্রোফাইল বন্ধ
        if (!currentUser.emailVerified) {
          window.location.replace("./verify-email.html");
          return;
        }

        displayProfile(currentUser);
        profileReady = true;

        showStatus("আপনার প্রোফাইল সফলভাবে লোড হয়েছে।");

      } catch (error) {
        console.error("Profile Loading Error:", error);
        showStatus("প্রোফাইল লোড করা যায়নি। আবার চেষ্টা করুন।");
      }
    });

  } catch (error) {
    console.error("Firebase Initialization Error:", error);
    showStatus("Firebase সংযোগ করা যায়নি।");
  }
}

// প্রোফাইলের নাম সম্পাদনা
editProfileBtn.addEventListener("click", async () => {
  if (!profileReady || !currentUser) return;

  const oldName = currentUser.displayName || "";

  const newName = window.prompt(
    "আপনার নতুন নাম লিখুন:",
    oldName
  );

  if (newName === null) return;

  const cleanName = newName.trim();

  if (cleanName.length < 2 || cleanName.length > 60) {
    showStatus("নাম ২ থেকে ৬০ অক্ষরের মধ্যে লিখুন।");
    return;
  }

  editProfileBtn.disabled = true;
  editProfileBtn.textContent = "আপডেট হচ্ছে...";

  try {
    await updateProfile(currentUser, {
      displayName: cleanName
    });

    displayProfile(currentUser);
    showStatus("আপনার প্রোফাইলের নাম আপডেট হয়েছে।");

  } catch (error) {
    console.error("Profile Update Error:", error);
    showStatus("নাম আপডেট করা যায়নি। আবার চেষ্টা করুন।");

  } finally {
    editProfileBtn.disabled = false;
    editProfileBtn.textContent = "প্রোফাইল সম্পাদনা";
  }
});

// হোম পেজ
homeBtn.addEventListener("click", () => {
  window.location.href = "./index.html";
});

// লগআউট
logoutBtn.addEventListener("click", async () => {
  logoutBtn.disabled = true;
  showStatus("লগআউট হচ্ছে...");

  try {
    await signOut(auth);
    window.location.replace("./login.html");

  } catch (error) {
    console.error("Profile Logout Error:", error);
    showStatus("লগআউট করা যায়নি। আবার চেষ্টা করুন।");
    logoutBtn.disabled = false;
  }
});

// পেজ চালু
initializeProfile();
