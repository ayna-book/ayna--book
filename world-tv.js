const FALLBACK_CHANNELS = [
  { id: "fb-1", name: "Test Stream Mux", country: "INT", language: "English", category: "General", logo: "", url: "https://test-streams.mux.dev/x36xhzz/x36xhzz.m3u8" },
  { id: "fb-2", name: "DW English", country: "DE", language: "English", category: "News", logo: "", url: "https://dwamdstream102.akamaized.net/hls/live/2015525/dwstream102/index.m3u8" },
  { id: "fb-3", name: "France 24 English", country: "FR", language: "English", category: "News", logo: "", url: "https://stream.france24.com/hls/live/2037279/F24_EN_HI_HLS/master.m3u8" },
  { id: "fb-4", name: "Al Jazeera English", country: "QA", language: "English", category: "News", logo: "", url: "https://live-hls-web-aje.getaj.net/AJE/index.m3u8" }
];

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

let channels = [...FALLBACK_CHANNELS];
let filtered = [...FALLBACK_CHANNELS];
let favoritesOnly = false;
let currentStream = null;
let hls = null;

function escapeHtml(str) {
  return String(str || "").replace(/[&<>"']/g, s => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  }[s]));
}

function getFavs() {
  try {
    return JSON.parse(localStorage.getItem(FAV_KEY) || "[]");
  } catch {
    return [];
  }
}

function setFavs(list) {
  try {
    localStorage.setItem(FAV_KEY, JSON.stringify(list));
  } catch {}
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
  renderChannels();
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
  const countries = [...new Set(list.map(c => c.country).filter(Boolean))].sort();
  const languages = [...new Set(list.map(c => c.language).filter(Boolean))].sort();
  const categories = [...new Set(list.map(c => c.category).filter(Boolean))].sort();

  if (countryFilterEl) {
    countryFilterEl.innerHTML = `<option value="">🌍 All Countries (${countries.length})</option>` +
      countries.map(v => `<option value="${escapeHtml(v)}">${escapeHtml(v)}</option>`).join("");
  }
  if (languageFilterEl) {
    languageFilterEl.innerHTML = `<option value="">🗣 All Languages (${languages.length})</option>` +
      languages.map(v => `<option value="${escapeHtml(v)}">${escapeHtml(v)}</option>`).join("");
  }
  if (categoryFilterEl) {
    categoryFilterEl.innerHTML = `<option value="">📺 All Categories (${categories.length})</option>` +
      categories.map(v => `<option value="${escapeHtml(v)}">${escapeHtml(v)}</option>`).join("");
  }
}

function applyFilters() {
  const q = (tvSearchEl?.value || "").trim().toLowerCase();
  const c = countryFilterEl?.value || "";
  const l = languageFilterEl?.value || "";
  const cat = categoryFilterEl?.value || "";
  const base = favoritesOnly ? getFavs() : channels;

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
  if (channelCountEl) channelCountEl.textContent = String(filtered.length);
  if (!channelGridEl) return;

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

    card.querySelector(".tv-favorite")?.addEventListener("click", e => {
      e.stopPropagation();
      toggleFav(ch);
    });

    card.querySelector(".tv-play-button")?.addEventListener("click", () => playChannel(ch));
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
  if (videoEl) {
    videoEl.pause();
    videoEl.removeAttribute("src");
    videoEl.load();
  }
}

function playChannel(ch) {
  if (!ch || !ch.url || !videoEl) return;
  currentStream = ch;
  if (currentChannelEl) currentChannelEl.textContent = ch.name;
  if (tvStatusEl) tvStatusEl.textContent = "Buffering...";
  destroyPlayer();

  if (ch.url.includes(".m3u8") && window.Hls && window.Hls.isSupported()) {
    hls = new window.Hls({ enableWorker: true });
    hls.loadSource(ch.url);
    hls.attachMedia(videoEl);
    hls.on(window.Hls.Events.MANIFEST_PARSED, () => {
      videoEl.play()
        .then(() => { if (tvStatusEl) tvStatusEl.textContent = "Live"; })
        .catch(() => { if (tvStatusEl) tvStatusEl.textContent = "Ready"; });
    });
    hls.on(window.Hls.Events.ERROR, (_, data) => {
      if (data && data.fatal && tvStatusEl) {
        tvStatusEl.textContent = "Stream Unavailable";
      }
    });
  } else {
    videoEl.src = ch.url;
    videoEl.play()
      .then(() => { if (tvStatusEl) tvStatusEl.textContent = "Live"; })
      .catch(() => { if (tvStatusEl) tvStatusEl.textContent = "Stream Unavailable"; });
  }
}

async function loadWorldChannels() {
  if (tvStatusEl) tvStatusEl.textContent = "Loading World List...";
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 12000);

  try {
    const res = await fetch("https://iptv-org.github.io/iptv/index.m3u", { signal: controller.signal });
    if (!res.ok) throw new Error("Fetch failed");
    const text = await res.text();
    const parsed = parseM3U(text);
    if (parsed.length > 0) {
      channels = parsed;
      if (tvStatusEl) tvStatusEl.textContent = `Loaded (${channels.length})`;
    } else {
      channels = [...FALLBACK_CHANNELS];
      if (tvStatusEl) tvStatusEl.textContent = "Fallback Active";
    }
  } catch {
    channels = [...FALLBACK_CHANNELS];
    if (tvStatusEl) tvStatusEl.textContent = "Fallback Active";
  } finally {
    clearTimeout(timer);
  }

  populateFilters(channels);
  applyFilters();
}

function showAllChannelsMode() {
  favoritesOnly = false;
  showAllBtn?.classList.add("active");
  showFavBtn?.classList.remove("active");
  applyFilters();
}

function showFavoritesOnly() {
  favoritesOnly = true;
  showFavBtn?.classList.add("active");
  showAllBtn?.classList.remove("active");
  applyFilters();
}

window.AYNA_WORLD_TV = {
  applyFilters,
  showFavoritesOnly,
  showAllChannels: showAllChannelsMode,
  reload: loadWorldChannels
};

tvSearchEl?.addEventListener("input", applyFilters);
countryFilterEl?.addEventListener("change", applyFilters);
languageFilterEl?.addEventListener("change", applyFilters);
categoryFilterEl?.addEventListener("change", applyFilters);
showAllBtn?.addEventListener("click", showAllChannelsMode);
showFavBtn?.addEventListener("click", showFavoritesOnly);

retryBtn?.addEventListener("click", () => {
  if (currentStream) playChannel(currentStream);
  else loadWorldChannels();
});

fullscreenBtn?.addEventListener("click", () => {
  const target = videoEl?.parentElement || videoEl;
  if (target?.requestFullscreen) target.requestFullscreen().catch(() => {});
});

document.addEventListener("keydown", e => {
  if (!videoEl) return;
  const activeTag = document.activeElement?.tagName || "";
  if (["INPUT", "SELECT", "TEXTAREA"].includes(activeTag)) return;

  if (e.code === "Space") {
    e.preventDefault();
    if (videoEl.paused) videoEl.play().catch(() => {});
    else videoEl.pause();
  } else if (e.key.toLowerCase() === "f") {
    fullscreenBtn?.click();
  } else if (e.key.toLowerCase() === "m") {
    videoEl.muted = !videoEl.muted;
  }
});

loadWorldChannels();