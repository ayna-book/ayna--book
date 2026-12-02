
/* ==========================================
   AYNA BOOK - REAL NEWS SYSTEM
   File: real-news.js
   ========================================== */

const API_URL = "/api/real-news";

const $ = id => document.getElementById(id);

const newsGrid = $("newsGrid");
const newsSearch = $("newsSearch");
const searchButton = $("searchButton");
const refreshButton = $("refreshButton");
const categories = $("categories");
const newsCount = $("newsCount");
const yearElement = $("currentYear");

let allNews = [];
let visibleNews = [];
let selectedCategory = "all";
let isLoading = false;
let requestController = null;

// ==========================================
// INITIALIZATION
// ==========================================

if (yearElement) {
  yearElement.textContent = new Date().getFullYear();
}

loadRealNews();

// ==========================================
// SAFE URL VALIDATION
// ==========================================

function safeURL(value) {
  if (!value || typeof value !== "string") return "";

  try {
    const url = new URL(value);

    if (
      url.protocol === "https:" ||
      url.protocol === "http:"
    ) {
      return url.href;
    }

    return "";
  } catch {
    return "";
  }
}

// ==========================================
// FORMAT DATE
// ==========================================

function formatDate(value) {
  if (!value) return "প্রকাশের সময় উল্লেখ নেই";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "প্রকাশের সময় উল্লেখ নেই";
  }

  return date.toLocaleString("bn-BD", {
    year: "numeric",
    month: "long",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit"
  });
}

// ==========================================
// CATEGORY NAME
// ==========================================

function categoryName(category) {
  const names = {
    general: "সাধারণ",
    world: "বিশ্ব",
    nation: "বাংলাদেশ",
    business: "ব্যবসা",
    technology: "প্রযুক্তি",
    sports: "খেলাধুলা",
    entertainment: "বিনোদন",
    science: "বিজ্ঞান",
    health: "স্বাস্থ্য"
  };

  return names[category] || "অন্যান্য";
}

// ==========================================
// SHOW MESSAGE
// ==========================================

function showMessage(message) {
  newsGrid.replaceChildren();

  const box = document.createElement("div");
  box.className = "state-message";
  box.textContent = message;

  newsGrid.appendChild(box);

  if (newsCount) {
    newsCount.textContent = "০টি সংবাদ";
  }
}

// ==========================================
// LOAD REAL NEWS FROM BACKEND
// ==========================================

async function loadRealNews() {
  if (isLoading) {
    if (requestController) {
      requestController.abort();
    }
  }

  isLoading = true;
  requestController = new AbortController();

  showMessage("সর্বশেষ সংবাদ লোড হচ্ছে...");

  if (refreshButton) {
    refreshButton.disabled = true;
    refreshButton.textContent = "লোড হচ্ছে...";
  }

  try {
    const params = new URLSearchParams();

    params.set("category", selectedCategory);
    params.set("country", "bd");
    params.set("language", "bn");

    const response = await fetch(
      `${API_URL}?${params.toString()}`,
      {
        method: "GET",
        headers: {
          Accept: "application/json"
        },
        cache: "no-store",
        signal: requestController.signal
      }
    );

    if (!response.ok) {
      throw new Error(`Server error: ${response.status}`);
    }

    const data = await response.json();

    const articles = Array.isArray(data)
      ? data
      : data.articles;

    if (!Array.isArray(articles)) {
      throw new Error("Invalid news response");
    }

    allNews = articles
      .filter(article =>
        article &&
        typeof article.title === "string" &&
        article.title.trim() &&
        safeURL(article.url)
      )
      .map(article => ({
        title: article.title.trim(),
        description: article.description || "",
        image: safeURL(article.image),
        url: safeURL(article.url),
        source: typeof article.source === "string"
          ? article.source
          : article.source?.name || "অজানা প্রকাশক",
        sourceURL: safeURL(
          typeof article.source === "object"
            ? article.source?.url
            : ""
        ),
        publishedAt: article.publishedAt || "",
        category: article.category || selectedCategory
      }));

    filterAndRender();

  } catch (error) {
    if (error.name === "AbortError") return;

    console.error("Real News Error:", error);

    showMessage(
      "এই মুহূর্তে সংবাদ পাওয়া যাচ্ছে না। পরে আবার চেষ্টা করুন।"
    );

  } finally {
    isLoading = false;

    if (refreshButton) {
      refreshButton.disabled = false;
      refreshButton.textContent = "↻ রিফ্রেশ";
    }
  }
}

// ==========================================
// FILTER NEWS
// ==========================================

