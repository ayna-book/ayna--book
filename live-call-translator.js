import { translateTextUniversal, listenAndTranscribe, speakTranslatedText } from "./universal-translator.js";

export class LiveCallTranslator {
  constructor({ sourceLang = "bn-BD", targetLang = "en-US", endpointUrl = "", onUpdate = null }) {
    this.sourceLang = sourceLang;
    this.targetLang = targetLang;
    this.endpointUrl = endpointUrl;
    this.onUpdate = onUpdate;
    this.recognizer = null;
    this.active = false;
  }

  setLanguages(sourceLang, targetLang) {
    if (sourceLang) this.sourceLang = sourceLang;
    if (targetLang) this.targetLang = targetLang;
  }

  startLiveTranslation() {
    this.active = true;
    this.recognizer = listenAndTranscribe(
      this.sourceLang,
      async (spokenText, isFinal) => {
        if (!spokenText) return;
        const translated = await translateTextUniversal(spokenText, this.targetLang, this.endpointUrl);
        if (this.onUpdate) {
          this.onUpdate({
            original: spokenText,
            translated,
            sourceLang: this.sourceLang,
            targetLang: this.targetLang,
            isFinal
          });
        }
        if (isFinal) {
          speakTranslatedText(translated, this.targetLang);
        }
      },
      (errMsg) => {
        this.active = false;
        if (this.onUpdate) this.onUpdate({ error: errMsg, isFinal: true });
      }
    );
  }

  stopLiveTranslation() {
    this.active = false;
    try {
      this.recognizer?.stop();
    } catch (_) {}
  }
}