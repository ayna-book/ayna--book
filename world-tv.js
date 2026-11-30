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
  AU: "অস্ট্রেলিয়া (Australia)",
  SG: "সিঙ্গাপুর (Singapore)",
  MY: "মালয়েশিয়া (Malaysia)",
  KW: "কুয়েত (Kuwait)",
  OM: "ওমান (Oman)"
};

const tvPlayer = document.getElementById("tvPlayer");
const nowPlaying = document.getElementById("nowPlaying");
const statusMsg = document.getElementById("statusMsg");
const searchInput = document.getElementById("searchInput");
const countryFilter = document.getElementById("countryFilter");
const channelsContainer = document.getElementById("channelsContainer");

let allChannels = [];
let hls = null;
let activeChannelId = null;

function playStream(channel) {
  if (!tvPlayer || !channel) return;

  activeChannelId = channel.id;
  if (nowPlaying) {
    nowPlaying.textContent = `${channel.name} — ${channel.countryName}`;
  }
  if (statusMsg) {
    statusMsg.textContent = "সরাসরি লাইভ সিগন্যাল সংযোগ হচ্ছে...";
  }

  document.querySelectorAll(".channel-card").forEach((card) => {
    card.classList.toggle("active", card.dataset.channelId === channel.id);
  });

  if (hls) {
    hls.destroy();
    hls = null;
  }

  if (window.Hls && Hls.isSupported()) {
    hls = new Hls({ enableWorker: true });
    hls.loadSource(channel.url);
    hls.attachMedia(tvPlayer);

    hls.on(Hls.Events.MANIFEST_PARSED, () => {
      tvPlayer.play().catch(() => {});
      if (statusMsg) {
        statusMsg.textContent = "সরাসরি লাইভ সম্প্রচার চলছে (সম্পূর্ণ ফ্রি)।";
      }
    });

    hls.on(Hls.Events.ERROR, (_, data) => {
      if (data.fatal && statusMsg) {
        statusMsg.textContent = "এই চ্যানেলের স্ট্রিমটি সাময়িকভাবে অফলাইনে আছে; অন্য চ্যানেল বেছে নিন।";
      }
    });
  } else if (tvPlayer.canPlayType("application/vnd.apple.mpegurl")) {
    tvPlayer.src = channel.url;
    tvPlayer.play().catch(() => {});
    if (statusMsg) {
      statusMsg.textContent = "সরাসরি লাইভ সম্প্রচার চলছে।";
    }
  } else if (statusMsg) {
    statusMsg.textContent = "আপনার ব্রাউজারে HLS স্ট্রিমিং সাপোর্ট পাওয়া যায়নি।";
  }
}

async function loadChannels() {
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

    const list = [];
    const seen = new Set();

    streamsData.forEach((st) => {
      if (!st.url || !st.url.includes(".m3u8")) return;
      const info = channelMap.get(st.channel);
      if (!info || seen.has(info.id)) return;
      seen.add(info.id);

      const code = (info.country || "INT").toUpperCase();
      list.push({
        id: info.id,
        name: info.name,
        code,
        countryName: COUNTRY_NAMES_BN[code] || code,
        url: st.url
      });
    });

    allChannels = list;
    populateCountryDropdown();
    renderChannels();

    if (statusMsg) {
      statusMsg.textContent = `মোট ${allChannels.length}টি ফ্রি সরাসরি লাইভ চ্যানেল প্রস্তুত।`;
    }

    const firstBD = allChannels.find((c) => c.code === "BD");
    if (firstBD) playStream(firstBD);
  } catch (err) {
    if (statusMsg) {
      statusMsg.textContent = "চ্যানেল তালিকা লোড করতে সমস্যা হয়েছে। ইন্টারনেট সংযোগ পরীক্ষা করুন।";
    }
  }
}

function getSortedCodes(list) {
  const codes = [...new Set(list.map((c) => c.code))];
  const top = PRIORITY_CODES.filter((c) => codes.includes(c));
  const others = codes.filter((c) => !PRIORITY_CODES.includes(c)).sort();
  return [...top, ...others];
}

function populateCountryDropdown() {
  if (!countryFilter) return;
  const codes = getSortedCodes(allChannels);
  codes.forEach((code) => {
    const option = document.createElement("option");
    option.value = code;
    option.textContent = COUNTRY_NAMES_BN[code] || code;
    countryFilter.appendChild(option);
  });
}

function renderChannels() {
  if (!channelsContainer) return;
  const query = searchInput ? searchInput.value.trim().toLowerCase() : "";
  const selectedCountry = countryFilter ? countryFilter.value : "ALL";

  const filtered = allChannels.filter((ch) => {
    const matchesCountry = selectedCountry === "ALL" || ch.code === selectedCountry;
    const matchesQuery =
      !query ||
      ch.name.toLowerCase().includes(query) ||
      ch.countryName.toLowerCase().includes(query) ||
      ch.code.toLowerCase().includes(query);
    return matchesCountry && matchesQuery;
  });

  const codes = getSortedCodes(filtered);
  channelsContainer.innerHTML = "";

  if (codes.length === 0) {
    channelsContainer.innerHTML = `<p style="color: var(--muted);">কোনো চ্যানেল খুঁজে পাওয়া যায়নি।</p>`;
    return;
  }

  codes.forEach((code) => {
    const group = filtered.filter((c) => c.code === code);
    const section = document.createElement("section");
    section.className = "country-section";

    const isPriority = PRIORITY_CODES.includes(code);
    const countryLabel = COUNTRY_NAMES_BN[code] || code;

    section.innerHTML = `
      <div class="country-header">
        <h2>${countryLabel} (${group.length})</h2>
        ${isPriority ? `<span class="priority-tag">অগ্রাধিকার দেশ</span>` : ""}
      </div>
      <div class="channel-grid"></div>
    `;

    const grid = section.querySelector(".channel-grid");

    group.forEach((ch) => {
      const card = document.createElement("div");
      card.className = `channel-card ${ch.id === activeChannelId ? "active" : ""}`;
      card.dataset.channelId = ch.id;
      card.innerHTML = `
        <div>
          <div class="channel-name">${ch.name}</div>
          <div class="channel-country">${ch.countryName}</div>
        </div>
        <button type="button" class="play-btn">▶ সরাসরি দেখুন</button>
      `;

      card.addEventListener("click", () => {
        playStream(ch);
        window.scrollTo({ top: 0, behavior: "smooth" });
      });

      grid.appendChild(card);
    });

    channelsContainer.appendChild(section);
  });
}

if (searchInput) searchInput.addEventListener("input", renderChannels);
if (countryFilter) countryFilter.addEventListener("change", renderChannels);
document.addEventListener("DOMContentLoaded", loadChannels);