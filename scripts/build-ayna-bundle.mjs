import fs from "node:fs";
import path from "node:path";

const ROOT = process.cwd();
const OUT_FILE = path.join(ROOT, "ayna-bundle.js");

const RAW_ENTRIES = [
  "qr-activity-admin.html","qr-activity-security-test.html","qr-code.html","qr-global.html","qr-security-rules.json","qr-security.js",
  ".env.example",".gitignore","AYNA-BOOK-FILE-STRUCTURE.txt","AlarmChannelManager.kt","AlarmDndController.kt","Android Compose",
  "AndroidManifest.xml","AuthScreen.kt","Ayna150AlertEngine.kt","AynaAiClient.kt","AynaAiSpeakingClock.kt","AynaAutoEvAiUpdater.kt",
  "AynaAutoEvCard.kt","AynaBookMediaPage.jsx","AynaClockBridge.kt","AynaClockTempCard.kt","AynaColdAiSync.kt","AynaColdBackupStore.kt",
  "AynaColdClockTemp.kt","AynaIceRecoveryObserver.kt","AynaMobileComputerAiCard.kt","AynaNobelLaureatesAiEngine.kt","AynaNobelLaureatesCard.kt",
  "AynaRadarCompassAiEngine.kt","AynaTemperatureAi.kt","AynaTradeAiCard.kt","AynaTradeAiEngine.kt","AynaUnifiedAiClockTemp.kt",
  "AynaWorldStatsAiCard.kt","AynaWorldStatsAiEngine.kt","BootCompletedReceiver.kt","ClockAlarmReceiver.kt","ClockAlarmScheduler.kt",
  "Global_195_Government_Officials_Directory.xlsx","MainActivity.kt","ModerationScreen.kt","README.md","SpeakingClockCard",
  "SpokenClockForegroundService.kt","TemperatureAiCard","TurnConfig.kt","_config.yml","about.html","access.html","access.js",
  "account-qr.html","account-security.html","account-types.js","add-product.js","admin-activity-api.js","admin-activity-client.js",
  "admin-activity-integration.js","admin-activity-security.js","admin-activity.css","admin-activity.html","admin-activity.js",
  "admin-api-client.js","admin-api.js","admin-auth.js","admin-dashboard-integration.js","admin-dashboard.css","admin-dashboard.html",
  "admin-dashboard.js","admin-management.js","admin-payment.html","admin-payment.js","admin-permission-api.js","admin-permission-client.js",
  "admin-permission-manager.js","admin-permission-panel.js","admin-security-rules.json","admin-settings.html","admin-settings.js",
  "admin-setup.js","admin.js","admin/admin.html","ai-client.js","ai-command-orchestrator.js","ai-engine.js","ai-form-voice-guard.js",
  "ai-server.js","ai.html","ai.js","allfile.html","allfile.js","android-app/.github/workflows/build-apk.yml",
  "android-app/app/build.gradle.kts","android-app/app/src/main/AndroidManifest.xml","android-app/build.gradle.kts",
  "android-app/gradle.properties","android-app/settings.gradle.kts","api/world-news.js","app-icon-generator.js","app.js",
  "app/build.gradle.kts","apple.html","arabic-calendar.html","arabic-calendar.js","assets/css/style.scss","assets/default-profile.svg",
  "audit-log-engine.js","auth-actions.js","auth-engine.js","auth-firebase.js","auth-fullscreen.css","auth-guard.js","auth.html",
  "auth.js","aviation-radar.html","aviation-radar.js","ayna-150-geo-alerts.js","ayna-24k.css","ayna-admin-reports-fcm.js",
  "ayna-advanced-telemetry.js","ayna-ai-client.js","ayna-ai-server.js","ayna-ai-signal.js","ayna-ai-speaking-clock.js",
  "ayna-alert-relay.js","ayna-audit-bridge.js","ayna-auto-connection-engine.js","ayna-auto-ev-ai.js","ayna-autonomous-resilience-engine.js",
  "ayna-aviation-engine.js","ayna-book-check.yml","ayna-book-complete-hub.html","ayna-book.css","ayna-bookmarks-reactions.js",
  "ayna-boot-fix.js","ayna-cold-backup.json","ayna-cold-bundle.json","ayna-cold-clock-temp.js","ayna-core-pages.js",
  "ayna-core-upgrade.js","ayna-desktop-ai-cold.json","ayna-diagnostics.html","ayna-earth-alert.html","ayna-fcm-push.js",
  "ayna-firebase-live-files.js","ayna-geo-prayer.js","ayna-global-core-engine.js","ayna-global-growth-engine.js",
  "ayna-global-market-engine.js","ayna-group-msg-actions.js","ayna-group-pin-currency.js","ayna-idb.js","ayna-live-daily-market-engine.js",
  "ayna-live-tv-engine.js","ayna-market-filter.js","ayna-market.html","ayna-master-control-engine.js","ayna-media-cache-guard.js",
  "ayna-media-optimizer.js","ayna-moderation-panel.html","ayna-modules-v12.js","ayna-nasa-space-tech.js","ayna-nobel-laureates-ai.js",
  "ayna-post-drafts.js","ayna-qr-hub.js","ayna-quantum-engine.html","ayna-quantum-sound.js","ayna-radar-compass-ai.js",
  "ayna-radio-wave-engine.js","ayna-report-review-client.js","ayna-report-review-endpoint.js","ayna-reports-queue.html",
  "ayna-safety-moderation.js","ayna-satellite-telecommunication-engine.js","ayna-signaling-restart.js","ayna-smart-search.js",
  "ayna-smart-traffic-gps-engine.js","ayna-starlink-connector.js","ayna-swipe-engine.js","ayna-temperature-ai.js",
  "ayna-token-refresh-client.js","ayna-trade-ai.js","ayna-ui-patch.css","ayna-unified-ai-clock-temp.js","ayna-universal-sound-bus.js",
  "ayna-usa-earth-150-alert-engine.js","ayna-vegetable-engine.js","ayna-voice-recorder.js","ayna-voice-signal.js",
  "ayna-world-engine.js","ayna-world-stats-ai.js","ayna-zero-data-engine.js","ayna-zero-mb-am-radio-engine.js",
  "aynaAppInfo.engines.js","ayna_mobile_ai_cold.json","ayna_unified_cold.json","aynabook.html","aynabook.js",
  "background-engine.js","backup-engine.js","backup-restore-hub.js","bangla-radio-tv.html","bangladesh-grocery.html",
  "bd-directory.html","beef-market.html","beef-market.js","birthday.html","birthday.js","block.js","breaking-news.html",
  "build-apk.yml","build.gradle.kts","calendar.html","calendar.js","call-manager.js","channels.json","chat.html","chat.js",
  "civil-weather-radar.js","clock-reminder.js","colors.xml","comment-engine.js","comments.js","compass.html","compass.js",
  "connections-messenger.js","connectivity.js","construction-market.html","construction-market.js","core-engine.js",
  "countries.html","css/ayna-supreme-swipe.css","currency-exchange.html","currency-market.html","dashboard.css","dashboard.html",
  "dashboard.js","database-engine.js","database.js","database.rules.json","default-profile-crown.svg","default-profile-diamond.svg",
  "default-profile-gold.svg","default-profile.svg","deploy-check.js","device-orientation-compass.js","diagnostics-health-hub.js",
  "direction.html","distribution-engine.js","fake-news.html","fake-news.js","feature.css","feed-engine.js","firebase-auth.js",
  "firebase-config.js","firebase-init.js","firebase-test.html","firebase.js","firebase.json","firebaserc","firestore.rules",
  "fish-market.html","fish-market.js","follow.js","forgot-password.html","forgot-password.js","friend-engine.js","friends.html",
  "friends.js","functions/index.js","functions/package.json","generate-icons.html","global-alert.html","gold-market.html",
  "gold-market.js","google-connect-hub.js","google-services.json","gps-ai-module.js","gps.html","gradle/libs.versions.toml",
  "groups.js","hazard-alerts.js","hazard-geo-filter.js","home.html","home.js","hourly-clock.html","ice-config.js","icon-192.png",
  "icon-512.png","image-engine.js","index.html","index.js","jekyll-gh-pages.yml","js/app.js","js/ayna-four-pages.js",
  "js/ayna-omni-swipe.js","js/ayna-webrtc.js","js/call-manager.js","js/firebase.js","js/login.js","js/messages.js","js/profile.js",
  "js/signup.js","js/translator.js","language-settings.htm","leaders.json","like-engine.js","likes.js","listMyConversations.js",
  "live-call-translator.js","location-alert.html","login-activity.html","login-activity.js","login.css","main.js","manifest.json",
  "market-delta-worker.js","market-importer.js","market-store.js","marketplace.html","marketplace/marketplace.html","markets.html",
  "media-engine.js","media-upload-ui.js","medicine-store.html","memories.html","messenger-bind.js","messenger-engine.js",
  "messenger-ui.html","messenger.js","military-radar.html","military-radar.js","monitoring-engine.js","net-status-monitor.js",
  "news-safety.js","notification-create.js","notification-engine.js","notification.js","notifications-page.js","notifications.html",
  "notifications.js","officer-module.js","offline-radar-cache.js","offline.js","orders.js","package.json","page-register",
  "passkey-auth.js","payment-pending.html","payment-status.js","payment.html","payment.js","photos.html","post-actions.js",
  "post-comments.js","post-details.js","post-service.js","post-test.js","post-upload.js","post.css","post.js","posts.html",
  "poultry-farmers.html","poultry-farmers.js","prayer.html","prayer.js","privacy-settings.js","privacy.html","privacy.js",
  "products.json","profile-photo.js","profile-qr.html","profile-qr.js","profile-settings.html","profile-settings.js",
  "profile-update.js","profile-view.html","profile-view.js","profile.html","profile.js","public-profile-settings.html",
  "public-profile.html","push-alerts.js","pwa-icon-maker.js","qr-activity.html","qr-audit-log.js","qr-global-integration.js",
  "qr-global.html","qr-global.js","qr-scanner-engine.js","qr-security","quantum.html","quantum.js","queue-producer.js",
  "queue-worker.js","quran-creation-engine.js","quran-science-engine.js","radar-overlay-renderer.js","radar-sound-sync-bridge.js",
  "radar-weather-civil.html","radar.html","radar.js","radio-tv.html","rate-limit-engine.js","real-news.html","real-news.js",
  "realtime-sync-bus.js","reels.html","reels.js","register.html","register.js","reports.js","reset-password.html","reset-password.js",
  "satellite-connect.js","satellite-test.js","script.js","scripts/build-index-3000.mjs","scripts/build-index.mjs","search.js",
  "security-dashboard.js","security-engine.js","security.html","security.js","server.js","server.js.node.js",
  "server/alert-webhook.mjs","server/translate-proxy.mjs","server/turn-credentials.mjs","serviceAccountKey.json","session-logout.js",
  "session-security.js","set-admin-claim.js","settings.js","sha1.yml","share-engine.js","share-qr-identity.js","signup.html",
  "signup.js","smart-traffic.html","smart-traffic.js","sound-engine.js","starlink-server.js","starlink.js","storage-rtdb-post.js",
  "storage-test.js","storage-vault.js","storage.js","storage.rules","stories.html","stories.js","story-engine.js","streams.json",
  "strings.xml","studio.html","styles.css","stylish-24k-proof.css","sw-clock.js","sw.js","technology.js","telemetry-feeds.js",
  "telemetry-status-ui.js","terms.html","themes.xml","traffic-map.html","traffic-reroute-service.js","translate-tts.js",
  "translator.js","turnserver.conf","tv-live.html","tv-live.js","uhd-sound-engine.js","uhd-sounds-engine.js","ui-controller.js",
  "ulema-research.html","universal-translator.js","upload.js","us-alerts.html","us-alerts.js","user-engine.js","user-search.html",
  "vercel.json","verification.js","verify-email.html","verify-email.js","version.json","AynaAdminCheck.kt",
  "AynaFirebaseMessagingService.kt","AynaModerationReviewApi.kt","ModerationScreen.kt","add-product.html","android-hub.html",
  "audio-video-messaging.html","auto-network.html","ayna-quantum-engine.js","ayna-report-review-endpoint.js",
  "ayna-reports-queue.html","ayna-sound-engine.js","ayna-universal-sound-bus.js","business-directory.html","currency-exchange.html",
  "ev-vehicles.html","github-firebase-config.html","google-official-sites.html","groups.html","medical-research.html",
  "medicine-store.html","orders.html","ownership.html","passwed.html","privacy-settings.html","radar-compass.html",
  "register.js","speed-booster-engine.js","tv-live.html","ulema-research.js","world-doctors.html","world-farmers.html",
  "world-leaders.html","world-locations.html","world-market.js"
];

