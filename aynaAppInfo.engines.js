
/* =========================================================
   AYNA BOOK — ENGINE INFORMATION REGISTRY
   File: aynaAppInfo.engines.js
   Version: 1.0.0
   Firebase SDK: 13.5.0

   Purpose:
   - All engine information
   - Engine descriptions
   - Version management
   - Engine registration
   - Engine status reporting
   - Application engine overview

   IMPORTANT:
   This file describes and registers engines.
   It does not automatically load or execute them.
========================================================= */

const APP_INFO = Object.freeze({
  name: "AYNA BOOK",
  slogan: "MY WORLD. MY STORY. MY AYNA BOOK.",
  tagline: "Connect. Create. Share. Protect.",
  version: "1.0.0",
  platform: "Web and Mobile",
  firebaseVersion: "13.5.0",
  technology: "Firebase ES Modules",
  theme: "24K Black and Gold",
  developer: "AYNA BOOK Development Team"
});

/* =========================================================
   1. ENGINE CATALOG
========================================================= */

const ENGINE_CATALOG = Object.freeze({

  core: {
    name: "Core Engine",
    file: "core-engine.js",
    version: "1.0.0",
    category: "System",
    description: "মূল অ্যাপ্লিকেশন পরিচালনা, ইভেন্ট ও কেন্দ্রীয় ব্যবস্থাপনা।"
  },

  auth: {
    name: "Authentication Engine",
    file: "auth-engine.js",
    version: "1.0.0",
    category: "Security",
    description: "নিবন্ধন, লগইন, লগআউট এবং ব্যবহারকারীর পরিচয় যাচাই।"
  },

  user: {
    name: "User Engine",
    file: "user-engine.js",
    version: "1.0.0",
    category: "Account",
    description: "প্রোফাইল, AYNA ID এবং ব্যবহারকারীর তথ্য পরিচালনা।"
  },

  database: {
    name: "Database Engine",
    file: "database-engine.js",
    version: "1.0.0",
    category: "Database",
    description: "Firebase Realtime Database-এর তথ্য আদান-প্রদান।"
  },

  post: {
    name: "Post Engine",
    file: "post-engine.js",
    version: "1.0.0",
    category: "Social",
    description: "পোস্ট তৈরি, সম্পাদনা, মুছে ফেলা ও প্রকাশ।"
  },

  image: {
    name: "Image Engine",
    file: "image-engine.js",
    version: "1.0.0",
    category: "Media",
    description: "ছবি যাচাই, প্রিভিউ এবং Firebase Storage-এ আপলোড।"
  },

  video: {
    name: "Video Engine",
    file: "video-engine.js",
    version: "1.0.0",
    category: "Media",
    description: "ভিডিও ফাইল, ক্যামেরা এবং ভিডিও আপলোড ব্যবস্থাপনা।"
  },

  sound: {
    name: "Sound Engine",
    file: "sound-engine.js",
    version: "1.0.0",
    category: "Audio",
    description: "অডিও প্লেব্যাক, রেকর্ডিং ও সাউন্ড নিয়ন্ত্রণ।"
  },

  security: {
    name: "Security Engine",
    file: "security-engine.js",
    version: "1.0.0",
    category: "Security",
    description: "ইনপুট যাচাই, মালিকানা পরীক্ষা ও নিরাপত্তা সহায়তা।"
  },

  rateLimit: {
    name: "Rate Limit Engine",
    file: "rate-limit-engine.js",
    version: "1.0.0",
    category: "Security",
    description: "নির্দিষ্ট সময়ে অতিরিক্ত অনুরোধ সীমিত করা।"
  },

  auditLog: {
    name: "Audit Log Engine",
    file: "audit-log-engine.js",
    version: "1.0.0",
    category: "Monitoring",
    description: "গুরুত্বপূর্ণ অ্যাকাউন্ট ও সিস্টেম কার্যক্রমের লগ।"
  },

  feed: {
    name: "Feed Engine",
    file: "feed-engine.js",
    version: "1.0.0",
    category: "Social",
    description: "ব্যবহারকারীর নিউজ ফিড প্রদর্শন।"
  },

  friend: {
    name: "Friend Engine",
    file: "friend-engine.js",
    version: "1.0.0",
    category: "Social",
    description: "বন্ধুত্বের অনুরোধ, গ্রহণ, প্রত্যাখ্যান ও তালিকা।"
  },

  story: {
    name: "Story Engine",
    file: "story-engine.js",
    version: "1.0.0",
    category: "Social",
    description: "সময়-সীমাবদ্ধ স্টোরি তৈরি ও প্রদর্শন।"
  },

  comment: {
    name: "Comment Engine",
    file: "comment-engine.js",
    version: "1.0.0",
    category: "Social",
    description: "পোস্টে মন্তব্য তৈরি ও পরিচালনা।"
  },

  like: {
    name: "Like Engine",
    file: "like-engine.js",
    version: "1.0.0",
    category: "Social",
    description: "পোস্টে প্রতিক্রিয়া ও লাইক ব্যবস্থাপনা।"
  },

  share: {
    name: "Share Engine",
    file: "share-engine.js",
    version: "1.0.0",
    category: "Social",
    description: "পোস্ট শেয়ার করার ব্যবস্থা।"
  },

  notification: {
    name: "Notification Engine",
    file: "notification-engine.js",
    version: "1.0.0",
    category: "Communication",
    description: "ব্যবহারকারীর নোটিফিকেশন দেখা ও পড়ার অবস্থা।"
  },

  distribution: {
    name: "Distribution Engine",
    file: "distribution-engine.js",
    version: "1.0.0",
    category: "Backend",
    description: "অনুমোদিত পোস্ট বিতরণের অনুরোধ পরিচালনা।"
  },

  backup: {
    name: "Backup Engine",
    file: "backup-engine.js",
    version: "1.0.0",
    category: "Storage",
    description: "ব্যাকআপ কার্যক্রমের ব্যবস্থাপনা।"
  },

  monitoring: {
    name: "Monitoring Engine",
    file: "monitoring-engine.js",
    version: "1.0.0",
    category: "System",
    description: "সিস্টেমের অবস্থা ও কার্যক্রম পর্যবেক্ষণ।"
  },

  qrScanner: {
    name: "QR Scanner Engine",
    file: "qr-scanner-engine.js",
    version: "1.0.0",
    category: "Utility",
    description: "QR কোড স্ক্যান ও তথ্য শনাক্তকরণ।"
  },

  background: {
    name: "Background Engine",
    file: "background-engine.js",
    version: "1.0.0",
    category: "System",
    description: "ব্যাকগ্রাউন্ড কাজ ও সহায়ক কার্যক্রম।"
  },

  swipe: {
    name: "AYNA Swipe Engine",
    file: "ayna-swipe-engine.js",
    version: "1.0.0",
    category: "Navigation",
    description: "মোবাইল ও টাচ স্ক্রিনে Swipe Navigation।"
  },

  quantum: {
    name: "AYNA Quantum Engine",
    file: "ayna-quantum-engine.js",
    version: "1.0.0",
    category: "Advanced",
    description: "ভবিষ্যৎ উন্নত কম্পিউটিং ফিচারের পরীক্ষামূলক মডিউল।"
  },

  speedBooster: {
    name: "Speed Booster Engine",
    file: "speed-booster-engine.js",
    version: "1.0.0",
    category: "Performance",
    description: "লোডিং ও পারফরম্যান্স উন্নয়নের সহায়ক মডিউল।"
  }

});

