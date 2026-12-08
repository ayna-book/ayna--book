
/* =====================================================
   AYNA BOOK
   FILE: media-upload-ui.js
   Connects HTML media inputs with upload.js
   ===================================================== */

import {
  uploadPostImage,
  uploadPostVideo
} from "./upload.js";

// HTML elements
const imageInput = document.getElementById("postImage");
const videoInput = document.getElementById("postVideo");

const preview = document.getElementById("mediaPreview");
const progress = document.getElementById("uploadProgress");
const status = document.getElementById("uploadStatus");

// Uploaded media information
export let uploadedMedia = [];

// Show upload progress
function showProgress(value) {
  if (progress) {
    progress.value = value;
    progress.textContent = value + "%";
  }

  if (status) {
    status.textContent = "আপলোড হচ্ছে: " + value + "%";
  }
}

// Preview selected media
function showPreview(file) {
  if (!preview) return;

  preview.replaceChildren();

  const url = URL.createObjectURL(file);

  const element = document.createElement(
    file.type.startsWith("image/") ? "img" : "video"
  );

  element.src = url;
  element.style.width = "100%";
  element.style.maxHeight = "320px";
  element.style.objectFit = "contain";

  if (element.tagName === "VIDEO") {
    element.controls = true;
  }

  preview.appendChild(element);
}

// Upload image
imageInput?.addEventListener("change", async () => {
  const file = imageInput.files?.[0];
  if (!file) return;

  try {
    showPreview(file);
    showProgress(0);

    const result = await uploadPostImage(
      file,
      showProgress
    );

    uploadedMedia.push({
      type: "image",
      url: result.url,
      path: result.fullPath,
      name: result.name
    });

    if (status) {
      status.textContent = "ছবি আপলোড সফল হয়েছে।";
    }

    imageInput.value = "";

  } catch (error) {
    if (status) {
      status.textContent = error.message;
    }
    console.error(error);
  }
});

// Upload video
videoInput?.addEventListener("change", async () => {
  const file = videoInput.files?.[0];
  if (!file) return;

  try {
    showPreview(file);
    showProgress(0);

    const result = await uploadPostVideo(
      file,
      showProgress
    );

    uploadedMedia.push({
      type: "video",
      url: result.url,
      path: result.fullPath,
      name: result.name
    });

    if (status) {
      status.textContent = "ভিডিও আপলোড সফল হয়েছে।";
    }

    videoInput.value = "";

  } catch (error) {
    if (status) {
      status.textContent = error.message;
    }
    console.error(error);
  }
});

console.log("AYNA BOOK Media Upload UI Ready.");
