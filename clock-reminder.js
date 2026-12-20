const REM_KEY = "ayna_clock_reminders_v1";

export function getReminders() {
  try { return JSON.parse(localStorage.getItem(REM_KEY) || "[]"); } catch { return []; }
}

export function addReminder({ hhmm, label, lang = "bn-BD" }) {
  const list = getReminders();
  list.push({ id: `rem_${Date.now()}`, hhmm, label, lang, spokenDate: "" });
  localStorage.setItem(REM_KEY, JSON.stringify(list));
  return list;
}

export function startSpokenClockLoop(onTick) {
  const tick = () => {
    const now = new Date();
    const hhmm = now.toTimeString().slice(0, 5);
    const list = getReminders();
    const today = now.toISOString().slice(0, 10);

    for (const r of list) {
      if (r.hhmm === hhmm && r.spokenDate !== today) {
        r.spokenDate = today;
        localStorage.setItem(REM_KEY, JSON.stringify(list));
        if ("speechSynthesis" in window) {
          const u = new SpeechSynthesisUtterance(`${r.label} — ${now.toLocaleTimeString(r.lang)}`);
          u.lang = r.lang;
          speechSynthesis.speak(u);
        }
        if (Notification?.permission === "granted") {
          new Notification("AYNA BOOK Clock", { body: `${r.label} (${hhmm})` });
        }
      }
    }
    onTick?.(now);
  };

  tick();
  const id = setInterval(tick, 1000);
  return () => clearInterval(id);
}