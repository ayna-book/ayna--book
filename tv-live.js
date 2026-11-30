const $ = id => document.getElementById(id);

// ১, ২, ৩... সিরিয়ালি ৫০০ চ্যানেলের তালিকা
// আপনার বৈধ .m3u8 / .mp4 স্ট্রিম লিংকগুলো প্রতিটি চ্যানেলের `url` ঘরে বসান
const SEED_CHANNELS = [
  { name: "BTV National", region: "BD", url: "" },
  { name: "Somoy TV", region: "BD", url: "" },
  { name: "Jamuna TV", region: "BD", url: "" },
  { name: "Channel i", region: "BD", url: "" },
  { name: "NTV", region: "BD", url: "" },
  { name: "DD National", region: "IN", url: "" },
  { name: "ABP Ananda", region: "IN", url: "" },
  { name: "Al Jazeera English", region: "INTL", url: "" },
  { name: "DW English", region: "INTL", url: "" },
  { name: "NHK World Japan", region: "ASIA", url: "" }
];

const REGIONS = ["BD", "IN", "ASIA", "INTL"];

const CHANNELS_500 = Array.from({ length: 500 }, (_, idx) => {
  const serial = idx + 1;
  const seeded = SEED_CHANNELS[idx];
  const region = seeded?.region || REGIONS[idx % REGIONS.length];
  const name = seeded?.name || `AYNA Satellite Channel ${serial}`;
  const url = seeded?.url || "";
  return { serial, name, region, url };
});

let hlsInstance = null;
let activeSerial = null;

function stopStream() {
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

function playChannel(ch) {
  activeSerial = ch.serial;
  renderChannels();

  const video = $("tvPlayer");
  if ($("nowPlaying")) {
    $("nowPlaying").textContent = `চ্যানেল ${ch.serial}: ${ch.name} (${ch.region})`;
  }

  if (!ch.url) {
    stopStream();
    if ($("tvStatus")) {
      $("tvStatus").textContent =
        `চ্যানেল ${ch.serial} (${ch.name})-এর স্ট্রিম লিংক এখনো যুক্ত করা হয়নি। tv-live.js ফাইলে url বসান।`;
    }
    return;
  }

  stopStream();

  if (ch.url.includes(".m3u8") && window.Hls && window.Hls.isSupported()) {
    hlsInstance = new window.Hls({ enableWorker: true });
    hlsInstance.loadSource(ch.url);
    hlsInstance.attachMedia(video);
    hlsInstance.on(window.Hls.Events.MANIFEST_PARSED, () => {
      video.play().catch(() => {});
      if ($("tvStatus")) $("tvStatus").textContent = `লাইভ চলছে: চ্যানেল ${ch.serial} — ${ch.name}`;
    });
    hlsInstance.on(window.Hls.Events.ERROR, (_, data) => {
      if (data.fatal && $("tvStatus")) {
        $("tvStatus").textContent = `চ্যানেল ${ch.serial} স্ট্রিম লোড হয়নি (লিংক, CORS বা নেটওয়ার্ক পরীক্ষা করুন)।`;
      }
    });
  } else if (video.canPlayType("application/vnd.apple.mpegurl") || ch.url.endsWith(".mp4")) {
    video.src = ch.url;
    video.play().catch(() => {});
    if ($("tvStatus")) $("tvStatus").textContent = `লাইভ চলছে: চ্যানেল ${ch.serial} — ${ch.name}`;
  } else if ($("tvStatus")) {
    $("tvStatus").textContent = "এই ব্রাউজারে স্ট্রিম ফরম্যাটটি সাপোর্ট করছে না।";
  }
}

function renderChannels() {
  const grid = $("channelGrid");
  if (!grid) return;

  const query = ($("channelSearch")?.value || "").trim().toLowerCase();
  const region = $("regionFilter")?.value || "ALL";

  const filtered = CHANNELS_500.filter(ch => {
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

  filtered.forEach(ch => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = `ch-btn${activeSerial === ch.serial ? " active" : ""}`;
    btn.innerHTML = `<span class="ch-serial">${ch.serial}.</span> ${ch.name} <small>(${ch.region})</small>`;
    btn.addEventListener("click", () => playChannel(ch));
    frag.appendChild(btn);
  });

  grid.appendChild(frag);
}

$("channelSearch")?.addEventListener("input", renderChannels);
$("regionFilter")?.addEventListener("change", renderChannels);

renderChannels();