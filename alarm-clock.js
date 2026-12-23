const ALARM_KEY = "ayna_real_alarms_v1";

function speakBn(text) {
  if (!("speechSynthesis" in window) || !text) return;
  try {
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = "bn-BD";
    speechSynthesis.speak(u);
  } catch (_) {}
}

function esc(s) {
  return String(s ?? "").replace(/[&<>"']/g, (c) => (
    { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]
  ));
}

export function initAlarmClock() {
  const page = document.querySelector('#pagesTrack > .page[data-title="Alarm"]');
  const card = page?.querySelector(".card");
  if (!card || document.getElementById("aynaAlarmPanel")) return;

  let alarms = [];
  try {
    alarms = JSON.parse(localStorage.getItem(ALARM_KEY) || "[]");
  } catch (_) {
    alarms = [];
  }

  const panel = document.createElement("div");
  panel.id = "aynaAlarmPanel";
  panel.style.marginTop = "12px";
  panel.innerHTML = `
    <div class="row" style="gap:8px;flex-wrap:wrap">
      <input id="alarmTimeInput" type="time" value="06:00" />
      <input id="alarmLabelInput" type="text" placeholder="অ্যালার্মের নাম (যেমন: ফজর / ওষুধ)" style="flex:1;min-width:160px" />
      <button id="alarmAddBtn" class="gold" type="button">অ্যালার্ম সেভ</button>
    </div>
    <div id="alarmStatus" class="muted" style="margin-top:8px">কোনো অ্যালার্ম বাজছে না</div>
    <div id="alarmList" style="margin-top:10px"></div>
  `;
  card.appendChild(panel);

  const save = () => {
    try { localStorage.setItem(ALARM_KEY, JSON.stringify(alarms)); } catch (_) {}
  };

  const render = () => {
    const listEl = document.getElementById("alarmList");
    if (!listEl) return;
    if (!alarms.length) {
      listEl.innerHTML = `<div class="muted">সেভ করা অ্যালার্ম নেই।</div>`;
      return;
    }
    listEl.innerHTML = alarms.map((a) => `
      <div class="card" data-alarm-id="${esc(a.id)}" style="padding:10px;margin-bottom:8px;background:#050505">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap">
          <div>
            <strong style="font-size:18px">${esc(a.time)}</strong>
            <div class="muted">${esc(a.label || "Alarm")}</div>
          </div>
          <div class="row">
            <button type="button" data-act="toggle">${a.enabled ? "চালু (ON)" : "বন্ধ (OFF)"}</button>
            <button type="button" data-act="delete">মুছুন</button>
          </div>
        </div>
      </div>
    `).join("");
  };

  document.getElementById("alarmAddBtn")?.addEventListener("click", () => {
    const time = document.getElementById("alarmTimeInput")?.value || "";
    const label = (document.getElementById("alarmLabelInput")?.value || "").trim();
    if (!time) return;
    alarms.push({ id: `al_${Date.now()}`, time, label, enabled: true, lastFired: "" });
    save();
    render();
    speakBn(`${time} মিনিটের অ্যালার্ম সেভ হয়েছে`);
  });

  panel.addEventListener("click", (e) => {
    const row = e.target.closest("[data-alarm-id]");
    if (!row) return;
    const id = row.dataset.alarmId;
    const item = alarms.find((a) => a.id === id);
    if (!item) return;

    if (e.target.dataset.act === "toggle") {
      item.enabled = !item.enabled;
      save();
      render();
    } else if (e.target.dataset.act === "delete") {
      alarms = alarms.filter((a) => a.id !== id);
      save();
      render();
    }
  });

  setInterval(() => {
    const now = new Date();
    const hhmm = `${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`;
    const todayKey = `${now.toISOString().slice(0, 10)}_${hhmm}`;
    const statusEl = document.getElementById("alarmStatus");

    for (const a of alarms) {
      if (a.enabled && a.time === hhmm && a.lastFired !== todayKey) {
        a.lastFired = todayKey;
        save();
        const msg = `অ্যালার্ম: ${a.label || a.time}`;
        if (statusEl) statusEl.textContent = msg;
        speakBn(msg);
      }
    }
  }, 15000);

  render();
}

window.addEventListener("DOMContentLoaded", () => {
  setTimeout(initAlarmClock, 250);
});