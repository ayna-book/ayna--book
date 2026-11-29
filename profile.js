
/* =====================================================
   AYNA BOOK ★
   PROFILE JAVASCRIPT
   File: profile.js
   Firebase SDK: 13.4.0
   ===================================================== */

import {
  auth,
  database,
  authReady
} from "./firebase-init.js";

import {
  onAuthStateChanged,
  reload,
  signOut,
  sendEmailVerification
} from "https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js";

import {
  ref,
  get,
  update
} from "https://www.gstatic.com/firebasejs/13.4.0/firebase-database.js";


// =====================================================
// ELEMENTS
// =====================================================

const $ = id => document.getElementById(id);

const loading = $("loading");
const profileContent = $("profileContent");

const profilePhoto = $("profilePhoto");
const profileName = $("profileName");
const aynaId = $("aynaId");

const fullName = $("fullName");
const email = $("email");
const phone = $("phone");
const country = $("country");

const accountType = $("accountType");
const plan = $("plan");
const accountStatus = $("accountStatus");

const verificationStatus = $("verificationStatus");

const saveBtn = $("saveBtn");
const refreshBtn = $("refreshBtn");
const homeBtn = $("homeBtn");
const verifyBtn = $("verifyBtn");
const logoutBtn = $("logoutBtn");

const messageBox = $("message");


// =====================================================
// VARIABLES
// =====================================================

let currentUser = null;
let profileLoading = false;

const DEFAULT_PHOTO =
"https://ui-avatars.com/api/?name=AYNA+BOOK&background=0b1833&color=ffd700&size=300";


// =====================================================
// MESSAGE
// =====================================================

function showMessage(text, type = "info") {

  if (!messageBox) return;

  messageBox.textContent = text;
  messageBox.className = type;

}

function showLoading(text = "⏳ Loading AYNA Profile...") {

  loading.textContent = text;
  loading.style.display = "block";

  profileContent.style.display = "none";

}

function hideLoading() {

  loading.style.display = "none";
  profileContent.style.display = "block";

}


// =====================================================
// SAFE VALUE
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
// EMAIL VERIFICATION
// =====================================================

function updateVerification(user) {

  if (!user) return;

  if (user.emailVerified) {

    verificationStatus.textContent =
      "✓ Email Verified";

    verificationStatus.className =
      "status";

    verifyBtn.textContent =
      "✓ Email Verified";

    verifyBtn.disabled = true;

  } else {

    verificationStatus.textContent =
      "⚠ Email Not Verified";

    verificationStatus.className =
      "status unverified";

    verifyBtn.textContent =
      "📩 Verify Email";

    verifyBtn.disabled = false;

  }

}


// =====================================================
// PROFILE PHOTO
// =====================================================

function setPhoto(url) {

  profilePhoto.onerror = () => {

    profilePhoto.onerror = null;
    profilePhoto.src = DEFAULT_PHOTO;

  };

  profilePhoto.src =
    safeText(url, DEFAULT_PHOTO);

}


// =====================================================
// LOAD PROFILE
// =====================================================

async function loadProfile(user) {

  if (!user || profileLoading) return;

  profileLoading = true;

  showLoading();

  try {

    // Refresh Firebase Auth

    await reload(user);

    currentUser = auth.currentUser;

    if (!currentUser) {

      location.replace("./login.html");
      return;

    }


    // Read RTDB profile

    const userRef = ref(
      database,
      "users/" + currentUser.uid
    );

    const snapshot = await get(userRef);

    if (!snapshot.exists()) {

      showLoading(
        "❌ RTDB profile data পাওয়া যায়নি।"
      );

      return;

    }

    const data = snapshot.val() || {};


    // User information

    const name = safeText(
      data.fullName || currentUser.displayName,
      "AYNA BOOK User"
    );

    const userEmail = safeText(
      currentUser.email || data.email
    );

    const userPhone = safeText(
      data.phone || currentUser.phoneNumber
    );

    const userCountry = safeText(
      data.country,
      ""
    );

    const userAynaId = safeText(
      data.aynaId
    );


    // Display profile

    profileName.textContent = name;

    fullName.value = name;

    email.value = userEmail;

    phone.value = userPhone;

    country.value = userCountry;

    aynaId.textContent = userAynaId;

    accountType.value = safeText(
      data.accountType,
      "personal"
    );

    plan.value = safeText(
      data.plan,
      "free"
    );

    accountStatus.value = safeText(
      data.status,
      "active"
    );


    // Profile image

    setPhoto(
      data.photoURL ||
      currentUser.photoURL ||
      DEFAULT_PHOTO
    );


    // Verification

    updateVerification(currentUser);


    // Show page

    hideLoading();

    showMessage(
      "✓ AYNA BOOK Profile successfully loaded.",
      "success"
    );

  } catch (error) {

    console.error(
      "AYNA Profile Loading Error:",
      error
    );

    showLoading(
      "❌ Profile loading failed. " +
      (error.message || "")
    );

  } finally {

    profileLoading = false;

  }

}


