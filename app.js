
/* =========================================================
   AYNA BOOK — MAIN APPLICATION ENGINE
   Version: 2.0.0
   Firebase SDK: 13.5.0

   Integrated:
   1. Firebase
   2. Core Engine
   3. Auth Engine
   4. User Engine
   5. Database Engine
   6. Post Engine

   File: app.js
========================================================= */

/* =========================================================
   1. FIREBASE IMPORTS
========================================================= */

import {
  app,
  auth,
  database,
  storage,
  authReady
} from './firebase.js';

/* =========================================================
   2. ENGINE IMPORTS
========================================================= */

import {
  createAynaCore
} from './core-engine.js';

import {
  createAynaAuthEngine
} from './auth-engine.js';

import {
  createAynaUserEngine
} from './user-engine.js';

import {
  createAynaDatabaseEngine
} from './database-engine.js';

import {
  createAynaPostEngine
} from './post-engine.js';

/* =========================================================
   3. FIREBASE VALIDATION
========================================================= */

if (!app) {
  throw new Error('[AYNA] Firebase App is missing.');
}

if (!auth) {
  throw new Error('[AYNA] Firebase Auth is missing.');
}

if (!database) {
  throw new Error('[AYNA] Firebase Database is missing.');
}

if (!storage) {
  throw new Error('[AYNA] Firebase Storage is missing.');
}

/* =========================================================
   4. APPLICATION CONFIGURATION
========================================================= */

export const AYNA_APP_VERSION = '2.0.0';

const startupState = {
  started: false,
  error: null,
  startedAt: null
};

/* =========================================================
   5. AUTH ENGINE
========================================================= */

export const aynaAuth = createAynaAuthEngine({
  auth,
  rememberUser: true,
  language: 'bn'
});

/* =========================================================
   6. CORE ENGINE
========================================================= */

export const aynaCore = createAynaCore({
  auth: aynaAuth.adapter,

  navigatorRef:
    typeof navigator !== 'undefined'
      ? navigator
      : null,

  eventTarget:
    typeof window !== 'undefined'
      ? window
      : null,

  onStateChange(state) {
    if (typeof document !== 'undefined') {
      document.documentElement.dataset.aynaPhase =
        state.phase;
    }
  }
});

/* =========================================================
   7. USER ENGINE
========================================================= */

export const aynaUser = createAynaUserEngine({
  auth,
  database,
  aynaAuth,
  aynaCore
});

/* =========================================================
   8. DATABASE ENGINE
========================================================= */

export const aynaDatabase = createAynaDatabaseEngine({
  auth,
  database,
  aynaAuth,
  aynaCore
});

/* =========================================================
   9. POST ENGINE
========================================================= */

export const aynaPost = createAynaPostEngine({
  auth,
  database,
  aynaAuth,
  aynaUser,
  aynaDatabase,
  aynaCore
});

/* =========================================================
   10. ENGINE REGISTRY
========================================================= */

export const aynaEngines = Object.freeze({
  core: aynaCore,
  auth: aynaAuth,
  user: aynaUser,
  database: aynaDatabase,
  post: aynaPost
});

/* =========================================================
   11. APPLICATION INFORMATION
========================================================= */

export const aynaAppInfo = Object.freeze({
  name: 'AYNA BOOK',
  version: AYNA_APP_VERSION,
  firebaseVersion: '13.5.0',

  engines: Object.freeze([
    'core',
    'auth',
    'user',
    'database',
    'post'
  ]),

  platform: 'web',
  design: 'black-gold',
  dataModel: 'firebase-realtime-database'
});

/* =========================================================
   12. CORE STARTUP
========================================================= */

async function startCore() {
  if (typeof aynaCore.start === 'function') {
    return await aynaCore.start();
  }

  if (typeof aynaCore.initialize === 'function') {
    return await aynaCore.initialize();
  }

  throw new Error(
    '[AYNA] Core Engine has no start method.'
  );
}

/* =========================================================
   13. ENGINE VALIDATION
========================================================= */

function validateEngines() {
  const required = [
    'core',
    'auth',
    'user',
    'database',
    'post'
  ];

  for (const name of required) {
    const engine = aynaEngines[name];

    if (!engine || typeof engine !== 'object') {
      throw new Error(
        `[AYNA] ${name} engine is unavailable.`
      );
    }
  }

  const requiredMethods = {
    auth: [
      'initialize',
      'register',
      'login',
      'logout',
      'getCurrentUser'
    ],

    user: [
      'createProfile',
      'getProfile',
      'ensureProfile'
    ],

    database: [
      'readMyProfile',
      'readPosts',
      'readPost'
    ],

    post: [
      'createPost',
      'getFeed',
      'editPost',
      'deletePost'
    ]
  };

  for (const [engineName, methods] of
    Object.entries(requiredMethods)) {

    for (const method of methods) {
      if (typeof aynaEngines[engineName][method] !== 'function') {
        throw new Error(
          `[AYNA] Missing method: ${engineName}.${method}`
        );
      }
    }
  }

  return true;
}

