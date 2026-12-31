
/**
 * AYNA BOOK — Radio & TV Broadcasting Module
 * Supports:
 * Radio: MP3, AAC, HLS
 * TV: MP4, HLS
 *
 * Note:
 * - HTTPS stream URL ব্যবহার করুন।
 * - স্টেশনগুলো এই ব্রাউজারের localStorage-এ সংরক্ষিত হয়।
 * - HLS চালাতে hls.js প্রয়োজন হতে পারে।
 * - বাস্তব সম্প্রচারের জন্য অনুমোদিত লাইভ স্ট্রিম URL লাগবে।
 */

(() => {
  "use strict";

  const STORAGE_KEY = "ayna_book_broadcast_stations_v1";

  const state = {
    stations: [],
    currentStationId: null,
    hls: null
  };

  const $ = (id) => document.getElementById(id);

  function loadStations() {
    try {
      const saved = JSON.parse(
        localStorage.getItem(STORAGE_KEY) || "[]"
      );

      state.stations = Array.isArray(saved) ? saved : [];
    } catch (error) {
      console.error("স্টেশন তালিকা লোড হয়নি:", error);
      state.stations = [];
    }
  }

  function saveStations() {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify(state.stations)
    );
  }

  function safeText(value) {
    return String(value ?? "").replace(
      /[&<>"']/g,
      (char) => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#039;"
      })[char]
    );
  }

  function validStreamUrl(value) {
    try {
      const url = new URL(value);

      return url.protocol === "https:";
    } catch {
      return false;
    }
  }

  function getPlayer(type) {
    return $(type === "tv" ? "aynaTvPlayer" : "aynaRadioPlayer");
  }

  function getStatusElement() {
    return $("aynaBroadcastStatus");
  }

  function setStatus(message) {
    const status = getStatusElement();

    if (status) {
      status.textContent = message;
    }
  }

  function stopHls() {
    if (state.hls) {
      state.hls.destroy();
      state.hls = null;
    }
  }

  function stopAllPlayers() {
    ["radio", "tv"].forEach((type) => {
      const player = getPlayer(type);

      if (player) {
        player.pause();
        player.removeAttribute("src");
        player.load();
      }
    });

    stopHls();
  }

  async function loadHls(player, url) {
    if (player.canPlayType("application/vnd.apple.mpegurl")) {
      player.src = url;
      await player.play();
      return;
    }

    if (!window.Hls) {
      const module = await import(
        "https://cdn.jsdelivr.net/npm/hls.js@1.5.18/+esm"
      );

      const Hls = module.default;

      if (!Hls.isSupported()) {
        throw new Error("এই ব্রাউজারে HLS সমর্থিত নয়।");
      }

      state.hls = new Hls();
      state.hls.loadSource(url);
      state.hls.attachMedia(player);

      await new Promise((resolve, reject) => {
        state.hls.on(Hls.Events.MANIFEST_PARSED, resolve);
        state.hls.on(Hls.Events.ERROR, (_, data) => {
          if (data.fatal) {
            reject(new Error("HLS স্ট্রিম চালানো যায়নি।"));
          }
        });
      });

      await player.play();
      return;
    }

    if (!window.Hls.isSupported()) {
      throw new Error("HLS চালানোর সুবিধা নেই।");
    }

    state.hls = new window.Hls();
    state.hls.loadSource(url);
    state.hls.attachMedia(player);

    await new Promise((resolve, reject) => {
      state.hls.on(
        window.Hls.Events.MANIFEST_PARSED,
        resolve
      );

      state.hls.on(
        window.Hls.Events.ERROR,
        (_, data) => {
          if (data.fatal) {
            reject(new Error("HLS স্ট্রিমে সমস্যা হয়েছে।"));
          }
        }
      );
    });

    await player.play();
  }

  async function playStation(stationId) {
    const station = state.stations.find(
      (item) => item.id === stationId
    );

    if (!station) {
      setStatus("স্টেশন পাওয়া যায়নি।");
      return;
    }

    if (!validStreamUrl(station.url)) {
      setStatus("সঠিক HTTPS স্ট্রিম URL দিন।");
      return;
    }

    stopAllPlayers();

    const player = getPlayer(station.type);

    if (!player) {
      setStatus("প্লেয়ার HTML-এ পাওয়া যায়নি।");
      return;
    }

    state.currentStationId = station.id;

    try {
      setStatus("স্ট্রিম সংযোগ করা হচ্ছে...");

      if (
        station.url.toLowerCase().includes(".m3u8")
      ) {
        await loadHls(player, station.url);
      } else {
        player.src = station.url;
        await player.play();
      }

      setStatus(
        `${station.name} — সম্প্রচার চলছে`
      );

      renderStations();
    } catch (error) {
      console.error("Broadcast error:", error);

      setStatus(
        "চালানো যায়নি। URL, নেটওয়ার্ক বা সম্প্রচারকের অনুমতি পরীক্ষা করুন।"
      );
    }
  }

  function deleteStation(stationId) {
    const station = state.stations.find(
      (item) => item.id === stationId
    );

    if (!station) return;

    if (
      !window.confirm(
        `${station.name} মুছে ফেলবেন?`
      )
    ) {
      return;
    }

    if (state.currentStationId === stationId) {
      stopAllPlayers();
      state.currentStationId = null;
    }

    state.stations = state.stations.filter(
      (item) => item.id !== stationId
    );

    saveStations();
    renderStations();
    setStatus("স্টেশন মুছে ফেলা হয়েছে।");
  }

  function renderStations() {
    const radioList = $("aynaRadioStations");
    const tvList = $("aynaTvStations");

    if (!radioList || !tvList) return;

    radioList.innerHTML = "";
    tvList.innerHTML = "";

    state.stations.forEach((station) => {
      const item = document.createElement("div");

      item.className = "ayna-station-item";

      item.innerHTML = `
        <span>
          <strong>${safeText(station.name)}</strong>
          <small>${safeText(station.country || "")}</small>
        </span>

        <button
          type="button"
          data-play="${safeText(station.id)}"
        >চালান</button>

        <button
          type="button"
          data-delete="${safeText(station.id)}"
        >মুছুন</button>
      `;

      const target =
        station.type === "tv" ? tvList : radioList;

      target.appendChild(item);
    });
  }

  function addStation(event) {
    event.preventDefault();

    const name = $("aynaStationName")?.value.trim();
    const type = $("aynaStationType")?.value;
    const country = $("aynaStationCountry")?.value.trim();
    const url = $("aynaStationUrl")?.value.trim();

    if (!name || !url || !["radio", "tv"].includes(type)) {
      setStatus("সব প্রয়োজনীয় তথ্য পূরণ করুন।");
      return;
    }

    if (!validStreamUrl(url)) {
      setStatus("শুধু HTTPS স্ট্রিম URL গ্রহণ করা হবে।");
      return;
    }

    const station = {
      id: crypto.randomUUID(),
      name,
      type,
      country,
      url,
      createdAt: new Date().toISOString()
    };

    state.stations.push(station);

    saveStations();
    renderStations();

    $("aynaStationForm")?.reset();

    setStatus("স্টেশন যোগ হয়েছে।");

  }

  function setupEvents() {
    $("aynaStationForm")?.addEventListener(
      "submit",
      addStation
    );

    document.addEventListener("click", (event) => {
      const playButton = event.target.closest(
        "[data-play]"
      );

      const deleteButton = event.target.closest(
        "[data-delete]"
      );

      if (playButton) {
        playStation(playButton.dataset.play);
      }

      if (deleteButton) {
        deleteStation(deleteButton.dataset.delete);
      }
    });

    ["radio", "tv"].forEach((type) => {
      const player = getPlayer(type);

      if (!player) return;

      player.addEventListener("error", () => {
        setStatus("স্ট্রিমে সমস্যা হয়েছে।");
      });
    });
  }

  function initialize() {
    loadStations();
    setupEvents();
    renderStations();
    setStatus("রেডিও ও টিভি প্রস্তুত।");
  }

  if (document.readyState === "loading") {
    document.addEventListener(
      "DOMContentLoaded",
      initialize
    );
  } else {
    initialize();
  }

})();