// =====================================================
// AUTH INITIALIZATION
// =====================================================

async function startProfile() {

  try {

    await authReady;

  } catch (error) {

    console.error(
      "Firebase Auth initialization error:",
      error
    );

    showLoading(
      "Firebase connection failed."
    );

    return;

  }


  onAuthStateChanged(auth, async user => {

    if (!user) {

      location.replace("./login.html");
      return;

    }

    currentUser = user;

    await loadProfile(user);

  });

}


// =====================================================
// SAVE PROFILE
// =====================================================

saveBtn.addEventListener("click", async () => {

  if (!currentUser) {

    showMessage(
      "Please login again.",
      "error"
    );

    return;

  }


  const newCountry = country.value.trim();

  if (
    newCountry.length < 2 ||
    newCountry.length > 60
  ) {

    showMessage(
      "সঠিক Country নাম লিখুন।",
      "error"
    );

    country.focus();

    return;

  }


  saveBtn.disabled = true;

  saveBtn.textContent = "⏳ Saving...";


  try {

    const userRef = ref(
      database,
      "users/" + currentUser.uid
    );

    await update(userRef, {

      country: newCountry,

      updatedAt: Date.now()

    });


    showMessage(
      "✓ Profile successfully updated!",
      "success"
    );


  } catch (error) {

    console.error(
      "Profile Save Error:",
      error
    );

    showMessage(
      "Profile save failed. Firebase RTDB Rules পরীক্ষা করুন।",
      "error"
    );


  } finally {

    saveBtn.disabled = false;

    saveBtn.textContent =
      "💾 Save Profile";

  }

});


// =====================================================
// REFRESH PROFILE
// =====================================================

refreshBtn.addEventListener("click", async () => {

  if (!currentUser) return;

  await loadProfile(currentUser);

});


// =====================================================
// VERIFY EMAIL
// =====================================================

verifyBtn.addEventListener("click", async () => {

  try {

    const user = auth.currentUser;

    if (!user) {

      location.replace("./login.html");
      return;

    }

    await reload(user);

    if (auth.currentUser.emailVerified) {

      updateVerification(auth.currentUser);

      showMessage(
        "✓ Your Gmail is already verified.",
        "success"
      );

      return;

    }

    await sendEmailVerification(
      auth.currentUser
    );

    showMessage(
      "📩 Verification email sent. Check Gmail Inbox and Spam.",
      "success"
    );


  } catch (error) {

    console.error(
      "Email Verification Error:",
      error
    );

    showMessage(
      "Verification failed: " + error.message,
      "error"
    );

  }

});


// =====================================================
// HOME
// =====================================================

homeBtn.addEventListener("click", () => {

  location.href = "./index.html";

});


// =====================================================
// LOGOUT
// =====================================================

logoutBtn.addEventListener("click", async () => {

  const confirmed = confirm(
    "আপনি কি AYNA BOOK থেকে Logout করতে চান?"
  );

  if (!confirmed) return;

  logoutBtn.disabled = true;

  logoutBtn.textContent = "Signing out...";

  try {

    await signOut(auth);

    location.replace("./login.html");

  } catch (error) {

    console.error(
      "Logout Error:",
      error
    );

    logoutBtn.disabled = false;

    logoutBtn.textContent = "Logout";

    showMessage(
      "Logout failed: " + error.message,
      "error"
    );

  }

});


// =====================================================
// START PROFILE
// =====================================================

startProfile();
