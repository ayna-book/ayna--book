
import { db, auth } from "./firebase.js";

import {
  collection,
  doc,
  addDoc,
  updateDoc,
  deleteDoc,
  query,
  where,
  orderBy,
  onSnapshot,
  serverTimestamp,
  getDoc,
  setDoc
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

// =====================================
// POSTS COLLECTION
// =====================================

const postsRef = collection(db, "posts");

// =====================================
// LOGIN CHECK
// =====================================

function getCurrentUser() {
  const user = auth.currentUser;

  if (!user) {
    throw new Error("প্রথমে AYNA BOOK-এ লগইন করুন।");
  }

  return user;
}

// =====================================
// CREATE POST
// =====================================

export async function createPost(text, visibility = "public") {
  const user = getCurrentUser();

  const cleanText = String(text || "").trim();

  if (!cleanText) {
    throw new Error("পোস্টের লেখা লিখুন।");
  }

  if (cleanText.length > 10000) {
    throw new Error("পোস্ট সর্বোচ্চ ১০,০০০ অক্ষরের হতে পারবে।");
  }

  if (!["public", "private"].includes(visibility)) {
    throw new Error("সঠিক Privacy নির্বাচন করুন।");
  }

  const postData = {
    text: cleanText,
    authorId: user.uid,
    authorEmail: user.email || "",
    visibility,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp()
  };

  try {
    const result = await addDoc(postsRef, postData);

    console.log("POST PUBLISHED:", result.id);

    return result.id;

  } catch (error) {
    console.error("POST PUBLISH FAILED:", {
      projectId: db.app.options.projectId,
      uid: user.uid,
      errorCode: error.code,
      errorMessage: error.message
    });

    throw error;
  }
}

// =====================================
// SUBSCRIBE POSTS
// =====================================

export function subscribePosts(uid, callback, onError = console.error) {
  if (!uid) {
    throw new Error("User UID পাওয়া যায়নি।");
  }

  const publicQuery = query(
    postsRef,
    where("visibility", "==", "public"),
    orderBy("createdAt", "desc")
  );

  const ownQuery = query(
    postsRef,
    where("authorId", "==", uid),
    orderBy("createdAt", "desc")
  );

  const postsMap = new Map();

  let publicLoaded = false;
  let ownLoaded = false;

  function publish() {
    const posts = Array.from(postsMap.values());

    posts.sort((a, b) => {
      const timeA = a.createdAt?.seconds || 0;
      const timeB = b.createdAt?.seconds || 0;

      return timeB - timeA;
    });

    callback(posts);
  }

  const unsubscribePublic = onSnapshot(
    publicQuery,
    snapshot => {
      postsMap.forEach((post, id) => {
        if (post.visibility === "public") {
          postsMap.delete(id);
        }
      });

      snapshot.forEach(item => {
        postsMap.set(item.id, {
          id: item.id,
          ...item.data()
        });
      });

      publicLoaded = true;

      if (ownLoaded) publish();
    },
    error => {
      console.error("PUBLIC POSTS ERROR:", error);
      onError(error);
    }
  );

  const unsubscribeOwn = onSnapshot(
    ownQuery,
    snapshot => {
      snapshot.forEach(item => {
        postsMap.set(item.id, {
          id: item.id,
          ...item.data()
        });
      });

      ownLoaded = true;

      if (publicLoaded) publish();
    },
    error => {
      console.error("MY POSTS ERROR:", error);
      onError(error);
    }
  );

  return () => {
    unsubscribePublic();
    unsubscribeOwn();
  };
}

// =====================================
// EDIT POST
// =====================================

export async function editPost(
  postId,
  text,
  visibility = "public"
) {
  const user = getCurrentUser();

  const cleanText = String(text || "").trim();

  if (!postId) {
    throw new Error("Post ID পাওয়া যায়নি।");
  }

  if (!cleanText || cleanText.length > 10000) {
    throw new Error("পোস্টের লেখা সঠিক নয়।");
  }

  if (!["public", "private"].includes(visibility)) {
    throw new Error("Privacy সঠিক নয়।");
  }

  const postRef = doc(db, "posts", postId);
  const snapshot = await getDoc(postRef);

  if (!snapshot.exists()) {
    throw new Error("পোস্ট পাওয়া যায়নি।");
  }

  if (snapshot.data().authorId !== user.uid) {
    throw new Error("শুধু নিজের পোস্ট সম্পাদনা করতে পারবেন।");
  }

  await updateDoc(postRef, {
    text: cleanText,
    visibility,
    updatedAt: serverTimestamp()
  });

  return true;
}

// =====================================
// DELETE POST
// =====================================

export async function removePost(postId) {
  const user = getCurrentUser();

  if (!postId) {
    throw new Error("Post ID পাওয়া যায়নি।");
  }

  const postRef = doc(db, "posts", postId);
  const snapshot = await getDoc(postRef);

  if (!snapshot.exists()) {
    throw new Error("পোস্ট পাওয়া যায়নি।");
  }

  if (snapshot.data().authorId !== user.uid) {
    throw new Error("শুধু নিজের পোস্ট মুছতে পারবেন।");
  }

  await deleteDoc(postRef);

  return true;
}

// =====================================
// TOGGLE LIKE
// =====================================

export async function toggleLike(postId) {
  const user = getCurrentUser();

  if (!postId) {
    throw new Error("Post ID পাওয়া যায়নি।");
  }

  const likeRef = doc(
    db,
    "posts",
    postId,
    "likes",
    user.uid
  );

  const snapshot = await getDoc(likeRef);

  if (snapshot.exists()) {
    await deleteDoc(likeRef);
    return false;
  }

  await setDoc(likeRef, {
    userId: user.uid,
    createdAt: serverTimestamp()
  });

  return true;
}

// =====================================
// CHECK LIKE
// =====================================

export async function hasLiked(postId) {
  const user = getCurrentUser();

  const likeRef = doc(
    db,
    "posts",
    postId,
    "likes",
    user.uid
  );

  const snapshot = await getDoc(likeRef);

  return snapshot.exists();
}

// =====================================
// GET SINGLE POST
// =====================================

export async function getPost(postId) {
  getCurrentUser();

  if (!postId) {
    throw new Error("Post ID পাওয়া যায়নি।");
  }

  const postRef = doc(db, "posts", postId);
  const snapshot = await getDoc(postRef);

  if (!snapshot.exists()) {
    return null;
  }

  return {
    id: snapshot.id,
    ...snapshot.data()
  };
}
