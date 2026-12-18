
import { db, auth } from "./firebase.js";

import {
  collection, addDoc, getDocs, query,
  orderBy, serverTimestamp
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

export async function addComment(postId, text) {
  const user = auth.currentUser;

  if (!user) throw new Error("লগইন করুন।");
  if (!text.trim()) throw new Error("মন্তব্য লিখুন।");

  const commentsRef = collection(
    db, "posts", postId, "comments"
  );

  return await addDoc(commentsRef, {
    text: text.trim(),
    authorId: user.uid,
    authorEmail: user.email || "",
    createdAt: serverTimestamp()
  });
}

export async function getComments(postId) {
  const commentsRef = collection(
    db, "posts", postId, "comments"
  );

  const q = query(
    commentsRef,
    orderBy("createdAt", "asc")
  );

  const result = await getDocs(q);

  return result.docs.map(d => ({
    id: d.id,
    ...d.data()
  }));
}
