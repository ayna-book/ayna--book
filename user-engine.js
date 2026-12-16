
/* =========================================================
   AYNA BOOK — USER & IDENTITY ENGINE
   Version: 3.0.0
   Firebase SDK: 13.5.0

   FEATURES:
   1. Secure AYNA ID generation
   2. Unique ID reservation
   3. Atomic profile creation
   4. Duplicate profile protection
   5. Profile retrieval
   6. Profile name update
   7. Firebase Auth synchronization
   8. Authentication observer
========================================================= */

import {
  ref,
  get,
  set,
  update,
  runTransaction
} from "https://www.gstatic.com/firebasejs/13.5.0/firebase-database.js";

import {
  updateProfile as updateAuthProfile
} from "https://www.gstatic.com/firebasejs/13.5.0/firebase-auth.js";

/* =========================================================
   1. CONSTANTS
========================================================= */

const VERSION = "3.0.0";

const AYNA_ID_PATTERN = /^AYNA-[A-F0-9]{12}$/;

const MAX_ID_ATTEMPTS = 10;

/* =========================================================
   2. VALIDATE NAME
========================================================= */

function validateName(value) {

  const name = String(value ?? "")
    .trim()
    .replace(/\s+/g, " ");

  if (name.length < 2 || name.length > 80) {
    throw new Error(
      "নাম ২ থেকে ৮০ অক্ষরের মধ্যে হতে হবে।"
    );
  }

  if (/[<>\u0000-\u001F]/.test(name)) {
    throw new Error(
      "নামে অসমর্থিত অক্ষর রয়েছে।"
    );
  }

  return name;
}

/* =========================================================
   3. GENERATE SECURE AYNA ID
========================================================= */

function generateAynaId() {

  if (
    !globalThis.crypto ||
    typeof globalThis.crypto.getRandomValues !== "function"
  ) {
    throw new Error(
      "নিরাপদ AYNA ID তৈরির জন্য HTTPS প্রয়োজন।"
    );
  }

  const bytes = new Uint8Array(6);

  globalThis.crypto.getRandomValues(bytes);

  const hex = Array.from(bytes)
    .map(byte =>
      byte.toString(16).padStart(2, "0")
    )
    .join("")
    .toUpperCase();

  return `AYNA-${hex}`;
}

/* =========================================================
   4. PUBLIC PROFILE
========================================================= */

function publicProfile(data) {

  if (!data) return null;

  return Object.freeze({

    uid: data.uid || null,

    aynaId: data.aynaId || null,

    fullName: data.fullName || "",

    email: data.email || null,

    accountType: data.accountType || "personal",

    plan: data.plan || "free",

    status: data.status || "active",

    emailVerified: Boolean(data.emailVerified),

    profileLocked: Boolean(data.profileLocked),

    createdAt: data.createdAt || null

  });
}

/* =========================================================
   5. CREATE USER ENGINE
========================================================= */

