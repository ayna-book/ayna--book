
/* ==========================================
   AYNA BOOK - VIRAL NEWS
   File: viral-news.js
   ========================================== */

const API_URL = "/api/news";

const $ = id => document.getElementById(id);

const newsGrid = $("newsGrid");
const searchInput = $("searchInput");
const searchButton = $("searchButton");
const categories = $("categories");
const currentYear = $("currentYear");

let allNews = [];
let selectedCategory = "সব";

// ==========================================
// INITIALIZATION
// ==========================================

if (currentYear) {
  currentYear.textContent = new Date().getFullYear();
}

document.addEventListener("DOMContentLoaded", () => {
  loadNews();
});

// ==========================================
// SAFE TEXT
// ==========================================

function escapeHTML(value) {
  return String(value ?? "").replace(/[&<>"']/g, char => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#039;"
  })[char]);
}

// ==========================================
// SAFE URL
// ==========================================

function safeURL(value) {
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
// DATE FORMAT
// ==========================================

function formatDate(value) {
  if (!value) return "তারিখ উল্লেখ নেই";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "তারিখ উল্লেখ নেই";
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
// LOADING MESSAGE
// ==========================================

function showMessage(message) {
  if (!newsGrid) return;

  newsGrid.innerHTML = `
    <div class="empty">
      ${escapeHTML(message)}
    </div>
  `;
}

// ==========================================
// LOAD NEWS FROM SERVER
// ==========================================

async function loadNews() {
  showMessage("সংবাদ লোড হচ্ছে...");

  try {
    const response = await fetch(API_URL, {
      method: "GET",
      headers: {
        "Accept": "application/json"
      },
      cache: "no-store"
    });

    if (!response.ok) {
      throw new Error("সংবাদ সার্ভার থেকে পাওয়া যায়নি।");
    }

    const data = await response.json();

    const newsList = Array.isArray(data)
      ? data
      : data.articles;

    if (!Array.isArray(newsList)) {
      throw new Error("সংবাদের তথ্য সঠিক নয়।");
    }

    allNews = newsList
      .filter(item =>
        item &&
        typeof item.title === "string" &&
        item.title.trim()
      )
      .map(item => ({
        title: item.title,
        description: item.description || "",
        category: item.category || "অন্যান্য",
        image: safeURL(item.image),
        source: item.source || "সূত্র উল্লেখ নেই",
        url: safeURL(item.url),
        publishedAt: item.publishedAt || "",
        verified: item.verified === true
      }));

    if (allNews.length === 0) {
      showMessage("এখনো কোনো সংবাদ পাওয়া যায়নি।");
      return;
    }

    renderNews(allNews);

  } catch (error) {
    console.error("AYNA BOOK News Error:", error);

    showMessage(
      "সংবাদ লোড করা যায়নি। কিছুক্ষণ পর আবার চেষ্টা করুন।"
    );
  }
}

// ==========================================
// RENDER NEWS
// ==========================================

function renderNews(newsList) {
  if (!newsGrid) return;

  if (!newsList.length) {
    showMessage("আপনার অনুসন্ধানের সঙ্গে মিলে এমন সংবাদ পাওয়া যায়নি।");
    return;
  }

  newsGrid.innerHTML = newsList.map((news, index) => {
    const title = escapeHTML(news.title);
    const description = escapeHTML(news.description);
    const category = escapeHTML(news.category);
    const source = escapeHTML(news.source);
    const date = escapeHTML(formatDate(news.publishedAt));

    const imageHTML = news.image
      ? `<img
          class="news-image"
          src="${escapeHTML(news.image)}"
          alt="${title}"
          loading="lazy"
          referrerpolicy="no-referrer"
          onerror="this.style.display='none'"
        >`
      : "";

    const verifiedHTML = news.verified
      ? `<span class="tag">✓ যাচাইকৃত</span>`
      : `<span class="tag">যাচাই প্রয়োজন</span>`;

    return `
      <article class="news-card">
        ${imageHTML}

        <div class="news-content">
          <span class="tag">${category}</span>

          <h3>${title}</h3>

          <p>${description}</p>

          <div class="news-meta">
            <div>সূত্র: ${source}</div>
            <div>প্রকাশ: ${date}</div>
            <div>${verifiedHTML}</div>
          </div>

          <div class="news-actions">
            ${
              news.url
                ? `<button
                    type="button"
                    data-action="read"
                    data-index="${index}"
                  >বিস্তারিত</button>`
                : ""
            }

            <button
              type="button"
              data-action="share"
              data-index="${index}"
            >শেয়ার</button>
          </div>
        </div>
      </article>
    `;
  }).join("");
}

// ==========================================
// CATEGORY FILTER
// ==========================================

if (categories) {
  categories.addEventListener("click", event => {
    const button = event.target.closest("[data-category]");

    if (!button) return;

    selectedCategory = button.dataset.category;

    categories.querySelectorAll(".category").forEach(item => {
      item.classList.toggle("active", item === button);
    });

    filterNews();
  });
}

// ==========================================
// SEARCH NEWS
// ==========================================

function filterNews() {
  const query = (searchInput?.value || "")
    .trim()
    .toLocaleLowerCase("bn");

  const filtered = allNews.filter(news => {
    const matchesCategory =
      selectedCategory === "সব" ||
      news.category === selectedCategory;

    const searchableText = [
      news.title,
      news.description,
      news.category,
      news.source
    ].join(" ").toLocaleLowerCase("bn");

    const matchesSearch = searchableText.includes(query);

    return matchesCategory && matchesSearch;
  });

  renderNews(filtered);
}

if (searchButton) {
  searchButton.addEventListener("click", filterNews);
}

if (searchInput) {
  searchInput.addEventListener("input", filterNews);

  searchInput.addEventListener("keydown", event => {
    if (event.key === "Enter") {
      filterNews();
    }
  });
}

// ==========================================
// READ AND SHARE NEWS
// ==========================================

if (newsGrid) {
  newsGrid.addEventListener("click", async event => {
    const button = event.target.closest("button[data-action]");

    if (!button) return;

    const index = Number(button.dataset.index);

    const news = allNews[index];

    if (!news) return;

    if (button.dataset.action === "read") {
      const url = safeURL(news.url);

      if (url) {
        window.open(url, "_blank", "noopener,noreferrer");
      }

      return;
    }

    if (button.dataset.action === "share") {
      await shareNews(news);
    }
  });
}

// ==========================================
// SHARE NEWS
// ==========================================

async function shareNews(news) {
  const shareData = {
    title: news.title,
    text: news.description || news.title,
    url: news.url || window.location.href
  };

  try {
    if (navigator.share) {
      await navigator.share(shareData);
      return;
    }

    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(
        `${news.title}\n${shareData.url}`
      );

      alert("সংবাদের লিংক কপি হয়েছে।");
      return;
    }

    alert("এই ডিভাইসে শেয়ার সুবিধা পাওয়া যাচ্ছে না।");

  } catch (error) {
    if (error.name !== "AbortError") {
      console.error("Share Error:", error);
      alert("সংবাদ শেয়ার করা যায়নি।");
    }
  }
}

// ==========================================
// MANUAL REFRESH
// ==========================================

document.addEventListener("keydown", event => {
  if (
    event.ctrlKey &&
    event.key.toLowerCase() === "r"
  ) {
    // Browser refresh remains available.
  }
});

// ==========================================
// GLOBAL REFRESH FUNCTION
// ==========================================

window.refreshViralNews = loadNews;

console.log("AYNA BOOK Viral News initialized.");
