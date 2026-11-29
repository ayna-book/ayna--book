import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import { getAuth, onAuthStateChanged } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import { getDatabase, ref, push, onValue, query, limitToLast } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-database.js";

const firebaseConfig = {
  apiKey: "AIzaSyAIW4FK9Il2yct-tOSCKuSodso8KN2UsTA",
  authDomain: "ayna-book.firebaseapp.com",
  databaseURL: "https://ayna-book-default-rtdb.asia-southeast1.firebasedatabase.app",
  projectId: "ayna-book",
  storageBucket: "ayna-book.firebasestorage.app",
  messagingSenderId: "805601138500",
  appId: "1:805601138500:web:47acdc90cb0cb521626911",
  measurementId: "G-RKHHSKNB4B"
};

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getDatabase(app);

// ঐচ্ছিক ব্যাকএন্ড AI এন্ডপয়েন্ট থাকলে এখানে URL দিন
const BACKEND_AI_URL = "";

let currentUser = null;
const localPosts = [];

const topicInput = document.getElementById("topicInput");
const toneSelect = document.getElementById("toneSelect");
const langSelect = document.getElementById("langSelect");
const postText = document.getElementById("postText");
const captionText = document.getElementById("captionText");
const statusMsg = document.getElementById("statusMsg");
const postsFeed = document.getElementById("postsFeed");

function buildSmartDraft(topic, tone, lang) {
  const cleanTopic = topic.trim() || "আজকের বিশেষ মুহূর্ত";

  if (lang === "en") {
    const openers = {
      friendly: `Sharing a quick moment on ${cleanTopic} with my AYNA BOOK circle.`,
      inspirational: `Every step matters when it comes to ${cleanTopic}. Keep moving forward.`,
      professional: `Key update on ${cleanTopic}: structured progress and clear next steps.`,
      short: `${cleanTopic} — simple, clear, and focused.`
    };
    return {
      post: `${openers[tone] || openers.friendly}\n\nWhat are your thoughts on this?`,
      caption: `${cleanTopic} | #AynaBook #MyStory #Connect`
    };
  }

  if (lang === "mix") {
    return {
      post: `"${cleanTopic}" নিয়ে আজকের ছোট্ট আপডেট।\n\nনতুন ভাবনা ও ইতিবাচক দৃষ্টিভঙ্গিতে এগিয়ে চলা — Next step is always ahead.`,
      caption: `${cleanTopic} • #AynaBook #AYNABOOKGLOBAL #DailyUpdate`
    };
  }

  const banglaOpeners = {
    friendly: `"${cleanTopic}" নিয়ে আজকের কিছু কথা আপনাদের সাথে ভাগ করে নিচ্ছি।`,
    inspirational: `"${cleanTopic}"—প্রতিটি নতুন চেষ্টাই আমাদের সামনে এগিয়ে নিয়ে যায়। ধৈর্য ও বিশ্বাসে লেগে থাকুন।`,
    professional: `"${cleanTopic}" বিষয়ক সংক্ষিপ্ত আপডেট ও পরবর্তী করণীয় নিচে তুলে ধরা হলো।`,
    short: `"${cleanTopic}" — সংক্ষিপ্ত ও স্পষ্ট আপডেট।`
  };

  return {
    post: `${banglaOpeners[tone] || banglaOpeners.friendly}\n\nআপনাদের মতামত ও অভিজ্ঞতা জানাতে পারেন।`,
    caption: `${cleanTopic} | #AynaBook #MyWorld #MyStory`
  };
}

