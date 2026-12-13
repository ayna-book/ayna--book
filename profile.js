
/* =========================================================
   AYNA BOOK — PROFILE ENGINE
   FILE: profile.js
   FIREBASE SDK: 13.5.0

   FEATURES:
   1. Authentication Check
   2. Load Member Profile
   3. Edit Profile
   4. Upload Profile Photo
   5. Update Firebase Auth Profile
   6. Display Personal Posts
   7. Share Profile
   8. Logout
========================================================= */

import { auth, database, storage } from "./firebase.js";

import {
  onAuthStateChanged,
  updateProfile,
  signOut
} from "https://www.gstatic.com/firebasejs/13.5.0/firebase-auth.js";

import {
  ref as dbRef,
  get,
  update,
  onValue
} from "https://www.gstatic.com/firebasejs/13.5.0/firebase-database.js";

import {
  ref as storageRef,
  uploadBytes,
  getDownloadURL
} from "https://www.gstatic.com/firebasejs/13.5.0/firebase-storage.js";

/* =========================================================
   HTML ELEMENTS
========================================================= */

const $ = (id) => document.getElementById(id);

const profilePhoto = $("profilePhoto");
const profileName = $("profileName");
const profileAynaId = $("profileAynaId");
const profileBio = $("profileBio");

const postCount = $("postCount");
const friendCount = $("friendCount");
const followerCount = $("followerCount");

const infoName = $("infoName");
const infoEmail = $("infoEmail");
const infoPhone = $("infoPhone");
const infoCountry = $("infoCountry");
const infoAccountType = $("infoAccountType");
const infoPlan = $("infoPlan");
const infoVerification = $("infoVerification");

const editProfileButton = $("editProfileButton");
const editProfileForm = $("editProfileForm");

const editName = $("editName");
const editBio = $("editBio");
const editCountry = $("editCountry");
const editPhoto = $("editPhoto");

const saveProfileButton = $("saveProfileButton");
const cancelEditButton = $("cancelEditButton");

const shareProfileButton = $("shareProfileButton");
const logoutProfileButton = $("logoutProfileButton");

const profileMessage = $("profileMessage");
const myPosts = $("myPosts");

/* =========================================================
   GLOBAL STATE
========================================================= */

let currentUser = null;
let currentProfile = null;
let allPosts = {};
let unsubscribePosts = null;

/* =========================================================
   MESSAGE
========================================================= */

function showMessage(message, type = "info") {
  if (!profileMessage) return;

  profileMessage.textContent = message;
  profileMessage.className = type;
}

/* =========================================================
   SAFE TEXT
========================================================= */

function setText(element, value, fallback = "Not added") {
  if (!element) return;

  element.textContent =
    value !== undefined && value !== null && value !== ""
      ? String(value)
      : fallback;
}

/* =========================================================
   LOAD USER PROFILE
========================================================= */

async function loadProfile(user) {
  try {
    const snapshot = await get(
      dbRef(database, "users/" + user.uid)
    );

    if (!snapshot.exists()) {
      showMessage(
        "আপনার প্রোফাইল ডেটাবেসে পাওয়া যায়নি।",
        "error"
      );
      return;
    }

    currentProfile = snapshot.val();

    displayProfile(currentProfile, user);

  } catch (error) {
    console.error("Profile loading error:", error);

    showMessage(
      "প্রোফাইল লোড করা যায়নি। Firebase Database Rules পরীক্ষা করুন।",
      "error"
    );
  }
}

/* =========================================================
   DISPLAY PROFILE
========================================================= */

function displayProfile(data, user) {

  const name =
    data.fullName ||
    user.displayName ||
    "AYNA BOOK MEMBER";

  const photo =
    data.photoURL ||
    user.photoURL ||
    "";

  setText(profileName, name, "AYNA BOOK MEMBER");
  setText(profileAynaId, data.aynaId, "Not available");
  setText(profileBio, data.bio, "Welcome to my AYNA BOOK profile.");

  setText(infoName, name);
  setText(infoEmail, user.email || data.email);
  setText(infoPhone, data.phone);
  setText(infoCountry, data.country);
  setText(infoAccountType, data.accountType, "Personal");
  setText(infoPlan, data.plan, "Free");

  setText(
    infoVerification,
    user.emailVerified ? "Verified" : "Not verified"
  );

  if (profilePhoto && photo) {
    profilePhoto.src = photo;
  }

  if (editName) editName.value = name;
  if (editBio) editBio.value = data.bio || "";
  if (editCountry) editCountry.value = data.country || "";

  // Friend and follower counts need their own database system.
  setText(friendCount, data.friendCount ?? 0, "0");
  setText(followerCount, data.followerCount ?? 0, "0");
}

