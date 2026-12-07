
/* ============================================================
   AYNA BOOK ★
   FILE: profile.js

   PROFILE MANAGEMENT SYSTEM
   Firebase SDK: 10.12.2

   Features:
   1. Load user profile
   2. Edit profile
   3. Generate account QR
   4. Download QR
   5. Password reset email
   6. Secure logout
   ============================================================ */

import {
  auth,
  db,
  authPersistenceReady
} from "./firebase.js";

import {
  onAuthStateChanged,
  updateProfile,
  sendPasswordResetEmail,
  signOut
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";

import {
  ref,
  get,
  update
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-database.js";

/* ------------------------------------------------------------
   1. HTML ELEMENTS
------------------------------------------------------------ */

const profilePhoto = document.getElementById("profilePhoto");
const profileName = document.getElementById("profileName");
const profileEmail = document.getElementById("profileEmail");
const verificationStatus =
  document.getElementById("verificationStatus");

const accountType = document.getElementById("accountType");

const infoName = document.getElementById("infoName");
const infoEmail = document.getElementById("infoEmail");
const infoCountry = document.getElementById("infoCountry");
const infoPhone = document.getElementById("infoPhone");
const infoAccountType =
  document.getElementById("infoAccountType");

const editProfileButton =
  document.getElementById("editProfileButton");

const editProfileForm =
  document.getElementById("editProfileForm");

const editName = document.getElementById("editName");
const editCountry = document.getElementById("editCountry");
const editPhone = document.getElementById("editPhone");

const saveProfileButton =
  document.getElementById("saveProfileButton");

const cancelEditButton =
  document.getElementById("cancelEditButton");

const profileMessage =
  document.getElementById("profileMessage");

const generateQrButton =
  document.getElementById("generateQrButton");

const downloadQrButton =
  document.getElementById("downloadQrButton");

const qrCanvas =
  document.getElementById("profileQrCanvas");

const resetPasswordButton =
  document.getElementById("resetPasswordButton");

const logoutButton =
  document.getElementById("logoutButton");

/* ------------------------------------------------------------
   2. GLOBAL VARIABLES
------------------------------------------------------------ */

let currentUser = null;
let currentProfile = null;
let currentQrGenerated = false;

/* ------------------------------------------------------------
   3. MESSAGE HELPER
------------------------------------------------------------ */

function showMessage(message, type = "info") {
  profileMessage.textContent = message;

  const colors = {
    success: "#32d583",
    error: "#ff6464",
    info: "#ffd700"
  };

  profileMessage.style.color =
    colors[type] || colors.info;
}

/* ------------------------------------------------------------
   4. LOAD USER PROFILE
------------------------------------------------------------ */

async function loadProfile(user) {
  currentUser = user;

  showMessage("প্রোফাইল লোড হচ্ছে...", "info");

  try {
    const snapshot = await get(
      ref(db, `users/${user.uid}`)
    );

    if (!snapshot.exists()) {
      throw new Error(
        "আপনার প্রোফাইল ডেটা পাওয়া যায়নি।"
      );
    }

    currentProfile = snapshot.val();

    displayProfile(user, currentProfile);

    showMessage(
      "আপনার প্রোফাইল সফলভাবে লোড হয়েছে।",
      "success"
    );

  } catch (error) {
    console.error("Profile load error:", error);

    showMessage(
      error.message || "প্রোফাইল লোড করা যায়নি।",
      "error"
    );
  }
}

/* ------------------------------------------------------------
   5. DISPLAY PROFILE
------------------------------------------------------------ */

function displayProfile(user, profile) {
  const name =
    profile.fullName ||
    user.displayName ||
    "AYNA BOOK User";

  const email =
    user.email ||
    profile.email ||
    "";

  const country =
    profile.country || "তথ্য দেওয়া হয়নি";

  const phone =
    profile.phone || "তথ্য দেওয়া হয়নি";

  const type =
    profile.accountType || "personal";

  profileName.textContent = name;
  profileEmail.textContent = email;

  infoName.textContent = name;
  infoEmail.textContent = email;
  infoCountry.textContent = country;
  infoPhone.textContent = phone;

  const accountLabels = {
    personal: "Personal Account",
    business: "Business Account",
    vip: "VIP Account",
    vvip: "VVIP Account"
  };

  const accountLabel =
    accountLabels[type.toLowerCase()] ||
    "Personal Account";

  accountType.textContent = accountLabel;
  infoAccountType.textContent = accountLabel;

  if (profile.photoURL || user.photoURL) {
    profilePhoto.src =
      profile.photoURL || user.photoURL;
  }

  if (user.emailVerified) {
    verificationStatus.textContent =
      "✓ Email Verified";

    verificationStatus.classList.remove(
      "unverified"
    );

  } else {
    verificationStatus.textContent =
      "⚠ Email Not Verified";

    verificationStatus.classList.add(
      "unverified"
    );
  }

  editName.value = name;
  editCountry.value =
    profile.country || "";

  editPhone.value =
    profile.phone || "";
}

/* ------------------------------------------------------------
   6. OPEN EDIT PROFILE
------------------------------------------------------------ */

editProfileButton.addEventListener("click", () => {
  if (!currentUser) return;

  editProfileForm.classList.toggle("open");
});

/* ------------------------------------------------------------
   7. CANCEL EDIT
------------------------------------------------------------ */

cancelEditButton.addEventListener("click", () => {
  editProfileForm.classList.remove("open");

  if (currentUser && currentProfile) {
    displayProfile(currentUser, currentProfile);
  }
});

/* ------------------------------------------------------------
   8. SAVE PROFILE
------------------------------------------------------------ */

editProfileForm.addEventListener(
  "submit",
  async (event) => {
    event.preventDefault();

    if (!currentUser) return;

    try {
      saveProfileButton.disabled = true;

      saveProfileButton.textContent =
        "সংরক্ষণ হচ্ছে...";

      const name = editName.value.trim();
      const country = editCountry.value.trim();
      const phone = editPhone.value.trim();

      if (name.length < 2) {
        throw new Error(
          "সঠিক সম্পূর্ণ নাম লিখুন।"
        );
      }

      if (!country || !phone) {
        throw new Error(
          "দেশ ও ফোন নম্বর পূরণ করুন।"
        );
      }

      /* Update Firebase Authentication display name */
      await updateProfile(currentUser, {
        displayName: name
      });

      /* Update own RTDB profile */
      await update(
        ref(db, `users/${currentUser.uid}`),
        {
          fullName: name,
          country: country,
          phone: phone,
          updatedAt: Date.now()
        }
      );

      currentProfile = {
        ...currentProfile,
        fullName: name,
        country: country,
        phone: phone,
        updatedAt: Date.now()
      };

      displayProfile(
        currentUser,
        currentProfile
      );

      editProfileForm.classList.remove("open");

      showMessage(
        "আপনার প্রোফাইল সফলভাবে আপডেট হয়েছে।",
        "success"
      );

    } catch (error) {
      console.error(
        "Profile update error:",
        error
      );

      showMessage(
        error.message ||
        "প্রোফাইল আপডেট করা যায়নি।",
        "error"
      );

    } finally {
      saveProfileButton.disabled = false;

      saveProfileButton.textContent =
        "পরিবর্তন সংরক্ষণ করুন";
    }
  }
);

/* ------------------------------------------------------------
   9. GENERATE ACCOUNT QR CODE
------------------------------------------------------------ */

async function generateProfileQR() {
  if (!currentUser) {
    showMessage(
      "প্রথমে লগইন করুন।",
      "error"
    );
    return;
  }

  try {
    if (!window.QRCode) {
      throw new Error(
        "QR Code Library লোড হয়নি।"
      );
    }

    const profileUrl = new URL(
      "./profile.html",
      window.location.href
    );

    profileUrl.searchParams.set(
      "uid",
      currentUser.uid
    );

    await window.QRCode.toCanvas(
      qrCanvas,
      profileUrl.toString(),
      {
        width: 210,
        margin: 2,
        color: {
          dark: "#080d1b",
          light: "#ffffff"
        },
        errorCorrectionLevel: "H"
      }
    );

    currentQrGenerated = true;

    showMessage(
      "আপনার QR Code তৈরি হয়েছে।",
      "success"
    );

  } catch (error) {
    console.error("QR generation error:", error);

    showMessage(
      error.message ||
      "QR Code তৈরি করা যায়নি।",
      "error"
    );
  }
}

generateQrButton.addEventListener(
  "click",
  generateProfileQR
);

/* ------------------------------------------------------------
   10. DOWNLOAD QR CODE
------------------------------------------------------------ */

downloadQrButton.addEventListener("click", () => {
  if (!currentQrGenerated) {
    showMessage(
      "প্রথমে QR Code তৈরি করুন।",
      "error"
    );
    return;
  }

  try {
    const link = document.createElement("a");

    link.download = "ayna-book-profile-qr.png";

    link.href = qrCanvas.toDataURL(
      "image/png"
    );

    link.click();

    showMessage(
      "QR Code ডাউনলোড শুরু হয়েছে।",
      "success"
    );

  } catch (error) {
    showMessage(
      "QR Code ডাউনলোড করা যায়নি।",
      "error"
    );
  }
});

/* ------------------------------------------------------------
   11. PASSWORD RESET EMAIL
------------------------------------------------------------ */

resetPasswordButton.addEventListener(
  "click",
  async () => {
    if (!currentUser || !currentUser.email) return;

    try {
      resetPasswordButton.disabled = true;

      await sendPasswordResetEmail(
        auth,
        currentUser.email
      );

      showMessage(
        "পাসওয়ার্ড পরিবর্তনের লিংক আপনার ইমেইলে পাঠানো হয়েছে।",
        "success"
      );

    } catch (error) {
      console.error(
        "Password reset error:",
        error
      );

      showMessage(
        "পাসওয়ার্ড পরিবর্তনের ইমেইল পাঠানো যায়নি।",
        "error"
      );

    } finally {
      resetPasswordButton.disabled = false;
    }
  }
);

/* ------------------------------------------------------------
   12. LOGOUT
------------------------------------------------------------ */

logoutButton.addEventListener(
  "click",
  async () => {
    const confirmed = window.confirm(
      "আপনি কি AYNA BOOK থেকে লগআউট করতে চান?"
    );

    if (!confirmed) return;

    try {
      logoutButton.disabled = true;

      await signOut(auth);

      window.location.replace("./login.html");

    } catch (error) {
      console.error("Logout error:", error);

      showMessage(
        "লগআউট করা যায়নি। আবার চেষ্টা করুন।",
        "error"
      );

      logoutButton.disabled = false;
    }
  }
);

/* ------------------------------------------------------------
   13. AUTH STATE INITIALIZATION
------------------------------------------------------------ */

async function initializeProfile() {
  try {
    await authPersistenceReady;

    onAuthStateChanged(
      auth,
      async (user) => {
        if (!user) {
          window.location.replace("./login.html");
          return;
        }

        await loadProfile(user);
      },
      (error) => {
        console.error(
          "Auth state error:",
          error
        );

        showMessage(
          "অ্যাকাউন্ট যাচাই করা যায়নি।",
          "error"
        );
      }
    );

  } catch (error) {
    console.error(
      "Profile initialization error:",
      error
    );

    showMessage(
      "Firebase প্রস্তুত হয়নি।",
      "error"
    );
  }
}

initializeProfile();

console.log("AYNA BOOK Profile Manager Loaded.");
