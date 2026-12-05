
/* ==========================================
   AYNA BOOK
   File: dashboard.js
   Global Social Community
   ========================================== */

import { auth, firestore, storage } from "./firebase.js";

import {
  onAuthStateChanged,
  signOut,
  updateProfile
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";

import {
  collection,
  addDoc,
  doc,
  getDoc,
  setDoc,
  updateDoc,
  query,
  orderBy,
  onSnapshot,
  serverTimestamp,
  increment,
  arrayUnion,
  arrayRemove,
  where,
  limit
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

import {
  ref as storageRef,
  uploadBytesResumable,
  getDownloadURL
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-storage.js";

const $ = id => document.getElementById(id);

let currentUser = null;
let unsubscribePosts = null;
let allPosts = [];
let isPublishing = false;

const status = (message, type = "info") => {
  const el = $("status");
  if (!el) return;

  el.textContent = message;
  el.dataset.type = type;
};

const safeText = value =>
  String(value ?? "").replace(/[&<>"']/g, char => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#039;"
  })[char]);

function formatDate(timestamp) {
  if (!timestamp?.toDate) return "এইমাত্র";

  return timestamp.toDate().toLocaleString("bn-BD", {
    dateStyle: "medium",
    timeStyle: "short"
  });
}

function showDashboardStatus(message) {
  const el = $("dashboardStatus");
  if (el) el.textContent = message;
}

function setProfile(user, profile = {}) {
  const name = profile.name || user.displayName || "AYNA BOOK User";
  const photo = profile.photoURL || user.photoURL ||
    "https://placehold.co/96x96/111/efcf62?text=AB";

  if ($("myName")) $("myName").textContent = name;
  if ($("profileName")) $("profileName").textContent = name;
  if ($("profileEmail")) $("profileEmail").textContent = user.email || "";
  if ($("myAvatar")) $("myAvatar").src = photo;
  if ($("sideAvatar")) $("sideAvatar").src = photo;
  if ($("largeAvatar")) $("largeAvatar").src = photo;
  if ($("composerAvatar")) $("composerAvatar").src = photo;
  if ($("profilePhoto")) $("profilePhoto").src = photo;

  if ($("editName")) $("editName").value = name;
  if ($("editPhone")) $("editPhone").value = profile.phone || "";

  if ($("qrDisplayName")) $("qrDisplayName").textContent = name;
  if ($("qrLabel")) $("qrLabel").textContent = user.uid;
}

async function loadProfile(user) {
  try {
    const profileRef = doc(firestore, "users", user.uid);
    const snapshot = await getDoc(profileRef);

    if (snapshot.exists()) {
      const data = snapshot.data();
      setProfile(user, data);
    } else {
      setProfile(user);
    }
  } catch (error) {
    console.error("Profile loading:", error);
    setProfile(user);
    showDashboardStatus(
      "প্রোফাইল লোড করা যায়নি। Firestore Rules পরীক্ষা করুন।"
    );
  }
}

/* AUTHENTICATION */

onAuthStateChanged(auth, async user => {
  if (!user) {
    location.replace("./index.html");
    return;
  }

  currentUser = user;

  $("year") && ($("year").textContent = new Date().getFullYear());

  await loadProfile(user);
  listenToPosts();
  createAccountQR();
});

/* LOGOUT */

$("logoutBtn")?.addEventListener("click", async () => {
  if (!confirm("আপনি কি লগআউট করতে চান?")) return;

  try {
    if (unsubscribePosts) unsubscribePosts();

    await signOut(auth);
    location.replace("./index.html");
  } catch (error) {
    console.error(error);
    showDashboardStatus("লগআউট করা যায়নি: " + error.message);
  }
});

/* IMAGE / VIDEO / AUDIO UPLOAD */

async function uploadMedia(file, progressCallback) {
  if (!file) return null;

  const allowed = [
    "image/",
    "video/",
    "audio/"
  ];

  if (!allowed.some(type => file.type.startsWith(type))) {
    throw new Error("এই ফাইলের ধরন সমর্থিত নয়।");
  }

  const maxSize = file.type.startsWith("video/")
    ? 50 * 1024 * 1024
    : 10 * 1024 * 1024;

  if (file.size > maxSize) {
    throw new Error("ফাইলের আকার নির্ধারিত সীমার চেয়ে বড়।");
  }

  const safeName = file.name.replace(/[^\w.-]/g, "_");

  const path =
    `posts/${currentUser.uid}/${Date.now()}_${safeName}`;

  const fileRef = storageRef(storage, path);

  const task = uploadBytesResumable(fileRef, file, {
    contentType: file.type
  });

  return new Promise((resolve, reject) => {
    task.on(
      "state_changed",
      snapshot => {
        const percent =
          (snapshot.bytesTransferred / snapshot.totalBytes) * 100;

        if (progressCallback) progressCallback(percent);
      },
      reject,
      async () => {
        try {
          const url = await getDownloadURL(task.snapshot.ref);

          resolve({
            url,
            name: file.name,
            type: file.type,
            path
          });
        } catch (error) {
          reject(error);
        }
      }
    );
  });
}

/* CREATE POST */

$("mediaFile")?.addEventListener("change", event => {
  const file = event.target.files?.[0];

  if ($("fileName")) {
    $("fileName").textContent = file
      ? "নির্বাচিত ফাইল: " + file.name
      : "";
  }
});

$("postForm")?.addEventListener("submit", async event => {
  event.preventDefault();

  if (!currentUser) {
    status("প্রথমে লগইন করুন।", "error");
    return;
  }

  if (isPublishing) return;

  const text = $("postText")?.value.trim() || "";
  const file = $("mediaFile")?.files?.[0] || null;

  if (!text && !file) {
    status("লেখা অথবা ছবি/ভিডিও নির্বাচন করুন।", "error");
    return;
  }

  isPublishing = true;

  const button = $("publishBtn");
  if (button) {
    button.disabled = true;
    button.textContent = "প্রকাশ করা হচ্ছে...";
  }

  try {
    let media = null;

    if (file) {
      const progress = $("uploadProgress");

      if (progress) {
        progress.style.display = "block";
        progress.value = 0;
      }

      media = await uploadMedia(file, percent => {
        if (progress) progress.value = percent;
      });
    }

    const postData = {
      uid: currentUser.uid,
      author: currentUser.displayName || "AYNA BOOK User",
      authorPhoto: currentUser.photoURL || "",
      text,
      media,
      isPublic: $("postPublic")?.checked !== false,
      likes: 0,
      likedBy: [],
      commentCount: 0,
      createdAt: serverTimestamp()
    };

    await addDoc(collection(firestore, "posts"), postData);

    $("postText").value = "";
    $("mediaFile").value = "";

    if ($("fileName")) $("fileName").textContent = "";
    if ($("uploadProgress")) {
      $("uploadProgress").style.display = "none";
    }

    status("আপনার পোস্ট সফলভাবে প্রকাশ হয়েছে।", "success");

  } catch (error) {
    console.error("Post error:", error);

    status(
      "পোস্ট প্রকাশ করা যায়নি: " + error.message,
      "error"
    );

  } finally {
    isPublishing = false;

    if (button) {
      button.disabled = false;
      button.textContent = "✦ পোস্ট প্রকাশ করুন";
    }
  }
});

/* LOAD POSTS */

function listenToPosts() {
  if (unsubscribePosts) unsubscribePosts();

  const postsQuery = query(
    collection(firestore, "posts"),
    orderBy("createdAt", "desc"),
    limit(50)
  );

  unsubscribePosts = onSnapshot(
    postsQuery,
    snapshot => {
      allPosts = snapshot.docs.map(item => ({
        id: item.id,
        ...item.data()
      }));

      renderPosts(allPosts);
    },
    error => {
      console.error("Feed error:", error);

      $("feed").innerHTML =
        '<p class="empty">পোস্ট লোড করা যায়নি। Firestore Rules পরীক্ষা করুন।</p>';
    }
  );
}

/* DISPLAY POSTS */

function renderPosts(posts) {
  const feed = $("feed");
  if (!feed) return;

  const visiblePosts = posts.filter(post =>
    post.isPublic !== false || post.uid === currentUser?.uid
  );

  if (!visiblePosts.length) {
    feed.innerHTML =
      '<p class="empty">এখনো কোনো পোস্ট নেই। প্রথম পোস্টটি আপনিই করুন!</p>';
    return;
  }

  feed.innerHTML = visiblePosts.map(post => {
    const liked = (post.likedBy || []).includes(currentUser?.uid);

    let mediaHTML = "";

    if (post.media?.url) {
      if (post.media.type?.startsWith("image/")) {
        mediaHTML =
          `<img class="post-media" src="${safeText(post.media.url)}" alt="Post image" loading="lazy">`;
      } else if (post.media.type?.startsWith("video/")) {
        mediaHTML =
          `<video class="post-media post-video" controls preload="metadata" src="${safeText(post.media.url)}"></video>`;
      } else if (post.media.type?.startsWith("audio/")) {
        mediaHTML =
          `<audio class="post-audio" controls src="${safeText(post.media.url)}"></audio>`;
      }
    }

    return `
      <article class="post" data-post-id="${safeText(post.id)}">

        <div class="post-head">
          <strong>${safeText(post.author || "AYNA BOOK User")}</strong>
          <span class="muted">
            ${safeText(formatDate(post.createdAt))}
            · 🌍 ${post.isPublic === false ? "Private" : "Public"}
          </span>
        </div>

        <div class="post-text">${safeText(post.text || "")}</div>

        ${mediaHTML}

        <div class="post-actions">
          <button type="button" data-action="like">
            ${liked ? "❤️" : "👍"} Like (${Number(post.likes || 0)})
          </button>

          <button type="button" data-action="comment">
            💬 Comment (${Number(post.commentCount || 0)})
          </button>

          <button type="button" data-action="share">
            ↗ Share
          </button>
        </div>

        <div class="comment-area" hidden>
          <div class="comments-list">মন্তব্য লোড হচ্ছে...</div>
          <div class="comment-box">
            <input type="text" maxlength="1000" placeholder="মন্তব্য লিখুন...">
            <button type="button" data-action="send-comment">পাঠান</button>
          </div>
        </div>

      </article>
    `;
  }).join("");
}

/* LIKE / COMMENT / SHARE */

$("feed")?.addEventListener("click", async event => {
  const button = event.target.closest("button[data-action]");
  if (!button) return;

  const postElement = button.closest("[data-post-id]");
  if (!postElement || !currentUser) return;

  const postId = postElement.dataset.postId;
  const postRef = doc(firestore, "posts", postId);
  const action = button.dataset.action;

  try {
    if (action === "like") {
      const post = allPosts.find(item => item.id === postId);
      const liked = (post?.likedBy || []).includes(currentUser.uid);

      await updateDoc(postRef, {
        likes: increment(liked ? -1 : 1),
        likedBy: liked
          ? arrayRemove(currentUser.uid)
          : arrayUnion(currentUser.uid)
      });
    }

    if (action === "comment") {
      const area = postElement.querySelector(".comment-area");
      area.hidden = !area.hidden;

      if (!area.hidden) loadComments(postId, postElement);
    }

    if (action === "send-comment") {
      const input = postElement.querySelector(".comment-box input");
      const text = input.value.trim();

      if (!text) return;

      await addDoc(
        collection(firestore, "posts", postId, "comments"),
        {
          uid: currentUser.uid,
          author: currentUser.displayName || "AYNA BOOK User",
          text,
          createdAt: serverTimestamp()
        }
      );

      await updateDoc(postRef, {
        commentCount: increment(1)
      });

      input.value = "";
      loadComments(postId, postElement);
    }

    if (action === "share") {
      const url = location.origin + location.pathname +
        "?post=" + encodeURIComponent(postId);

      if (navigator.share) {
        await navigator.share({
          title: "AYNA BOOK",
          text: "এই পোস্টটি দেখুন",
          url
        });
      } else {
        await navigator.clipboard.writeText(url);
        alert("পোস্টের লিংক কপি হয়েছে।");
      }
    }

  } catch (error) {
    console.error(error);
    showDashboardStatus("কাজটি সম্পন্ন হয়নি: " + error.message);
  }
});

/* LOAD COMMENTS */

async function loadComments(postId, postElement) {
  const list = postElement.querySelector(".comments-list");

  try {
    const commentsQuery = query(
      collection(firestore, "posts", postId, "comments"),
      orderBy("createdAt", "asc"),
      limit(50)
    );

    const { getDocs } =
      await import("https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js");

    const snapshot = await getDocs(commentsQuery);

    if (snapshot.empty) {
      list.innerHTML = '<p class="muted">এখনো কোনো মন্তব্য নেই।</p>';
      return;
    }

    list.innerHTML = snapshot.docs.map(item => {
      const comment = item.data();

      return `
        <div class="comment">
          <strong>${safeText(comment.author || "সদস্য")}</strong>
          <p>${safeText(comment.text)}</p>
        </div>
      `;
    }).join("");

  } catch (error) {
    console.error(error);
    list.textContent = "মন্তব্য লোড করা যায়নি।";
  }
}

/* SEARCH POSTS */

$("searchInput")?.addEventListener("input", event => {
  const search = event.target.value.trim().toLowerCase();

  const filtered = allPosts.filter(post =>
    String(post.text || "").toLowerCase().includes(search) ||
    String(post.author || "").toLowerCase().includes(search)
  );

  renderPosts(filtered);
});

/* SAVE PROFILE */

$("saveProfileBtn")?.addEventListener("click", async () => {
  if (!currentUser) return;

  const name = $("editName").value.trim();
  const phone = $("editPhone").value.trim();

  if (name.length < 2) {
    alert("সঠিক নাম লিখুন।");
    return;
  }

  try {
    await updateProfile(currentUser, {
      displayName: name
    });

    await setDoc(
      doc(firestore, "users", currentUser.uid),
      {
        name,
        phone,
        updatedAt: serverTimestamp()
      },
      { merge: true }
    );

    setProfile(currentUser, {
      name,
      phone,
      photoURL: currentUser.photoURL
    });

    alert("প্রোফাইল সংরক্ষণ হয়েছে।");

  } catch (error) {
    console.error(error);
    alert("প্রোফাইল সংরক্ষণ হয়নি: " + error.message);
  }
});

/* PROFILE PHOTO */

$("profilePhotoInput")?.addEventListener("change", async event => {
  const file = event.target.files?.[0];

  if (!file || !currentUser) return;

  if (!file.type.startsWith("image/") ||
      file.size > 5 * 1024 * 1024) {
    alert("ছবি ৫ MB-এর মধ্যে হতে হবে।");
    return;
  }

  try {
    const path =
      `profilePhotos/${currentUser.uid}/${Date.now()}_${file.name}`;

    const fileRef = storageRef(storage, path);

    await uploadBytesResumable(fileRef, file, {
      contentType: file.type
    });

    const photoURL = await getDownloadURL(fileRef);

    await updateProfile(currentUser, { photoURL });

    await setDoc(
      doc(firestore, "users", currentUser.uid),
      {
        photoURL,
        updatedAt: serverTimestamp()
      },
      { merge: true }
    );

    setProfile(currentUser, { photoURL });

    $("profilePhotoStatus").textContent =
      "প্রোফাইল ছবি পরিবর্তন হয়েছে।";

  } catch (error) {
    console.error(error);
    $("profilePhotoStatus").textContent =
      "ছবি আপলোড হয়নি: " + error.message;
  }
});

/* QR CODE */

function createAccountQR() {
  const box = $("qrCode");
  if (!box || !currentUser) return;

  box.innerHTML = "";

  if (window.QRCode) {
    new QRCode(box, {
      text: location.origin + location.pathname +
        "?user=" + currentUser.uid,
      width: 160,
      height: 160,
      colorDark: "#000000",
      colorLight: "#ffffff"
    });
  } else {
    box.textContent = "QR Code লাইব্রেরি লোড হয়নি।";
  }
}

/* SHARE PROFILE */

$("shareProfileBtn")?.addEventListener("click", async () => {
  if (!currentUser) return;

  const url = location.origin + location.pathname +
    "?user=" + currentUser.uid;

  try {
    if (navigator.share) {
      await navigator.share({
        title: "AYNA BOOK",
        text: "আমার AYNA BOOK প্রোফাইল",
        url
      });
    } else {
      await navigator.clipboard.writeText(url);
      $("shareStatus").textContent = "প্রোফাইল লিংক কপি হয়েছে।";
    }
  } catch (error) {
    console.warn(error);
  }
});

$("copyProfileBtn")?.addEventListener("click", async () => {
  if (!currentUser) return;

  const url = location.origin + location.pathname +
    "?user=" + currentUser.uid;

  try {
    await navigator.clipboard.writeText(url);
    $("shareStatus").textContent = "প্রোফাইল লিংক কপি হয়েছে।";
  } catch (error) {
    $("shareStatus").textContent = "লিংক কপি করা যায়নি।";
  }
});

/* SATELLITE MAP */

$("satelliteBtn")?.addEventListener("click", () => {
  window.open(
    "https://www.google.com/maps/@0,0,2z/data=!5m1!1e1",
    "_blank",
    "noopener"
  );
});

/* LOCATION */

$("locationBtn")?.addEventListener("click", () => {
  const output = $("locationStatus");

  if (!navigator.geolocation) {
    output.textContent = "আপনার Browser-এ Location সুবিধা নেই।";
    return;
  }

  output.textContent = "অবস্থান খোঁজা হচ্ছে...";

  navigator.geolocation.getCurrentPosition(
    position => {
      const lat = position.coords.latitude;
      const lng = position.coords.longitude;

      output.textContent =
        `অবস্থান পাওয়া গেছে: ${lat.toFixed(5)}, ${lng.toFixed(5)}`;

      window.open(
        `https://www.google.com/maps?q=${lat},${lng}`,
        "_blank",
        "noopener"
      );
    },
    error => {
      output.textContent =
        "অবস্থান পাওয়া যায়নি। Browser Location Permission চালু করুন।";
    },
    {
      enableHighAccuracy: true,
      timeout: 15000
    }
  );
});

/* AI ASSISTANT */

document.querySelectorAll("[data-ai]").forEach(button => {
  button.addEventListener("click", async () => {
    const text = $("postText")?.value.trim();

    if (!text) {
      $("aiStatus").textContent =
        "প্রথমে পোস্ট লেখার ঘরে কিছু লিখুন।";
      return;
    }

    $("aiStatus").textContent =
      "AI সার্ভার সংযুক্ত না থাকলে এই সুবিধা কাজ করবে না।";
  });
});

/* TRANSLATOR */

$("translateBtn")?.addEventListener("click", async () => {
  const text = $("translateText")?.value.trim();

  if (!text) {
    $("translationResult").textContent =
      "অনুবাদের জন্য লেখা দিন।";
    return;
  }

  $("translationResult").textContent =
    "Translator API এখনো সংযুক্ত করা হয়নি। নিরাপদ Translation Backend প্রয়োজন।";
});

/* TOP NEWS */

$("refreshNewsBtn")?.addEventListener("click", () => {
  $("newsStatus").textContent =
    "News API সংযুক্ত না থাকায় লাইভ সংবাদ পাওয়া যাচ্ছে না।";
});

showDashboardStatus("AYNA BOOK Dashboard প্রস্তুত।");
