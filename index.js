const $ = id => document.getElementById(id);

const LIMITS = {
  image: 25 * 1024 * 1024,
  audio: 100 * 1024 * 1024,
  video: 250 * 1024 * 1024,
  file: 250 * 1024 * 1024
};

const AYNA_REGISTRY_ITEMS = [
  "js (রুট তালিকায় প্রথমবার দেখা যাচ্ছে)",
  "android-app",
  "aspect-ratio: 1",
  "assets",
  "functions",
  "world-leaders",
  "world-leaders/world-leaders.html",
  "world-leaders/world-leaders.js",
  "world-leaders/leaders.json",
  "world-leaders/flags",
  "world-leaders/photos",
  "index.html (রুট তালিকায় ফোল্ডার আইকনে দেখা যাচ্ছে)",
  "js (রুট তালিকায় দ্বিতীয়বার দেখা যাচ্ছে)",
  ".github (android-app ফোল্ডারের ভেতরে)",
  "app (android-app ফোল্ডারের ভেতরে)",
  "4account.html",
  "access.html",
  "account-security.html",
  "admin-payment.html",
  "android-hub.html",
  "apple.html",
  "arabic-calendar.html",
  "audio-video-messaging.html",
  "auth.html",
  "auto-network.html",
  "bangla-radio-tv.html",
  "bd-directory.html",
  "breaking-news.html",
  "business-directory.html",
  "button.html",
  "calendar.html",
  "camera.html",
  "chat.html",
  "clock.html",
  "compass.html",
  "countries.html",
  "currency-exchange.html",
  "dashboard.html",
  "direction.html",
  "ev-vehicles.html",
  "forgot-password.html",
  "github-firebase-config.html",
  "global-alert.html",
  "google-official-sites.html",
  "gps.html",
  "home.html",
  "hourly-clock.html",
  "index.html",
  "location-alert.html",
  "login-activity.html",
  "login.html",
  "medical-research.html",
  "medicine-store.html",
  "messages.htm",
  "messages.html",
  "messenger.html",
  "military-radar.html",
  "ownership.html",
  "passwed.html",
  "payment-pending.html",
  "payment.html",
  "prayer.html",
  "privacy-settings.html",
  "privacy.html",
  "profile.html",
  "public-profile.html",
  "qr.html",
  "quantum.html",
  "radar-compass.html",
  "radar.html",
  "radio-tv.html",
  "radio.html",
  "register.html",
  "security.html",
  "signup.html",
  "studio.html",
  "supercomputer.html",
  "tv-live.html",
  "us-alerts.html",
  "user-search.html",
  "verify-email.html",
  "world-doctors.html",
  "world-holidays.html",
  "world-leaders.html",
  "world-locations.html",
  "world-grocery.html",
  "world-farmers.html",
  "poultry-farmers.html",
  "price-list.html",
  "world-market.html",
  "world-officials.html",
  "air-rail-transport.html",
  "world-air-rail.html",
  "world-garments.html",
  "world-jobs.html",
  "world-ngo-rights.html",
  "ulema-research.html",
  "access.js",
  "account-types.js",
  "admin-payment.js",
  "app.js",
  "arabic-calendar.js",
  "auth-guard.js",
  "auth.js",
  "calendar.js",
  "chat.js",
  "clock.js",
  "comments.js",
  "compass.js",
  "connectivity.js",
  "database.js",
  "firebase-config.js",
  "firebase-init.js",
  "firebase.js",
  "follow.js",
  "forgot-password.js",
  "functions.js",
  "gps.js",
  "index.js",
  "likes.js",
  "login-activity.js",
  "login.js",
  "messenger.js",
  "military-radar.js",
  "notifications-page.js",
  "notifications.js",
  "offline.js",
  "payment-status.js",
  "payment.js",
  "posts.js",
  "prayer.js",
  "privacy-settings.js",
  "privacy.js",
  "profile.js",
  "qr.js",
  "quantum-security.js",
  "radar.js",
  "radio.js",
  "register.js",
  "security-dashboard.js",
  "security.js",
  "server.js.node.js",
  "session-logout.js",
  "session-security.js",
  "set-admin-claim.js",
  "signup.js",
  "storage-test.js",
  "storage.js",
  "sw.js",
  "translator.js",
  "tv-live.js",
  "update.js",
  "us-alerts.js",
  "verify-email.js",
  "vite.config.js",
  "world-holidays.js",
  "world-leaders.js",
  "world-grocery.js",
  "world-farmers.js",
  "poultry-farmers.js",
  "daily-price-list.js",
  "price-list.js",
  "world-market.js",
  "world-officials.js",
  "air-rail-transport.js",
  "world-air-rail.js",
  "world-garments.js",
  "world-jobs.js",
  "world-ngo-rights.js",
  "ulema-research.js",
  "AuthScreen.kt",
  "HomeScreen.kt",
  "MainActivity.kt",
  "MessagingScreen.kt",
  "PostScreen.kt",
  "build.gradle.kts",
  "gradle.properties",
  "settings.gradle.kts",
  ".gitignore",
  "AYNA-BOOK-FILE-STRUCTURE.txt",
  "AndroidManifest.xml",
  "README.md",
  "_config.yml",
  "ayna-book-check.yml",
  "ayna-ui-patch.css",
  "build-apk.yml",
  "colors.xml",
  "dashboard.php",
  "database.rules.json",
  "deploy-pages.yml",
  "firebase.json",
  "firestore.rules",
  "google-services.json",
  "icon-192.png",
  "icon-512.png",
  "jekyll-gh-pages.yml",
  "manifest.json",
  "manifest.webmanifest",
  "package.json",
  "page-register",
  "sha1.yml",
  "storage.rules",
  "strings.xml",
  "styles.css",
  "themes.xml",
  "vercel.json",
  "version.json"
];

