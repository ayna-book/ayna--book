
/* =========================================================
   AYNA BOOK — POST ENGINE
   Version: 0.1.0
   Firebase SDK: 13.5.0

   Compatible:
   - core-engine.js
   - auth-engine.js
   - user-engine.js
   - database-engine.js

   Features:
   - Create text post
   - Edit own post
   - Delete own post
   - Read feed
   - Read single post
   - Realtime feed observer

   Media upload is handled by media-engine.js.
========================================================= */

import {
  ref,
  get,
  set,
  update,
  remove,
  push,
  query,
  orderByChild,
  limitToLast,
  onValue,
  serverTimestamp
} from 'https://www.gstatic.com/firebasejs/13.5.0/firebase-database.js';

/* =========================================================
   1. CONFIGURATION
========================================================= */

const ENGINE_VERSION = '0.1.0';

const MAX_POST_LENGTH = 5000;
const DEFAULT_FEED_LIMIT = 20;
const MAX_FEED_LIMIT = 50;

/* =========================================================
   2. INPUT VALIDATION
========================================================= */

function cleanPostText(value) {
  if (typeof value !== 'string') {
    throw new TypeError('Post অবশ্যই Text হতে হবে।');
  }

  const text = value
    .replace(/\r\n?/g, '\n')
    .replace(/\u0000/g, '')
    .trim();

  if (!text) {
    throw new Error('খালি Post Publish করা যাবে না।');
  }

  if (text.length > MAX_POST_LENGTH) {
    throw new RangeError(
      `Post সর্বোচ্চ ${MAX_POST_LENGTH} অক্ষরের হতে পারবে।`
    );
  }

  return text;
}

function validateFeedLimit(value) {
  const limit = Number(value);

  if (
    !Number.isInteger(limit) ||
    limit < 1 ||
    limit > MAX_FEED_LIMIT
  ) {
    throw new RangeError(
      `Feed limit 1 থেকে ${MAX_FEED_LIMIT} হতে হবে।`
    );
  }

  return limit;
}