/* =========================================================
   14. APPLICATION INITIALIZATION
========================================================= */

export const aynaReady = (async () => {
  try {
    console.info('[AYNA] Starting AYNA BOOK...');

    /* Firebase session persistence */
    await authReady;

    console.info('[AYNA] Firebase ready.');

    /* Validate engine objects and methods */
    validateEngines();

    console.info('[AYNA] Engine validation successful.');

    /* Initialize Authentication */
    await aynaAuth.initialize();

    console.info('[AYNA] Authentication initialized.');

    /* Start Core */
    await startCore();

    console.info('[AYNA] Core Engine started.');

    startupState.started = true;
    startupState.startedAt = Date.now();
    startupState.error = null;

    if (typeof document !== 'undefined') {
      document.documentElement.dataset.aynaStatus = 'ready';
    }

    console.info('[AYNA] AYNA BOOK READY.');

    return Object.freeze({
      success: true,
      version: AYNA_APP_VERSION,
      startedAt: startupState.startedAt,
      engines: aynaEngines
    });

  } catch (error) {
    startupState.started = false;
    startupState.error = error;

    if (typeof document !== 'undefined') {
      document.documentElement.dataset.aynaStatus = 'error';
    }

    console.error(
      '[AYNA] APPLICATION STARTUP FAILED:',
      error
    );

    throw error;
  }
})();

/* =========================================================
   15. APPLICATION STATUS
========================================================= */

export function getAynaAppStatus() {
  const coreState = aynaCore.getState?.() || null;

  return Object.freeze({
    name: 'AYNA BOOK',
    version: AYNA_APP_VERSION,

    ready: startupState.started,

    authenticated: Boolean(auth.currentUser),

    uid: auth.currentUser?.uid || null,

    emailVerified:
      Boolean(auth.currentUser?.emailVerified),

    corePhase: coreState?.phase || 'unknown',

    online:
      coreState?.online ?? null,

    lowData:
      coreState?.lowData ?? false,

    startedAt: startupState.startedAt,

    error:
      startupState.error?.message || null
  });
}

/* =========================================================
   16. SAFE LOGOUT
========================================================= */

export async function aynaLogout() {
  await aynaReady;

  return await aynaAuth.logout();
}

/* =========================================================
   17. CURRENT USER
========================================================= */

export async function getAynaCurrentUser() {
  await aynaReady;

  return aynaAuth.getCurrentUser();
}

/* =========================================================
   18. CURRENT PROFILE
========================================================= */

export async function getAynaCurrentProfile() {
  await aynaReady;

  const user = auth.currentUser;

  if (!user) {
    return null;
  }

  return await aynaUser.getProfile();
}

/* =========================================================
   19. NETWORK API
========================================================= */

export function getAynaNetworkStatus() {
  return aynaCore.refreshNetwork();
}

/* =========================================================
   20. PUBLIC APPLICATION API
========================================================= */

export const AYNA = Object.freeze({
  app,
  auth,
  database,
  storage,

  core: aynaCore,
  authEngine: aynaAuth,
  user: aynaUser,
  databaseEngine: aynaDatabase,
  post: aynaPost,

  engines: aynaEngines,
  info: aynaAppInfo,

  ready: aynaReady,

  status: getAynaAppStatus,
  logout: aynaLogout,

  getCurrentUser: getAynaCurrentUser,
  getCurrentProfile: getAynaCurrentProfile,

  getNetworkStatus: getAynaNetworkStatus
});

/* =========================================================
   21. BROWSER API
========================================================= */

if (typeof window !== 'undefined') {
  window.AYNA = AYNA;

  window.AYNA_NETWORK = Object.freeze({
    refresh: getAynaNetworkStatus,
    getStatus: getAynaAppStatus
  });
}

/* =========================================================
   22. STARTUP ERROR HANDLING
========================================================= */

aynaReady.catch(error => {
  console.error(
    '[AYNA] Startup could not complete:',
    error?.message || error
  );
});

/* =========================================================
   END — AYNA BOOK MAIN APPLICATION ENGINE
========================================================= */
