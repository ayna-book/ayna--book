
/* ============================================================
   AYNA BOOK ★
   FILE #23: qr-profile-verification.js

   PUBLIC PROFILE VERIFICATION SYSTEM
   Firebase SDK: 10.12.2

   ============================================================ */

import {
  database
} from "./firebase.js";

import {
  ref,
  get
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-database.js";


const AYNA_PROFILE_VERIFY_CONFIG = {
  profileNode: "publicProfiles",

  profilePage: "./public-profile.html",

  maxUIDLength: 128,

  maxNameLength: 80,

  maxBioLength: 500,

  maxURLLength: 2048
};


const AYNA_PROFILE_VERIFY_STATE = {
  lastUID: null,

  lastProfile: null,

  lastVerifiedAt: null,

  lastError: null
};


function validateUID(uid) {

  if (typeof uid !== "string") {
    throw new Error("User UID অবশ্যই টেক্সট হতে হবে।");
  }

  const cleanUID = uid.trim();

  if (!cleanUID) {
    throw new Error("User UID পাওয়া যায়নি।");
  }

  if (cleanUID.length > AYNA_PROFILE_VERIFY_CONFIG.maxUIDLength) {
    throw new Error("User UID অনেক বড়।");
  }

  if (!/^[A-Za-z0-9_-]+$/.test(cleanUID)) {
    throw new Error("User UID-তে অবৈধ অক্ষর রয়েছে।");
  }

  return cleanUID;
}


function validatePublicURL(value, fieldName) {

  if (value === undefined || value === null || value === "") {
    return "";
  }

  if (typeof value !== "string") {
    throw new Error(fieldName + " সঠিক টেক্সট নয়।");
  }

  if (value.length > AYNA_PROFILE_VERIFY_CONFIG.maxURLLength) {
    throw new Error(fieldName + " URL অনেক বড়।");
  }

  let url;

  try {
    url = new URL(value);
  } catch {
    throw new Error(fieldName + " URL সঠিক নয়।");
  }

  if (url.protocol !== "https:") {
    throw new Error(fieldName + " URL অবশ্যই HTTPS হতে হবে।");
  }

  return url.href;
}


function sanitizeProfile(profile) {

  if (
    !profile ||
    typeof profile !== "object" ||
    Array.isArray(profile)
  ) {
    throw new Error("Public Profile ডেটা সঠিক নয়।");
  }

  if (profile.enabled !== true) {
    throw new Error("এই ব্যবহারকারী Public Profile প্রকাশ করেননি।");
  }

  if (profile.visibility !== "public") {
    throw new Error("এই প্রোফাইলটি Public নয়।");
  }

  const displayName =
    typeof profile.displayName === "string"
      ? profile.displayName.trim()
      : "";

  if (
    displayName.length < 2 ||
    displayName.length > AYNA_PROFILE_VERIFY_CONFIG.maxNameLength
  ) {
    throw new Error("প্রোফাইলের নাম সঠিক নয়।");
  }

  const username =
    typeof profile.username === "string"
      ? profile.username.trim().slice(0, 30)
      : "";

  const bio =
    typeof profile.bio === "string"
      ? profile.bio.trim().slice(
          0,
          AYNA_PROFILE_VERIFY_CONFIG.maxBioLength
        )
      : "";

  const country =
    typeof profile.country === "string"
      ? profile.country.trim().slice(0, 80)
      : "";

  const photoURL = validatePublicURL(
    profile.photoURL,
    "Profile Photo"
  );

  const coverURL = validatePublicURL(
    profile.coverURL,
    "Cover Photo"
  );

  const website = validatePublicURL(
    profile.website,
    "Website"
  );

  return {
    displayName,

    username,

    bio,

    country,

    photoURL,

    coverURL,

    website,

    visibility: "public",

    enabled: true
  };
}


function createPublicProfileURL(uid) {

  const cleanUID = validateUID(uid);

  const url = new URL(
    AYNA_PROFILE_VERIFY_CONFIG.profilePage,
    window.location.href
  );

  url.searchParams.set("uid", cleanUID);

  return url.href;
}


async function verifyPublicProfile(uid) {

  const cleanUID = validateUID(uid);

  AYNA_PROFILE_VERIFY_STATE.lastError = null;

  try {

    const profileRef = ref(
      database,
      AYNA_PROFILE_VERIFY_CONFIG.profileNode +
      "/" +
      cleanUID
    );

    const snapshot = await get(profileRef);

    if (!snapshot.exists()) {
      throw new Error("এই UID-এর কোনো Public Profile পাওয়া যায়নি।");
    }

    const rawProfile = snapshot.val();

    const publicProfile = sanitizeProfile(rawProfile);

    const result = {
      valid: true,

      uid: cleanUID,

      profile: publicProfile,

      profileURL: createPublicProfileURL(cleanUID),

      verifiedAt: Date.now()
    };

    AYNA_PROFILE_VERIFY_STATE.lastUID = cleanUID;

    AYNA_PROFILE_VERIFY_STATE.lastProfile = publicProfile;

    AYNA_PROFILE_VERIFY_STATE.lastVerifiedAt =
      result.verifiedAt;

    return result;

  } catch (error) {

    AYNA_PROFILE_VERIFY_STATE.lastError =
      error.message || "Profile verification failed.";

    throw error;
  }
}


async function verifyQRProfileURL(rawURL) {

  let url;

  try {
    url = new URL(rawURL);
  } catch {
    throw new Error("QR URL সঠিক নয়।");
  }

  if (url.origin !== window.location.origin) {
    throw new Error("এই QR অন্য ওয়েবসাইটের।");
  }

  const expectedPath = new URL(
    AYNA_PROFILE_VERIFY_CONFIG.profilePage,
    window.location.href
  ).pathname;

  if (url.pathname !== expectedPath) {
    throw new Error("এটি AYNA BOOK Public Profile QR নয়।");
  }

  const uid = url.searchParams.get("uid");

  return await verifyPublicProfile(uid);
}


async function openVerifiedProfile(uid) {

  const result = await verifyPublicProfile(uid);

  if (!result.valid) {
    throw new Error("Public Profile যাচাই হয়নি।");
  }

  window.location.assign(result.profileURL);
}


function getLastVerification() {

  return {
    uid: AYNA_PROFILE_VERIFY_STATE.lastUID,

    profile: AYNA_PROFILE_VERIFY_STATE.lastProfile,

    verifiedAt: AYNA_PROFILE_VERIFY_STATE.lastVerifiedAt,

    error: AYNA_PROFILE_VERIFY_STATE.lastError
  };
}


function getVerificationStatus() {

  return {
    available: true,

    firebaseConnected: Boolean(database),

    lastUID: AYNA_PROFILE_VERIFY_STATE.lastUID,

    lastVerifiedAt: AYNA_PROFILE_VERIFY_STATE.lastVerifiedAt,

    lastError: AYNA_PROFILE_VERIFY_STATE.lastError
  };
}


window.AYNA_PROFILE_VERIFY = {

  config: AYNA_PROFILE_VERIFY_CONFIG,

  validateUID,

  createPublicProfileURL,

  verifyPublicProfile,

  verifyQRProfileURL,

  openVerifiedProfile,

  getLastVerification,

  getStatus: getVerificationStatus

};


console.log(
  "AYNA BOOK Public Profile Verification System Loaded"
);


export {
  validateUID,

  createPublicProfileURL,

  verifyPublicProfile,

  verifyQRProfileURL,

  openVerifiedProfile,

  getLastVerification,

  getVerificationStatus
};
