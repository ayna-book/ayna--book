const $ = (id) => document.getElementById(id);

const STORAGE_KEY = "ayna_book_tv_custom_urls_v1";

// অগ্রাধিকার ক্রম: ১. বাংলাদেশ (BD), ২. ভারত (IN), ৩. পাকিস্তান (PK), ৪. এশিয়া (ASIA)
const REGION_RANK = {
  BD: 1,
  IN: 2,
  PK: 3,
  ASIA: 4
};

// ১ থেকে শুরু করে ওপরে রাখা চ্যানেলগুলো (নিজের বৈধ .m3u8 / .mp4 লিংক বসান)
const TOP_SEED_CHANNELS = [
  // বাংলাদেশ (BD)
  { name: "BTV National", region: "BD", url: "" },
  { name: "Somoy TV", region: "BD", url: "" },
  { name: "Jamuna TV", region: "BD", url: "" },
  { name: "Channel i", region: "BD", url: "" },
  { name: "NTV", region: "BD", url: "" },
  { name: "ATN Bangla", region: "BD", url: "" },
  { name: "RTV", region: "BD", url: "" },
  { name: "Independent TV", region: "BD", url: "" },

  // ভারত (IN)
  { name: "DD National", region: "IN", url: "" },
  { name: "DD Bangla", region: "IN", url: "" },
  { name: "ABP Ananda", region: "IN", url: "" },
  { name: "Zee 24 Ghanta", region: "IN", url: "" },
  { name: "India Today", region: "IN", url: "" },
  { name: "WION", region: "IN", url: "" },

  // পাকিস্তান (PK)
  { name: "PTV World", region: "PK", url: "" },
  { name: "PTV News", region: "PK", url: "" },
  { name: "Geo News", region: "PK", url: "" },
  { name: "ARY News", region: "PK", url: "" },
  { name: "Hum News", region: "PK", url: "" },

  // এশিয়া (ASIA)
  { name: "NHK World Japan", region: "ASIA", url: "" },
  { name: "CNA Singapore", region: "ASIA", url: "" },
  { name: "Arirang TV Korea", region: "ASIA", url: "" },
  { name: "TRT World Asia", region: "ASIA", url: "" }
];

function loadSavedUrls() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY) || "{}");
  } catch (_) {
    return {};
  }
}

function saveCustomUrl(serial, url) {
  const map = loadSavedUrls();
  const trimmed = (url || "").trim();
  if (trimmed) {
    map[serial] = trimmed;
  } else {
    delete map[serial];
  }
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(map));
  } catch (_) {}
}

function build500Channels() {
  const savedUrls = loadSavedUrls();
  const rawList = [];

  TOP_SEED_CHANNELS.forEach((item, i) => {
    rawList.push({
      name: item.name,
      region: item.region,
      url: item.url || "",
      priorityBoost: i
    });
  });

  const cycleOrder = ["BD", "IN", "PK", "ASIA"];
  let idx = 0;
  while (rawList.length < 500) {
    const reg = cycleOrder[idx % cycleOrder.length];
    const num = rawList.length + 1;
    const regLabel =
      reg === "BD"
        ? "বা · BD"
        : reg === "IN"
        ? "ভা · IN"
        : reg === "PK"
        ? "পা · PK"
        : "এশিয়া · ASIA";

    rawList.push({
      name: `${regLabel} Channel ${num}`,
      region: reg,
      url: "",
      priorityBoost: 1000 + num
    });
    idx += 1;
  }

  rawList.sort((a, b) => {
    const rankDiff = (REGION_RANK[a.region] || 99) - (REGION_RANK[b.region] || 99);
    if (rankDiff !== 0) return rankDiff;
    return a.priorityBoost - b.priorityBoost;
  });

  return rawList.slice(0, 500).map((ch, i) => {
    const serial = i + 1;
    return {
      serial,
      name: ch.name,
      region: ch.region,
      url: savedUrls[serial] || ch.url
    };
  });
}

const CHANNELS_500 = build500Channels();

let hlsInstance = null;
let activeSerial = null;
let retryTimer = null;

function setText(id, text) {
  const el = $(id);
  if (el) el.textContent = text;
}

function stopStream() {
  if (retryTimer) {
    clearTimeout(retryTimer);
    retryTimer = null;
  }
  if (hlsInstance) {
    hlsInstance.destroy();
    hlsInstance = null;
  }
  const video = $("tvPlayer");
  if (video) {
    video.onerror = null;
    video.pause();
    video.removeAttribute("src");
    video.load();
  }
}

function updateActiveCardUI() {
  const grid = $("channelGrid");
  if (!grid) return;
  grid.querySelectorAll(".ch-square").forEach((btn) => {
    const serial = Number(btn.dataset.serial);
    btn.classList.toggle("active", serial === activeSerial);
  });
}