if ($("qFileCount")) $("qFileCount").textContent = String(AYNA_REGISTRY_ITEMS.length);
if ($("registryTotalLabel")) $("registryTotalLabel").textContent = String(AYNA_REGISTRY_ITEMS.length);

function renderFileRegistry(query = "") {
  const grid = $("fileListGrid");
  if (!grid) return;
  const cleanQuery = query.trim().toLowerCase();
  const frag = document.createDocumentFragment();
  let matched = 0;

  AYNA_REGISTRY_ITEMS.forEach((item, index) => {
    if (cleanQuery && !item.toLowerCase().includes(cleanQuery)) return;
    matched++;
    const card = document.createElement("div");
    card.className = "file-item-card";

    const num = document.createElement("span");
    num.className = "file-item-num";
    num.textContent = `${index + 1}.`;

    const name = document.createElement("span");
    name.textContent = item;

    card.append(num, name);
    frag.appendChild(card);
  });

  grid.innerHTML = matched
    ? ""
    : '<div class="empty">কোনো ফাইল বা ফোল্ডার মেলেনি।</div>';
  if (matched) grid.appendChild(frag);
}

$("fileSearchInput")?.addEventListener("input", e => {
  renderFileRegistry(e.target.value);
});

renderFileRegistry();

function notify(message) {
  const box = $("notice");
  if (!box) return;
  box.textContent = message;
  box.style.display = "block";
  clearTimeout(notify.timer);
  notify.timer = setTimeout(() => {
    box.style.display = "none";
  }, 3200);
}

function safePhoto(photo) {
  return typeof photo === "string" && photo
    ? photo
    : "data:image/svg+xml," + encodeURIComponent(
        '<svg xmlns="http://www.w3.org/2000/svg" width="320" height="320"><rect width="100%" height="100%" fill="#0a1636"/><circle cx="160" cy="110" r="58" fill="#ffe64d"/><path d="M45 320 Q62 205 160 205 Q258 205 275 320" fill="#ffe64d"/></svg>'
      );
}

if ($("myPhoto")) $("myPhoto").src = safePhoto("");

function formatDate(timestamp) {
  if (!timestamp) return "";
  return new Date(timestamp).toLocaleString();
}