async function generatePostAndCaption() {
  const topic = topicInput.value.trim();
  const tone = toneSelect.value;
  const lang = langSelect.value;

  if (!topic) {
    statusMsg.textContent = "আগে পোস্টের একটি বিষয় লিখুন।";
    return;
  }

  statusMsg.textContent = "AI পোস্ট ও ক্যাপশন তৈরি করা হচ্ছে...";

  if (BACKEND_AI_URL) {
    try {
      const res = await fetch(BACKEND_AI_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ topic, tone, lang })
      });
      if (res.ok) {
        const data = await res.json();
        if (data.post) postText.value = data.post;
        if (data.caption) captionText.value = data.caption;
        statusMsg.textContent = "AI ড্রাফট প্রস্তুত হয়েছে।";
        return;
      }
    } catch (_) {
      // ব্যাকএন্ড না পাওয়া গেলে স্থানীয় ড্রাফট ব্যবহার হবে
    }
  }

  const draft = buildSmartDraft(topic, tone, lang);
  postText.value = draft.post;
  captionText.value = draft.caption;
  statusMsg.textContent = "পোস্ট ও ক্যাপশন ড্রাফট তৈরি হয়েছে। প্রয়োজনে এডিট করে প্রকাশ করুন।";
}

function renderPostsList(items) {
  postsFeed.innerHTML = "";
  if (!items.length) {
    postsFeed.innerHTML = `<div style="color:#cbd5e1;font-size:14px">এখনো কোনো পোস্ট যুক্ত করা হয়নি।</div>`;
    return;
  }

  items.forEach((item) => {
    const card = document.createElement("div");
    card.className = "post-item";
    card.innerHTML = `
      <div class="post-meta">
        <strong>${item.author || "AYNA BOOK USER"}</strong>
        <span>${item.time || "এখনই"}</span>
      </div>
      <div class="post-body">${item.text}</div>
      ${item.caption ? `<div class="post-caption">${item.caption}</div>` : ""}
    `;
    postsFeed.appendChild(card);
  });
}

document.getElementById("generateAiBtn")?.addEventListener("click", generatePostAndCaption);

document.getElementById("copyCaptionBtn")?.addEventListener("click", async () => {
  const textToCopy = captionText.value.trim() || postText.value.trim();
  if (!textToCopy) {
    statusMsg.textContent = "কপি করার মতো কোনো ক্যাপশন নেই।";
    return;
  }
  try {
    await navigator.clipboard.writeText(textToCopy);
    statusMsg.textContent = "ক্যাপশন কপি করা হয়েছে।";
  } catch (_) {
    statusMsg.textContent = "কপি করা যায়নি; ম্যানুয়ালি সিলেক্ট করে কপি করুন।";
  }
});

document.getElementById("clearFormBtn")?.addEventListener("click", () => {
  topicInput.value = "";
  postText.value = "";
  captionText.value = "";
  statusMsg.textContent = "ফর্ম পরিষ্কার করা হয়েছে।";
});

document.getElementById("publishPostBtn")?.addEventListener("click", async () => {
  const body = postText.value.trim();
  const cap = captionText.value.trim();

  if (!body) {
    statusMsg.textContent = "পোস্ট প্রকাশ করার আগে মূল পোস্ট লিখুন।";
    return;
  }

  const newEntry = {
    author: currentUser?.displayName || currentUser?.email || "AYNA BOOK USER",
    uid: currentUser?.uid || "guest",
    text: body,
    caption: cap,
    time: new Date().toLocaleString("bn-BD")
  };

  try {
    await push(ref(db, "posts"), newEntry);
    statusMsg.textContent = "পোস্ট সফলভাবে সংরক্ষিত ও প্রকাশিত হয়েছে।";
    postText.value = "";
    captionText.value = "";
  } catch (_) {
    localPosts.unshift(newEntry);
    renderPostsList(localPosts);
    statusMsg.textContent = "লোকাল ফিডে পোস্ট যুক্ত হয়েছে (Firebase পারমিশন যাচাই করুন)।";
  }
});

onAuthStateChanged(auth, (user) => {
  currentUser = user;
});

onValue(query(ref(db, "posts"), limitToLast(20)), (snap) => {
  const val = snap.val();
  if (!val) {
    renderPostsList(localPosts);
    return;
  }
  const list = Object.values(val).reverse();
  renderPostsList(list);
}, () => {
  renderPostsList(localPosts);
});