function startInstantPlayback(ch, attempt = 1) {
  const video = $("tvPlayer");
  if (!video) return;

  const cleanUrl = (ch.url || "").trim();
  if (!cleanUrl) {
    stopStream();
    setText(
      "tvStatus",
      `#${ch.serial} (${ch.name}) সিলেক্ট হয়েছে — .m3u8 বা .mp4 লিংক বসিয়ে "লিংক সেভ ও প্লে" চাপুন।`
    );
    return;
  }

  stopStream();
  setText("tvStatus", `চালু হচ্ছে · #${ch.serial} (${ch.name})...`);

  const isHls = cleanUrl.toLowerCase().includes(".m3u8");
  const isMp4 = cleanUrl.toLowerCase().includes(".mp4");

  const handleFatal = (reason) => {
    if (attempt < 2) {
      setText("tvStatus", `#${ch.serial} আবার চালু করা হচ্ছে (${attempt + 1}/2)...`);
      retryTimer = setTimeout(() => startInstantPlayback(ch, attempt + 1), 600);
    } else {
      setText("tvStatus", `#${ch.serial} চালু করা যায়নি: ${reason}`);
    }
  };

  if (isHls && window.Hls && window.Hls.isSupported()) {
    hlsInstance = new window.Hls({
      enableWorker: true,
      maxBufferLength: 20,
      manifestLoadingTimeOut: 7000,
      fragLoadingTimeOut: 9000
    });
    hlsInstance.loadSource(cleanUrl);
    hlsInstance.attachMedia(video);

    hlsInstance.on(window.Hls.Events.MANIFEST_PARSED, () => {
      video.play().catch(() => {});
      setText("tvStatus", `লাইভ চলছে · #${ch.serial}: ${ch.name}`);
    });

    hlsInstance.on(window.Hls.Events.ERROR, (_, data) => {
      if (data?.fatal) {
        handleFatal("HLS লিংক, CORS বা নেটওয়ার্ক সমস্যা");
      }
    });
  } else if (video.canPlayType("application/vnd.apple.mpegurl") || isMp4) {
    video.src = cleanUrl;
    video.onerror = () => handleFatal("মিডিয়া লোড হয়নি বা 404");
    video.play().catch(() => {});
    setText("tvStatus", `লাইভ চলছে · #${ch.serial}: ${ch.name}`);
  } else {
    setText("tvStatus", "এই ব্রাউজারে স্ট্রিম ফরম্যাটটি সাপোর্ট করছে না।");
  }
}

function selectAndPlayChannel(ch) {
  activeSerial = ch.serial;
  updateActiveCardUI();

  setText("nowPlaying", `#${ch.serial}: ${ch.name} [${ch.region}]`);
  const urlInput = $("streamUrlInput");
  if (urlInput) {
    urlInput.value = ch.url || "";
    if (!ch.url) {
      urlInput.focus();
    }
  }
  startInstantPlayback(ch, 1);
}

function renderChannels() {
  const grid = $("channelGrid");
  if (!grid) return;

  const query = ($("channelSearch")?.value || "").trim().toLowerCase();
  const region = $("regionFilter")?.value || "ALL";

  const filtered = CHANNELS_500.filter((ch) => {
    const regionOk = region === "ALL" || ch.region === region;
    const textOk =
      !query ||
      String(ch.serial).includes(query) ||
      ch.name.toLowerCase().includes(query) ||
      ch.region.toLowerCase().includes(query);
    return regionOk && textOk;
  });

  grid.innerHTML = "";
  const frag = document.createDocumentFragment();

  filtered.forEach((ch) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.dataset.serial = String(ch.serial);
    btn.className = `ch-square${activeSerial === ch.serial ? " active" : ""}`;

    const serialEl = document.createElement("div");
    serialEl.className = "ch-num";
    serialEl.textContent = `#${ch.serial}`;

    const nameEl = document.createElement("div");
    nameEl.className = "ch-name";
    nameEl.textContent = ch.name;

    const badgeEl = document.createElement("div");
    badgeEl.className = "ch-tag";
    badgeEl.textContent = ch.url ? `${ch.region} · READY` : `${ch.region} · LINK`;

    btn.append(serialEl, nameEl, badgeEl);
    frag.appendChild(btn);
  });

  grid.appendChild(frag);
}

function handleSaveAndPlay() {
  const urlInput = $("streamUrlInput");
  const typedUrl = (urlInput?.value || "").trim();

  if (!activeSerial) {
    const fallback = CHANNELS_500[0];
    if (fallback) activeSerial = fallback.serial;
  }

  const target = CHANNELS_500.find((c) => c.serial === activeSerial);
  if (!target) return;

  target.url = typedUrl;
  saveCustomUrl(activeSerial, typedUrl);

  const activeBtn = $("channelGrid")?.querySelector(`.ch-square[data-serial="${activeSerial}"]`);
  const tagEl = activeBtn?.querySelector(".ch-tag");
  if (tagEl) {
    tagEl.textContent = typedUrl ? `${target.region} · READY` : `${target.region} · LINK`;
  }

  startInstantPlayback(target, 1);
}

function bindEvents() {
  // গ্রিডের যেকোনো চ্যানেলে চাপ দিলে সাথে সাথে সিলেক্ট ও প্লে
  $("channelGrid")?.addEventListener("click", (e) => {
    const btn = e.target.closest(".ch-square");
    if (!btn) return;
    const serial = Number(btn.dataset.serial);
    const ch = CHANNELS_500.find((item) => item.serial === serial);
    if (ch) {
      selectAndPlayChannel(ch);
    }
  });

  // "লিংক সেভ ও প্লে" বাটনে চাপ দিলে সাথে সাথে সেভ ও চালু
  $("saveStreamBtn")?.addEventListener("click", handleSaveAndPlay);

  // লিংক ইনপুটে Enter চাপলেও সাথে সাথে সেভ ও চালু
  $("streamUrlInput")?.addEventListener("keydown", (e) => {
    if (e.key === "Enter") {
      e.preventDefault();
      handleSaveAndPlay();
    }
  });

  $("channelSearch")?.addEventListener("input", renderChannels);
  $("regionFilter")?.addEventListener("change", renderChannels);
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", () => {
    bindEvents();
    renderChannels();
  });
} else {
  bindEvents();
  renderChannels();
}