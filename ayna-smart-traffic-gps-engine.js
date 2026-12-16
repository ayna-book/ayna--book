
/* =========================================================
   AYNA BOOK — SMART TRAFFIC & GPS ENGINE
   File: ayna-smart-traffic-gps-engine.js
   Version: 1.0.0

   Features:
   - GPS location
   - Live traffic data
   - Alternative routes
   - Traffic jam distance
   - Satellite map configuration
   - Route distance and duration
   - Location change monitoring

   IMPORTANT:
   Live traffic and routing require a configured backend API.
========================================================= */

const DEFAULT_CONFIG = {
  apiBaseUrl: "",
  requestTimeout: 15000,
  gpsHighAccuracy: true,
  gpsTimeout: 15000,
  gpsMaximumAge: 5000
};

export function createAynaTrafficEngine(options = {}) {
  const config = { ...DEFAULT_CONFIG, ...options };

  let watchId = null;
  let currentPosition = null;
  let lastTrafficData = null;
  let listeners = new Map();

  function emit(event, data) {
    (listeners.get(event) || []).forEach(callback => {
      try {
        callback(data);
      } catch (error) {
        console.error("AYNA Traffic listener:", error);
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

  function getGPS() {
    return new Promise((resolve, reject) => {
      if (!navigator.geolocation) {
        reject(new Error("এই ডিভাইসে GPS সুবিধা নেই।"));
        return;
      }

      navigator.geolocation.getCurrentPosition(
        position => {
          currentPosition = {
            latitude: position.coords.latitude,
            longitude: position.coords.longitude,
            accuracy: position.coords.accuracy,
            altitude: position.coords.altitude,
            speed: position.coords.speed,
            heading: position.coords.heading,
            timestamp: position.timestamp
          };

          emit("gps-updated", currentPosition);
          resolve(currentPosition);
        },
        error => reject(error),
        {
          enableHighAccuracy: config.gpsHighAccuracy,
          timeout: config.gpsTimeout,
          maximumAge: config.gpsMaximumAge
        }
      );
    });
  }

  function watchGPS() {
    if (!navigator.geolocation) {
      throw new Error("GPS is not supported.");
    }

    if (watchId !== null) {
      return watchId;
    }

    watchId = navigator.geolocation.watchPosition(
      position => {
        currentPosition = {
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
          accuracy: position.coords.accuracy,
          speed: position.coords.speed,
          heading: position.coords.heading,
          timestamp: position.timestamp
        };

        emit("gps-updated", currentPosition);
      },
      error => emit("gps-error", {
        code: error.code,
        message: error.message
      }),
      {
        enableHighAccuracy: config.gpsHighAccuracy,
        timeout: config.gpsTimeout,
        maximumAge: config.gpsMaximumAge
      }
    );

    return watchId;
  }

  function stopGPS() {
    if (watchId !== null) {
      navigator.geolocation.clearWatch(watchId);
      watchId = null;
    }

    emit("gps-stopped", {});
  }

  async function apiRequest(path, body) {
    if (!config.apiBaseUrl) {
      throw new Error("Traffic API server URL is not configured.");
    }

    const controller = new AbortController();
    const timeout = setTimeout(
      () => controller.abort(),
      config.requestTimeout
    );

    try {
      const response = await fetch(
        new URL(path, config.apiBaseUrl),
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "Accept": "application/json"
          },
          body: JSON.stringify(body),
          signal: controller.signal
        }
      );

      if (!response.ok) {
        throw new Error(`Traffic API error: ${response.status}`);
      }

      return await response.json();
    } finally {
      clearTimeout(timeout);
    }
  }

  function validateCoordinates(point) {
    return point &&
      Number.isFinite(point.latitude) &&
      Number.isFinite(point.longitude) &&
      Math.abs(point.latitude) <= 90 &&
      Math.abs(point.longitude) <= 180;
  }

  async function getRoutes(destination) {
    const origin = currentPosition || await getGPS();

    if (!validateCoordinates(destination)) {
      throw new Error("সঠিক গন্তব্য GPS স্থানাঙ্ক দিন।");
    }

    const result = await apiRequest("/traffic/routes", {
      origin: {
        latitude: origin.latitude,
        longitude: origin.longitude
      },
      destination
    });

    if (!Array.isArray(result.routes)) {
      throw new Error("Route data is invalid.");
    }

    emit("routes-updated", result);
    return result;
  }

  async function getTraffic(point = currentPosition) {
    if (!validateCoordinates(point)) {
      throw new Error("GPS location is required.");
    }

    const result = await apiRequest("/traffic/conditions", {
      latitude: point.latitude,
      longitude: point.longitude
    });

    lastTrafficData = result;
    emit("traffic-updated", result);

    return result;
  }

  async function getTrafficAlongRoute(routeId) {
    if (!routeId) {
      throw new Error("Route ID is required.");
    }

    const result = await apiRequest("/traffic/route-details", {
      routeId
    });

    emit("route-traffic-updated", result);
    return result;
  }

  function getJamDistance(segments = []) {
    let jamDistanceKm = 0;

    for (const segment of segments) {
      if (
        segment.trafficStatus === "heavy" ||
        segment.trafficStatus === "blocked"
      ) {
        const distance = Number(segment.distanceKm);

        if (Number.isFinite(distance) && distance > 0) {
          jamDistanceKm += distance;
        }
      }
    }

    return Number(jamDistanceKm.toFixed(2));
  }

  function getSatelliteMapConfig() {
    // Use a licensed satellite tile provider.
    // Do not expose private API keys in public frontend code.
    return {
      style: "satellite",
      tileUrl: config.satelliteTileUrl || null,
      attribution: config.satelliteAttribution || "",
      requiresProvider: true
    };
  }

  function getDashboard() {
    return {
      engine: "AYNA Smart Traffic GPS",
      version: "1.0.0",
      gpsAvailable: !!navigator.geolocation,
      currentPosition,
      lastTrafficData,
      satellite: getSatelliteMapConfig(),
      features: {
        gpsTracking: true,
        liveTraffic: true,
        alternativeRoutes: true,
        jamDistance: true,
        satelliteMap: true
      }
    };
  }

  function destroy() {
    stopGPS();
    listeners.clear();
    currentPosition = null;
    lastTrafficData = null;
  }

  return Object.freeze({
    on,
    getGPS,
    watchGPS,
    stopGPS,
    getRoutes,
    getTraffic,
    getTrafficAlongRoute,
    getJamDistance,
    getSatelliteMapConfig,
    getDashboard,
    destroy
  });
}

export default createAynaTrafficEngine;
