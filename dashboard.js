 
// AYNA BOOK — dashboard.js
// Requires ./firebase.js exporting auth, db, storage.
// AI and News require secure server endpoints;
// Never put API secrets in this file.

import { auth, db, storage } from "./firebase.js";

import {
  onAuthStateChanged,
  signOut,
  updateProfile
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";

import {
  ref,
  push,
  set,
  onValue,
  update,
  remove
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-database.js";

import {
  ref as storageRef,
  uploadBytesResumable,
  getDownloadURL,
  deleteObject
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-storage.js";

const $ = id => document.getElementById(id);

let currentUser = null;
let editingPostId = null;
let editingPostData = null;
let unsubscribeFeed = null;
let activeUploadTask = null;
let allPosts = [];

const MAX_MEDIA = 100 * 1024 * 1024;
const MAX_PHOTO = 5 * 1024 * 1024;

const AI_ENDPOINT = "/api/ai-writing";
const NEWS_ENDPOINT = "/api/news";

const status = (msg, type = "info") => {
  const n = $("status");

  if (n) {
    n.textContent = msg;
    n.style.color =
      type === "error" ? "#ff8585" :
      type === "success" ? "#7CFFB2" :
      "#fff0a6";
  }
};

const message = (id, msg) => {
  if ($(id)) $(id).textContent = msg;
};

const displayName = u =>
  u?.displayName ||
  u?.email?.split("@")[0] ||
  "AYNA BOOK User";

const profileUrl = uid => {
  const u = new URL("./profile.html", location.href);
  u.searchParams.set("uid", uid);
  return u.href;
};

// PROFILE AVATAR

function avatar(imgId, placeholderId, url, name = "A") {
  const img = $(imgId);
  const ph = $(placeholderId);

  if (!img || !ph) return;

  if (url) {
    img.src = url;
    img.classList.remove("hidden");
    ph.classList.add("hidden");

    img.onerror = () => {
      img.classList.add("hidden");
      ph.classList.remove("hidden");
    };
  } else {
    img.removeAttribute("src");
    img.classList.add("hidden");
    ph.textContent = (name || "A").trim()[0].toUpperCase();
    ph.classList.remove("hidden");
  }
}

function showProfile(u) {
  const name = displayName(u);

  message("headerUser", name);
  message("profileName", name);
  message("profileEmail", u.email || "");

  message("myName", name);
  message("myEmail", u.email || "");

  message("qrDisplayName", name);
  message("profileShareUrl", profileUrl(u.uid));

  avatar("sideAvatar", "sideAvatarPlaceholder", u.photoURL, name);
  avatar("myAvatar", "myAvatarPlaceholder", u.photoURL, name);
}

// QR CODE

function makeQR(u) {
  const box = $("qrCode");

  if (!box) return;

  box.replaceChildren();

  if (typeof window.QRCode !== "function") {
    box.textContent = "QR লাইব্রেরি লোড হয়নি।";
    return;
  }

  new window.QRCode(box, {
    text: profileUrl(u.uid),
    width: 170,
    height: 170,
    colorDark: "#10152f",
    colorLight: "#fff",
    correctLevel: window.QRCode.CorrectLevel.H
  });
}

// FORM RESET

function resetForm() {
  $("postForm")?.reset();

  if ($("fileName")) $("fileName").textContent = "";

  editingPostId = null;
  editingPostData = null;

  if ($("publishBtn")) {
    $("publishBtn").disabled = false;
    $("publishBtn").textContent = "✦ PUBLISH POST ✦";
  }

  $("cancelPostBtn")?.classList.add("hidden");
  $("uploadProgress")?.classList.add("hidden");

  if ($("uploadProgress")) {
    $("uploadProgress").value = 0;
  }

  activeUploadTask = null;
}

// NAVIGATION

function showSection(name) {
  document.querySelectorAll(".main-content>section")
    .forEach(s => s.classList.remove("active"));

  const target = $(name + "Section");

  (target || $("homeSection"))?.classList.add("active");

  window.scrollTo({
    top: 0,
    behavior: "smooth"
  });
}

document.querySelectorAll("[data-section]")
  .forEach(b => {
    b.addEventListener("click", () =>
      showSection(b.dataset.section)
    );
  });

document.querySelectorAll("[data-open-section]")
  .forEach(a => {
    a.addEventListener("click", e => {
      e.preventDefault();
      showSection(a.dataset.openSection);
    });
  });

// FIREBASE AUTHENTICATION

onAuthStateChanged(auth, user => {
  if (!user) {
    if (unsubscribeFeed) unsubscribeFeed();

    currentUser = null;
    location.replace("./index.html");
    return;
  }

  currentUser = user;

  showProfile(user);
  makeQR(user);
  loadPosts();
});

// LOGOUT

$("logoutBtn")?.addEventListener("click", async () => {
  if (!confirm("আপনি কি লগআউট করতে চান?")) return;

  try {
    await signOut(auth);
    location.replace("./index.html");
  } catch (e) {
    console.error(e);
    alert("লগআউট করা যায়নি।");
  }
});

// PROFILE SHARE

async function shareProfile() {
  if (!currentUser) return;

  const url = profileUrl(currentUser.uid);

  try {
    if (navigator.share) {
      await navigator.share({
        title: "AYNA BOOK Profile",
        text: "আমার AYNA BOOK প্রোফাইল দেখুন।",
        url
      });
    } else {
      await navigator.clipboard.writeText(url);
      message("shareStatus", "প্রোফাইল লিংক কপি হয়েছে।");
    }
  } catch (e) {
    if (e.name !== "AbortError") {
      message("shareStatus", "শেয়ার করা যায়নি।");
    }
  }
}

$("shareProfileBtn")?.addEventListener("click", shareProfile);

$("copyProfileBtn")?.addEventListener("click", async () => {
  if (!currentUser) return;

  try {
    await navigator.clipboard.writeText(
      profileUrl(currentUser.uid)
    );

    message("shareStatus", "লিংক কপি হয়েছে।");
  } catch {
    message("shareStatus", "কপি করা যায়নি।");
  }
});

// PROFILE PHOTO UPLOAD

$("profilePhotoInput")?.addEventListener("change", async e => {
  const file = e.target.files?.[0];

  if (!file || !currentUser) return;

  if (!file.type.startsWith("image/") || file.size > MAX_PHOTO) {
    message(
      "profilePhotoStatus",
      "শুধু ৫ MB-এর মধ্যে ছবি নির্বাচন করুন।"
    );

    e.target.value = "";
    return;
  }

  let path = "";

  try {
    message("profilePhotoStatus", "ছবি আপলোড হচ্ছে...");

    path = `profilePhotos/${currentUser.uid}/${Date.now()}_${file.name.replace(/[^a-zA-Z0-9._-]/g, "_")}`;

    const task = uploadBytesResumable(
      storageRef(storage, path),
      file,
      { contentType: file.type }
    );

    await new Promise((ok, no) => {
      task.on(
        "state_changed",
        s => message(
          "profilePhotoStatus",
          `আপলোড হচ্ছে ${Math.round(s.bytesTransferred / s.totalBytes * 100)}%`
        ),
        no,
        ok
      );
    });

    const url = await getDownloadURL(task.snapshot.ref);

    await updateProfile(currentUser, {
      photoURL: url
    });

    await currentUser.reload();

    currentUser = auth.currentUser;

    showProfile(currentUser);
    makeQR(currentUser);

    message(
      "profilePhotoStatus",
      "প্রোফাইল ছবি আপডেট হয়েছে।"
    );

  } catch (err) {
    console.error(err);

    message(
      "profilePhotoStatus",
      "ছবি আপলোড হয়নি। Storage Rules পরীক্ষা করুন।"
    );

    if (path) {
      try {
        await deleteObject(storageRef(storage, path));
      } catch {}
    }

  } finally {
    e.target.value = "";
  }
});

// MEDIA FILE VALIDATION

function selectedFile() {
  return $("mediaFile")?.files?.[0] || null;
}

function validateFile(f) {
  if (!f) return;

  if (f.size > MAX_MEDIA) {
    throw Error("ফাইলের সাইজ ১০০ MB-এর বেশি হতে পারবে না।");
  }

  if (!["image/", "video/", "audio/"].some(p => f.type.startsWith(p))) {
    throw Error("শুধু ছবি, ভিডিও অথবা অডিও নির্বাচন করুন।");
  }
}

$("mediaFile")?.addEventListener("change", () => {
  const f = selectedFile();

  message(
    "fileName",
    f ? `নির্বাচিত ফাইল: ${f.name}` : ""
  );

  try {
    validateFile(f);
  } catch (e) {
    status(e.message, "error");

    $("mediaFile").value = "";
    message("fileName", "");
  }
});

// MEDIA UPLOAD

function uploadMedia(file) {
  return new Promise((resolve, reject) => {
    const safe = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");

    const path =
      `posts/${currentUser.uid}/${Date.now()}_${safe}`;

    const task = uploadBytesResumable(
      storageRef(storage, path),
      file,
      { contentType: file.type }
    );

    activeUploadTask = task;

    task.on(
      "state_changed",

      s => {
        const p = s.totalBytes
          ? Math.round(s.bytesTransferred / s.totalBytes * 100)
          : 0;

        const bar = $("uploadProgress");

        bar.classList.remove("hidden");
        bar.value = p;

        status(`মিডিয়া আপলোড হচ্ছে: ${p}%`);
      },

      reject,

      async () => {
        try {
          resolve({
            mediaUrl: await getDownloadURL(task.snapshot.ref),
            mediaPath: path,
            mediaType: file.type,
            mediaName: file.name
          });
        } catch (e) {
          reject(e);
        }
      }
    );
  });
}

// MEDIA CLEANUP

async function cleanup(path) {
  if (path) {
    try {
      await deleteObject(storageRef(storage, path));
    } catch (e) {
      console.warn("Media cleanup", e);
    }
  }
}

// CREATE AND UPDATE POST

$("postForm")?.addEventListener("submit", async e => {
  e.preventDefault();

  if (!currentUser) {
    status("প্রথমে লগইন করুন।", "error");
    return;
  }

  const text = $("postText").value.trim();
  const file = selectedFile();

  try {
    validateFile(file);
  } catch (err) {
    status(err.message, "error");
    return;
  }

  if (!text && !file) {
    status("পোস্টে লেখা অথবা মিডিয়া দিন।", "error");
    return;
  }

  const btn = $("publishBtn");

  btn.disabled = true;

  btn.textContent = editingPostId
    ? "আপডেট হচ্ছে..."
    : "প্রকাশ হচ্ছে...";

  let uploaded = null;

  try {
    if (file) uploaded = await uploadMedia(file);

    const now = Date.now();

    const base = {
      userId: currentUser.uid,
      displayName: displayName(currentUser),
      text,
      updatedAt: now
    };

    if (editingPostId && editingPostData) {
      const oldPath = editingPostData.mediaPath || "";

      const data = {
        ...editingPostData,
        ...base
      };

      if (uploaded) Object.assign(data, uploaded);

      data.createdAt = editingPostData.createdAt || now;

      await update(
        ref(db, `posts/${editingPostId}`),
        data
      );

      if (
        uploaded &&
        oldPath &&
        oldPath !== uploaded.mediaPath
      ) {
        await cleanup(oldPath);
      }

      status("পোস্ট সম্পাদনা সফল হয়েছে।", "success");

    } else {
      const data = {
        ...base,
        createdAt: now
      };

      if (uploaded) Object.assign(data, uploaded);

      await set(push(ref(db, "posts")), data);

      status("আপনার পোস্ট প্রকাশ হয়েছে।", "success");
    }

    resetForm();

  } catch (err) {
    console.error("Post save", err);

    if (uploaded?.mediaPath) {
      await cleanup(uploaded.mediaPath);
    }

    status(
      "পোস্ট প্রকাশ হয়নি। ইন্টারনেট, Database Rules ও Storage Rules পরীক্ষা করুন।",
      "error"
    );

  } finally {
    btn.disabled = false;
    btn.textContent = "✦ PUBLISH POST ✦";

    activeUploadTask = null;

    $("uploadProgress")?.classList.add("hidden");
  }
});

// CANCEL POST

$("cancelPostBtn")?.addEventListener("click", () => {
  if (activeUploadTask) activeUploadTask.cancel();

  resetForm();

  status("পোস্ট লেখা বাতিল হয়েছে।");
});

// TEXT TRANSFORM

function selectedTransform(fn) {
  const field = $("postText");

  if (!field) return;

  const a = field.selectionStart;
  const b = field.selectionEnd;

  const t = field.value.slice(a, b);

  if (!t) {
    status("প্রথমে লেখার অংশ নির্বাচন করুন।");
    return;
  }

  field.setRangeText(fn(t), a, b, "select");
  field.focus();
}

$("upperBtn")?.addEventListener("click", () =>
  selectedTransform(t => t.toUpperCase())
);

$("lowerBtn")?.addEventListener("click", () =>
  selectedTransform(t => t.toLowerCase())
);

$("titleBtn")?.addEventListener("click", () =>
  selectedTransform(
    t => t.toLowerCase().replace(/\b\w/g, c => c.toUpperCase())
  )
);

$("sentenceBtn")?.addEventListener("click", () =>
  selectedTransform(
    t => t.charAt(0).toUpperCase() + t.slice(1).toLowerCase()
  )
);

// LOAD POSTS

function loadPosts() {
  if (unsubscribeFeed) unsubscribeFeed();

  unsubscribeFeed = onValue(
    ref(db, "posts"),

    snap => {
      allPosts = [];

      snap.forEach(child => {
        allPosts.push({
          id: child.key,
          ...child.val()
        });
      });

      allPosts.sort(
        (a, b) => (b.createdAt || 0) - (a.createdAt || 0)
      );

      renderFeed();
    },

    err => {
      console.error(err);

      if ($("feed")) {
        $("feed").textContent =
          "পোস্ট লোড হয়নি। Database Rules পরীক্ষা করুন।";
      }
    }
  );
}

// RENDER FEED

function renderFeed() {
  const feed = $("feed");

  if (!feed) return;

  const q =
    $("searchInput")?.value.trim().toLowerCase() || "";

  const rows = allPosts.filter(p =>
    [
      p.text,
      p.displayName,
      p.authorName,
      p.mediaName
    ].some(v => String(v || "").toLowerCase().includes(q))
  );

  feed.replaceChildren();

  if (!rows.length) {
    const p = document.createElement("p");

    p.className = "feed-post";

    p.textContent = q
      ? "কোনো পোস্ট পাওয়া যায়নি।"
      : "এখনো কোনো পোস্ট নেই।";

    feed.append(p);

    return;
  }

  rows.forEach(p => feed.append(createPost(p)));
}

// CREATE POST CARD

function createPost(p) {
  const card = document.createElement("article");

  card.className = "feed-post";

  const h = document.createElement("h3");

  h.textContent =
    p.displayName ||
    p.authorName ||
    "AYNA BOOK User";

  card.append(h);

  const time = document.createElement("small");

  time.textContent = p.createdAt
    ? new Date(p.createdAt).toLocaleString()
    : "";

  card.append(time);

  if (p.text) {
    const t = document.createElement("p");

    t.className = "post-text";
    t.textContent = p.text;

    card.append(t);
  }

  if (p.mediaUrl) {
    let m;

    const type = p.mediaType || "";

    if (type.startsWith("image/") || type === "image") {
      m = document.createElement("img");
      m.alt = "Post image";
      m.loading = "lazy";

    } else if (
      type.startsWith("video/") ||
      type === "video"
    ) {
      m = document.createElement("video");

      m.controls = true;
      m.playsInline = true;
      m.preload = "metadata";

    } else if (
      type.startsWith("audio/") ||
      type === "audio"
    ) {
      m = document.createElement("audio");
      m.controls = true;

    } else {
      m = document.createElement("a");

      m.href = p.mediaUrl;
      m.textContent = "মিডিয়া ফাইল দেখুন";
      m.target = "_blank";
      m.rel = "noopener noreferrer";
    }

    if (m.tagName !== "A") {
      m.src = p.mediaUrl;
      m.className = "post-media";
    }

    card.append(m);
  }

  const actions = document.createElement("div");

  actions.className = "post-actions";

  const owner = p.userId || p.uid;

  if (currentUser && owner === currentUser.uid) {
    const edit = document.createElement("button");

    edit.className = "secondary";
    edit.type = "button";
    edit.textContent = "✏️ Edit";
    edit.onclick = () => editPost(p);

    const del = document.createElement("button");

    del.className = "danger";
    del.type = "button";
    del.textContent = "🗑️ Delete";
    del.onclick = () => deletePost(p);

    actions.append(edit, del);
  }

  const copy = document.createElement("button");

  copy.className = "secondary";
  copy.type = "button";
  copy.textContent = "📋 Copy";

  copy.onclick = async () => {
    try {
      await navigator.clipboard.writeText(
        p.text || p.mediaUrl || ""
      );

      copy.textContent = "কপি হয়েছে";

    } catch {
      status("কপি করা যায়নি।", "error");
    }
  };

  actions.append(copy);

  card.append(actions);

  return card;
}

// EDIT POST

function editPost(p) {
  if (
    !currentUser ||
    (p.userId || p.uid) !== currentUser.uid
  ) return;

  editingPostId = p.id;
  editingPostData = p;

  $("postText").value = p.text || "";

  $("publishBtn").textContent = "Update Post";

  $("cancelPostBtn").classList.remove("hidden");

  showSection("createPost");

  status(
    "পোস্ট সম্পাদনা করুন। নতুন মিডিয়া দিলে আগের মিডিয়ার পরিবর্তে যুক্ত হবে।"
  );
}

// DELETE POST

async function deletePost(p) {
  if (
    !currentUser ||
    (p.userId || p.uid) !== currentUser.uid ||
    !confirm("আপনি কি এই পোস্টটি মুছে ফেলতে চান?")
  ) return;

  try {
    await remove(ref(db, `posts/${p.id}`));

    if (p.mediaPath) {
      await cleanup(p.mediaPath);
    }

    status("পোস্ট মুছে ফেলা হয়েছে।", "success");

  } catch (e) {
    console.error(e);

    status(
      "পোস্ট মুছে ফেলা যায়নি। Rules পরীক্ষা করুন।",
      "error"
    );
  }
}

$("searchInput")?.addEventListener("input", renderFeed);

// AI BACKEND

// POST JSON:
// {action,text,targetLanguage}
// Response: {text} or {result}

async function callAI(action, text, targetLanguage = "") {
  if (!currentUser) {
    throw Error("প্রথমে লগইন করুন।");
  }

  const token = await currentUser.getIdToken();

  const r = await fetch(AI_ENDPOINT, {
    method: "POST",

    headers: {
      "Content-Type": "application/json",
      "Authorization": `Bearer ${token}`
    },

    body: JSON.stringify({
      action,
      text,
      targetLanguage
    })
  });

  const d = await r.json().catch(() => ({}));

  if (!r.ok) {
    throw Error(d.error || `AI server error ${r.status}`);
  }

  const out = d.result || d.text || d.translation;

  if (typeof out !== "string" || !out.trim()) {
    throw Error("AI থেকে কোনো লেখা পাওয়া যায়নি।");
  }

  return out;
}

// AI BUTTONS

document.querySelectorAll("[data-ai]")
  .forEach(b => {
    b.addEventListener("click", async () => {
      const text = $("postText")?.value.trim() || "";
      const action = b.dataset.ai;

      if (!text && action !== "caption") {
        message(
          "aiStatus",
          "আগে পোস্ট লেখার ঘরে কিছু লিখুন।"
        );
        return;
      }

      b.disabled = true;

      message("aiStatus", "AI কাজ করছে...");

      try {
        $("postText").value = await callAI(action, text);

        message("aiStatus", "AI লেখা তৈরি হয়েছে।");

      } catch (e) {
        console.error(e);

        message(
          "aiStatus",
          "AI Backend সংযুক্ত নেই অথবা কাজ করছে না: " + e.message
        );

      } finally {
        b.disabled = false;
      }
    });
  });

// NEWS

async function loadNews() {
  const list = $("newsList");

  if (!list) return;

  message("newsStatus", "সংবাদ লোড হচ্ছে...");

  list.replaceChildren();

  try {
    const p = new URLSearchParams({
      country: $("newsCountry").value,
      language: $("newsLanguage").value,
      category: $("newsCategory").value
    });

    const r = await fetch(`${NEWS_ENDPOINT}?${p}`);

    const d = await r.json().catch(() => ({}));

    if (!r.ok) {
      throw Error(d.error || "News Backend সংযুক্ত নেই।");
    }

    const articles = Array.isArray(d.articles)
      ? d.articles
      : [];

    if (!articles.length) {
      throw Error("এখন কোনো সংবাদ পাওয়া যায়নি।");
    }

    articles.slice(0, 20).forEach(item => {
      const c = document.createElement("article");

      c.className = "news-item";

      const h = document.createElement("h3");

      h.textContent = item.title || "সংবাদের শিরোনাম";

      c.append(h);

      const desc = document.createElement("p");

      desc.textContent = item.description || "";

      c.append(desc);

      if (item.url) {
        try {
          const u = new URL(item.url);

          if (["https:", "http:"].includes(u.protocol)) {
            const a = document.createElement("a");

            a.href = u.href;
            a.target = "_blank";
            a.rel = "noopener noreferrer";
            a.textContent = "সম্পূর্ণ সংবাদ পড়ুন";

            c.append(a);
          }
        } catch {}
      }

      list.append(c);
    });

    message("newsStatus", "সংবাদ আপডেট হয়েছে।");

  } catch (e) {
    console.error(e);

    const p = document.createElement("p");

    p.className = "feed-post";

    p.textContent =
      "লাইভ সংবাদ পেতে নিরাপদ /api/news Backend প্রয়োজন।";

    list.append(p);

    message("newsStatus", e.message);
  }
}

$("refreshNewsBtn")?.addEventListener("click", loadNews);

[
  "newsCountry",
  "newsLanguage",
  "newsCategory"
].forEach(id =>
  $(id)?.addEventListener("change", loadNews)
);

// TRANSLATION

$("translateBtn")?.addEventListener("click", async () => {
  const text = $("translateText").value.trim();
  const lang = $("targetLanguage").value.trim();

  if (!text || !lang) {
    message(
      "translationResult",
      "অনুবাদের লেখা ও ভাষা লিখুন।"
    );
    return;
  }

  const b = $("translateBtn");

  b.disabled = true;

  message("translationResult", "অনুবাদ হচ্ছে...");

  try {
    message(
      "translationResult",
      await callAI("translate", text, lang)
    );

  } catch (e) {
    console.error(e);

    message(
      "translationResult",
      "অনুবাদ করা যায়নি: " + e.message
    );

  } finally {
    b.disabled = false;
  }
});

// SATELLITE MAP

$("satelliteBtn")?.addEventListener("click", () => {
  window.open(
    "https://www.google.com/maps/@0,0,2z/data=!5m1!1e1",
    "_blank",
    "noopener,noreferrer"
  );
});

// LOCATION

$("locationBtn")?.addEventListener("click", () => {
  if (!navigator.geolocation) {
    message(
      "locationStatus",
      "এই ব্রাউজারে Location সুবিধা নেই।"
    );
    return;
  }

  message(
    "locationStatus",
    "আপনার অনুমতির অপেক্ষায়..."
  );

  navigator.geolocation.getCurrentPosition(
    pos => {
      const lat = pos.coords.latitude;
      const lon = pos.coords.longitude;

      message(
        "locationStatus",
        `অবস্থান পাওয়া গেছে: ${lat.toFixed(5)}, ${lon.toFixed(5)} `
      );

      const a = document.createElement("a");

      a.href =
        `https://www.google.com/maps?q=${lat},${lon}&t=k`;

      a.target = "_blank";
      a.rel = "noopener noreferrer";
      a.textContent = "মানচিত্রে দেখুন";

      $("locationStatus").append(a);
    },

    () => message(
      "locationStatus",
      "লোকেশন পাওয়া যায়নি। Browser Permission পরীক্ষা করুন।"
    ),

    {
      enableHighAccuracy: true,
      timeout: 15000,
      maximumAge: 0
    }
  );
});

// INITIALIZE

resetForm();

console.log("AYNA BOOK Dashboard JavaScript loaded.");
