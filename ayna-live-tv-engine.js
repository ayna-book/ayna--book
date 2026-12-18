/* =========================================================
   AYNA BOOK — LIVE TV ENGINE
   File: ayna-live-tv-engine.js
   Version: 1.3.0
   ========================================================= */

function createAynaLiveTVEngine(options = {}) {
  const PRIORITY_COUNTRIES = {
    BD: 1, BANGLADESH: 1, বাংলাদেশ: 1,
    IN: 2, INDIA: 2, ভারত: 2,
    PK: 3, PAKISTAN: 3, পাকিস্তান: 3
  };

  const COUNTRY_LABELS = {
    BD: "বাংলাদেশ (BD)",
    IN: "ভারত (IN)",
    PK: "পাকিস্তান (PK)",
    GLOBAL: "বিশ্বের জনপ্রিয় (Global)"
  };

  const config = {
    videoElement: options.videoElement || null,
    hlsLibrary: options.hlsLibrary || null,
    channels: Array.isArray(options.channels) ? options.channels : [],
    autoplay: false,
    ...options
  };

  let video = config.videoElement;
  let hls = null;
  let currentChannel = null;
  const listeners = new Map();
  let channels = [];

  function normalizeCountry(country = "") {
    const raw = String(country || "GLOBAL").trim().toUpperCase();
    if (raw === "BANGLADESH" || raw === "বাংলাদেশ") return "BD";
    if (raw === "INDIA" || raw === "ভারত") return "IN";
    if (raw === "PAKISTAN" || raw === "পাকিস্তান") return "PK";
    return raw || "GLOBAL";
  }

  function countryRank(country = "") {
    const key = normalizeCountry(country);
    return PRIORITY_COUNTRIES[key] ?? 99;
  }

  function validateChannel(channel) {
    if (!channel || !channel.name || !channel.streamUrl) {
      throw new Error("Channel name and stream URL are required.");
    }
    const url = new URL(channel.streamUrl);
    if (url.protocol !== "https:") {
      throw new Error("Only HTTPS stream URLs are accepted.");
    }
    const country = normalizeCountry(channel.country);
    return {
      id: String(channel.id || channel.name),
      name: String(channel.name),
      country,
      groupLabel: COUNTRY_LABELS[country] || `${country} (Global)`,
      language: String(channel.language || ""),
      streamUrl: url.href,
      format: String(channel.format || (/\.m3u8(\?|$)/i.test(url.href) ? "hls" : "auto"))
    };
  }

  function sortChannels(list) {
    return [...list].sort((a, b) => {
      const ra = countryRank(a.country);
      const rb = countryRank(b.country);
      if (ra !== rb) return ra - rb;
      return a.name.localeCompare(b.name, "bn");
    });
  }

  channels = sortChannels(config.channels.map(validateChannel));

  function emit(event, data = {}) {
    const set = listeners.get(event);
    if (!set) return;
    [...set].forEach((callback) => {
      try {
        callback(data);
      } catch (error) {
        console.error("AYNA TV Event:", error);
      }
    });
  }

  function on(event, callback) {
    if (typeof callback !== "function") throw new TypeError("Callback required");
    if (!listeners.has(event)) listeners.set(event, new Set());
    listeners.get(event).add(callback);
    return () => listeners.get(event)?.delete(callback);
  }

  function setVideoElement(element) {
    if (!(element instanceof HTMLVideoElement)) {
      throw new Error("A valid HTML video element is required.");
    }
    video = element;
    video.playsInline = true;
    video.controls = true;
    return true;
  }

  function destroyPlayer() {
    if (hls) {
      try { hls.destroy(); } catch (_) {}
      hls = null;
    }
    if (video) {
      video.pause();
      video.removeAttribute("src");
      video.load();
    }
  }

  async function playChannel(channelInput) {
    if (!video) throw new Error("Video player is not connected.");
    const channel = validateChannel(channelInput);
    destroyPlayer();
    currentChannel = channel;
    video.muted = false;

    const Hls = config.hlsLibrary || (typeof window !== "undefined" ? window.Hls : null);
    const isHls = channel.format === "hls" || /\.m3u8(\?|$)/i.test(channel.streamUrl);

    if (isHls && Hls && Hls.isSupported()) {
      hls = new Hls({ enableWorker: true });
      hls.loadSource(channel.streamUrl);
      hls.attachMedia(video);

      hls.on(Hls.Events.MANIFEST_PARSED, async () => {
        try {
          await video.play();
          emit("playing", channel);
        } catch (error) {
          emit("play-error", { channel, error: error.message });
        }
      });

      hls.on(Hls.Events.ERROR, (_, data) => {
        emit("stream-error", { channel, type: data.type, details: data.details, fatal: data.fatal });
        if (data.fatal && hls) {
          if (data.type === Hls.ErrorTypes.MEDIA_ERROR) {
            hls.recoverMediaError();
          } else {
            try { hls.destroy(); } catch (_) {}
            hls = null;
          }
        }
      });
    } else {
      video.src = channel.streamUrl;
      await video.play();
      emit("playing", channel);
    }

    emit("channel-changed", channel);
    return channel;
  }

  function pause() {
    if (!video) return;
    video.pause();
    emit("paused", currentChannel);
  }

  async function resume() {
    if (!video) throw new Error("Video player unavailable.");
    await video.play();
    emit("playing", currentChannel);
  }

  function setVolume(value) {
    if (!video) return;
    const volume = Number(value);
    if (!Number.isFinite(volume) || volume < 0 || volume > 1) {
      throw new Error("Volume must be between 0 and 1.");
    }
    video.volume = volume;
    return video.volume;
  }

  async function fullscreen() {
    if (!video) return;
    if (video.requestFullscreen) {
      await video.requestFullscreen();
    } else if (typeof video.webkitEnterFullscreen === "function") {
      video.webkitEnterFullscreen();
    }
  }

  function addChannel(channelInput) {
    const channel = validateChannel(channelInput);
    const idx = channels.findIndex((item) => String(item.id) === channel.id);
    if (idx >= 0) channels[idx] = channel;
    else channels.push(channel);
    channels = sortChannels(channels);
    emit("channel-added", channel);
    return channel;
  }

  function setChannels(list = []) {
    const validList = [];
    for (const item of list) {
      try {
        validList.push(validateChannel(item));
      } catch (_) {}
    }
    channels = sortChannels(validList);
    emit("channels-updated", channels);
    return getChannels();
  }

  function getChannels(filterCountry = "ALL") {
    const code = String(filterCountry || "ALL").toUpperCase();
    const base = code === "ALL" ? channels : channels.filter((c) => c.country === code);
    return base.map((c) => ({ ...c, priorityRank: countryRank(c.country) }));
  }

  function renderList(containerEl, filterCountry = "ALL") {
    if (!containerEl) return;
    const list = getChannels(filterCountry);
    containerEl.innerHTML = "";

    if (!list.length) {
      containerEl.innerHTML = '<div class="muted">কোনো চ্যানেল পাওয়া যায়নি। channels.json চেক করুন।</div>';
      return;
    }

    list.forEach((ch) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "btn tv-ch";
      btn.textContent = `[${ch.country}] ${ch.name}`;
      btn.addEventListener("click", () => {
        playChannel(ch).catch((err) => emit("play-error", { channel: ch, error: err.message }));
      });
      containerEl.appendChild(btn);
    });
  }

  function getCurrentChannel() {
    return currentChannel ? { ...currentChannel } : null;
  }

  function getStatus() {
    return {
      engine: "AYNA LIVE TV",
      version: "1.3.0",
      currentChannel,
      playing: !!video && !video.paused,
      volume: video ? video.volume : null,
      networkOnline: typeof navigator !== "undefined" ? navigator.onLine : true,
      channelCount: channels.length
    };
  }

  function destroy() {
    destroyPlayer();
    currentChannel = null;
    listeners.clear();
  }

  return Object.freeze({
    on,
    setVideoElement,
    playChannel,
    pause,
    resume,
    setVolume,
    fullscreen,
    addChannel,
    setChannels,
    getChannels,
    renderList,
    getCurrentChannel,
    getStatus,
    destroy
  });
}

async function loadChannelsFromJson(tvEngine, listContainer, jsonUrl = "./channels.json") {
  const cacheKey = "ayna_tv_channels_cache_v1";
  let loaded = false;

  try {
    const sep = jsonUrl.includes("?") ? "&" : "?";
    const res = await fetch(`${jsonUrl}${sep}v=${Date.now()}`, { cache: "no-store" });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    const list = Array.isArray(data?.channels) ? data.channels : [];
    if (list.length) {
      try { localStorage.setItem(cacheKey, JSON.stringify(list)); } catch (_) {}
      tvEngine.setChannels(list);
      loaded = true;
    }
  } catch (_) {
    try {
      const cached = JSON.parse(localStorage.getItem(cacheKey) || "[]");
      if (Array.isArray(cached) && cached.length) {
        tvEngine.setChannels(cached);
        loaded = true;
      }
    } catch (__) {}
  }

  if (listContainer) tvEngine.renderList(listContainer, "ALL");
  return loaded;
}

if (typeof window !== "undefined") {
  window.createAynaLiveTVEngine = createAynaLiveTVEngine;
  window.loadChannelsFromJson = loadChannelsFromJson;
}