function formatSize(bytes = 0) {
  if (!bytes) return "";
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function quantumSignature(seed = "") {
  let hash = 0;
  for (let i = 0; i < seed.length; i++) {
    hash = ((hash << 5) - hash) + seed.charCodeAt(i);
    hash |= 0;
  }
  const score = 95 + (Math.abs(hash) % 50) / 10;
  return `⚛ Q-COHERENCE ${score.toFixed(1)}%`;
}

// সময় বলার ঘড়ি ও সেহরি-ইফতার ঘোষণা
const QuantumTalkingClock = {
  enabled: true,
  sehriTime: { hour: 4, minute: 58 },
  iftarTime: { hour: 17, minute: 12 },
  lastHourlySpoken: "",
  lastIftar5MinSpoken: "",
  sehriPreAlertSpoken: false,

  toMinutes(h, m) {
    return h * 60 + m;
  },

  formatBanglaTime(date) {
    return date.toLocaleTimeString("bn-BD", {
      hour: "2-digit",
      minute: "2-digit",
      hour12: true
    });
  },

  speak(text, force = false) {
    if ((!this.enabled && !force) || !("speechSynthesis" in window)) return;
    try {
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(text);
      utter.lang = "bn-BD";
      utter.rate = 0.95;
      window.speechSynthesis.speak(utter);
    } catch (err) {
      console.error("TTS error:", err);
    }
  },

  updateDisplay() {
    const now = new Date();
    const displayEl = $("quantumClockDisplay");
    if (displayEl) {
      displayEl.textContent = now.toLocaleTimeString("bn-BD", {
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
        hour12: true
      });
    }
    const btn = $("toggleTalkClockBtn");
    if (btn) {
      btn.textContent = this.enabled ? "🔊 সময় বলা: চালু" : "🔇 সময় বলা: বন্ধ";
    }
  },

  tick() {
    this.updateDisplay();
    if (!this.enabled) return;

    const now = new Date();
    const h = now.getHours();
    const m = now.getMinutes();
    const nowMin = this.toMinutes(h, m);
    const sehriMin = this.toMinutes(this.sehriTime.hour, this.sehriTime.minute);
    const iftarMin = this.toMinutes(this.iftarTime.hour, this.iftarTime.minute);

    const sehriAlertMin = sehriMin - 90;
    if (nowMin === sehriAlertMin && !this.sehriPreAlertSpoken) {
      this.sehriPreAlertSpoken = true;
      this.speak(`সতর্কতা: সেহরির আর দেড় ঘণ্টা বাকি। এখন সময় ${this.formatBanglaTime(now)}।`);
    }
    if (nowMin !== sehriAlertMin) {
      this.sehriPreAlertSpoken = false;
    }

    const iftarStart = iftarMin - 60;
    if (nowMin >= iftarStart && nowMin <= iftarMin) {
      const diff = nowMin - iftarStart;
      const slotKey = `${now.toDateString()}-${h}:${m}`;
      if (diff % 5 === 0 && this.lastIftar5MinSpoken !== slotKey) {
        this.lastIftar5MinSpoken = slotKey;
        const leftMin = iftarMin - nowMin;
        this.speak(
          leftMin === 0
            ? `এখন ইফতারের সময়, ${this.formatBanglaTime(now)}।`
            : `ইফতারের আর ${leftMin} মিনিট বাকি। এখন সময় ${this.formatBanglaTime(now)}।`
        );
      }
      return;
    }

    const hourKey = `${now.toDateString()}-${h}`;
    if (m === 0 && this.lastHourlySpoken !== hourKey) {
      this.lastHourlySpoken = hourKey;
      this.speak(`এখন সময় ${this.formatBanglaTime(now)}।`);
    }
  },

  start() {
    this.tick();
    setInterval(() => this.tick(), 1000);
  }
};

$("toggleTalkClockBtn")?.addEventListener("click", () => {
  QuantumTalkingClock.enabled = !QuantumTalkingClock.enabled;
  QuantumTalkingClock.updateDisplay();
  if (QuantumTalkingClock.enabled) {
    const nowText = QuantumTalkingClock.formatBanglaTime(new Date());
    QuantumTalkingClock.speak(`সময় বলার ঘড়ি চালু হয়েছে। এখন সময় ${nowText}।`, true);
    notify("সময় বলার ঘড়ি চালু হয়েছে");
  } else {
    if ("speechSynthesis" in window) window.speechSynthesis.cancel();
    notify("সময় বলার ঘড়ি বন্ধ করা হয়েছে");
  }
});

$("speakNowClockBtn")?.addEventListener("click", () => {
  const nowText = QuantumTalkingClock.formatBanglaTime(new Date());
  QuantumTalkingClock.speak(`এখন সময় ${nowText}।`, true);
  notify(`এখন সময় ${nowText}`);
});

// আজীবন অটো আপডেট ইঞ্জিন
const QuantumAutoUpdater = {
  intervalMs: 5 * 60 * 1000,
  timer: null,

  async syncOnce(manual = false) {
    const nowLabel = new Date().toLocaleTimeString();
    try {
      if ("serviceWorker" in navigator) {
        const reg = await navigator.serviceWorker.getRegistration();
        if (reg) await reg.update();
      }

      const [verRes, ratesRes] = await Promise.allSettled([
        fetch(`./version.json?_=${Date.now()}`, { cache: "no-store" }),
        fetch(`https://open.er-api.com/v6/latest/BDT`, { cache: "no-store" })
      ]);

      let verInfo = "";
      if (verRes.status === "fulfilled" && verRes.value.ok) {
        const vData = await verRes.value.json().catch(() => null);
        if (vData?.version) {
          verInfo = `v${vData.version}`;
          localStorage.setItem("ayna_quantum_version", JSON.stringify(vData));
        }
      }

      if (ratesRes.status === "fulfilled" && ratesRes.value.ok) {
        const rData = await ratesRes.value.json().catch(() => null);
        if (rData?.result === "success" && rData?.rates) {
          localStorage.setItem(
            "ayna_global_fx_cache",
            JSON.stringify({ rates: rData.rates, syncedAt: Date.now() })
          );
        }
      }

      if ($("qAutoSyncStatus")) {
        $("qAutoSyncStatus").textContent = `SYNCED • ${verInfo || nowLabel}`;
      }
      if (manual) {
        notify(`কোয়ান্টাম অটো-আপডেট সিঙ্ক সম্পন্ন (${nowLabel})`);
      }
    } catch (_) {
      if ($("qAutoSyncStatus")) {
        $("qAutoSyncStatus").textContent = `STANDBY • ${nowLabel}`;
      }
      if (manual) {
        notify("লোকাল কোয়ান্টাম ক্যাশে সক্রিয় রয়েছে");
      }
    }
  },

  start() {
    this.syncOnce(false);
    clearInterval(this.timer);
    this.timer = setInterval(() => this.syncOnce(false), this.intervalMs);
    window.addEventListener("online", () => this.syncOnce(false));
    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "visible") {
        this.syncOnce(false);
      }
    });
  }
};

