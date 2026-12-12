/**
 * ============================================================================
 * AYNA BOOK — NASA SPACE TELEMETRY & ORBITAL TECH MODULE (ayna-nasa-space-tech.js)
 * Connects with NASA Open APIs (DEMO_KEY fallback) + Local Telemetry Engine.
 * Theme: Pure Black (#000000) | Pure White (#FFFFFF) | 24K Gold (#FFD700)
 * ============================================================================
 */

const NASA_CONFIG = Object.freeze({
  apiKey: "DEMO_KEY",
  apodEndpoint: "https://api.nasa.gov/planetary/apod",
  neoEndpoint: "https://api.nasa.gov/neo/rest/v1/feed",
  coldFile: "./ayna-nasa-telemetry-cold.json",
  storageKey: "ayna_nasa_telemetry_v1",
  timeoutMs: 5000
});

export class AynaNasaSpaceEngine {
  constructor(options = {}) {
    this.config = { ...NASA_CONFIG, ...options };
    this.telemetry = {
      altitudeKm: 408.4,
      velocityKmSec: 7.66,
      inclinationDeg: 51.64,
      linkQualityPct: 98.4,
      mode: "telemetry-ready",
      apodTitle: "Orbital Earth & Deep Space Telemetry",
      apodUrl: "",
      neoCount: 0,
      updatedAt: null
    };
    this._timer = null;
  }

  _emit(eventName, detail = {}) {
    const payload = { ...detail, telemetry: this.telemetry, timestamp: Date.now() };
    document.dispatchEvent(new CustomEvent(`ayna:nasa:${eventName}`, { detail: payload }));
    if (window.AYNA_FIREBASE_BRIDGE && typeof window.AYNA_FIREBASE_BRIDGE.emit === "function") {
      window.AYNA_FIREBASE_BRIDGE.emit(`nasa:${eventName}`, payload);
    }
  }

  _stepOrbitalMath() {
    const jitter = (Math.random() - 0.5) * 0.4;
    this.telemetry.altitudeKm = Number((408.2 + Math.random() * 1.2).toFixed(2));
    this.telemetry.velocityKmSec = Number((7.66 + (Math.random() - 0.5) * 0.03).toFixed(3));
    this.telemetry.linkQualityPct = Number(Math.max(85, Math.min(99.9, 97.8 + jitter * 4)).toFixed(1));
    this.telemetry.updatedAt = new Date().toISOString();
  }

  async loadColdData() {
    try {
      const res = await fetch(this.config.coldFile, { cache: "no-store" });
      if (!res.ok) return false;
      const data = await res.json();
      if (data && typeof data === "object") {
        this.telemetry = { ...this.telemetry, ...data, mode: "cold-json-sync" };
        return true;
      }
    } catch {
      // Optional cold telemetry file not present
    }
    return false;
  }