function filterAndRender() {
  const query = (newsSearch?.value || "")
    .trim()
    .toLocaleLowerCase("bn");

  visibleNews = allNews.filter(article => {
    const text = [
      article.title,
      article.description,
      article.source,
      article.category
    ].join(" ").toLocaleLowerCase("bn");

    return text.includes(query);
  });

  renderNews();
}

// ==========================================
// CREATE NEWS CARD SAFELY
// ==========================================

function createNewsCard(article, index) {
  const card = document.createElement("article");
  card.className = "news-card";

  if (article.image) {
    const image = document.createElement("img");

    image.className = "news-image";
    image.src = article.image;
    image.alt = article.title;
    image.loading = "lazy";
    image.referrerPolicy = "no-referrer";

    image.addEventListener("error", () => {
      image.remove();
    });

    card.appendChild(image);
  }

  const content = document.createElement("div");
  content.className = "news-content";

  const tag = document.createElement("span");
  tag.className = "tag";
  tag.textContent = categoryName(article.category);

  const title = document.createElement("h3");
  title.textContent = article.title;

  const description = document.createElement("p");
  description.textContent =
    article.description || "বিস্তারিত জানতে মূল সংবাদটি পড়ুন।";

  const meta = document.createElement("div");
  meta.className = "news-meta";

  const source = document.createElement("div");
  source.textContent = `প্রকাশক: ${article.source}`;

  const date = document.createElement("div");
  date.textContent = `প্রকাশ: ${formatDate(article.publishedAt)}`;

  meta.append(source, date);

  const actions = document.createElement("div");
  actions.className = "news-actions";

  const readLink = document.createElement("a");
  readLink.href = article.url;
  readLink.target = "_blank";
  readLink.rel = "noopener noreferrer";
  readLink.textContent = "মূল সংবাদ পড়ুন";

  const shareButton = document.createElement("button");
  shareButton.type = "button";
  shareButton.textContent = "শেয়ার";
  shareButton.dataset.action = "share";
  shareButton.dataset.index = String(index);

  actions.append(readLink, shareButton);

  content.append(tag, title, description, meta, actions);
  card.appendChild(content);

  return card;
}

// ==========================================
// RENDER NEWS
// ==========================================

function renderNews() {
  newsGrid.replaceChildren();

  if (newsCount) {
    newsCount.textContent =
      `${visibleNews.length.toLocaleString("bn-BD")}টি সংবাদ`;
  }

  if (!visibleNews.length) {
    showMessage("এই বিভাগে কোনো সংবাদ পাওয়া যায়নি।");
    return;
  }

  visibleNews.forEach((article, index) => {
    newsGrid.appendChild(
      createNewsCard(article, index)
    );
  });
}

// ==========================================
// CATEGORY BUTTONS
// ==========================================

if (categories) {
  categories.addEventListener("click", event => {
    const button = event.target.closest("[data-category]");

    if (!button) return;

    selectedCategory = button.dataset.category;

    categories.querySelectorAll(".category").forEach(item => {
      item.classList.toggle("active", item === button);
    });

    loadRealNews();
  });
}

// ==========================================
// SEARCH
// ==========================================

if (searchButton) {
  searchButton.addEventListener("click", filterAndRender);
}

if (newsSearch) {
  newsSearch.addEventListener("input", filterAndRender);

  newsSearch.addEventListener("keydown", event => {
    if (event.key === "Enter") {
      filterAndRender();
    }
  });
}

// ==========================================
// REFRESH
// ==========================================

if (refreshButton) {
  refreshButton.addEventListener("click", loadRealNews);
}

// ==========================================
// SHARE NEWS
// ==========================================

if (newsGrid) {
  newsGrid.addEventListener("click", async event => {
    const button = event.target.closest(
      'button[data-action="share"]'
    );

    if (!button) return;

    const index = Number(button.dataset.index);
    const article = visibleNews[index];

    if (!article) return;

    const shareData = {
      title: article.title,
      text: article.description || article.title,
      url: article.url
    };

    try {
      if (navigator.share) {
        await navigator.share(shareData);
      } else if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(
          `${article.title}\n${article.url}`
        );

        alert("সংবাদের লিংক কপি হয়েছে।");
      } else {
        alert("এই ডিভাইসে শেয়ার সুবিধা পাওয়া যাচ্ছে না।");
      }
    } catch (error) {
      if (error.name !== "AbortError") {
        console.error("Share Error:", error);
      }
    }
  });
}

// ==========================================
// GLOBAL REFRESH
// ==========================================

window.refreshRealNews = loadRealNews;

console.log("AYNA BOOK Real News initialized.");