let currentUser = null;
let userProfile = {};
let selectedFile = null;
let selectedType = null;
let cameraStream = null;
let allPosts = [];
let activeFilter = "all";
let previewObjectUrl = null;
let appInstance = null;
let auth = null;
let database = null;
let firebaseReady = false;
let dbRefFn = null;
let dbUpdateFn = null;

async function loadOptionalScript(path) {
  try {
    return await import(path);
  } catch (_) {
    return null;
  }
}

window.AynaBook = {
  version: "2026.quantum.superspeed.allfeatures",
  fileRegistry: AYNA_REGISTRY_ITEMS,
  talkingClock: QuantumTalkingClock,
  autoUpdater: QuantumAutoUpdater,
  notify,
  safePhoto,
  formatDate,
  getState: () => ({
    currentUser,
    userProfile,
    postsCount: allPosts.length,
    totalFiles: AYNA_REGISTRY_ITEMS.length
  })
};

$("quantumBoostBtn")?.addEventListener("click", () => {
  const levels = ["ENTANGLED • 99.9%", "SUPERPOSITION • 99.8%", "Q-RELAY LOCKED • 100%"];
  const next = levels[Math.floor(Math.random() * levels.length)];
  if ($("qSyncState")) $("qSyncState").textContent = next;
  notify("কোয়ান্টাম সুপার-স্পিড সক্রিয়: " + next);
});

$("autoUpdateNowBtn")?.addEventListener("click", () => QuantumAutoUpdater.syncOnce(true));

document.querySelectorAll(".filter-btn").forEach(btn => {
  btn.addEventListener("click", () => {
    document.querySelectorAll(".filter-btn").forEach(b => b.classList.remove("active"));
    btn.classList.add("active");
    activeFilter = btn.dataset.filter || "all";
    renderFeed(allPosts, dbRefFn, dbUpdateFn);
  });
});

