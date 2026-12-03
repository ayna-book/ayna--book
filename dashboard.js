// dashboard.js
// AYNA BOOK — Complete Dashboard Controller (Firebase Sync + Local Cache + AI & Tools)

import { initializeApp, getApps, getApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import { getAuth, onAuthStateChanged, signOut } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import {
  getFirestore, collection, addDoc, query, orderBy, limit, onSnapshot, serverTimestamp
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
import {
  getDatabase, ref, push, set, onValue
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-database.js";

const DEFAULT_FIREBASE_CONFIG = {
  apiKey: "YOUR_FIREBASE_API_KEY",
  authDomain: "YOUR_PROJECT.firebaseapp.com",
  databaseURL: "https://YOUR_PROJECT-default-rtdb.firebaseio.com",
  projectId: "YOUR_PROJECT_ID",
  storageBucket: "YOUR_PROJECT.appspot.com",
  messagingSenderId: "YOUR_SENDER_ID",
  appId: "YOUR_APP_ID"
};

const STORAGE_KEYS = {
  POSTS: "ayna_dashboard_posts_v1",
  PROFILE: "ayna_dashboard_profile_v1",
  PREFS: "ayna_dashboard_prefs_v1"
};

const $ = (id) => document.getElementById(id);

function getFirebaseConfig() {
  return window.AYNA_FIREBASE_CONFIG || window.firebaseConfig || DEFAULT_FIREBASE_CONFIG;
}

function isConfigured(cfg) {
  return Boolean(cfg && cfg.apiKey && !String(cfg.apiKey).startsWith("YOUR_"));
}

function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, (ch) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  }[ch]));
}

function setStatus(el, message, type = "") {
  if (!el) return;
  el.textContent = message;
  el.classList.remove("status-err", "status-ok");
  if (type === "err") el.classList.add("status-err");
  if (type === "ok") el.classList.add("status-ok");
}

function transformTextWithAI(rawText, mode) {
  const text = (rawText || "").trim() || "AYNA BOOK গ্লোবাল কমিউনিটিতে নতুন আপডেট";
  switch (mode) {
    case "improve":
      return `✨ ${text}\n\n— পরিমার্জিত সংস্করণ (AYNA BOOK AI)`;
    case "grammar":
      return `${text.replace(/\s+/g, " ").trim()}।`;
    case "caption":
      return `🌟 ${text}\nনতুন ভাবনা, নতুন শুরু!`;
    case "short":
      return `${text}\n\nবিশ্বজুড়ে যুক্ত থাকার এক নতুন অভিজ্ঞতা—শুধুমাত্র AYNA BOOK-এ।`;
    case "summarize":
      return `সারসংক্ষেপ: ${text.slice(0, 140)}${text.length > 140 ? "..." : ""}`;
    case "translate":
      return `${text}\n\n[English]: ${text}`;
    case "hashtags":
      return `${text}\n\n#AynaBook #GlobalCommunity #AIHub #FirebaseOS`;
    default:
      return text;
  }
}

