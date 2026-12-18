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
    this._bindUnlock();
  }

  _bindUnlock() {
    if (typeof window === "undefined") return;
    const unlock = () => {
      this._initContext();
      if (this.ctx && this.ctx.state === "suspended") {
        this.ctx.resume().catch(() => {});
      }
    };
    ["pointerdown", "touchstart", "keydown"].forEach((ev) => {
      window.addEventListener(ev, unlock, { passive: true });
    });
  }

  _initContext() {
    if (this.ctx) {
      if (this.ctx.state === "suspended") this.ctx.resume().catch(() => {});
      return this.ctx;
    }
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return null;

    this.ctx = new AudioCtx();
    this.masterGain = this.ctx.createGain();
    this.masterGain.gain.value = this.normalVolume;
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
  }

  attachMedia(mediaElement, { isCall = false } = {}) {
    if (!mediaElement) return false;
    const ctx = this._initContext();
    if (isCall) {
      this.activeCallAudios.add(mediaElement);
      this.setCallMode(true);
    }
    if (!ctx || this.wiredElements.has(mediaElement)) return true;
    try {
      const src = ctx.createMediaElementSource(mediaElement);
      src.connect(this.stereoPanner || this.masterGain);
      this.wiredElements.add(mediaElement);
      return true;
    } catch (_) {
      return false;
    }
  }

  attachCallStream(stream, targetAudioEl = null) {
    if (!stream) return null;
    const el = targetAudioEl || document.createElement("audio");
    el.autoplay = true;
    el.playsInline = true;
    el.srcObject = stream;
    this.attachMedia(el, { isCall: true });
    el.play().catch(() => {});
    return el;
  }

  setCallMode(active) {
    this.isCallActive = Boolean(active);
    if (!this.masterGain || !this.ctx) return;
    const target = this.isCallActive ? Math.min(this.normalVolume, 0.4) : this.normalVolume;
    this.masterGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.08);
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
    const eff = this.isCallActive ? Math.min(this.normalVolume, 0.4) : this.normalVolume;
    this.masterGain.gain.setTargetAtTime(eff, this.ctx.currentTime, 0.05);
  }

  setPan(panValue = 0) {
    this._initContext();
    if (!this.stereoPanner || !this.ctx) return;
    this.stereoPanner.pan.setTargetAtTime(
      Math.max(-1, Math.min(1, Number(panValue) || 0)),
      this.ctx.currentTime,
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