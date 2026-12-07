
/* ============================================================
   AYNA BOOK ★
   PUBLIC PROFILE MANAGER
   File: profile.js
   Firebase SDK: 10.12.2

   কাজ:
   1. নিজের পাবলিক প্রোফাইল তৈরি
   2. প্রোফাইল তথ্য আপডেট
   3. পাবলিক প্রোফাইল লোড
   4. প্রোফাইল ছবি আপডেট
   5. ব্যক্তিগত তথ্য গোপন রাখা

   NOTE:
   Firebase Storage ছাড়া এই ফাইল ছবি আপলোড করে না।
   ছবি হিসেবে HTTPS URL ব্যবহার করা যাবে।
   ============================================================ */

import {
  onAuthStateChanged
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";

import {
  ref,
  get,
  set,
  update,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-database.js";

import {
  auth,
  database,
  authPersistenceReady
} from "./firebase.js";


const PROFILE_CONFIG = Object.freeze({
  USERS_PATH: "users",
  PUBLIC_PATH: "publicProfiles",
  MAX_NAME_LENGTH: 80,
  MAX_COUNTRY_LENGTH: 80,
  MAX_BIO_LENGTH: 500,
  MAX_PHOTO_URL_LENGTH: 2048
});


function cleanText(value, maxLength) {
  return String(value || "")
    .trim()
    .slice(0, maxLength);
}


function validPhotoURL(value) {
  if (!value) return "";

  const url = cleanText(
    value,
    PROFILE_CONFIG.MAX_PHOTO_URL_LENGTH
  );

  try {
    const parsed = new URL(url);

    if (parsed.protocol !== "https:") {
      throw new Error("শুধু HTTPS ছবি URL গ্রহণযোগ্য।");
    }

    return parsed.href;

  } catch (error) {
    throw new Error(
      "সঠিক HTTPS প্রোফাইল ছবি URL দিন।"
    );
  }
}


function getCurrentUID() {
  const user = auth.currentUser;

  if (!user) {
    throw new Error("প্রথমে লগইন করুন।");
  }

  return user.uid;
}


/* ------------------------------------------------------------
   ১. নিজের পাবলিক প্রোফাইল তৈরি
   ------------------------------------------------------------ */

export async function createPublicProfile() {
  await authPersistenceReady;

  const uid = getCurrentUID();

  const userSnapshot = await get(
    ref(database, `${PROFILE_CONFIG.USERS_PATH}/${uid}`)
  );

  const userData = userSnapshot.exists()
    ? userSnapshot.val()
    : {};

  const publicRef = ref(
    database,
    `${PROFILE_CONFIG.PUBLIC_PATH}/${uid}`
  );

  const existingSnapshot = await get(publicRef);

  if (existingSnapshot.exists()) {
    return existingSnapshot.val();
  }

  const publicProfile = {
    uid,
    fullName: cleanText(
      userData.fullName || auth.currentUser.displayName,
      PROFILE_CONFIG.MAX_NAME_LENGTH
    ),
    country: cleanText(
      userData.country,
      PROFILE_CONFIG.MAX_COUNTRY_LENGTH
    ),
    bio: "",
    profilePhoto: "",
    publicVerified: false,
    createdAt: Date.now(),
    updatedAt: Date.now()
  };

  await set(publicRef, publicProfile);

  return publicProfile;
}


/* ------------------------------------------------------------
   ২. নিজের পাবলিক প্রোফাইল আপডেট
   ------------------------------------------------------------ */

export async function updatePublicProfile(data = {}) {
  await authPersistenceReady;

  const uid = getCurrentUID();

  const name = cleanText(
    data.fullName,
    PROFILE_CONFIG.MAX_NAME_LENGTH
  );

  const country = cleanText(
    data.country,
    PROFILE_CONFIG.MAX_COUNTRY_LENGTH
  );

  const bio = cleanText(
    data.bio,
    PROFILE_CONFIG.MAX_BIO_LENGTH
  );

  const photo = validPhotoURL(data.profilePhoto || "");

  if (!name) {
    throw new Error("আপনার নাম লিখুন।");
  }

  const publicRef = ref(
    database,
    `${PROFILE_CONFIG.PUBLIC_PATH}/${uid}`
  );

  const existing = await get(publicRef);

  const previous = existing.exists()
    ? existing.val()
    : {};

  const publicProfile = {
    uid,
    fullName: name,
    country,
    bio,
    profilePhoto: photo,
    publicVerified: previous.publicVerified === true,
    createdAt: previous.createdAt || Date.now(),
    updatedAt: Date.now()
  };

  await set(publicRef, publicProfile);

  // মূল users প্রোফাইলেও সাধারণ তথ্য আপডেট
  await update(
    ref(database, `${PROFILE_CONFIG.USERS_PATH}/${uid}`),
    {
      fullName: name,
      country,
      updatedAt: Date.now()
    }
  );

  return publicProfile;
}


/* ------------------------------------------------------------
   ৩. UID দিয়ে পাবলিক প্রোফাইল লোড
   ------------------------------------------------------------ */

export async function getPublicProfile(uid) {
  const safeUID = cleanText(uid, 128);

  if (!safeUID) {
    throw new Error("প্রোফাইল UID পাওয়া যায়নি।");
  }

  const snapshot = await get(
    ref(
      database,
      `${PROFILE_CONFIG.PUBLIC_PATH}/${safeUID}`
    )
  );

  if (!snapshot.exists()) {
    return null;
  }

  const data = snapshot.val();

  // ব্যক্তিগত তথ্য কখনো ফেরত দেওয়া হবে না
  return {
    uid: safeUID,
    fullName: cleanText(
      data.fullName,
      PROFILE_CONFIG.MAX_NAME_LENGTH
    ),
    country: cleanText(
      data.country,
      PROFILE_CONFIG.MAX_COUNTRY_LENGTH
    ),
    bio: cleanText(
      data.bio,
      PROFILE_CONFIG.MAX_BIO_LENGTH
    ),
    profilePhoto: validPhotoURL(
      data.profilePhoto || ""
    ),
    publicVerified: data.publicVerified === true,
    createdAt: data.createdAt || null,
    updatedAt: data.updatedAt || null
  };
}


/* ------------------------------------------------------------
   ৪. নিজের প্রোফাইল লোড
   ------------------------------------------------------------ */

export async function getMyPublicProfile() {
  await authPersistenceReady;

  const uid = getCurrentUID();

  let profile = await getPublicProfile(uid);

  if (!profile) {
    await createPublicProfile();
    profile = await getPublicProfile(uid);
  }

  return profile;
}


/* ------------------------------------------------------------
   ৫. HTML পেজে পাবলিক প্রোফাইল দেখানো
   ------------------------------------------------------------ */

export async function renderPublicProfile(uid) {
  const profile = await getPublicProfile(uid);

  if (!profile) {
    const name = document.getElementById("profileName");

    if (name) {
      name.textContent = "প্রোফাইল পাওয়া যায়নি";
    }

    return null;
  }

  const setValue = (id, value) => {
    const element = document.getElementById(id);

    if (element) {
      element.textContent = value || "—";
    }
  };

  setValue("profileName", profile.fullName);
  setValue("profileCountry", profile.country);
  setValue("profileBio", profile.bio);

  setValue(
    "verificationStatus",
    profile.publicVerified
      ? "✓ Verified Public Profile"
      : "AYNA BOOK Member"
  );

  const photo = document.getElementById("profilePhoto");

  if (photo && profile.profilePhoto) {
    photo.src = profile.profilePhoto;
  }

  if (profile.createdAt) {
    const date = new Date(profile.createdAt);

    setValue(
      "memberSince",
      Number.isNaN(date.getTime())
        ? "—"
        : date.toLocaleDateString("bn-BD")
    );
  }

  return profile;
}


/* ------------------------------------------------------------
   ৬. নিজের প্রোফাইল ফর্ম সংযুক্ত করা

   HTML ID:
   profileEditForm
   editFullName
   editCountry
   editBio
   editPhotoURL
   profileEditStatus
   ------------------------------------------------------------ */

export function connectProfileEditForm() {
  const form = document.getElementById("profileEditForm");

  if (!form) return false;

  const status = document.getElementById("profileEditStatus");

  form.addEventListener("submit", async (event) => {
    event.preventDefault();

    if (status) {
      status.textContent = "প্রোফাইল আপডেট হচ্ছে...";
    }

    try {
      const data = {
        fullName:
          document.getElementById("editFullName")?.value,

        country:
          document.getElementById("editCountry")?.value,

        bio:
          document.getElementById("editBio")?.value,

        profilePhoto:
          document.getElementById("editPhotoURL")?.value
      };

      await updatePublicProfile(data);

      if (status) {
        status.textContent =
          "প্রোফাইল সফলভাবে আপডেট হয়েছে।";
      }

    } catch (error) {
      console.error(error);

      if (status) {
        status.textContent =
          error.message || "প্রোফাইল আপডেট করা যায়নি।";
      }
    }
  });

  return true;
}


/* ------------------------------------------------------------
   ৭. লগইন হলে নিজের পাবলিক প্রোফাইল তৈরি/যাচাই
   ------------------------------------------------------------ */

export async function initializeProfileManager() {
  await authPersistenceReady;

  return new Promise((resolve) => {
    const unsubscribe = onAuthStateChanged(
      auth,
      async (user) => {
        if (!user) {
          resolve(null);
          return;
        }

        try {
          const profile = await getMyPublicProfile();

          connectProfileEditForm();

          resolve(profile);

        } catch (error) {
          console.error(
            "AYNA BOOK Profile Manager:",
            error
          );

          resolve(null);
        } finally {
          unsubscribe();
        }
      },
      (error) => {
        console.error(error);
        unsubscribe();
        resolve(null);
      }
    );
  });
}


/* ------------------------------------------------------------
   ৮. গ্লোবাল AYNA PROFILE API
   ------------------------------------------------------------ */

export const AYNA_PROFILE = Object.freeze({
  createPublicProfile,
  updatePublicProfile,
  getPublicProfile,
  getMyPublicProfile,
  renderPublicProfile,
  connectProfileEditForm,
  initializeProfileManager
});

window.AYNA_PROFILE = AYNA_PROFILE;
