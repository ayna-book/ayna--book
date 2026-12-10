import {
  auth,
  authPersistenceReady,
  storage
} from "./firebase.js";

import {
  ref,
  uploadBytesResumable,
  getDownloadURL,
  deleteObject
} from "https://www.gstatic.com/firebasejs/13.5.0/firebase-storage.js";

// =====================================================
// AYNA BOOK — MEDIA UPLOAD SYSTEM
// Firebase SDK 13.5.0
// =====================================================

const MAX_PROFILE_SIZE = 5 * 1024 * 1024;
const MAX_IMAGE_SIZE = 10 * 1024 * 1024;
const MAX_VIDEO_SIZE = 50 * 1024 * 1024;
const MAX_AUDIO_SIZE = 20 * 1024 * 1024;

const IMAGE_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp"
];

const VIDEO_TYPES = [
  "video/mp4",
  "video/webm"
];

const AUDIO_TYPES = [
  "audio/mpeg",
  "audio/mp3",
  "audio/wav",
  "audio/ogg",
  "audio/webm",
  "audio/mp4"
];

// GET CURRENT AUTHENTICATED USER
async function getUser() {
  await authPersistenceReady;

  if (auth.currentUser) {
    return auth.currentUser;
  }

  return new Promise((resolve, reject) => {
    let unsubscribe = () => {};

    unsubscribe = auth.onAuthStateChanged(
      user => {
        unsubscribe();

        if (user) {
          resolve(user);
        } else {
          reject(new Error("প্রথমে Login করুন।"));
        }
      },
      error => {
        unsubscribe();
        reject(error);
      }
    );
  });
}

// VALIDATE FILE
function validateFile(file, allowedTypes, maxSize) {
  if (!(file instanceof Blob)) {
    throw new Error("সঠিক ফাইল নির্বাচন করুন।");
  }

  if (!allowedTypes.includes(file.type)) {
    throw new Error("এই ফাইলের ধরন অনুমোদিত নয়।");
  }

  if (file.size === 0 || file.size >= maxSize) {
    throw new Error(
      `ফাইলের আকার ${maxSize / (1024 * 1024)} MB-এর কম হতে হবে।`
    );
  }
}

// SAFE FILE EXTENSION
function getExtension(file) {
  const extensions = {
    "image/jpeg": "jpg",
    "image/png": "png",
    "image/webp": "webp",
    "video/mp4": "mp4",
    "video/webm": "webm",
    "audio/mpeg": "mp3",
    "audio/mp3": "mp3",
    "audio/wav": "wav",
    "audio/ogg": "ogg",
    "audio/webm": "weba",
    "audio/mp4": "m4a"
  };

  return extensions[file.type] || "bin";
}

// CREATE UNIQUE FILE NAME
function createFileName(file) {
  const extension = getExtension(file);

  const randomPart =
    globalThis.crypto?.randomUUID?.() ||
    `${Date.now()}_${Math.random().toString(36).slice(2)}`;

  return `${randomPart}.${extension}`;
}

// UPLOAD FILE WITH PROGRESS
async function uploadFile(
  file,
  folder,
  allowedTypes,
  maxSize,
  onProgress
) {
  const user = await getUser();

  validateFile(file, allowedTypes, maxSize);

  const fileName = createFileName(file);
  const fullPath = `${folder}/${user.uid}/${fileName}`;

  const fileRef = ref(storage, fullPath);

  const metadata = {
    contentType: file.type,
    customMetadata: {
      ownerUid: user.uid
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

      snapshot => {
        if (typeof onProgress === "function") {
          const percent = Math.round(
            (snapshot.bytesTransferred /
              snapshot.totalBytes) * 100
          );

          onProgress(percent);
        }
      },

      error => {
        console.error("AYNA BOOK Upload Error:", error);
        reject(error);
      },

      async () => {
        try {
          const url = await getDownloadURL(task.snapshot.ref);

          resolve({
            url,
            fullPath,
            name: fileName,
            size: file.size,
            contentType: file.type
          });

        } catch (error) {
          reject(error);
        }
      }
    );
  });
}

// =====================================================
// PROFILE PHOTO
// Usage: uploadProfilePhoto(file, progressCallback)
// Returns: { url, fullPath, name, size, contentType }
// =====================================================

export async function uploadProfilePhoto(file, onProgress) {
  return uploadFile(
    file,
    "profilePhotos",
    IMAGE_TYPES,
    MAX_PROFILE_SIZE,
    onProgress
  );
}

// =====================================================
// POST IMAGE
// =====================================================

export async function uploadPostImage(file, onProgress) {
  return uploadFile(
    file,
    "postMedia/images",
    IMAGE_TYPES,
    MAX_IMAGE_SIZE,
    onProgress
  );
}

// =====================================================
// POST VIDEO
// =====================================================

export async function uploadPostVideo(file, onProgress) {
  return uploadFile(
    file,
    "postMedia/videos",
    VIDEO_TYPES,
    MAX_VIDEO_SIZE,
    onProgress
  );
}

// =====================================================
// POST AUDIO
// =====================================================

export async function uploadPostAudio(file, onProgress) {
  return uploadFile(
    file,
    "postMedia/audios",
    AUDIO_TYPES,
    MAX_AUDIO_SIZE,
    onProgress
  );
}

// =====================================================
// DELETE OWN MEDIA
// Only files inside the current user's folders.
// =====================================================

export async function deleteOwnMedia(fullPath) {
  const user = await getUser();

  if (typeof fullPath !== "string" || !fullPath) {
    throw new Error("ফাইলের ঠিকানা সঠিক নয়।");
  }

  const allowedPrefixes = [
    `profilePhotos/${user.uid}/`,
    `postMedia/images/${user.uid}/`,
    `postMedia/videos/${user.uid}/`,
    `postMedia/audios/${user.uid}/`
  ];

  const isOwnerPath = allowedPrefixes.some(
    prefix => fullPath.startsWith(prefix)
  );

  if (!isOwnerPath || fullPath.includes("..")) {
    throw new Error("এই ফাইল মুছে ফেলার অনুমতি নেই।");
  }

  await deleteObject(ref(storage, fullPath));

  return { success: true };
}

// UPLOAD LIMITS
export const uploadLimits = {
  profilePhoto: MAX_PROFILE_SIZE,
  postImage: MAX_IMAGE_SIZE,
  postVideo: MAX_VIDEO_SIZE,
  postAudio: MAX_AUDIO_SIZE
};

console.log("AYNA BOOK Upload System Ready.");