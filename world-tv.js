// অগ্রাধিকার দেশ: বাংলাদেশ (BD), ভারত (IN), পাকিস্তান (PK) সবার ওপরে থাকবে
const PRIORITY_CODES = ["BD", "IN", "PK"];

const COUNTRY_NAMES_BN = {
  BD: "বাংলাদেশ (Bangladesh)",
  IN: "ভারত (India)",
  PK: "পাকিস্তান (Pakistan)",
  US: "যুক্তরাষ্ট্র (USA)",
  GB: "যুক্তরাজ্য (UK)",
  QA: "কাতার (Qatar)",
  SA: "সৌদি আরব (Saudi Arabia)",
  AE: "সংযুক্ত আরব আমিরাত (UAE)",
  TR: "তুরস্ক (Turkey)",
  DE: "জার্মানি (Germany)",
  FR: "ফ্রান্স (France)",
  JP: "জাপান (Japan)",
  CN: "চীন (China)",
  RU: "রাশিয়া (Russia)",
  CA: "কানাডা (Canada)",
  AU: "অস্ট্রেলিয়া (Australia)"
};

const videoEl = document.getElementById("tvVideo");
const activeTitle = document.getElementById("activeTitle");
const statusMsg = document.getElementById("statusMsg");
const searchBox = document.getElementById("searchBox");
const countrySelect = document.getElementById("countrySelect");
const channelList = document.getElementById("channelList");

let allChannels = [];
let hls = null;

// সরাসরি প্লেয়ারে .m3u8 লাইভ স্ট্রিম চালানোর ফাংশন
function playStream(channel) {
  if (!videoEl) return;

  if (activeTitle) {
    activeTitle.textContent = `${channel.name} — ${channel.countryName}`;
  }
  if (statusMsg) {
    statusMsg.textContent = "সরাসরি সিগন্যাল সংযোগ হচ্ছে...";
  }

  if (hls) {
    hls.destroy();
    hls = null;
  }

  if (window.Hls && Hls.isSupported()) {
    hls = new Hls({ enableWorker: true });
    hls.loadSource(channel.url);
    hls.attachMedia(videoEl);

    hls.on(Hls.Events.MANIFEST_PARSED, () => {
      videoEl.play().catch(() => {});
      if (statusMsg) statusMsg.textContent = "সরাসরি লাইভ চলছে (সম্পূর্ণ ফ্রি)।";
    });

    hls.on(Hls.Events.ERROR, (_, data) => {
      if (data.fatal && statusMsg) {
        statusMsg.textContent = "এই চ্যানেলের ফ্রি সিগন্যাল সাময়িকভাবে অফলাইনে আছে, অন্য চ্যানেল নির্বাচন করুন।";
      }
    });
  } else if (videoEl.canPlayType("application/vnd.apple.mpegurl")) {
    videoEl.src = channel.url;
    videoEl.play().catch(() => {});
    if (statusMsg) statusMsg.textContent = "সরাসরি লাইভ চলছে।";
  }
}

// ওপেন-সোর্স ফ্রি-টু-এয়ার IPTV API থেকে সব দেশের লাইভ চ্যানেল লোড করা
async function loadFreeLiveChannels() {
  try {
    const [channelsRes, streamsRes] = await Promise.all([
      fetch("https://iptv-org.github.io/api/channels.json"),
      fetch("https://iptv-org.github.io/api/streams.json")
    ]);

    const channelsData = await channelsRes.json();
    const streamsData = await streamsRes.json();

    const channelMap = new Map();
    channelsData.forEach((ch) => {
      if (!ch.is_nsfw) channelMap.set(ch.id, ch);
    });

    const merged = [];
    const seenIds = new Set();

    streamsData.forEach((st) => {
      if (!st.url || !st.url.includes(".m3u8")) return;
      const info = channelMap.get(st.channel);
      if (!info || seenIds.has(info.id)) return;
      seenIds.add(info.id);

      const code = (info.country || "INT").toUpperCase();
      merged.push({
        id: info.id,
        name: info.name,
        code,
        countryName: COUNTRY_NAMES_BN[code] || code,
        url: st.url
      });
    });

    allChannels = merged;
    populateCountryFilter();
    renderList();

    if (statusMsg) {
      statusMsg.textContent = `মোট ${allChannels.length}টি ফ্রি সরাসরি লাইভ চ্যানেল লোড হয়েছে।`;
    }

    // ডিফল্টভাবে বাংলাদেশের প্রথম চ্যানেলটি প্লেয়ারে লোড করা
    const firstBD = allChannels.find((c) => c.code === "BD");
    if (firstBD) playStream(firstBD);
  } catch (err) {
    if (statusMsg) {
      statusMsg.textContent = "চ্যানেল তালিকা লোড করতে ইন্টারনেট সংযোগ পরীক্ষা করুন।";
    }
  }
}

// দেশগুলো সাজানো: প্রথমে BD, IN, PK — তারপর বিশ্বের বাকি দেশ
function getSortedCountryCodes(list) {
  const codes = [...new Set(list.map((c) => c.code))];
  const top = PRIORITY_CODES.filter((c) => codes.includes(c));
  const others = codes.filter((c) => !PRIORITY_CODES.includes(c)).sort();
  return [...top, ...others];
}

function populateCountryFilter() {
  if (!countrySelect) return;
  const sortedCodes = getSortedCountryCodes(allChannels);
  sortedCodes.forEach((code) => {
    const opt = document.createElement("option");
    opt.value = code;
    opt.textContent = COUNTRY_NAMES_BN[code] || code;
    countrySelect.appendChild(opt);
  });
}

function renderList() {
  if (!channelList) return;
  const q = searchBox ? searchBox.value.trim().toLowerCase() : "";
  const selected = countrySelect ? countrySelect.value : "ALL";

  const filtered = allChannels.filter((ch) => {
    const matchCountry = selected === "ALL" || ch.code === selected;
    const matchText =
      !q ||
      ch.name.toLowerCase().includes(q) ||
      ch.countryName.toLowerCase().includes(q) ||
      ch.code.toLowerCase().includes(q);
    return matchCountry && matchText;
  });

  const codes = getSortedCountryCodes(filtered);
  channelList.innerHTML = "";

  codes.forEach((code) => {
    const groupChannels = filtered.filter((c) => c.code === code);
    const section = document.createElement("div");
    section.className = "country-group";

    const label = COUNTRY_NAMES_BN[code] || code;
    section.innerHTML = `
      <div class="country-title">${label} (${groupChannels.length})</div>
      <div class="grid"></div>
    `;
    const grid = section.querySelector(".grid");

    groupChannels.forEach((ch) => {
      const card = document.createElement("div");
      card.className = "card";
      card.innerHTML = `
        <div>
          <div class="ch-name">${ch.name}</div>
          <div class="ch-sub">${ch.countryName}</div>
        </div>
        <button type="button" class="watch-btn">▶ সরাসরি দেখুন</button>
      `;

      card.addEventListener("click", () => {
        playStream(ch);
        window.scrollTo({ top: 0, behavior: "smooth" });
      });

      grid.appendChild(card);
    });

    channelList.appendChild(section);
  });
}

if (searchBox) searchBox.addEventListener("input", renderList);
if (countrySelect) countrySelect.addEventListener("change", renderList);

document.addEventListener("DOMContentLoaded", loadFreeLiveChannels);