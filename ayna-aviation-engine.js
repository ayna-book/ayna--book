
/* =========================================================
   AYNA BOOK — AVIATION & AIR TRAFFIC ENGINE
   File: ayna-aviation-engine.js
   Version: 1.0.0
   Civil Aviation + Public Military Aviation Information
========================================================= */

const DEFAULT_CONFIG = {
  apiBaseUrl: "",
  requestTimeout: 12000,
  language: "bn"
};

export function createAynaAviationEngine(options = {}) {
  const config = { ...DEFAULT_CONFIG, ...options };

  let running = false;
  let lastUpdated = null;

  const listeners = new Map();

  function emit(event, data = {}) {
    (listeners.get(event) || []).forEach(callback => {
      try {
        callback(data);
      } catch (error) {
        console.error("AYNA Aviation listener:", error);
      }
    });
  }

  function on(event, callback) {
    if (typeof callback !== "function") {
      throw new TypeError("Callback must be a function");
    }

    if (!listeners.has(event)) {
      listeners.set(event, new Set());
    }

    listeners.get(event).add(callback);

    return () => listeners.get(event)?.delete(callback);
  }

  async function request(path, params = {}) {
    if (!config.apiBaseUrl) {
      throw new Error("Aviation API endpoint is not configured.");
    }

    const url = new URL(path, config.apiBaseUrl);

    Object.entries(params).forEach(([key, value]) => {
      if (value !== undefined && value !== null) {
        url.searchParams.set(key, String(value));
      }
    });

    const controller = new AbortController();
    const timeout = setTimeout(
      () => controller.abort(),
      config.requestTimeout
    );

    try {
      const response = await fetch(url, {
        method: "GET",
        headers: { Accept: "application/json" },
        signal: controller.signal
      });

      if (!response.ok) {
        throw new Error(`Aviation API error: ${response.status}`);
      }

      return await response.json();
    } finally {
      clearTimeout(timeout);
    }
  }

  // Public civil flight information.
  async function getCivilFlights(params = {}) {
    const data = await request("/civil/flights", params);

    lastUpdated = new Date().toISOString();
    emit("civil-flights-updated", data);

    return data;
  }

  // Public airport information.
  async function getAirports(params = {}) {
    return request("/civil/airports", params);
  }

  // Public airline information.
  async function getAirlines(params = {}) {
    return request("/civil/airlines", params);
  }

  // General educational military aviation information.
  async function getMilitaryAviationInfo() {
    return request("/public/military-aviation");
  }

  // General aircraft information.
  async function getAircraftInformation(aircraftId) {
    if (!aircraftId) {
      throw new Error("Aircraft ID is required.");
    }

    return request("/public/aircraft", {
      id: aircraftId
    });
  }

  // General weather information supplied by an approved API.
  async function getAviationWeather(params = {}) {
    return request("/weather/aviation", params);
  }

  function getDashboard() {
    return {
      engine: "AYNA Aviation Engine",
      version: "1.0.0",
      running,
      lastUpdated,
      modules: {
        civilFlights: true,
        airports: true,
        airlines: true,
        publicMilitaryInformation: true,
        aircraftInformation: true,
        aviationWeather: true
      },
      safety: {
        classifiedMilitaryTracking: false,
        tacticalTracking: false,
        publicInformationOnly: true
      }
    };
  }

  function start() {
    if (running) return getDashboard();

    running = true;
    emit("started", getDashboard());

    return getDashboard();
  }

  function stop() {
    running = false;
    emit("stopped", getDashboard());

    return getDashboard();
  }

  return Object.freeze({
    start,
    stop,
    on,
    getDashboard,
    getCivilFlights,
    getAirports,
    getAirlines,
    getMilitaryAviationInfo,
    getAircraftInformation,
    getAviationWeather
  });
}

export default createAynaAviationEngine;
