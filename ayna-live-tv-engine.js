
/* =========================================================
   AYNA BOOK — LIVE TV ENGINE
   File: ayna-live-tv-engine.js
   Version: 1.0.0

   Features:
   - Live TV channel directory
   - HLS video streaming
   - Play / Pause
   - Volume control
   - Fullscreen
   - Channel switching
   - Stream error handling
   - Network status

   Only use authorized TV stream URLs.
========================================================= */

export function createAynaLiveTVEngine(options = {}) {
  const config = {
    videoElement: options.videoElement || null,
    hlsLibrary: options.hlsLibrary || null,
    channels: options.channels || [],
    autoplay: false,
    ...options
  };

  let video = config.videoElement;
  let hls = null;
  let currentChannel = null;
  let listeners = new Map();

  function emit(event, data = {}) {
    (listeners.get(event) || []).forEach(callback => {
      try {
        callback(data);
      } catch (error) {
        console.error("AYNA TV Event:", error);
      }
    });
  }

  function on(event, callback) {
    if (typeof callback !== "function") {
      throw new TypeError("Callback required");
    }

    if (!listeners.has(event)) {
      listeners.set(event, new Set());
    }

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
      country: String(channel.country || ""),
      language: String(channel.language || ""),
      streamUrl: url.href,
      format: String(channel.format || "hls")
    };
  }

  function destroyPlayer() {
    if (hls) {
      hls.destroy();
      hls = null;
    }

    if (video) {
      video.pause();
      video.removeAttribute("src");
      video.load();
    }
  }

  async function playChannel(channelInput) {
    if (!video) {
      throw new Error("Video player is not connected.");
    }

    const channel = validateChannel(channelInput);

    destroyPlayer();
    currentChannel = channel;

    if (channel.format === "hls") {
      const Hls = config.hlsLibrary ||
        window.Hls;

      if (Hls && Hls.isSupported()) {
        hls = new Hls();

        hls.loadSource(channel.streamUrl);
        hls.attachMedia(video);

        hls.on(Hls.Events.MANIFEST_PARSED, async () => {
          try {
            await video.play();
            emit("playing", channel);
          } catch (error) {
            emit("play-error", { error: error.message });
          }
        });

        hls.on(Hls.Events.ERROR, (_, data) => {
          emit("stream-error", {
            channel,
            type: data.type,
            details: data.details,
            fatal: data.fatal
          });

          if (data.fatal) {
            hls.destroy();
            hls = null;
          }
        });

      } else if (video.canPlayType(
        "application/vnd.apple.mpegurl"
      )) {
        video.src = channel.streamUrl;
        await video.play();
      } else {
        throw new Error("এই ব্রাউজারে HLS সমর্থিত নয়।");
      }
    } else {
      video.src = channel.streamUrl;
      await video.play();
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
    if (!video) {
      throw new Error("Video player unavailable.");
    }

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
    }
  }

  function addChannel(channelInput) {
    const channel = validateChannel(channelInput);

    const index = config.channels.findIndex(
      item => String(item.id) === channel.id
    );

    if (index >= 0) {
      config.channels[index] = channel;
    } else {
      config.channels.push(channel);
    }

    emit("channel-added", channel);
    return channel;
  }

  function getChannels() {
    return config.channels.map(channel => ({ ...channel }));
  }

  function getCurrentChannel() {
    return currentChannel ? { ...currentChannel } : null;
  }

  function getStatus() {
    return {
      engine: "AYNA LIVE TV",
      version: "1.0.0",
      currentChannel,
      playing: !!video && !video.paused,
      volume: video ? video.volume : null,
      networkOnline: navigator.onLine,
      channelCount: config.channels.length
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
    getChannels,
    getCurrentChannel,
    getStatus,
    destroy
  });
}

export default createAynaLiveTVEngine;
