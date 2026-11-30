const FALLBACK_CHANNELS = [
  { id: "fb-bd-1", name: "Somoy TV", country: "BD", language: "Bengali", category: "News", logo: "", url: "https://iptv-org.github.io/iptv/countries/bd.m3u" },
  { id: "fb-in-1", name: "DD News", country: "IN", language: "Hindi", category: "News", logo: "", url: "https://d3eyhgoylams0m.cloudfront.net/v1/manifest/93ce20f0f52760bf38be911ff4c91ed02aa2fd92/ed7bd2c7-8d10-4051-b397-2f6b90f99acb/2e9e32a4-c4f7-49c3-96d6-c4e3660c7e3f/2.m3u8" },
  { id: "fb-as-1", name: "Al Jazeera English", country: "QA", language: "English", category: "News", logo: "", url: "https://live-hls-web-aje.getaj.net/AJE/index.m3u8" },
  { id: "fb-int-1", name: "DW English", country: "DE", language: "English", category: "News", logo: "", url: "https://dwamdstream102.akamaized.net/hls/live/2015525/dwstream102/index.m3u8" },
  { id: "fb-int-2", name: "France 24 English", country: "FR", language: "English", category: "News", logo: "", url: "https://stream.france24.com/hls/live/2037279/F24_EN_HI_HLS/master.m3u8" }
];

// এশিয়ার দেশগুলোর কোড ও নাম (বাংলাদেশ ১ম, ভারত ২য়, এরপর বাকি এশিয়া)
const ASIA_COUNTRY_CODES = new Set([
  "BD", "IN", "PK", "NP", "BT", "LK", "MV", "AF",
  "MM", "TH", "MY", "SG", "ID", "PH", "VN", "KH", "LA", "BN", "TL",
  "CN", "JP", "KR", "KP", "TW", "HK", "MO", "MN",
  "SA", "AE", "QA", "KW", "BH", "OM", "YE", "IQ", "IR", "JO", "LB", "SY", "PS", "IL", "TR",
  "KZ", "UZ", "TM", "KG", "TJ", "AZ", "AM", "GE"
]);

function getRegionPriority(ch) {
  const country = (ch.country || "").trim().toUpperCase();
  const lang = (ch.language || "").trim().toLowerCase();
  const name = (ch.name || "").trim().toLowerCase();

  // ১. বাংলাদেশ সবার উপরে
  if (
    country === "BD" ||
    country === "BANGLADESH" ||
    lang.includes("bengali") ||
    lang.includes("bangla") ||
    name.includes("bangla") ||
    name.includes("bangladesh")
  ) {
    return 1;
  }

  // ২. ভারত দ্বিতীয় স্থানে
  if (
    country === "IN" ||
    country === "INDIA" ||
    lang.includes("hindi") ||
    lang.includes("tamil") ||
    lang.includes("telugu") ||
    lang.includes("malayalam") ||
    lang.includes("kannada") ||
    lang.includes("marathi") ||
    lang.includes("gujarati") ||
    lang.includes("punjabi")
  ) {
    return 2;
  }

  // ৩. এশিয়ার অন্যান্য দেশ তৃতীয় স্থানে
  if (ASIA_COUNTRY_CODES.has(country) || country.includes("ASIA")) {
    return 3;
  }

  // ৪. বিশ্বের বাকি সব দেশ শেষে
  return 4;
}

function sortChannelsByPriority(list) {
  return [...list].sort((a, b) => {
    const pA = getRegionPriority(a);
    const pB = getRegionPriority(b);
    if (pA !== pB) return pA - pB;
    return (a.name || "").localeCompare(b.name || "");
  });
}

const FAV_KEY = "ayna_world_tv_favs_v1";
const videoEl = document.getElementById("tvVideo");
const currentChannelEl = document.getElementById("currentChannel");
const tvStatusEl = document.getElementById("tvStatus");
const channelGridEl = document.getElementById("channelGrid");
const channelCountEl = document.getElementById("channelCount");
const tvSearchEl = document.getElementById("tvSearch");
const countryFilterEl = document.getElementById("countryFilter");
const languageFilterEl = document.getElementById("languageFilter");
const categoryFilterEl = document.getElementById("categoryFilter");
const showAllBtn = document.getElementById("showAllChannels");
const showFavBtn = document.getElementById("showFavorites");
const retryBtn = document.getElementById("retryBtn");
const fullscreenBtn = document.getElementById("fullscreenBtn");

let channels = sortChannelsByPriority(FALLBACK_CHANNELS);
let filtered = [...channels];
let favoritesOnly = false;
let currentStream = null;
let hls = null;

