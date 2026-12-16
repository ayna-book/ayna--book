
/* ==========================================================
   AYNA BOOK — USA EARTH INTELLIGENCE
   150 ALERT TECHNOLOGY ENGINE
   File: ayna-usa-earth-150-alert-engine.js
   Version: 1.0.0

   DATA SOURCES:
   USGS     - Earthquakes
   NOAA/NWS - USA weather alerts
   NASA     - Global natural events

   NOTE:
   150 alert types are a classification catalogue.
   Actual alerts depend on available source data.
   ========================================================== */

const CONFIG = {
  refreshMs: 5 * 60 * 1000,
  timeoutMs: 20000,
  storageKey: "ayna_earth_150_alerts_v1",

  usgsUrl:
    "https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/all_day.geojson",

  nwsUrl:
    "https://api.weather.gov/alerts/active",

  nasaUrl:
    "https://eonet.gsfc.nasa.gov/api/v3/events?status=open&limit=500&days=30",

  // Optional: NWS alerts near a location in the USA
  latitude: null,
  longitude: null,

  userAgent:
    "AYNA-BOOK-Earth-Alert/1.0 contact: aynabookofficial@gmail.com"
};

/* ==========================================================
   150 ALERT CATALOGUE — 15 GROUPS × 10
   ========================================================== */

const ALERT_GROUPS = {
  earthquake: [
    "Earthquake", "Aftershock", "Deep Earthquake",
    "Shallow Earthquake", "Strong Ground Motion",
    "Seismic Swarm", "Fault Activity",
    "Earthquake Sequence", "Ground Rupture",
    "Seismic Hazard"
  ],

  tsunami: [
    "Tsunami Warning", "Tsunami Watch",
    "Coastal Flood", "Storm Surge",
    "High Ocean Waves", "Coastal Erosion",
    "Abnormal Sea Level", "Marine Hazard",
    "Coastal Inundation", "Sea Wave Warning"
  ],

  cyclone: [
    "Hurricane", "Typhoon", "Cyclone",
    "Tropical Storm", "Tropical Depression",
    "Storm Track Alert", "Extreme Wind",
    "Storm Surge Risk", "Tornado",
    "Severe Windstorm"
  ],

  weather: [
    "Thunderstorm", "Lightning",
    "Hailstorm", "Snowstorm",
    "Blizzard", "Heat Advisory",
    "Extreme Cold", "Freezing Rain",
    "Dense Fog", "Severe Weather"
  ],

  flood: [
    "Flash Flood", "River Flood",
    "Urban Flood", "Dam Failure",
    "Levee Failure", "Heavy Rainfall",
    "Flood Watch", "Flood Warning",
    "Ice Jam Flood", "Flood Inundation"
  ],

  wildfire: [
    "Wildfire", "Forest Fire",
    "Grass Fire", "Brush Fire",
    "Fire Spread", "Fire Hotspot",
    "Smoke Plume", "Extreme Fire Danger",
    "Fire Evacuation", "Burn Scar Risk"
  ],

  volcano: [
    "Volcanic Eruption", "Volcanic Ash",
    "Lava Flow", "Volcanic Gas",
    "Volcanic Earthquake", "Lahar",
    "Pyroclastic Flow", "Volcanic Alert",
    "Ashfall", "Volcanic Deformation"
  ],

  landslide: [
    "Landslide", "Mudslide",
    "Rockfall", "Debris Flow",
    "Slope Failure", "Ground Subsidence",
    "Sinkhole", "Rock Avalanche",
    "Soil Erosion", "Mountain Collapse"
  ],

  climate: [
    "Drought", "Extreme Heat",
    "Extreme Rainfall", "Cold Wave",
    "Temperature Anomaly", "Climate Hazard",
    "Water Scarcity", "Desertification",
    "Prolonged Dryness", "Extreme Climate Event"
  ],

  atmosphere: [
    "Dust Storm", "Sandstorm",
    "Air Pollution", "Smoke Pollution",
    "Haze", "Poor Air Quality",
    "Toxic Gas", "Chemical Release",
    "Atmospheric Anomaly", "Visibility Hazard"
  ],

  ice: [
    "Glacier Change", "Glacial Lake Outburst",
    "Iceberg Hazard", "Sea Ice Change",
    "Lake Ice Change", "Snow Avalanche",
    "Ice Storm", "Permafrost Thaw",
    "Ice Shelf Breakup", "Extreme Snow"
  ],

  space: [
    "Asteroid Close Approach", "Meteor Event",
    "Solar Flare", "Geomagnetic Storm",
    "Solar Radiation Storm", "Space Weather",
    "Satellite Risk", "Solar Wind",
    "Radiation Alert", "Near Earth Object"
  ],

  environment: [
    "Oil Spill", "Marine Pollution",
    "Water Pollution", "Chemical Pollution",
    "Environmental Damage", "Ocean Anomaly",
    "Coral Reef Stress", "Algal Bloom",
    "Habitat Destruction", "Ecological Hazard"
  ],

  infrastructure: [
    "Dam Risk", "Bridge Risk",
    "Road Closure", "Power Grid Failure",
    "Communication Outage", "Transport Disruption",
    "Water Supply Failure", "Critical Facility Risk",
    "Infrastructure Damage", "Utility Emergency"
  ],

  publicSafety: [
    "Emergency Alert", "Evacuation Order",
    "Shelter Warning", "Public Safety Warning",
    "Health Emergency", "Contamination Warning",
    "Extreme Risk Alert", "Search and Rescue",
    "Emergency Response", "Disaster Recovery Alert"
  ]
};

