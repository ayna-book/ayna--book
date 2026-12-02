
import { auth } from "./firebase.js";

import {
  onAuthStateChanged,
  signOut
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";

// =====================================
// AYNA BOOK AI ASSISTANT
// =====================================

const AI_API_URL = "/api/ai-writing";

const $ = id => document.getElementById(id);

const inputText = $("inputText");
const resultBox = $("result");
const statusBox = $("status");
const styleSelect = $("styleSelect");

const dashboardBtn = $("dashboardBtn");
const logoutBtn = $("logoutBtn");
const copyBtn = $("copyBtn");
const useBtn = $("useBtn");
const clearBtn = $("clearBtn");

let currentUser = null;
let authReady = false;
let busy = false;
let latestResult = "";

// =====================================
// Status Message
// =====================================

function showStatus(message, type = "info") {
  statusBox.textContent = message;
  statusBox.className = type;
}

// =====================================
// Display AI Result
// =====================================

function setResult(text) {
  latestResult = text;
  resultBox.textContent = text;
  resultBox.classList.toggle("empty", !text);
}

// =====================================
// Button Loading State
// =====================================

function setBusy(value) {
  busy = value;

  document.querySelectorAll("[data-action]").forEach(button => {
    button.disabled = value;
  });

  copyBtn.disabled = value;
  useBtn.disabled = value;
  clearBtn.disabled = value;
}

// =====================================
// AI Action Selection
// =====================================

function getAction(action) {
  const style = styleSelect.value;

  const actions = {
    improve: `improve:${style}`,
    correct: "correct",
    "bn-en": "bn-en",
    "en-bn": "en-bn",
    caption: `caption:${style}`,
    expand: `expand:${style}`,
    summarize: "summarize",
    hashtags: "hashtags"
  };

  return actions[action] || action;
}

// =====================================
// Firebase Authentication
// =====================================

onAuthStateChanged(
  auth,
  user => {
    authReady = true;
    currentUser = user;

    if (!user) {
      window.location.replace("./index.html");
    }
  },
  error => {
    console.error("Authentication Error:", error);

    showStatus(
      "লগইন যাচাই করা যায়নি। আবার চেষ্টা করুন।",
      "error"
    );
  }
);

// =====================================
// AI API Request
// =====================================

async function runAI(action) {
  if (busy) return;

  if (!authReady) {
    showStatus(
      "লগইন যাচাই হচ্ছে। একটু অপেক্ষা করুন।",
      "info"
    );
    return;
  }

  if (!currentUser) {
    window.location.replace("./index.html");
    return;
  }

  const text = inputText.value.trim();

  if (!text) {
    showStatus("প্রথমে আপনার লেখা লিখুন।", "error");
    inputText.focus();
    return;
  }

  if (text.length > 12000) {
    showStatus(
      "লেখা ১২,০০০ অক্ষরের মধ্যে রাখুন।",
      "error"
    );
    return;
  }

  setBusy(true);

  showStatus(
    "AI আপনার লেখা তৈরি করছে। অনুগ্রহ করে অপেক্ষা করুন...",
    "info"
  );

  setResult("");

  try {
    const token = await currentUser.getIdToken();

    const response = await fetch(AI_API_URL, {
      method: "POST",

      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${token}`
      },

      body: JSON.stringify({
        action: getAction(action),
        text: text,

        targetLanguage:
          action === "bn-en"
            ? "English"
            : action === "en-bn"
              ? "Bengali"
              : undefined
      })
    });

    let data;

    try {
      data = await response.json();
    } catch {
      throw new Error(
        "সার্ভার থেকে সঠিক উত্তর পাওয়া যায়নি।"
      );
    }

    if (!response.ok) {
      throw new Error(
        data.error ||
        data.message ||
        `AI সার্ভার সমস্যা (${response.status})`
      );
    }

    const output =
      data.output ||
      data.result ||
      data.text ||
      data.response ||
      data.content;

    if (
      typeof output !== "string" ||
      !output.trim()
    ) {
      throw new Error(
        "AI কোনো লেখা ফেরত দেয়নি।"
      );
    }

    setResult(output.trim());

    showStatus(
      "সফলভাবে AI ফলাফল তৈরি হয়েছে।",
      "success"
    );

  } catch (error) {
    console.error("AI Error:", error);

    showStatus(
      error.message ||
      "AI সেবা এখন পাওয়া যাচ্ছে না।",
      "error"
    );

  } finally {
    setBusy(false);
  }
}

// =====================================
// AI Action Buttons
// =====================================

document.querySelectorAll("[data-action]").forEach(button => {
  button.addEventListener("click", () => {
    runAI(button.dataset.action);
  });
});

// =====================================
// Copy AI Result
// =====================================

copyBtn.addEventListener("click", async () => {
  if (!latestResult) {
    showStatus(
      "কপি করার মতো কোনো ফলাফল নেই।",
      "error"
    );
    return;
  }

  try {
    await navigator.clipboard.writeText(latestResult);

    showStatus(
      "ফলাফল কপি হয়েছে।",
      "success"
    );

  } catch (error) {
    console.error("Copy Error:", error);

    showStatus(
      "কপি করা যায়নি। ফলাফল নির্বাচন করে কপি করুন।",
      "error"
    );
  }
});

// =====================================
// Use AI Result
// =====================================

useBtn.addEventListener("click", () => {
  if (!latestResult) {
    showStatus(
      "ব্যবহার করার মতো ফলাফল নেই।",
      "error"
    );
    return;
  }

  inputText.value = latestResult;
  inputText.focus();

  showStatus(
    "AI ফলাফল লেখার ঘরে যুক্ত হয়েছে।",
    "success"
  );
});

// =====================================
// Clear Result
// =====================================

clearBtn.addEventListener("click", () => {
  setResult("");

  showStatus(
    "ফলাফল পরিষ্কার করা হয়েছে।",
    "success"
  );
});

// =====================================
// Dashboard Navigation
// =====================================

dashboardBtn.addEventListener("click", () => {
  window.location.href = "./dashboard.html";
});

// =====================================
// Logout
// =====================================

logoutBtn.addEventListener("click", async () => {
  if (busy) return;

  logoutBtn.disabled = true;

  try {
    await signOut(auth);

    window.location.replace("./index.html");

  } catch (error) {
    console.error("Logout Error:", error);

    showStatus(
      "Logout করা যায়নি। আবার চেষ্টা করুন।",
      "error"
    );

    logoutBtn.disabled = false;
  }
});
