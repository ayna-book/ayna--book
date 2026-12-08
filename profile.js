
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
  signOut
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";

import {
  doc,
  getDoc,
  setDoc,
  updateDoc,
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
  message.textContent = text;
  message.style.display = "block";
}

// =====================================================
// 3. LOAD USER PROFILE
// =====================================================

async function loadProfile(user) {
  currentUser = user;

  try {
    const userRef = doc(db, "users", user.uid);
    const snapshot = await getDoc(userRef);

    if (!snapshot.exists()) {
      showMessage("আপনার প্রোফাইলের তথ্য পাওয়া যায়নি।");
      return;
    }

    const data = snapshot.data();

    const name =
      data.fullName || user.displayName || "AYNA BOOK User";

    profileName.textContent = name;
    fullNameDisplay.textContent = name;

    profileEmail.textContent = user.email || "";

    countryDisplay.textContent =
      data.country || "তথ্য দেওয়া হয়নি";

    phoneDisplay.textContent =
      data.phone || "তথ্য দেওয়া হয়নি";

    newName.value = name;

    if (user.photoURL) {
      profilePhoto.src = user.photoURL;
    }

    verificationStatus.textContent =
      user.emailVerified
        ? "✓ Email Verified"
        : "Email এখনো Verified হয়নি";

  } catch (error) {
    console.error("Profile loading error:", error);
    showMessage("প্রোফাইল লোড করা যায়নি। Firebase Rules পরীক্ষা করুন।");
  }
}

// =====================================================
// 4. AUTHENTICATION STATE
// =====================================================

await authPersistenceReady;

onAuthStateChanged(auth, async user => {
  if (!user) {
    window.location.replace("login.html");
    return;
  }

  await loadProfile(user);
});

// =====================================================
// 5. UPDATE PROFILE NAME
// =====================================================

saveButton.addEventListener("click", async () => {
  if (!currentUser) {
    showMessage("আগে Login করুন।");
    return;
  }

  const name = newName.value.trim();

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

    profileName.textContent = name;
    fullNameDisplay.textContent = name;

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

// =====================================================
// 6. LOGOUT
// =====================================================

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

console.log("AYNA BOOK Profile module loaded.");
