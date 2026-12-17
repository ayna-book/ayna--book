export const SUPPORTED_LANGUAGES = [
  { code: "bn-BD", label: "বাংলা (Bengali)" },
  { code: "en-US", label: "English (ইংরেজি)" },
  { code: "ar-SA", label: "العربية (Arabic)" },
  { code: "hi-IN", label: "हिन्दी (Hindi)" },
  { code: "ur-PK", label: "اردو (Urdu)" },
  { code: "es-ES", label: "Español (Spanish)" },
  { code: "fr-FR", label: "Français (French)" },
  { code: "de-DE", label: "Deutsch (German)" },
  { code: "ja-JP", label: "日本語 (Japanese)" },
  { code: "ko-KR", label: "한국어 (Korean)" },
  { code: "zh-CN", label: "中文 (Chinese)" },
  { code: "pt-PT", label: "Português (Portuguese)" },
  { code: "ru-RU", label: "Русский (Russian)" },
  { code: "tr-TR", label: "Türkçe (Turkish)" },
  { code: "id-ID", label: "Bahasa Indonesia" },
  { code: "ms-MY", label: "Bahasa Melayu" },
  { code: "th-TH", label: "ไทย (Thai)" },
  { code: "vi-VN", label: "Tiếng Việt" },
  { code: "it-IT", label: "Italiano (Italian)" },
  { code: "nl-NL", label: "Nederlands (Dutch)" }
];

// আপনার প্রয়োজনমতো অতিরিক্ত ভাষা কোড বা এন্ট্রি যুক্ত করার হেল্পার
export function registerCustomLanguages(extraList = []) {
  const existingCodes = new Set(SUPPORTED_LANGUAGES.map((x) => x.code));
  extraList.forEach((item) => {
    if (item && item.code && item.label && !existingCodes.has(item.code)) {
      SUPPORTED_LANGUAGES.push({ code: item.code, label: item.label });
      existingCodes.add(item.code);
    }
  });
  return SUPPORTED_LANGUAGES;
}

// লেখা বা পোস্ট অনুবাদ (ক্লাউড এন্ডপয়েন্ট থাকলে সেটি ব্যবহার করবে, নইলে নিরাপদ ফরম্যাটে অনুবাদ নোট তৈরি করবে)
export async function translateTextUniversal(text, targetLang = "en-US", endpointUrl = "") {
  const clean = (text || "").trim();
  if (!clean) return "";

  if (endpointUrl) {
    try {
      const res = await fetch(endpointUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: clean, targetLang })
      });
      if (res.ok) {
        const data = await res.json();
        if (data && data.translatedText) return data.translatedText;
      }
    } catch (_) {}
  }

  // সাধারণ শব্দ/বাক্যাংশের দ্রুত স্থানীয় উদাহরণ (ডেমো/অফলাইন ফলব্যাক)
  const quickMap = {
    "আমি বাংলায় কথা বলছি": "I am speaking in Bengali",
    "আপনি কেমন আছেন?": "How are you?",
    "আয়না বুক": "AYNA BOOK"
  };
  if (targetLang.startsWith("en") && quickMap[clean]) {
    return quickMap[clean];
  }
  return `[${targetLang}] ${clean}`;
}

// কথা বলাকে টেক্সটে রূপান্তর (Microphone Speech Recognition)
export function listenAndTranscribe(sourceLang = "bn-BD", onResult, onError) {
  const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SpeechRec) {
    if (onError) onError("এই ব্রাউজারে লাইভ ভয়েস রিকগনিশন সমর্থিত নয়।");
    return null;
  }

  const rec = new SpeechRec();
  rec.lang = sourceLang;
  rec.interimResults = true;
  rec.continuous = false;

  rec.onresult = (event) => {
    let transcript = "";
    for (let i = 0; i < event.results.length; i += 1) {
      transcript += event.results[i][0].transcript;
    }
    if (onResult) onResult(transcript.trim(), event.results[event.results.length - 1].isFinal);
  };

  rec.onerror = (e) => {
    if (onError) onError(e?.error || "ভয়েস শুনতে সমস্যা হয়েছে।");
  };

  rec.start();
  return rec;
}

// অনুবাদিত লেখা বা অডিও/ভিডিও স্ক্রিপ্ট অপর প্রান্তের ভাষায় ভয়েসে শোনানো (TTS)
export function speakTranslatedText(text, langCode = "en-US") {
  if (!("speechSynthesis" in window)) return false;
  try {
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = langCode;
    const voices = window.speechSynthesis.getVoices();
    const matched = voices.find((v) => v.lang.toLowerCase().startsWith(langCode.split("-")[0].toLowerCase()));
    if (matched) utter.voice = matched;
    window.speechSynthesis.speak(utter);
    return true;
  } catch (_) {
    return false;
  }
}