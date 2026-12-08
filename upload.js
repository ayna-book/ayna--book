
/* =========================================================
   AYNA BOOK
   FILE: upload.js
   FIREBASE SDK: 10.12.2

   MEDIA UPLOAD SYSTEM
   1. Profile Photo
   2. Post Image
   3. Post Video
   4. Upload Progress
   5. Delete Own Media

   STORAGE PATHS:
   profilePhotos/{uid}/{filename}
   postMedia/{uid}/images/{filename}
   postMedia/{uid}/videos/{filename}
   ========================================================= */

import {
  ref,
  uploadBytesResumable,
  getDownloadURL,
  deleteObject
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-storage.js";

import {
  onAuthStateChanged
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";

import {
  auth,
  storage,
  authPersistenceReady
} from "./firebase.js";

// =========================================================
// 1. FILE LIMITS
// =========================================================

const LIMITS = Object.freeze({
  profileImage: 5 * 1024 * 1024,
  postImage: 10 * 1024 * 1024,
  postVideo: 50 * 1024 * 1024
});

const IMAGE_TYPES = Object.freeze([
  "image/jpeg",
  "image/png",
  "image/webp"
]);

const VIDEO_TYPES = Object.freeze([
  "video/mp4",
  "video/webm"
]);

// =========================================================
// 2. AUTHENTICATION CHECK
// =========================================================

async function getUser() {
  await authPersistenceReady;

  if (auth.currentUser) {
    return auth.currentUser;
  }

  const user = await new Promise((resolve, reject) => {
    let unsubscribe = () => {};

    unsubscribe = onAuthStateChanged(
      auth,
      (currentUser) => {
        unsubscribe();
        resolve(currentUser);
      },
      (error) => {
        unsubscribe();
        reject(error);
      }
    );
  });

  if (!user) {
    throw new Error("আগে AYNA BOOK-এ লগইন করুন।");
  }

  return user;
}

// =========================================================
// 3. FILE VALIDATION
// =========================================================

function validateFile(file, allowedTypes, maxSize) {
  if (!(file instanceof Blob)) {
    throw new Error("সঠিক ফাইল নির্বাচন করুন।");
  }

  if (!allowedTypes.includes(file.type)) {
    throw new Error("অনুমোদিত ফাইলের ধরন ব্যবহার করুন।");
  }

  // Storage Rules-এর < সীমার সঙ্গে মিল রাখা হয়েছে।
  if (file.size <= 0 || file.size >= maxSize) {
    throw new Error(
      `ফাইলের আকার ${Math.floor(maxSize / 1024 / 1024)} MB-এর কম হতে হবে।`
    );
  }
}

// =========================================================
// 4. SAFE FILE NAME
// =========================================================

function safeFileName(file) {
  const originalName = String(file.name || "file");

  const extension = originalName.includes(".")
    ? originalName.split(".").pop().toLowerCase()
    : "file";

  const safeExtension =
    extension.replace(/[^a-z0-9]/g, "") || "file";

  const uniqueId =
    globalThis.crypto?.randomUUID
      ? globalThis.crypto.randomUUID()
      : `${Date.now()}_${Math.random().toString(36).slice(2)}`;

  return `${uniqueId}.${safeExtension}`;
}

// =========================================================
// 5. COMMON UPLOAD FUNCTION
// =========================================================

async function uploadMedia(
  file,
  pathBuilder,
  allowedTypes,
  maxSize,
  onProgress
) {
  const user = await getUser();

  validateFile(file, allowedTypes, maxSize);

  const fileName = safeFileName(file);

  // Rules-এর সঙ্গে সামঞ্জস্যপূর্ণ Storage path
  const filePath = pathBuilder(user.uid, fileName);

  const fileRef = ref(storage, filePath);

  const metadata = {
    contentType: file.type,
    customMetadata: {
      ownerUid: user.uid,
      appName: "AYNA BOOK"
    }
  };

  return new Promise((resolve, reject) => {
    const task = uploadBytesResumable(
      fileRef,
      file,
      metadata
    );

    task.on(
      "state_changed",

      (snapshot) => {
        const progress = Math.round(
          (snapshot.bytesTransferred /
            snapshot.totalBytes) * 100
        );

        if (typeof onProgress === "function") {
          onProgress(progress);
        }
      },

      (error) => {
        console.error("AYNA BOOK Upload Error:", error);
        reject(error);
      },

      async () => {
        try {
          const url = await getDownloadURL(
            task.snapshot.ref
          );

          resolve({
            url,
            fullPath: task.snapshot.ref.fullPath,
            name: fileName,
            size: file.size,
            contentType: file.type
          });

        } catch (error) {
          console.error("Download URL Error:", error);
          reject(error);
        }
      }
    );
  });
}

// =========================================================
// 6. UPLOAD PROFILE PHOTO
// =========================================================

export async function uploadProfilePhoto(file, onProgress) {
  return uploadMedia(
    file,
    (uid, name) => `profilePhotos/${uid}/${name}`,
    IMAGE_TYPES,
    LIMITS.profileImage,
    onProgress
  );
}

// =========================================================
// 7. UPLOAD POST IMAGE
// =========================================================

export async function uploadPostImage(file, onProgress) {
  return uploadMedia(
    file,
    (uid, name) => `postMedia/${uid}/images/${name}`,
    IMAGE_TYPES,
    LIMITS.postImage,
    onProgress
  );
}

// =========================================================
// 8. UPLOAD POST VIDEO
// =========================================================

export async function uploadPostVideo(file, onProgress) {
  return uploadMedia(
    file,
    (uid, name) => `postMedia/${uid}/videos/${name}`,
    VIDEO_TYPES,
    LIMITS.postVideo,
    onProgress
  );
}

// =========================================================
// 9. DELETE OWN UPLOADED MEDIA
// =========================================================

export async function deleteOwnMedia(filePath) {
  const user = await getUser();

  if (
    typeof filePath !== "string" ||
    !filePath.trim() ||
    filePath.includes("..")
  ) {
    throw new Error("সঠিক ফাইল পাথ পাওয়া যায়নি।");
  }

  const allowedPaths = [
    `profilePhotos/${user.uid}/`,
    `postMedia/${user.uid}/images/`,
    `postMedia/${user.uid}/videos/`
  ];

  const isOwnerPath = allowedPaths.some(
    (prefix) => filePath.startsWith(prefix)
  );

  if (!isOwnerPath) {
    throw new Error(
      "শুধু নিজের আপলোড করা মিডিয়া মুছতে পারবেন।"
    );
  }

  await deleteObject(ref(storage, filePath));

  return true;
}

// =========================================================
// 10. EXPORT LIMITS
// =========================================================

export const uploadLimits = LIMITS;

console.log("AYNA BOOK Upload System loaded.");
