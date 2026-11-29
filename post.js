// ============================================================
// AYNA BOOK ★
// POST SYSTEM + AUTO CORRECTION
// File: post.js
// Firebase SDK: 13.4.0
// ============================================================

import {
  auth,
  database
} from "./firebase-init.js";

import {
  onAuthStateChanged
} from "https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js";

import {
  ref,
  get,
  push,
  set,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/13.4.0/firebase-database.js";


// ============================================================
// ELEMENTS
// ============================================================

const $ = (id) => document.getElementById(id);

const postText = $("postText");
const charCount = $("charCount");

const languageSelect = $("languageSelect");
const detectLanguageBtn = $("detectLanguageBtn");

const correctBtn = $("correctBtn");
const clearBtn = $("clearBtn");

const aiStatus = $("aiStatus");

const correctionPanel = $("correctionPanel");
const originalText = $("originalText");
const correctedText = $("correctedText");

const acceptCorrectionBtn = $("acceptCorrectionBtn");
const rejectCorrectionBtn = $("rejectCorrectionBtn");

const postBtn = $("postBtn");

const userName = $("userName");
const userPhoto = $("userPhoto");

const photoBtn = $("photoBtn");
const videoBtn = $("videoBtn");
const audioBtn = $("audioBtn");

const photoInput = $("photoInput");
const videoInput = $("videoInput");
const audioInput = $("audioInput");

const selectedFile = $("selectedFile");

const loadingOverlay = $("loadingOverlay");
const loadingText = $("loadingText");


// ============================================================
// STATE
// ============================================================

let currentUser = null;

let currentProfile = null;

let pendingCorrection = "";

let selectedMedia = null;

let selectedMediaType = "";


// ============================================================
// SAFE TEXT
// ============================================================

function cleanText(value) {
  return String(value || "")
    .replace(/\u0000/g, "")
    .trim();
}


// ============================================================
// STATUS
// ============================================================

function showStatus(message, type = "") {

  if (!aiStatus) return;

  aiStatus.textContent = message;

  aiStatus.className = "ai-status show";

  if (type) {
    aiStatus.classList.add(type);
  }
}


function hideStatus() {

  if (!aiStatus) return;

  aiStatus.className = "ai-status";
  aiStatus.textContent = "";
}


// ============================================================
// LOADING
// ============================================================

function showLoading(message = "Processing...") {

  if (loadingText) {
    loadingText.textContent = message;
  }

  if (loadingOverlay) {
    loadingOverlay.classList.add("show");
  }
}


function hideLoading() {

  if (loadingOverlay) {
    loadingOverlay.classList.remove("show");
  }
}


// ============================================================
// CHARACTER COUNT
// ============================================================

function updateCharacterCount() {

  if (!postText || !charCount) return;

  charCount.textContent = postText.value.length;
}

postText?.addEventListener("input", updateCharacterCount);

updateCharacterCount();


// ============================================================
// LANGUAGE DETECTION
// ============================================================

function detectLanguage(text) {

  const value = cleanText(text);

  if (!value) {
    return "unknown";
  }


  // Bengali
  if (/[\u0980-\u09FF]/.test(value)) {
    return "bn";
  }


  // Arabic
  if (/[\u0600-\u06FF]/.test(value)) {
    return "ar";
  }


  // Devanagari
  if (/[\u0900-\u097F]/.test(value)) {
    return "hi";
  }


  // Urdu / Arabic extended
  if (/[\u0600-\u06FF\u0750-\u077F]/.test(value)) {
    return "ur";
  }


  // Chinese
  if (/[\u4E00-\u9FFF]/.test(value)) {
    return "zh";
  }


  // Japanese
  if (/[\u3040-\u30FF]/.test(value)) {
    return "ja";
  }


  // Korean
  if (/[\uAC00-\uD7AF]/.test(value)) {
    return "ko";
  }


  // Cyrillic
  if (/[\u0400-\u04FF]/.test(value)) {
    return "ru";
  }


  // Turkish characters
  if (/[çğıİöşüÇĞÖŞÜ]/.test(value)) {
    return "tr";
  }


  // Default Latin
  if (/[A-Za-z]/.test(value)) {
    return "en";
  }


  return "unknown";
}


// ============================================================
// LANGUAGE NAME
// ============================================================

function languageName(code) {

  const names = {

    bn: "বাংলা",
    en: "English",
    ar: "العربية",
    hi: "हिन्दी",
    ur: "اردو",
    es: "Español",
    fr: "Français",
    de: "Deutsch",
    pt: "Português",
    ru: "Русский",
    zh: "中文",
    ja: "日本語",
    ko: "한국어",
    tr: "Türkçe",
    id: "Bahasa Indonesia",
    unknown: "Unknown"

  };

  return names[code] || code;
}


// ============================================================
// DETECT BUTTON
// ============================================================

detectLanguageBtn?.addEventListener(
  "click",
  () => {

    const text = cleanText(postText?.value);

    if (!text) {

      showStatus(
        "প্রথমে কিছু লিখুন।",
        "error"
      );

      return;
    }

    const detected = detectLanguage(text);

    if (
      languageSelect &&
      detected !== "unknown"
    ) {

      const option = [
        ...languageSelect.options
      ].find(
        option => option.value === detected
      );

      if (option) {
        languageSelect.value = detected;
      }
    }

    showStatus(
      `🌐 Detected language: ${languageName(detected)}`,
      "success"
    );
  }
);


// ============================================================
// NAME AUTO CORRECTION
// ============================================================

function autoCorrectName(value) {

  let text = String(value || "")
    .replace(/\s+/g, " ")
    .trim();


  // Only capitalize simple English words.
  // Bengali and other scripts remain unchanged.

  text = text
    .split(" ")
    .map(word => {

      if (/^[A-Za-z][A-Za-z'-]*$/.test(word)) {

        return (
          word.charAt(0).toUpperCase() +
          word.slice(1)
        );
      }

      return word;

    })
    .join(" ");

  return text;
}


// ============================================================
// EMAIL AUTO CORRECTION
// ============================================================

function autoCorrectEmail(value) {

  return String(value || "")
    .trim()
    .replace(/\s+/g, "")
    .toLowerCase();
}


// ============================================================
// GENERAL TEXT CLEANING
// ============================================================

function normalizeText(value) {

  return String(value || "")
    .replace(/[ \t]+/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}


// ============================================================
// COMMON BANGLA CORRECTIONS
// ============================================================

const BANGLA_CORRECTIONS = {

  "আমর": "আমার",
  "আমাদর": "আমাদের",
  "তোমর": "তোমার",
  "তোমাদর": "তোমাদের",

  "করব": "করব",
  "করবো": "করব",

  "যাবো": "যাব",
  "খাবো": "খাব",
  "করবো": "করব",

  "পোষ্ট": "পোস্ট",
  "পস্ট": "পোস্ট",

  "ভূল": "ভুল",
  "ভাল": "ভালো",

  "কেমন আছ": "কেমন আছো",
  "কেমন আছো?": "কেমন আছো?",

  "জাব": "যাব",
  "জাবে": "যাবে",
  "জাচ্ছি": "যাচ্ছি",

  "আসতেছি": "আসছি",
  "যাইতেছি": "যাচ্ছি",

  "করতেছি": "করছি",
  "খাইতেছি": "খাচ্ছি",

  "এখনি": "এখনই",
  "এখনে": "এখানে",

  "সুন্দর": "সুন্দর",
  "ধন্যবাদ": "ধন্যবাদ"
};


// ============================================================
// COMMON ENGLISH CORRECTIONS
// ============================================================

const ENGLISH_CORRECTIONS = {

  "i am go": "I am going",
  "i am going to school": "I am going to school",

  "i has": "I have",
  "he have": "he has",
  "she have": "she has",

  "they is": "they are",
  "we is": "we are",

  "you is": "you are",

  "i are": "I am",

  "dont": "don't",
  "cant": "can't",
  "wont": "won't",
  "isnt": "isn't",
  "didnt": "didn't",

  "teh": "the",
  "recieve": "receive",
  "becuase": "because",
  "wierd": "weird",
  "adress": "address",
  "freind": "friend",

  "im": "I'm",
  "ive": "I've",
  "id": "I'd"
};


// ============================================================
// APPLY DICTIONARY CORRECTIONS
// ============================================================

function applyDictionaryCorrections(text, language) {

  let result = text;


  if (
    language === "bn" ||
    language === "auto"
  ) {

    for (
      const [wrong, right]
      of Object.entries(BANGLA_CORRECTIONS)
    ) {

      const pattern = new RegExp(
        `(^|\\s)${escapeRegExp(wrong)}(?=\\s|[,.!?।]|$)`,
        "gu"
      );

      result = result.replace(
        pattern,
        `$1${right}`
      );
    }
  }


  if (
    language === "en" ||
    language === "auto"
  ) {

    for (
      const [wrong, right]
      of Object.entries(ENGLISH_CORRECTIONS)
    ) {

      const pattern = new RegExp(
        `(^|\\s)${escapeRegExp(wrong)}(?=\\s|[,.!?]|$)`,
        "gi"
      );

      result = result.replace(
        pattern,
        `$1${right}`
      );
    }
  }


  return result;
}


// ============================================================
// REGEX ESCAPE
// ============================================================

function escapeRegExp(value) {

  return String(value)
    .replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}


// ============================================================
// PUNCTUATION
// ============================================================

function improvePunctuation(text, language) {

  let result = text;


  // Remove spaces before punctuation.

  result = result.replace(
    /\s+([,.!?;:।])/g,
    "$1"
  );


  // One space after common punctuation.

  result = result.replace(
    /([,.!?;:])([^\s])/g,
    "$1 $2"
  );


  // Bengali danda.

  result = result.replace(
    /।([^\s])/g,
    "। $1"
  );


  // Repeated punctuation.

  result = result.replace(
    /!{3,}/g,
    "!!"
  );

  result = result.replace(
    /\?{3,}/g,
    "??"
  );


  // Repeated spaces.

  result = result.replace(
    / {2,}/g,
    " "
  );


  return result.trim();
}


// ============================================================
// AUTO CORRECT
// ============================================================

function localAutoCorrect(text, language) {

  let result = normalizeText(text);

  result = applyDictionaryCorrections(
    result,
    language
  );

  result = improvePunctuation(
    result,
    language
  );

  return result;
}


// ============================================================
// SHOW CORRECTION
// ============================================================

function showCorrection(original, corrected) {

  if (!correctionPanel) return;

  originalText.textContent = original;

  correctedText.textContent = corrected;

  correctionPanel.classList.add("show");
}


// ============================================================
// HIDE CORRECTION
// ============================================================

function hideCorrection() {

  if (!correctionPanel) return;

  correctionPanel.classList.remove("show");
}


// ============================================================
// AI AUTO CORRECT BUTTON
// ============================================================

correctBtn?.addEventListener(
  "click",
  async () => {

    const original = cleanText(
      postText?.value
    );

    if (!original) {

      showStatus(
        "✍️ আগে পোস্টের লেখা লিখুন।",
        "error"
      );

      postText?.focus();

      return;
    }


    if (original.length > 10000) {

      showStatus(
        "পোস্ট ১০,০০০ অক্ষরের মধ্যে রাখুন।",
        "error"
      );

      return;
    }


    showLoading(
      "✨ AI is checking your post..."
    );


    try {

      let language =
        languageSelect?.value || "auto";


      if (language === "auto") {

        language =
          detectLanguage(original);
      }


      /*
       * Local correction layer.
       *
       * A real external AI service can be connected
       * here later without changing post.html.
       */

      const corrected =
        localAutoCorrect(
          original,
          language
        );


      pendingCorrection = corrected;


      hideCorrection();


      if (
        corrected === original
      ) {

        showStatus(
          `✅ ${languageName(language)} লেখায় কোনো সাধারণ ভুল পাওয়া যায়নি।`,
          "success"
        );

      } else {

        showCorrection(
          original,
          corrected
        );

        showStatus(
          `✨ ${languageName(language)} লেখাটি পরীক্ষা করা হয়েছে।`,
          "success"
        );
      }

    } catch (error) {

      console.error(
        "Auto correction error:",
        error
      );

      showStatus(
        "AI correction করতে সমস্যা হয়েছে।",
        "error"
      );

    } finally {

      hideLoading();
    }
  }
);


// ============================================================
// ACCEPT CORRECTION
// ============================================================

acceptCorrectionBtn?.addEventListener(
  "click",
  () => {

    if (!pendingCorrection) {
      return;
    }

    postText.value =
      pendingCorrection;

    updateCharacterCount();

    hideCorrection();

    showStatus(
      "✅ সংশোধিত লেখা গ্রহণ করা হয়েছে।",
      "success"
    );

    postText.focus();
  }
);


// ============================================================
// KEEP ORIGINAL
// ============================================================

rejectCorrectionBtn?.addEventListener(
  "click",
  () => {

    hideCorrection();

    pendingCorrection = "";

    showStatus(
      "↩️ মূল লেখাটি রাখা হয়েছে।"
    );

    postText?.focus();
  }
);


// ============================================================
// CLEAR
// ============================================================

clearBtn?.addEventListener(
  "click",
  () => {

    if (postText) {
      postText.value = "";
    }

    pendingCorrection = "";

    selectedMedia = null;
    selectedMediaType = "";

    hideCorrection();
    hideStatus();

    if (selectedFile) {

      selectedFile.textContent = "";

      selectedFile.classList.remove(
        "show"
      );
    }

    updateCharacterCount();

    postText?.focus();
  }
);


// ============================================================
// MEDIA BUTTONS
// ============================================================

photoBtn?.addEventListener(
  "click",
  () => photoInput?.click()
);

videoBtn?.addEventListener(
  "click",
  () => videoInput?.click()
);

audioBtn?.addEventListener(
  "click",
  () => audioInput?.click()
);


// ============================================================
// MEDIA SELECT
// ============================================================

function handleMediaSelection(
  input,
  type
) {

  if (!input?.files?.length) {
    return;
  }

  const file = input.files[0];

  selectedMedia = file;
  selectedMediaType = type;


  if (selectedFile) {

    selectedFile.textContent =
      `📎 ${type.toUpperCase()}: ${file.name}`;

    selectedFile.classList.add(
      "show"
    );
  }
}


photoInput?.addEventListener(
  "change",
  () => handleMediaSelection(
    photoInput,
    "photo"
  )
);

videoInput?.addEventListener(
  "change",
  () => handleMediaSelection(
    videoInput,
    "video"
  )
);

audioInput?.addEventListener(
  "change",
  () => handleMediaSelection(
    audioInput,
    "audio"
  )
);


// ============================================================
// LOAD USER PROFILE
// ============================================================

async function loadUserProfile(user) {

  if (!user) return;

  try {

    const snapshot =
      await get(
        ref(
          database,
          `users/${user.uid}`
        )
      );


    if (snapshot.exists()) {

      currentProfile =
        snapshot.val();


      const name =
        currentProfile.fullName ||
        user.displayName ||
        "AYNA BOOK User";


      if (userName) {
        userName.textContent = name;
      }


      const photo =
        currentProfile.photoURL ||
        user.photoURL;


      if (
        photo &&
        userPhoto
      ) {

        userPhoto.src = photo;
      }


      if (
        !photo &&
        userPhoto
      ) {

        userPhoto.src =
          `https://ui-avatars.com/api/?name=${encodeURIComponent(name)}&background=071126&color=FFD84D`;
      }

    } else {

      if (userName) {

        userName.textContent =
          user.displayName ||
          "AYNA BOOK User";
      }

    }

  } catch (error) {

    console.error(
      "Profile load error:",
      error
    );

    if (userName) {
      userName.textContent =
        user.displayName ||
        "AYNA BOOK User";
    }
  }
}


// ============================================================
// FILE → BASE64
// ============================================================

function fileToBase64(file) {

  return new Promise(
    (resolve, reject) => {

      const reader =
        new FileReader();

      reader.onload = () =>
        resolve(reader.result);

      reader.onerror = () =>
        reject(reader.error);

      reader.readAsDataURL(file);
    }
  );
}


// ============================================================
// MEDIA SIZE LIMIT
// ============================================================
//
// RTDB is NOT a good place for large video/audio files.
// This version keeps a conservative limit.
// For production, use a proper media storage/CDN.
//

const MAX_MEDIA_BYTES =
  2 * 1024 * 1024;


// ============================================================
// PREPARE MEDIA
// ============================================================

async function prepareMedia(file) {

  if (!file) {
    return null;
  }


  if (
    file.size >
    MAX_MEDIA_BYTES
  ) {

    throw new Error(
      "Media file is larger than 2 MB."
    );
  }


  const data =
    await fileToBase64(file);


  return {

    name: file.name,

    type: file.type,

    size: file.size,

    data: data

  };
}


// ============================================================
// CREATE POST
// ============================================================

async function createPost() {

  if (!currentUser) {

    throw new Error(
      "Please login first."
    );
  }


  let text =
    cleanText(
      postText?.value
    );


  if (!text && !selectedMedia) {

    throw new Error(
      "Please write something or add media."
    );
  }


  if (text.length > 10000) {

    throw new Error(
      "Post is too long."
    );
  }


  /*
   * Final automatic correction before publish.
   *
   * This catches simple mistakes even if
   * the user did not press AI Auto-Correct.
   */

  if (text) {

    const language =
      languageSelect?.value === "auto"
        ? detectLanguage(text)
        : languageSelect?.value;

    text =
      localAutoCorrect(
        text,
        language
      );
  }


  let media = null;


  if (selectedMedia) {

    media =
      await prepareMedia(
        selectedMedia
      );
  }


  const postRef =
    push(
      ref(
        database,
        "posts"
      )
    );


  const postData = {

    postId: postRef.key,

    uid: currentUser.uid,

    fullName:
      currentProfile?.fullName ||
      currentUser.displayName ||
      "AYNA BOOK User",

    email:
      currentUser.email || "",

    photoURL:
      currentProfile?.photoURL ||
      currentUser.photoURL ||
      "",

    text: text,

    language:
      languageSelect?.value === "auto"
        ? detectLanguage(text)
        : languageSelect?.value,

    mediaType:
      selectedMediaType || "",

    media:
      media,

    likes: 0,

    comments: 0,

    shares: 0,

    createdAt:
      serverTimestamp()

  };


  await set(
    postRef,
    postData
  );


  return postRef.key;
}


// ============================================================
// PUBLISH BUTTON
// ============================================================

postBtn?.addEventListener(
  "click",
  async () => {

    if (!currentUser) {

      showStatus(
        "🔐 পোস্ট করতে আগে Login করুন।",
        "error"
      );

      return;
    }


    try {

      postBtn.disabled = true;

      showLoading(
        "🚀 Publishing your post..."
      );


      const postId =
        await createPost();


      hideCorrection();

      pendingCorrection = "";


      showStatus(
        "✅ আপনার পোস্ট সফলভাবে প্রকাশ হয়েছে।",
        "success"
      );


      if (postText) {
        postText.value = "";
      }


      selectedMedia = null;
      selectedMediaType = "";


      if (selectedFile) {

        selectedFile.textContent = "";

        selectedFile.classList.remove(
          "show"
        );
      }


      updateCharacterCount();


      console.log(
        "Post created:",
        postId
      );


      /*
       * Give the user a moment to see
       * the success message.
       */

      setTimeout(
        () => {

          window.location.href =
            "./index.html";

        },
        900
      );


    } catch (error) {

      console.error(
        "Publish error:",
        error
      );


      let message =
        error?.message ||
        "Post publish failed.";


      if (
        error?.code ===
        "PERMISSION_DENIED"
      ) {

        message =
          "Firebase Database permission denied. Check RTDB rules.";
      }


      showStatus(
        `❌ ${message}`,
        "error"
      );

    } finally {

      hideLoading();

      postBtn.disabled = false;
    }
  }
);


// ============================================================
// AUTH
// ============================================================

onAuthStateChanged(
  auth,
  async (user) => {

    if (!user) {

      currentUser = null;

      showStatus(
        "🔐 Login required. Redirecting...",
        "error"
      );


      setTimeout(
        () => {

          window.location.href =
            "./login.html";

        },
        700
      );


      return;
    }


    currentUser = user;


    await loadUserProfile(
      user
    );
  }
);


// ============================================================
// ENTER KEY
// ============================================================
//
// Enter is allowed inside textarea.
// No form submission is used on this page.
//

postText?.addEventListener(
  "keydown",
  (event) => {

    if (
      event.key === "Enter" &&
      event.ctrlKey
    ) {

      event.preventDefault();

      correctBtn?.click();
    }
  }
);


// ============================================================
// INITIAL MESSAGE
// ============================================================

console.log(
  "AYNA BOOK Post System loaded."
);

console.log(
  "AI Auto-Correction: Local correction layer active."
);