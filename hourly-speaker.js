const KEY = "ayna_hourly_speaker_v1";

function formatBnTime(date = new Date()) {
  const h = date.getHours();
  const m = date.getMinutes();
  const period = h < 12 ? "সকাল" : h < 15 ? "দুপুর" : h < 18 ? "বিকাল" : h < 20 ? "সন্ধ্যা" : "রাত";
  const h12 = h % 12 === 0 ? 12 : h % 12;
  const bnDigits = (n) => String(n).replace(/\d/g, (d) => "০১২৩৪৫৬৭৮৯"[d]);
  return `এখন ${period} ${bnDigits(h12)}টা ${bnDigits(m)} মিনিট`;
}

function speakTime(text) {
  if (!text) return;
  if (window.AynaClockBridge?.speakNow) {
    try {
      window.AynaClockBridge.speakNow(text);
      return;
    } catch (_) {}
  }
  if ("speechSynthesis" in window) {
    try {
      speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(text);
      u.lang = "bn-BD";
      speechSynthesis.speak(u);
    } catch (_) {}
  }
}

export function initHourlySpeaker() {
  const page = document.querySelector('#pagesTrack > .page[data-title="Alarm"]');
  const card = page?.querySelector(".card");
  if (!card) return;

  // আগের অ্যালার্ম প্যানেল থাকলে সরান
  document.getElementById("aynaAlarmPanel")?.remove();
  if (document.getElementById("aynaHourlySpeakerPanel")) return;

  let cfg = { enabled: true, intervalHours: 1, lastSlot: "" };
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) || "null");
    if (saved && typeof saved === "object") cfg = { ...cfg, ...saved };
  } catch (_) {}

  const panel = document.createElement("div");
  panel.id = "aynaHourlySpeakerPanel";
  panel.style.marginTop = "12px";
  panel.innerHTML = `
    <div class="row" style="gap:8px;flex-wrap:wrap">
      <select id="hourlyIntervalSelect">
        <option value="1" ${cfg.intervalHours === 1 ? "selected" : ""}>প্রতি ১ ঘণ্টা পর পর</option>
        <option value="2" ${cfg.intervalHours === 2 ? "selected" : ""}>প্রতি ২ ঘণ্টা পর পর</option>
      </select>
      <button id="hourlyToggleBtn" class="gold" type="button">${cfg.enabled ? "চালু (ON)" : "বন্ধ (OFF)"}</button>
      <button id="hourlyTestBtn" type="button">এখনই বলুন</button>
    </div>
    <div id="hourlyStatus" class="muted" style="margin-top:8px">
      ${cfg.enabled ? `সক্রিয়: প্রতি ${cfg.intervalHours} ঘণ্টা পর পর সময় বলবে` : "বন্ধ আছে"}
    </div>
    <div class="muted" style="margin-top:6px">
      নোট: অ্যাপ পুরোপুরি বন্ধ অবস্থায় স্থায়ী ঘোষণার জন্য Android Foreground Service/Bridge সক্রিয় থাকতে হবে।
    </div>
  `;
  card.appendChild(panel);

  const save = () => {
    try { localStorage.setItem(KEY, JSON.stringify(cfg)); } catch (_) {}
  };

  const syncNative = () => {
    const hours = Number(cfg.intervalHours) === 2 ? 2 : 1;
    window.AynaClockBridge?.setHourlyAnnouncement?.(Boolean(cfg.enabled), hours);
  };

  const updateStatus = (extra = "") => {
    const el = document.getElementById("hourlyStatus");
    if (!el) return;
    const base = cfg.enabled
      ? `সক্রিয়: প্রতি ${cfg.intervalHours} ঘণ্টা পর পর লাইভ সময় বলবে`
      : "বন্ধ আছে";
    el.textContent = extra ? `${base} — ${extra}` : base;
  };

  const tick = () => {
    if (!cfg.enabled) return;
    const now = new Date();
    const h = now.getHours();
    const m = now.getMinutes();
    const step = Number(cfg.intervalHours) === 2 ? 2 : 1;
    const slot = `${now.toISOString().slice(0, 10)}_${h}`;

    if (h % step === 0 && m === 0 && cfg.lastSlot !== slot) {
      cfg.lastSlot = slot;
      save();
      const phrase = formatBnTime(now);
      speakTime(phrase);
      updateStatus(`সর্বশেষ ঘোষণা: ${phrase}`);
    }
  };

  document.getElementById("hourlyIntervalSelect")?.addEventListener("change", (e) => {
    cfg.intervalHours = Number(e.target.value) === 2 ? 2 : 1;
    save();
    syncNative();
    updateStatus();
  });

  document.getElementById("hourlyToggleBtn")?.addEventListener("click", (e) => {
    cfg.enabled = !cfg.enabled;
    e.currentTarget.textContent = cfg.enabled ? "চালু (ON)" : "বন্ধ (OFF)";
    save();
    syncNative();
    updateStatus();
  });

  document.getElementById("hourlyTestBtn")?.addEventListener("click", () => {
    const phrase = formatBnTime(new Date());
    speakTime(phrase);
    updateStatus(`টেস্ট: ${phrase}`);
  });

  // Service Worker-এ সিঙ্ক (খোলা/ব্যাকগ্রাউন্ড ট্যাবের জন্য)
  if ("serviceWorker" in navigator && navigator.serviceWorker.controller) {
    navigator.serviceWorker.controller.postMessage({
      type: "AYNA_HOURLY_CLOCK",
      enabled: cfg.enabled,
      intervalHours: cfg.intervalHours
    });
  }

  syncNative();
  setInterval(tick, 20000);
}

window.addEventListener("DOMContentLoaded", () => {
  setTimeout(initHourlySpeaker, 200);
});