async function initApp() {
  const [jsFirebaseMod, initMod] = await Promise.all([
    loadOptionalScript("./js/firebase.js"),
    loadOptionalScript("./firebase-init.js")
  ]);

  appInstance = initMod?.app || jsFirebaseMod?.app || null;
  auth = initMod?.auth || jsFirebaseMod?.auth || null;
  database = initMod?.database || jsFirebaseMod?.database || null;
  firebaseReady = !!(auth && database);

  if (!firebaseReady) {
    if ($("myName")) $("myName").textContent = "AYNA Quantum Guest";
    if ($("myEmail")) $("myEmail").textContent = "Firebase কনফিগারেশন সংযুক্ত করুন";
    if ($("publishPost")) $("publishPost").disabled = true;
    if ($("feed")) {
      $("feed").innerHTML =
        '<div class="empty">Firebase সংযোগ পাওয়া যায়নি। <code>firebase-init.js</code> বা <code>js/firebase.js</code> পরীক্ষা করুন।</div>';
    }
    return;
  }

  const [
    { onAuthStateChanged },
    { ref, get, set, push, onValue, update }
  ] = await Promise.all([
    import("https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js"),
    import("https://www.gstatic.com/firebasejs/13.4.0/firebase-database.js")
  ]);

  dbRefFn = ref;
  dbUpdateFn = update;

  onAuthStateChanged(auth, async user => {
    if (!user) {
      if ($("myName")) $("myName").textContent = "লগইন করুন";
      if ($("myEmail")) $("myEmail").textContent = "পোস্ট করতে লগইন প্রয়োজন";
      if ($("publishPost")) $("publishPost").disabled = true;
      notify("পোস্ট করতে আগে লগইন করুন");
      setTimeout(() => {
        window.location.href = "login.html";
      }, 1500);
      return;
    }

    currentUser = user;

    try {
      const snapshot = await get(ref(database, "users/" + user.uid));
      userProfile = snapshot.val() || {};

      if ($("myName")) {
        $("myName").textContent =
          userProfile.fullName || user.displayName || "AYNA User";
      }
      if ($("myEmail")) {
        $("myEmail").textContent =
          user.email || "AYNA BOOK Member";
      }
      if ($("myPhoto")) {
        $("myPhoto").src = safePhoto(userProfile.photoURL);
      }
      if ($("publishPost")) $("publishPost").disabled = false;

      startFeed(ref, onValue, update);
    } catch (error) {
      console.error(error);
      notify("প্রোফাইল লোড করা যায়নি");
    }
  });

  $("publishPost")?.addEventListener("click", () => publishPost(ref, push, set));
}

function startFeed(ref, onValue, update) {
  onValue(
    ref(database, "posts"),
    snapshot => {
      const posts = snapshot.val() || {};
      allPosts = Object.entries(posts)
        .map(([id, post]) => ({ id, ...post }))
        .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));

      renderFeed(allPosts, ref, update);
    },
    error => {
      console.error("Feed error:", error);
      if ($("feed")) {
        $("feed").innerHTML =
          '<div class="empty">ফিড লোড হয়নি। Firebase Rules পরীক্ষা করুন।</div>';
      }
    }
  );
}