function getFavs() {
  try { return JSON.parse(localStorage.getItem(FAV_KEY) || "[]"); } catch { return []; }
}
function setFavs(list) {
  try { localStorage.setItem(FAV_KEY, JSON.stringify(list)); } catch {}
}
function isFav(url) {
  return getFavs().some(item => item.url === url);
}
function toggleFav(ch) {
  const list = getFavs();
  const idx = list.findIndex(item => item.url === ch.url);
  if (idx >= 0) list.splice(idx, 1);
  else list.unshift(ch);
  setFavs(list.slice(0, 100));
  applyFilters();
}

function parseAttr(extinf, attr) {
  const m = extinf.match(new RegExp(attr + '="([^"]*)"', "i"));
  return m ? m[1].trim() : "";
}

function parseM3U(text) {
  const lines = text.split(/\r?\n/);
  const items = [];
  let meta = null;
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim();
    if (!line) continue;
    if (line.startsWith("#EXTINF:")) {
      const titleMatch = line.match(/,(.*)$/);
      const name = (titleMatch && titleMatch[1].trim()) || parseAttr(line, "tvg-name") || `Channel ${items.length + 1}`;
      const country = parseAttr(line, "tvg-country") || "WORLD";
      const language = parseAttr(line, "tvg-language") || "International";
      const category = parseAttr(line, "group-title") || "General";
      const logo = parseAttr(line, "tvg-logo") || "";
      meta = { name, country, language, category, logo };
    } else if (!line.startsWith("#") && meta) {
      items.push({
        id: `ch-${items.length + 1}`,
        ...meta,
        url: line
      });
      meta = null;
    }
  }
  return items;
}

function populateFilters(list) {
  const countries = [...new Set(list.map(c => c.country).filter(Boolean))].sort((a, b) => {
    const pA = getRegionPriority({ country: a });
    const pB = getRegionPriority({ country: b });
    if (pA !== pB) return pA - pB;
    return a.localeCompare(b);
  });
  const languages = [...new Set(list.map(c => c.language).filter(Boolean))].sort((a, b) => {
    const pA = getRegionPriority({ language: a });
    const pB = getRegionPriority({ language: b });
    if (pA !== pB) return pA - pB;
    return a.localeCompare(b);
  });
  const categories = [...new Set(list.map(c => c.category).filter(Boolean))].sort();

  countryFilterEl.innerHTML = `<option value="">🌍 All Countries (${countries.length})</option>` +
    countries.map(v => `<option value="${escapeHtml(v)}">${escapeHtml(v)}</option>`).join("");
  languageFilterEl.innerHTML = `<option value="">🗣 All Languages (${languages.length})</option>` +
    languages.map(v => `<option value="${escapeHtml(v)}">${escapeHtml(v)}</option>`).join("");
  categoryFilterEl.innerHTML = `<option value="">📺 All Categories (${categories.length})</option>` +
    categories.map(v => `<option value="${escapeHtml(v)}">${escapeHtml(v)}</option>`).join("");
}