/* =========================================================
   2. ENGINE REGISTRY
========================================================= */

const registeredEngines = new Map();

/* =========================================================
   3. REGISTER ENGINE
========================================================= */

export function registerEngine(
  engineId,
  engineInstance
) {

  if (!ENGINE_CATALOG[engineId]) {
    throw new Error(
      `[AYNA] Unknown engine: ${engineId}`
    );
  }

  if (!engineInstance) {
    throw new Error(
      `[AYNA] Invalid engine instance: ${engineId}`
    );
  }

  registeredEngines.set(
    engineId,
    {
      instance: engineInstance,
      registeredAt: Date.now()
    }
  );

  return {
    success: true,
    engineId,
    name: ENGINE_CATALOG[engineId].name
  };
}

/* =========================================================
   4. UNREGISTER ENGINE
========================================================= */

export function unregisterEngine(engineId) {

  return registeredEngines.delete(engineId);

}

/* =========================================================
   5. GET ENGINE INFORMATION
========================================================= */

export function getEngineInfo(engineId) {

  const info = ENGINE_CATALOG[engineId];

  if (!info) return null;

  return {
    ...info,
    registered: registeredEngines.has(engineId)
  };
}

/* =========================================================
   6. GET ALL ENGINES
========================================================= */

export function getAllEngines() {

  return Object.entries(ENGINE_CATALOG).map(
    ([id, info]) => ({
      id,
      ...info,
      registered: registeredEngines.has(id)
    })
  );

}

/* =========================================================
   7. GET REGISTERED ENGINES
========================================================= */

export function getRegisteredEngines() {

  return Array.from(
    registeredEngines.entries()
  ).map(([id, value]) => ({
    id,
    name: ENGINE_CATALOG[id].name,
    registeredAt: value.registeredAt
  }));

}

/* =========================================================
   8. GET ENGINE INSTANCE
========================================================= */

export function getEngine(engineId) {

  return registeredEngines.get(
    engineId
  )?.instance || null;

}

/* =========================================================
   9. ENGINE SUMMARY
========================================================= */

export function getEngineSummary() {

  const total = Object.keys(
    ENGINE_CATALOG
  ).length;

  const registered = registeredEngines.size;

  return Object.freeze({
    total,
    registered,
    notRegistered: total - registered,
    registrationComplete: total === registered
  });

}

/* =========================================================
   10. APPLICATION INFORMATION
========================================================= */

export function getAynaAppInfo() {

  return Object.freeze({
    ...APP_INFO,
    engineSummary: getEngineSummary(),
    engines: getAllEngines()
  });

}

/* =========================================================
   11. HEALTH CHECK
========================================================= */

export function getEngineHealth() {

  return Object.entries(
    ENGINE_CATALOG
  ).map(([id, info]) => {

    const registered =
      registeredEngines.has(id);

    return {
      id,
      name: info.name,
      status: registered
        ? "registered"
        : "not-registered"
    };

  });

}

/* =========================================================
   12. DEFAULT EXPORT
========================================================= */

export default Object.freeze({
  APP_INFO,
  ENGINE_CATALOG,
  registerEngine,
  unregisterEngine,
  getEngineInfo,
  getAllEngines,
  getRegisteredEngines,
  getEngine,
  getEngineSummary,
  getAynaAppInfo,
  getEngineHealth
});

/* =========================================================
   END — AYNA ENGINE INFORMATION REGISTRY
========================================================= */
