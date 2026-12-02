
/* ==========================================
   AYNA BOOK - FAKE NEWS REPORT SYSTEM
   File: fake-news.js
   ========================================== */

import { auth, db } from "./firebase.js";

import {
  onAuthStateChanged
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";

import {
  ref,
  push,
  set,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-database.js";

// ==========================================
// ELEMENTS
// ==========================================

const $ = id => document.getElementById(id);

const form = $("fakeNewsForm");
const titleInput = $("newsTitle");
const urlInput = $("newsUrl");
const typeInput = $("reportType");
const evidenceInput = $("evidence");
const submitButton = $("submitReport");
const statusBox = $("formStatus");
const yearElement = $("currentYear");

// ==========================================
// APPLICATION STATE
// ==========================================

let currentUser = null;
let authReady = false;
let isSubmitting = false;

// ==========================================
// CURRENT YEAR
// ==========================================

if (yearElement) {
  yearElement.textContent = new Date().getFullYear();
}

// ==========================================
// SHOW MESSAGE
// ==========================================

function showMessage(message, type = "error") {
  if (!statusBox) return;

  statusBox.textContent = message;
  statusBox.className = `status ${type}`;
}

// ==========================================
// HIDE MESSAGE
// ==========================================

function clearMessage() {
  if (!statusBox) return;

  statusBox.textContent = "";
  statusBox.className = "status";
}

// ==========================================
// SAFE URL VALIDATION
// ==========================================

function validateNewsURL(value) {
  const url = value.trim();

  if (!url) {
    return "";
  }

  try {
    const parsed = new URL(url);

    if (
      parsed.protocol !== "https:" &&
      parsed.protocol !== "http:"
    ) {
      return null;
    }

    return parsed.href;

  } catch {
    return null;
  }
}

// ==========================================
// AUTHENTICATION CHECK
// ==========================================

onAuthStateChanged(
  auth,
  user => {
    currentUser = user;
    authReady = true;

    if (!user) {
      showMessage(
        "রিপোর্ট জমা দিতে প্রথমে AYNA BOOK-এ লগইন করুন।",
        "error"
      );

      if (submitButton) {
        submitButton.disabled = true;
        submitButton.textContent = "লগইন প্রয়োজন";
      }

      return;
    }

    if (submitButton) {
      submitButton.disabled = false;
      submitButton.textContent = "রিপোর্ট জমা দিন";
    }

    clearMessage();
  },
  error => {
    console.error("Authentication Error:", error);

    showMessage(
      "লগইন যাচাই করা যায়নি। আবার চেষ্টা করুন।"
    );
  }
);

// ==========================================
// SUBMIT REPORT
// ==========================================

if (form) {
  form.addEventListener("submit", async event => {
    event.preventDefault();

    if (isSubmitting) return;

    clearMessage();

    // Wait for authentication state
    if (!authReady) {
      showMessage(
        "লগইন যাচাই হচ্ছে। একটু অপেক্ষা করুন।"
      );
      return;
    }

    // Login required
    if (!currentUser) {
      showMessage(
        "রিপোর্ট জমা দেওয়ার আগে লগইন করুন।"
      );

      return;
    }

    // Get form values
    const title = titleInput.value.trim();
    const rawURL = urlInput.value.trim();
    const reportType = typeInput.value;
    const evidence = evidenceInput.value.trim();

    // Validate title
    if (!title || title.length > 200) {
      showMessage(
        "সংবাদের শিরোনাম লিখুন। সর্বোচ্চ ২০০ অক্ষর।"
      );
      titleInput.focus();
      return;
    }

    // Validate URL
    const newsURL = validateNewsURL(rawURL);

    if (newsURL === null) {
      showMessage(
        "সঠিক HTTP অথবা HTTPS সংবাদ লিংক দিন।"
      );
      urlInput.focus();
      return;
    }

    // Validate report type
    const allowedTypes = [
      "ভুয়া তথ্য",
      "বিভ্রান্তিকর তথ্য",
      "পুরোনো সংবাদ",
      "ভুল ছবি বা ভিডিও",
      "সম্পাদিত ছবি বা ভিডিও",
      "অন্য অভিযোগ"
    ];

    if (!allowedTypes.includes(reportType)) {
      showMessage(
        "অভিযোগের সঠিক ধরন নির্বাচন করুন।"
      );
      typeInput.focus();
      return;
    }

    // Validate evidence
    if (!evidence || evidence.length > 3000) {
      showMessage(
        "প্রমাণ বা অভিযোগের বিস্তারিত লিখুন। সর্বোচ্চ ৩০০০ অক্ষর।"
      );
      evidenceInput.focus();
      return;
    }

    // Prevent repeated submission
    isSubmitting = true;
    submitButton.disabled = true;
    submitButton.textContent = "রিপোর্ট জমা হচ্ছে...";

    try {
      // Create unique report ID
      const reportsRef = ref(db, "fakeNewsReports");
      const newReportRef = push(reportsRef);

      // Report data
      const reportData = {
        reportId: newReportRef.key,

        userId: currentUser.uid,

        userName:
          currentUser.displayName || "AYNA BOOK User",

        newsTitle: title,

        newsURL: newsURL,

        reportType: reportType,

        evidence: evidence,

        status: "pending",

        adminNote: "",

        createdAt: serverTimestamp(),

        updatedAt: serverTimestamp()
      };

      // Save report in Firebase
      await set(newReportRef, reportData);

      // Success
      showMessage(
        "আপনার রিপোর্ট সফলভাবে জমা হয়েছে। প্রশাসক এটি পর্যালোচনা করবেন।",
        "success"
      );

      // Clear form
      form.reset();

    } catch (error) {
      console.error("Fake News Report Error:", error);

      if (error.code === "PERMISSION_DENIED") {
        showMessage(
          "Firebase অনুমতি দেয়নি। Realtime Database Rules পরীক্ষা করুন।"
        );
      } else if (!navigator.onLine) {
        showMessage(
          "ইন্টারনেট সংযোগ নেই। সংযোগ ফিরে এলে আবার চেষ্টা করুন।"
        );
      } else {
        showMessage(
          "রিপোর্ট জমা দেওয়া যায়নি। কিছুক্ষণ পর আবার চেষ্টা করুন।"
        );
      }

    } finally {
      isSubmitting = false;

      if (submitButton) {
        submitButton.disabled = !currentUser;
        submitButton.textContent = currentUser
          ? "রিপোর্ট জমা দিন"
          : "লগইন প্রয়োজন";
      }
    }
  });
}

// ==========================================
// INITIALIZATION
// ==========================================

console.log(
  "AYNA BOOK Fake News Reporting System Initialized."
);
