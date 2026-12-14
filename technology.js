
/* =========================================
   AYNA BOOK — TECHNOLOGY ENGINE
   Version: 1.0.0
   Purpose: Feature & Technology Update System
========================================= */

import {
  ref,
  get,
  onValue
} from "https://www.gstatic.com/firebasejs/13.5.0/firebase-database.js";

import {
  database,
  auth
} from "./firebase.js";

const AYNA_TECH = {
  name: "AYNA BOOK",
  version: "1.0.0",
  engine: "AYNA TECHNOLOGY ENGINE",
  updateMode: "REMOTE",
  status: "ACTIVE"
};

// প্রযুক্তি ও ফিচারের তালিকা
const FEATURES = {
  ai: true,
  messenger: true,
  video: true,
  audio: true,
  liveVideo: true,
  community: true,
  education: true,
  market: true,
  weather: true,
  gps: true,
  qrCode: true,
  security: true,
  cloudSync: true,
  autoUpdate: true,
  quantum: false,
  uhdEngine: false
};

// সার্ভার থেকে প্রযুক্তির তথ্য
let remoteConfig = {};

async function loadTechnologyUpdates() {
  try {
    const updateRef = ref(database, "system/technology");

    const snapshot = await get(updateRef);

    if (snapshot.exists()) {
      remoteConfig = snapshot.val();

      console.log("AYNA technology update loaded.");

      applyRemoteFeatures(remoteConfig.features || {});
    } else {
      console.log("No remote update available.");
    }

  } catch (error) {
    console.error("Technology update error:", error);
  }
}

// সার্ভারের অনুমোদিত ফিচার সেটিং প্রয়োগ
function applyRemoteFeatures(remoteFeatures) {
  Object.keys(remoteFeatures).forEach(feature => {
    if (Object.prototype.hasOwnProperty.call(FEATURES, feature)) {
      FEATURES[feature] = remoteFeatures[feature] === true;
    }
  });

  window.dispatchEvent(
    new CustomEvent("ayna:features-updated", {
      detail: { ...FEATURES }
    })
  );
}

// লাইভ আপডেট পর্যবেক্ষণ
function listenForTechnologyUpdates() {
  const updateRef = ref(database, "system/technology");

  onValue(updateRef, snapshot => {
    if (snapshot.exists()) {
      remoteConfig = snapshot.val();
      applyRemoteFeatures(remoteConfig.features || {});
    }
  });
}

// ফিচার চালু আছে কি না পরীক্ষা
function isFeatureEnabled(featureName) {
  return FEATURES[featureName] === true;
}

// প্রযুক্তির সংস্করণ
function getTechnologyVersion() {
  return {
    app: AYNA_TECH.name,
    version: AYNA_TECH.version,
    engine: AYNA_TECH.engine,
    status: AYNA_TECH.status
  };
}

// আপডেট পরীক্ষা শুরু
async function initializeTechnologyEngine() {
  console.log("AYNA TECHNOLOGY ENGINE starting...");

  await loadTechnologyUpdates();
  listenForTechnologyUpdates();

  console.log("AYNA BOOK technology engine ready.");
}

// অ্যাপ চালু হলে ইঞ্জিন শুরু
initializeTechnologyEngine();

// অন্যান্য ফাইলে ব্যবহারের জন্য Export
export {
  AYNA_TECH,
  FEATURES,
  isFeatureEnabled,
  getTechnologyVersion,
  loadTechnologyUpdates,
  initializeTechnologyEngine
};
