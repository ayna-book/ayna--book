/* ============================================================
   AYNA BOOK — SMART UPDATE MANAGER
   File: public/update-manager.js
   Current Version: 3.3.0

   Features:
   - Version checking
   - Release manifest validation
   - Service Worker update detection
   - User-confirmed application update
   - No forced reload
   - Preserve user data
   ============================================================ */

const AYNA_UPDATE_CONFIG = Object.freeze({
  appName: "AYNA BOOK",
  currentVersion: "3.3.0",

  versionUrl: "/version.json",
  manifestUrl: "/release-manifest.json",

  checkInterval: 6 * 60 * 60 * 1000,
  requestTimeout: 15000,

  autoCheck: true,
  requireConfirmation: true,
  autoReload: false,

  storageKey: "ayna_book_last_update_check"
});

let updateRegistration = null;
let updateBanner = null;
let updateCheckRunning = false;
let reloadApproved = false;


/* ============================================================
   VERSION COMPARISON
   ============================================================ */

function parseVersion(version) {
  if (typeof version !== "string") return null;

  const match = version.trim().match(
    /^(\d+)\.(\d+)\.(\d+)$/
  );

  if (!match) return null;

  return match.slice(1).map(Number);
}

function compareVersions(first, second) {
  const a = parseVersion(first);
  const b = parseVersion(second);

  if (!a || !b) {
    throw new Error("Invalid application version.");
  }

  for (let i = 0; i < 3; i++) {
    if (a[i] > b[i]) return 1;
    if (a[i] < b[i]) return -1;
  }

  return 0;
}


/* ============================================================
   SAFE JSON REQUEST
   ============================================================ */

async function fetchJSON(url) {
  const controller = new AbortController();

  const timeout = setTimeout(
    () => controller.abort(),
    AYNA_UPDATE_CONFIG.requestTimeout
  );

  try {
    const response = await fetch(url, {
      method: "GET",
      cache: "no-store",
      credentials: "same-origin",
      headers: {
        "Accept": "application/json"
      },
      signal: controller.signal
    });

    if (!response.ok) {
      throw new Error(
        `Update request failed: ${response.status}`
      );
    }

    return await response.json();

  } finally {
    clearTimeout(timeout);
  }
}


/* ============================================================
   UPDATE NOTIFICATION UI
   ============================================================ */

function createUpdateBanner() {
  if (updateBanner) return updateBanner;

  const banner = document.createElement("section");

  banner.id = "aynaUpdateNotice";

  Object.assign(banner.style, {
    position: "fixed",
    left: "12px",
    right: "12px",
    bottom: "85px",
    zIndex: "99999",
    padding: "16px",
    background: "#06152D",
    color: "#FFFFFF",
    border: "1px solid #E9B949",
    borderRadius: "12px",
    boxShadow: "0 8px 28px rgba(0,0,0,.45)",
    fontFamily: "Arial, sans-serif",
    display: "none"
  });

  const title = document.createElement("strong");
  title.textContent = "AYNA BOOK আপডেট";

  const message = document.createElement("p");
  message.id = "aynaUpdateMessage";
  message.style.lineHeight = "1.5";

  const actions = document.createElement("div");

  Object.assign(actions.style, {
    display: "flex",
    gap: "10px",
    flexWrap: "wrap"
  });

  const updateButton = document.createElement("button");
  updateButton.id = "aynaUpdateApply";
  updateButton.type = "button";
  updateButton.textContent = "আপডেট চালু করুন";

  const laterButton = document.createElement("button");
  laterButton.type = "button";
  laterButton.textContent = "পরে করব";

  for (const button of [updateButton, laterButton]) {
    Object.assign(button.style, {
      minHeight: "44px",
      padding: "10px 16px",
      border: "0",
      borderRadius: "8px",
      background: "#E9B949",
      color: "#111111",
      fontWeight: "bold",
      cursor: "pointer"
    });
  }

  updateButton.addEventListener("click", applyUpdate);
  laterButton.addEventListener("click", hideUpdateBanner);

  actions.append(updateButton, laterButton);
  banner.append(title, message, actions);

  document.body.appendChild(banner);

  updateBanner = banner;

  return banner;
}

function showUpdateBanner(message) {
  const banner = createUpdateBanner();

  const messageElement = banner.querySelector(
    "#aynaUpdateMessage"
  );

  messageElement.textContent = message;
  banner.style.display = "block";
}

function hideUpdateBanner() {
  if (updateBanner) {
    updateBanner.style.display = "none";
  }
}


/* ============================================================
   CHECK RELEASE INFORMATION
   ============================================================ */

async function checkReleaseInformation() {
  const [versionData, manifest] = await Promise.all([
    fetchJSON(AYNA_UPDATE_CONFIG.versionUrl),
    fetchJSON(AYNA_UPDATE_CONFIG.manifestUrl)
  ]);

  if (
    versionData.appId !== "ayna-book" ||
    manifest.appId !== "ayna-book"
  ) {
    throw new Error("Application identity mismatch.");
  }

  if (
    typeof versionData.latestVersion !== "string" ||
    typeof manifest.version !== "string"
  ) {
    throw new Error("Release version information is missing.");
  }

  if (
    compareVersions(
      versionData.latestVersion,
      manifest.version
    ) !== 0
  ) {
    throw new Error("Version and release manifest do not match.");
  }

  if (
    manifest.status !== "published" ||
    manifest.channel !== "stable"
  ) {
    throw new Error("This release is not published as stable.");
  }

  if (
    versionData.update?.requireSecureConnection &&
    location.protocol !== "https:" &&
    location.hostname !== "localhost"
  ) {
    throw new Error("A secure HTTPS connection is required.");
  }

  return {
    version: versionData.latestVersion,
    minimumVersion:
      manifest.compatibility?.minimumVersion || "0.0.0",
    manifest
  };
}


