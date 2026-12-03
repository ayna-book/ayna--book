
import { auth, firestore, storage } from "./firebase.js";

import {
  onAuthStateChanged,
  signOut,
  updateProfile
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";

import {
  collection,
  addDoc,
  query,
  orderBy,
  limit,
  onSnapshot,
  doc,
  getDoc,
  updateDoc,
  increment,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

import {
  ref,
  uploadBytesResumable,
  getDownloadURL
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-storage.js";

import { askAI } from "./ai.js";

const $ = id => document.getElementById(id);

let currentUser = null;
let profile = {};
let unsubscribePosts = null;
let selectedFile = null;
let fontScale = 1;
let cachedPosts = [];

function setStatus(id, message) {
  if ($(id)) $(id).textContent = message;
}

// NAVIGATION
function openSection(key) {
  document.querySelectorAll(".page-section").forEach(section => {
    section.classList.toggle(
      "active",
      section.id === `${key}Section`
    );
  });

  document.querySelectorAll(".menu button").forEach(button => {
    button.classList.toggle(
      "active-nav",
      button.dataset.section === key
    );
  });
}

document.querySelectorAll("[data-section]").forEach(button => {
  button.addEventListener("click", () => {
    openSection(button.dataset.section);
  });
});

document.querySelectorAll("[data-open-section]").forEach(button => {
  button.addEventListener("click", event => {
    event.preventDefault();
    openSection(button.dataset.openSection);
  });
});

// LOGOUT
$("logoutBtn")?.addEventListener("click", async () => {
  try {
    if (unsubscribePosts) unsubscribePosts();

    await signOut(auth);

    location.replace("./index.html");

  } catch (error) {
    setStatus("status", error.message);
  }
});

// PROFILE AVATARS
function syncAvatar(src, name) {
  const initial = (name || "A").trim().charAt(0).toUpperCase();

  [
    ["sideAvatar", "sideAvatarPlaceholder"],
    ["myAvatar", "myAvatarPlaceholder"]
  ].forEach(([imageId, placeholderId]) => {

    const image = $(imageId);
    const placeholder = $(placeholderId);

    if (!image || !placeholder) return;

    if (src) {
      image.src = src;
      image.classList.remove("hidden");
      placeholder.classList.add("hidden");

    } else {
      image.classList.add("hidden");
      placeholder.classList.remove("hidden");
      placeholder.textContent = initial;
    }
  });
}

// LOAD PROFILE
async function loadProfile(user) {
  const snapshot = await getDoc(
    doc(firestore, "users", user.uid)
  );

  profile = snapshot.exists()
    ? snapshot.data()
    : {
        uid: user.uid,
        name: user.displayName || "AYNA BOOK User",
        email: user.email,
        phone: "",
        photoURL: user.photoURL || ""
      };

  const name = profile.name || user.displayName || "User";

  $("headerUser").textContent = `👤 ${name}`;

  $("profileName").textContent = name;
  $("profileEmail").textContent = profile.email || user.email;
  $("profilePhone").textContent = profile.phone || "";

  $("myName").textContent = name;
  $("myEmail").textContent = profile.email || user.email;
  $("myPhone").textContent = profile.phone || "";

  $("qrDisplayName").textContent = name;

  syncAvatar(profile.photoURL || user.photoURL, name);

  renderQRCode();
}

// PROFILE PHOTO UPDATE
$("profilePhotoInput")?.addEventListener("change", async event => {
  const file = event.target.files?.[0];

  if (!file || !currentUser) return;

  if (!file.type.startsWith("image/") ||
      file.size > 5 * 1024 * 1024) {
    return setStatus(
      "profilePhotoStatus",
      "ছবি ৫ MB-এর কম হতে হবে।"
    );
  }

  try {
    setStatus("profilePhotoStatus", "ছবি আপলোড হচ্ছে...");

    const photoRef = ref(
      storage,
      `profilePhotos/${currentUser.uid}/${Date.now()}_${file.name}`
    );

    const task = uploadBytesResumable(photoRef, file);

    task.on(
      "state_changed",
      snapshot => {
        const percent = Math.round(
          snapshot.bytesTransferred /
          snapshot.totalBytes * 100
        );

        setStatus(
          "profilePhotoStatus",
          `আপলোড হচ্ছে ${percent}%`
        );
      },
      error => {
        setStatus("profilePhotoStatus", error.message);
      },
      async () => {
        const url = await getDownloadURL(task.snapshot.ref);

        await updateDoc(
          doc(firestore, "users", currentUser.uid),
          { photoURL: url }
        );

        await updateProfile(currentUser, {
          photoURL: url
        });

        profile.photoURL = url;

        syncAvatar(url, profile.name);
        renderQRCode();

        setStatus(
          "profilePhotoStatus",
          "✅ প্রোফাইল ছবি আপডেট হয়েছে।"
        );
      }
    );

  } catch (error) {
    setStatus("profilePhotoStatus", error.message);
  }
});

// PROFILE QR
function renderQRCode() {
  const box = $("qrCode");

  if (!box || !currentUser) return;

  box.innerHTML = "";

  const url =
    `${location.origin}${location.pathname}?user=${encodeURIComponent(currentUser.uid)}`;

  $("profileShareUrl").value = url;

  if (window.QRCode) {
    new QRCode(box, {
      text: url,
      width: 170,
      height: 170
    });
  }
}

// COPY PROFILE LINK
$("copyProfileBtn")?.addEventListener("click", async () => {
  try {
    await navigator.clipboard.writeText(
      $("profileShareUrl").value
    );

    setStatus("shareStatus", "✅ লিংক কপি হয়েছে।");

  } catch {
    setStatus("shareStatus", "লিংক কপি করা যায়নি।");
  }
});

// SHARE PROFILE
$("shareProfileBtn")?.addEventListener("click", async () => {
  const url = $("profileShareUrl").value;

  try {
    if (navigator.share) {
      await navigator.share({
        title: `${profile.name} - AYNA BOOK`,
        url
      });

    } else {
      await navigator.clipboard.writeText(url);
      setStatus("shareStatus", "লিংক কপি হয়েছে।");
    }

  } catch {}
});

// MEDIA SELECTION
$("mediaFile")?.addEventListener("change", event => {
  selectedFile = event.target.files?.[0] || null;

  $("fileName").textContent = selectedFile
    ? `📎 ${selectedFile.name}`
    : "";

  $("cancelPostBtn").classList.toggle(
    "hidden",
    !selectedFile
  );
});

// CANCEL MEDIA
$("cancelPostBtn")?.addEventListener("click", () => {
  selectedFile = null;

  $("mediaFile").value = "";
  $("postText").value = "";
  $("fileName").textContent = "";

  $("cancelPostBtn").classList.add("hidden");
});

// FONT SIZE CONTROL
function applyFontSize(size) {
  fontScale = Math.max(0.5, Math.min(10, size));

  $("postText").style.fontSize =
    `${22 * fontScale}px`;

  $("fontSizeValue").textContent =
    `${fontScale}×`;

  $("postFontSize").value = fontScale;
}

$("postFontSize")?.addEventListener("input", event => {
  applyFontSize(Number(event.target.value));
});

$("fontDownBtn")?.addEventListener("click", () => {
  applyFontSize(fontScale - 0.5);
});

$("fontUpBtn")?.addEventListener("click", () => {
  applyFontSize(fontScale + 0.5);
});

$("fontResetBtn")?.addEventListener("click", () => {
  applyFontSize(1);
});

// TEXT CASE
$("upperBtn")?.addEventListener("click", () => {
  $("postText").value =
    $("postText").value.toUpperCase();
});

$("lowerBtn")?.addEventListener("click", () => {
  $("postText").value =
    $("postText").value.toLowerCase();
});

$("titleBtn")?.addEventListener("click", () => {
  $("postText").value =
    $("postText").value.replace(
      /\b\w/g,
      letter => letter.toUpperCase()
    );
});

// AI BUTTONS
document.querySelectorAll("[data-ai], [data-studio-ai]")
.forEach(button => {

  button.addEventListener("click", async () => {

    const mode =
      button.dataset.ai || button.dataset.studioAi;

    const studio = button.hasAttribute("data-studio-ai");

    const input = studio
      ? $("aiStudioInput")
      : $("postText");

    const statusId = studio
      ? "aiStudioStatus"
      : "aiStatus";

    if (!input.value.trim()) {
      return setStatus(statusId, "আগে কিছু লিখুন।");
    }

    button.disabled = true;

    setStatus(statusId, "AI কাজ করছে...");

    try {
      input.value = await askAI(mode, input.value);

      setStatus(statusId, "✅ AI ফলাফল প্রস্তুত।");

    } catch (error) {
      setStatus(
        statusId,
        `AI সংযোগ সমস্যা: ${error.message}`
      );

    } finally {
      button.disabled = false;
    }
  });
});

// AI TO POST
$("sendAiToPostBtn")?.addEventListener("click", () => {
  $("postText").value = $("aiStudioInput").value;
  openSection("home");
});

// MEDIA UPLOAD
function uploadMedia(file) {
  return new Promise((resolve, reject) => {

    const fileRef = ref(
      storage,
      `posts/${currentUser.uid}/${Date.now()}_${file.name}`
    );

    const task = uploadBytesResumable(fileRef, file);

    task.on(
      "state_changed",

      snapshot => {
        const percent = Math.round(
          snapshot.bytesTransferred /
          snapshot.totalBytes * 100
        );

        $("uploadProgress").classList.remove("hidden");
        $("uploadProgress").value = percent;
      },

      reject,

      async () => {
        try {
          resolve(await getDownloadURL(task.snapshot.ref));
        } catch (error) {
          reject(error);
        }
      }
    );
  });
}

// CREATE POST
$("postForm")?.addEventListener("submit", async event => {
  event.preventDefault();

  if (!currentUser) return;

  const text = $("postText").value.trim();

  if (!text && !selectedFile) {
    return setStatus(
      "status",
      "কিছু লিখুন অথবা মিডিয়া নির্বাচন করুন।"
    );
  }

  const button = $("publishBtn");
  button.disabled = true;

  setStatus("status", "পোস্ট প্রকাশ করা হচ্ছে...");

  try {
    let mediaURL = "";
    let mediaType = "";

    if (selectedFile) {
      if (selectedFile.size > 100 * 1024 * 1024) {
        throw new Error("মিডিয়া সর্বোচ্চ ১০০ MB হতে পারবে।");
      }

      if (selectedFile.type.startsWith("image/")) {
        mediaType = "image";
      } else if (selectedFile.type.startsWith("video/")) {
        mediaType = "video";
      } else if (selectedFile.type.startsWith("audio/")) {
        mediaType = "audio";
      } else {
        throw new Error("অসমর্থিত ফাইল।");
      }

      mediaURL = await uploadMedia(selectedFile);
    }

    await addDoc(collection(firestore, "posts"), {
      uid: currentUser.uid,
      authorName: profile.name || currentUser.displayName,
      authorEmail: currentUser.email,
      authorAvatar: profile.photoURL || currentUser.photoURL || "",
      text,
      mediaType,
      mediaURL,
      likes: 0,
      createdAt: serverTimestamp()
    });

    $("postText").value = "";
    $("mediaFile").value = "";
    $("fileName").textContent = "";

    selectedFile = null;

    $("cancelPostBtn").classList.add("hidden");
    $("uploadProgress").classList.add("hidden");

    setStatus("status", "✅ পোস্ট সফলভাবে প্রকাশিত হয়েছে।");

  } catch (error) {
    setStatus("status", `❌ ${error.message}`);

  } finally {
    button.disabled = false;
  }
});

// SAFE HTML
function escapeHTML(value) {
  return String(value ?? "").replace(
    /[&<>"']/g,
    char => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;"
    })[char]
  );
}

// FEED RENDER
function renderPosts() {

  const search =
    ($("searchInput")?.value || "").trim().toLowerCase();

  const filtered = cachedPosts.filter(post =>
    (post.text || "").toLowerCase().includes(search) ||
    (post.authorName || "").toLowerCase().includes(search)
  );

  $("feed").innerHTML = filtered.map(post => {

    let media = "";

    if (post.mediaType === "image" && post.mediaURL) {
      media = `<img class="post-media"
        src="${escapeHTML(post.mediaURL)}"
        alt="Post image" loading="lazy">`;
    }

    if (post.mediaType === "video" && post.mediaURL) {
      media = `<video class="post-media" controls
        src="${escapeHTML(post.mediaURL)}"></video>`;
    }

    if (post.mediaType === "audio" && post.mediaURL) {
      media = `<audio controls class="post-media"
        src="${escapeHTML(post.mediaURL)}"></audio>`;
    }

    const avatar = post.authorAvatar
      ? `<img class="post-mini-avatar"
        src="${escapeHTML(post.authorAvatar)}" alt="">`
      : `<div class="post-mini-avatar">
        ${escapeHTML((post.authorName || "A")[0])}
        </div>`;

    const date = post.createdAt?.toDate
      ? post.createdAt.toDate().toLocaleString("bn-BD")
      : "সদ্য";

    return `
      <article class="feed-post">

        <div class="post-header">
          ${avatar}

          <div>
            <strong>${escapeHTML(post.authorName)}</strong>
            <div class="muted">${escapeHTML(date)}</div>
          </div>
        </div>

        <div class="post-text">
          ${escapeHTML(post.text)}
        </div>

        ${media}

        <div class="post-actions">

          <button class="secondary"
            data-like="${escapeHTML(post.id)}"
            type="button">
            ❤️ (${Number(post.likes) || 0})
          </button>

          <button class="secondary"
            data-summarize="${escapeHTML(post.id)}"
            type="button">
            ✨ AI সারাংশ
          </button>

        </div>

        <p class="status"
          id="post-ai-${escapeHTML(post.id)}"></p>

      </article>
    `;

  }).join("") || '<p class="muted">কোনো পোস্ট নেই।</p>';

  // LIKE
  $("feed").querySelectorAll("[data-like]").forEach(button => {

    button.addEventListener("click", async () => {
      try {
        await updateDoc(
          doc(firestore, "posts", button.dataset.like),
          { likes: increment(1) }
        );

      } catch (error) {
        setStatus("status", error.message);
      }
    });
  });

  // AI SUMMARY
  $("feed").querySelectorAll("[data-summarize]")
  .forEach(button => {

    button.addEventListener("click", async () => {

      const post = cachedPosts.find(
        item => item.id === button.dataset.summarize
      );

      if (!post) return;

      const output = $(`post-ai-${post.id}`);

      try {
        output.textContent =
          await askAI("summarize", post.text || "");

      } catch (error) {
        output.textContent = error.message;
      }
    });
  });
}

// LIVE FEED
function subscribeFeed() {

  if (unsubscribePosts) {
    unsubscribePosts();
  }

  const feedQuery = query(
    collection(firestore, "posts"),
    orderBy("createdAt", "desc"),
    limit(60)
  );

  unsubscribePosts = onSnapshot(
    feedQuery,

    snapshot => {
      cachedPosts = snapshot.docs.map(item => ({
        id: item.id,
        ...item.data()
      }));

      renderPosts();
    },

    error => {
      setStatus("status", error.message);
    }
  );
}

$("searchInput")?.addEventListener("input", renderPosts);

// TRANSLATION
$("translateBtn")?.addEventListener("click", async () => {

  const text = $("translateText").value.trim();

  if (!text) {
    return setStatus(
      "translationResult",
      "অনুবাদের লেখা লিখুন।"
    );
  }

  const button = $("translateBtn");
  button.disabled = true;

  try {
    $("translationResult").textContent = "অনুবাদ হচ্ছে...";

    const language = $("targetLanguage").value;

    $("translationResult").textContent =
      await askAI(
        "translate",
        `Translate into ${language}:\n${text}`
      );

  } catch (error) {
    setStatus("translationResult", error.message);

  } finally {
    button.disabled = false;
  }
});

// TRANSLATION TO POST
$("copyTransToPostBtn")?.addEventListener("click", () => {
  $("postText").value = $("translationResult").textContent;
  openSection("home");
});

// LOCATION
$("locationBtn")?.addEventListener("click", () => {

  if (!navigator.geolocation) {
    return setStatus(
      "locationStatus",
      "আপনার ব্রাউজার লোকেশন সমর্থন করে না।"
    );
  }

  setStatus("locationStatus", "লোকেশন খোঁজা হচ্ছে...");

  navigator.geolocation.getCurrentPosition(

    position => {

      const latitude = position.coords.latitude;
      const longitude = position.coords.longitude;

      $("satelliteBtn").dataset.coords =
        `${latitude},${longitude}`;

      setStatus(
        "locationStatus",
        `Latitude: ${latitude.toFixed(5)}, Longitude: ${longitude.toFixed(5)}`
      );
    },

    error => {
      setStatus("locationStatus", error.message);
    },

    {
      enableHighAccuracy: true,
      timeout: 12000
    }
  );
});

// SATELLITE MAP
$("satelliteBtn")?.addEventListener("click", () => {

  const coordinates =
    $("satelliteBtn").dataset.coords || "23.8103,90.4125";

  window.open(
    `https://www.google.com/maps/@${coordinates},15z/data=!3m1!1e3`,
    "_blank",
    "noopener"
  );
});

// NEWS PLACEHOLDER
$("refreshNewsBtn")?.addEventListener("click", () => {
  setStatus(
    "newsStatus",
    "News API Backend সংযোগ কনফিগার করতে হবে।"
  );
});

// AUTH SESSION
onAuthStateChanged(auth, async user => {

  if (!user) {
    location.replace("./index.html");
    return;
  }

  currentUser = user;

  try {
    await loadProfile(user);
    subscribeFeed();

  } catch (error) {
    setStatus("status", error.message);
  }
});