export function createAynaUserEngine({

  auth,

  database,

  aynaAuth = null,

  aynaCore = null

} = {}) {

  if (!auth) {
    throw new Error(
      "AYNA User Engine: Firebase Auth is required."
    );
  }

  if (!database) {
    throw new Error(
      "AYNA User Engine: Firebase Database is required."
    );
  }

  /* =======================================================
     6. CURRENT USER
  ======================================================= */

  function getFirebaseUser() {

    const user = auth.currentUser;

    if (!user || !user.uid || !user.email) {
      throw new Error(
        "আগে AYNA BOOK-এ Login করুন।"
      );
    }

    return user;
  }

  /* =======================================================
     7. RESERVE UNIQUE AYNA ID
  ======================================================= */

  async function reserveAynaId(uid) {

    for (
      let attempt = 0;
      attempt < MAX_ID_ATTEMPTS;
      attempt++
    ) {

      const aynaId = generateAynaId();

      const idRef = ref(
        database,
        `aynaIds/${aynaId}`
      );

      const result = await runTransaction(

        idRef,

        currentValue => {

          if (currentValue === null) {
            return uid;
          }

          return undefined;
        },

        {
          applyLocally: false
        }

      );

      if (
        result.committed &&
        result.snapshot.val() === uid
      ) {
        return aynaId;
      }
    }

    throw new Error(
      "ইউনিক AYNA ID তৈরি করা যায়নি। আবার চেষ্টা করুন।"
    );
  }

  /* =======================================================
     8. RELEASE RESERVED ID
  ======================================================= */

  async function releaseAynaId(aynaId, uid) {

    if (!AYNA_ID_PATTERN.test(aynaId)) {
      return false;
    }

    const idRef = ref(
      database,
      `aynaIds/${aynaId}`
    );

    const result = await runTransaction(

      idRef,

      currentValue => {

        return currentValue === uid
          ? null
          : undefined;

      },

      {
        applyLocally: false
      }

    );

    return result.committed;
  }

  /* =======================================================
     9. GET PROFILE
  ======================================================= */

  async function getProfile(uid = null) {

    const user = getFirebaseUser();

    const targetUid = uid || user.uid;

    if (targetUid !== user.uid) {
      throw new Error(
        "অন্য ব্যবহারকারীর Private Profile পড়ার অনুমতি নেই।"
      );
    }

    const snapshot = await get(
      ref(database, `users/${user.uid}`)
    );

    if (!snapshot.exists()) {
      return null;
    }

    const data = snapshot.val();

    if (
      !data ||
      data.uid !== user.uid ||
      !AYNA_ID_PATTERN.test(data.aynaId || "") ||
      typeof data.fullName !== "string" ||
      typeof data.email !== "string"
    ) {
      throw new Error(
        "AYNA Profile-এর তথ্য সঠিক নয়।"
      );
    }

    return publicProfile(data);
  }

  /* =======================================================
     10. CREATE PROFILE
  ======================================================= */

  async function createProfile({

    fullName

  } = {}) {

    const user = getFirebaseUser();

    const cleanName = validateName(
      fullName || user.displayName
    );

    const existing = await getProfile(user.uid);

    if (existing) {

      return {
        success: true,
        created: false,
        profile: existing
      };
    }

    let reservedId = null;
    let profileCommitted = false;

    try {

      reservedId = await reserveAynaId(user.uid);

      const profile = {

        uid: user.uid,

        aynaId: reservedId,

        fullName: cleanName,

        email: user.email,

        accountType: "personal",

        plan: "free",

        status: "active",

        emailVerified: Boolean(user.emailVerified),

        profileLocked: true,

        createdAt: Date.now()

      };

      /* Atomic creation: do not overwrite an existing profile */

      const profileRef = ref(
        database,
        `users/${user.uid}`
      );

      const result = await runTransaction(

        profileRef,

        currentValue => {

          if (currentValue === null) {
            return profile;
          }

          return undefined;
        },

        {
          applyLocally: false
        }

      );

      if (!result.committed) {

        const existingProfile = await getProfile(user.uid);

        if (existingProfile) {

          await releaseAynaId(
            reservedId,
            user.uid
          );

          reservedId = null;

          return {
            success: true,
            created: false,
            profile: existingProfile
          };
        }

        throw new Error(
          "Profile তৈরি করা যায়নি। আবার চেষ্টা করুন।"
        );
      }

      profileCommitted = true;

      const savedProfile = await getProfile(user.uid);

      if (
        !savedProfile ||
        savedProfile.aynaId !== reservedId
      ) {
        throw new Error(
          "Profile সংরক্ষণ যাচাই করা যায়নি।"
        );
      }

      return {

        success: true,

        created: true,

        profile: savedProfile

      };

    } catch (error) {

      /* Never release an ID after profile commit */

      if (reservedId && !profileCommitted) {

        try {

          await releaseAynaId(
            reservedId,
            user.uid
          );

        } catch (rollbackError) {

          console.error(
            "[AYNA USER] ID rollback failed:",
            rollbackError
          );
        }
      }

      console.error(
        "[AYNA USER] Profile creation failed:",
        error
      );

      if (
        error?.code === "PERMISSION_DENIED" ||
        error?.code === "database/permission-denied"
      ) {
        throw new Error(
          "Firebase RTDB Rules অনুমতি দেয়নি। Rules পরীক্ষা করুন।"
        );
      }

      throw error;
    }
  }

  /* =======================================================
     11. ENSURE PROFILE
  ======================================================= */

  async function ensureProfile({

    fullName

  } = {}) {

    const user = getFirebaseUser();

    const existing = await getProfile(user.uid);

    if (existing) {

      return {
        success: true,
        created: false,
        profile: existing
      };
    }

    return createProfile({

      fullName: fullName || user.displayName

    });
  }

  /* =======================================================
     12. UPDATE PROFILE NAME
  ======================================================= */

  async function updateProfileName(fullName) {

    const user = getFirebaseUser();

    const cleanName = validateName(fullName);

    const existing = await getProfile(user.uid);

    if (!existing) {
      throw new Error(
        "আপনার AYNA Profile পাওয়া যায়নি।"
      );
    }

    /* Update Firebase Auth display name first */

    await updateAuthProfile(user, {
      displayName: cleanName
    });

    /* Then update database profile */

    await update(

      ref(database, `users/${user.uid}`),

      {
        fullName: cleanName
      }

    );

    return getProfile(user.uid);
  }

  /* =======================================================
     13. GET MY AYNA ID
  ======================================================= */

  async function getMyAynaId() {

    const profile = await getProfile();

    return profile?.aynaId || null;
  }

  /* =======================================================
     14. PROFILE EXISTS
  ======================================================= */

  async function profileExists() {

    const profile = await getProfile();

    return profile !== null;
  }

  /* =======================================================
     15. AUTH OBSERVER
  ======================================================= */

  function observeUser(callback, onError) {

    if (!aynaAuth) {
      throw new Error(
        "AYNA Auth Engine instance is required."
      );
    }

    if (typeof callback !== "function") {
      throw new TypeError(
        "User callback is required."
      );
    }

    return aynaAuth.observeAuth(

      async user => {

        if (!user) {
          callback(null);
          return;
        }

        try {

          const profile = await getProfile(user.uid);

          callback(profile);

        } catch (error) {

          if (typeof onError === "function") {
            onError(error);
          } else {
            console.error(
              "[AYNA USER] Observer error:",
              error
            );
          }
        }
      },

      onError
    );
  }

  /* =======================================================
     16. PUBLIC API
  ======================================================= */

  return Object.freeze({

    version: VERSION,

    createProfile,

    ensureProfile,

    getProfile,

    updateProfileName,

    getMyAynaId,

    profileExists,

    observeUser

  });
}

/* =========================================================
   END — AYNA BOOK USER ENGINE 3.0.0
========================================================= */
