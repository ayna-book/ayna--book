
/* =========================================================
   AYNA BOOK — DATABASE ENGINE
   Version: 1.0.0
   Firebase SDK: 13.5.0
   Database: Realtime Database

   Features:
   - Read own profile
   - Update own profile name
   - Read posts
   - Read single post
   - Check profile existence
   - Observe authenticated user

   Note:
   Post creation/edit/delete belongs to post-engine.js
========================================================= */

import {
  ref,
  get,
  update,
  query,
  orderByChild,
  limitToLast
} from "https://www.gstatic.com/firebasejs/13.5.0/firebase-database.js";

/* =========================================================
   1. CONFIGURATION
========================================================= */

const DEFAULT_POST_LIMIT = 20;
const MAX_POST_LIMIT = 50;

/* =========================================================
   2. ERROR HANDLER
========================================================= */

function databaseError(error) {

  const code = error?.code || "database/unknown";

  const messages = {
    "PERMISSION_DENIED":
      "Firebase Database Rules অনুমতি দেয়নি।",

    "NETWORK_ERROR":
      "ইন্টারনেট সংযোগ পরীক্ষা করুন।",

    "database/unknown":
      "Database কাজটি সম্পন্ন করা যায়নি।"
  };

  return {
    code,
    message:
      messages[code] ||
      error?.message ||
      "Database operation failed."
  };
}

/* =========================================================
   3. VALIDATION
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

function validateLimit(value) {

  const limit = Number(value);

  if (
    !Number.isInteger(limit) ||
    limit < 1 ||
    limit > MAX_POST_LIMIT
  ) {
    throw new RangeError(
      `Post limit 1 থেকে ${MAX_POST_LIMIT} হতে হবে।`
    );
  }

  return limit;
}

function validatePostId(postId) {

  if (
    typeof postId !== "string" ||
    !postId.trim() ||
    /[.#$\/\[\]\u0000-\u001F]/.test(postId)
  ) {
    throw new Error("Invalid Post ID.");
  }

  return postId.trim();
}

/* =========================================================
   4. CREATE DATABASE ENGINE
========================================================= */

export function createAynaDatabaseEngine({

  auth,
  database,
  aynaCore = null,
  aynaAuth = null

} = {}) {

  if (!auth) {
    throw new Error(
      "AYNA Database Engine: Firebase Auth is required."
    );
  }

  if (!database) {
    throw new Error(
      "AYNA Database Engine: Firebase Database is required."
    );
  }

  /* =======================================================
     5. AUTHENTICATION CHECK
  ======================================================= */

  function requireUser() {

    const user = auth.currentUser;

    if (!user || !user.uid) {
      throw new Error(
        "Database ব্যবহার করতে আগে Login করুন।"
      );
    }

    return user;
  }

  /* =======================================================
     6. READ MY PROFILE
  ======================================================= */

  async function readMyProfile() {

    const user = requireUser();

    try {

      const snapshot = await get(
        ref(database, `users/${user.uid}`)
      );

      if (!snapshot.exists()) {
        return null;
      }

      const profile = snapshot.val();

      if (
        !profile ||
        profile.uid !== user.uid
      ) {
        throw new Error(
          "Profile-এর UID যাচাই করা যায়নি।"
        );
      }

      return Object.freeze(profile);

    } catch (error) {

      if (error?.message?.includes("UID যাচাই")) {
        throw error;
      }

      throw new Error(
        databaseError(error).message
      );
    }
  }

  /* =======================================================
     7. UPDATE MY PROFILE NAME
  ======================================================= */

  async function updateMyProfileName(fullName) {

    const user = requireUser();

    const cleanName = validateName(fullName);

    try {

      const profile = await readMyProfile();

      if (!profile) {
        throw new Error(
          "আগে AYNA Profile তৈরি করুন।"
        );
      }

      await update(
        ref(database, `users/${user.uid}`),
        {
          fullName: cleanName
        }
      );

      return await readMyProfile();

    } catch (error) {

      if (
        error?.message ===
        "আগে AYNA Profile তৈরি করুন।"
      ) {
        throw error;
      }

      throw new Error(
        databaseError(error).message
      );
    }
  }

  /* =======================================================
     8. READ POSTS
  ======================================================= */

  async function readPosts({
    limit = DEFAULT_POST_LIMIT
  } = {}) {

    requireUser();

    const safeLimit = validateLimit(limit);

    try {

      const postsQuery = query(
        ref(database, "posts"),
        orderByChild("createdAt"),
        limitToLast(safeLimit)
      );

      const snapshot = await get(postsQuery);

      if (!snapshot.exists()) {
        return [];
      }

      const posts = [];

      snapshot.forEach(child => {

        const post = child.val();

        if (
          post &&
          typeof post === "object"
        ) {

          posts.push(
            Object.freeze({
              ...post,
              postId: child.key
            })
          );

        }

      });

      return posts.reverse();

    } catch (error) {

      throw new Error(
        databaseError(error).message
      );
    }
  }

  /* =======================================================
     9. READ SINGLE POST
  ======================================================= */

  async function readPost(postId) {

    requireUser();

    const safePostId = validatePostId(postId);

    try {

      const snapshot = await get(
        ref(database, `posts/${safePostId}`)
      );

      if (!snapshot.exists()) {
        return null;
      }

      const post = snapshot.val();

      if (!post || typeof post !== "object") {
        return null;
      }

      return Object.freeze({
        ...post,
        postId: snapshot.key
      });

    } catch (error) {

      throw new Error(
        databaseError(error).message
      );
    }
  }

  /* =======================================================
     10. CHECK PROFILE EXISTENCE
  ======================================================= */

  async function profileExists() {

    const profile = await readMyProfile();

    return profile !== null;
  }

  /* =======================================================
     11. READ CURRENT UID
  ======================================================= */

  function getCurrentUid() {

    return requireUser().uid;
  }

  /* =======================================================
     12. CORE ENGINE STATE
  ======================================================= */

  function getCoreState() {

    return aynaCore?.getState?.() || null;
  }

  /* =======================================================
     13. AUTH OBSERVER
  ======================================================= */

  function observeDatabaseUser(callback, onError) {

    if (!aynaAuth) {
      throw new Error(
        "AYNA Auth Engine instance is required."
      );
    }

    if (typeof callback !== "function") {
      throw new TypeError(
        "Database observer callback is required."
      );
    }

    return aynaAuth.observeAuth(

      async user => {

        if (!user) {
          callback(null);
          return;
        }

        try {

          const profile = await readMyProfile();

          callback(profile);

        } catch (error) {

          if (typeof onError === "function") {
            onError(error);
          } else {
            console.error(
              "[AYNA DATABASE] Observer error:",
              error
            );
          }
        }
      },

      onError
    );
  }

  /* =======================================================
     14. PUBLIC API
  ======================================================= */

  return Object.freeze({

    version: "1.0.0",

    getCurrentUid,

    readMyProfile,

    updateMyProfileName,

    readPosts,

    readPost,

    profileExists,

    getCoreState,

    observeDatabaseUser

  });
}

/* =========================================================
   END — AYNA BOOK DATABASE ENGINE
========================================================= */
