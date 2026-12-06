
/* ============================================================
   AYNA BOOK ★
   FILE #24: qr-global-integration.js

   COMPLETE QR INTEGRATION SYSTEM

   QR Generator
   QR Scanner
   Firebase Public Profile Verification
   Profile Sharing
   Secure Profile URL Validation

   Firebase SDK: 10.12.2
   ============================================================ */

import {
  verifyPublicProfile,
  verifyQRProfileURL,
  createPublicProfileURL
} from "./qr-profile-verification.js";


const AYNA_QR_INTEGRATION_CONFIG = {
  appName: "AYNA BOOK",

  version: "1.0.0",

  profilePage: "./public-profile.html",

  qrElement: "qrDisplay",

  scannerElement: "qrReader",

  statusElement: "qrIntegrationStatus",

  maxUIDLength: 128
};


const AYNA_QR_INTEGRATION_STATE = {
  initialized: false,

  scannerActive: false,

  currentUID: null,

  currentProfileURL: null,

  scannedURL: null,

  verifiedProfile: null,

  lastError: null,

  lastAction: null
};


/* ------------------------------------------------------------
   1. BASIC HELPERS
------------------------------------------------------------ */

function getElement(id) {
  return document.getElementById(id);
}


function setStatus(message, elementId) {
  const target = getElement(
    elementId || AYNA_QR_INTEGRATION_CONFIG.statusElement
  );

  if (target) {
    target.textContent = message;
  }

  console.log("[AYNA QR INTEGRATION]", message);
}


function setError(error) {
  const message =
    error?.message || String(error || "Unknown error");

  AYNA_QR_INTEGRATION_STATE.lastError = message;

  setStatus("সমস্যা: " + message);

  return message;
}


function clearError() {
  AYNA_QR_INTEGRATION_STATE.lastError = null;
}


/* ------------------------------------------------------------
   2. QR MODULE AVAILABILITY
------------------------------------------------------------ */

function getQRModule() {
  const module = window.AYNA_QR;

  if (!module) {
    throw new Error(
      "qr-global.js এখনো লোড হয়নি।"
    );
  }

  return module;
}


function checkQRModule() {
  const module = window.AYNA_QR;

  return Boolean(
    module &&
    typeof module.generateProfileQR === "function" &&
    typeof module.startScanner === "function" &&
    typeof module.stopScanner === "function" &&
    typeof module.copyProfileLink === "function" &&
    typeof module.shareProfileLink === "function"
  );
}


/* ------------------------------------------------------------
   3. PROFILE URL CREATION
------------------------------------------------------------ */

function createProfileLink(uid) {
  try {
    const url = createPublicProfileURL(uid);

    AYNA_QR_INTEGRATION_STATE.currentUID = uid;

    AYNA_QR_INTEGRATION_STATE.currentProfileURL = url;

    clearError();

    return url;

  } catch (error) {
    setError(error);
    throw error;
  }
}


/* ------------------------------------------------------------
   4. GENERATE PROFILE QR
------------------------------------------------------------ */

async function generateAccountQR(uid, targetElement) {
  try {
    const qr = getQRModule();

    const userUID =
      uid || qr.state.currentUser?.uid;

    if (!userUID) {
      throw new Error(
        "QR তৈরি করতে প্রথমে লগইন করুন।"
      );
    }

    const target =
      targetElement ||
      AYNA_QR_INTEGRATION_CONFIG.qrElement;

    const profileURL = createProfileLink(userUID);

    await qr.generateProfileQR(target, userUID);

    AYNA_QR_INTEGRATION_STATE.lastAction =
      "generate-qr";

    setStatus(
      "QR তৈরি হয়েছে। তবে প্রোফাইল প্রকাশিত কি না আলাদাভাবে যাচাই করতে হবে।"
    );

    return {
      success: true,
      uid: userUID,
      profileURL
    };

  } catch (error) {
    setError(error);
    throw error;
  }
}


/* ------------------------------------------------------------
   5. DOWNLOAD PROFILE QR
------------------------------------------------------------ */

async function downloadAccountQR(targetElement) {
  try {
    const qr = getQRModule();

    await qr.downloadProfileQR(
      targetElement ||
      AYNA_QR_INTEGRATION_CONFIG.qrElement
    );

    AYNA_QR_INTEGRATION_STATE.lastAction =
      "download-qr";

    setStatus("QR কোড ডাউনলোড করা হয়েছে।");

    return true;

  } catch (error) {
    setError(error);
    throw error;
  }
}


