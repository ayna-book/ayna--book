
/* =====================================================
   AYNA BOOK ★ WORLD TV 300
   File: tv.js
   Playlist | Search | Country | HLS | One Touch
   ===================================================== */

const TV_PLAYLISTS = [
  "https://iptv-org.github.io/iptv/index.m3u",
  "https://nexonic-technologies.github.io/nexonic-iptv/playlists/verified.m3u"
];

const TV_MAX_CHANNELS = 300;

const video = document.getElementById("video");
const channelList = document.getElementById("channels");
const statusBox = document.getElementById("status");
const nowPlaying = document.getElementById("now");
const searchBox = document.getElementById("search");
const countryBox = document.getElementById("country");
const countBox = document.getElementById("count");

let tvChannels = [];
let currentChannelIndex = -1;
let hlsPlayer = null;

function tvStatus(message) {
  if (statusBox) statusBox.textContent = message;
}

function parseTVPlaylist(text) {
  const lines = text.split(/\r?\n/);
  const channels = [];
  let info = "";

  for (const line of lines) {
    const value = line.trim();

    if (value.startsWith("#EXTINF")) {
      info = value;
      continue;
    }

    if (value && !value.startsWith("#") && info) {
      const name = info.split(",").pop().trim();
      const countryMatch =
        info.match(/tvg-country="([^"]+)"/i);
      const logoMatch =
        info.match(/tvg-logo="([^"]+)"/i);
      const groupMatch =
        info.match(/group-title="([^"]+)"/i);

      channels.push({
        name: name || "Unknown Channel",
        country: countryMatch ? countryMatch[1] : "Other",
        logo: logoMatch ? logoMatch[1] : "",
        group: groupMatch ? groupMatch[1] : "General",
        url: value
      });

      info = "";
    }
  }

  return channels;
}

async function fetchTVPlaylist(url) {
  const response = await fetch(url);

  if (!response.ok) {
    throw new Error("Playlist HTTP error: " + response.status);
  }

  return parseTVPlaylist(await response.text());
}

async function loadTVChannels() {
  tvStatus("AYNA BOOK TV: Loading channels...");

  const combined = [];

  for (const playlist of TV_PLAYLISTS) {
    try {
      const channels = await fetchTVPlaylist(playlist);
      combined.push(...channels);
    } catch (error) {
      console.warn("TV playlist unavailable:", error);
    }
  }

  const unique = new Map();

  for (const channel of combined) {
    const key = channel.url;
    if (!unique.has(key)) unique.set(key, channel);
  }

  tvChannels = [...unique.values()].slice(0, TV_MAX_CHANNELS);

  if (!tvChannels.length) {
    tvStatus(
      "চ্যানেল লোড হয়নি। ইন্টারনেট বা Playlist সংযোগ পরীক্ষা করুন।"
    );
    return;
  }

  populateCountries();
  renderTVChannels();

  tvStatus("AYNA BOOK TV প্রস্তুত। চ্যানেল নির্বাচন করুন।");
}

function populateCountries() {
  if (!countryBox) return;

  const countries = [
    ...new Set(tvChannels.map(channel => channel.country))
  ].sort();

  countryBox.innerHTML = '<option value="">সব দেশ</option>';

  countries.forEach(name => {
    const option = document.createElement("option");
    option.value = name;
    option.textContent = name;
    countryBox.appendChild(option);
  });
}

function renderTVChannels() {
  if (!channelList) return;

  const query = (searchBox?.value || "").toLowerCase();
  const selectedCountry = countryBox?.value || "";

  const filtered = tvChannels.filter(channel => {
    const matchesName =
      channel.name.toLowerCase().includes(query);

    const matchesCountry =
      !selectedCountry || channel.country === selectedCountry;

    return matchesName && matchesCountry;
  });

  channelList.innerHTML = "";

  if (countBox) {
    countBox.textContent =
      `প্রদর্শিত: ${filtered.length} | সর্বোচ্চ: ${TV_MAX_CHANNELS}`;
  }

  filtered.forEach(channel => {
    const serial = tvChannels.indexOf(channel) + 1;

    const button = document.createElement("button");
    button.type = "button";
    button.className = "channel";

    if (
      currentChannelIndex >= 0 &&
      tvChannels[currentChannelIndex]?.url === channel.url
    ) {
      button.classList.add("active");
    }

    const title = document.createElement("strong");
    title.textContent = `${serial}. ${channel.name}`;

    const detail = document.createElement("div");
    detail.className = "small";
    detail.textContent =
      `${channel.country} • ${channel.group}`;

    button.append(title, detail);
    button.addEventListener("click", () => playTVChannel(serial - 1));

    channelList.appendChild(button);
  });
}

function playTVChannel(index) {
  const channel = tvChannels[index];

  if (!channel || !video) return;

  currentChannelIndex = index;

  if (hlsPlayer) {
    hlsPlayer.destroy();
    hlsPlayer = null;
  }

  video.pause();
  video.removeAttribute("src");
  video.load();

  if (nowPlaying) {
    nowPlaying.textContent =
      `▶ ${index + 1}. ${channel.name} | ${channel.country}`;
  }

  tvStatus("চ্যানেল সংযোগ করা হচ্ছে...");

  const isHLS = /\.m3u8($|\?)/i.test(channel.url);

  if (isHLS && window.Hls && Hls.isSupported()) {
    hlsPlayer = new Hls();

    hlsPlayer.loadSource(channel.url);
    hlsPlayer.attachMedia(video);

    hlsPlayer.on(Hls.Events.MANIFEST_PARSED, () => {
      video.play().then(() => {
        tvStatus("চ্যানেল চালু হয়েছে।");
      }).catch(() => {
        tvStatus("ভিডিও চালাতে Play চাপুন।");
      });
    });

    hlsPlayer.on(Hls.Events.ERROR, (event, data) => {
      if (data.fatal) {
        tvStatus("এই চ্যানেলের স্ট্রিম পাওয়া যাচ্ছে না।");
      }
    });

  } else {
    video.src = channel.url;

    video.play().then(() => {
      tvStatus("চ্যানেল চালু হয়েছে।");
    }).catch(() => {
      tvStatus("Play চাপুন অথবা অন্য চ্যানেল নির্বাচন করুন।");
    });
  }

  renderTVChannels();
}

function nextTVChannel() {
  if (currentChannelIndex < tvChannels.length - 1) {
    playTVChannel(currentChannelIndex + 1);
  }
}

function previousTVChannel() {
  if (currentChannelIndex > 0) {
    playTVChannel(currentChannelIndex - 1);
  }
}

function fullscreenTV() {
  if (!video) return;

  if (video.requestFullscreen) {
    video.requestFullscreen();
  } else if (video.webkitEnterFullscreen) {
    video.webkitEnterFullscreen();
  }
}

// Button connections
document.getElementById("next")?.addEventListener(
  "click", nextTVChannel
);

document.getElementById("previous")?.addEventListener(
  "click", previousTVChannel
);

document.getElementById("fullscreen")?.addEventListener(
  "click", fullscreenTV
);

searchBox?.addEventListener("input", renderTVChannels);
countryBox?.addEventListener("change", renderTVChannels);

// Start
loadTVChannels();
