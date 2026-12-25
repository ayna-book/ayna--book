
import { getStorage, ref, uploadBytes,
  getDownloadURL, deleteObject } from
  "https://www.gstatic.com/firebasejs/11.6.0/firebase-storage.js";

import { app } from "./firebase-app.js";

export const storage = getStorage(app);

export async function uploadMedia(file, userId, onProgress) {
  if (!file || !userId) {
    throw new Error("ফাইল ও ব্যবহারকারী প্রয়োজন।");
  }

  const allowedTypes = [
    "image/jpeg", "image/png", "image/webp",
    "audio/mpeg", "audio/mp4", "audio/wav",
    "video/mp4", "video/webm"
  ];

  if (!allowedTypes.includes(file.type)) {
    throw new Error("এই ফাইলের ধরন অনুমোদিত নয়।");
  }

  const maxSize = file.type.startsWith("video/")
    ? 100 * 1024 * 1024
    : 20 * 1024 * 1024;

  if (file.size > maxSize) {
    throw new Error("ফাইলের আকার অনুমোদিত সীমা অতিক্রম করেছে।");
  }

  throw new Error(
    "Firebase Storage ব্যবহারের জন্য Blaze Plan প্রয়োজন। Spark-এ আপলোড বন্ধ রয়েছে।"
  );
}

export async function deleteMedia(path) {
  if (!path) throw new Error("ফাইলের পাথ পাওয়া যায়নি।");
  throw new Error("Spark Plan-এ Firebase Storage ব্যবহার করা যাচ্ছে না।");
}
