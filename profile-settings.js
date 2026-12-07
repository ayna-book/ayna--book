
/* ============================================================
   AYNA BOOK ★
   PROFILE SETTINGS MANAGER
   File: profile-settings.js
   Firebase SDK: 10.12.2

   FEATURES:
   1. Login verification
   2. Load profile information
   3. Edit name and country
   4. Edit public bio
   5. HTTPS profile photo preview
   6. Save profile to Firebase
   7. Update status messages
   ============================================================ */

import {
  onAuthStateChanged
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";

import {
  ref,
  get
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-database.js";

import {
  auth,
  database,
  authPersistenceReady
} from "./firebase.js";

import {
  updatePublicProfile,
  getMyPublicProfile
} from "./profile.js";


const SETTINGS_CONFIG = Object.freeze({
  MAX_NAME: 80,
  MAX_COUNTRY: 80,
  MAX_BIO: 500,
  MAX_PHOTO_URL: 2048,
  DEFAULT_PHOTO: "icon-192.png",
  LOGIN_PAGE: "login.html",
  DASHBOARD_PAGE: "dashboard.html"
});


const elements = {
  form: null,
  name: null,
  country: null,
  bio: null,
  photoURL: null,
  preview: null,
  saveButton: null,
  status: null
};


let currentUser = null;
let authObserver = null;
let isSaving = false;


/* ------------------------------------------------------------
   ১. HTML ELEMENTS
   ------------------------------------------------------------ */

function getElements() {
  elements.form = document.getElementById("profileEditForm");
  elements.name = document.getElementById("editFullName");
  elements.country = document.getElementById("editCountry");
  elements.bio = document.getElementById("editBio");
  elements.photoURL = document.getElementById("editPhotoURL");
  elements.preview = document.getElementById("profilePreview");
  elements.saveButton = document.getElementById("saveProfile");
  elements.status = document.getElementById("profileEditStatus");

  return Boolean(
    elements.form &&
    elements.name &&
    elements.country &&
    elements.bio &&
    elements.photoURL &&
    elements.preview &&
    elements.saveButton &&
    elements.status
  );
}


/* ------------------------------------------------------------
   ২. STATUS MESSAGE
   ------------------------------------------------------------ */

function showStatus(message, type = "info") {
  if (!elements.status) return;

  elements.status.textContent = message;

  const colors = {
    success: "#ffd700",
    error: "#ff7777",
    info: "#cccccc"
  };

  elements.status.style.color =
    colors[type] || colors.info;
}


/* ------------------------------------------------------------
   ৩. INPUT VALIDATION
   ------------------------------------------------------------ */

function validateForm() {
  const fullName = elements.name.value.trim();
  const country = elements.country.value.trim();
  const bio = elements.bio.value.trim();
  const photoURL = elements.photoURL.value.trim();

  if (!fullName) {
    throw new Error("আপনার সম্পূর্ণ নাম লিখুন।");
  }

  if (fullName.length > SETTINGS_CONFIG.MAX_NAME) {
    throw new Error("নামের দৈর্ঘ্য বেশি হয়েছে।");
  }

  if (country.length > SETTINGS_CONFIG.MAX_COUNTRY) {
    throw new Error("দেশের নাম অনেক বড় হয়েছে।");
  }

  if (bio.length > SETTINGS_CONFIG.MAX_BIO) {
    throw new Error("পরিচিতি ৫০০ অক্ষরের মধ্যে লিখুন।");
  }

  if (photoURL) {
    if (photoURL.length > SETTINGS_CONFIG.MAX_PHOTO_URL) {
      throw new Error("ছবির URL অনেক বড় হয়েছে।");
    }

    let parsedURL;

    try {
      parsedURL = new URL(photoURL);
    } catch (error) {
      throw new Error("সঠিক ছবির URL লিখুন।");
    }

    if (parsedURL.protocol !== "https:") {
      throw new Error("শুধু HTTPS ছবির URL গ্রহণযোগ্য।");
    }
  }

  return {
    fullName,
    country,
    bio,
    profilePhoto: photoURL
  };
}


/* ------------------------------------------------------------
   ৪. LOAD PROFILE
   ------------------------------------------------------------ */

async function loadSettingsProfile(user) {
  const [userSnapshot, publicProfile] = await Promise.all([
    get(ref(database, "users/" + user.uid)),
    getMyPublicProfile()
  ]);

  const userData = userSnapshot.exists()
    ? userSnapshot.val()
    : {};

  elements.name.value =
    publicProfile?.fullName ||
    userData.fullName ||
    user.displayName ||
    "";

  elements.country.value =
    publicProfile?.country ||
    userData.country ||
    "";

  elements.bio.value =
    publicProfile?.bio || "";

  elements.photoURL.value =
    publicProfile?.profilePhoto ||
    "";

  const photo =
    publicProfile?.profilePhoto ||
    userData.profilePhoto ||
    "";

  elements.preview.src =
    photo || SETTINGS_CONFIG.DEFAULT_PHOTO;

  showStatus("আপনার প্রোফাইল লোড হয়েছে।", "success");
}


/* ------------------------------------------------------------
   ৫. PROFILE PHOTO PREVIEW
   ------------------------------------------------------------ */

function connectPhotoPreview() {
  elements.photoURL.addEventListener("input", () => {
    const value = elements.photoURL.value.trim();

    if (!value) {
      elements.preview.src = SETTINGS_CONFIG.DEFAULT_PHOTO;
      return;
    }

    try {
      const url = new URL(value);

      if (url.protocol === "https:") {
        elements.preview.src = url.href;
      }
    } catch (error) {
      // অসম্পূর্ণ URL হলে আগের ছবি থাকবে।
    }
  });

  elements.preview.addEventListener("error", () => {
    elements.preview.src = SETTINGS_CONFIG.DEFAULT_PHOTO;
  });
}


/* ------------------------------------------------------------
   ৬. SAVE PROFILE
   ------------------------------------------------------------ */

async function saveSettingsProfile(event) {
  event.preventDefault();

  if (isSaving) return;

  if (!currentUser) {
    showStatus("প্রথমে লগইন করুন।", "error");
    return;
  }

  isSaving = true;

  elements.saveButton.disabled = true;
  elements.saveButton.textContent = "SAVING...";

  try {
    const profileData = validateForm();

    await updatePublicProfile(profileData);

    showStatus(
      "আপনার প্রোফাইল সফলভাবে সংরক্ষণ হয়েছে।",
      "success"
    );

  } catch (error) {
    console.error("Profile save error:", error);

    showStatus(
      error.message || "প্রোফাইল সংরক্ষণ করা যায়নি।",
      "error"
    );

  } finally {
    isSaving = false;
    elements.saveButton.disabled = false;
    elements.saveButton.textContent = "SAVE PROFILE";
  }
}


/* ------------------------------------------------------------
   ৭. AUTHENTICATION
   ------------------------------------------------------------ */

async function initializeAuthentication() {
  await authPersistenceReady;

  return new Promise((resolve) => {
    let firstCheck = true;

    authObserver = onAuthStateChanged(
      auth,
      async (user) => {
        currentUser = user;

        if (!user) {
          window.location.replace(SETTINGS_CONFIG.LOGIN_PAGE);
          resolve(false);
          return;
        }

        try {
          await loadSettingsProfile(user);

          if (firstCheck) {
            firstCheck = false;
            resolve(true);
          }

        } catch (error) {
          console.error(error);

          showStatus(
            "প্রোফাইল লোড করা যায়নি। Firebase Rules পরীক্ষা করুন।",
            "error"
          );

          if (firstCheck) {
            firstCheck = false;
            resolve(false);
          }
        }
      },
      (error) => {
        console.error(error);

        showStatus(
          "অ্যাকাউন্ট যাচাই করা যায়নি।",
          "error"
        );

        if (firstCheck) {
          firstCheck = false;
          resolve(false);
        }
      }
    );
  });
}


/* ------------------------------------------------------------
   ৮. EVENT LISTENERS
   ------------------------------------------------------------ */

function connectEvents() {
  elements.form.addEventListener(
    "submit",
    saveSettingsProfile
  );

  connectPhotoPreview();
}


/* ------------------------------------------------------------
   ৯. PUBLIC SETTINGS API
   ------------------------------------------------------------ */

export const AYNA_PROFILE_SETTINGS = Object.freeze({
  load: () => {
    if (!currentUser) {
      throw new Error("লগইন করা নেই।");
    }

    return loadSettingsProfile(currentUser);
  },

  save: async () => {
    const data = validateForm();

    if (!currentUser) {
      throw new Error("লগইন করা নেই।");
    }

    return updatePublicProfile(data);
  },

  getCurrentUser: () => currentUser,

  destroy: () => {
    if (authObserver) {
      authObserver();
      authObserver = null;
    }
  }
});


window.AYNA_PROFILE_SETTINGS = AYNA_PROFILE_SETTINGS;


/* ------------------------------------------------------------
   ১০. START
   ------------------------------------------------------------ */

async function startProfileSettings() {
  if (!getElements()) {
    console.error(
      "Profile Settings HTML elements are missing."
    );
    return;
  }

  connectEvents();

  await initializeAuthentication();
}

startProfileSettings();
