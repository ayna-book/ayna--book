class AynaUniversalSoundBus {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.stereoPanner = null;
    this.analyser = null;
    this.wiredElements = new WeakSet();
    this.fallbackElements = new WeakSet();
    this.activeCallAudios = new Set();
    this.normalVolume = 1.0;
    this.isCallActive = false;
    this._bindUnlock();
  }

  _bindUnlock() {
    if (typeof window === "undefined") return;
    const unlock = () => {
      const ctx = this._initContext();
      if (ctx && ctx.state === "suspended") {
        ctx.resume().catch(() => {});
      }
      this.fallbackElements.forEach((el) => {
        try {
          el.muted = false;
          el.volume = this._effectiveVolume();
        } catch (_) {}
      });
    };
    ["pointerdown", "touchstart", "keydown"].forEach((ev) => {
      window.addEventListener(ev, unlock, { passive: true });
    });
  }

  _effectiveVolume() {
    const base = Math.max(0, Math.min(1, this.normalVolume));
    return this.isCallActive ? Math.min(base, 0.4) : base;
  }

  _initContext() {
    if (typeof window === "undefined") return null;
    if (this.ctx) {
      if (this.ctx.state === "suspended") this.ctx.resume().catch(() => {});
      return this.ctx;
    }
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return null;

    try {
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = Math.max(0, Math.min(1.25, this.normalVolume));
      this.stereoPanner =
        typeof this.ctx.createStereoPanner === "function"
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
    } catch (_) {
      this.ctx = null;
      return null;
    }
  }

  attachMedia(mediaElement, { isCall = false } = {}) {
    if (!mediaElement) return false;
    mediaElement.muted = false;
    mediaElement.volume = this._effectiveVolume();

    if (isCall) {
      this.activeCallAudios.add(mediaElement);
      this.setCallMode(true);
    }

    const ctx = this._initContext();
    if (!ctx || this.wiredElements.has(mediaElement)) {
      this.fallbackElements.add(mediaElement);
      return true;
    }

    try {
      const src = ctx.createMediaElementSource(mediaElement);
      src.connect(this.stereoPanner || this.masterGain);
      this.wiredElements.add(mediaElement);
      this.fallbackElements.delete(mediaElement);
      return true;
    } catch (_) {
      // CORS বা ইতিমধ্যে ওয়্যার্ড থাকলে সরাসরি এলিমেন্ট ভলিউমে ফলব্যাক
      this.fallbackElements.add(mediaElement);
      mediaElement.volume = this._effectiveVolume();
      return false;
    }
  }

  attachCallStream(stream, targetAudioEl = null) {
    if (!stream) return null;
    const el = targetAudioEl || document.createElement("audio");
    el.autoplay = true;
    el.playsInline = true;
    el.muted = false;
    el.srcObject = stream;
    this.attachMedia(el, { isCall: true });
    el.play().catch(() => {});
    return el;
  }

  setCallMode(active) {
    this.isCallActive = Boolean(active);
    const eff = this._effectiveVolume();
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(
        this.isCallActive ? Math.min(this.normalVolume, 0.4) : this.normalVolume,
        this.ctx.currentTime,
        0.08
      );
    }
    this.fallbackElements.forEach((el) => {
      try {
        el.volume = eff;
      } catch (_) {}
    });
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
    this.normalVolume = Math.max(0, Math.min(1.25, Number(level) || 0));
    const eff = this._effectiveVolume();
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(
        this.isCallActive ? Math.min(this.normalVolume, 0.4) : this.normalVolume,
        this.ctx.currentTime,
        0.05
      );
    }
    this.fallbackElements.forEach((el) => {
      try {
        el.volume = eff;
      } catch (_) {}
    });
  }

  setPan(panValue = 0) {
    const ctx = this._initContext();
    if (!this.stereoPanner || !ctx) return;
    this.stereoPanner.pan.setTargetAtTime(
      Math.max(-1, Math.min(1, Number(panValue) || 0)),
      ctx.currentTime,
      0.05
    );
  }

  getLiveLevel() {
    if (!this.analyser) return 0;
    const arr = new Uint8Array(this.analyser.frequencyBinCount);
    this.analyser.getByteFrequencyData(arr);
    let sum = 0;
    for (let i = 0; i < arr.length; i += 1) sum += arr[i];
    return Math.round((sum / (arr.length * 255)) * 100);
  }

  playSignalTone(freq = 740, duration = 0.14, wave = "sine") {
    const ctx = this._initContext();
    if (!ctx) return;
    try {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = wave;
      osc.frequency.setValueAtTime(freq, ctx.currentTime);
      gain.gain.setValueAtTime(0.14, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);
      osc.connect(gain);
      gain.connect(this.masterGain || ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + duration);
    } catch (_) {}
  }
}

const aynaSoundBus = new AynaUniversalSoundBus();
if (typeof window !== "undefined") {
  window.AynaUniversalSoundBus = AynaUniversalSoundBus;
  window.aynaSoundBus = aynaSoundBus;
}
// ES module হিসেবে ব্যবহার করলে: export { AynaUniversalSoundBus, aynaSoundBus };