
/* ============================================================
   AYNA BOOK ★
   FILE: profile-qr.js

   QR PROFILE IDENTITY MANAGER
   Firebase SDK: 10.12.2

   FEATURES:
   1. Authentication check
   2. User profile loading
   3. Public profile QR generation
   4. QR PNG download
   5. QR sharing
   ============================================================ */

import {
  auth,
  db,
  authPersistenceReady
} from "./firebase.js";

import {
  onAuthStateChanged
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";

import {
  ref,
  get
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-database.js";

// ============================================================
// 1. HTML ELEMENTS
// ============================================================

const profileName = document.getElementById("profileName");

const qrCanvas = document.getElementById("profileQrCanvas");

const generateButton =
  document.getElementById("generateQrButton");

const downloadButton =
  document.getElementById("downloadQrButton");

const shareButton =
  document.getElementById("shareQrButton");

const messageBox =
  document.getElementById("qrMessage");

// ============================================================
// 2. STATE
// ============================================================

let currentUser = null;
let currentProfileURL = "";
let qrReady = false;

// ============================================================
// 3. MESSAGE
// ============================================================

function showMessage(message, color = "#b9c1d0") {
  messageBox.textContent = message;
  messageBox.style.color = color;
}

// ============================================================
// 4. GET PUBLIC PROFILE URL
// ============================================================

function createProfileURL(uid) {
  const url = new URL(
    "./profile-view.html",
    window.location.href
  );

  url.searchParams.set("uid", uid);

  return url.href;
}

// ============================================================
// 5. GENERATE QR
// ============================================================

async function generateQR() {
  if (!currentUser) {
    showMessage("প্রথমে Login করুন।", "#ff7777");
    return;
  }

  if (!window.QRCode) {
    showMessage(
      "QR Library পাওয়া যায়নি। ইন্টারনেট সংযোগ পরীক্ষা করুন।",
      "#ff7777"
    );
    return;
  }

  try {
    const snapshot = await get(
      ref(db, `users/${currentUser.uid}`)
    );

    if (!snapshot.exists()) {
      showMessage(
        "আপনার Profile পাওয়া যায়নি।",
        "#ff7777"
      );
      return;
    }

    const userData = snapshot.val();

    if (userData.publicProfile !== true) {
      showMessage(
        "আপনার Public Profile বন্ধ। আগে Privacy Settings থেকে চালু করুন।",
        "#ffcc66"
      );

      qrReady = false;
      return;
    }

    currentProfileURL = createProfileURL(currentUser.uid);

    await window.QRCode.toCanvas(
      qrCanvas,
      currentProfileURL,
      {
        width: 280,
        margin: 2,
        errorCorrectionLevel: "H",
        color: {
          dark: "#080d1b",
          light: "#ffffff"
        }
      }
    );

    qrReady = true;

    profileName.textContent =
      userData.fullName ||
      currentUser.displayName ||
      "AYNA BOOK Member";

    showMessage(
      "আপনার Public Profile QR তৈরি হয়েছে।",
      "#32d583"
    );

  } catch (error) {
    console.error("QR Generation Error:", error);

    showMessage(
      "QR তৈরি করা যায়নি। Firebase Rules পরীক্ষা করুন।",
      "#ff7777"
    );
  }
}

// ============================================================
// 6. DOWNLOAD QR
// ============================================================

function downloadQR() {
  if (!qrReady) {
    showMessage(
      "আগে QR Code তৈরি করুন।",
      "#ffcc66"
    );
    return;
  }

  try {
    const link = document.createElement("a");

    link.download = "AYNA-BOOK-Profile-QR.png";

    link.href = qrCanvas.toDataURL("image/png");

    link.click();

    showMessage(
      "QR Code Download শুরু হয়েছে।",
      "#32d583"
    );

  } catch (error) {
    console.error("QR Download Error:", error);

    showMessage(
      "QR Download করা যায়নি।",
      "#ff7777"
    );
  }
}

// ============================================================
// 7. SHARE QR
// ============================================================

async function shareQR() {
  if (!qrReady || !currentProfileURL) {
    showMessage(
      "আগে QR Code তৈরি করুন।",
      "#ffcc66"
    );
    return;
  }

  try {
    const blob = await new Promise((resolve) => {
      qrCanvas.toBlob(resolve, "image/png");
    });

    if (!blob) {
      throw new Error("QR image তৈরি হয়নি");
    }

    const file = new File(
      [blob],
      "AYNA-BOOK-Profile-QR.png",
      { type: "image/png" }
    );

    if (
      navigator.share &&
      navigator.canShare &&
      navigator.canShare({ files: [file] })
    ) {
      await navigator.share({
        title: "AYNA BOOK Profile QR",
        text: "আমার AYNA BOOK Public Profile দেখুন।",
        files: [file]
      });

    } else if (navigator.share) {
      await navigator.share({
        title: "AYNA BOOK Profile",
        text: "আমার AYNA BOOK Public Profile দেখুন।",
        url: currentProfileURL
      });

    } else {
      await navigator.clipboard.writeText(currentProfileURL);

      showMessage(
        "আপনার Profile Link কপি হয়েছে।",
        "#32d583"
      );
      return;
    }

    showMessage(
      "Share সম্পন্ন হয়েছে।",
      "#32d583"
    );

  } catch (error) {
    if (error.name === "AbortError") return;

    console.error("QR Share Error:", error);

    showMessage(
      "Share করা যায়নি। QR Download করে শেয়ার করুন।",
      "#ff7777"
    );
  }
}

// ============================================================
// 8. AUTHENTICATION
// ============================================================

async function startQRPage() {
  try {
    await authPersistenceReady;

    onAuthStateChanged(auth, async (user) => {
      if (!user) {
        window.location.replace("./login.html");
        return;
      }

      currentUser = user;

      profileName.textContent =
        user.displayName || "AYNA BOOK Member";

      await generateQR();
    });

  } catch (error) {
    console.error("Authentication Error:", error);

    showMessage(
      "Login যাচাই করা যায়নি।",
      "#ff7777"
    );
  }
}

// ============================================================
// 9. BUTTON EVENTS
// ============================================================

generateButton.addEventListener(
  "click",
  generateQR
);

downloadButton.addEventListener(
  "click",
  downloadQR
);

shareButton.addEventListener(
  "click",
  shareQR
);

// ============================================================
// 10. START
// ============================================================

startQRPage();