const BLOCKED_SECRETS = new Set(["serviceAccountKey.json"]);
const cleanEntries = [...new Set(RAW_ENTRIES.map((x) => x.trim()).filter((x) => x && !BLOCKED_SECRETS.has(x)))];

const embedded = [];
for (const rel of cleanEntries) {
  const full = path.join(ROOT, rel);
  const ext = path.extname(rel).toLowerCase();
  const exists = fs.existsSync(full);
  const isCode = [".js", ".mjs", ".cjs", ".jsx", ".css", ".json", ".html"].includes(ext);
  let content = null;
  if (exists && isCode && fs.statSync(full).size < 512_000) {
    content = fs.readFileSync(full, "utf8");
  }
  embedded.push({ path: rel, ext, exists, content });
}

const bundleSource = `/* AUTO-GENERATED AYNA BOOK SINGLE BUNDLE (525-ENTRY REGISTRY + FIREBASE DIRECT HIT) */
import { initializeApp, getApps } from "https://www.gstatic.com/firebasejs/11.0.2/firebase-app.js";
import { getDatabase, ref as dbRef, push, set, update, remove, get, onValue } from "https://www.gstatic.com/firebasejs/11.0.2/firebase-database.js";
import { getStorage, ref as sRef, uploadBytesResumable, getDownloadURL } from "https://www.gstatic.com/firebasejs/11.0.2/firebase-storage.js";
import { getAuth, signInAnonymously } from "https://www.gstatic.com/firebasejs/11.0.2/firebase-auth.js";

export const AYNA_BUNDLE_FILES = ${JSON.stringify(embedded, null, 2)};

export function createAynaFirebaseHit(firebaseConfig) {
  const app = getApps()[0] || initializeApp(firebaseConfig);
  const auth = getAuth(app);
  const db = getDatabase(app);
  const storage = getStorage(app);

  async function ensureAuth() {
    if (!auth.currentUser) {
      await signInAnonymously(auth).catch(() => {});
    }
    return auth.currentUser;
  }

  async function hitWrite(rtdbPath, payload) {
    await ensureAuth();
    const nodeRef = push(dbRef(db, rtdbPath));
    const record = { id: nodeRef.key, ...payload, updatedAt: Date.now() };
    await set(nodeRef, record);
    return record;
  }

  async function hitUpload(storagePath, file, onProgress) {
    await ensureAuth();
    const target = sRef(storage, storagePath);
    const task = uploadBytesResumable(target, file);
    await new Promise((resolve, reject) => {
      task.on("state_changed", (snap) => {
        if (typeof onProgress === "function") {
          onProgress(Math.round((snap.bytesTransferred / Math.max(1, snap.totalBytes)) * 100));
        }
      }, reject, resolve);
    });
    return getDownloadURL(task.snapshot.ref);
  }

  function hitWatch(rtdbPath, callback) {
    return onValue(dbRef(db, rtdbPath), (snap) => callback(snap.val() || {}));
  }

  return {
    app, auth, db, storage,
    totalEntries: AYNA_BUNDLE_FILES.length,
    existingFiles: AYNA_BUNDLE_FILES.filter((f) => f.exists).length,
    ensureAuth, hitWrite, hitUpload, hitWatch,
    patch: (p, v) => update(dbRef(db, p), v),
    remove: (p) => remove(dbRef(db, p)),
    readOnce: async (p) => (await get(dbRef(db, p))).val()
  };
}

if (typeof window !== "undefined") {
  window.AynaBundleRegistry = AYNA_BUNDLE_FILES;
  window.createAynaFirebaseHit = createAynaFirebaseHit;
}
`;

fs.writeFileSync(OUT_FILE, bundleSource, "utf8");
console.log(`Built ${OUT_FILE} with ${embedded.length} entries (${embedded.filter((e) => e.exists).length} found on disk).`);