/* =========================================================
   OPEN EDIT FORM
========================================================= */

if (editProfileButton) {
  editProfileButton.addEventListener("click", () => {

    if (!editProfileForm) return;

    editProfileForm.style.display =
      editProfileForm.style.display === "block"
        ? "none"
        : "block";

    editProfileForm.scrollIntoView({
      behavior: "smooth",
      block: "center"
    });
  });
}

/* =========================================================
   CANCEL EDIT
========================================================= */

if (cancelEditButton) {
  cancelEditButton.addEventListener("click", () => {

    if (editProfileForm) {
      editProfileForm.style.display = "none";
    }

    if (currentProfile && currentUser) {
      displayProfile(currentProfile, currentUser);
    }

    if (editPhoto) editPhoto.value = "";

    showMessage("");
  });
}

/* =========================================================
   UPLOAD NEW PROFILE PHOTO
========================================================= */

async function uploadNewPhoto(user, file) {

  const allowedTypes = [
    "image/jpeg",
    "image/png",
    "image/webp"
  ];

  if (!allowedTypes.includes(file.type)) {
    throw new Error("শুধু JPG, PNG অথবা WebP ছবি ব্যবহার করুন।");
  }

  if (file.size > 5 * 1024 * 1024) {
    throw new Error("ছবির সাইজ সর্বোচ্চ ৫ MB হতে পারবে।");
  }

  const path =
    "users/" + user.uid +
    "/profile/profile_" + Date.now();

  const fileRef = storageRef(storage, path);

  const result = await uploadBytes(
    fileRef,
    file,
    { contentType: file.type }
  );

  return await getDownloadURL(result.ref);
}

/* =========================================================
   SAVE PROFILE
========================================================= */

if (saveProfileButton) {

  saveProfileButton.addEventListener("click", async () => {

    if (!currentUser) {
      showMessage("প্রথমে লগইন করুন।", "error");
      return;
    }

    const fullName = editName.value.trim();
    const bio = editBio.value.trim();
    const country = editCountry.value.trim();

    const photoFile = editPhoto?.files?.[0] || null;

    if (fullName.length < 2 || fullName.length > 80) {
      showMessage("সঠিক নাম লিখুন।", "error");
      return;
    }

    if (bio.length > 300) {
      showMessage("পরিচিতি সর্বোচ্চ ৩০০ অক্ষর হতে পারবে।", "error");
      return;
    }

    if (!country || country.length > 80) {
      showMessage("সঠিক দেশের নাম লিখুন।", "error");
      return;
    }

    saveProfileButton.disabled = true;
    saveProfileButton.textContent = "SAVING...";

    try {

      let photoURL =
        currentProfile?.photoURL ||
        currentUser.photoURL ||
        "";

      // Upload selected photo.
      if (photoFile) {
        photoURL = await uploadNewPhoto(
          currentUser,
          photoFile
        );
      }

      // Update Firebase Authentication profile.
      await updateProfile(currentUser, {
        displayName: fullName,
        photoURL: photoURL || null
      });

      // Update Realtime Database profile.
      await update(
        dbRef(database, "users/" + currentUser.uid),
        {
          fullName: fullName,
          bio: bio,
          country: country,
          photoURL: photoURL
        }
      );

      currentProfile = {
        ...currentProfile,
        fullName,
        bio,
        country,
        photoURL
      };

      displayProfile(currentProfile, currentUser);

      if (editPhoto) editPhoto.value = "";

      if (editProfileForm) {
        editProfileForm.style.display = "none";
      }

      showMessage(
        "আপনার প্রোফাইল সফলভাবে আপডেট হয়েছে।",
        "success"
      );

    } catch (error) {

      console.error("Profile update error:", error);

      showMessage(
        error.message ||
        "প্রোফাইল আপডেট করা যায়নি। Database ও Storage Rules পরীক্ষা করুন।",
        "error"
      );

    } finally {

      saveProfileButton.disabled = false;
      saveProfileButton.textContent = "SAVE CHANGES";

    }

  });

}

/* =========================================================
   LOAD PERSONAL POSTS
========================================================= */

