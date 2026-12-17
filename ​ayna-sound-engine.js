export class AynaSoundEngine {
  constructor() {
    this.ctx = null;
    this.analyser = null;
    this.panner = null;
    this.gainNode = null;
    this.connectedMedia = new WeakSet();
  }

  _ensureContext() {
    if (this.ctx) {
      if (this.ctx.state === "suspended") {
        this.ctx.resume().catch(() => {});
      }
      return this.ctx;
    }
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return null;

    this.ctx = new AudioCtx();
    this.analyser = this.ctx.createAnalyser();
    this.analyser.fftSize = 128;

    this.panner = typeof this.ctx.createStereoPanner === "function"
      ? this.ctx.createStereoPanner()
      : null;

    this.gainNode = this.ctx.createGain();
    this.gainNode.gain.value = 1.0;

    if (this.panner) {
      this.panner.connect(this.gainNode);
      this.gainNode.connect(this.analyser);
    } else {
      this.gainNode.connect(this.analyser);
    }
    this.analyser.connect(this.ctx.destination);
    return this.ctx;
  }

  // <audio> বা <video> প্লেয়ারকে ৩D প্যানিং ও অডিও অ্যানালাইজারে যুক্ত করা
  attachMediaElement(mediaEl) {
    if (!mediaEl || this.connectedMedia.has(mediaEl)) return false;
    const ctx = this._ensureContext();
    if (!ctx) return false;
    try {
      const source = ctx.createMediaElementSource(mediaEl);
      if (this.panner) {
        source.connect(this.panner);
      } else {
        source.connect(this.gainNode);
      }
      this.connectedMedia.add(mediaEl);
      return true;
    } catch (_) {
      return false;
    }
  }

  // বাম-ডান ৩D সাউন্ড প্যানিং (-1 বাম, 0 কেন্দ্র, +1 ডান)
  setStereoPan(value = 0) {
    this._ensureContext();
    if (!this.panner) return;
    const clamped = Math.max(-1, Math.min(1, Number(value) || 0));
    this.panner.pan.setTargetAtTime(clamped, this.ctx.currentTime, 0.05);
  }

  // মাস্টার ভলিউম (0.0 থেকে 1.5)
  setVolume(level = 1.0) {
    this._ensureContext();
    if (!this.gainNode) return;
    const clamped = Math.max(0, Math.min(1.5, Number(level) || 0));
    this.gainNode.gain.setTargetAtTime(clamped, this.ctx.currentTime, 0.05);
  }

  // লাইভ অডিও ফ্রিকোয়েন্সি লেভেল (0 থেকে 100) — ওয়েভ বা পালস অ্যানিমেশনের জন্য
  getAudioLevel() {
    if (!this.analyser) return 0;
    const data = new Uint8Array(this.analyser.frequencyBinCount);
    this.analyser.getByteFrequencyData(data);
    let sum = 0;
    for (let i = 0; i < data.length; i += 1) sum += data[i];
    return Math.round((sum / (data.length * 255)) * 100);
  }

  // হালকা 3D UI / SOS / Alert টোন জেনারেটর
  playTone(freq = 660, durationSec = 0.14, type = "sine") {
    const ctx = this._ensureContext();
    if (!ctx) return;
    try {
      const osc = ctx.createOscillator();
      const env = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, ctx.currentTime);
      env.gain.setValueAtTime(0.12, ctx.currentTime);
      env.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + durationSec);
      osc.connect(env);
      env.connect(this.gainNode || ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + durationSec);
    } catch (_) {}
  }

  // যেকোনো পোস্ট বা AI লেখা ভয়েসে পড়ে শোনানো
  speak(text, lang = "bn-BD") {
    if (!("speechSynthesis" in window) || !text) return false;
    try {
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(String(text));
      utter.lang = lang;
      window.speechSynthesis.speak(utter);
      return true;
    } catch (_) {
      return false;
    }
  }
}