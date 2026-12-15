
/* =====================================================
   AYNA BOOK — VIDEO ENGINE
   Features: 8K Video, Preview, Metadata, Upload Progress
   Firebase SDK: 13.5.0
===================================================== */

import {
  ref,
  uploadBytesResumable,
  getDownloadURL
} from "https://www.gstatic.com/firebasejs/13.5.0/firebase-storage.js";

import { auth, storage } from "./firebase.js";

const VIDEO_CONFIG = Object.freeze({
  version: "1.0.0",

  eightK: {
    width: 7680,
    height: 4320
  },

  maxFileSize: 2 * 1024 * 1024 * 1024,

  allowedTypes: [
    "video/mp4",
    "video/webm",
    "video/quicktime"
  ]
});

function validateVideo(file) {
  if (!(file instanceof File)) {
    throw new Error("একটি ভিডিও নির্বাচন করুন।");
  }

  if (!VIDEO_CONFIG.allowedTypes.includes(file.type)) {
    throw new Error("এই ভিডিও ফরম্যাট সমর্থিত নয়।");
  }

  if (file.size <= 0) {
    throw new Error("ভিডিও ফাইলটি খালি।");
  }

  if (file.size > VIDEO_CONFIG.maxFileSize) {
    throw new Error("ভিডিওর সর্বোচ্চ আকার 2 GB।");
  }

  return true;
}

function getVideoMetadata(file) {
  validateVideo(file);

  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const video = document.createElement("video");

    video.preload = "metadata";

    video.onloadedmetadata = () => {
      const width = video.videoWidth;
      const height = video.videoHeight;

      const result = {
        name: file.name,
        type: file.type,
        size: file.size,
        sizeMB: Number(
          (file.size / 1024 / 1024).toFixed(2)
        ),
        width,
        height,
        duration: Number(video.duration.toFixed(2)),
        is8K:
          width >= VIDEO_CONFIG.eightK.width &&
          height >= VIDEO_CONFIG.eightK.height,
        resolution: `${width}x${height}`,
        aspectRatio: Number(
          (width / height).toFixed(3)
        )
      };

      URL.revokeObjectURL(url);
      resolve(result);
    };

    video.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("ভিডিওর তথ্য পড়া যাচ্ছে না।"));
    };

    video.src = url;
  });
}

function createPreview(file, videoElement) {
  validateVideo(file);

  if (!(videoElement instanceof HTMLVideoElement)) {
    throw new Error("সঠিক VIDEO element প্রয়োজন।");
  }

  const oldURL = videoElement.dataset.aynaObjectUrl;

  if (oldURL) URL.revokeObjectURL(oldURL);

  const url = URL.createObjectURL(file);

  videoElement.src = url;
  videoElement.controls = true;
  videoElement.playsInline = true;
  videoElement.preload = "metadata";
  videoElement.dataset.aynaObjectUrl = url;

  return url;
}

function clearPreview(videoElement) {
  if (!(videoElement instanceof HTMLVideoElement)) return;

  const url = videoElement.dataset.aynaObjectUrl;

  videoElement.pause();
  videoElement.removeAttribute("src");
  videoElement.load();

  if (url) URL.revokeObjectURL(url);

  delete videoElement.dataset.aynaObjectUrl;
}

function check8KCameraSupport() {
  const supported =
    typeof navigator !== "undefined" &&
    !!navigator.mediaDevices?.getUserMedia;

  return {
    cameraAPIAvailable: supported,
    targetResolution: VIDEO_CONFIG.eightK,
    note:
      "API পাওয়া গেলেই 8K ক্যামেরা নিশ্চিত হয় না। " +
      "ক্যামেরা, ব্রাউজার ও ডিভাইসের বাস্তব ক্ষমতা পরীক্ষা করতে হবে।"
  };
}

async function get8KCameraStream() {
  if (!navigator.mediaDevices?.getUserMedia) {
    throw new Error("এই ব্রাউজারে ক্যামেরা API নেই।");
  }

  try {
    return await navigator.mediaDevices.getUserMedia({
      audio: true,
      video: {
        width: { ideal: 7680 },
        height: { ideal: 4320 },
        frameRate: { ideal: 30 }
      }
    });
  } catch (error) {
    throw new Error(
      `8K ক্যামেরা চালু করা যায়নি: ${error.message}`
    );
  }
}

async function uploadVideo(file, options = {}) {
  validateVideo(file);

  const user = auth.currentUser;

  if (!user) {
    throw new Error("ভিডিও আপলোড করতে লগইন করুন।");
  }

  const folder = options.folder || "videos";

  const safeName = file.name
    .replace(/[^a-zA-Z0-9._-]/g, "_")
    .slice(-100);

  const uniqueName =
    `${Date.now()}-${crypto.randomUUID()}-${safeName}`;

  const path = `media/${user.uid}/${folder}/${uniqueName}`;

  const fileRef = ref(storage, path);

  const task = uploadBytesResumable(fileRef, file, {
    contentType: file.type,
    customMetadata: {
      ownerUID: user.uid,
      mediaType: "video",
      originalName: safeName
    }
  });

  return new Promise((resolve, reject) => {
    task.on(
      "state_changed",

      snapshot => {
        const progress =
          snapshot.totalBytes > 0
            ? Math.round(
                snapshot.bytesTransferred /
                snapshot.totalBytes * 100
              )
            : 0;

        if (typeof options.onProgress === "function") {
          options.onProgress({
            progress,
            transferred: snapshot.bytesTransferred,
            total: snapshot.totalBytes
          });
        }
      },

      error => reject(error),

      async () => {
        try {
          const url = await getDownloadURL(task.snapshot.ref);
          const metadata = await getVideoMetadata(file);

          resolve({
            success: true,
            path,
            url,
            metadata
          });
        } catch (error) {
          reject(error);
        }
      }
    );
  });
}

export function createAynaVideoEngine() {
  return Object.freeze({
    config: VIDEO_CONFIG,
    validate: validateVideo,
    getMetadata: getVideoMetadata,
    preview: createPreview,
    clearPreview,
    check8KCameraSupport,
    get8KCameraStream,
    upload: uploadVideo
  });
}

export const aynaVideo = createAynaVideoEngine();
