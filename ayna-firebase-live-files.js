// ayna-firebase-live-files.js
// AYNA BOOK — Complete File Registry + Direct Firebase Responder

import { initializeApp, getApps, getApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import { getAuth, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import {
  getFirestore, doc, setDoc, getDoc, collection, getDocs, onSnapshot, serverTimestamp
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
import {
  getDatabase, ref, set, get, onValue
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-database.js";
import {
  getStorage, ref as storageRef, uploadString, getDownloadURL, getBytes
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-storage.js";

// আপনার Firebase প্রজেক্টের কনফিগারেশন এখানে দিন বা window.AYNA_FIREBASE_CONFIG সেট করুন
const FALLBACK_CONFIG = {
  apiKey: "YOUR_FIREBASE_API_KEY",
  authDomain: "YOUR_PROJECT.firebaseapp.com",
  databaseURL: "https://YOUR_PROJECT-default-rtdb.firebaseio.com",
  projectId: "YOUR_PROJECT_ID",
  storageBucket: "YOUR_PROJECT.appspot.com",
  messagingSenderId: "YOUR_SENDER_ID",
  appId: "YOUR_APP_ID"
};

export const AYNA_COMPLETE_FILE_LIST = [
  // Core Entry, Auth & Security
  "index.html", "index.js", "app.js", "aynabook.html", "aynabook.js", "home.html", "home.js",
  "dashboard.html", "dashboard.js", "dashboard.php", "auth.html", "auth.js", "auth-guard.js",
  "auth-fullscreen.css", "login.html", "login.js", "login-activity.html", "login-activity.js",
  "signup.html", "signup.js", "register.html", "register.js", "page-register",
  "forgot-password.html", "forgot-password.js", "verify-email.html", "verify-email.js",
  "security.html", "security.js", "security-dashboard.js", "session-logout.js", "session-security.js",
  "privacy.html", "privacy.js", "privacy-settings.html", "privacy-settings.js",
  "passwed.html", "ownership.html", "set-admin-claim.js", "account-security.html", "account-types.js", "4account.html",

  // AI, Quantum, Supercomputer, Radar, GPS, Clock & Prayer
  "ai.html", "ai.js", "ai-command-orchestrator.js", "ayna-ai-client.js", "ayna-ai-server.js",
  "ayna-ai-signal.js", "ayna-ai-speaking-clock.js", "ayna-unified-ai-clock-temp.js", "ayna-cold-clock-temp.js",
  "ayna-temperature-ai.js", "ayna-radar-compass-ai.js", "ayna-auto-ev-ai.js", "ayna-nobel-laureates-ai.js",
  "ayna-trade-ai.js", "ayna-world-stats-ai.js", "ayna-smart-search.js", "ayna-safety-moderation.js",
  "ayna-voice-signal.js", "ayna-voice-recorder.js", "SpeakingClockCard", "TemperatureAiCard",
  "quantum.html", "quantum.js", "quantum-security.js", "ayna-quantum-engine.html", "ayna-quantum-engine.js",
  "ayna-quantum-sound.js", "supercomputer.html", "supercomputer.js", "speed-booster-engine.js",
  "radar.html", "radar.js", "radar-compass.html", "radar-overlay-renderer.js", "radar-sound-sync-bridge.js",
  "radar-weather-civil.html", "civil-weather-radar.js", "military-radar.html", "military-radar.js",
  "aviation-radar.html", "aviation-radar.js", "weather-radar.html", "weather-radar.js",
  "device-orientation-compass.js", "compass.html", "compass.js", "direction.html",
  "gps.html", "gps-ai-module.js", "location-alert.html", "global-alert.html", "us-alerts.html", "us-alerts.js",
  "world-locations.html", "smart-traffic.html", "smart-traffic.js",
  "clock.html", "clock.js", "hourly-clock.html", "voice-clock.html", "voice-clock.js",
  "calendar.html", "calendar.js", "arabic-calendar.html", "arabic-calendar.js",
  "prayer.html", "prayer.js", "ayna-geo-prayer.js",

  // Social, Media, Chat, Radio, TV & News Moderation
  "post.html", "post.js", "posts.html", "posts.js", "ayna-post-drafts.js", "ayna-bookmarks-reactions.js",
  "comments.js", "likes.js", "follow.js", "stories.html", "reels.html", "reels.js",
  "videos.html", "photos.html", "memories.html", "friends.html", "groups.html", "groups.js",
  "ayna-group-msg-actions.js", "ayna-group-pin-currency.js", "ayna-social-extras.html",
  "ayna-book-complete-hub.html", "profile.html", "profile.js", "public-profile.html",
  "chat.html", "chat.js", "messenger.html", "messenger.js", "call-manager.js",
  "audio-video-messaging.html", "notifications.html", "notifications.js", "notifications-page.js", "user-search.html",
  "radio.html", "radio.js", "bangla-radio-tv.html", "tv-live.html", "tv-live.js",
  "uhd-sound-engine.html", "uhd-sound-engine.js", "uhd-sounds-engine.js", "studio.html",
  "breaking-news.html", "real-news.html", "real-news.js", "viral-news.html", "viral-news.js",
  "fake-news.html", "fake-news.js", "ayna-reports-queue.html", "ayna-report-review-client.js",
  "ayna-report-review-endpoint.js", "ayna-moderation-panel.html",

  // Marketplace, Sectors & Global Directories
  "marketplace.html", "add-product.html", "add-product.js", "orders.html", "orders.js",
  "payment.html", "payment.js", "payment-pending.html", "payment-status.js", "admin-payment.html", "admin-payment.js",
  "currency-exchange.html", "currency-market.html", "gold-market.html", "gold-market.js",
  "ayna-market-filter.js", "ayna-media-optimizer.js",
  "beef-market.html", "beef-market.js", "construction-market.html", "construction-market.js",
  "fish-market.html", "fish-market.js", "world-market.html", "world-market.js",
  "world-grocery.html", "world-grocery.js", "world-grocery-auto.html", "world-bazaar-auto.html",
  "world-vegetable.html", "world-vegetable.js", "world-garments.html", "world-garments.js",
  "world-jobs.html", "world-jobs.js", "world-doctors.html", "diagnostics-health-hub.js",
  "medical-research.html", "medicine-store.html", "world-farmers.html", "world-farmers.js", "poultry-farmers.js",
  "world-leaders.html", "world-leaders.js", "world-leaders-auto.html", "leaders.json",
  "world-officials.html", "world-officials.js", "Global_195_Government_Officials_Di...",
  "world-ngo-rights.html", "world-ngo-rights.js", "world-air-rail.html", "world-air-rail.js",
  "world-holidays.html", "world-holidays.js", "ulema-research.html", "ulema-research.js",
  "bd-directory.html", "business-directory.html", "countries.html", "google-official-sites.html",
  "google-connect-hub.js", "apple.html",

  // Firebase, Storage, Sync, PWA, Cold JSON & Config
  "firebase-config.js", "firebase-init.js", "firebase.js", "firebase.json", "firestore.rules",
  "database.js", "database.rules.json", "github-firebase-config.html",
  "ayna-fcm-push.js", "ayna-admin-reports-fcm.js", "ayna-advanced-telemetry.js",
  "storage.js", "storage.rules", "storage-test.js", "storage-vault.js",
  "ayna-indexeddb-cache.js", "backup-engine.js", "backup-restore-hub.js", "realtime-sync-bus.js",
  "offline.js", "net-status-monitor.js", "connectivity.js", "auto-network.html",
  "update.js", "translator.js", "qr.html", "qr.js", "ayna-qr-hub.js", "qr-scanner-engine.js",
  "pwa-icon-maker.js", "app-icon-generator.js", "icon-192.png", "icon-512.png",
  "sw.js", "manifest.json", "manifest.webmanifest", "button.html", "about.html", "allfile.html", "allfile.js",
  "ayna-150-alerts-cold.json", "ayna-cold-backup.json", "ayna-cold-bundle.json",
  "ayna-desktop-ai-cold.json", "ayna_mobile_ai_cold.json", "ayna_unified_cold.json",
  "package.json", "version.json", "vercel.json", "vite.config.js", "_config.yml",
  "build-apk.yml", "deploy-check.js", "deploy-pages.yml", "jekyll-gh-pages.yml",
  "node deploy-check.js", "sha1.yml", "ayna-book-check.yml",
  "styles.css", "feature.css", "ayna-ui-patch.css", "README.md",

  // Android App Files
  "android-app/build.gradle.kts", "android-app/gradle.properties", "android-app/settings.gradle.kts",
  "android-app/app/AndroidManifest.xml", "android-app/app/AuthScreen.kt", "android-app/app/HomeScreen.kt",
  "android-app/app/Homescreen.kt", "android-app/app/MainActivity.kt", "android-app/app/Mainactivity.kt",
  "android-app/app/MessagingScreen.kt", "android-app/app/Messagingscreen.kt", "android-app/app/ModerationScreen.kt",
  "android-app/app/PostScreen.kt", "android-app/app/Postscreen.kt", "android-app/app/Ayna150AlertCard.kt",
  "android-app/app/Ayna150AlertEngine.kt", "android-app/app/AynaAiClient.kt", "android-app/app/AynaAiSpeakingClock.kt",
  "android-app/app/AynaAutoEvAiUpdater.kt", "android-app/app/AynaAutoEvCard.kt", "android-app/app/AynaClockTempCard.kt",
  "android-app/app/AynaColdAiSync.kt", "android-app/app/AynaColdBackupStore.kt", "android-app/app/AynaColdClockTemp.kt",
  "android-app/app/AynaMobileComputerAiCard.kt", "android-app/app/AynaNobelLaureatesAiEngine.kt",
  "android-app/app/AynaNobelLaureatesCard.kt", "android-app/app/AynaRadarCompassAiEngine.kt",
  "android-app/app/AynaTemperatureAi.kt", "android-app/app/AynaTradeAiCard.kt", "android-app/app/AynaTradeAiEngine.kt",
  "android-app/app/AynaUnifiedAiClockTemp.kt", "android-app/app/AynaWorldStatsAiCard.kt",
  "android-app/app/AynaWorldStatsAiEngine.kt", "android-app/app/AynaAdminCheck.kt",
  "android-app/app/AynaFirebaseMessagingService.kt", "android-app/app/AynaModerationReviewApi.kt",
  "android-app/app/strings.xml", "android-app/app/themes.xml", "android-app/app/colors.xml"
];

function getActiveConfig() {
  return window.AYNA_FIREBASE_CONFIG || window.firebaseConfig || FALLBACK_CONFIG;
}

const cfg = getActiveConfig();
const isFirebaseConfigured = Boolean(cfg.apiKey && !String(cfg.apiKey).startsWith("YOUR_"));

const app = isFirebaseConfigured ? (getApps().length ? getApp() : initializeApp(cfg)) : null;
const auth = app ? getAuth(app) : null;
const db = app ? getFirestore(app) : null;
const rtdb = (app && cfg.databaseURL && !String(cfg.databaseURL).includes("YOUR_PROJECT")) ? getDatabase(app) : null;
const storage = (app && cfg.storageBucket && !String(cfg.storageBucket).includes("YOUR_PROJECT")) ? getStorage(app) : null;

const docId = (name) => String(name).replace(/[^a-zA-Z0-9_-]/g, "_");
const isAiOrQuantum = (name) => /ai|quantum|supercomputer/i.test(String(name));

export const AynaFirebaseResponder = {
  files: AYNA_COMPLETE_FILE_LIST,
  isConnected: () => Boolean(isFirebaseConfigured && app),

  // Firebase-এ কমান্ড/ডেটা পাঠিয়ে সরাসরি সাড়া (response) পাওয়া
  async pingAndRespond(fileName = "index.html", message = "ping") {
    const record = {
      fileName,
      isAiModule: isAiOrQuantum(fileName),
      intact: true,
      request: message,
      respondedAt: new Date().toISOString(),
      status: this.isConnected() ? "FIREBASE_LIVE_ACK" : "LOCAL_STANDBY_ACK"
    };

    try {
      localStorage.setItem(`ayna_resp_${fileName}`, JSON.stringify(record));
    } catch (_) {}

    if (!this.isConnected()) {
      return { ok: true, mode: "standby", ...record };
    }

    const id = docId(fileName);
    if (db) {
      await setDoc(doc(db, "ayna_file_responses", id), {
        ...record,
        serverTimestamp: serverTimestamp()
      }, { merge: true });
      const snap = await getDoc(doc(db, "ayna_file_responses", id));
      return { ok: true, mode: "firestore", reply: snap.data() };
    }

    if (rtdb) {
      await set(ref(rtdb, `ayna_book/responses/${id}`), record);
      const rSnap = await get(ref(rtdb, `ayna_book/responses/${id}`));
      return { ok: true, mode: "rtdb", reply: rSnap.val() };
    }

    return { ok: true, mode: "initialized", ...record };
  },

  // সব ফাইল Firebase-এ রেজিস্টার করা ও প্রতিটি ফাইলের সাড়া নেওয়া
  async registerAndSyncAllFiles(onProgress) {
    const summary = [];
    for (let i = 0; i < AYNA_COMPLETE_FILE_LIST.length; i++) {
      const file = AYNA_COMPLETE_FILE_LIST[i];
      const res = await this.pingAndRespond(file, "SYNC_ALL_FILES");
      summary.push(res);
      if (typeof onProgress === "function") {
        onProgress({ index: i + 1, total: AYNA_COMPLETE_FILE_LIST.length, file, res });
      }
    }
    return { ok: true, total: AYNA_COMPLETE_FILE_LIST.length, summary };
  },

  // নির্দিষ্ট ফাইলের কনটেন্ট/ডেটা Firebase Storage বা Firestore-এ রাখা ও পড়া
  async saveFilePayload(fileName, payload) {
    const data = {
      fileName,
      isAiModule: isAiOrQuantum(fileName),
      intact: true,
      payload,
      updatedAt: new Date().toISOString()
    };
    if (this.isConnected() && db) {
      await setDoc(doc(db, "ayna_project_files", docId(fileName)), data, { merge: true });
    }
    if (this.isConnected() && storage && typeof payload === "string") {
      const sRef = storageRef(storage, `ayna_files/${fileName}`);
      await uploadString(sRef, payload, "raw");
    }
    return { ok: true, ...data };
  },

  async getFilePayload(fileName) {
    if (this.isConnected() && db) {
      const snap = await getDoc(doc(db, "ayna_project_files", docId(fileName)));
      if (snap.exists()) return { ok: true, source: "firestore", ...snap.data() };
    }
    if (this.isConnected() && storage) {
      try {
        const sRef = storageRef(storage, `ayna_files/${fileName}`);
        const url = await getDownloadURL(sRef);
        const bytes = await getBytes(sRef);
        return { ok: true, source: "storage", fileName, url, data: new TextDecoder().decode(bytes) };
      } catch (_) {}
    }
    return { ok: false, fileName };
  },

  // Realtime Database বা Firestore থেকে লাইভ সাড়া শোনা
  listenFileResponse(fileName, cb) {
    if (!this.isConnected()) return () => {};
    const id = docId(fileName);
    if (rtdb) {
      return onValue(ref(rtdb, `ayna_book/responses/${id}`), (s) => {
        if (s.exists() && typeof cb === "function") cb(s.val());
      });
    }
    if (db) {
      return onSnapshot(doc(db, "ayna_file_responses", id), (s) => {
        if (s.exists() && typeof cb === "function") cb(s.data());
      });
    }
    return () => {};
  },

  async listAllFirestoreFiles() {
    if (!this.isConnected() || !db) return [];
    const snap = await getDocs(collection(db, "ayna_project_files"));
    return snap.docs.map(d => d.data());
  }
};

window.AYNA_FIREBASE_RESPONDER = AynaFirebaseResponder;

if (auth) {
  onAuthStateChanged(auth, (user) => {
    window.dispatchEvent(new CustomEvent("ayna:firebase-auth-changed", { detail: { user } }));
  });
}