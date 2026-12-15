
/* =========================================================
   AYNA BOOK — USER & IDENTITY ENGINE
   Version: 0.1.0
   Firebase SDK: 13.5.0
   Database: Firebase Realtime Database

   Features:
   - Unique AYNA ID generation
   - Atomic ID reservation
   - User profile creation
   - Profile retrieval
   - Safe profile name update
   - Profile existence check
   - Profile creation rollback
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
   2. VALIDATION
========================================================= */

function normalizeName(value) {
  return String(value ?? '')
    .trim()
    .replace(/\s+/g, ' ');
}

function validateName(value) {
  const name = normalizeName(value);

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
   3. SAFE PUBLIC PROFILE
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
    emailVerified: data.emailVerified,
    profileLocked: data.profileLocked,
    createdAt: data.createdAt
  });
}

/* =========================================================
   4. SECURE RANDOM AYNA ID
========================================================= */

function generateAynaId() {
  if (
    !globalThis.crypto ||
    typeof globalThis.crypto.getRandomValues !== 'function'
  ) {
    throw new Error(
      'Secure random generator unavailable. HTTPS ব্যবহার করুন।'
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

  /* Current Firebase user */

  function getFirebaseUser() {
    const user = auth.currentUser;

    if (!user) {
      throw new Error('আগে AYNA BOOK-এ Login করুন।');
    }

    if (!user.uid || !user.email) {
      throw new Error(
        'Firebase User UID অথবা Email পাওয়া যায়নি।'
      );
    }

    return user;
  }

  /* =======================================================
     6. RESERVE UNIQUE AYNA ID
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

          return;
        },

        {
          applyLocally: false
        }
      );

      if (result.committed) {
        return aynaId;
      }
    }

    throw new Error(
      'AYNA ID তৈরি করা যায়নি। আবার চেষ্টা করুন।'
    );
  }

  /* =======================================================
     7. RELEASE RESERVED ID
  ======================================================= */

  async function releaseAynaId(aynaId, uid) {
    if (!AYNA_ID_PATTERN.test(aynaId)) return;

    const idRef = ref(
      database,
      `aynaIds/${aynaId}`
    );

    await runTransaction(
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
  }

  /* =======================================================
     8. GET PROFILE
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
      ref(database, `users/${targetUid}`)
    );

    if (!snapshot.exists()) {
      return null;
    }

    return publicProfile(snapshot.val());
  }

  /* =======================================================
     9. CREATE PROFILE
  ======================================================= */

  async function createProfile({
    fullName
  } = {}) {

    const user = getFirebaseUser();

    const cleanName = validateName(
      fullName || user.displayName
    );

    /* Prevent duplicate profile creation */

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

      /* Reserve a globally unique ID */

      reservedId = await reserveAynaId(user.uid);

      /* Profile schema matches existing RTDB rules */

      const profile = {
        uid: user.uid,
        aynaId: reservedId,
        fullName: cleanName,
        email: user.email,
        accountType: 'personal',
        plan: 'free',
        status: 'active',
        emailVerified: false,
        profileLocked: true,
        createdAt: Date.now()
      };

      await set(
        ref(database, `users/${user.uid}`),
        profile
      );

      const savedProfile = await getProfile(user.uid);

      if (!savedProfile) {
        throw new Error(
          'Profile তৈরি হয়েছে কি না নিশ্চিত হওয়া যায়নি।'
        );
      }

      return {
        success: true,
        created: true,
        profile: savedProfile
      };

    } catch (error) {

      /* Roll back the ID if profile creation failed */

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

      throw new Error(
        error?.code === 'PERMISSION_DENIED'
          ? 'Firebase RTDB Rules অনুমতি দেয়নি। Rules পরীক্ষা করুন।'
          : error?.message ||
            'AYNA Profile তৈরি করা যায়নি।'
      );
    }
  }

  /* =======================================================
     10. ENSURE PROFILE
     Create only when profile does not exist.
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
     11. UPDATE PROFILE NAME
  ======================================================= */

  async function updateProfileName(fullName) {
    const user = getFirebaseUser();

    const cleanName = validateName(fullName);

    const existing = await getProfile(user.uid);

    if (!existing) {
      throw new Error(
        'আগে User Profile তৈরি করুন।'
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
     12. GET MY AYNA ID
  ======================================================= */

  async function getMyAynaId() {
    const profile = await getProfile();

    return profile?.aynaId || null;
  }

  /* =======================================================
     13. PROFILE EXISTS
  ======================================================= */

  async function profileExists() {
    const user = getFirebaseUser();

    const snapshot = await get(
      ref(database, `users/${user.uid}`)
    );

    return snapshot.exists();
  }

  /* =======================================================
     14. AUTH OBSERVER
  ======================================================= */

  function observeUser(callback, onError) {
    if (!aynaAuth) {
      throw new Error(
        'AYNA Auth Engine instance is required.'
      );
    }

    return aynaAuth.observeAuth(
      async user => {
        try {
          if (!user) {
            callback(null);
            return;
          }

          const profile = await getProfile(user.uid);

          callback(profile);

        } catch (error) {
          if (typeof onError === 'function') {
            onError(error);
          }
        }
      },

      onError
    );
  }

  /* =======================================================
     15. PUBLIC API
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
   END — AYNA USER ENGINE 0.1.0
========================================================= */
