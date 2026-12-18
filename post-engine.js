
import { db, auth } from "./firebase.js";

import {
  collection, doc, addDoc, updateDoc, deleteDoc,
  query, where, orderBy, onSnapshot,
  serverTimestamp, setDoc, getDoc, deleteField
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

const postsRef = collection(db, "posts");

export async function createPost(text, visibility) {
  const user = auth.currentUser;

  if (!user) throw new Error("প্রথমে লগইন করুন।");
  if (!text.trim()) throw new Error("পোস্টের লেখা খালি রাখা যাবে না।");

  return await addDoc(postsRef, {
    text: text.trim(),
    authorId: user.uid,
    authorEmail: user.email || "",
    visibility,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp()
  });
}

export function subscribePosts(uid, callback, onError) {
  const posts = new Map();

  const publish = () => {
    callback(
      [...posts.values()].sort((a, b) =>
        (b.createdAt?.seconds || 0) -
        (a.createdAt?.seconds || 0)
      )
    );
  };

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

  const unsubPublic = onSnapshot(publicQuery, snapshot => {
    snapshot.docs.forEach(d => posts.set(d.id, {
      id: d.id, ...d.data()
    }));

    // Public পোস্ট মুছে গেলে পুরোনো cache থেকে বাদ দিন।
    const publicIds = new Set(snapshot.docs.map(d => d.id));

    for (const [id, post] of posts) {
      if (post.visibility === "public" && !publicIds.has(id)) {
        posts.delete(id);
      }
    }
    publish();
  }, onError);

  const unsubOwn = onSnapshot(ownQuery, snapshot => {
    snapshot.docs.forEach(d => posts.set(d.id, {
      id: d.id, ...d.data()
    }));

    const ownIds = new Set(snapshot.docs.map(d => d.id));

    for (const [id, post] of posts) {
      if (post.authorId === uid && !ownIds.has(id)) {
        posts.delete(id);
      }
    }
    publish();
  }, onError);

  return () => {
    unsubPublic();
    unsubOwn();
  };
}

export async function editPost(postId, text, visibility) {
  const user = auth.currentUser;
  if (!user) throw new Error("লগইন প্রয়োজন।");

  await updateDoc(doc(db, "posts", postId), {
    text: text.trim(),
    visibility,
    updatedAt: serverTimestamp()
  });
}

export async function removePost(postId) {
  const user = auth.currentUser;
  if (!user) throw new Error("লগইন প্রয়োজন।");

  await deleteDoc(doc(db, "posts", postId));
}

export async function toggleLike(postId) {
  const user = auth.currentUser;
  if (!user) throw new Error("লগইন প্রয়োজন।");

  const likeRef = doc(db, "posts", postId, "likes", user.uid);
  const existing = await getDoc(likeRef);

  if (existing.exists()) {
    await deleteDoc(likeRef);
    return false;
  }

  await setDoc(likeRef, {
    userId: user.uid,
    createdAt: serverTimestamp()
  });

  return true;
}

export async function hasLiked(postId) {
  const user = auth.currentUser;
  if (!user) return false;

  const likeRef = doc(db, "posts", postId, "likes", user.uid);
  const result = await getDoc(likeRef);

  return result.exists();
}
