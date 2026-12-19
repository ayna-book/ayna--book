const RTL_CODES = new Set(["ar", "fa", "ur", "he"]);
const cache = new Map();

export function resolveCountryLocale(explicitLocale = "auto") {
  const chosen = explicitLocale === "auto"
    ? (navigator.languages?.[0] || navigator.language || "en-US")
    : explicitLocale;
  const langCode = chosen.split("-")[0].toLowerCase();
  const dir = RTL_CODES.has(langCode) ? "rtl" : "ltr";
  document.documentElement.lang = chosen;
  document.documentElement.dir = dir;
  return { locale: chosen, langCode, dir };
}

export async function translateText({ text, targetLang, proxyUrl }) {
  const clean = String(text || "").trim();
  if (!clean) return "";
  const key = `${targetLang}::${clean}`;
  if (cache.has(key)) return cache.get(key);

  if (!proxyUrl) {
    return `[${targetLang}] ${clean}`;
  }

  const res = await fetch(proxyUrl, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ text: clean, targetLang })
  });
  if (!res.ok) throw new Error(`Translation proxy failed: ${res.status}`);
  const data = await res.json();
  const out = data.translatedText || clean;
  cache.set(key, out);
  return out;
}

export function speakTranslated(text, langCode = "ja-JP") {
  if (!("speechSynthesis" in window) || !text) return false;
  window.speechSynthesis.cancel();
  const utter = new SpeechSynthesisUtterance(text);
  utter.lang = langCode;
  const voices = window.speechSynthesis.getVoices();
  const match = voices.find(v => v.lang.toLowerCase().startsWith(langCode.split("-")[0].toLowerCase()));
  if (match) utter.voice = match;
  window.speechSynthesis.speak(utter);
  return true;
}