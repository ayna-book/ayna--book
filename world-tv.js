// ============================================================
// AYNA BOOK ★ WORLD LIVE TV
// File: world-tv.js
// Version: Strong HLS / IPTV Player
// Works with: world-tv.html
// ============================================================

const HLS_CDN =
  "https://cdn.jsdelivr.net/npm/hls.js@latest/dist/hls.min.js";

const IPTV_PLAYLIST =
  "https://iptv-org.github.io/iptv/index.m3u";

const FAVORITES_KEY = "ayna_world_tv_favorites_v1";
const CACHE_KEY = "ayna_world_tv_channels_v1";
const MAX_CACHE_AGE = 6 * 60 * 60 * 1000;

let hls = null;
let currentChannel = null;
let channels = [];
let filteredChannels = [];
let favorites = loadFavorites();
let hlsLoadingPromise = null;
let retryCount = 0;
let playlistLoaded = false;


// ============================================================
// HELPERS
// ============================================================

const $ = (id) => document.getElementById(id);

function safeText(value) {
  return String(value ?? "").trim();
}

function normalize(value) {
  return safeText(value).toLowerCase();
}

function escapeHTML(value) {
  return safeText(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function isHLS(url) {
  return /\.m3u8($|\?)/i.test(url);
}

function isMP4(url) {
  return /\.(mp4|webm|ogg)($|\?)/i.test(url);
}

function isPlayableURL(url) {
  return /^https?:\/\//i.test(url);
}


// ============================================================
// FAVORITES
// ============================================================

function loadFavorites() {
  try {
    const data = localStorage.getItem(FAVORITES_KEY);
    return new Set(JSON.parse(data || "[]"));
  } catch {
    return new Set();
  }
}

function saveFavorites() {
  try {
    localStorage.setItem(
      FAVORITES_KEY,
      JSON.stringify([...favorites])
    );
  } catch (_) {}
}

function toggleFavorite(id) {
  if (favorites.has(id)) {
    favorites.delete(id);
  } else {
    favorites.add(id);
  }

  saveFavorites();
  renderChannels();
}


// ============================================================
// HLS.JS LOADER
// ============================================================

function loadHLS() {
  if (window.Hls) {
    return Promise.resolve(window.Hls);
  }

  if (hlsLoadingPromise) {
    return hlsLoadingPromise;
  }

  hlsLoadingPromise = new Promise((resolve, reject) => {
    const existing = document.querySelector(
      'script[data-ayna-hls="true"]'
    );

    if (existing) {
      existing.addEventListener("load", () => {
        if (window.Hls) {
          resolve(window.Hls);
        } else {
          reject(new Error("HLS.js loaded but unavailable."));
        }
      });

      existing.addEventListener("error", () => {
        reject(new Error("Unable to load HLS.js."));
      });

      return;
    }

    const script = document.createElement("script");

    script.src = HLS_CDN;
    script.async = true;
    script.dataset.aynaHls = "true";

    script.onload = () => {
      if (window.Hls) {
        resolve(window.Hls);
      } else {
        reject(new Error("HLS.js is unavailable."));
      }
    };

    script.onerror = () => {
      reject(new Error("HLS.js download failed."));
    };

    document.head.appendChild(script);
  });

  return hlsLoadingPromise;
}


// ============================================================
// PLAYER STATUS
// ============================================================

function setStatus(message, type = "info") {
  const possibleIds = [
    "tvStatus",
    "playerStatus",
    "status",
    "streamStatus"
  ];

  let element = null;

  for (const id of possibleIds) {
    const found = $(id);
    if (found) {
      element = found;
      break;
    }
  }

  if (!element) return;

  element.textContent = message;

  element.dataset.status = type;

  if (type === "error") {
    element.style.color = "#ff6b6b";
  } else if (type === "success") {
    element.style.color = "#64ff9a";
  } else {
    element.style.color = "#ffd84d";
  }
}

function setPlayerTitle(channel) {
  const possibleIds = [
    "currentChannel",
    "channelTitle",
    "nowPlaying",
    "tvTitle"
  ];

  for (const id of possibleIds) {
    const element = $(id);

    if (element) {
      element.textContent =
        channel
          ? `${channel.flag || "📺"} ${channel.name}`
          : "Select a channel";
    }
  }
}


// ============================================================
// VIDEO ELEMENT
// ============================================================

function getVideo() {
  let video = $("tvVideo");

  if (!video) {
    video = document.querySelector("video");
  }

  if (!video) {
    console.error("AYNA TV: video element not found.");
    return null;
  }

  video.setAttribute("playsinline", "");
  video.setAttribute("controls", "");
  video.preload = "metadata";

  return video;
}


// ============================================================
// DESTROY PLAYER
// ============================================================

function destroyPlayer() {
  if (hls) {
    try {
      hls.destroy();
    } catch (_) {}

    hls = null;
  }

  const video = getVideo();

  if (!video) return;

  try {
    video.pause();
    video.removeAttribute("src");
    video.load();
  } catch (_) {}
}


// ============================================================
// PLAY HLS
// ============================================================

async function playHLS(url) {
  const video = getVideo();

  if (!video) {
    throw new Error("Video player not found.");
  }

  const Hls = await loadHLS();

  if (!Hls || !Hls.isSupported()) {
    throw new Error("HLS.js is not supported.");
  }

  destroyPlayer();

  hls = new Hls({
    enableWorker: true,

    lowLatencyMode: true,

    backBufferLength: 30,

    maxBufferLength: 30,

    maxMaxBufferLength: 60,

    liveSyncDurationCount: 3,

    liveMaxLatencyDurationCount: 8,

    manifestLoadingMaxRetry: 3,

    levelLoadingMaxRetry: 3,

    fragLoadingMaxRetry: 3,

    manifestLoadingRetryDelay: 1000,

    levelLoadingRetryDelay: 1000,

    fragLoadingRetryDelay: 1000
  });

  hls.attachMedia(video);

  hls.on(Hls.Events.MEDIA_ATTACHED, () => {
    setStatus("Connecting to live stream…", "info");

    hls.loadSource(url);
  });

  hls.on(Hls.Events.MANIFEST_PARSED, async () => {
    retryCount = 0;

    setStatus("● LIVE — Stream connected", "success");

    try {
      await video.play();
    } catch (_) {
      setStatus(
        "Stream ready. Press ▶ Play.",
        "success"
      );
    }
  });

  hls.on(Hls.Events.ERROR, async (_event, data) => {
    console.warn("AYNA HLS error:", data);

    if (!data.fatal) {
      return;
    }

    if (data.type === Hls.ErrorTypes.NETWORK_ERROR) {
      if (retryCount < 3) {
        retryCount++;

        setStatus(
          `Network problem. Reconnecting ${retryCount}/3…`,
          "info"
        );

        try {
          hls.startLoad();
        } catch (_) {}
      } else {
        setStatus(
          "Live stream unavailable. Try another channel.",
          "error"
        );
      }

      return;
    }

    if (data.type === Hls.ErrorTypes.MEDIA_ERROR) {
      if (retryCount < 3) {
        retryCount++;

        setStatus(
          `Recovering video ${retryCount}/3…`,
          "info"
        );

        try {
          hls.recoverMediaError();
        } catch (_) {}
      } else {
        setStatus(
          "Media error. Try another channel.",
          "error"
        );
      }

      return;
    }

    setStatus(
      "This stream cannot be played here.",
      "error"
    );
  });
}


// ============================================================
// NATIVE HLS
// ============================================================

async function playNativeHLS(url) {
  const video = getVideo();

  if (!video) {
    throw new Error("Video player not found.");
  }

  destroyPlayer();

  video.src = url;

  setStatus(
    "Connecting to live stream…",
    "info"
  );

  try {
    await video.play();

    setStatus(
      "● LIVE — Stream connected",
      "success"
    );
  } catch (_) {
    setStatus(
      "Stream ready. Press ▶ Play.",
      "success"
    );
  }
}


// ============================================================
// MP4 / DIRECT VIDEO
// ============================================================

async function playDirect(url) {
  const video = getVideo();

  if (!video) {
    throw new Error("Video player not found.");
  }

  destroyPlayer();

  video.src = url;

  setStatus(
    "Opening video…",
    "info"
  );

  try {
    await video.play();

    setStatus(
      "● PLAYING",
      "success"
    );
  } catch (_) {
    setStatus(
      "Video ready. Press ▶ Play.",
      "success"
    );
  }
}


// ============================================================
// PLAY CHANNEL
// ============================================================

async function playChannel(channel) {
  if (!channel) return;

  currentChannel = channel;

  setPlayerTitle(channel);

  setStatus(
    `Loading ${channel.name}…`,
    "info"
  );

  retryCount = 0;

  destroyPlayer();

  const urls = Array.isArray(channel.sources)
    ? channel.sources
    : [channel.url];

  const validUrls = urls.filter(isPlayableURL);

  if (!validUrls.length) {
    setStatus(
      "No playable stream is available.",
      "error"
    );

    return;
  }

  let lastError = null;

  for (const url of validUrls) {
    try {
      if (isHLS(url)) {
        const video = getVideo();

        if (
          video &&
          video.canPlayType(
            "application/vnd.apple.mpegurl"
          )
        ) {
          await playNativeHLS(url);
        } else {
          await playHLS(url);
        }

        return;
      }

      if (isMP4(url)) {
        await playDirect(url);
        return;
      }

      await playDirect(url);

      return;

    } catch (error) {
      console.warn(
        "AYNA TV source failed:",
        url,
        error
      );

      lastError = error;

      destroyPlayer();
    }
  }

  setStatus(
    "Unable to play this channel. The stream may be offline, blocked, or changed.",
    "error"
  );

  console.error(lastError);
}


// ============================================================
// CHANNEL DATA
// ============================================================

// Public / free streams.
// Stream availability can change.
// Replace/add sources when broadcasters change them.

const BUILT_IN_CHANNELS = [

  {
    id: "aljazeera-english",
    name: "Al Jazeera English",
    country: "Qatar",
    language: "English",
    category: "News",
    flag: "🇶🇦",
    sources: [
      "https://live-hls-web-aje-gcp.thehlive.com/AJE/04.m3u8",
      "https://live-hls-apps-aje-fa.getaj.net/AJE/index.m3u8",
      "https://live-hls-web-aje.getaj.net/AJE/index.m3u8"
    ]
  },

  {
    id: "aljazeera-arabic",
    name: "Al Jazeera Arabic",
    country: "Qatar",
    language: "Arabic",
    category: "News",
    flag: "🇶🇦",
    sources: [
      "https://live-hls-web-aja.getaj.net/AJA/index.m3u8"
    ]
  },

  {
    id: "bbc-news",
    name: "BBC News",
    country: "United Kingdom",
    language: "English",
    category: "News",
    flag: "🇬🇧",
    sources: [
      "https://vs-hls-push-uk.live.fastly.md.bbci.co.uk/x=4/i=urn:bbc:pips:service:bbc_news_channel_hd/iptv_hd_abr_v1.m3u8",
      "https://pb-iiczlgfysam0q.akamaized.net/v1/amcnetworks_bbcnews_1/samsungheadend_us/latest/main/hls/playlist.m3u8"
    ]
  }

];


// ============================================================
// M3U PARSER
// ============================================================

function parseM3U(text) {
  const lines = text
    .split(/\r?\n/)
    .map(line => line.trim())
    .filter(Boolean);

  const result = [];

  let currentInfo = null;

  for (let i = 0; i < lines.length; i++) {

    const line = lines[i];

    if (line.startsWith("#EXTINF")) {

      const nameMatch =
        line.match(/,(.*)$/);

      const name =
        nameMatch
          ? nameMatch[1].trim()
          : "Unknown Channel";

      const getAttr = (key) => {

        const regex =
          new RegExp(
            `${key}="([^"]*)"`
          );

        const match =
          line.match(regex);

        return match
          ? match[1]
          : "";
      };

      currentInfo = {
        name,

        tvgId:
          getAttr("tvg-id"),

        logo:
          getAttr("tvg-logo"),

        country:
          getAttr("tvg-country"),

        language:
          getAttr("tvg-language"),

        group:
          getAttr("group-title")
      };

      continue;
    }

    if (
      currentInfo &&
      !line.startsWith("#")
    ) {

      const url = line;

      if (isPlayableURL(url)) {

        const id =
          (
            currentInfo.tvgId ||
            currentInfo.name
          )
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, "-")
          .replace(/^-|-$/g, "");

        result.push({

          id:
            `iptv-${id}-${result.length}`,

          name:
            currentInfo.name,

          country:
            currentInfo.country ||
            "International",

          language:
            currentInfo.language ||
            "Unknown",

          category:
            currentInfo.group ||
            "Live TV",

          logo:
            currentInfo.logo,

          flag:
            "📺",

          sources:
            [url]

        });
      }

      currentInfo = null;
    }
  }

  return result;
}


// ============================================================
// LOAD REMOTE IPTV PLAYLIST
// ============================================================

async function loadIPTVPlaylist() {

  if (playlistLoaded) {
    return;
  }

  setStatus(
    "Loading world TV channels…",
    "info"
  );

  try {

    const controller =
      new AbortController();

    const timeout =
      setTimeout(
        () => controller.abort(),
        20000
      );

    const response =
      await fetch(
        IPTV_PLAYLIST,
        {
          method: "GET",
          cache: "no-store",
          signal: controller.signal
        }
      );

    clearTimeout(timeout);

    if (!response.ok) {
      throw new Error(
        `Playlist HTTP ${response.status}`
      );
    }

    const text =
      await response.text();

    const remoteChannels =
      parseM3U(text);

    if (!remoteChannels.length) {
      throw new Error(
        "No channels found."
      );
    }

    const map =
      new Map();

    [
      ...BUILT_IN_CHANNELS,
      ...remoteChannels
    ].forEach(channel => {

      if (!channel.id) return;

      if (!map.has(channel.id)) {
        map.set(
          channel.id,
          channel
        );
      }
    });

    channels =
      [...map.values()];

    playlistLoaded = true;

    cacheChannels(channels);

    populateFilters();

    applyFilters();

    setStatus(
      `${channels.length.toLocaleString()} channels loaded`,
      "success"
    );

  } catch (error) {

    console.warn(
      "World IPTV playlist failed:",
      error
    );

    const cached =
      loadCachedChannels();

    if (cached.length) {

      channels =
        cached;

      playlistLoaded =
        true;

      populateFilters();

      applyFilters();

      setStatus(
        `${channels.length.toLocaleString()} cached channels loaded`,
        "success"
      );

      return;
    }

    channels =
      [...BUILT_IN_CHANNELS];

    populateFilters();

    applyFilters();

    setStatus(
      "Online world playlist unavailable. Showing available built-in channels.",
      "error"
    );
  }
}


// ============================================================
// CACHE
// ============================================================

function cacheChannels(data) {

  try {

    localStorage.setItem(
      CACHE_KEY,
      JSON.stringify({
        savedAt: Date.now(),
        channels: data
      })
    );

  } catch (_) {}
}

function loadCachedChannels() {

  try {

    const raw =
      localStorage.getItem(
        CACHE_KEY
      );

    if (!raw) {
      return [];
    }

    const parsed =
      JSON.parse(raw);

    if (
      !parsed.savedAt ||
      !Array.isArray(parsed.channels)
    ) {
      return [];
    }

    if (
      Date.now() -
      parsed.savedAt >
      MAX_CACHE_AGE
    ) {
      return [];
    }

    return parsed.channels;

  } catch (_) {

    return [];
  }
}


// ============================================================
// FIND ELEMENTS
// ============================================================

function findChannelContainer() {

  const ids = [
    "channelGrid",
    "channelsGrid",
    "tvGrid",
    "channelList",
    "tvChannels",
    "channels"
  ];

  for (const id of ids) {

    const element = $(id);

    if (element) {
      return element;
    }
  }

  return null;
}


// ============================================================
// CREATE CHANNEL CARD
// ============================================================

function createChannelCard(channel) {

  const card =
    document.createElement("article");

  card.className =
    "tv-channel-card";

  card.dataset.id =
    channel.id;

  const isFav =
    favorites.has(channel.id);

  const logo =
    channel.logo
      ? `<img
           src="${escapeHTML(channel.logo)}"
           alt=""
           loading="lazy"
           onerror="this.style.display='none'"
         >`
      : `<div class="tv-logo-fallback">
           ${escapeHTML(channel.flag || "📺")}
         </div>`;

  card.innerHTML = `

    <div class="tv-channel-logo">
      ${logo}
    </div>

    <div class="tv-channel-info">

      <h3>
        ${escapeHTML(channel.name)}
      </h3>

      <div class="tv-channel-meta">
        ${escapeHTML(channel.country || "International")}
        •
        ${escapeHTML(channel.language || "Unknown")}
      </div>

      <div class="tv-channel-category">
        ${escapeHTML(channel.category || "Live TV")}
      </div>

    </div>

    <button
      class="tv-favorite"
      type="button"
      aria-label="Favorite"
      title="Favorite"
    >
      ${isFav ? "★" : "☆"}
    </button>

    <button
      class="tv-play-button"
      type="button"
    >
      ▶ LIVE
    </button>

  `;

  const playButton =
    card.querySelector(
      ".tv-play-button"
    );

  const favoriteButton =
    card.querySelector(
      ".tv-favorite"
    );

  playButton.addEventListener(
    "click",
    () => {
      playChannel(channel);

      window.scrollTo({
        top: 0,
        behavior: "smooth"
      });
    }
  );

  favoriteButton.addEventListener(
    "click",
    event => {

      event.stopPropagation();

      toggleFavorite(
        channel.id
      );
    }
  );

  card.addEventListener(
    "dblclick",
    () => {
      playChannel(channel);
    }
  );

  return card;
}


// ============================================================
// RENDER CHANNELS
// ============================================================

function renderChannels() {

  const container =
    findChannelContainer();

  if (!container) {
    console.warn(
      "AYNA TV: channel container not found."
    );

    return;
  }

  container.innerHTML = "";

  if (!filteredChannels.length) {

    container.innerHTML = `

      <div class="tv-empty">

        <div style="font-size:48px">
          📺
        </div>

        <h2>
          No channels found
        </h2>

        <p>
          Try another search, country,
          language or category.
        </p>

      </div>

    `;

    return;
  }

  const fragment =
    document.createDocumentFragment();

  filteredChannels.forEach(
    channel => {

      fragment.appendChild(
        createChannelCard(channel)
      );

    }
  );

  container.appendChild(
    fragment
  );

  updateCount();
}


// ============================================================
// FILTERS
// ============================================================

function findSearchInput() {

  const ids = [
    "tvSearch",
    "searchTV",
    "channelSearch",
    "searchInput",
    "search"
  ];

  for (const id of ids) {

    const element = $(id);

    if (element) {
      return element;
    }
  }

  return null;
}

function findCountrySelect() {

  const ids = [
    "countryFilter",
    "tvCountry",
    "countrySelect"
  ];

  for (const id of ids) {

    const element = $(id);

    if (element) {
      return element;
    }
  }

  return null;
}

function findLanguageSelect() {

  const ids = [
    "languageFilter",
    "tvLanguage",
    "languageSelect"
  ];

  for (const id of ids) {

    const element = $(id);

    if (element) {
      return element;
    }
  }

  return null;
}

function findCategorySelect() {

  const ids = [
    "categoryFilter",
    "tvCategory",
    "categorySelect"
  ];

  for (const id of ids) {

    const element = $(id);

    if (element) {
      return element;
    }
  }

  return null;
}


function applyFilters() {

  const searchInput =
    findSearchInput();

  const countrySelect =
    findCountrySelect();

  const languageSelect =
    findLanguageSelect();

  const categorySelect =
    findCategorySelect();

  const search =
    normalize(
      searchInput
        ? searchInput.value
        : ""
    );

  const country =
    normalize(
      countrySelect
        ? countrySelect.value
        : ""
    );

  const language =
    normalize(
      languageSelect
        ? languageSelect.value
        : ""
    );

  const category =
    normalize(
      categorySelect
        ? categorySelect.value
        : ""
    );

  filteredChannels =
    channels.filter(channel => {

      const haystack =
        normalize(
          [
            channel.name,
            channel.country,
            channel.language,
            channel.category
          ].join(" ")
        );

      if (
        search &&
        !haystack.includes(search)
      ) {
        return false;
      }

      if (
        country &&
        country !== "all" &&
        normalize(channel.country) !== country
      ) {
        return false;
      }

      if (
        language &&
        language !== "all" &&
        normalize(channel.language) !== language
      ) {
        return false;
      }

      if (
        category &&
        category !== "all" &&
        normalize(channel.category) !== category
      ) {
        return false;
      }

      return true;
    });

  renderChannels();
}


// ============================================================
// POPULATE FILTERS
// ============================================================

function populateSelect(
  select,
  values,
  placeholder
) {

  if (!select) return;

  const oldValue =
    select.value;

  select.innerHTML = "";

  const allOption =
    document.createElement("option");

  allOption.value = "";
  allOption.textContent =
    placeholder;

  select.appendChild(
    allOption
  );

  values
    .sort(
      (a, b) =>
        a.localeCompare(
          b,
          undefined,
          {
            sensitivity: "base"
          }
        )
    )
    .forEach(value => {

      const option =
        document.createElement("option");

      option.value =
        value;

      option.textContent =
        value;

      select.appendChild(
        option
      );
    });

  if (
    [...select.options]
      .some(
        option =>
          option.value === oldValue
      )
  ) {
    select.value =
      oldValue;
  }
}


function populateFilters() {

  const countries =
    new Set();

  const languages =
    new Set();

  const categories =
    new Set();

  channels.forEach(channel => {

    if (channel.country) {
      countries.add(
        channel.country
      );
    }

    if (channel.language) {
      languages.add(
        channel.language
      );
    }

    if (channel.category) {
      categories.add(
        channel.category
      );
    }
  });

  populateSelect(
    findCountrySelect(),
    [...countries],
    "🌍 All Countries"
  );

  populateSelect(
    findLanguageSelect(),
    [...languages],
    "🗣 All Languages"
  );

  populateSelect(
    findCategorySelect(),
    [...categories],
    "📺 All Categories"
  );
}


// ============================================================
// COUNT
// ============================================================

function updateCount() {

  const ids = [
    "channelCount",
    "tvCount",
    "resultCount",
    "totalChannels"
  ];

  for (const id of ids) {

    const element = $(id);

    if (element) {

      element.textContent =
        filteredChannels.length.toLocaleString();

    }
  }
}


// ============================================================
// EVENTS
// ============================================================

function setupFilters() {

  const search =
    findSearchInput();

  const country =
    findCountrySelect();

  const language =
    findLanguageSelect();

  const category =
    findCategorySelect();

  if (search) {

    search.addEventListener(
      "input",
      applyFilters
    );
  }

  if (country) {

    country.addEventListener(
      "change",
      applyFilters
    );
  }

  if (language) {

    language.addEventListener(
      "change",
      applyFilters
    );
  }

  if (category) {

    category.addEventListener(
      "change",
      applyFilters
    );
  }
}


// ============================================================
// FAVORITES FILTER
// ============================================================

function showFavoritesOnly() {

  filteredChannels =
    channels.filter(
      channel =>
        favorites.has(channel.id)
    );

  renderChannels();
}


// ============================================================
// FULLSCREEN
// ============================================================

function setupFullscreen() {

  const buttons = [

    $("fullscreenBtn"),
    $("tvFullscreen"),
    $("playerFullscreen")

  ].filter(Boolean);

  buttons.forEach(button => {

    button.addEventListener(
      "click",
      async () => {

        const video =
          getVideo();

        if (!video) return;

        try {

          if (
            document.fullscreenElement
          ) {

            await document.exitFullscreen();

            return;
          }

          if (
            video.requestFullscreen
          ) {

            await video.requestFullscreen();

            return;
          }

          if (
            video.webkitEnterFullscreen
          ) {

            video.webkitEnterFullscreen();

          }

        } catch (error) {

          console.warn(
            "Fullscreen error:",
            error
          );
        }
      }
    );
  });
}


// ============================================================
// PLAYER EVENTS
// ============================================================

function setupPlayerEvents() {

  const video =
    getVideo();

  if (!video) return;

  video.addEventListener(
    "playing",
    () => {

      setStatus(
        "● LIVE",
        "success"
      );

    }
  );

  video.addEventListener(
    "waiting",
    () => {

      setStatus(
        "Buffering live stream…",
        "info"
      );

    }
  );

  video.addEventListener(
    "stalled",
    () => {

      setStatus(
        "Stream stalled. Reconnecting…",
        "info"
      );

    }
  );

  video.addEventListener(
    "error",
    () => {

      setStatus(
        "Video error. Try another channel.",
        "error"
      );

    }
  );

  video.addEventListener(
    "ended",
    () => {

      setStatus(
        "Stream ended.",
        "error"
      );

    }
  );
}


// ============================================================
// KEYBOARD SHORTCUTS
// ============================================================

function setupKeyboard() {

  document.addEventListener(
    "keydown",
    event => {

      if (
        event.target &&
        (
          event.target.tagName === "INPUT" ||
          event.target.tagName === "TEXTAREA" ||
          event.target.tagName === "SELECT"
        )
      ) {
        return;
      }

      const video =
        getVideo();

      if (!video) return;

      if (
        event.key === " "
      ) {

        event.preventDefault();

        if (video.paused) {
          video.play().catch(() => {});
        } else {
          video.pause();
        }
      }

      if (
        event.key.toLowerCase() === "f"
      ) {

        if (
          video.requestFullscreen
        ) {
          video.requestFullscreen()
            .catch(() => {});
        }
      }

      if (
        event.key.toLowerCase() === "m"
      ) {

        video.muted =
          !video.muted;
      }
    }
  );
}


// ============================================================
// RETRY CURRENT CHANNEL
// ============================================================

function retryCurrentChannel() {

  if (!currentChannel) {

    setStatus(
      "Select a channel first.",
      "error"
    );

    return;
  }

  playChannel(
    currentChannel
  );
}


// ============================================================
// EXTERNAL BUTTON SUPPORT
// ============================================================

function setupExtraButtons() {

  const retryButtons = [
    $("retryBtn"),
    $("retryStream"),
    $("reloadStream")
  ].filter(Boolean);

  retryButtons.forEach(button => {

    button.addEventListener(
      "click",
      retryCurrentChannel
    );

  });

  const favoriteButtons = [
    $("favoritesBtn"),
    $("showFavorites")
  ].filter(Boolean);

  favoriteButtons.forEach(button => {

    button.addEventListener(
      "click",
      showFavoritesOnly
    );

  });

  const allButtons = [
    $("allChannelsBtn"),
    $("showAllChannels")
  ].filter(Boolean);

  allButtons.forEach(button => {

    button.addEventListener(
      "click",
      () => {

        applyFilters();

      }
    );

  });
}


// ============================================================
// ADD MINIMUM CARD CSS
// ============================================================

function injectRequiredCSS() {

  const style =
    document.createElement("style");

  style.id =
    "ayna-world-tv-runtime-css";

  style.textContent = `

    .tv-channel-card {
      position: relative;
      display: grid;
      grid-template-columns: 72px 1fr;
      gap: 12px;
      padding: 14px;
      margin-bottom: 12px;
      border: 1px solid rgba(212,175,55,.55);
      border-radius: 16px;
      background:
        linear-gradient(
          145deg,
          rgba(20,31,58,.98),
          rgba(5,10,24,.98)
        );
      color: white;
      cursor: pointer;
      transition:
        transform .18s ease,
        border-color .18s ease,
        box-shadow .18s ease;
    }

    .tv-channel-card:hover {
      transform: translateY(-2px);
      border-color: #ffd84d;
      box-shadow:
        0 10px 35px
        rgba(0,0,0,.35);
    }

    .tv-channel-logo {
      width: 72px;
      height: 72px;
      border-radius: 14px;
      overflow: hidden;
      display: flex;
      align-items: center;
      justify-content: center;
      background: #081329;
      border: 1px solid rgba(255,216,77,.35);
    }

    .tv-channel-logo img {
      width: 100%;
      height: 100%;
      object-fit: contain;
    }

    .tv-logo-fallback {
      font-size: 34px;
    }

    .tv-channel-info {
      min-width: 0;
      padding-right: 42px;
    }

    .tv-channel-info h3 {
      margin: 0 0 6px;
      color: white;
      font-size: 19px;
      line-height: 1.2;
    }

    .tv-channel-meta {
      color: #dce4f5;
      font-size: 13px;
      line-height: 1.5;
    }

    .tv-channel-category {
      display: inline-block;
      margin-top: 6px;
      padding: 4px 8px;
      border-radius: 999px;
      background: rgba(212,175,55,.12);
      color: #ffd84d;
      font-size: 11px;
    }

    .tv-favorite {
      position: absolute;
      top: 10px;
      right: 10px;
      border: 0;
      background: transparent;
      color: #ffd84d;
      font-size: 25px;
      cursor: pointer;
    }

    .tv-play-button {
      grid-column: 1 / -1;
      width: 100%;
      min-height: 48px;
      border: 1px solid #ffd84d;
      border-radius: 12px;
      background: #0c1833;
      color: white;
      font-weight: 800;
      font-size: 15px;
      cursor: pointer;
    }

    .tv-play-button:hover {
      background: #152b58;
    }

    .tv-empty {
      text-align: center;
      padding: 50px 20px;
      color: white;
    }

    @media (min-width: 700px) {

      .tv-channel-card {
        grid-template-columns: 82px 1fr;
      }

      .tv-channel-logo {
        width: 82px;
        height: 82px;
      }

    }

  `;

  document.head.appendChild(
    style
  );
}


// ============================================================
// INITIALIZE
// ============================================================

async function initWorldTV() {

  console.log(
    "AYNA BOOK ★ World TV initializing…"
  );

  injectRequiredCSS();

  setupFilters();

  setupFullscreen();

  setupPlayerEvents();

  setupKeyboard();

  setupExtraButtons();

  channels =
    [...BUILT_IN_CHANNELS];

  filteredChannels =
    [...channels];

  populateFilters();

  renderChannels();

  await loadIPTVPlaylist();

  console.log(
    "AYNA BOOK ★ World TV ready."
  );
}


// ============================================================
// GLOBAL API
// ============================================================

window.AYNA_WORLD_TV = {

  playChannel,

  retryCurrentChannel,

  loadIPTVPlaylist,

  applyFilters,

  showFavoritesOnly,

  toggleFavorite,

  getChannels: () =>
    [...channels],

  getCurrentChannel: () =>
    currentChannel,

  stop: () => {
    destroyPlayer();

    setStatus(
      "Player stopped.",
      "info"
    );
  }

};


// ============================================================
// START
// ============================================================

if (
  document.readyState === "loading"
) {

  document.addEventListener(
    "DOMContentLoaded",
    initWorldTV,
    {
      once: true
    }
  );

} else {

  initWorldTV();

}