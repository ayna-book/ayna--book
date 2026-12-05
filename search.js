
/* =====================================================
   AYNA BOOK — GLOBAL SEARCH & DISCOVER
   File: search.js
   Firebase SDK: 10.14.1
===================================================== */

import {
  ref,
  get,
  query,
  orderByChild,
  startAt,
  endAt,
  limitToFirst
} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-database.js";

import { auth, db } from "./firebase.js";

/* =========================
   CONFIGURATION
========================= */

const USERS_PATH = "users";
const SEARCH_INDEX_PATH = "userSearchIndex";
const MAX_RESULTS = 30;

/* =========================
   AUTHENTICATION
========================= */

function getCurrentUser() {
  const user = auth.currentUser;

  if (!user) {
    throw new Error("সার্চ করতে প্রথমে লগইন করুন।");
  }

  return user;
}

/* =========================
   NORMALIZE TEXT
========================= */

function normalizeText(value) {
  return String(value || "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ");
}

/* =========================
   SEARCH USERS
========================= */

/*
Database structure expected:

userSearchIndex/
  USER_UID/
    displayName: "Example User"
    username: "example"
    searchName: "example user"
    searchUsername: "example"
    photoURL: "https://..."
    searchable: true
*/

export async function searchUsers(searchText) {
  const currentUser = getCurrentUser();
  const term = normalizeText(searchText);

  if (term.length < 2) {
    return [];
  }

  const indexRef = ref(db, SEARCH_INDEX_PATH);

  const searchQuery = query(
    indexRef,
    orderByChild("searchName"),
    startAt(term),
    endAt(term + "\uf8ff"),
    limitToFirst(MAX_RESULTS)
  );

  const snapshot = await get(searchQuery);

  const results = [];

  snapshot.forEach(child => {
    const uid = child.key;
    const data = child.val() || {};

    if (uid === currentUser.uid) return;
    if (data.searchable === false) return;

    results.push({
      uid,
      displayName: data.displayName || "AYNA BOOK User",
      username: data.username || "",
      photoURL: data.photoURL || "",
      bio: data.bio || ""
    });
  });

  return results;
}

/* =========================
   SEARCH BY USERNAME
========================= */

export async function searchUsersByUsername(searchText) {
  const currentUser = getCurrentUser();
  const term = normalizeText(searchText).replace(/^@/, "");

  if (term.length < 2) return [];

  const searchQuery = query(
    ref(db, SEARCH_INDEX_PATH),
    orderByChild("searchUsername"),
    startAt(term),
    endAt(term + "\uf8ff"),
    limitToFirst(MAX_RESULTS)
  );

  const snapshot = await get(searchQuery);
  const results = [];

  snapshot.forEach(child => {
    const uid = child.key;
    const data = child.val() || {};

    if (uid === currentUser.uid) return;
    if (data.searchable === false) return;

    results.push({
      uid,
      displayName: data.displayName || "AYNA BOOK User",
      username: data.username || "",
      photoURL: data.photoURL || "",
      bio: data.bio || ""
    });
  });

  return results;
}

/* =========================
   GET PUBLIC PROFILE
========================= */

export async function getPublicProfile(uid) {
  getCurrentUser();

  if (!uid) {
    throw new Error("ব্যবহারকারীর UID পাওয়া যায়নি।");
  }

  const snapshot = await get(ref(db, `${USERS_PATH}/${uid}`));

  if (!snapshot.exists()) {
    throw new Error("এই ব্যবহারকারীর প্রোফাইল পাওয়া যায়নি।");
  }

  const user = snapshot.val() || {};

  return {
    uid,
    displayName: user.displayName || user.name || "AYNA BOOK User",
    username: user.username || "",
    photoURL: user.photoURL || "",
    bio: user.bio || "",
    location: user.publicLocation || "",
    createdAt: user.createdAt || null
  };
}

/* =========================
   CREATE / UPDATE SEARCH INDEX
========================= */

/*
শুধু নিজের প্রোফাইলের জন্য।
এই ফাংশন ব্যবহারকারীর নিজের UID-তে index লিখবে।
Firebase Rules-এ একই UID যাচাই করতে হবে।
*/

