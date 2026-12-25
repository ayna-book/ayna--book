
/*
  AYNA BOOK - SMART TRAFFIC & GPS
  Version: 1.0.0

  Features:
  - Browser GPS location
  - Destination search
  - Alternative road routes
  - Route distance and estimated duration
  - Turn-by-turn Bengali instructions
  - Map display
  - Route selection and recalculation

  IMPORTANT:
  - OSRM demo routing is NOT live traffic data.
  - Production requires a dedicated routing provider.
  - GPS access requires HTTPS and user permission.
*/

(() => {
  "use strict";

  const CONFIG = {
    ROUTER_URL: "https://router.project-osrm.org/route/v1/driving/",
    GEOCODER_URL: "https://nominatim.openstreetmap.org/search",
    MAP_TILE_URL: "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png",
    DEFAULT_CENTER: [23.8103, 90.4125],
    DEFAULT_ZOOM: 12,
    MAX_ALTERNATIVES: 2,
    REQUEST_TIMEOUT: 15000,
    GEO_TIMEOUT: 15000,
    GEO_MAX_AGE: 10000,
    MIN_GEO_SEARCH_INTERVAL: 1100
  };

  const state = {
    map: null,
    currentMarker: null,
    destinationMarker: null,
    routeLayers: [],
    currentPosition: null,
    destination: null,
    routes: [],
    selectedRouteIndex: 0,
    lastGeocodeAt: 0,
    watchId: null,
    initialized: false
  };

  const $ = (id) => document.getElementById(id);

  function status(message, type = "info") {
    const el = $("trafficStatus");
    if (el) {
      el.textContent = message;
      el.dataset.status = type;
    }

    const live = $("globalLiveStatus");
    if (live) live.textContent = message;
  }

  function formatDistance(meters) {
    if (!Number.isFinite(meters)) return "অজানা";

    if (meters >= 1000) {
      return (meters / 1000).toFixed(2) + " কিমি";
    }

    return Math.round(meters) + " মিটার";
  }

  function formatDuration(seconds) {
    if (!Number.isFinite(seconds)) return "অজানা";

    const minutes = Math.round(seconds / 60);
    const hours = Math.floor(minutes / 60);
    const remaining = minutes % 60;

    if (hours > 0) {
      return `${hours} ঘণ্টা ${remaining} মিনিট`;
    }

    return `${minutes} মিনিট`;
  }

  function safeText(value) {
    return String(value ?? "").replace(
      /[&<>"']/g,
      (char) => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#039;"
      })[char]
    );
  }

  function instructionFor(step) {
    const maneuver = step?.maneuver || {};
    const type = maneuver.type || "";
    const modifier = maneuver.modifier || "";
    const road = step?.name || "সামনের রাস্তা";

    const directions = {
      left: "বাম দিকে",
      right: "ডান দিকে",
      "slight left": "সামান্য বামে",
      "slight right": "সামান্য ডানে",
      "sharp left": "তীব্র বামে",
      "sharp right": "তীব্র ডানে",
      straight: "সোজা",
      uturn: "ইউ-টার্ন"
    };

    const direction = directions[modifier] || "";

    if (type === "depart") {
      return `${road} দিয়ে যাত্রা শুরু করুন।`;
    }

    if (type === "arrive") {
      return "আপনি গন্তব্যে পৌঁছে গেছেন।";
    }

    if (type === "turn") {
      return `${direction || "নির্দেশিত দিকে"} মোড় নিন। ${road}`;
    }

    if (type === "new name") {
      return `${road} সড়কে চলতে থাকুন।`;
    }

    if (type === "merge") {
      return `${direction || "সামনের"} লেনে যুক্ত হন। ${road}`;
    }

    if (type === "on ramp" || type === "off ramp") {
      return `${road} র‌্যাম্প ব্যবহার করুন।`;
    }

    if (type === "roundabout") {
      const exit = maneuver.exit
        ? ` ${maneuver.exit} নম্বর বের হওয়ার পথ নিন।`
        : " নির্দেশিত বের হওয়ার পথ নিন।";

      return `গোলচত্বরে প্রবেশ করুন।${exit}`;
    }

    if (type === "continue") {
      return `${road} দিয়ে সোজা চলতে থাকুন।`;
    }

    if (type === "fork") {
      return `${direction || "নির্দেশিত"} শাখার রাস্তা অনুসরণ করুন।`;
    }

    if (type === "end of road") {
      return `রাস্তার শেষে ${direction || "নির্দেশিত দিকে"} মোড় নিন।`;
    }

    if (type === "notification") {
      return `সতর্কতা: ${road}`;
    }

    return `${road} দিয়ে ${direction || "সামনে"} চলুন।`;
  }

  function initMap() {
    if (state.map) return true;

    if (!window.L) {
      status(
        "Map library পাওয়া যায়নি। Leaflet CSS ও JavaScript যুক্ত করুন।",
        "error"
      );
      return false;
    }

    const mapElement = $("trafficMap");

    if (!mapElement) {
      status("trafficMap HTML element পাওয়া যায়নি।", "error");
      return false;
    }

    state.map = L.map(mapElement).setView(
      CONFIG.DEFAULT_CENTER,
      CONFIG.DEFAULT_ZOOM
    );

    L.tileLayer(CONFIG.MAP_TILE_URL, {
      maxZoom: 19,
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
    }).addTo(state.map);

    return true;
  }

  function setCurrentMarker(lat, lon) {
    if (!state.map) return;

    const position = [lat, lon];

    if (state.currentMarker) {
      state.currentMarker.setLatLng(position);
    } else {
      state.currentMarker = L.marker(position)
        .addTo(state.map)
        .bindPopup("আপনার বর্তমান অবস্থান");
    }
  }

  function setDestinationMarker(lat, lon, name) {
    if (!state.map) return;

    const position = [lat, lon];

    if (state.destinationMarker) {
      state.destinationMarker.setLatLng(position);
    } else {
      state.destinationMarker = L.marker(position)
        .addTo(state.map);
    }

    state.destinationMarker.bindPopup(
      safeText(name || "গন্তব্য")
    );
  }

  function clearRouteLayers() {
    if (!state.map) return;

    state.routeLayers.forEach((layer) => {
      state.map.removeLayer(layer);
    });

    state.routeLayers = [];
  }

  function getCurrentLocation() {
    return new Promise((resolve, reject) => {
      if (!navigator.geolocation) {
        reject(new Error("এই ব্রাউজারে GPS/Geolocation নেই।"));
        return;
      }

      status("আপনার অবস্থান নির্ণয় করা হচ্ছে...");

      navigator.geolocation.getCurrentPosition(
        (position) => {
          const lat = position.coords.latitude;
          const lon = position.coords.longitude;

          const accuracy = position.coords.accuracy;

          state.currentPosition = { lat, lon, accuracy };

          setCurrentMarker(lat, lon);

          if (state.map) {
            state.map.setView([lat, lon], 16);
          }

          const start = $("trafficStart");
          if (start) {
            start.value = `${lat.toFixed(6)}, ${lon.toFixed(6)}`;
          }

          status(
            `GPS পাওয়া গেছে। আনুমানিক নির্ভুলতা ${Math.round(accuracy)} মিটার।`,
            "success"
          );

          resolve(state.currentPosition);
        },
        (error) => {
          const messages = {
            1: "GPS ব্যবহারের অনুমতি দেওয়া হয়নি।",
            2: "বর্তমান অবস্থান পাওয়া যায়নি।",
            3: "GPS নির্ধারণে সময় শেষ হয়েছে।"
          };

          reject(
            new Error(messages[error.code] || "GPS ত্রুটি হয়েছে।")
          );
        },
        {
          enableHighAccuracy: true,
          timeout: CONFIG.GEO_TIMEOUT,
          maximumAge: CONFIG.GEO_MAX_AGE
        }
      );
    });
  }

  function parseCoordinates(text) {
    const match = String(text).trim().match(
      /^(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)$/
    );

    if (!match) return null;

    const first = Number(match[1]);
    const second = Number(match[2]);

    if (
      !Number.isFinite(first) ||
      !Number.isFinite(second) ||
      Math.abs(first) > 90 ||
      Math.abs(second) > 180
    ) {
      return null;
    }

    return {
      lat: first,
      lon: second
    };
  }

  async function geocodePlace(query) {
    const text = String(query || "").trim();

    if (!text) {
      throw new Error("গন্তব্য লিখুন।");
    }

    const direct = parseCoordinates(text);

    if (direct) return direct;

    const now = Date.now();

    if (
      now - state.lastGeocodeAt <
      CONFIG.MIN_GEO_SEARCH_INTERVAL
    ) {
      await new Promise((resolve) =>
        setTimeout(
          resolve,
          CONFIG.MIN_GEO_SEARCH_INTERVAL -
          (now - state.lastGeocodeAt)
        )
      );
    }

    state.lastGeocodeAt = Date.now();

    const url = new URL(CONFIG.GEOCODER_URL);

    url.searchParams.set("q", text);
    url.searchParams.set("format", "jsonv2");
    url.searchParams.set("limit", "1");

    const response = await fetch(url.toString(), {
      headers: {
        Accept: "application/json"
      }
    });

    if (!response.ok) {
      throw new Error("গন্তব্য অনুসন্ধান করা যায়নি।");
    }

    const results = await response.json();

    if (!Array.isArray(results) || results.length === 0) {
      throw new Error("এই নামে কোনো স্থান পাওয়া যায়নি।");
    }

    return {
      lat: Number(results[0].lat),
      lon: Number(results[0].lon),
      name: results[0].display_name
    };
  }

  async function requestRoutes(start, destination) {
    const coordinates =
      `${start.lon},${start.lat};` +
      `${destination.lon},${destination.lat}`;

    const url =
      CONFIG.ROUTER_URL +
      coordinates +
      "?alternatives=" + CONFIG.MAX_ALTERNATIVES +
      "&steps=true" +
      "&overview=full" +
      "&geometries=geojson";

    const controller = new AbortController();

    const timer = setTimeout(
      () => controller.abort(),
      CONFIG.REQUEST_TIMEOUT
    );

    try {
      const response = await fetch(url, {
        signal: controller.signal,
        headers: {
          Accept: "application/json"
        }
      });

      if (!response.ok) {
        throw new Error("Routing server সাড়া দেয়নি।");
      }

      const data = await response.json();

      if (data.code !== "Ok" || !data.routes?.length) {
        throw new Error("এই যাত্রার কোনো রাস্তা পাওয়া যায়নি।");
      }

      return data.routes;
    } finally {
      clearTimeout(timer);
    }
  }

  function drawRoutes() {
    if (!state.map) return;

    clearRouteLayers();

    const bounds = [];

    state.routes.forEach((route, index) => {
      const coordinates =
        route.geometry.coordinates.map(([lon, lat]) => [lat, lon]);

      const isSelected = index === state.selectedRouteIndex;

      const layer = L.polyline(coordinates, {
        color: isSelected ? "#1769ff" : "#8392a6",
        weight: isSelected ? 7 : 4,
        opacity: isSelected ? 0.95 : 0.65,
        dashArray: isSelected ? null : "8 8"
      }).addTo(state.map);

      layer.bindPopup(
        `বিকল্প রাস্তা ${index + 1}<br>` +
        `${formatDistance(route.distance)}<br>` +
        `${formatDuration(route.duration)}`
      );

      layer.on("click", () => {
        selectRoute(index);
      });

      state.routeLayers.push(layer);

      coordinates.forEach((point) => bounds.push(point));
    });

    if (bounds.length) {
      state.map.fitBounds(bounds, {
        padding: [25, 25]
      });
    }
  }

  function showRouteSummary(route) {
    const output = $("trafficSummary");
    if (!output) return;

    output.textContent =
      `দূরত্ব: ${formatDistance(route.distance)} | ` +
      `আনুমানিক সময়: ${formatDuration(route.duration)} | ` +
      `বিকল্প রাস্তা: ${state.routes.length}`;
  }

  function showAlternatives() {
    const container = $("trafficAlternatives");
    if (!container) return;

    container.replaceChildren();

    state.routes.forEach((route, index) => {
      const button = document.createElement("button");

      button.type = "button";
      button.className = "traffic-route-option square-btn";
      button.setAttribute(
        "aria-pressed",
        String(index === state.selectedRouteIndex)
      );

      button.textContent =
        `রাস্তা ${index + 1}: ` +
        `${formatDistance(route.distance)} • ` +
        `${formatDuration(route.duration)}`;

      button.addEventListener("click", () => {
        selectRoute(index);
      });

      container.appendChild(button);
    });
  }

  function showSteps(route) {
    const container = $("trafficSteps");
    if (!container) return;

    container.replaceChildren();

    const steps = [];

    (route.legs || []).forEach((leg) => {
      (leg.steps || []).forEach((step) => {
        steps.push(step);
      });
    });

    if (!steps.length) {
      container.textContent =
        "এই রুটের বিস্তারিত দিকনির্দেশনা পাওয়া যায়নি।";
      return;
    }

    steps.forEach((step, index) => {
      const item = document.createElement("div");
      item.className = "traffic-step";

      const heading = document.createElement("strong");
      heading.textContent = `${index + 1}. ${instructionFor(step)}`;

      const detail = document.createElement("p");
      detail.textContent =
        `দূরত্ব: ${formatDistance(step.distance)} | ` +
        `সময়: ${formatDuration(step.duration)}`;

      item.append(heading, detail);
      container.appendChild(item);
    });
  }

  function selectRoute(index) {
    if (!Number.isInteger(index) || !state.routes[index]) return;

    state.selectedRouteIndex = index;

    const route = state.routes[index];

    drawRoutes();
    showRouteSummary(route);
    showAlternatives();
    showSteps(route);

    status(
      `বিকল্প রাস্তা ${index + 1} নির্বাচন করা হয়েছে।`,
      "success"
    );
  }

  async function buildRoute() {
    try {
      if (!initMap()) return;

      let start = state.currentPosition;

      const startText = $("trafficStart")?.value.trim();

      if (startText) {
        const coordinates = parseCoordinates(startText);

        if (coordinates) {
          start = coordinates;
        } else {
          start = await geocodePlace(startText);
        }
      }

      if (!start) {
        start = await getCurrentLocation();
      }

      const destinationText =
        $("trafficDestination")?.value.trim();

      if (!destinationText) {
        throw new Error("গন্তব্যের নাম বা স্থান লিখুন।");
      }

      status("গন্তব্য ও বিকল্প রাস্তা খোঁজা হচ্ছে...");

      const destination = await geocodePlace(destinationText);

      state.destination = destination;

      setCurrentMarker(start.lat, start.lon);

      setDestinationMarker(
        destination.lat,
        destination.lon,
        destination.name || destinationText
      );

      const routes = await requestRoutes(start, destination);

      state.routes = routes;
      state.selectedRouteIndex = 0;

      selectRoute(0);

      status(
        "রুট তৈরি হয়েছে। নীল রেখাটি নির্বাচিত রাস্তা।",
        "success"
      );

    } catch (error) {
      console.error("[AYNA Traffic]", error);

      status(
        error.message || "রুট তৈরি করা যায়নি।",
        "error"
      );
    }
  }

  function stopLocationWatch() {
    if (state.watchId !== null && navigator.geolocation) {
      navigator.geolocation.clearWatch(state.watchId);
      state.watchId = null;
    }
  }

  function startLocationWatch() {
    if (!navigator.geolocation) {
      status("এই ডিভাইসে GPS সমর্থন নেই।", "error");
      return;
    }

    stopLocationWatch();

    state.watchId = navigator.geolocation.watchPosition(
      (position) => {
        const lat = position.coords.latitude;
        const lon = position.coords.longitude;

        state.currentPosition = {
          lat,
          lon,
          accuracy: position.coords.accuracy
        };

        setCurrentMarker(lat, lon);
      },
      (error) => {
        console.warn("[AYNA GPS]", error.message);
      },
      {
        enableHighAccuracy: true,
        maximumAge: 5000,
        timeout: 15000
      }
    );
  }

  function bindEvents() {
    $("trafficFindMe")?.addEventListener("click", async () => {
      try {
        await getCurrentLocation();
      } catch (error) {
        status(error.message, "error");
      }
    });

    $("trafficBuildRoute")?.addEventListener(
      "click",
      buildRoute
    );

    $("trafficDestination")?.addEventListener(
      "keydown",
      (event) => {
        if (event.key === "Enter") {
          event.preventDefault();
          buildRoute();
        }
      }
    );

    window.addEventListener("pagehide", stopLocationWatch);
  }

  function init() {
    if (state.initialized) return;

    const mapElement = $("trafficMap");

    if (!mapElement) {
      console.info(
        "[AYNA Traffic] Map HTML not found. Module waiting."
      );
      return;
    }

    if (!initMap()) return;

    bindEvents();
    state.initialized = true;

    status(
      "Smart Traffic প্রস্তুত। GPS অনুমতি দিয়ে যাত্রা শুরু করুন।"
    );
  }

  window.AYNA_TRAFFIC = Object.freeze({
    init,
    getCurrentLocation,
    buildRoute,
    startLocationWatch,
    stopLocationWatch,
    getState: () => ({
      currentPosition: state.currentPosition,
      destination: state.destination,
      routeCount: state.routes.length,
      selectedRouteIndex: state.selectedRouteIndex
    })
  });

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