/* ------------------------------------------------------------
   6. COPY PROFILE LINK
------------------------------------------------------------ */

async function copyAccountLink(uid) {
  try {
    const qr = getQRModule();

    const userUID =
      uid || qr.state.currentUser?.uid;

    if (!userUID) {
      throw new Error("লগইন প্রয়োজন।");
    }

    const url = await qr.copyProfileLink(userUID);

    AYNA_QR_INTEGRATION_STATE.currentProfileURL = url;

    AYNA_QR_INTEGRATION_STATE.lastAction =
      "copy-link";

    setStatus("Public Profile Link কপি হয়েছে।");

    return url;

  } catch (error) {
    setError(error);
    throw error;
  }
}


/* ------------------------------------------------------------
   7. SHARE PROFILE LINK
------------------------------------------------------------ */

async function shareAccountLink(uid) {
  try {
    const qr = getQRModule();

    const userUID =
      uid || qr.state.currentUser?.uid;

    if (!userUID) {
      throw new Error("লগইন প্রয়োজন।");
    }

    const url = await qr.shareProfileLink(userUID);

    AYNA_QR_INTEGRATION_STATE.currentProfileURL = url;

    AYNA_QR_INTEGRATION_STATE.lastAction =
      "share-link";

    setStatus("Share প্রক্রিয়া সম্পন্ন হয়েছে।");

    return url;

  } catch (error) {
    if (error?.name !== "AbortError") {
      setError(error);
    }

    throw error;
  }
}


/* ------------------------------------------------------------
   8. VERIFY PROFILE BY UID
------------------------------------------------------------ */

async function verifyProfileByUID(uid) {
  try {
    setStatus("Firebase Public Profile যাচাই হচ্ছে...");

    const result = await verifyPublicProfile(uid);

    AYNA_QR_INTEGRATION_STATE.currentUID =
      result.uid;

    AYNA_QR_INTEGRATION_STATE.verifiedProfile =
      result.profile;

    AYNA_QR_INTEGRATION_STATE.currentProfileURL =
      result.profileURL;

    AYNA_QR_INTEGRATION_STATE.lastAction =
      "verify-profile";

    clearError();

    setStatus(
      "Public Profile যাচাই সফল: " +
      result.profile.displayName
    );

    return result;

  } catch (error) {
    setError(error);
    throw error;
  }
}


/* ------------------------------------------------------------
   9. VERIFY SCANNED QR URL
------------------------------------------------------------ */

async function verifyScannedQR(rawURL) {
  try {
    if (!rawURL) {
      throw new Error("QR URL পাওয়া যায়নি।");
    }

    setStatus("স্ক্যান করা QR যাচাই হচ্ছে...");

    const result = await verifyQRProfileURL(rawURL);

    AYNA_QR_INTEGRATION_STATE.scannedURL =
      result.profileURL;

    AYNA_QR_INTEGRATION_STATE.currentUID =
      result.uid;

    AYNA_QR_INTEGRATION_STATE.verifiedProfile =
      result.profile;

    AYNA_QR_INTEGRATION_STATE.lastAction =
      "verify-scanned-qr";

    clearError();

    setStatus(
      "QR ও Public Profile যাচাই সফল: " +
      result.profile.displayName
    );

    return result;

  } catch (error) {
    AYNA_QR_INTEGRATION_STATE.scannedURL = null;

    AYNA_QR_INTEGRATION_STATE.verifiedProfile = null;

    setError(error);

    throw error;
  }
}


/* ------------------------------------------------------------
   10. START GLOBAL SCANNER
------------------------------------------------------------ */

async function startAccountQRScanner(
  targetElement,
  callbacks = {}
) {
  try {
    const qr = getQRModule();

    const target =
      targetElement ||
      AYNA_QR_INTEGRATION_CONFIG.scannerElement;

    await qr.startScanner(
      target,

      async scanResult => {
        try {
          AYNA_QR_INTEGRATION_STATE.scannerActive =
            false;

          const verified = await verifyScannedQR(
            scanResult.url
          );

          const result = {
            success: true,

            uid: verified.uid,

            profile: verified.profile,

            profileURL: verified.profileURL
          };

          if (typeof callbacks.onVerified === "function") {
            callbacks.onVerified(result);
          }

          window.dispatchEvent(
            new CustomEvent("ayna:qr-profile-verified", {
              detail: result
            })
          );

        } catch (error) {

          if (typeof callbacks.onError === "function") {
            callbacks.onError(error);
          }

        }
      },

      error => {

        if (typeof callbacks.onScanError === "function") {
          callbacks.onScanError(error);
        }

      }
    );

    AYNA_QR_INTEGRATION_STATE.scannerActive = true;

    AYNA_QR_INTEGRATION_STATE.lastAction =
      "start-scanner";

    setStatus("QR Scanner চালু হয়েছে।");

    return true;

  } catch (error) {
    setError(error);
    throw error;
  }
}


