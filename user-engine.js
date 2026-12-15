
/* =========================================================
   AYNA BOOK — USER & IDENTITY ENGINE
   Version: 2.0.0
   Firebase SDK: 13.5.0

   Compatible with:
   - firebase.js
   - app.js
   - auth-engine.js
   - register.js
   - login.js

   Features:
   - Secure unique AYNA ID
   - Atomic ID reservation
   - User profile creation
   - Duplicate profile protection
   - Profile retrieval
   - Safe name update
   - ID rollback after failed creation
========================================================= */

import {
  ref,
  get,
  set,
  update,
  runTransaction
} from 'https://www.gstatic.com/firebasejs/13.5.0/firebase-database.js';

/* =========================================================
   1. CONSTANTS
========================================================= */

const AYNA_ID_PATTERN = /^AYNA-[A-F0-9]{12}$/;

const MAX_ID_ATTEMPTS = 10;

/* =========================================================
   2. VALIDATE NAME
========================================================= */

function validateName(value) {

  const name = String(value ?? '')
    .trim()
    .replace(/\s+/g, ' ');

  if (name.length < 2 || name.length > 80) {
    throw new Error(
      'নাম ২ থেকে ৮০ অক্ষরের মধ্যে হতে হবে।'
    );
  }

  if (/[<>\u0000-\u001F]/.test(name)) {
    throw new Error(
      'নামে অসমর্থিত অক্ষর রয়েছে।'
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
    typeof globalThis.crypto.getRandomValues !== 'function'
  ) {
    throw new Error(
      'নিরাপদ AYNA ID তৈরির ব্যবস্থা পাওয়া যায়নি। HTTPS ব্যবহার করুন।'
    );
  }

  const bytes = new Uint8Array(6);

  globalThis.crypto.getRandomValues(bytes);

  const hex = Array.from(bytes)
    .map(byte => byte.toString(16).padStart(2, '0'))
    .join('')
    .toUpperCase();

  return `AYNA-${hex}`;
}

/* =========================================================
   4. PUBLIC PROFILE
========================================================= */

function publicProfile(data) {

  if (!data) return null;

  return Object.freeze({

    uid: data.uid,

    aynaId: data.aynaId,

    fullName: data.fullName,

    email: data.email,

    accountType: data.accountType,

    plan: data.plan,

    status: data.status,

    emailVerified: Boolean(data.emailVerified),

    profileLocked: Boolean(data.profileLocked),

    createdAt: data.createdAt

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
      'AYNA User Engine: Firebase Auth is required.'
    );
  }

  if (!database) {
    throw new Error(
      'AYNA User Engine: Firebase Database is required.'
    );
  }

  /* =======================================================
     6. CURRENT USER
  ======================================================= */

  function getFirebaseUser() {

    const user = auth.currentUser;

    if (!user) {
      throw new Error(
        'আগে AYNA BOOK-এ Login করুন।'
      );
    }

    if (!user.uid || !user.email) {
      throw new Error(
        'Firebase UID অথবা Email পাওয়া যায়নি।'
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
      'ইউনিক AYNA ID তৈরি করা যায়নি। আবার চেষ্টা করুন।'
    );
  }

  /* =======================================================
     8. RELEASE AYNA ID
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
     9. GET MY PROFILE
  ======================================================= */

  async function getProfile(uid = null) {

    const user = getFirebaseUser();

    const targetUid = uid || user.uid;

    if (targetUid !== user.uid) {
      throw new Error(
        'অন্য ব্যবহারকারীর Private Profile পড়ার অনুমতি নেই।'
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
      data.uid !== user.uid ||
      !AYNA_ID_PATTERN.test(data.aynaId || '') ||
      typeof data.fullName !== 'string' ||
      typeof data.email !== 'string'
    ) {
      throw new Error(
        'AYNA Profile-এর তথ্য সঠিক নয়।'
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

    /* Check existing profile first */

    const existing = await getProfile(user.uid);

    if (existing) {

      return {

        success: true,

        created: false,

        profile: existing

      };

    }

    let reservedId = null;

    try {

      /* Reserve one unique AYNA ID */

      reservedId = await reserveAynaId(user.uid);

      /* Profile data */

      const profile = {

        uid: user.uid,

        aynaId: reservedId,

        fullName: cleanName,

        email: user.email,

        accountType: 'personal',

        plan: 'free',

        status: 'active',

        emailVerified: Boolean(user.emailVerified),

        profileLocked: true,

        createdAt: Date.now()

      };

      /* Create profile only once */

      await set(
        ref(database, `users/${user.uid}`),
        profile
      );

      /* Read back and verify */

      const savedProfile = await getProfile(user.uid);

      if (
        !savedProfile ||
        savedProfile.uid !== user.uid ||
        savedProfile.aynaId !== reservedId
      ) {

        throw new Error(
          'AYNA Profile সংরক্ষণ যাচাই করা যায়নি।'
        );

      }

      return {

        success: true,

        created: true,

        profile: savedProfile

      };

    } catch (error) {

      /* Release reserved ID if profile creation failed */

      if (reservedId) {

        try {

          await releaseAynaId(
            reservedId,
            user.uid
          );

        } catch (rollbackError) {

          console.error(
            '[AYNA] ID rollback failed:',
            rollbackError
          );

        }

      }

      console.error(
        '[AYNA] Profile creation failed:',
        error
      );

      const result = new Error(
        error?.code === 'PERMISSION_DENIED'
          ? 'Firebase RTDB Rules অনুমতি দেয়নি। Rules পরীক্ষা করুন।'
          : error?.message ||
            'AYNA Profile তৈরি করা যায়নি।'
      );

      result.code = error?.code || 'AYNA_PROFILE_ERROR';

      throw result;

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
        'আপনার AYNA Profile পাওয়া যায়নি।'
      );

    }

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

    const user = getFirebaseUser();

    const snapshot = await get(
      ref(database, `users/${user.uid}`)
    );

    return snapshot.exists();

  }

  /* =======================================================
     15. AUTH OBSERVER
  ======================================================= */

  function observeUser(callback, onError) {

    if (!aynaAuth) {

      throw new Error(
        'AYNA Auth Engine instance is required.'
      );

    }

    if (typeof callback !== 'function') {

      throw new TypeError(
        'User callback must be a function.'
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

          if (typeof onError === 'function') {
            onError(error);
          } else {
            console.error(
              '[AYNA] User observer error:',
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
   END — AYNA BOOK USER ENGINE 2.0.0
========================================================= */
