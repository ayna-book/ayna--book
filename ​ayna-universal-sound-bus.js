export class AynaUniversalSoundBus {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.stereoPanner = null;
    this.analyser = null;
    this.wiredElements = new WeakSet();
    this.activeCallAudios = new Set();
    this.normalVolume = 1.0;
    this.isCallActive = false;
  }

  _initContext() {
    if (this.ctx) {
      if (this.ctx.state === "suspended") {
        this.ctx.resume().catch(() => {});
      }
      return this.ctx;
    }

    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return null;

    this.ctx = new AudioCtx();
    this.masterGain = this.ctx.createGain();
    this.masterGain.gain.value = this.normalVolume;

    this.stereoPanner = typeof this.ctx.createStereoPanner === "function"
      ? this.ctx.createStereoPanner()
      : null;

    this.analyser = this.ctx.createAnalyser();
    this.analyser.fftSize = 128;

    if (this.stereoPanner) {
      this.stereoPanner.connect(this.masterGain);
      this.masterGain.connect(this.analyser);
    } else {
      this.masterGain.connect(this.analyser);
    }

    this.analyser.connect(this.ctx.destination);
    return this.ctx;
  }

  // যেকোনো <audio> বা <video> (রেডিও, টিভি, মিডিয়া প্লেয়ার) সাউন্ড বাসে যুক্ত করা
  attachMedia(mediaElement, { isCall = false } = {}) {
    if (!mediaElement) return false;
    const ctx = this._initContext();

    if (isCall) {
      this.activeCallAudios.add(mediaElement);
      this.setCallMode(true);
    }

    if (!ctx || this.wiredElements.has(mediaElement)) return true;

    try {
      const srcNode = ctx.createMediaElementSource(mediaElement);
      if (this.stereoPanner) {
        srcNode.connect(this.stereoPanner);
      } else {
        srcNode.connect(this.masterGain);
      }
      this.wiredElements.add(mediaElement);
      return true;
    } catch (_) {
      return false;
    }
  }

  // WebRTC কলিং সিস্টেমের রিমোট/লোকাল MediaStream সাউন্ড বাসে যুক্ত করা
  attachCallStream(stream, targetAudioEl = null) {
    if (!stream) return null;
    const audioEl = targetAudioEl || document.createElement("audio");
    audioEl.autoplay = true;
    audioEl.playsInline = true;
    audioEl.srcObject = stream;
    this.attachMedia(audioEl, { isCall: true });
    audioEl.play().catch(() => {});
    return audioEl;
  }

  // কল চলাকালীন রেডিও/অডিও ভলিউম অটো-কমানো (Ducking) ও কল শেষে স্বাভাবিক করা
  setCallMode(active) {
    this.isCallActive = Boolean(active);
    if (!this.masterGain || !this.ctx) return;
    const targetGain = this.isCallActive ? Math.min(this.normalVolume, 0.45) : this.normalVolume;
    this.masterGain.gain.setTargetAtTime(targetGain, this.ctx.currentTime, 0.08);
  }

  endAllCalls() {
    this.activeCallAudios.forEach((el) => {
      try {
        el.pause();
        el.srcObject = null;
      } catch (_) {}
    });
    this.activeCallAudios.clear();
    this.setCallMode(false);
  }

  setVolume(level = 1.0) {
    this.normalVolume = Math.max(0, Math.min(1.5, Number(level) || 0));
    if (!this.masterGain || !this.ctx) return;
    const effective = this.isCallActive ? Math.min(this.normalVolume, 0.45) : this.normalVolume;
    this.masterGain.gain.setTargetAtTime(effective, this.ctx.currentTime, 0.05);
  }

  setPan(panValue = 0) {
    this._initContext();
    if (!this.stereoPanner || !this.ctx) return;
    const clamped = Math.max(-1, Math.min(1, Number(panValue) || 0));
    this.stereoPanner.pan.setTargetAtTime(clamped, this.ctx.currentTime, 0.05);
  }

  getLiveLevel() {
    if (!this.analyser) return 0;
    const arr = new Uint8Array(this.analyser.frequencyBinCount);
    this.analyser.getByteFrequencyData(arr);
    let total = 0;
    for (let i = 0; i < arr.length; i += 1) total += arr[i];
    return Math.round((total / (arr.length * 255)) * 100);
  }

  playSignalTone(freq = 740, duration = 0.14, wave = "sine") {
    const ctx = this._initContext();
    if (!ctx) return;
    try {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = wave;
      osc.frequency.setValueAtTime(freq, ctx.currentTime);
      gain.gain.setValueAtTime(0.12, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);
      osc.connect(gain);
      gain.connect(this.masterGain || ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + duration);
    } catch (_) {}
  }
}

export const aynaSoundBus = new AynaUniversalSoundBus();