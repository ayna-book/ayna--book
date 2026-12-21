// storage-rtdb-post.js — Uploads media to Firebase Storage and writes metadata to RTDB

import {
  ref as storageRef,
  uploadBytesResumable,
  getDownloadURL
} from "https://www.gstatic.com/firebasejs/11.0.2/firebase-storage.js";
import {
  ref as dbRef,
  push,
  set
} from "https://www.gstatic.com/firebasejs/11.0.2/firebase-database.js";

const ALLOWED_PREFIXES = ["image/", "audio/", "video/"];
const MAX_BYTES = 100 * 1024 * 1024; // 100 MB (match storage.rules)

export function detectMediaType(file) {
  if (!file?.type) return "";
  if (file.type.startsWith("image/")) return "image";
  if (file.type.startsWith("audio/")) return "audio";
  if (file.type.startsWith("video/")) return "video";
  return "";
}

export async function publishPostWithMedia({
  auth,
  storage,
  db,
  text = "",
  file = null,
  onProgress = null
}) {
  const user = auth?.currentUser;
  if (!user) {
    throw new Error("পোস্ট করার আগে Firebase Auth দিয়ে সাইন-ইন থাকতে হবে।");
  }

  const cleanText = String(text || "").trim();
  if (!cleanText && !file) {
    throw new Error("লেখা বা অডিও/ভিডিও/ছবি ফাইল দিন।");
  }

  let mediaUrl = "";
  let mediaType = "";
  let storagePath = "";

  if (file) {
    const isAllowedType = ALLOWED_PREFIXES.some((p) => file.type.startsWith(p));
    if (!isAllowedType) {
      throw new Error("শুধু image, audio বা video ফাইল অনুমোদিত।");
    }
    if (file.size > MAX_BYTES) {
      throw new Error("ফাইল ১০০ MB-এর বেশি হতে পারবে না।");
    }

    mediaType = detectMediaType(file);
    const safeName = String(file.name || "media").replace(/[^a-zA-Z0-9._-]/g, "_");
    storagePath = `posts/${user.uid}/${Date.now()}_${safeName}`;

    const fileRef = storageRef(storage, storagePath);
    const task = uploadBytesResumable(fileRef, file, { contentType: file.type });

    mediaUrl = await new Promise((resolve, reject) => {
      task.on(
        "state_changed",
        (snap) => {
          const pct = snap.totalBytes
            ? Math.round((snap.bytesTransferred / snap.totalBytes) * 100)
            : 0;
          onProgress?.(pct, snap.state);
        },
        (err) => reject(err),
        async () => {
          const url = await getDownloadURL(task.snapshot.ref);
          resolve(url);
        }
      );
    });
  }

  const postsListRef = dbRef(db, "posts");
  const newPostRef = push(postsListRef);

  const payload = {
    postId: newPostRef.key,
    author: user.email || user.uid,
    authorUid: user.uid,
    text: cleanText,
    mediaUrl,
    mediaType,
    storagePath,
    likes: 0,
    revisions: [],
    createdAt: Date.now()
  };

  await set(newPostRef, payload);
  return payload;
}