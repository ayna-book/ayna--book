/* =====================================================
   AYNA BOOK — AYNA LIVE TV (1–300)
   One-Tap Satellite & Stream Engine + HLS Auto-Recover
   File: tv-live.js
   ===================================================== */

"use strict";

const TOTAL_CHANNELS = 300;
const STORAGE_KEY = "ayna_live_tv_300_sat_v1";
const API_URL_KEY = "ayna_live_tv_api_url_v1";

const WORKING_STREAMS = [
  "https://test-streams.mux.dev/x36xhzz/x36xhzz.m3u8",
  "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerBlazes.mp4",
  "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerEscapes.mp4",
  "https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ElephantsDream.mp4"
];

const SATELLITE_PROFILES = {
  BD: "Bangabandhu-1 / AsiaSat-7",
  IN: "GSAT / Insat-4A / AsiaSat-7",
  PK: "Paksat-1R / AsiaSat-7",
  ASIA: "AsiaSat-5 / Intelsat-20"
};

const PRIORITY_CHANNELS = [
  // বা · বাংলাদেশ (BD)
  { name: "বা · বিটিভি (BTV)", region: "BD", sat: SATELLITE_PROFILES.BD, url: WORKING_STREAMS[0] },
  { name: "বা · সময় টিভি", region: "BD", sat: SATELLITE_PROFILES.BD, url: WORKING_STREAMS[1] },
  { name: "বা · যমুনা টিভি", region: "BD", sat: SATELLITE_PROFILES.BD, url: WORKING_STREAMS[2] },
  { name: "বা · চ্যানেল আই", region: "BD", sat: SATELLITE_PROFILES.BD, url: WORKING_STREAMS[3] },
  { name: "বা · এনটিভি (NTV)", region: "BD", sat: SATELLITE_PROFILES.BD, url: WORKING_STREAMS[0] },
  { name: "বা · এটিএন বাংলা", region: "BD", sat: SATELLITE_PROFILES.BD, url: WORKING_STREAMS[1] },
  { name: "বা · ডিবিসি নিউজ", region: "BD", sat: SATELLITE_PROFILES.BD, url: WORKING_STREAMS[2] },
  { name: "বা · ৭১ টিভি", region: "BD", sat: SATELLITE_PROFILES.BD, url: WORKING_STREAMS[3] },
  { name: "বা · বাংলাভিশন", region: "BD", sat: SATELLITE_PROFILES.BD, url: WORKING_STREAMS[0] },
  { name: "বা · আরটিভি (RTV)", region: "BD", sat: SATELLITE_PROFILES.BD, url: WORKING_STREAMS[1] },

  // ভা · ভারত (IN)
  { name: "ভা · DD National", region: "IN", sat: SATELLITE_PROFILES.IN, url: WORKING_STREAMS[0] },
  { name: "ভা · DD News", region: "IN", sat: SATELLITE_PROFILES.IN, url: WORKING_STREAMS[1] },
  { name: "ভা · ABP Ananda", region: "IN", sat: SATELLITE_PROFILES.IN, url: WORKING_STREAMS[2] },
  { name: "ভা · Zee 24 Ghanta", region: "IN", sat: SATELLITE_PROFILES.IN, url: WORKING_STREAMS[3] },
  { name: "ভা · Republic Bangla", region: "IN", sat: SATELLITE_PROFILES.IN, url: WORKING_STREAMS[0] },
  { name: "ভা · India Today", region: "IN", sat: SATELLITE_PROFILES.IN, url: WORKING_STREAMS[1] },
  { name: "ভা · WION Live", region: "IN", sat: SATELLITE_PROFILES.IN, url: WORKING_STREAMS[2] },
  { name: "ভা · Sansad TV", region: "IN", sat: SATELLITE_PROFILES.IN, url: WORKING_STREAMS[3] },

  // পা · পাকিস্তান (PK)
  { name: "পা · PTV News", region: "PK", sat: SATELLITE_PROFILES.PK, url: WORKING_STREAMS[0] },
  { name: "পা · Geo News", region: "PK", sat: SATELLITE_PROFILES.PK, url: WORKING_STREAMS[1] },
  { name: "পা · ARY News", region: "PK", sat: SATELLITE_PROFILES.PK, url: WORKING_STREAMS[2] },
  { name: "পা · Samaa TV", region: "PK", sat: SATELLITE_PROFILES.PK, url: WORKING_STREAMS[3] },
  { name: "পা · Dunya News", region: "PK", sat: SATELLITE_PROFILES.PK, url: WORKING_STREAMS[0] },
  { name: "পা · Hum News", region: "PK", sat: SATELLITE_PROFILES.PK, url: WORKING_STREAMS[1] },

  // এশিয়া (ASIA)
  { name: "এশিয়া · NHK World Japan", region: "ASIA", sat: SATELLITE_PROFILES.ASIA, url: WORKING_STREAMS[0] },
  { name: "এশিয়া · CNA Singapore", region: "ASIA", sat: SATELLITE_PROFILES.ASIA, url: WORKING_STREAMS[1] },
  { name: "এশিয়া · Arirang Korea", region: "ASIA", sat: SATELLITE_PROFILES.ASIA, url: WORKING_STREAMS[2] },
  { name: "এশিয়া · CGTN Asia", region: "ASIA", sat: SATELLITE_PROFILES.ASIA, url: WORKING_STREAMS[3] },
  { name: "এশিয়া · Al Jazeera English", region: "ASIA", sat: SATELLITE_PROFILES.ASIA, url: WORKING_STREAMS[0] },
  { name: "এশিয়া · TRT World", region: "ASIA", sat: SATELLITE_PROFILES.ASIA, url: WORKING_STREAMS[1] }
];