function validatePostId(postId) {
  if (
    typeof postId !== 'string' ||
    !postId.trim() ||
    /[.#$\[\]\/]/.test(postId)
  ) {
    throw new Error('Post ID সঠিক নয়।');
  }

  return postId;
}

/* =========================================================
   3. ERROR HANDLER
========================================================= */

function safePostError(error) {
  const code = error?.code || 'post/unknown';

  const messages = {
    'PERMISSION_DENIED':
      'Firebase Rules এই কাজের অনুমতি দেয়নি।',

    'NETWORK_ERROR':
      'ইন্টারনেট সংযোগ পরীক্ষা করুন।',

    'post/unknown':
      'Post কাজটি সম্পন্ন করা যায়নি।'
  };

  return {
    code,
    message:
      messages[code] ||
      error?.message ||
      'Post operation failed.'
  };
}

/* =========================================================
   4. POST ENGINE FACTORY
========================================================= */

export function createAynaPostEngine({
  auth,
  database,
  aynaAuth = null,
  aynaUser,
  aynaDatabase,
  aynaCore = null
} = {}) {

  if (!auth) {
    throw new Error('Firebase Auth is required.');
  }

  if (!database) {
    throw new Error('Firebase Database is required.');
  }

  if (!aynaUser) {
    throw new Error('AYNA User Engine is required.');
  }

  if (!aynaDatabase) {
    throw new Error('AYNA Database Engine is required.');
  }

  /* =======================================================
     5. AUTHENTICATION
  ======================================================= */

  function requireUser() {
    const user = auth.currentUser;

    if (!user?.uid) {
      throw new Error(
        'Post ব্যবহার করতে আগে Login করুন।'
      );
    }

    return user;
  }

  /* =======================================================
     6. GET VERIFIED PROFILE
  ======================================================= */

  async function getVerifiedProfile() {
    const user = requireUser();

    const profile = await aynaUser.getProfile();

    if (!profile) {
      throw new Error(
        'আপনার AYNA Profile পাওয়া যায়নি।'
      );
    }

    if (profile.uid !== user.uid) {
      throw new Error(
        'Profile UID এবং Login UID মিলছে না।'
      );
    }

    if (
      typeof profile.aynaId !== 'string' ||
      !/^AYNA-[A-F0-9]{12}$/.test(profile.aynaId)
    ) {
      throw new Error('সঠিক AYNA ID পাওয়া যায়নি।');
    }

    if (
      typeof profile.fullName !== 'string' ||
      !profile.fullName.trim()
    ) {
      throw new Error('Profile Name পাওয়া যায়নি।');
    }

    if (profile.status !== 'active') {
      throw new Error('আপনার Account সক্রিয় নয়।');
    }

    return {
      uid: user.uid,
      aynaId: profile.aynaId,
      fullName: profile.fullName.trim()
    };
  }

  /* =======================================================
     7. CREATE POST
  ======================================================= */

  async function createPost({ text } = {}) {
    const cleanText = cleanPostText(text);

    const author = await getVerifiedProfile();

    try {
      const postsRef = ref(database, 'posts');

      const newPostRef = push(postsRef);

      const postId = newPostRef.key;

      if (!postId) {
        throw new Error(
          'নতুন Post ID তৈরি করা যায়নি।'
        );
      }

      const postData = {
        authorUid: author.uid,
        authorAynaId: author.aynaId,
        authorName: author.fullName,

        text: cleanText,

        status: 'published',

        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      };

      await set(newPostRef, postData);

      const snapshot = await get(newPostRef);

      return {
        success: true,
        postId,
        post: snapshot.exists()
          ? {
              postId,
              ...snapshot.val()
            }
          : null
      };

    } catch (error) {
      const safeError = safePostError(error);

      throw new Error(safeError.message);
    }
  }

  /* =======================================================
     8. READ FEED
  ======================================================= */

  async function getFeed({
    limit = DEFAULT_FEED_LIMIT
  } = {}) {

    requireUser();

    const safeLimit = validateFeedLimit(limit);

    try {
      return await aynaDatabase.readPosts({
        limit: safeLimit
      });

    } catch (error) {
      const safeError = safePostError(error);
      throw new Error(safeError.message);
    }
  }

  /* =======================================================
     9. READ SINGLE POST
  ======================================================= */

  async function getPost(postId) {
    requireUser();

    const safeId = validatePostId(postId);

    try {
      return await aynaDatabase.readPost(safeId);

    } catch (error) {
      const safeError = safePostError(error);
      throw new Error(safeError.message);
    }
  }

  /* =======================================================
     10. EDIT OWN POST
  ======================================================= */

  async function editPost(postId, { text } = {}) {
    const user = requireUser();

    const safeId = validatePostId(postId);
    const cleanText = cleanPostText(text);

    const postRef = ref(
      database,
      `posts/${safeId}`
    );

    try {
      const snapshot = await get(postRef);

      if (!snapshot.exists()) {
        throw new Error('Post পাওয়া যায়নি।');
      }

      const existingPost = snapshot.val();

      if (existingPost.authorUid !== user.uid) {
        throw new Error(
          'শুধু নিজের Post Edit করতে পারবেন।'
        );
      }

      await update(postRef, {
        text: cleanText,
        updatedAt: serverTimestamp()
      });

      const updatedSnapshot = await get(postRef);

      return {
        success: true,
        postId: safeId,
        post: {
          postId: safeId,
          ...updatedSnapshot.val()
        }
      };

    } catch (error) {
      const safeError = safePostError(error);

      throw new Error(
        error?.message === 'Post পাওয়া যায়নি।' ||
        error?.message ===
          'শুধু নিজের Post Edit করতে পারবেন।'
          ? error.message
          : safeError.message
      );
    }
  }

  /* =======================================================
     11. DELETE OWN POST
  ======================================================= */

  async function deletePost(postId) {
    const user = requireUser();

    const safeId = validatePostId(postId);

    const postRef = ref(
      database,
      `posts/${safeId}`
    );

    try {
      const snapshot = await get(postRef);

      if (!snapshot.exists()) {
        throw new Error('Post পাওয়া যায়নি।');
      }

      const existingPost = snapshot.val();

      if (existingPost.authorUid !== user.uid) {
        throw new Error(
          'শুধু নিজের Post Delete করতে পারবেন।'
        );
      }

      await remove(postRef);

      return {
        success: true,
        postId: safeId,
        message: 'Post Delete হয়েছে।'
      };

    } catch (error) {
      const safeError = safePostError(error);

      throw new Error(
        error?.message === 'Post পাওয়া যায়নি।' ||
        error?.message ===
          'শুধু নিজের Post Delete করতে পারবেন।'
          ? error.message
          : safeError.message
      );
    }
  }

  /* =======================================================
     12. REALTIME FEED
  ======================================================= */

  function observeFeed(
    callback,
    {
      limit = DEFAULT_FEED_LIMIT,
      onError
    } = {}
  ) {
    requireUser();

    if (typeof callback !== 'function') {
      throw new TypeError(
        'Feed callback function প্রয়োজন।'
      );
    }

    const safeLimit = validateFeedLimit(limit);

    const feedQuery = query(
      ref(database, 'posts'),
      orderByChild('createdAt'),
      limitToLast(safeLimit)
    );

    return onValue(
      feedQuery,

      snapshot => {
        const posts = [];

        snapshot.forEach(child => {
          posts.push({
            postId: child.key,
            ...child.val()
          });
        });

        callback(posts.reverse());
      },

      error => {
        const safeError = safePostError(error);

        if (typeof onError === 'function') {
          onError(
            new Error(safeError.message)
          );
        }
      }
    );
  }

  /* =======================================================
     13. ENGINE INFORMATION
  ======================================================= */

  function getCoreState() {
    return aynaCore?.getState?.() || null;
  }

  /* =======================================================
     14. PUBLIC API
  ======================================================= */

  return Object.freeze({

    version: ENGINE_VERSION,

    createPost,

    getFeed,

    getPost,

    editPost,

    deletePost,

    observeFeed,

    getCoreState

  });
}

/* =========================================================
   END — AYNA BOOK POST ENGINE
========================================================= */
