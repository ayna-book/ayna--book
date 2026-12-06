
/* ============================================================
   AYNA BOOK ★
   FILE #21: qr-global.js

   GLOBAL QR SCANNER & PROFILE SHARING
   Firebase SDK: 10.12.2

   Features:
   1. Public Profile QR Generator
   2. QR Link Copy & Share
   3. QR Scanner
   4. Profile URL Validation
   5. Camera Start / Stop
   6. Global QR API

   ============================================================ */

import {
  auth
} from "./firebase.js";

import {
  onAuthStateChanged
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";


const AYNA_QR_CONFIG = {
  appName: "AYNA BOOK",

  profilePage: "./public-profile.html",

  qrLibrary:
    "https://cdnjs.cloudflare.com/ajax/libs/qrcodejs/1.0.0/qrcode.min.js",

  scannerLibrary:
    "https://unpkg.com/html5-qrcode",

  qrSize: 240,

  fps: 10,

  qrBoxSize: 230,

  maxUIDLength: 128
};


const AYNA_QR_STATE = {
  currentUser: null,

  scanner: null,

  scannerRunning: false,

  scannedProfileURL: "",

  qrReady: false
};


function qrElement(id) {
  return document.getElementById(id);
}


function qrStatus(message, elementId = "qrStatus") {
  const element = qrElement(elementId);

  if (element) {
    element.textContent = message;
  }

  console.log("[AYNA QR]", message);
}


function loadScript(src) {
  return new Promise((resolve, reject) => {

    const existing = [
      ...document.scripts
    ].find(script => script.src === src);

    if (existing) {
      if (
        src.includes("qrcodejs") &&
        window.QRCode
      ) {
        resolve();
        return;
      }

      if (
        src.includes("html5-qrcode") &&
        window.Html5Qrcode
      ) {
        resolve();
        return;
      }

      existing.addEventListener("load", resolve, {
        once: true
      });

      existing.addEventListener("error", reject, {
        once: true
      });

      return;
    }

    const script = document.createElement("script");

    script.src = src;
    script.async = true;

    script.onload = resolve;

    script.onerror = () => {
      reject(
        new Error("QR library load failed: " + src)
      );
    };

    document.head.appendChild(script);

  });
}


async function loadQRGenerator() {
  if (window.QRCode) return true;

  await loadScript(AYNA_QR_CONFIG.qrLibrary);

  if (!window.QRCode) {
    throw new Error("QR generator unavailable.");
  }

  return true;
}


async function loadQRScanner() {
  if (window.Html5Qrcode) return true;

  await loadScript(AYNA_QR_CONFIG.scannerLibrary);

  if (!window.Html5Qrcode) {
    throw new Error("QR scanner unavailable.");
  }

  return true;
}


function createProfileURL(uid) {

  if (!uid || typeof uid !== "string") {
    throw new Error("Valid UID required.");
  }

  if (uid.length > AYNA_QR_CONFIG.maxUIDLength) {
    throw new Error("UID length is invalid.");
  }

  const url = new URL(
    AYNA_QR_CONFIG.profilePage,
    window.location.href
  );

  url.searchParams.set("uid", uid);

  return url.href;
}


function validateProfileURL(rawURL) {

  let url;

  try {
    url = new URL(rawURL);
  } catch {
    throw new Error("Invalid QR URL.");
  }

  if (url.origin !== window.location.origin) {
    throw new Error(
      "This QR code is not from the AYNA BOOK website."
    );
  }

  const expectedPath = new URL(
    AYNA_QR_CONFIG.profilePage,
    window.location.href
  ).pathname;

  if (url.pathname !== expectedPath) {
    throw new Error(
      "This is not an AYNA BOOK public profile QR."
    );
  }

  const uid = url.searchParams.get("uid");

  if (
    !uid ||
    uid.length > AYNA_QR_CONFIG.maxUIDLength
  ) {
    throw new Error("Invalid profile UID.");
  }

  return {
    uid,
    url: url.href
  };
}


async function generateProfileQR(
  targetElement,
  uid = null
) {

  const userUID =
    uid || AYNA_QR_STATE.currentUser?.uid;

  if (!userUID) {
    throw new Error("Please login first.");
  }

  await loadQRGenerator();

  const target =
    typeof targetElement === "string"
      ? qrElement(targetElement)
      : targetElement;

  if (!target) {
    throw new Error("QR display element not found.");
  }

  const profileURL = createProfileURL(userUID);

  target.innerHTML = "";

  new QRCode(target, {
    text: profileURL,

    width: AYNA_QR_CONFIG.qrSize,

    height: AYNA_QR_CONFIG.qrSize,

    colorDark: "#000000",

    colorLight: "#ffffff",

    correctLevel: QRCode.CorrectLevel.H
  });

  AYNA_QR_STATE.qrReady = true;

  AYNA_QR_STATE.profileURL = profileURL;

  return profileURL;
}


async function downloadProfileQR(targetElement) {

  const target =
    typeof targetElement === "string"
      ? qrElement(targetElement)
      : targetElement;

  if (!target || !AYNA_QR_STATE.qrReady) {
    throw new Error("Generate the QR code first.");
  }

  const canvas = target.querySelector("canvas");

  const image = target.querySelector("img");

  let imageURL = "";

  if (canvas) {
    imageURL = canvas.toDataURL("image/png");
  } else if (image) {
    imageURL = image.src;
  }

  if (!imageURL) {
    throw new Error("QR image is not ready.");
  }

  const link = document.createElement("a");

  link.href = imageURL;

  link.download = "ayna-book-profile-qr.png";

  document.body.appendChild(link);

  link.click();

  link.remove();

  return true;
}


async function copyProfileLink(uid = null) {

  const userUID =
    uid || AYNA_QR_STATE.currentUser?.uid;

  if (!userUID) {
    throw new Error("Login required.");
  }

  const url = createProfileURL(userUID);

  if (!navigator.clipboard) {
    throw new Error("Clipboard API unavailable.");
  }

  await navigator.clipboard.writeText(url);

  return url;
}


async function shareProfileLink(uid = null) {

  const userUID =
    uid || AYNA_QR_STATE.currentUser?.uid;

  if (!userUID) {
    throw new Error("Login required.");
  }

  const url = createProfileURL(userUID);

  if (navigator.share) {

    await navigator.share({
      title: "AYNA BOOK Profile",

      text: "View my AYNA BOOK public profile.",

      url
    });

    return url;
  }

  await copyProfileLink(userUID);

  return url;
}


async function startGlobalQRScanner(
  readerElement,
  onSuccess = null,
  onError = null
) {

  if (AYNA_QR_STATE.scannerRunning) {
    return false;
  }

  await loadQRScanner();

  const reader =
    typeof readerElement === "string"
      ? qrElement(readerElement)
      : readerElement;

  if (!reader) {
    throw new Error("Scanner display element not found.");
  }

  const cameras = await Html5Qrcode.getCameras();

  if (!cameras || cameras.length === 0) {
    throw new Error("No camera found.");
  }

  const selectedCamera =
    cameras.find(camera =>
      /back|rear|environment/i.test(camera.label)
    ) || cameras[cameras.length - 1];

  const scanner = new Html5Qrcode(reader.id);

  AYNA_QR_STATE.scanner = scanner;

  await scanner.start(
    selectedCamera.id,

    {
      fps: AYNA_QR_CONFIG.fps,

      qrbox: {
        width: AYNA_QR_CONFIG.qrBoxSize,

        height: AYNA_QR_CONFIG.qrBoxSize
      }
    },

    decodedText => {

      try {

        const result = validateProfileURL(decodedText);

        AYNA_QR_STATE.scannedProfileURL =
          result.url;

        stopGlobalQRScanner();

        if (typeof onSuccess === "function") {
          onSuccess(result);
        }

      } catch (error) {

        if (typeof onError === "function") {
          onError(error);
        }

      }

    },

    () => {}
  );

  AYNA_QR_STATE.scannerRunning = true;

  qrStatus("Camera started. Scan an AYNA BOOK profile QR.");

  return true;
}


async function stopGlobalQRScanner() {

  const scanner = AYNA_QR_STATE.scanner;

  if (!scanner || !AYNA_QR_STATE.scannerRunning) {
    return false;
  }

  try {

    await scanner.stop();

    await scanner.clear();

  } catch (error) {

    console.warn(
      "[AYNA QR] Scanner stop error:",
      error
    );

  }

  AYNA_QR_STATE.scannerRunning = false;

  AYNA_QR_STATE.scanner = null;

  return true;
}


function openScannedProfile() {

  const url = AYNA_QR_STATE.scannedProfileURL;

  if (!url) {
    throw new Error("No scanned profile available.");
  }

  const validated = validateProfileURL(url);

  window.location.assign(validated.url);
}


function initializeGlobalQR() {

  onAuthStateChanged(auth, user => {

    AYNA_QR_STATE.currentUser = user;

    window.dispatchEvent(
      new CustomEvent("ayna:qr-auth", {
        detail: {
          authenticated: Boolean(user),

          uid: user?.uid || null
        }
      })
    );

  });

}


window.AYNA_QR = {

  config: AYNA_QR_CONFIG,

  state: AYNA_QR_STATE,

  createProfileURL,

  validateProfileURL,

  generateProfileQR,

  downloadProfileQR,

  copyProfileLink,

  shareProfileLink,

  startScanner: startGlobalQRScanner,

  stopScanner: stopGlobalQRScanner,

  openScannedProfile

};


initializeGlobalQR();


console.log(
  "AYNA BOOK Global QR System Initialized"
);
