const CACHE_KEY = "ayna_telemetry_cache_v1";

export function saveTelemetrySnapshot(channel, payload) {
  const store = JSON.parse(localStorage.getItem(CACHE_KEY) || "{}");
  store[channel] = { payload, savedAt: new Date().toISOString() };
  localStorage.setItem(CACHE_KEY, JSON.stringify(store));
}

export function readTelemetrySnapshot(channel) {
  const store = JSON.parse(localStorage.getItem(CACHE_KEY) || "{}");
  const entry = store[channel];
  if (!entry) return { status: "NO_FEED_CONNECTED", data: null, savedAt: null };
  return { status: "CACHED_SNAPSHOT", data: entry.payload, savedAt: entry.savedAt };
}