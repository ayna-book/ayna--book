/**
 * ============================================================================
 * AYNA BOOK — STARLINK CONNECTIVITY & TELEMETRY MODULE (ayna-starlink-connector.js)
 * Connects AYNA BOOK bridge, network status UI, Radar/Space modules & Cold Sync
 * with Starlink / Satellite link detection and live latency diagnostics.
 * Theme Sync: Pure Black (#000000), Pure White (#FFFFFF), 24K Gold (#FFD700)
 * ============================================================================
 */

const STARLINK_DEFAULTS = Object.freeze({
  pollIntervalMs: 15000,
  probeTimeoutMs: 4500,
  probeUrl: "https://1.1.1.1/cdn-cgi/trace",
  customTelemetryEndpoint: "", // Optional backend or Starlink dish status proxy URL
  storageKey: "ayna_starlink_status_v1"
});

export class AynaStarlinkConnector {
  constructor(options = {}) {
    this.config = { ...STARLINK_DEFAULTS, ...options };
    this.timerId = null;
    this.status = {
      connected: false,
      linkType: "unknown", // "starlink" | "satellite-or-high-rtt" | "standard-network" | "offline"
      online: typeof navigator !== "undefined" ? navigator.onLine : false,
      rttMs: null,
      downlinkMbps: null,
      effectiveType: "unknown",
      lastCheckedAt: null,
      note: "Starlink link monitor initialized."
    };

    this._onOnline = this._onOnline.bind(this);
    this._onOffline = this._onOffline.bind(this);
  }

  _emit(eventName, payload = {}) {
    const detail = { ...payload, status: this.status, timestamp: Date.now() };
    document.dispatchEvent(new CustomEvent(`ayna:starlink:${eventName}`, { detail }));
    if (window.AYNA_FIREBASE_BRIDGE && typeof window.AYNA_FIREBASE_BRIDGE.emit === "function") {
      window.AYNA_FIREBASE_BRIDGE.emit(`starlink:${eventName}`, detail);
    }
  }

  _readNetworkHints() {
    const conn =
      typeof navigator !== "undefined"
        ? navigator.connection || navigator.mozConnection || navigator.webkitConnection
        : null;

    if (!conn) {
      return {
        effectiveType: "unknown",
        downlinkMbps: null,
        hintRttMs: null
      };
    }

    return {
      effectiveType: conn.effectiveType || "unknown",
      downlinkMbps: typeof conn.downlink === "number" ? conn.downlink : null,
      hintRttMs: typeof conn.rtt === "number" ? conn.rtt : null
    };
  }

