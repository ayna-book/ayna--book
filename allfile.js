
/* ==========================================
   AYNA BOOK - ALL FILES DIRECTORY
   File: allfile.js
   ========================================== */

const $ = id => document.getElementById(id);

const fileGrid = $("fileGrid");
const searchInput = $("fileSearch");
const clearButton = $("clearSearch");

let allFiles = [
  {
    name: "AYNA BOOK Home",
    file: "aynabook.html",
    icon: "🏠",
    category: "মূল পেজ",
    description: "AYNA BOOK-এর পরিচিতিমূলক ও প্রধান পেজ।"
  },
  {
    name: "Login & Registration",
    file: "index.html",
    icon: "🔐",
    category: "অ্যাকাউন্ট",
    description: "নতুন অ্যাকাউন্ট তৈরি, লগইন ও পাসওয়ার্ড রিসেট।"
  },
  {
    name: "Dashboard",
    file: "dashboard.html",
    icon: "📊",
    category: "সোশ্যাল মিডিয়া",
    description: "পোস্ট, প্রোফাইল, ফিড ও সামাজিক যোগাযোগের পেজ।"
  },
  {
    name: "AI Assistant",
    file: "ai.html",
    icon: "🤖",
    category: "AI",
    description: "লেখা তৈরি, সংশোধন, অনুবাদ ও AI সহায়তা।"
  },
  {
    name: "Viral News",
    file: "viral-news.html",
    icon: "🔥",
    category: "সংবাদ",
    description: "জনপ্রিয় ও আলোচিত সংবাদ।"
  },
  {
    name: "Fake News Report",
    file: "fake-news.html",
    icon: "🚨",
    category: "নিরাপত্তা",
    description: "সন্দেহজনক ও বিভ্রান্তিকর সংবাদ রিপোর্ট।"
  },
  {
    name: "Real News",
    file: "real-news.html",
    icon: "📰",
    category: "সংবাদ",
    description: "সংবাদমাধ্যমের মূল সূত্রসহ সংবাদ।"
  },
  {
    name: "All Files",
    file: "allfile.html",
    icon: "📁",
    category: "ব্যবস্থাপনা",
    description: "AYNA BOOK-এর সব পেজের তালিকা।"
  }
];

const javascriptFiles = [
  "firebase.js",
  "aynabook.js",
  "index.js",
  "ai.js",
  "viral-news.js",
  "fake-news.js",
  "real-news.js",
  "allfile.js"
];

// ==========================================
// INITIALIZATION
// ==========================================

if ($("currentYear")) {
  $("currentYear").textContent = new Date().getFullYear();
}

if ($("totalFiles")) {
  $("totalFiles").textContent =
    allFiles.length.toLocaleString("bn-BD");
}

if ($("totalCategories")) {
  const categories = new Set(
    allFiles.map(file => file.category)
  );

  $("totalCategories").textContent =
    categories.size.toLocaleString("bn-BD");
}

// ==========================================
// SAFE TEXT
// ==========================================

function createElement(tag, className, text) {
  const element = document.createElement(tag);

  if (className) {
    element.className = className;
  }

  if (text !== undefined) {
    element.textContent = text;
  }

  return element;
}

// ==========================================
// RENDER FILES
// ==========================================

function renderFiles(files) {
  fileGrid.replaceChildren();

  if (!files.length) {
    const empty = createElement(
      "div",
      "empty",
      "কোনো ফাইল পাওয়া যায়নি।"
    );

    fileGrid.appendChild(empty);
    return;
  }

  files.forEach(item => {
    const card = createElement("article", "card");

    const icon = createElement("div", "icon", item.icon);
    const title = createElement("h3", "", item.name);
    const category = createElement("small", "", item.category);
    const description = createElement(
      "p",
      "",
      item.description
    );

    const link = createElement("a", "", "পেজ খুলুন");
    link.href = `./${item.file}`;

    card.append(
      icon,
      title,
      category,
      description,
      link
    );

    fileGrid.appendChild(card);
  });
}

// ==========================================
// SEARCH
// ==========================================

function searchFiles() {
  const query = (searchInput.value || "")
    .trim()
    .toLocaleLowerCase("bn");

  const filtered = allFiles.filter(item => {
    const text = [
      item.name,
      item.file,
      item.category,
      item.description
    ].join(" ").toLocaleLowerCase("bn");

    return text.includes(query);
  });

  renderFiles(filtered);
}

if (searchInput) {
  searchInput.addEventListener("input", searchFiles);
}

if (clearButton) {
  clearButton.addEventListener("click", () => {
    searchInput.value = "";
    renderFiles(allFiles);
    searchInput.focus();
  });
}

// ==========================================
// FILE INFORMATION
// ==========================================

console.log("AYNA BOOK HTML Pages:", allFiles);
console.log("AYNA BOOK JavaScript Files:", javascriptFiles);

// ==========================================
// START
// ==========================================

renderFiles(allFiles);
