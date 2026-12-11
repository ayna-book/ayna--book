
import {
  onAuthStateChanged,
  updateProfile
} from "https://www.gstatic.com/firebasejs/11.10.0/firebase-auth.js";

import {
  ref,
  uploadBytes,
  getDownloadURL
} from "https://www.gstatic.com/firebasejs/11.10.0/firebase-storage.js";

import {
  auth,
  storage,
  authPersistenceReady
} from "./firebase-init.js";

const photoInput = document.getElementById("profilePhotoInput");
const avatarImage = document.getElementById("profileAvatar");
const uploadButton = document.getElementById("uploadPhotoBtn");
const statusMessage = document.getElementById("photoStatus");

let currentUser = null;
let selectedFile = null;

function showStatus(text, success = false) {
  if (!statusMessage) return;

  statusMessage.textContent = text;
  statusMessage.style.color = success ? "#39d98a" : "#ff6b6b";
}

function showCurrentPhoto(user) {
  if (avatarImage && user.photoURL) {
    avatarImage.src = user.photoURL;
  }
}

photoInput?.addEventListener("change", () => {
  const file = photoInput.files?.[0];

  if (!file) {
    selectedFile = null;
    return;
  }

  if (!file.type.startsWith("image/")) {
    showStatus("শুধু ছবি নির্বাচন করুন।");
    photoInput.value = "";
    selectedFile = null;
    return;
  }

  const allowedTypes = [
    "image/jpeg",
    "image/png",
    "image/webp"
  ];

  if (!allowedTypes.includes(file.type)) {
    showStatus("JPG, PNG অথবা WEBP ছবি ব্যবহার করুন।");
    photoInput.value = "";
    selectedFile = null;
    return;
  }

  if (file.size > 5 * 1024 * 1024) {
    showStatus("ছবির সাইজ সর্বোচ্চ ৫ MB হতে পারবে।");
    photoInput.value = "";
    selectedFile = null;
    return;
  }

  selectedFile = file;

  // আপলোডের আগে ছবির প্রিভিউ
  if (avatarImage) {
    const previewURL = URL.createObjectURL(file);
    avatarImage.src = previewURL;
  }

  showStatus("ছবি নির্বাচন করা হয়েছে। এখন আপলোড করুন।", true);
});

uploadButton?.addEventListener("click", async () => {
  if (!currentUser) {
    showStatus("প্রথমে লগইন করুন।");
    return;
  }

  if (!selectedFile) {
    showStatus("প্রথমে একটি ছবি নির্বাচন করুন।");
    return;
  }

  try {
    uploadButton.disabled = true;
    uploadButton.textContent = "আপলোড হচ্ছে...";

    const extension = selectedFile.type.split("/")[1];
    const filePath =
      `profilePhotos/${currentUser.uid}/avatar_${Date.now()}.${extension}`;

    const storageReference = ref(storage, filePath);

    await uploadBytes(storageReference, selectedFile, {
      contentType: selectedFile.type
    });

    const photoURL = await getDownloadURL(storageReference);

    await updateProfile(currentUser, {
      photoURL
    });

    if (avatarImage) {
      avatarImage.src = photoURL;
    }

    selectedFile = null;
    photoInput.value = "";

    showStatus("প্রোফাইল ছবি সফলভাবে আপলোড হয়েছে।", true);

  } catch (error) {
    console.error("Profile photo upload error:", error);

    if (error.code === "storage/unauthorized") {
      showStatus("ছবি আপলোডের অনুমতি নেই। Storage Rules পরীক্ষা করুন।");
    } else if (error.code === "storage/quota-exceeded") {
      showStatus("Firebase Storage-এর স্টোরেজ সীমা অতিক্রম হয়েছে।");
    } else {
      showStatus("ছবি আপলোড করা যায়নি। আবার চেষ্টা করুন।");
    }

  } finally {
    uploadButton.disabled = false;
    uploadButton.textContent = "প্রোফাইল ছবি আপলোড";
  }
});

async function initializeProfilePhoto() {
  try {
    await authPersistenceReady;

    onAuthStateChanged(auth, (user) => {
      currentUser = user;

      if (!user) {
        window.location.replace("./login.html");
        return;
      }

      showCurrentPhoto(user);
    });

  } catch (error) {
    console.error("Profile photo initialization error:", error);
    showStatus("প্রোফাইল চালু করা যায়নি।");
  }
}

initializeProfilePhoto();
