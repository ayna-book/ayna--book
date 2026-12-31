
/* =====================================================
   AYNA BOOK — RADIO & TELEVISION
   File: broadcast.js
   ===================================================== */

(() => {
  "use strict";

  const KEY = "AYNA_BROADCAST_STATIONS_V1";

  const state = {
    stations: [],
    current: null,
    type: "radio",
    hls: null
  };

  const $ = (selector, root = document) =>
    root.querySelector(selector);

  function loadStations() {
    try {
      const saved = JSON.parse(localStorage.getItem(KEY) || "[]");
      state.stations = Array.isArray(saved) ? saved : [];
    } catch {
      state.stations = [];
    }
  }

  function saveStations() {
    localStorage.setItem(KEY, JSON.stringify(state.stations));
  }

  function safeText(value) {
    return String(value).replace(/[&<>"']/g, char => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;"
    })[char]);
  }

  function validUrl(value) {
    try {
      const url = new URL(value);
      return url.protocol === "https:" || url.protocol === "http:";
    } catch {
      return false;
    }
  }

  function stop() {
    const audio = $("#aynaBroadcastAudio");
    const video = $("#aynaBroadcastVideo");

    if (state.hls) {
      state.hls.destroy();
      state.hls = null;
    }

    [audio, video].forEach(player => {
      if (player) {
        player.pause();
        player.removeAttribute("src");
        player.load();
      }
    });

    state.current = null;
  }

  function playerElement() {
    return state.type === "tv"
      ? $("#aynaBroadcastVideo")
      : $("#aynaBroadcastAudio");
  }

  function play(station) {
    if (!station || !validUrl(station.url)) {
      alert("সঠিক HTTP বা HTTPS stream URL দিন।");
      return;
    }

    stop();
    state.current = station;

    const player = playerElement();
    if (!player) return;

    const isHls = /\.m3u8($|\?)/i.test(station.url);

    if (isHls && window.Hls && window.Hls.isSupported()) {
      state.hls = new window.Hls();
      state.hls.loadSource(station.url);
      state.hls.attachMedia(player);
      state.hls.on(window.Hls.Events.MANIFEST_PARSED, () => {
        player.play().catch(() => {
          alert("চালাতে Play চাপুন অথবা stream URL পরীক্ষা করুন।");
        });
      });
    } else {
      player.src = station.url;
      player.play().catch(() => {
        alert("এই stream চালানো যাচ্ছে না। URL, format বা CORS পরীক্ষা করুন।");
      });
    }

    const status = $("#aynaBroadcastStatus");
    if (status) status.textContent = "চলছে: " + station.name;
  }

  function render() {
    const list = $("#aynaBroadcastList");
    if (!list) return;

    const items = state.stations.filter(item => item.type === state.type);

    list.innerHTML = items.length
      ? items.map(item => `
          <div class="ayna-broadcast-item">
            <span>${safeText(item.name)}</span>
            <button type="button" data-play="${safeText(item.id)}">▶ চালান</button>
            <button type="button" data-delete="${safeText(item.id)}">মুছুন</button>
          </div>
        `).join("")
      : "<p>এখনো কোনো স্টেশন যোগ করা হয়নি।</p>";
  }

  function addStation() {
    const name = $("#aynaBroadcastName")?.value.trim();
    const url = $("#aynaBroadcastUrl")?.value.trim();

    if (!name || !url || !validUrl(url)) {
      alert("স্টেশনের নাম এবং সঠিক HTTP/HTTPS URL দিন।");
      return;
    }

    state.stations.push({
      id: window.crypto?.randomUUID?.() ||
        "station-" + Date.now() + "-" + Math.random().toString(36).slice(2),
      name,
      url,
      type: state.type,
      createdAt: Date.now()
    });

    saveStations();
    $("#aynaBroadcastName").value = "";
    $("#aynaBroadcastUrl").value = "";
    render();
  }

  function createUI() {
    if ($("#aynaBroadcastApp")) return;

    const host =
      $("#page-media") ||
      $("#page-home") ||
      document.body;

    const section = document.createElement("section");
    section.id = "aynaBroadcastApp";
    section.className = "ayna-broadcast";

    section.innerHTML = `
      <h2>AYNA BOOK — রেডিও ও টেলিভিশন</h2>

      <div class="ayna-broadcast-tabs">
        <button type="button" id="aynaRadioTab">📻 রেডিও</button>
        <button type="button" id="aynaTvTab">📺 টেলিভিশন</button>
      </div>

      <p id="aynaBroadcastStatus">কোনো স্টেশন চালু নেই</p>

      <audio id="aynaBroadcastAudio" controls playsinline></audio>
      <video id="aynaBroadcastVideo" controls playsinline
        style="display:none;max-width:100%;width:100%;"></video>

      <h3>নতুন স্টেশন যোগ করুন</h3>
      <input id="aynaBroadcastName" type="text"
        placeholder="স্টেশনের নাম">
      <input id="aynaBroadcastUrl" type="url"
        placeholder="HTTPS stream URL">
      <button type="button" id="aynaBroadcastAdd">স্টেশন যোগ করুন</button>

      <h3>স্টেশন তালিকা</h3>
      <div id="aynaBroadcastList"></div>
    `;

    host.appendChild(section);

    $("#aynaRadioTab").addEventListener("click", () => {
      stop();
      state.type = "radio";
      $("#aynaBroadcastAudio").style.display = "block";
      $("#aynaBroadcastVideo").style.display = "none";
      render();
    });

    $("#aynaTvTab").addEventListener("click", () => {
      stop();
      state.type = "tv";
      $("#aynaBroadcastAudio").style.display = "none";
      $("#aynaBroadcastVideo").style.display = "block";
      render();
    });

    $("#aynaBroadcastAdd").addEventListener("click", addStation);

    $("#aynaBroadcastList").addEventListener("click", event => {
      const playId = event.target.dataset.play;
      const deleteId = event.target.dataset.delete;

      if (playId) {
        const station = state.stations.find(item => item.id === playId);
        play(station);
      }

      if (deleteId) {
        stop();
        state.stations = state.stations.filter(item => item.id !== deleteId);
        saveStations();
        render();
      }
    });
  }

  function init() {
    loadStations();
    createUI();
    render();
  }

  window.AYNA_BROADCAST = Object.freeze({
    init,
    play,
    stop,
    render
  });

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init, { once: true });
  } else {
    init();
  }

})();
