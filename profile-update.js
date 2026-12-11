
import {
  onAuthStateChanged,
  updateProfile,
  updateEmail,
  reload
} from "https://www.gstatic.com/firebasejs/11.10.0/firebase-auth.js";

import {
  doc,
  setDoc,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/11.10.0/firebase-firestore.js";

import {
  auth,
  firestore,
  authPersistenceReady
} from "./firebase-init.js";

const nameInput = document.getElementById("editDisplayName");
const emailInput = document.getElementById("editEmail");
const bioInput = document.getElementById("editBio");
const phoneInput = document.getElementById("editPhone");

const saveButton = document.getElementById("saveProfileBtn");
const statusMessage = document.getElementById("profileUpdateStatus");

let currentUser = null;

function showStatus(message, success = false) {
  if (!statusMessage) return;

  statusMessage.textContent = message;
  statusMessage.style.color = success ? "#39d98a" : "#ff6b6b";
}

function fillProfile(user) {
  if (nameInput) {
    nameInput.value = user.displayName || "";
  }

  if (emailInput) {
    emailInput.value = user.email || "";
  }
}

async function loadExtraProfile(user) {
  try {
    const { getDoc } = await import(
      "https://www.gstatic.com/firebasejs/11.10.0/firebase-firestore.js"
    );

    const profileRef = doc(firestore, "users", user.uid);
    const profileSnapshot = await getDoc(profileRef);

    if (profileSnapshot.exists()) {
      const data = profileSnapshot.data();

      if (bioInput) bioInput.value = data.bio || "";
      if (phoneInput) phoneInput.value = data.phone || "";
    }
  } catch (error) {
    console.error("Profile data loading error:", error);
    showStatus("অতিরিক্ত প্রোফাইল তথ্য লোড করা যায়নি।");
  }
}

saveButton?.addEventListener("click", async () => {
  if (!currentUser) {
    showStatus("প্রথমে লগইন করুন।");
    return;
  }

  const displayName = nameInput?.value.trim() || "";
  const email = emailInput?.value.trim() || "";
  const bio = bioInput?.value.trim() || "";
  const phone = phoneInput?.value.trim() || "";

  if (displayName.length < 2) {
    showStatus("নাম কমপক্ষে ২ অক্ষরের হতে হবে।");
    return;
  }

  if (!email) {
    showStatus("ইমেইল লিখুন।");
    return;
  }

  if (displayName.length > 80 || bio.length > 500 || phone.length > 30) {
    showStatus("কোনো একটি তথ্য অনুমোদিত সীমার চেয়ে বড় হয়েছে।");
    return;
  }

  try {
    saveButton.disabled = true;
    saveButton.textContent = "সংরক্ষণ হচ্ছে...";

    // Firebase Authentication-এ নাম আপডেট
    await updateProfile(currentUser, {
      displayName
    });

    // ইমেইল পরিবর্তন করলে Firebase-এর নিরাপত্তা যাচাই প্রয়োজন
    if (email !== currentUser.email) {
      showStatus(
        "ইমেইল পরিবর্তনের জন্য পুনরায় লগইন বা অতিরিক্ত যাচাই প্রয়োজন হতে পারে।"
      );

      await updateEmail(currentUser, email);
    }

    // Firestore-এ অতিরিক্ত প্রোফাইল তথ্য সংরক্ষণ
    const profileRef = doc(firestore, "users", currentUser.uid);

    await setDoc(profileRef, {
      displayName,
      email,
      bio,
      phone,
      photoURL: currentUser.photoURL || "",
      updatedAt: serverTimestamp()
    }, {
      merge: true
    });

    await reload(currentUser);

    showStatus("প্রোফাইল সফলভাবে আপডেট হয়েছে।", true);

  } catch (error) {
    console.error("Profile update error:", error);

    if (error.code === "auth/requires-recent-login") {
      showStatus("ইমেইল পরিবর্তনের আগে আবার লগইন করুন।");
    } else if (error.code === "auth/email-already-in-use") {
      showStatus("এই ইমেইল অন্য একটি অ্যাকাউন্টে ব্যবহার হচ্ছে।");
    } else if (error.code === "auth/invalid-email") {
      showStatus("সঠিক ইমেইল ঠিকানা লিখুন।");
    } else if (error.code === "permission-denied") {
      showStatus("Firestore-এ তথ্য সংরক্ষণের অনুমতি নেই।");
    } else {
      showStatus("প্রোফাইল আপডেট করা যায়নি। আবার চেষ্টা করুন।");
    }

  } finally {
    saveButton.disabled = false;
    saveButton.textContent = "প্রোফাইল সংরক্ষণ করুন";
  }
});

async function initializeProfileUpdate() {
  try {
    await authPersistenceReady;

    onAuthStateChanged(auth, async (user) => {
      currentUser = user;

      if (!user) {
        window.location.replace("./login.html");
        return;
      }

      fillProfile(user);
      await loadExtraProfile(user);
    });

  } catch (error) {
    console.error("Profile initialization error:", error);
    showStatus("প্রোফাইল চালু করা যায়নি।");
  }
}

initializeProfileUpdate();