function renderFeed(posts, ref, update) {
  const container = $("feed");
  if (!container) return;

  const filtered = activeFilter === "all"
    ? posts
    : posts.filter(p => (p.type || "text") === activeFilter);

  if (!filtered.length) {
    container.innerHTML = '<div class="empty">কোনো পোস্ট পাওয়া যায়নি।</div>';
    return;
  }

  container.innerHTML = "";
  filtered.forEach(post => {
    const article = document.createElement("article");
    article.className = "feed-post";

    const header = document.createElement("div");
    header.className = "post-header";

    const authorWrap = document.createElement("div");
    authorWrap.className = "post-author-wrap";

    const avatar = document.createElement("img");
    avatar.className = "post-avatar";
    avatar.src = safePhoto(post.authorPhoto);
    avatar.alt = post.authorName || "User";

    const meta = document.createElement("div");
    const author = document.createElement("div");
    author.className = "post-author";
    author.textContent = post.authorName || "AYNA Member";

    const date = document.createElement("div");
    date.className = "post-date";
    date.textContent = formatDate(post.createdAt);

    meta.append(author, date);
    authorWrap.append(avatar, meta);

    const pill = document.createElement("span");
    pill.className = "q-pill";
    pill.textContent = quantumSignature(post.id || post.content || "");

    header.append(authorWrap, pill);
    article.appendChild(header);

    if (post.content) {
      const body = document.createElement("div");
      body.className = "post-content";
      body.textContent = post.content;
      article.appendChild(body);
    }

    if (post.mediaUrl) {
      if (post.type === "image") {
        const img = document.createElement("img");
        img.className = "post-media";
        img.src = post.mediaUrl;
        img.alt = "Post image";
        article.appendChild(img);
      } else if (post.type === "video") {
        const vid = document.createElement("video");
        vid.className = "post-media";
        vid.src = post.mediaUrl;
        vid.controls = true;
        vid.playsInline = true;
        article.appendChild(vid);
      } else if (post.type === "audio") {
        const aud = document.createElement("audio");
        aud.className = "post-media-audio";
        aud.src = post.mediaUrl;
        aud.controls = true;
        article.appendChild(aud);
      } else {
        const box = document.createElement("div");
        box.className = "file-attach-box";
        box.innerHTML = `<span>📎 ${post.fileName || "Attached File"}</span>`;
        const link = document.createElement("a");
        link.href = post.mediaUrl;
        link.target = "_blank";
        link.rel = "noopener noreferrer";
        link.textContent = "ডাউনলোড";
        box.appendChild(link);
        article.appendChild(box);
      }
    }

    const actions = document.createElement("div");
    actions.className = "post-actions";

    const likeBtn = document.createElement("button");
    const likesCount = post.likes ? Object.keys(post.likes).length : 0;
    likeBtn.type = "button";
    likeBtn.textContent = `👍 লাইক (${likesCount})`;
    likeBtn.addEventListener("click", async () => {
      if (!currentUser || !database || !ref || !update) return;
      const uid = currentUser.uid;
      const liked = !!(post.likes && post.likes[uid]);
      await update(ref(database, `posts/${post.id}/likes`), {
        [uid]: liked ? null : true
      });
    });

    const shareBtn = document.createElement("button");
    shareBtn.type = "button";
    shareBtn.textContent = "🔗 শেয়ার";
    shareBtn.addEventListener("click", () => {
      navigator.clipboard?.writeText(window.location.href).catch(() => {});
      notify("পোস্ট লিংক কপি হয়েছে");
    });

    const infoBtn = document.createElement("button");
    infoBtn.type = "button";
    infoBtn.textContent = `📁 ${(post.type || "text").toUpperCase()}`;
    infoBtn.addEventListener("click", () => notify(`পোস্ট ধরন: ${post.type || "text"}`));

    const topBtn = document.createElement("button");
    topBtn.type = "button";
    topBtn.textContent = "⬆️ উপরে";
    topBtn.addEventListener("click", () => window.scrollTo({ top: 0, behavior: "smooth" }));

    actions.append(likeBtn, shareBtn, infoBtn, topBtn);
    article.appendChild(actions);

    container.appendChild(article);
  });
}

$("chooseImage")?.addEventListener("click", () => $("imageInput")?.click());
$("chooseAudio")?.addEventListener("click", () => $("audioInput")?.click());
$("chooseVideo")?.addEventListener("click", () => $("videoInput")?.click());
$("chooseFile")?.addEventListener("click", () => $("fileInput")?.click());

$("imageInput")?.addEventListener("change", event => handleSelectedFile(event, "image"));
$("audioInput")?.addEventListener("change", event => handleSelectedFile(event, "audio"));
$("videoInput")?.addEventListener("change", event => handleSelectedFile(event, "video"));
$("fileInput")?.addEventListener("change", event => handleSelectedFile(event, "file"));

function handleSelectedFile(event, type) {
  const file = event.target.files?.[0];
  if (!file) return;

  const maxBytes = LIMITS[type] || LIMITS.file;
  const maxMB = Math.round(maxBytes / (1024 * 1024));

  if (file.size > maxBytes) {
    notify(`এই ক্যাটাগরিতে সর্বোচ্চ ${maxMB}MB ফাইল দেওয়া যাবে`);
    event.target.value = "";
    return;
  }

  if (type !== "file" && !file.type.startsWith(type + "/")) {
    notify("সঠিক ফাইল নির্বাচন করুন");
    event.target.value = "";
    return;
  }

  selectedFile = file;
  selectedType = type;
  showPreview(file, type);
}