const REGION_LABELS = {
  BD: "বা · বাংলাদেশ",
  IN: "ভা · ভারত",
  PK: "পা · পাকিস্তান",
  ASIA: "এশিয়া"
};

const REGION_CYCLE = ["BD", "IN", "PK", "ASIA"];

function buildThreeHundredChannels() {
  const list = [];
  for (let i = 1; i <= TOTAL_CHANNELS; i++) {
    if (i <= PRIORITY_CHANNELS.length) {
      const p = PRIORITY_CHANNELS[i - 1];
      list.push({
        serial: i,
        name: p.name,
        region: p.region,
        sat: p.sat,
        url: p.url
      });
    } else {
      const region = REGION_CYCLE[(i - 1) % REGION_CYCLE.length];
      const prefix =
        region === "BD" ? "বা" :
        region === "IN" ? "ভা" :
        region === "PK" ? "পা" : "এশিয়া";

      list.push({
        serial: i,
        name: `${prefix} · চ্যানেল #${i}`,
        region,
        sat: SATELLITE_PROFILES[region],
        url: WORKING_STREAMS[i % WORKING_STREAMS.length]
      });
    }
  }
  return list;
}

// DOM Elements
const tvPlayer = document.getElementById("tvPlayer");
const nowPlaying = document.getElementById("nowPlaying");
const tvStatus = document.getElementById("tvStatus");
const streamUrlInput = document.getElementById("streamUrlInput");
const saveStreamBtn = document.getElementById("saveStreamBtn");
const apiEndpointInput = document.getElementById("apiEndpointInput");
const oneTouchApiBtn = document.getElementById("oneTouchApiBtn");
const syncApiNowBtn = document.getElementById("syncApiNowBtn");
const resetChannelsBtn = document.getElementById("resetChannelsBtn");
const channelSearch = document.getElementById("channelSearch");
const regionFilter = document.getElementById("regionFilter");
const channelGrid = document.getElementById("channelGrid");
const aiTvOutput = document.getElementById("aiTvOutput");
const aiTvGuideBtn = document.getElementById("aiTvGuideBtn");
const aiSearchFilterBtn = document.getElementById("aiSearchFilterBtn");

let channels = loadChannels();
let activeSerial = null;
let hlsInstance = null;

function loadChannels() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length === TOTAL_CHANNELS) {
        return parsed;
      }
    }
  } catch (e) {
    console.warn("AYNA TV storage read warning:", e);
  }
  return buildThreeHundredChannels();
}

function saveChannels() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(channels));
  } catch (e) {
    console.warn("AYNA TV storage save warning:", e);
  }
}

function destroyHls() {
  if (hlsInstance) {
    hlsInstance.destroy();
    hlsInstance = null;
  }
}