function escapeHtml(str) {
  return String(str || "").replace(/[&<>"']/g, s => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  }[s]));
}

function applyFilters() {
  const q = (tvSearchEl.value || "").trim().toLowerCase();
  const c = countryFilterEl.value;
  const l = languageFilterEl.value;
  const cat = categoryFilterEl.value;
  const base = favoritesOnly ? sortChannelsByPriority(getFavs()) : channels;

  filtered = base.filter(ch => {
    const matchQ = !q ||
      ch.name.toLowerCase().includes(q) ||
      ch.country.toLowerCase().includes(q) ||
      ch.language.toLowerCase().includes(q) ||
      ch.category.toLowerCase().includes(q);
    const matchC = !c || ch.country === c;
    const matchL = !l || ch.language === l;
    const matchCat = !cat || ch.category === cat;
    return matchQ && matchC && matchL && matchCat;
  });
  renderChannels();
}

function renderChannels() {
  channelCountEl.textContent = String(filtered.length);
  if (!filtered.length) {
    channelGridEl.innerHTML = `
      <div class="tv-empty">
        <div style="font-size:48px">📺</div>
        <h2>No channels found</h2>
        <p>Try another search or filter.</p>
      </div>`;
    return;
  }

  const frag = document.createDocumentFragment();
  filtered.slice(0, 600).forEach(ch => {
    const card = document.createElement("article");
    card.className = "tv-channel-card";
    const starred = isFav(ch.url);
    card.innerHTML = `
      <div class="tv-channel-logo">
        ${ch.logo
          ? `<img src="${escapeHtml(ch.logo)}" alt="${escapeHtml(ch.name)}" loading="lazy" onerror="this.parentElement.innerHTML='<span class=tv-logo-fallback>📺</span>'">`
          : `<span class="tv-logo-fallback">📺</span>`}
      </div>
      <div class="tv-channel-info">
        <h3>${escapeHtml(ch.name)}</h3>
        <div class="tv-channel-meta">${escapeHtml(ch.country)} • ${escapeHtml(ch.language)}</div>
        <span class="tv-channel-category">${escapeHtml(ch.category)}</span>
      </div>
      <button class="tv-favorite" type="button" title="Favorite">${starred ? "★" : "☆"}</button>
      <button class="tv-play-button" type="button">▶ LIVE</button>
    `;
    card.querySelector(".tv-favorite").addEventListener("click", e => {
      e.stopPropagation();
      toggleFav(ch);
    });
    card.querySelector(".tv-play-button").addEventListener("click", () => playChannel(ch));
    frag.appendChild(card);
  });

  channelGridEl.innerHTML = "";
  channelGridEl.appendChild(frag);
}

function destroyPlayer() {
  if (hls) {
    hls.destroy();
    hls = null;
  }
  videoEl.pause();
  videoEl.removeAttribute("src");
  videoEl.load();
}

function playChannel(ch) {
  if (!ch || !ch.url) return;
  currentStream = ch;
  currentChannelEl.textContent = ch.name;
  tvStatusEl.textContent = "Buffering...";
  destroyPlayer();

  if (ch.url.includes(".m3u8") && window.Hls && window.Hls.isSupported()) {
    hls = new window.Hls({ enableWorker: true });
    hls.loadSource(ch.url);
    hls.attachMedia(videoEl);
    hls.on(window.Hls.Events.MANIFEST_PARSED, () => {
      videoEl.play().then(() => { tvStatusEl.textContent = "Live"; }).catch(() => { tvStatusEl.textContent = "Ready"; });
    });
    hls.on(window.Hls.Events.ERROR, (_, data) => {
      if (data && data.fatal) tvStatusEl.textContent = "Stream Unavailable";
    });
  } else {
    videoEl.src = ch.url;
    videoEl.play().then(() => { tvStatusEl.textContent = "Live"; }).catch(() => { tvStatusEl.textContent = "Stream Unavailable"; });
  }
}

async function loadWorldChannels() {
  tvStatusEl.textContent = "Loading World List...";
  try {
    const res = await fetch("https://iptv-org.github.io/iptv/index.m3u");
    if (!res.ok) throw new Error("Fetch failed");
    const text = await res.text();
    const parsed = parseM3U(text);
    if (parsed.length > 0) {
      channels = sortChannelsByPriority(parsed);
      tvStatusEl.textContent = `Loaded (${channels.length})`;
    } else {
      channels = sortChannelsByPriority(FALLBACK_CHANNELS);
      tvStatusEl.textContent = "Fallback Active";
    }
  } catch {
    channels = sortChannelsByPriority(FALLBACK_CHANNELS);
    tvStatusEl.textContent = "Fallback Active";
  }
  populateFilters(channels);
  applyFilters();
}

tvSearchEl.addEventListener("input", applyFilters);
countryFilterEl.addEventListener("change", applyFilters);
languageFilterEl.addEventListener("change", applyFilters);
categoryFilterEl.addEventListener("change", applyFilters);

showAllBtn.addEventListener("click", () => {
  favoritesOnly = false;
  showAllBtn.classList.add("active");
  showFavBtn.classList.remove("active");
  applyFilters();
});

showFavBtn.addEventListener("click", () => {
  favoritesOnly = true;
  showFavBtn.classList.add("active");
  showAllBtn.classList.remove("active");
  applyFilters();
});

retryBtn.addEventListener("click", () => {
  if (currentStream) playChannel(currentStream);
  else loadWorldChannels();
});

fullscreenBtn.addEventListener("click", () => {
  const target = videoEl.parentElement || videoEl;
  if (target.requestFullscreen) target.requestFullscreen().catch(() => {});
});

document.addEventListener("keydown", e => {
  if (["INPUT", "SELECT", "TEXTAREA"].includes(document.activeElement.tagName)) return;
  if (e.code === "Space") {
    e.preventDefault();
    if (videoEl.paused) videoEl.play().catch(() => {});
    else videoEl.pause();
  } else if (e.key.toLowerCase() === "f") {
    fullscreenBtn.click();
  } else if (e.key.toLowerCase() === "m") {
    videoEl.muted = !videoEl.muted;
  }
});

loadWorldChannels();