/* ============================================================
   SERVICE WORKER UPDATE CHECK
   ============================================================ */

async function checkServiceWorker() {
  if (!("serviceWorker" in navigator)) {
    return null;
  }

  try {
    updateRegistration =
      await navigator.serviceWorker.getRegistration();

    if (!updateRegistration) {
      updateRegistration =
        await navigator.serviceWorker.register(
          "/service-worker.js"
        );
    }

    await updateRegistration.update();

    return updateRegistration;

  } catch (error) {
    console.warn(
      "[AYNA BOOK] Service Worker update check failed:",
      error
    );

    return null;
  }
}


/* ============================================================
   MAIN UPDATE CHECK
   ============================================================ */

export async function checkForUpdates(force = false) {
  if (updateCheckRunning) return;

  updateCheckRunning = true;

  try {
    if (!force) {
      const lastCheck = Number(
        localStorage.getItem(
          AYNA_UPDATE_CONFIG.storageKey
        ) || 0
      );

      if (
        Date.now() - lastCheck <
        AYNA_UPDATE_CONFIG.checkInterval
      ) {
        return;
      }
    }

    const release = await checkReleaseInformation();

    localStorage.setItem(
      AYNA_UPDATE_CONFIG.storageKey,
      String(Date.now())
    );

    await checkServiceWorker();

    const comparison = compareVersions(
      release.version,
      AYNA_UPDATE_CONFIG.currentVersion
    );

    if (comparison < 0) {
      console.warn(
        "[AYNA BOOK] Server version is older than this application."
      );
      return;
    }

    if (comparison === 0) {
      if (updateRegistration?.waiting) {
        showUpdateBanner(
          "নতুন অ্যাপ ফাইল প্রস্তুত। আপডেট চালু করতে নিচের বাটনে চাপ দিন।"
        );
      }

      return;
    }

    showUpdateBanner(
      `নতুন সংস্করণ ${release.version} পাওয়া গেছে। আপডেটের আগে আপনার কাজ সংরক্ষণ করুন।`
    );

  } catch (error) {
    console.error(
      "[AYNA BOOK] Update check error:",
      error
    );

  } finally {
    updateCheckRunning = false;
  }
}


/* ============================================================
   APPLY UPDATE — USER CONFIRMATION REQUIRED
   ============================================================ */

async function applyUpdate() {
  if (!updateRegistration) {
    showUpdateBanner(
      "আপডেট সার্ভিস প্রস্তুত নয়। পরে আবার চেষ্টা করুন।"
    );
    return;
  }

  try {
    await updateRegistration.update();

    let waitingWorker = updateRegistration.waiting;

    if (!waitingWorker) {
      showUpdateBanner(
        "নতুন ফাইল পরীক্ষা করা হয়েছে। আপডেট প্রস্তুত হলে আবার চেষ্টা করুন।"
      );
      return;
    }

    const confirmed = window.confirm(
      "আপডেট চালু করলে অ্যাপ পুনরায় লোড হবে। আপনার অসমাপ্ত কাজ সংরক্ষণ করেছেন কি?"
    );

    if (!confirmed) return;

    reloadApproved = true;

    navigator.serviceWorker.addEventListener(
      "controllerchange",
      () => {
        if (reloadApproved) {
          window.location.reload();
        }
      },
      { once: true }
    );

    waitingWorker.postMessage({
      type: "SKIP_WAITING"
    });

    showUpdateBanner(
      "আপডেট চালু হচ্ছে। অনুগ্রহ করে অপেক্ষা করুন..."
    );

  } catch (error) {
    reloadApproved = false;

    console.error(
      "[AYNA BOOK] Update installation failed:",
      error
    );

    showUpdateBanner(
      "আপডেট চালু করা যায়নি। পরে আবার চেষ্টা করুন।"
    );
  }
}


/* ============================================================
   INITIALIZE UPDATE MANAGER
   ============================================================ */

export function initUpdateManager() {
  if (!AYNA_UPDATE_CONFIG.autoCheck) return;

  if (
    location.protocol !== "https:" &&
    location.hostname !== "localhost"
  ) {
    console.warn(
      "[AYNA BOOK] Automatic updates require HTTPS."
    );
    return;
  }

  if (document.readyState === "loading") {
    document.addEventListener(
      "DOMContentLoaded",
      () => checkForUpdates(),
      { once: true }
    );
  } else {
    checkForUpdates();
  }

  window.addEventListener("online", () => {
    checkForUpdates(true);
  });

  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") {
      checkForUpdates();
    }
  });

  console.info(
    "[AYNA BOOK] Update Manager initialized."
  );
}


/* ============================================================
   PUBLIC UPDATE API
   ============================================================ */

window.AYNAUpdateManager = Object.freeze({
  check: () => checkForUpdates(true),
  version: AYNA_UPDATE_CONFIG.currentVersion
});