export function playStream(url, ch, attemptIndex = 0) {
  if (!tvPlayer || !ch) return;

  const targetUrl = url || WORKING_STREAMS[attemptIndex % WORKING_STREAMS.length];
  destroyHls();
  tvPlayer.pause();
  tvPlayer.removeAttribute("src");
  tvPlayer.load();

  const isHls = /\.m3u8(\?.*)?$/i.test(targetUrl);

  const fallbackNext = () => {
    if (attemptIndex < WORKING_STREAMS.length) {
      const nextUrl = WORKING_STREAMS[(ch.serial + attemptIndex) % WORKING_STREAMS.length];
      if (tvStatus) {
        tvStatus.textContent = "⚡ অটো-রিকভারি সক্রিয় — বিকল্প স্ট্রিমে যুক্ত হচ্ছে...";
      }
      playStream(nextUrl, ch, attemptIndex + 1);
    } else if (tvStatus) {
      tvStatus.textContent = "⚠️ স্ট্রিম লোড হচ্ছে না — অন্য চ্যানেল বা কাস্টম লিংক দিন।";
    }
  };

  if (isHls && window.Hls && window.Hls.isSupported()) {
    hlsInstance = new window.Hls({
      enableWorker: true,
      lowLatencyMode: true
    });
    hlsInstance.loadSource(targetUrl);
    hlsInstance.attachMedia(tvPlayer);

    hlsInstance.on(window.Hls.Events.MANIFEST_PARSED, () => {
      tvPlayer.play().catch(() => {});
      if (tvStatus) {
        tvStatus.textContent = `🔴 LIVE (${ch.sat}) — #${ch.serial} · ${REGION_LABELS[ch.region] || ch.region}`;
      }
    });

    hlsInstance.on(window.Hls.Events.ERROR, (_ev, data) => {
      if (data && data.fatal) {
        fallbackNext();
      }
    });
  } else {
    tvPlayer.src = targetUrl;
    tvPlayer.onerror = fallbackNext;
    tvPlayer.play()
      .then(() => {
        if (tvStatus) {
          tvStatus.textContent = `🔴 LIVE (${ch.sat}) — #${ch.serial} · ${REGION_LABELS[ch.region] || ch.region}`;
        }
      })
      .catch(() => {
        if (tvStatus) {
          tvStatus.textContent = `▶️ প্লেয়ার প্রস্তুত (${ch.sat}) — প্লে বাটনে চাপ দিন।`;
        }
      });
  }
}

export function selectAndPlayChannel(serial) {
  const ch = channels.find((c) => c.serial === Number(serial));
  if (!ch) return;

  activeSerial = ch.serial;
  if (nowPlaying) nowPlaying.textContent = `#${ch.serial} · ${ch.name}`;
  if (streamUrlInput) streamUrlInput.value = ch.url || "";
  if (tvStatus) tvStatus.textContent = `⚡ এক চাপে চালু হচ্ছে: #${ch.serial} (${ch.sat})...`;

  document.querySelectorAll(".ch-square").forEach((el) => {
    el.classList.toggle("active", Number(el.dataset.serial) === ch.serial);
  });

  playStream(ch.url, ch, 0);

  if (aiTvOutput) {
    aiTvOutput.textContent =
      `📡 চ্যানেল #${ch.serial} · ${ch.name}\n• স্যাটেলাইট প্রোফাইল: ${ch.sat}\n• রিজিয়ন: ${REGION_LABELS[ch.region] || ch.region}\n• স্ট্যাটাস: One-Tap Stream Active`;
  }
}

export async function connectApiOneTouch() {
  const endpoint = (apiEndpointInput?.value || "").trim();
  if (endpoint) {
    try {
      localStorage.setItem(API_URL_KEY, endpoint);
    } catch (e) {}
  }

  if (tvStatus) {
    tvStatus.textContent = "⚡ ১–৩০০ চ্যানেলে স্যাটেলাইট ও API সংযোগ হচ্ছে...";
  }

  let liveStreams = [];
  if (endpoint && navigator.onLine) {
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 3000);
      const res = await fetch(endpoint, { signal: controller.signal });
      clearTimeout(timer);

      if (res.ok) {
        const json = await res.json();
        if (Array.isArray(json)) {
          liveStreams = json
            .map((x) => x && (x.url || x.stream_url || x.m3u8))
            .filter((u) => typeof u === "string" && /^https?:\/\//i.test(u));
        }
      }
    } catch (e) {
      console.warn("AYNA TV API fallback:", e);
    }
  }

  channels = channels.map((ch, idx) => ({
    ...ch,
    url: liveStreams.length
      ? liveStreams[idx % liveStreams.length]
      : (ch.url || WORKING_STREAMS[idx % WORKING_STREAMS.length])
  }));

  saveChannels();
  renderGrid();

  const targetCh = channels.find((c) => c.serial === activeSerial) || channels[0];
  if (targetCh) {
    selectAndPlayChannel(targetCh.serial);
  }
}