/* ------------------------------------------------------------
   11. STOP GLOBAL SCANNER
------------------------------------------------------------ */

async function stopAccountQRScanner() {
  try {
    const qr = getQRModule();

    await qr.stopScanner();

    AYNA_QR_INTEGRATION_STATE.scannerActive = false;

    AYNA_QR_INTEGRATION_STATE.lastAction =
      "stop-scanner";

    setStatus("QR Scanner বন্ধ হয়েছে।");

    return true;

  } catch (error) {
    setError(error);
    throw error;
  }
}


/* ------------------------------------------------------------
   12. OPEN VERIFIED PUBLIC PROFILE
------------------------------------------------------------ */

async function openVerifiedAccount(uid) {
  try {
    const result = await verifyProfileByUID(uid);

    if (!result.valid) {
      throw new Error("প্রোফাইল যাচাই হয়নি।");
    }

    window.location.assign(result.profileURL);

    return true;

  } catch (error) {
    setError(error);
    throw error;
  }
}


/* ------------------------------------------------------------
   13. OPEN LAST SCANNED PROFILE
------------------------------------------------------------ */

async function openLastScannedProfile() {
  const uid =
    AYNA_QR_INTEGRATION_STATE.currentUID;

  if (!uid || !AYNA_QR_INTEGRATION_STATE.verifiedProfile) {
    throw new Error(
      "প্রথমে একটি Public Profile QR স্ক্যান ও যাচাই করুন।"
    );
  }

  return openVerifiedAccount(uid);
}


/* ------------------------------------------------------------
   14. AUTH STATE
------------------------------------------------------------ */

function getCurrentAccount() {
  const qr = window.AYNA_QR;

  return qr?.state?.currentUser || null;
}


/* ------------------------------------------------------------
   15. INTEGRATION STATUS
------------------------------------------------------------ */

function getIntegrationStatus() {
  return {
    initialized:
      AYNA_QR_INTEGRATION_STATE.initialized,

    qrModuleAvailable:
      checkQRModule(),

    authenticated:
      Boolean(getCurrentAccount()),

    scannerActive:
      AYNA_QR_INTEGRATION_STATE.scannerActive,

    currentUID:
      AYNA_QR_INTEGRATION_STATE.currentUID,

    currentProfileURL:
      AYNA_QR_INTEGRATION_STATE.currentProfileURL,

    profileVerified:
      Boolean(
        AYNA_QR_INTEGRATION_STATE.verifiedProfile
      ),

    lastAction:
      AYNA_QR_INTEGRATION_STATE.lastAction,

    lastError:
      AYNA_QR_INTEGRATION_STATE.lastError
  };
}


/* ------------------------------------------------------------
   16. INITIALIZE
------------------------------------------------------------ */

function initializeQRIntegration() {
  if (AYNA_QR_INTEGRATION_STATE.initialized) {
    return true;
  }

  AYNA_QR_INTEGRATION_STATE.initialized = true;

  window.dispatchEvent(
    new CustomEvent("ayna:qr-integration-ready", {
      detail: {
        version: AYNA_QR_INTEGRATION_CONFIG.version
      }
    })
  );

  console.log(
    "AYNA BOOK QR Integration Initialized"
  );

  return true;
}


/* ------------------------------------------------------------
   17. PUBLIC GLOBAL API
------------------------------------------------------------ */

window.AYNA_QR_INTEGRATION = {

  config: AYNA_QR_INTEGRATION_CONFIG,

  state: AYNA_QR_INTEGRATION_STATE,

  createProfileLink,

  generateQR: generateAccountQR,

  downloadQR: downloadAccountQR,

  copyLink: copyAccountLink,

  shareLink: shareAccountLink,

  verifyProfile: verifyProfileByUID,

  verifyScannedQR,

  startScanner: startAccountQRScanner,

  stopScanner: stopAccountQRScanner,

  openVerifiedProfile: openVerifiedAccount,

  openLastScannedProfile,

  getStatus: getIntegrationStatus

};


/* ------------------------------------------------------------
   18. START SYSTEM
------------------------------------------------------------ */

initializeQRIntegration();


console.log(
  "AYNA BOOK ★ — Complete QR Integration API Ready"
);
