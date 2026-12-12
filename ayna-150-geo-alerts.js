/**
 * ============================================================================
 * AYNA BOOK — 150 GEO-HAZARD & GEOLOGICAL ALERT ENGINE (ayna-150-geo-alerts.js)
 * Inspired by USGS geological hazard alert tiers (PAGER, ShakeMap, Aftershock,
 * Volcano Alert / Aviation Color Codes, Streamflow & Global Seismic Monitoring).
 * Theme Sync: Pure Black (#000000), Pure White (#FFFFFF), 24K Gold (#FFD700)
 * ============================================================================
 */

const GEO_ALERT_CONFIG = Object.freeze({
  totalAlerts: 150,
  usgsFeedUrl: "https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/all_hour.geojson",
  coldAlertFile: "./ayna-150-alerts-cold.json",
  storageKey: "ayna_150_geo_alerts_v1",
  timeoutMs: 5000
});

const ALERT_DOMAINS = Object.freeze([
  { code: "EQ-PAGER", label: "Seismic PAGER Impact", count: 30 },
  { code: "VOL-VONA", label: "Volcano & Aviation Ash", count: 30 },
  { code: "TSU-COAST", label: "Tsunami & Coastal Wave", count: 30 },
  { code: "GEO-LAND", label: "Landslide, Fault & Streamflow", count: 30 },
  { code: "GLB-ZONE", label: "Global & Regional Seismic Sector", count: 30 }
]);

const SEVERITY_LEVELS = Object.freeze(["GREEN", "YELLOW", "ORANGE", "RED"]);

export function build150GeoAlerts() {
  const alerts = [];
  let seq = 1;

  for (const domain of ALERT_DOMAINS) {
    for (let i = 1; i <= domain.count; i++) {
      const idNum = String(seq).padStart(3, "0");
      const severity = SEVERITY_LEVELS[(seq - 1) % SEVERITY_LEVELS.length];
      const thresholdMag = Number((2.0 + ((seq % 65) * 0.1)).toFixed(1));

      alerts.push({
        id: `AYNA-GEO-${idNum}`,
        index: seq,
        code: `${domain.code}-${String(i).padStart(2, "0")}`,
        domain: domain.label,
        severity,
        magnitudeThreshold: thresholdMag,
        title: `${domain.label} Alert #${idNum} (${severity})`,
        description: `${domain.label} monitoring rule #${idNum} • Trigger M${thresholdMag}+ or hazard telemetry shift.`,
        active: false,
        lastTriggeredAt: null
      });

      seq += 1;
    }
  }

  return alerts; // Exactly 150 alerts
}

export class Ayna150GeoAlertEngine {
  constructor(options = {}) {
    this.config = { ...GEO_ALERT_CONFIG, ...options };
    this.alerts = build150GeoAlerts();
    this.liveEvents = [];
    this.lastSyncAt = null;
    this.sourceMode = "cold-150-rules";
  }

  _emit(eventName, payload = {}) {
    const detail = {
      ...payload,
      totalAlerts: this.alerts.length,
      sourceMode: this.sourceMode,
      timestamp: Date.now()
    };
    document.dispatchEvent(new CustomEvent(`ayna:geo150:${eventName}`, { detail }));
    if (window.AYNA_FIREBASE_BRIDGE && typeof window.AYNA_FIREBASE_BRIDGE.emit === "function") {
      window.AYNA_FIREBASE_BRIDGE.emit(`geo150:${eventName}`, detail);
    }
  }

  async loadColdBundle() {
    try {
      const res = await fetch(this.config.coldAlertFile, { cache: "no-store" });
      if (!res.ok) return false;
      const data = await res.json();
      if (Array.isArray(data?.alerts) && data.alerts.length > 0) {
        this.alerts = data.alerts.slice(0, this.config.totalAlerts);
        this.sourceMode = "cold-json-file";
        return true;
      }
    } catch {
      // Optional cold JSON file not present
    }
    return false;
  }