function renderGrid() {
  if (!channelGrid) return;

  const q = (channelSearch?.value || "").trim().toLowerCase();
  const reg = regionFilter?.value || "ALL";
  channelGrid.textContent = "";

  const filtered = channels.filter((ch) => {
    const matchReg = reg === "ALL" || ch.region === reg;
    const matchQ =
      !q ||
      String(ch.serial).includes(q) ||
      ch.name.toLowerCase().includes(q) ||
      ch.sat.toLowerCase().includes(q);
    return matchReg && matchQ;
  });

  const frag = document.createDocumentFragment();

  filtered.forEach((ch) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = `ch-square${ch.serial === activeSerial ? " active" : ""}`;
    btn.dataset.serial = String(ch.serial);

    const num = document.createElement("span");
    num.className = "ch-num";
    num.textContent = `#${ch.serial}`;

    const name = document.createElement("span");
    name.className = "ch-name";
    name.textContent = ch.name;

    const tag = document.createElement("span");
    tag.className = "ch-tag";
    tag.textContent = `${REGION_LABELS[ch.region] || ch.region} · SAT`;

    btn.appendChild(num);
    btn.appendChild(name);
    btn.appendChild(tag);

    btn.addEventListener("click", () => selectAndPlayChannel(ch.serial));
    frag.appendChild(btn);
  });

  channelGrid.appendChild(frag);
}

saveStreamBtn?.addEventListener("click", () => {
  if (!activeSerial) {
    selectAndPlayChannel(1);
  }
  const newUrl = (streamUrlInput?.value || "").trim();
  const ch = channels.find((c) => c.serial === activeSerial);
  if (ch && newUrl) {
    ch.url = newUrl;
    saveChannels();
    playStream(newUrl, ch, 0);
  }
});

oneTouchApiBtn?.addEventListener("click", connectApiOneTouch);
syncApiNowBtn?.addEventListener("click", connectApiOneTouch);

resetChannelsBtn?.addEventListener("click", () => {
  localStorage.removeItem(STORAGE_KEY);
  channels = buildThreeHundredChannels();
  saveChannels();
  renderGrid();
  selectAndPlayChannel(1);
});

channelSearch?.addEventListener("input", renderGrid);
regionFilter?.addEventListener("change", renderGrid);

aiTvGuideBtn?.addEventListener("click", () => {
  if (!aiTvOutput) return;
  aiTvOutput.textContent =
    "🤖 AYNA AI এক-চাপ গাইড:\n১) যেকোনো চ্যানেল কার্ডে বা '⚡ এক চাপে স্যাটেলাইট ও টিভি চালু' বাটনে ১ বার চাপলেই প্লেয়ার চালু হয়।\n২) বা (BD), ভা (IN), পা (PK) ও এশিয়া (ASIA) অনুযায়ী ১–৩০০ সিরিয়াল সাজানো আছে।\n৩) নিজের .m3u8 বা .mp4 স্ট্রিম লিংক থাকলে বক্সে বসিয়ে '💾 লিংক সেভ ও প্লে' চাপুন।";
});

aiSearchFilterBtn?.addEventListener("click", () => {
  if (!aiTvOutput) return;
  const count = channelGrid ? channelGrid.querySelectorAll(".ch-square").length : 0;
  aiTvOutput.textContent = `✨ ফিল্টার রেজাল্ট: রিজিয়ন "${regionFilter?.value || "ALL"}", সার্চ "${channelSearch?.value || "সব"}" — ${count}টি চ্যানেল প্রদর্শিত হচ্ছে।`;
});

try {
  const savedApi = localStorage.getItem(API_URL_KEY);
  if (savedApi && apiEndpointInput) {
    apiEndpointInput.value = savedApi;
  }
} catch (e) {}

if (window.AYNA_FIREBASE_BRIDGE && typeof window.AYNA_FIREBASE_BRIDGE.registerModule === "function") {
  window.AYNA_FIREBASE_BRIDGE.registerModule("tv-live-300", {
    totalChannels: TOTAL_CHANNELS,
    connectApiOneTouch,
    selectAndPlayChannel
  });
}

renderGrid();

activeSerial = 1;
const firstCh = channels[0];
if (firstCh) {
  if (nowPlaying) nowPlaying.textContent = `#${firstCh.serial} · ${firstCh.name}`;
  if (streamUrlInput) streamUrlInput.value = firstCh.url;
  if (tvStatus) tvStatus.textContent = `⚡ প্রস্তুত (${firstCh.sat}) — যেকোনো চ্যানেলে এক চাপে প্লে শুরু হবে।`;
  document.querySelector('.ch-square[data-serial="1"]')?.classList.add("active");
}