  async syncNasaFeed() {
    this._stepOrbitalMath();
    await this.loadColdData();

    if (!navigator.onLine) {
      this.telemetry.mode = "offline-telemetry";
      this._persist();
      this.render();
      this._emit("offline", { reason: "navigator.onLine=false" });
      return this.telemetry;
    }

    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), this.config.timeoutMs);

    try {
      const url = `${this.config.apodEndpoint}?api_key=${encodeURIComponent(this.config.apiKey)}`;
      const res = await fetch(url, { cache: "no-store", signal: ctrl.signal });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();

      this.telemetry.apodTitle = data?.title || this.telemetry.apodTitle;
      this.telemetry.apodUrl = data?.media_type === "image" ? (data?.url || "") : "";
      this.telemetry.mode = "nasa-api-live";
      this._persist();
      this.render();
      this._emit("synced", { title: this.telemetry.apodTitle });
    } catch {
      this.telemetry.mode = "orbital-sim-fallback";
      this._persist();
      this.render();
      this._emit("fallback", {});
    } finally {
      clearTimeout(timer);
    }

    return this.telemetry;
  }

  _persist() {
    try {
      localStorage.setItem(this.config.storageKey, JSON.stringify(this.telemetry));
    } catch {}
  }

  render() {
    const spaceEl = document.getElementById("spaceContent");
    const radarEl = document.getElementById("radarContent");

    if (spaceEl) {
      const imgHtml = this.telemetry.apodUrl
        ? `<img src="${this.telemetry.apodUrl}" alt="${this.telemetry.apodTitle}" style="width:100%;max-height:220px;object-fit:cover;border:1.5px solid #FFD700;border-radius:8px;margin-top:8px;">`
        : "";

      spaceEl.innerHTML = `
        <div class="ayna-card">
          <h3 style="margin:0 0 6px 0;color:#FFD700;">🚀 NASA Orbital & Space Telemetry</h3>
          <p style="margin:0 0 8px 0;"><strong>Feed:</strong> ${this.telemetry.apodTitle}</p>
          <div class="grid-50-50">
            <div class="module-card"><strong>Altitude:</strong> ${this.telemetry.altitudeKm} km</div>
            <div class="module-card"><strong>Velocity:</strong> ${this.telemetry.velocityKmSec} km/s</div>
            <div class="module-card"><strong>Inclination:</strong> ${this.telemetry.inclinationDeg}°</div>
            <div class="module-card"><strong>Downlink:</strong> ${this.telemetry.linkQualityPct}% (${this.telemetry.mode})</div>
          </div>
          <div class="action-row">
            <button type="button" class="gold-button" id="nasaSyncNowBtn">🛰️ Sync NASA Telemetry</button>
            <button type="button" class="gold-button" id="nasaAiBriefBtn">🤖 AI Space Brief</button>
          </div>
          <p id="nasaAiOutput" style="margin-top:8px;color:#FFD700;font-size:0.86rem;"></p>
          ${imgHtml}
        </div>
      `;

      document.getElementById("nasaSyncNowBtn")?.addEventListener("click", () => this.syncNasaFeed());
      document.getElementById("nasaAiBriefBtn")?.addEventListener("click", () => {
        const out = document.getElementById("nasaAiOutput");
        const q = `Alt ${this.telemetry.altitudeKm}km, Vel ${this.telemetry.velocityKmSec}km/s, Link ${this.telemetry.linkQualityPct}%`;
        if (out) {
          out.textContent = window.AYNA_AI_UNIVERSAL?.ask
            ? window.AYNA_AI_UNIVERSAL.ask("NASA Space Telemetry", q)
            : `🤖 NASA AI: ${q}`;
        }
      });
    }

    if (radarEl && !document.getElementById("nasaRadarStrip")) {
      const strip = document.createElement("div");
      strip.id = "nasaRadarStrip";
      strip.className = "module-card";
      strip.style.marginTop = "10px";
      strip.innerHTML = `<strong>📡 Orbital Tracker:</strong> ${this.telemetry.altitudeKm} km @ ${this.telemetry.velocityKmSec} km/s`;
      radarEl.appendChild(strip);
    }
  }

  mount() {
    window.AYNA_NASA_ENGINE = this;
    this.render();
    this.syncNasaFeed();

    document.addEventListener("ayna:autoUpdateTick", () => {
      this.syncNasaFeed();
    });

    this._timer = setInterval(() => this.syncNasaFeed(), 120000);
  }
}

export function initNasaSpaceTech(options = {}) {
  const engine = new AynaNasaSpaceEngine(options);
  engine.mount();
  return engine;
}

export async function init(app) {
  const engine = initNasaSpaceTech();
  if (app && app.bridge) app.bridge.nasaSpace = engine;
  return engine;
}

if (typeof document !== "undefined") {
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", () => initNasaSpaceTech(), { once: true });
  } else {
    initNasaSpaceTech();
  }
}

export default AynaNasaSpaceEngine;