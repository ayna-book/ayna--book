export function startVoiceTyping({ lang = "bn-BD", onInterim, onFinal, onError } = {}) {
  const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SpeechRecognition) {
    if (onError) onError("এই ব্রাউজারে ভয়েস টাইপিং সমর্থিত নয়।");
    return null;
  }

  const recognition = new SpeechRecognition();
  recognition.lang = lang;
  recognition.interimResults = true;
  recognition.maxAlternatives = 1;

  recognition.onresult = (event) => {
    let interim = "";
    let finalText = "";
    for (let i = event.resultIndex; i < event.results.length; i += 1) {
      const piece = event.results[i][0]?.transcript || "";
      if (event.results[i].isFinal) {
        finalText += piece;
      } else {
        interim += piece;
      }
    }
    if (interim && onInterim) onInterim(interim.trim());
    if (finalText && onFinal) onFinal(finalText.trim());
  };

  recognition.onerror = (event) => {
    if (onError) onError(event?.error || "ভয়েস ইনপুটে সমস্যা হয়েছে।");
  };

  recognition.start();
  return recognition;
}

export function speakAloud(text, { lang = "bn-BD", rate = 1.0, pitch = 1.0 } = {}) {
  if (!("speechSynthesis" in window) || !text) return false;
  try {
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(String(text));
    utter.lang = lang;
    utter.rate = rate;
    utter.pitch = pitch;

    const voices = window.speechSynthesis.getVoices();
    const prefix = lang.split("-")[0].toLowerCase();
    const voice = voices.find((v) => v.lang.toLowerCase().startsWith(prefix));
    if (voice) utter.voice = voice;

    window.speechSynthesis.speak(utter);
    return true;
  } catch (_) {
    return false;
  }
}

export function stopSpeaking() {
  if ("speechSynthesis" in window) {
    try {
      window.speechSynthesis.cancel();
    } catch (_) {}
  }
}