  async _measureLatency(url, timeoutMs) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), timeoutMs);
    const startedAt = performance.now();

    try {
      const cacheBust = `${url}${url.includes("?") ? "&" : "?"}_ayna_ts=${Date.now()}`;
      await fetch(cacheBust, {
        method: "GET",
        mode: "no-cors",
        cache: "no-store",
        signal: controller.signal
      });
      const elapsed = Math.round(performance.now() - startedAt);
      return { reachable: true, rttMs: elapsed };
    } catch {
      return { reachable: false, rttMs: null };
    } finally {
      clearTimeout(timeout);
    }
  }

  async _queryCustomTelemetry() {
    if (!this.config.customTelemetryEndpoint) return null;
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), this.config.probeTimeoutMs);

    try {
      const res = await fetch(this.config.customTelemetryEndpoint, {
        cache: "no-store",
        signal: controller.signal
      });
      if (!res.ok) return null;
      return await res.json();
    } catch {
      return null;
    } finally {
      clearTimeout(timeout);
    }
  }

  async checkConnection() {
    const online = typeof navigator !== "undefined" ? navigator.onLine : false;
    const hints = this._readNetworkHints();

    if (!online) {
      this.status = {
        connected: false,
        linkType: "offline",
        online: false,
        rttMs: null,
        downlinkMbps: hints.downlinkMbps,
        effectiveType: hints.effectiveType,
        lastCheckedAt: new Date().toISOString(),
        note: "Offline — AYNA Cold JSON & Local Cache active."
      };
      this._persistAndRender();
      this._emit("disconnected");
      return this.status;
    }

    const customData = await this._queryCustomTelemetry();
    const probe = await this._measureLatency(this.config.probeUrl, this.config.probeTimeoutMs);
    const rttMs =
      typeof customData?.latencyMs === "number"
        ? customData.latencyMs
        : probe.rttMs ?? hints.hintRttMs;

    const isStarlinkReported = Boolean(
      customData?.isStarlink === true ||
      (typeof customData?.isp === "string" && /starlink|spacex/i.test(customData.isp))
    );

    let linkType = "standard-network";
    let connected = probe.reachable || Boolean(customData);
    let note = "Standard internet route active.";

    if (isStarlinkReported) {
      linkType = "starlink";
      connected = true;
      note = `Starlink link active${typeof rttMs === "number" ? ` • RTT ~${rttMs} ms` : ""}.`;
    } else if (connected && typeof rttMs === "number" && rttMs >= 25 && rttMs <= 220) {
      linkType = "starlink-candidate";
      note = `Low-latency route detected (~${rttMs} ms) — ready for Starlink telemetry.`;
    } else if (!connected) {
      linkType = "degraded";
      note = "Network reachable locally, external probe timed out.";
    }

    this.status = {
      connected,
      linkType,
      online: true,
      rttMs,
      downlinkMbps: hints.downlinkMbps,
      effectiveType: hints.effectiveType,
      lastCheckedAt: new Date().toISOString(),
      note
    };

    this._persistAndRender();
    this._emit("updated");
    return this.status;
  }

  _persistAndRender() {
    try {
      localStorage.setItem(this.config.storageKey, JSON.stringify(this.status));
    } catch {
      // Ignore storage quota issues
    }

    const netText = document.getElementById("networkStatusText");
    if (netText) {
      const rttPart = typeof this.status.rttMs === "number" ? ` • ${this.status.rttMs}ms` : "";
      if (!this.status.online) {
        netText.textContent = "Offline • Cold JSON Fallback";
      } else if (this.status.linkType === "starlink") {
        netText.textContent = `Starlink Connected${rttPart}`;
      } else {
        netText.textContent = `Online${rttPart} • Starlink Monitor`;
      }
    }

    const spaceBox = document.getElementById("spaceTelemetryText");
    if (spaceBox && this.status.online) {
      spaceBox.textContent = `🛰️ ${this.status.note} (${new Date().toLocaleTimeString("bn-BD")})`;
    }
  }

  _onOnline() {
    this.checkConnection();
  }

  _onOffline() {
    this.checkConnection();
  }

  async connect(customEndpoint = "") {
    if (customEndpoint) {
      this.config.customTelemetryEndpoint = customEndpoint;
    }
    const current = await this.checkConnection();
    this._emit("connectRequested", { requestedEndpoint: this.config.customTelemetryEndpoint });
    return current;
  }

  startPolling() {
    this.stopPolling();
    this.checkConnection();
    this.timerId = setInterval(() => this.checkConnection(), this.config.pollIntervalMs);
  }

  stopPolling() {
    if (this.timerId) {
      clearInterval(this.timerId);
      this.timerId = null;
    }
  }

  mount() {
    window.addEventListener("online", this._onOnline);
    window.addEventListener("offline", this._onOffline);
    window.AYNA_STARLINK = this;
    this.startPolling();
  }

  unmount() {
    window.removeEventListener("online", this._onOnline);
    window.removeEventListener("offline", this._onOffline);
    this.stopPolling();
  }
}

export function initStarlinkConnector(options = {}) {
  const connector = new AynaStarlinkConnector(options);
  connector.mount();
  return connector;
}

export async function init(app) {
  const connector = initStarlinkConnector();
  if (app && app.bridge) {
    app.bridge.starlink = connector;
  }
  return connector;
}

if (typeof document !== "undefined") {
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", () => initStarlinkConnector(), { once: true });
  } else {
    initStarlinkConnector();
  }
}

export default AynaStarlinkConnector;