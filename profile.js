
/* =====================================================
   AYNA BOOK
   FILE: profile.js
   USER PROFILE MANAGEMENT
   FIREBASE SDK: 10.12.2
   ===================================================== */

import {
  auth,
  db,
  authPersistenceReady
} from "./firebase.js";

import {
  onAuthStateChanged,
  updateProfile,
  signOut,
  reload
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";

import {
  doc,
  getDoc,
  setDoc,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

// =====================================================
// 1. HTML ELEMENTS
// =====================================================

const profilePhoto = document.getElementById("profilePhoto");
const profileName = document.getElementById("profileName");
const profileEmail = document.getElementById("profileEmail");

const fullNameDisplay = document.getElementById("fullNameDisplay");
const countryDisplay = document.getElementById("countryDisplay");
const phoneDisplay = document.getElementById("phoneDisplay");

const verificationStatus =
  document.getElementById("verificationStatus");

const newName = document.getElementById("newName");
const saveButton = document.getElementById("saveProfile");
const logoutButton = document.getElementById("logoutBtn");
const message = document.getElementById("profileMessage");

let currentUser = null;

// =====================================================
// 2. MESSAGE
// =====================================================

function showMessage(text) {
  if (!message) return;

  message.textContent = text;
  message.style.display = "block";
}

// =====================================================
// 3. DEFAULT PROFILE PHOTO
// =====================================================

const DEFAULT_PHOTO =
  "https://ui-avatars.com/api/?name=AYNA+BOOK&background=111827&color=FFD700&size=256";

// =====================================================
// 4. LOAD USER PROFILE
// =====================================================

async function loadProfile(user) {
  currentUser = user;

  try {
    const userRef = doc(db, "users", user.uid);
    const snapshot = await getDoc(userRef);

    let data = {};

    if (snapshot.exists()) {
      data = snapshot.data();
    } else {
      data = {
        fullName: user.displayName || "AYNA BOOK User",
        email: user.email || "",
        country: "",
        phone: "",
        photoURL: user.photoURL || "",
        createdAt: serverTimestamp()
      };

      await setDoc(userRef, data, { merge: true });
    }

    const name =
      data.fullName ||
      user.displayName ||
      "AYNA BOOK User";

    if (profileName) {
      profileName.textContent = name;
    }

    if (fullNameDisplay) {
      fullNameDisplay.textContent = name;
    }

    if (profileEmail) {
      profileEmail.textContent = user.email || "";
    }

    if (countryDisplay) {
      countryDisplay.textContent =
        data.country || "তথ্য দেওয়া হয়নি";
    }

    if (phoneDisplay) {
      phoneDisplay.textContent =
        data.phone || "তথ্য দেওয়া হয়নি";
    }

    if (newName) {
      newName.value = name;
    }

    if (profilePhoto) {
      profilePhoto.src =
        data.photoURL ||
        user.photoURL ||
        DEFAULT_PHOTO;

      profilePhoto.onerror = () => {
        profilePhoto.src = DEFAULT_PHOTO;
      };
    }

    if (verificationStatus) {
      verificationStatus.textContent =
        user.emailVerified
          ? "✓ Email Verified"
          : "ইমেইল এখনো Verified হয়নি";
    }

  } catch (error) {
    console.error("Profile loading error:", error);
    showMessage(
      "প্রোফাইল লোড করা যায়নি। Firestore Rules পরীক্ষা করুন।"
    );
  }
}

// =====================================================
// 5. AUTHENTICATION STATE
// =====================================================

await authPersistenceReady;

onAuthStateChanged(auth, async user => {
  if (!user) {
    window.location.replace("login.html");
    return;
  }

  await reload(user);
  await loadProfile(user);
});

// =====================================================
// 6. UPDATE PROFILE NAME
// =====================================================

if (saveButton) {
  saveButton.addEventListener("click", async () => {

    if (!currentUser) {
      showMessage("আগে Login করুন।");
      return;
    }

    const name = newName?.value.trim() || "";

    if (name.length < 2) {
      showMessage("কমপক্ষে ২ অক্ষরের নাম লিখুন।");
      return;
    }

    if (name.length > 80) {
      showMessage("নাম ৮০ অক্ষরের বেশি হতে পারবে না।");
      return;
    }

    saveButton.disabled = true;
    saveButton.textContent = "সংরক্ষণ হচ্ছে...";

    try {
      await updateProfile(currentUser, {
        displayName: name
      });

      await setDoc(
        doc(db, "users", currentUser.uid),
        {
          fullName: name,
          updatedAt: serverTimestamp()
        },
        { merge: true }
      );

      if (profileName) {
        profileName.textContent = name;
      }

      if (fullNameDisplay) {
        fullNameDisplay.textContent = name;
      }

      showMessage("আপনার নাম সফলভাবে আপডেট হয়েছে।");

    } catch (error) {
      console.error("Profile update error:", error);

      showMessage(
        "নাম আপডেট করা যায়নি। Firebase Rules পরীক্ষা করুন।"
      );

    } finally {
      saveButton.disabled = false;
      saveButton.textContent = "পরিবর্তন সংরক্ষণ";
    }
  });
}

// =====================================================
// 7. LOGOUT
// =====================================================

if (logoutButton) {
  logoutButton.addEventListener("click", async () => {

    const confirmed = confirm(
      "আপনি কি AYNA BOOK থেকে Logout করতে চান?"
    );

    if (!confirmed) return;

    logoutButton.disabled = true;

    try {
      await signOut(auth);
      window.location.replace("login.html");

    } catch (error) {
      console.error("Logout error:", error);

      showMessage("Logout করা যায়নি। আবার চেষ্টা করুন।");

      logoutButton.disabled = false;
    }
  });
}

console.log("AYNA BOOK Profile module loaded.");