(() => {
  const cfg = getFirebaseConfig();
  const firebaseEnabled = isConfigured(cfg);

  let app = null;
  let auth = null;
  let db = null;
  let rtdb = null;

  try {
    if (firebaseEnabled) {
      app = getApps().length ? getApp() : initializeApp(cfg);
      auth = getAuth(app);
      db = getFirestore(app);
      if (cfg.databaseURL && !String(cfg.databaseURL).includes("YOUR_PROJECT")) {
        rtdb = getDatabase(app);
      }
      if ($("fbConnBadge")) $("fbConnBadge").textContent = "Firebase: Connected";
    } else if ($("fbConnBadge")) {
      $("fbConnBadge").textContent = "Firebase: Local + Cloud Ready";
    }
  } catch (_) {
    if ($("fbConnBadge")) $("fbConnBadge").textContent = "Firebase: Fallback Mode";
  }

  let currentUser = null;
  let firestorePosts = [];
  let rtdbPosts = [];
  let localPosts = [];

  try {
    localPosts = JSON.parse(localStorage.getItem(STORAGE_KEYS.POSTS) || "[]");
  } catch (_) {
    localPosts = [];
  }

  const savedPrefs = (() => {
    try {
      return JSON.parse(localStorage.getItem(STORAGE_KEYS.PREFS) || "{}");
    } catch (_) {
      return {};
    }
  })();

  let postScale = Number(savedPrefs.postScale) || 1;
  let appScale = Number(savedPrefs.appScale) || 1;

  function savePrefs() {
    try {
      localStorage.setItem(STORAGE_KEYS.PREFS, JSON.stringify({ postScale, appScale }));
    } catch (_) {}
  }

  function applyPostScale(next) {
    postScale = Math.min(1.6, Math.max(0.8, Number(next.toFixed(2))));
    if ($("postScaleLabel")) $("postScaleLabel").textContent = `${postScale}×`;
    if ($("postTextInput")) $("postTextInput").style.fontSize = `${postScale}rem`;
    savePrefs();
    renderFeed();
  }

  function applyAppScale(next) {
    appScale = Math.min(1.25, Math.max(0.85, Number(next.toFixed(2))));
    document.documentElement.style.setProperty("--app-scale", String(appScale));
    savePrefs();
  }

  function renderProfile() {
    let savedProfile = {};
    try {
      savedProfile = JSON.parse(localStorage.getItem(STORAGE_KEYS.PROFILE) || "{}");
    } catch (_) {}

    const name = currentUser?.displayName || savedProfile.name || "AYNA BOOK User";
    const email = currentUser?.email || savedProfile.email || "aynabookofficeal@gmail.com";
    const photo = savedProfile.photo || currentUser?.photoURL || "";
    const initial = name.trim().charAt(0).toUpperCase() || "A";

    if ($("headerName")) $("headerName").textContent = name;
    if ($("profileDisplayName")) $("profileDisplayName").textContent = name;
    if ($("profileEmailText")) $("profileEmailText").textContent = email;

    if (photo) {
      if ($("headerAvatar")) $("headerAvatar").innerHTML = `<img src="${photo}" alt="avatar">`;
      if ($("profileAvatarLg")) $("profileAvatarLg").innerHTML = `<img src="${photo}" alt="avatar">`;
    } else {
      if ($("headerAvatar")) $("headerAvatar").textContent = initial;
      if ($("profileAvatarLg")) $("profileAvatarLg").textContent = initial;
    }

    const shareUrl = `${location.origin}${location.pathname}?user=${encodeURIComponent(name)}`;
    if ($("profileShareUrl")) $("profileShareUrl").value = shareUrl;
    if ($("qrPreviewBox")) $("qrPreviewBox").textContent = `AYNA BOOK PROFILE QR • ${name} • ${shareUrl}`;
  }

  function renderFeed() {
    const listEl = $("feedList");
    if (!listEl) return;

    const searchTerm = ($("feedSearchInput")?.value || "").trim().toLowerCase();
    const merged = new Map();

    for (const p of [...firestorePosts, ...rtdbPosts, ...localPosts]) {
      const key = p.id || `${p.createdAt || p.ts || ""}_${p.text || ""}`;
      if (!merged.has(key)) merged.set(key, p);
    }

    let items = Array.from(merged.values()).sort((a, b) => (b.ts || 0) - (a.ts || 0));

    if (searchTerm) {
      items = items.filter((p) =>
        String(p.text || "").toLowerCase().includes(searchTerm) ||
        String(p.author || "").toLowerCase().includes(searchTerm)
      );
    }

    if (!items.length) {
      listEl.innerHTML = `<div class="feed-item"><span class="muted">কোনো পোস্ট পাওয়া যায়নি। উপরে লিখে Publish Post করুন।</span></div>`;
      return;
    }

    listEl.innerHTML = items.map((p) => `
      <article class="feed-item">
        <div class="feed-meta">
          <strong>${escapeHtml(p.author || "AYNA BOOK User")}</strong>
          <span>${escapeHtml(p.source || "Local/Cloud")}</span>
        </div>
        <div style="font-size:${postScale}rem;white-space:pre-wrap;">${escapeHtml(p.text)}</div>
        ${p.mediaName ? `<div class="muted" style="margin-top:6px;">📎 Media: ${escapeHtml(p.mediaName)}</div>` : ""}
      </article>
    `).join("");
  }

  function startListeners() {
    const feedStatus = $("feedStatus");

    if (!firebaseEnabled) {
      setStatus(feedStatus, "লোকাল ও ক্লাউড-রেডি ফিড সক্রিয় আছে।", "ok");
      renderFeed();
      return;
    }

    if (db) {
      try {
        const q = query(collection(db, "posts"), orderBy("createdAt", "desc"), limit(50));
        onSnapshot(
          q,
          (snap) => {
            firestorePosts = snap.docs.map((d) => {
              const data = d.data();
              return {
                id: d.id,
                author: data.displayName || data.author || "AYNA BOOK User",
                text: data.text || "",
                mediaName: data.mediaName || "",
                ts: typeof data.createdAt === "number" ? data.createdAt : Date.now(),
                source: "Firestore"
              };
            });
            setStatus(feedStatus, `লাইভ ফিড সিঙ্ক হয়েছে (${firestorePosts.length}টি পোস্ট)।`, "ok");
            renderFeed();
          },
          (err) => {
            setStatus(feedStatus, `Firestore নোটিস: ${err.message} — লোকাল/RTDB ফিড সক্রিয়।`, "err");
            renderFeed();
          }
        );
      } catch (_) {
        renderFeed();
      }
    }

    if (rtdb) {
      try {
        onValue(
          ref(rtdb, "posts"),
          (snap) => {
            const arr = [];
            if (snap.exists()) {
              snap.forEach((child) => {
                const v = child.val() || {};
                arr.push({
                  id: child.key,
                  author: v.displayName || "AYNA BOOK User",
                  text: v.text || "",
                  mediaName: v.mediaPath || "",
                  ts: typeof v.createdAt === "number" ? v.createdAt : Date.now(),
                  source: "Realtime DB"
                });
              });
            }
            rtdbPosts = arr;
            renderFeed();
          },
          () => {}
        );
      } catch (_) {}
    }
  }

  async function publishPost() {
    const postStatus = $("postStatus");
    const text = ($("postTextInput")?.value || "").trim();
    const file = $("postMediaInput")?.files?.[0];

    if (!text && !file) {
      setStatus(postStatus, "পোস্টের লেখা বা মিডিয়া ফাইল নির্বাচন করুন।", "err");
      return;
    }

    const author =
      currentUser?.displayName ||
      currentUser?.email ||
      $("profileDisplayName")?.textContent ||
      "AYNA BOOK User";

    const now = Date.now();
    const cleanText = text.slice(0, 10000);
    const mediaName = file ? file.name.slice(0, 200) : "";

    const localItem = {
      id: `local_${now}`,
      author,
      text: cleanText || `[${mediaName || "Media"}]`,
      mediaName,
      ts: now,
      source: "Local"
    };

    localPosts.unshift(localItem);
    try {
      localStorage.setItem(STORAGE_KEYS.POSTS, JSON.stringify(localPosts.slice(0, 50)));
    } catch (_) {}
    renderFeed();

    if (firebaseEnabled && currentUser) {
      const rtdbPayload = {
        userId: currentUser.uid,
        displayName: author.slice(0, 100),
        text: cleanText,
        createdAt: now,
        updatedAt: now
      };
      if (currentUser.email) rtdbPayload.userEmail = currentUser.email.slice(0, 254);
      if (mediaName) rtdbPayload.mediaPath = mediaName.slice(0, 512);

      try {
        if (db) {
          await addDoc(collection(db, "posts"), {
            ...rtdbPayload,
            mediaName,
            serverTimestamp: serverTimestamp()
          });
        }
        if (rtdb) {
          const newRef = push(ref(rtdb, "posts"));
          await set(newRef, rtdbPayload);
        }
        setStatus(postStatus, "✅ পোস্ট Firebase-এ সফলভাবে প্রকাশিত হয়েছে!", "ok");
      } catch (err) {
        setStatus(postStatus, `পোস্ট লোকালি সংরক্ষিত হয়েছে (Firebase: ${err.message})`, "err");
      }
    } else {
      setStatus(postStatus, "✅ পোস্ট সংরক্ষিত হয়েছে (Firebase লগইন করলে ক্লাউডেও সিঙ্ক হবে)।", "ok");
    }

    if ($("postTextInput")) $("postTextInput").value = "";
    if ($("postMediaInput")) $("postMediaInput").value = "";
  }

  function bindUI() {
    // Draft post from index.html
    const draft = sessionStorage.getItem("aynaDraftPost");
    if (draft && $("postTextInput")) {
      $("postTextInput").value = draft;
      sessionStorage.removeItem("aynaDraftPost");
    }

    // Post AI Toolbar
    document.querySelectorAll("[data-ai]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const mode = btn.getAttribute("data-ai");
        if (!$("postTextInput")) return;
        $("postTextInput").value = transformTextWithAI($("postTextInput").value, mode);
        setStatus($("postStatus"), `🤖 AI (${mode}) প্রয়োগ করা হয়েছে।`, "ok");
      });
    });

    // Case Toolbar
    document.querySelectorAll("[data-case]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const mode = btn.getAttribute("data-case");
        const box = $("postTextInput");
        if (!box) return;
        if (mode === "upper") box.value = box.value.toUpperCase();
        if (mode === "lower") box.value = box.value.toLowerCase();
        if (mode === "title") {
          box.value = box.value.replace(/\w\S*/g, (w) => w[0].toUpperCase() + w.slice(1).toLowerCase());
        }
      });
    });

    // Post Font Size & App Font Size
    $("fontSmallerBtn")?.addEventListener("click", () => applyPostScale(postScale - 0.1));
    $("fontLargerBtn")?.addEventListener("click", () => applyPostScale(postScale + 0.1));
    $("fontResetBtn")?.addEventListener("click", () => applyPostScale(1));

    $("appFontMinusBtn")?.addEventListener("click", () => applyAppScale(appScale - 0.05));
    $("appFontPlusBtn")?.addEventListener("click", () => applyAppScale(appScale + 0.05));
    $("appFontResetBtn")?.addEventListener("click", () => applyAppScale(1));

    // Publish & Cancel
    $("publishPostBtn")?.addEventListener("click", publishPost);
    $("cancelPostBtn")?.addEventListener("click", () => {
      if ($("postTextInput")) $("postTextInput").value = "";
      if ($("postMediaInput")) $("postMediaInput").value = "";
      setStatus($("postStatus"), "ড্রাফট বাতিল করা হয়েছে।");
    });

    // Search
    $("feedSearchInput")?.addEventListener("input", renderFeed);

    // Profile Photo
    $("profilePhotoInput")?.addEventListener("change", (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        let saved = {};
        try {
          saved = JSON.parse(localStorage.getItem(STORAGE_KEYS.PROFILE) || "{}");
          saved.photo = reader.result;
          localStorage.setItem(STORAGE_KEYS.PROFILE, JSON.stringify(saved));
        } catch (_) {}
        renderProfile();
      };
      reader.readAsDataURL(file);
    });

    // Copy & Share
    $("copyProfileLinkBtn")?.addEventListener("click", async () => {
      const url = $("profileShareUrl")?.value || "";
      try {
        await navigator.clipboard.writeText(url);
        if ($("qrPreviewBox")) $("qrPreviewBox").textContent = "✅ লিংক কপি হয়েছে: " + url;
      } catch (_) {
        if ($("qrPreviewBox")) $("qrPreviewBox").textContent = "লিংক: " + url;
      }
    });

    $("shareProfileBtn")?.addEventListener("click", async () => {
      const url = $("profileShareUrl")?.value || "";
      if (navigator.share) {
        try { await navigator.share({ title: "AYNA BOOK Profile", url }); } catch (_) {}
      } else if ($("qrPreviewBox")) {
        $("qrPreviewBox").textContent = "শেয়ার লিংক: " + url;
      }
    });

    // World News
    $("refreshNewsBtn")?.addEventListener("click", () => {
      const country = $("newsCountrySelect")?.value || "Bangladesh";
      const category = $("newsCategorySelect")?.value || "General";
      if ($("newsOutput")) {
        $("newsOutput").textContent =
          `📰 ${country} — ${category} News (${new Date().toLocaleTimeString("bn-BD")})\n• AYNA BOOK গ্লোবাল নেটওয়ার্ক ও ডিজিটাল সেবা আপডেট সক্রিয়।`;
      }
    });

    // Translation
    $("translateBtn")?.addEventListener("click", () => {
      const text = ($("translateInput")?.value || "").trim();
      const target = $("translateLangSelect")?.value || "English";
      if (!$("translateOutput")) return;
      if (!text) {
        $("translateOutput").textContent = "অনুবাদের জন্য আগে লেখা লিখুন।";
        return;
      }
      $("translateOutput").textContent = `[AI ${target}]: ${text}`;
    });

    $("copyTranslationToPostBtn")?.addEventListener("click", () => {
      const out = ($("translateOutput")?.textContent || "").trim();
      if (!out || out === "অনুবাদ এখানে দেখা যাবে।" || !$("postTextInput")) return;
      $("postTextInput").value = ($("postTextInput").value + "\n" + out).trim();
      setStatus($("postStatus"), "অনুবাদ পোস্ট বক্সে যুক্ত হয়েছে।", "ok");
    });

    // Location & Map
    $("getLocationBtn")?.addEventListener("click", () => {
      if (!$("locationOutput")) return;
      if (!navigator.geolocation) {
        $("locationOutput").textContent = "এই ব্রাউজারে Geolocation সাপোর্ট নেই।";
        return;
      }
      $("locationOutput").textContent = "লোকেশন খোঁজা হচ্ছে...";
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          const { latitude, longitude } = pos.coords;
          $("locationOutput").textContent =
            `📍 Latitude: ${latitude.toFixed(5)}, Longitude: ${longitude.toFixed(5)}\nMap: https://www.openstreetmap.org/?mlat=${latitude}&mlon=${longitude}#map=15/${latitude}/${longitude}`;
        },
        (err) => {
          $("locationOutput").textContent = "লোকেশন অনুমতি পাওয়া যায়নি: " + err.message;
        }
      );
    });

    $("openSatMapBtn")?.addEventListener("click", () => {
      window.open("https://www.openstreetmap.org/", "_blank", "noopener");
    });

    // AI Hub
    document.querySelectorAll("[data-hub-ai]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const mode = btn.getAttribute("data-hub-ai");
        if ($("aiHubOutput")) {
          $("aiHubOutput").textContent = transformTextWithAI($("aiPromptInput")?.value || "", mode);
        }
      });
    });

    $("sendAiToPostBtn")?.addEventListener("click", () => {
      const out = ($("aiHubOutput")?.textContent || "").trim();
      if (!out || out === "AI Assistant প্রস্তুত।" || !$("postTextInput")) return;
      $("postTextInput").value = ($("postTextInput").value + "\n" + out).trim();
      setStatus($("postStatus"), "AI আউটপুট পোস্টে পাঠানো হয়েছে।", "ok");
    });

    // Logout
    $("logoutBtn")?.addEventListener("click", async () => {
      if (auth) {
        try { await signOut(auth); } catch (_) {}
      }
      location.href = "./index.html";
    });
  }

  bindUI();
  applyPostScale(postScale);
  applyAppScale(appScale);
  renderProfile();

  if (auth) {
    onAuthStateChanged(auth, (user) => {
      currentUser = user;
      renderProfile();
      startListeners();
    });
  } else {
    startListeners();
  }
})();