export async function updateMySearchIndex(profile = {}) {
  const user = getCurrentUser();

  const displayName = String(
    profile.displayName || user.displayName || ""
  ).trim();

  const username = String(
    profile.username || ""
  ).trim().replace(/^@/, "");

  const bio = String(profile.bio || "").trim();

  if (displayName.length < 2) {
    throw new Error("সঠিক নাম লিখুন।");
  }

  const indexData = {
    displayName,
    username,
    searchName: normalizeText(displayName),
    searchUsername: normalizeText(username),
    photoURL: profile.photoURL || user.photoURL || "",
    bio: bio.slice(0, 160),
    searchable: profile.searchable !== false,
    updatedAt: Date.now()
  };

  const { set } = await import(
    "https://www.gstatic.com/firebasejs/10.14.1/firebase-database.js"
  );

  await set(
    ref(db, `${SEARCH_INDEX_PATH}/${user.uid}`),
    indexData
  );

  return true;
}

/* =========================
   REMOVE MY SEARCH INDEX
========================= */

export async function removeMySearchIndex() {
  const user = getCurrentUser();

  const { remove } = await import(
    "https://www.gstatic.com/firebasejs/10.14.1/firebase-database.js"
  );

  await remove(
    ref(db, `${SEARCH_INDEX_PATH}/${user.uid}`)
  );

  return true;
}

/* =========================
   DISPLAY SEARCH RESULTS
========================= */

export function displaySearchResults(container, users) {
  if (!container) return;

  container.replaceChildren();

  if (!users.length) {
    const empty = document.createElement("p");
    empty.className = "ayna-search-empty";
    empty.textContent = "কোনো ব্যবহারকারী পাওয়া যায়নি।";
    container.appendChild(empty);
    return;
  }

  users.forEach(user => {
    const card = document.createElement("article");
    card.className = "ayna-search-user";

    const image = document.createElement("img");

    image.src = user.photoURL || "./assets/default-avatar.png";
    image.alt = "Profile photo";
    image.loading = "lazy";

    image.onerror = () => {
      image.src = "./assets/default-avatar.png";
    };

    const details = document.createElement("div");
    details.className = "ayna-search-details";

    const name = document.createElement("h3");
    name.textContent = user.displayName;

    const username = document.createElement("p");
    username.textContent = user.username
      ? "@" + user.username
      : "";

    const bio = document.createElement("small");
    bio.textContent = user.bio || "";

    const profileButton = document.createElement("button");
    profileButton.type = "button";
    profileButton.textContent = "প্রোফাইল দেখুন";
    profileButton.dataset.profileUid = user.uid;

    details.append(name, username, bio, profileButton);

    card.append(image, details);
    container.appendChild(card);
  });
}

/* =========================
   SEARCH INPUT HANDLER
========================= */

export function connectUserSearch(input, resultContainer) {
  if (!input || !resultContainer) {
    throw new Error("সার্চ ইনপুট বা ফলাফলের জায়গা পাওয়া যায়নি।");
  }

  let requestNumber = 0;

  const handleSearch = async () => {
    const term = input.value.trim();
    const currentRequest = ++requestNumber;

    if (term.length < 2) {
      resultContainer.replaceChildren();
      return;
    }

    const loading = document.createElement("p");
    loading.textContent = "সার্চ হচ্ছে...";
    resultContainer.replaceChildren(loading);

    try {
      const results = term.startsWith("@")
        ? await searchUsersByUsername(term)
        : await searchUsers(term);

      if (currentRequest !== requestNumber) return;

      displaySearchResults(resultContainer, results);

    } catch (error) {
      if (currentRequest !== requestNumber) return;

      const message = document.createElement("p");
      message.className = "ayna-search-error";
      message.textContent = error.message || "সার্চ করা যায়নি।";

      resultContainer.replaceChildren(message);
    }
  };

  input.addEventListener("input", handleSearch);

  return () => {
    input.removeEventListener("input", handleSearch);
    requestNumber++;
  };
}

/* =========================
   PROFILE BUTTON HANDLER
========================= */

export function connectProfileButtons(container, onProfileOpen) {
  if (!container) return () => {};

  const handler = async event => {
    const button = event.target.closest("[data-profile-uid]");

    if (!button) return;

    const uid = button.dataset.profileUid;

    try {
      const profile = await getPublicProfile(uid);

      if (typeof onProfileOpen === "function") {
        onProfileOpen(profile);
      }

    } catch (error) {
      alert(error.message);
    }
  };

  container.addEventListener("click", handler);

  return () => {
    container.removeEventListener("click", handler);
  };
}