function slug(text) {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

export const ALERT_CATALOG = Object.entries(ALERT_GROUPS)
  .flatMap(([group, names]) =>
    names.map((name, index) => ({
      id: `${group}-${String(index + 1).padStart(2, "0")}`,
      code: slug(name),
      group,
      name,
      nameBn: name,
      number: index + 1
    }))
  );

if (ALERT_CATALOG.length !== 150) {
  throw new Error("AYNA alert catalogue must contain 150 types");
}

/* ==========================================================
   EVENT CLASSIFICATION
   ========================================================== */

const KEYWORDS = [
  ["earthquake", ["earthquake", "seismic"]],
  ["tsunami", ["tsunami", "storm surge", "coastal flood"]],
  ["cyclone", ["hurricane", "typhoon", "cyclone",
    "tropical storm", "tornado"]],
  ["weather", ["thunderstorm", "lightning", "hail",
    "blizzard", "heat advisory", "winter storm"]],
  ["flood", ["flood", "flash flood", "river flood"]],
  ["wildfire", ["wildfire", "wild fire", "forest fire",
    "fire hotspot", "smoke"]],
  ["volcano", ["volcano", "volcanic", "ashfall", "lava"]],
  ["landslide", ["landslide", "mudslide", "debris flow",
    "rockfall", "sinkhole"]],
  ["climate", ["drought", "extreme heat", "cold wave"]],
  ["atmosphere", ["dust", "sandstorm", "air quality",
    "air pollution", "haze"]],
  ["ice", ["glacier", "iceberg", "snow avalanche",
    "sea ice", "ice storm"]],
  ["space", ["asteroid", "meteor", "solar flare",
    "geomagnetic", "space weather"]],
  ["environment", ["oil spill", "pollution", "algal bloom",
    "coral reef"]],
  ["infrastructure", ["dam failure", "bridge", "power outage",
    "road closure"]],
  ["publicSafety", ["evacuation", "shelter", "emergency",
    "public safety", "health emergency"]]
];

function classifyEvent(title = "", description = "") {
  const text = `${title} ${description}`.toLowerCase();

  for (const [group, words] of KEYWORDS) {
    if (words.some(word => text.includes(word))) {
      return group;
    }
  }

  return "publicSafety";
}

function riskLevel(value) {
  const text = String(value || "").toLowerCase();

  if (
    text.includes("extreme") ||
    text.includes("catastrophic") ||
    text.includes("tornado emergency")
  ) return "critical";

  if (
    text.includes("warning") ||
    text.includes("severe") ||
    text.includes("high")
  ) return "high";

  if (
    text.includes("watch") ||
    text.includes("advisory") ||
    text.includes("moderate")
  ) return "warning";

  return "information";
}

/* ==========================================================
   MAIN ENGINE
   ========================================================== */

export class AynaEarth150AlertEngine {
  constructor(options = {}) {
    this.config = { ...CONFIG, ...options };

    this.alerts = new Map();
    this.listeners = new Set();
    this.running = false;
    this.busy = false;
    this.timer = null;
    this.lastUpdate = null;
    this.errors = [];

    this.loadCache();
  }

  emit(event, data = {}) {
    const message = {
      event,
      data,
      timestamp: new Date().toISOString()
    };

    this.listeners.forEach(listener => {
      try {
        listener(message);
      } catch (error) {
        console.error("AYNA event listener:", error);
      }
    });
  }

  subscribe(listener) {
    if (typeof listener !== "function") {
      throw new TypeError("Listener must be a function");
    }

    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  async fetchJSON(url, extraHeaders = {}) {
    const controller = new AbortController();

    const timeout = setTimeout(
      () => controller.abort(),
      this.config.timeoutMs
    );

    try {
      const response = await fetch(url, {
        method: "GET",
        headers: {
          Accept: "application/geo+json, application/json",
          "User-Agent": this.config.userAgent,
          ...extraHeaders
        },
        signal: controller.signal,
        cache: "no-store"
      });

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}: ${url}`);
      }

      return await response.json();
    } finally {
      clearTimeout(timeout);
    }
  }

  makeAlert(data) {
    const group = classifyEvent(
      data.title,
      data.description
    );

    const alertId = String(
      data.id || `${group}-${Date.now()}-${Math.random()}`
    );

    return {
      id: alertId,
      title: String(data.title || "Earth event"),
      description: String(data.description || ""),
      group,
      risk: riskLevel(data.severity || data.risk),
      source: String(data.source || "Unknown"),
      location: String(data.location || "Unknown"),
      latitude: data.latitude ?? null,
      longitude: data.longitude ?? null,
      url: data.url || "",
      eventTime: data.eventTime || new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      officialSeverity: data.severity || null
    };
  }

  async fetchUSGS() {
    const json = await this.fetchJSON(this.config.usgsUrl);
    const features = json.features || [];

    return features.map(feature => {
      const p = feature.properties || {};
      const coordinates = feature.geometry?.coordinates || [];

      return this.makeAlert({
        id: `USGS-${feature.id}`,
        title: p.title || "Earthquake",
        description:
          `Magnitude ${p.mag ?? "unknown"}. ${p.place || ""}`,
        source: "USGS",
        severity:
          Number(p.mag) >= 6 ? "severe" :
          Number(p.mag) >= 4 ? "moderate" : "information",
        location: p.place || "Unknown",
        longitude: coordinates[0],
        latitude: coordinates[1],
        eventTime: p.time
          ? new Date(p.time).toISOString()
          : null,
        url: p.url
      });
    });
  }

  async fetchNWS() {
    let url = this.config.nwsUrl;

    if (
      Number.isFinite(this.config.latitude) &&
      Number.isFinite(this.config.longitude)
    ) {
      url += `?point=${this.config.latitude},${this.config.longitude}`;
    }

    const json = await this.fetchJSON(url, {
      "Accept": "application/geo+json"
    });

    return (json.features || []).map(feature => {
      const p = feature.properties || {};
      const coords = feature.geometry?.coordinates?.[0]?.[0] || [];

      return this.makeAlert({
        id: `NWS-${feature.id || p.id}`,
        title: p.event || p.headline || "Weather alert",
        description: p.description || p.instruction || "",
        source: "NOAA-NWS",
        severity: p.severity || p.urgency,
        location: p.areaDesc || "United States",
        longitude: coords[0],
        latitude: coords[1],
        eventTime: p.effective || p.sent,
        url: p.web || feature.id
      });
    });
  }

  async fetchNASA() {
    const json = await this.fetchJSON(this.config.nasaUrl);

    return (json.events || []).map(event => {
      const geometry = event.geometry || [];
      const latest = geometry[geometry.length - 1] || {};
      const coordinates = latest.coordinates || [];

      const categories = (event.categories || [])
        .map(item => item.title)
        .join(", ");

      return this.makeAlert({
        id: `NASA-${event.id}`,
        title: event.title,
        description: categories,
        source: "NASA-EONET",
        severity: "information",
        location: categories || "Global event",
        longitude:
          typeof coordinates[0] === "number"
            ? coordinates[0] : null,
        latitude:
          typeof coordinates[1] === "number"
            ? coordinates[1] : null,
        eventTime: latest.date,
        url: event.link
      });
    });
  }

  async updateSource(name, fetcher) {
    try {
      const records = await fetcher.call(this);

      records.forEach(alert => {
        this.alerts.set(alert.id, alert);
      });

      this.emit("source-updated", {
        source: name,
        count: records.length
      });

      return { source: name, success: true, count: records.length };
    } catch (error) {
      const failure = {
        source: name,
        success: false,
        error: error.message
      };

      this.errors.push(failure);
      this.emit("source-error", failure);

      return failure;
    }
  }

  async updateAll() {
    if (this.busy) {
      return { success: false, reason: "already-running" };
    }

    this.busy = true;
    this.errors = [];

    this.emit("update-started");

    try {
      const results = await Promise.all([
        this.updateSource("USGS", this.fetchUSGS),
        this.updateSource("NOAA-NWS", this.fetchNWS),
        this.updateSource("NASA-EONET", this.fetchNASA)
      ]);

      this.lastUpdate = new Date().toISOString();
      this.saveCache();

      const report = {
        success: results.some(item => item.success),
        results,
        totalAlerts: this.alerts.size,
        lastUpdate: this.lastUpdate
      };

      this.emit("update-completed", report);

      return report;
    } finally {
      this.busy = false;
    }
  }

  getAlerts(filters = {}) {
    let list = [...this.alerts.values()];

    if (filters.group) {
      list = list.filter(a => a.group === filters.group);
    }

    if (filters.risk) {
      list = list.filter(a => a.risk === filters.risk);
    }

    if (filters.source) {
      list = list.filter(a => a.source === filters.source);
    }

    if (filters.keyword) {
      const keyword = filters.keyword.toLowerCase();

      list = list.filter(a =>
        `${a.title} ${a.description} ${a.location}`
          .toLowerCase()
          .includes(keyword)
      );
    }

    return list.sort((a, b) =>
      new Date(b.updatedAt) - new Date(a.updatedAt)
    );
  }

  getDashboard() {
    const alerts = this.getAlerts();

    const counts = {
      critical: 0,
      high: 0,
      warning: 0,
      information: 0
    };

    alerts.forEach(alert => {
      counts[alert.risk] =
        (counts[alert.risk] || 0) + 1;
    });

    return {
      catalogueCount: ALERT_CATALOG.length,
      activeAlertCount: alerts.length,
      riskCounts: counts,
      lastUpdate: this.lastUpdate,
      sources: ["USGS", "NOAA-NWS", "NASA-EONET"],
      running: this.running,
      sourceErrors: this.errors
    };
  }

  getCatalog(group = null) {
    return group
      ? ALERT_CATALOG.filter(item => item.group === group)
      : ALERT_CATALOG;
  }

  saveCache() {
    try {
      if (typeof localStorage === "undefined") return;

      localStorage.setItem(
        this.config.storageKey,
        JSON.stringify({
          alerts: [...this.alerts.values()],
          lastUpdate: this.lastUpdate
        })
      );
    } catch (error) {
      console.warn("AYNA Earth cache save failed:", error);
    }
  }

  loadCache() {
    try {
      if (typeof localStorage === "undefined") return;

      const saved = JSON.parse(
        localStorage.getItem(this.config.storageKey) || "{}"
      );

      (saved.alerts || []).forEach(alert => {
        this.alerts.set(alert.id, alert);
      });

      this.lastUpdate = saved.lastUpdate || null;
    } catch {
      this.alerts.clear();
    }
  }

  start() {
    if (this.running) return this.getDashboard();

    this.running = true;

    this.updateAll();

    this.timer = setInterval(
      () => this.updateAll(),
      this.config.refreshMs
    );

    this.emit("engine-started");

    return this.getDashboard();
  }

  stop() {
    this.running = false;
    clearInterval(this.timer);
    this.timer = null;

    this.emit("engine-stopped");

    return this.getDashboard();
  }

  destroy() {
    this.stop();
    this.listeners.clear();
  }
}

export function createAynaEarth150AlertEngine(options = {}) {
  return new AynaEarth150AlertEngine(options);
}

export default createAynaEarth150AlertEngine;
