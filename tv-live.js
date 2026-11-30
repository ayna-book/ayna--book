const $ = (id) => document.getElementById(id);

const STORAGE_KEY = "ayna_book_tv_custom_urls_v1";

// ওপরে রাখার ক্রম: ১. বাংলাদেশ (বা/BD), ২. ভারত (ভা/IN), ৩. পাকিস্তান (পা/PK), ৪. এশিয়া (এশিয়া/ASIA)
const PRIORITY_REGIONS = [
  { code: "BD", label: "বা · বাংলাদেশ" },
  { code: "IN", label: "ভা · ভারত" },
  { code: "PK", label: "পা · পাকিস্তান" },
  { code: "ASIA", label: "এশিয়া · ASIA" }
];

const REGION_RANK = {
  BD: 1,
  IN: 2,
  PK: 3,
  ASIA: 4,
  INTL: 5
};

// ১ থেকে শুরু করে ওপরে রাখা গুরুত্বপূর্ণ চ্যানেলগুলো (নিজের বৈধ .m3u8 / .mp4 লিংক বসান)
const TOP_SEED_CHANNELS = [
  // বাংলাদেশ (বা / BD)
  { name: "BTV National", region: "BD", url: "" },
  { name: "Somoy TV", region: "BD", url: "" },
  { name: "Jamuna TV", region: "BD", url: "" },
  { name: "Channel i", region: "BD", url: "" },
  { name: "NTV", region: "BD", url: "" },
  { name: "ATN Bangla", region: "BD", url: "" },
  { name: "RTV", region: "BD", url: "" },
  { name: "Independent TV", region: "BD", url: "" },

  // ভারত (ভা / IN)
  { name: "DD National", region: "IN", url: "" },
  { name: "DD Bangla", region: "IN", url: "" },
  { name: "ABP Ananda", region: "IN", url: "" },
  { name: "Zee 24 Ghanta", region: "IN", url: "" },
  { name: "India Today", region: "IN", url: "" },
  { name: "WION", region: "IN", url: "" },

  // পাকিস্তান (পা / PK)
  { name: "PTV World", region: "PK", url: "" },
  { name: "PTV News", region: "PK", url: "" },
  { name: "Geo News", region: "PK", url: "" },
  { name: "ARY News", region: "PK", url: "" },
  { name: "Hum News", region: "PK", url: "" },

  // এশিয়া (এশিয়া / ASIA)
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

  // আগে টপ সিড চ্যানেলগুলো যুক্ত করা হচ্ছে
  TOP_SEED_CHANNELS.forEach((item, i) => {
    rawList.push({
      name: item.name,
      region: item.region,
      url: item.url || "",
      priorityBoost: i
    });
  });

  // বাকিগুলো ৫০০ পূর্ণ করার জন্য বা, ভা, পা, এশিয়া ক্রমে তৈরি হচ্ছে
  const cycleOrder = ["BD", "IN", "PK", "ASIA"];
  let idx = 0;
  while (rawList.length < 500) {
    const reg = cycleOrder[idx % cycleOrder.length];
    const num = rawList.length + 1;
    const regLabel =
      reg === "BD" ? "বা · BD" : reg === "IN" ? "ভা · IN" : reg === "PK" ? "পা · PK" : "এশিয়া · ASIA";

    rawList.push({
      name: `${regLabel} Channel ${num}`,
      region: reg,
      url: "",
      priorityBoost: 1000 + num
    });
    idx += 1;
  }

  // বা -> ভা -> পা -> এশিয়া অনুযায়ী সাজিয়ে ১ থেকে ৫০০ সিরিয়াল দেওয়া হচ্ছে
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
    video.pause();
    video.removeAttribute("src");
    video.load();
  }
}

function startPlaybackWithRetry(ch, attempt = 1) {
  const video = $("tvPlayer");
  if (!video) return;

  const cleanUrl = (ch.url || "").trim();
  if (!cleanUrl) {
    stopStream();
    setText(
      "tvStatus",
      `সিরিয়াল ${ch.serial} (${ch.name})-এর স্ট্রিম লিংক এখনো যুক্ত করা হয়নি। নিচে লিংক বসিয়ে সেভ করুন।`
    );
    return;
  }

  stopStream();
  const isHls = cleanUrl.toLowerCase().includes(".m3u8");
  const isMp4 = cleanUrl.toLowerCase().includes(".mp4");

  const handleFatal = (reason) => {
    if (attempt < 2) {
      setText("tvStatus", `চ্যানেল ${ch.serial} পুনরায় সংযোগ করা হচ্ছে (${attempt + 1}/2)...`);
      retryTimer = setTimeout(() => startPlaybackWithRetry(ch, attempt + 1), 1200);
    } else {
      setText("tvStatus", `চ্যানেল ${ch.serial} চালু করা যায়নি: ${reason}`);
    }
  };

  if (isHls && window.Hls && window.Hls.isSupported()) {
    hlsInstance = new window.Hls({
      enableWorker: true,
      maxBufferLength: 30,
      manifestLoadingTimeOut: 10000,
      fragLoadingTimeOut: 12000
    });
    hlsInstance.loadSource(cleanUrl);
    hlsInstance.attachMedia(video);

    hlsInstance.on(window.Hls.Events.MANIFEST_PARSED, () => {
      video.play().catch(() => {});
      setText("tvStatus", `লাইভ চলছে · সিরিয়াল ${ch.serial}: ${ch.name}`);
    });

    hlsInstance.on(window.Hls.Events.ERROR, (_, data) => {
      if (data?.fatal) {
        handleFatal("HLS স্ট্রিম লিংক, CORS বা নেটওয়ার্ক সমস্যা");
      }
    });
  } else if (video.canPlayType("application/vnd.apple.mpegurl") || isMp4) {
    video.src = cleanUrl;
    video.onerror = () => handleFatal("মিডিয়া সোর্স লোড হয়নি বা 404");
    video.play().catch(() => {});
    setText("tvStatus", `লাইভ চলছে · সিরিয়াল ${ch.serial}: ${ch.name}`);
  } else {
    setText("tvStatus", "এই ব্রাউজারে স্ট্রিম ফরম্যাটটি সাপোর্ট করছে না।");
  }
}

function playChannel(ch) {
  activeSerial = ch.serial;
  renderChannels();
  setText("nowPlaying", `সিরিয়াল ${ch.serial}: ${ch.name} [${ch.region}]`);
  if ($("streamUrlInput")) {
    $("streamUrlInput").value = ch.url || "";
  }
  startPlaybackWithRetry(ch, 1);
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
    btn.addEventListener("click", () => playChannel(ch));
    frag.appendChild(btn);
  });

  grid.appendChild(frag);
}

$("saveStreamBtn")?.addEventListener("click", () => {
  if (!activeSerial) {
    setText("tvStatus", "আগে ১ থেকে ৫০০-এর মধ্যে যেকোনো চ্যানেল নির্বাচন করুন।");
    return;
  }
  const target = CHANNELS_500.find((c) => c.serial === activeSerial);
  const newUrl = ($("streamUrlInput")?.value || "").trim();
  if (!target) return;

  target.url = newUrl;
  saveCustomUrl(activeSerial, newUrl);
  renderChannels();
  startPlaybackWithRetry(target, 1);
});

$("channelSearch")?.addEventListener("input", renderChannels);
$("regionFilter")?.addEventListener("change", renderChannels);

renderChannels();