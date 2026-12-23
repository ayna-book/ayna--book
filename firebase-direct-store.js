import { getStorage, ref as sRef, uploadBytesResumable, getDownloadURL } from "https://www.gstatic.com/firebasejs/11.0.2/firebase-storage.js";
import { getDatabase, ref as dbRef, push, set } from "https://www.gstatic.com/firebasejs/11.0.2/firebase-database.js";

export async function saveToFirebaseStore(app, { folder = "posts_media", rtdbPath = "posts", file, payload = {}, onProgress }) {
  const storage = getStorage(app);
  const db = getDatabase(app);

  let mediaUrl = "";
  let storagePath = "";

  if (file) {
    const safeName = (file.name || "media.bin").replace(/[^a-zA-Z0-9._-]/g, "_");
    storagePath = `${folder}/${Date.now()}_${safeName}`;
    const fileRef = sRef(storage, storagePath);
    const task = uploadBytesResumable(fileRef, file);

    await new Promise((resolve, reject) => {
      task.on(
        "state_changed",
        (snap) => {
          if (typeof onProgress === "function") {
            const pct = Math.round((snap.bytesTransferred / Math.max(1, snap.totalBytes)) * 100);
            onProgress(pct);
          }
        },
        reject,
        resolve
      );
    });

    mediaUrl = await getDownloadURL(task.snapshot.ref);
  }

  const nodeRef = push(dbRef(db, rtdbPath));
  const record = {
    id: nodeRef.key,
    ...payload,
    mediaUrl,
    storagePath,
    mediaType: file?.type || payload.mediaType || "",
    storedAt: Date.now()
  };

  await set(nodeRef, record);
  return record;
}