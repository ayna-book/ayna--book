
/* =====================================================
   🌐 AYNA BOOK
   USER PROFILE SYSTEM
   File: profile.js
   Firebase SDK: 10.12.2
   ===================================================== */

import {
  auth,
  database,
  authReady
} from "./firebase-init.js";

import {
  onAuthStateChanged,
  reload,
  signOut
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";

import {
  ref,
  get
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-database.js";

// =====================================================
// HTML ELEMENTS
// =====================================================

const $ = (id) => document.getElementById(id);

const status = $("status");
const profilePhoto = $("profilePhoto");
const profileName = $("profileName");
const profileBio = $("profileBio");

const profileId = $("profileId");
const profileEmail = $("profileEmail");
const profilePhone = $("profilePhone");
const profileCountry = $("profileCountry");
const profileAccountStatus = $("profileAccountStatus");
const profileVerification = $("profileVerification");
const profilePlan = $("profilePlan");

const logoutButton = $("logoutButton");

// =====================================================
// SETTINGS
// =====================================================

const DEFAULT_PHOTO =
  "https://placehold.co/125x125/222222/D4AF37?text=AYNA";

let currentUser = null;
let profileLoading = false;

// =====================================================
// STATUS MESSAGE
// =====================================================

function showStatus(message, type = "info") {
  if (!status) return;

  status.textContent = message;

  status.style.color =
    type === "success" ? "#50df91" :
    type === "error" ? "#ff6464" :
    "#FFE28A";
}

// =====================================================
// SAFE TEXT
// =====================================================

function safeText(value, fallback = "—") {
  if (
    value === null ||
    value === undefined ||
    String(value).trim() === ""
  ) {
    return fallback;
  }

  return String(value);
}

// =====================================================
// PROFILE PHOTO
// =====================================================

function setProfilePhoto(url) {
  if (!profilePhoto) return;

  profilePhoto.onerror = () => {
    profilePhoto.onerror = null;
    profilePhoto.src = DEFAULT_PHOTO;
  };

  profilePhoto.src = safeText(url, DEFAULT_PHOTO);
}

// =====================================================
// DISPLAY PROFILE INFORMATION
// =====================================================

function displayProfile(data, user) {
  const name = safeText(
    data.fullName ||
    data.name ||
    data.displayName ||
    user.displayName,
    "AYNA BOOK User"
  );

  const email = safeText(
    user.email || data.email
  );

  const phone = safeText(
    data.phone || user.phoneNumber
  );

  const country = safeText(
    data.country
  );

  const aynaId = safeText(
    data.aynaId
  );

  const accountStatus = safeText(
    data.accountStatus || data.status,
    "active"
  );

  const plan = safeText(
    data.plan,
    "free"
  );

  const bioText = safeText(
    data.bio,
    "এই ব্যবহারকারী এখনো কোনো পরিচিতি যোগ করেননি।"
  );

  // Name
  if (profileName) {
    profileName.textContent = name;
  }

  // Bio
  if (profileBio) {
    profileBio.textContent = bioText;
  }

  // Photo
  setProfilePhoto(
    data.photoURL ||
    user.photoURL ||
    DEFAULT_PHOTO
  );

  // AYNA ID
  if (profileId) {
    profileId.textContent = aynaId;
  }

  // Email
  if (profileEmail) {
    profileEmail.textContent = email;
  }

  // Phone
  if (profilePhone) {
    profilePhone.textContent = phone;
  }

  // Country
  if (profileCountry) {
    profileCountry.textContent = country;
  }

  // Account Status
  if (profileAccountStatus) {
    profileAccountStatus.textContent = accountStatus;
  }

  // Email Verification
  if (profileVerification) {
    if (user.emailVerified) {
      profileVerification.textContent = "✓ Verified";
      profileVerification.className = "detail-value verified";
    } else {
      profileVerification.textContent = "⚠ Not Verified";
      profileVerification.className = "detail-value unverified";
    }
  }

  // Membership Plan
  if (profilePlan) {
    profilePlan.textContent = plan.toUpperCase();
  }
}

// =====================================================
// LOAD USER PROFILE
// =====================================================

async function loadProfile(user) {
  if (!user || profileLoading) return;

  profileLoading = true;

  showStatus("AYNA BOOK প্রোফাইল লোড হচ্ছে...");

  try {
    await reload(user);

    currentUser = auth.currentUser;

    if (!currentUser) {
      window.location.replace("./login.html");
      return;
    }

    // Email verification check
    if (!currentUser.emailVerified) {
      window.location.replace("./verify-email.html");
      return;
    }

    const userRef = ref(
      database,
      "users/" + currentUser.uid
    );

    const snapshot = await get(userRef);

    if (!snapshot.exists()) {
      showStatus(
        "আপনার প্রোফাইলের তথ্য পাওয়া যায়নি।",
        "error"
      );
      return;
    }

    const data = snapshot.val() || {};

    displayProfile(data, currentUser);

    showStatus(
      "✓ আপনার AYNA BOOK প্রোফাইল সফলভাবে লোড হয়েছে।",
      "success"
    );

  } catch (error) {
    console.error("Profile Loading Error:", error);

    if (error.code === "PERMISSION_DENIED") {
      showStatus(
        "Firebase Database Rules অনুমতি দিচ্ছে না।",
        "error"
      );
    } else {
      showStatus(
        "প্রোফাইল লোড করা যায়নি। ইন্টারনেট সংযোগ পরীক্ষা করুন।",
        "error"
      );
    }

  } finally {
    profileLoading = false;
  }
}

// =====================================================
// LOGOUT
// =====================================================

async function logoutUser() {
  if (!currentUser) {
    window.location.replace("./login.html");
    return;
  }

  const confirmed = window.confirm(
    "আপনি কি AYNA BOOK থেকে Logout করতে চান?"
  );

  if (!confirmed) return;

  if (logoutButton) {
    logoutButton.disabled = true;
    logoutButton.textContent = "Signing out...";
  }

  try {
    await signOut(auth);

    window.location.replace("./login.html");

  } catch (error) {
    console.error("Logout Error:", error);

    showStatus(
      "লগআউট করা যায়নি। আবার চেষ্টা করুন।",
      "error"
    );

    if (logoutButton) {
      logoutButton.disabled = false;
      logoutButton.textContent = "Logout";
    }
  }
}

// =====================================================
// AUTHENTICATION INITIALIZATION
// =====================================================

async function startProfile() {
  try {
    await authReady;

    onAuthStateChanged(auth, async (user) => {
      if (!user) {
        window.location.replace("./login.html");
        return;
      }

      currentUser = user;

      await loadProfile(user);
    });

  } catch (error) {
    console.error("Firebase Auth Error:", error);

    showStatus(
      "Firebase Authentication সংযোগ ব্যর্থ হয়েছে।",
      "error"
    );
  }
}

// =====================================================
// EVENT LISTENERS
// =====================================================

if (logoutButton) {
  logoutButton.addEventListener(
    "click",
    logoutUser
  );
}

// =====================================================
// START AYNA BOOK PROFILE
// =====================================================

startProfile();

console.log(
  "🌐 AYNA BOOK Profile System Successfully Loaded"
);