function showPreview(file, type) {
  if (previewObjectUrl) {
    URL.revokeObjectURL(previewObjectUrl);
  }
  previewObjectUrl = URL.createObjectURL(file);

  const preview = $("mediaPreview");
  const content = $("previewContent");
  if (!preview || !content) return;
  content.innerHTML = "";

  if (type === "image") {
    const img = document.createElement("img");
    img.src = previewObjectUrl;
    img.alt = "Selected image";
    content.appendChild(img);
  } else if (type === "video") {
    const video = document.createElement("video");
    video.src = previewObjectUrl;
    video.controls = true;
    video.playsInline = true;
    content.appendChild(video);
  } else if (type === "audio") {
    const audio = document.createElement("audio");
    audio.src = previewObjectUrl;
    audio.controls = true;
    content.appendChild(audio);
  } else {
    content.innerHTML = `<div style="font-size:38px;color:#ffe64d;">📎 ${file.name} (${formatSize(file.size)})</div>`;
  }

  if ($("previewName")) $("previewName").textContent = `${file.name} • ${formatSize(file.size)}`;
  preview.style.display = "block";
}

$("clearMedia")?.addEventListener("click", clearSelectedMedia);

function clearSelectedMedia() {
  selectedFile = null;
  selectedType = null;

  if (previewObjectUrl) {
    URL.revokeObjectURL(previewObjectUrl);
    previewObjectUrl = null;
  }

  if ($("imageInput")) $("imageInput").value = "";
  if ($("audioInput")) $("audioInput").value = "";
  if ($("videoInput")) $("videoInput").value = "";
  if ($("fileInput")) $("fileInput").value = "";
  if ($("previewContent")) $("previewContent").innerHTML = "";
  if ($("previewName")) $("previewName").textContent = "";
  if ($("mediaPreview")) $("mediaPreview").style.display = "none";
  if ($("uploadProgressWrap")) $("uploadProgressWrap").style.display = "none";
  if ($("uploadProgressBar")) $("uploadProgressBar").style.width = "0%";
}

async function resolveFirebaseStorage() {
  const { getStorage } = await import("https://www.gstatic.com/firebasejs/13.4.0/firebase-storage.js");
  const cfgMod = await loadOptionalScript("./firebase-config.js");
  const bucket =
    appInstance?.options?.storageBucket ||
    cfgMod?.firebaseConfig?.storageBucket ||
    cfgMod?.default?.storageBucket ||
    "";

  if (bucket) {
    const gsUrl = bucket.startsWith("gs://") ? bucket : `gs://${bucket}`;
    return appInstance ? getStorage(appInstance, gsUrl) : getStorage(undefined, gsUrl);
  }
  return appInstance ? getStorage(appInstance) : getStorage();
}

async function uploadMediaData(file, uid) {
  if (file.size <= 3 * 1024 * 1024) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = () => reject(new Error("ফাইল পড়া যায়নি"));
      reader.readAsDataURL(file);
    });
  }

  const { ref: sRef, uploadBytesResumable, getDownloadURL } =
    await import("https://www.gstatic.com/firebasejs/13.4.0/firebase-storage.js");

  const storage = await resolveFirebaseStorage();
  const safeName = `${Date.now()}_${file.name.replace(/[^a-zA-Z0-9._-]/g, "_")}`;
  const fileRef = sRef(storage, `ayna_posts/${uid}/${safeName}`);

  return new Promise((resolve, reject) => {
    const task = uploadBytesResumable(fileRef, file, {
      contentType: file.type || "application/octet-stream"
    });

    if ($("uploadProgressWrap")) $("uploadProgressWrap").style.display = "block";
    if ($("uploadProgressBar")) $("uploadProgressBar").style.width = "1%";
    if ($("postStatus")) $("postStatus").textContent = `আপলোড শুরু হচ্ছে: 0% (0 MB / ${formatSize(file.size)})`;

    let sawProgress = false;
    const stallTimer = setTimeout(() => {
      if (!sawProgress) {
        task.cancel();
        reject(new Error("STORAGE_STALL"));
      }
    }, 15000);

    task.on(
      "state_changed",
      snap => {
        if (snap.bytesTransferred > 0) {
          sawProgress = true;
          clearTimeout(stallTimer);
        }
        const pct = snap.totalBytes ? Math.round((snap.bytesTransferred / snap.totalBytes) * 100) : 0;
        if ($("uploadProgressBar")) $("uploadProgressBar").style.width = `${pct}%`;
        if ($("postStatus")) {
          $("postStatus").textContent = `আপলোড হচ্ছে: ${pct}% (${formatSize(snap.bytesTransferred)} / ${formatSize(snap.totalBytes)})`;
        }
      },
      err => {
        clearTimeout(stallTimer);
        reject(err);
      },
      async () => {
        clearTimeout(stallTimer);
        const downloadUrl = await getDownloadURL(task.snapshot.ref);
        resolve(downloadUrl);
      }
    );
  });
}

