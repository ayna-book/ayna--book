
/* =========================================================
   AYNA BOOK — MAIN APPLICATION ENGINE
   Version: 0.5.0
   Firebase SDK: 13.5.0

   Integrated Engines:
   1. Core Engine
   2. Auth Engine
   3. User Engine
   4. Database Engine
   5. Post Engine

   File: app.js
========================================================= */

/* =========================================================
   1. FIREBASE CONNECTION
========================================================= */

import {
  app,
  auth,
  database,
  storage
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
  throw new Error(
    '[AYNA] Firebase App is missing.'
  );
}

if (!auth) {
  throw new Error(
    '[AYNA] Firebase Authentication is missing.'
  );
}

if (!database) {
  throw new Error(
    '[AYNA] Firebase Realtime Database is missing.'
  );
}

/* =========================================================
   4. GLOBAL APPLICATION STATUS
========================================================= */

const AYNA_APP_VERSION = '0.5.0';

let startupError = null;

/* =========================================================
   5. AUTH ENGINE
========================================================= */

export const aynaAuth =
  createAynaAuthEngine({
    auth,

    rememberUser: true,

    language: 'en'
  });

/* =========================================================
   6. CORE ENGINE
========================================================= */

export const aynaCore =
  createAynaCore({
    auth: aynaAuth.adapter,

    navigatorRef:
      typeof navigator !== 'undefined'
        ? navigator
        : null,

    eventTarget:
      typeof window !== 'undefined'
        ? window
        : null
  });

/* =========================================================
   7. USER ENGINE
========================================================= */

export const aynaUser =
  createAynaUserEngine({
    auth,

    database,

    aynaAuth,

    aynaCore
  });

/* =========================================================
   8. DATABASE ENGINE
========================================================= */

export const aynaDatabase =
  createAynaDatabaseEngine({
    auth,

    database,

    aynaAuth,

    aynaCore
  });

/* =========================================================
   9. POST ENGINE
========================================================= */

export const aynaPost =
  createAynaPostEngine({
    auth,

    database,

    aynaAuth,

    aynaUser,

    aynaDatabase,

    aynaCore
  });

/* =========================================================
   10. APPLICATION INFORMATION
========================================================= */

export const aynaAppInfo =
  Object.freeze({
    name: 'AYNA BOOK',

    version: AYNA_APP_VERSION,

    firebaseVersion: '13.5.0',

    engines: [
      'core',
      'auth',
      'user',
      'database',
      'post'
    ]
  });

/* =========================================================
   11. START CORE ENGINE
========================================================= */

async function startCoreEngine() {
  if (
    typeof aynaCore.start === 'function'
  ) {
    await aynaCore.start();
    return;
  }

  if (
    typeof aynaCore.initialize === 'function'
  ) {
    await aynaCore.initialize();
  }
}

/* =========================================================
   12. APPLICATION INITIALIZATION
========================================================= */

export const aynaReady = (async () => {

  try {

    console.info(
      '[AYNA] Application initialization started.'
    );

    /* AUTH INITIALIZATION */

    await aynaAuth.initialize();

    console.info(
      '[AYNA] Authentication ready.'
    );

    /* CORE INITIALIZATION */

    await startCoreEngine();

    console.info(
      '[AYNA] Core Engine ready.'
    );

    /* ENGINE REGISTRATION CHECK */

    const engines = {
      core: aynaCore,
      auth: aynaAuth,
      user: aynaUser,
      database: aynaDatabase,
      post: aynaPost
    };

    for (const [name, engine] of Object.entries(engines)) {

      if (!engine) {
        throw new Error(
          `Engine initialization failed: ${name}`
        );
      }

      console.info(
        `[AYNA] ${name.toUpperCase()} ENGINE READY`
      );
    }

    /* APPLICATION READY */

    if (
      typeof document !== 'undefined'
    ) {
      document.documentElement.dataset.aynaStatus =
        'ready';
    }

    console.info(
      '[AYNA] ALL ENGINES READY.'
    );

    return Object.freeze({
      success: true,
      version: AYNA_APP_VERSION,
      engines
    });

  } catch (error) {

    startupError = error;

    console.error(
      '[AYNA] APPLICATION STARTUP FAILED:',
      error
    );

    if (
      typeof document !== 'undefined'
    ) {
      document.documentElement.dataset.aynaStatus =
        'error';
    }

    throw error;
  }

})();

/* =========================================================
   13. APPLICATION STATUS
========================================================= */

export function getAynaAppStatus() {

  return Object.freeze({

    name: 'AYNA BOOK',

    version: AYNA_APP_VERSION,

    ready:
      typeof document !== 'undefined'
        ? document.documentElement.dataset.aynaStatus === 'ready'
        : false,

    authenticated:
      Boolean(auth.currentUser),

    uid:
      auth.currentUser?.uid || null,

    error:
      startupError?.message || null

  });
}

/* =========================================================
   14. SAFE LOGOUT
========================================================= */

export async function aynaLogout() {

  await aynaReady;

  return aynaAuth.logout();

}

/* =========================================================
   15. PUBLIC APPLICATION API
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

  info: aynaAppInfo,

  ready: aynaReady,

  status: getAynaAppStatus,

  logout: aynaLogout

});

/* =========================================================
   16. OPTIONAL BROWSER ACCESS
========================================================= */

if (typeof window !== 'undefined') {

  window.AYNA = AYNA;

}

/* =========================================================
   END — AYNA BOOK MAIN APPLICATION
========================================================= */