  async syncLiveUsgs() {
    await this.loadColdBundle();

    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), this.config.timeoutMs);

    try {
      const res = await fetch(this.config.usgsFeedUrl, {
        cache: "no-store",
        signal: ctrl.signal
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const geojson = await res.json();
      const features = Array.isArray(geojson?.features) ? geojson.features : [];

      this.liveEvents = features.slice(0, 10).map((f) => ({
        id: f.id,
        mag: f.properties?.mag ?? null,
        place: f.properties?.place || "Unknown location",
        time: f.properties?.time || Date.now(),
        alert: f.properties?.alert || "green",
        tsunami: Boolean(f.properties?.tsunami)
      }));

      // Map top live magnitude onto matching alert rule status
      const maxMag = this.liveEvents.reduce((m, ev) => Math.max(m, Number(ev.mag) || 0), 0);
      this.alerts = this.alerts.map((rule) => ({
        ...rule,
        active: maxMag >= rule.magnitudeThreshold,
        lastTriggeredAt: maxMag >= rule.magnitudeThreshold ? new Date().toISOString() : rule.lastTriggeredAt
      }));

      this.sourceMode = "usgs-live-geojson";
      this.lastSyncAt = new Date().toISOString();
      this._persist();
      this.render();
      this._emit("synced", { liveCount: this.liveEvents.length, maxMag });
      return { ok: true, totalAlerts: this.alerts.length, liveEvents: this.liveEvents };
    } catch (err) {
      this.sourceMode = "150-rules-fallback";
      this.lastSyncAt = new Date().toISOString();
      this._persist();
      this.render();
      this._emit("fallback", { error: err?.message || "Offline/Timeout" });
      return { ok: false, totalAlerts: this.alerts.length, fallback: true };
    } finally {
      clearTimeout(timer);
    }
  }

  _persist() {
    try {
      localStorage.setItem(
        this.config.storageKey,
        JSON.stringify({
          totalAlerts: this.alerts.length,
          sourceMode: this.sourceMode,
          lastSyncAt: this.lastSyncAt,
          liveEvents: this.liveEvents
        })
      );
    } catch {
      // Ignore storage quota issues
    }
  }

  render() {
    const earthBox = document.getElementById("earthContent");
    const radarLog = document.getElementById("radarLogBox");

    const activeCount = this.alerts.filter((a) => a.active).length;
    const summaryLine = `150 Geo Alerts Active Rules: ${activeCount}/150 • Mode: ${this.sourceMode}`;

    if (earthBox) {
      const latestHtml = this.liveEvents.length
        ? this.liveEvents
            .slice(0, 3)
            .map((e) => `<div>• M${e.mag ?? "?"} — ${e.place}</div>`)
            .join("")
        : `<div>• 150 Geo-Hazard Rules Ready (Seismic, Volcano, Tsunami, Landslide, Global Sectors)</div>`;

      earthBox.innerHTML = `
        <h3>🌍 USGS-Style 150 Geo Alerts Monitor</h3>
        <p style="color:#FFD700;font-weight:700;">${summaryLine}</p>
        <div style="font-size:0.88rem;margin-top:6px;">${latestHtml}</div>
      `;
    }

    if (radarLog) {
      radarLog.textContent += `\n[${new Date().toLocaleTimeString()}] ${summaryLine}`;
    }
  }

  mount() {
    window.AYNA_150_GEO_ALERTS = this;
    this.render();
    this.syncLiveUsgs();
  }
}

export function init150GeoAlerts(options = {}) {
  const engine = new Ayna150GeoAlertEngine(options);
  engine.mount();
  return engine;
}

export async function init(app) {
  const engine = init150GeoAlerts();
  if (app && app.bridge) {
    app.bridge.geoAlerts150 = engine;
  }
  return engine;
}

if (typeof document !== "undefined") {
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", () => init150GeoAlerts(), { once: true });
  } else {
    init150GeoAlerts();
  }
}

export default Ayna150GeoAlertEngine;