/* ============================================================
   AYNA BOOK — BROADCAST (RADIO & TV) MODULE
   File: broadcast.js
   ============================================================ */

(() => {
  const CHANNELS = {
    radio: [
      { name: "AYNA Radio 1 (Stream URL যুক্ত করুন)", url: "" },
      { name: "AYNA News Radio", url: "" }
    ],
    tv: [
      { name: "AYNA Live TV (HLS/MP4 URL যুক্ত করুন)", url: "" }
    ]
  };

  function createBroadcastUI() {
    const mediaPage = document.getElementById("page-media");
    if (!mediaPage || document.getElementById("aynaBroadcastCard")) return;

    const card = document.createElement("div");
    card.id = "aynaBroadcastCard";
    card.className = "content-card";
    card.innerHTML = `
      <h2>📻 লাইভ রেডিও ও টেলিভিশন</h2>
      <p style="margin:6px 0;opacity:.85;">আপনার বৈধ লাইভ স্ট্রিম (MP3 / HLS / MP4) লিংক দিয়ে এখানে সম্প্রচার চালাতে পারবেন।</p>
      <label for="broadcastStreamUrl">স্ট্রিম লিংক (URL)</label>
      <input id="broadcastStreamUrl" type="url" placeholder="https://example.com/live-stream.mp3 অথবা .mp4">
      <div style="display:flex;gap:8px;flex-wrap:wrap;margin:8px 0;">
        <button type="button" id="playRadioBtn" class="gold-button">📻 রেডিও চালান</button>
        <button type="button" id="playTvBtn" class="gold-button">📺 টিভি চালান</button>
        <button type="button" id="stopBroadcastBtn" class="gold-button">⏹ বন্ধ করুন</button>
      </div>
      <p id="broadcastStatus" class="status-message"></p>
      <audio id="aynaRadioPlayer" controls style="width:100%;margin-top:8px;" hidden></audio>
      <video id="aynaTvPlayer" controls playsinline style="width:100%;margin-top:8px;border-radius:10px;" hidden></video>
    `;

    mediaPage.appendChild(card);

    const urlInput = document.getElementById("broadcastStreamUrl");
    const statusEl = document.getElementById("broadcastStatus");
    const radio = document.getElementById("aynaRadioPlayer");
    const tv = document.getElementById("aynaTvPlayer");

    function stopAll() {
      radio.pause();
      radio.src = "";
      radio.hidden = true;
      tv.pause();
      tv.src = "";
      tv.hidden = true;
      statusEl.textContent = "সম্প্রচার বন্ধ করা হয়েছে।";
    }

    document.getElementById("playRadioBtn")?.addEventListener("click", () => {
      const url = urlInput.value.trim() || CHANNELS.radio[0]?.url;
      if (!url) {
        statusEl.textContent = "আগে একটি বৈধ অডিও/রেডিও স্ট্রিম URL দিন।";
        return;
      }
      stopAll();
      radio.src = url;
      radio.hidden = false;
      radio.play().catch(() => {});
      statusEl.textContent = "রেডিও সম্প্রচার চালু হয়েছে।";
    });

    document.getElementById("playTvBtn")?.addEventListener("click", () => {
      const url = urlInput.value.trim() || CHANNELS.tv[0]?.url;
      if (!url) {
        statusEl.textContent = "আগে একটি বৈধ ভিডিও/টিভি স্ট্রিম URL দিন।";
        return;
      }
      stopAll();
      tv.src = url;
      tv.hidden = false;
      tv.play().catch(() => {});
      statusEl.textContent = "টিভি সম্প্রচার চালু হয়েছে।";
    });

    document.getElementById("stopBroadcastBtn")?.addEventListener("click", stopAll);
  }

  window.AYNA_BROADCAST = {
    channels: CHANNELS,
    init: createBroadcastUI
  };

  window.AYNA_BROADCAST_INIT = createBroadcastUI;
})();