async function publishPost(ref, push, set) {
  if (!currentUser) {
    notify("আগে লগইন করুন");
    return;
  }

  const text = $("postText")?.value.trim() || "";
  if (!text && !selectedFile) {
    notify("লেখা অথবা মিডিয়া/ফাইল যোগ করুন");
    return;
  }

  const button = $("publishPost");
  if (button) button.disabled = true;
  if ($("postStatus")) $("postStatus").textContent = "পোস্ট প্রকাশ করা হচ্ছে...";

  try {
    let mediaUrl = "";
    let fileName = "";
    let fileSize = 0;

    if (selectedFile) {
      mediaUrl = await uploadMediaData(selectedFile, currentUser.uid);
      fileName = selectedFile.name;
      fileSize = selectedFile.size;
    }

    const newPostRef = push(ref(database, "posts"));
    await set(newPostRef, {
      authorId: currentUser.uid,
      authorName: userProfile.fullName || currentUser.displayName || "AYNA User",
      authorPhoto: userProfile.photoURL || "",
      content: text,
      type: selectedFile ? (selectedType || "file") : "text",
      mediaUrl,
      fileName,
      fileSize,
      createdAt: Date.now()
    });

    if ($("postText")) $("postText").value = "";
    clearSelectedMedia();
    if ($("postStatus")) $("postStatus").textContent = "পোস্ট সফলভাবে প্রকাশিত হয়েছে!";
    notify("পোস্ট প্রকাশিত হয়েছে");
  } catch (err) {
    console.error("Publish error:", err);
    if ($("postStatus")) {
      $("postStatus").textContent = "পোস্ট প্রকাশ করা যায়নি। Firebase Rules বা Storage পরীক্ষা করুন।";
    }
    notify("পোস্ট প্রকাশে সমস্যা হয়েছে");
  } finally {
    if (button) button.disabled = false;
  }
}

$("startCamera")?.addEventListener("click", async () => {
  try {
    if (cameraStream) {
      cameraStream.getTracks().forEach(t => t.stop());
    }
    cameraStream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
    if ($("liveVideo")) $("liveVideo").srcObject = cameraStream;
    if ($("cameraStatus")) $("cameraStatus").textContent = "ক্যামেরা চালু আছে (লোকাল প্রিভিউ)";
    notify("ক্যামেরা চালু হয়েছে");
  } catch (err) {
    console.error("Camera error:", err);
    if ($("cameraStatus")) $("cameraStatus").textContent = "ক্যামেরা চালু করা যায়নি। পারমিশন পরীক্ষা করুন।";
    notify("ক্যামেরা পারমিশন প্রয়োজন");
  }
});

$("stopCamera")?.addEventListener("click", () => {
  if (cameraStream) {
    cameraStream.getTracks().forEach(t => t.stop());
    cameraStream = null;
  }
  if ($("liveVideo")) $("liveVideo").srcObject = null;
  if ($("cameraStatus")) $("cameraStatus").textContent = "ক্যামেরা এখন বন্ধ।";
  notify("ক্যামেরা বন্ধ করা হয়েছে");
});

QuantumTalkingClock.start();
QuantumAutoUpdater.start();
initApp();