function loadMyPosts(user) {

  if (unsubscribePosts) {
    unsubscribePosts();
  }

  const postsReference = dbRef(database, "posts");

  unsubscribePosts = onValue(
    postsReference,

    (snapshot) => {

      if (!snapshot.exists()) {
        allPosts = {};
        renderMyPosts(user.uid);
        return;
      }

      allPosts = snapshot.val() || {};

      renderMyPosts(user.uid);

    },

    (error) => {

      console.error("Posts loading error:", error);

      if (myPosts) {
        myPosts.textContent =
          "পোস্ট লোড করা যায়নি। Database Rules পরীক্ষা করুন।";
      }

    }
  );
}

/* =========================================================
   RENDER PERSONAL POSTS
========================================================= */

function renderMyPosts(uid) {

  if (!myPosts) return;

  myPosts.innerHTML = "";

  const personalPosts = Object.entries(allPosts)
    .filter(([id, post]) => post && post.uid === uid)
    .sort((a, b) => {
      const timeA = Number(a[1].createdAt || 0);
      const timeB = Number(b[1].createdAt || 0);
      return timeB - timeA;
    });

  setText(postCount, personalPosts.length, "0");

  if (personalPosts.length === 0) {

    const empty = document.createElement("p");

    empty.className = "text-center";
    empty.textContent =
      "আপনি এখনো কোনো পোস্ট প্রকাশ করেননি।";

    myPosts.appendChild(empty);
    return;
  }

  personalPosts.forEach(([postId, post]) => {

    const card = document.createElement("article");
    card.className = "post-card";

    const content = document.createElement("p");
    content.className = "post-content";

    content.textContent =
      post.text || post.content || "";

    card.appendChild(content);

    // Support a simple mediaURL field if present.
    if (post.mediaURL && post.mediaType) {

      let mediaElement = null;

      if (post.mediaType === "image") {
        mediaElement = document.createElement("img");
      } else if (post.mediaType === "video") {
        mediaElement = document.createElement("video");
        mediaElement.controls = true;
      } else if (post.mediaType === "audio") {
        mediaElement = document.createElement("audio");
        mediaElement.controls = true;
      }

      if (mediaElement) {
        mediaElement.src = post.mediaURL;
        mediaElement.className = "post-media";
        card.appendChild(mediaElement);
      }
    }

    const postLink = document.createElement("small");

    postLink.textContent = "Post ID: " + postId;
    postLink.style.color = "#FFD700";

    card.appendChild(postLink);

    myPosts.appendChild(card);

  });
}

/* =========================================================
   SHARE PROFILE
========================================================= */

if (shareProfileButton) {

  shareProfileButton.addEventListener("click", async () => {

    const profileURL = window.location.href;

    const shareData = {
      title: "AYNA BOOK Profile",
      text: "Visit my AYNA BOOK profile.",
      url: profileURL
    };

    try {

      if (navigator.share) {

        await navigator.share(shareData);

      } else if (navigator.clipboard?.writeText) {

        await navigator.clipboard.writeText(profileURL);

        showMessage(
          "প্রোফাইল লিংক কপি হয়েছে।",
          "success"
        );

      } else {

        showMessage(
          "এই ব্রাউজারে শেয়ার সুবিধা পাওয়া যাচ্ছে না।",
          "error"
        );

      }

    } catch (error) {

      if (error.name !== "AbortError") {
        console.error("Share error:", error);
        showMessage("প্রোফাইল শেয়ার করা যায়নি।", "error");
      }

    }

  });

}

/* =========================================================
   LOGOUT
========================================================= */

if (logoutProfileButton) {

  logoutProfileButton.addEventListener("click", async () => {

    const confirmed = window.confirm(
      "আপনি কি AYNA BOOK থেকে লগআউট করতে চান?"
    );

    if (!confirmed) return;

    try {

      await signOut(auth);

      window.location.replace("./login.html");

    } catch (error) {

      console.error("Logout error:", error);

      showMessage(
        "লগআউট করা যায়নি। আবার চেষ্টা করুন।",
        "error"
      );

    }

  });

}

/* =========================================================
   AUTHENTICATION INITIALIZATION
========================================================= */

onAuthStateChanged(auth, async (user) => {

  if (!user) {

    if (unsubscribePosts) {
      unsubscribePosts();
      unsubscribePosts = null;
    }

    window.location.replace("./login.html");
    return;

  }

  currentUser = user;

  await loadProfile(user);

  loadMyPosts(user);

});

/* =========================================================
   END OF AYNA BOOK PROFILE ENGINE
========================================================= */
