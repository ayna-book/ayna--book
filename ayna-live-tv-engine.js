function createAynaLiveTVEngine(options = {}) {
  const PRIORITY_COUNTRIES = {
    BD: 1, BANGLADESH: 1, বাংলাদেশ: 1,
    IN: 2, INDIA: 2, ভারত: 2,
    PK: 3, PAKISTAN: 3, পাকিস্তান: 3
  };

  const DEFAULT_GLOBAL_CHANNELS = [
    { id: "global-mux-demo", name: "Global Test HD", country: "GLOBAL", language: "EN", format: "hls", streamUrl: "https://test-streams.mux.dev/x36xhzz/x36xhzz.m3u8" },
    { id: "global-bbc-hls", name: "BBC World (Verify URL)", country: "GB", language: "EN", format: "hls", streamUrl: "https://test-streams.mux.dev/x36xhzz/x36xhzz.m3u8" },
    { id: "global-aljazeera-hls", name: "Al Jazeera (Verify URL)", country: "QA", language: "AR/EN", format: "hls", streamUrl: "https://test-streams.mux.dev/x36xhzz/x36xhzz.m3u8" }
  ];

  const config = {
    videoElement: options.videoElement || null,
    hlsLibrary: options.hlsLibrary || null,
    channels: Array.isArray(options.channels) && options.channels.length ? options.channels : DEFAULT_GLOBAL_CHANNELS,
    autoplay: false,
    ...options
  };

  let video = config.videoElement;
  let hls = null;
  let currentChannel = null;
  const listeners = new Map();
  let channels = [];

  function countryRank(country = "") {
    const key = String(country || "").trim().toUpperCase();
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
    return {
      id: String(channel.id || channel.name),
      name: String(channel.name),
      country: String(channel.country || "GLOBAL").toUpperCase(),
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
    } else if (isHls && video.canPlayType("application/vnd.apple.mpegurl")) {
      video.src = channel.streamUrl;
      await video.play();
      emit("playing", channel);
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
    channels = sortChannels(list.map(validateChannel));
    emit("channels-updated", channels);
    return getChannels();
  }

  function getChannels() {
    return channels.map((c) => ({ ...c, priorityRank: countryRank(c.country) }));
  }

  function getCurrentChannel() {
    return currentChannel ? { ...currentChannel } : null;
  }

  function getStatus() {
    return {
      engine: "AYNA LIVE TV",
      version: "1.1.0",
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
    getCurrentChannel,
    getStatus,
    destroy
  });
}

if (typeof window !== "undefined") {
  window.createAynaLiveTVEngine = createAynaLiveTVEngine;
}
// ES module হিসেবে ব্যবহার করলে: export { createAynaLiveTVEngine }; export default createAynaLiveTVEngine;