
/* =====================================================
   AYNA BOOK — IMAGE ENGINE
   Version: 1.0.0
   Firebase SDK: 13.5.0

   Features:
   - Image validation
   - Image preview
   - Image dimensions
   - 8K image detection
   - Firebase Storage upload
   - Upload progress callback

   File: image-engine.js
===================================================== */

import {
  ref,
  uploadBytesResumable,
  getDownloadURL
} from "https://www.gstatic.com/firebasejs/13.5.0/firebase-storage.js";

import {
  auth,
  storage
} from "./firebase.js";

const CONFIG = Object.freeze({
  maxSize: 25 * 1024 * 1024,
  allowedTypes: [
    "image/jpeg",
    "image/png",
    "image/webp",
    "image/gif",
    "image/avif"
  ],
  maxWidth: 12000,
  maxHeight: 12000
});

function validateFile(file) {
  if (!(file instanceof File)) {
    throw new Error("PLEASE_SELECT_AN_IMAGE");
  }

  if (!CONFIG.allowedTypes.includes(file.type)) {
    throw new Error("UNSUPPORTED_IMAGE_FORMAT");
  }

  if (file.size <= 0 || file.size > CONFIG.maxSize) {
    throw new Error("IMAGE_SIZE_LIMIT_EXCEEDED");
  }

  return true;
}

async function readDimensions(file) {
  if (typeof createImageBitmap === "function") {
    const bitmap = await createImageBitmap(file);

    const result = {
      width: bitmap.width,
      height: bitmap.height
    };

    bitmap.close();
    return result;
  }

  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const image = new Image();

    image.onload = () => {
      const result = {
        width: image.naturalWidth,
        height: image.naturalHeight
      };

      URL.revokeObjectURL(url);
      resolve(result);
    };

    image.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("IMAGE_READ_FAILED"));
    };

    image.src = url;
  });
}

function safeName(name) {
  return String(name || "image")
    .replace(/\.[^.]+$/, "")
    .replace(/[^a-zA-Z0-9_-]/g, "_")
    .slice(0, 60) || "image";
}

export function createAynaImageEngine({
  authInstance = auth,
  storageInstance = storage
} = {}) {

  if (!authInstance || !storageInstance) {
    throw new Error("IMAGE_ENGINE_CONFIG_REQUIRED");
  }

  function currentUser() {
    const user = authInstance.currentUser;

    if (!user?.uid) {
      throw new Error("LOGIN_REQUIRED");
    }

    return user;
  }

  async function inspect(file) {
    validateFile(file);

    const dimensions = await readDimensions(file);

    if (
      dimensions.width > CONFIG.maxWidth ||
      dimensions.height > CONFIG.maxHeight
    ) {
      throw new Error("IMAGE_DIMENSIONS_TOO_LARGE");
    }

    const is8K =
      dimensions.width >= 7680 &&
      dimensions.height >= 4320;

    return Object.freeze({
      name: file.name,
      type: file.type,
      size: file.size,
      width: dimensions.width,
      height: dimensions.height,
      is8K,
      resolution: `${dimensions.width}x${dimensions.height}`
    });
  }

  function createPreview(file) {
    validateFile(file);

    const url = URL.createObjectURL(file);

    return Object.freeze({
      url,
      revoke() {
        URL.revokeObjectURL(url);
      }
    });
  }

  async function upload(
    file,
    {
      folder = "posts",
      onProgress = null
    } = {}
  ) {
    const user = currentUser();

    const details = await inspect(file);

    const allowedFolders = [
      "posts",
      "profiles",
      "stories",
      "messages",
      "covers"
    ];

    if (!allowedFolders.includes(folder)) {
      throw new Error("INVALID_IMAGE_FOLDER");
    }

    const uniqueName =
      `${Date.now()}_${crypto.randomUUID()}_${safeName(file.name)}`;

    const path =
      `media/${user.uid}/${folder}/${uniqueName}`;

    const imageRef = ref(storageInstance, path);

    const uploadTask = uploadBytesResumable(
      imageRef,
      file,
      {
        contentType: file.type,
        customMetadata: {
          ownerUid: user.uid,
          originalName: safeName(file.name),
          width: String(details.width),
          height: String(details.height)
        }
      }
    );

    const downloadURL = await new Promise(
      (resolve, reject) => {

        uploadTask.on(
          "state_changed",

          snapshot => {
            if (typeof onProgress === "function") {
              const progress =
                snapshot.totalBytes > 0
                  ? (
                      snapshot.bytesTransferred /
                      snapshot.totalBytes
                    ) * 100
                  : 0;

              onProgress({
                progress: Math.round(progress),
                transferred: snapshot.bytesTransferred,
                total: snapshot.totalBytes
              });
            }
          },

          error => reject(error),

          async () => {
            try {
              resolve(
                await getDownloadURL(uploadTask.snapshot.ref)
              );
            } catch (error) {
              reject(error);
            }
          }
        );
      }
    );

    return Object.freeze({
      success: true,
      ownerUid: user.uid,
      url: downloadURL,
      path,
      name: file.name,
      type: file.type,
      size: file.size,
      width: details.width,
      height: details.height,
      is8K: details.is8K
    });
  }

  return Object.freeze({
    inspect,
    createPreview,
    upload
  });
}

export const aynaImage =
  createAynaImageEngine();
