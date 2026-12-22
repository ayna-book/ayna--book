// ayna-alert-relay.js — Normalized US NOAA & USGS alert fetcher + deduplicator

export function createAlertDeduplicator(maxEntries = 200) {
  const seen = new Set();
  return {
    filterNew(alerts = []) {
      const fresh = [];
      for (const item of alerts) {
        const key = String(item?.id || "");
        if (!key || seen.has(key)) continue;
        seen.add(key);
        fresh.push(item);
        if (seen.size > maxEntries) {
          const oldest = seen.values().next().value;
          seen.delete(oldest);
        }
      }
      return fresh;
    }
  };
}

export async function fetchNormalizedEarthAlerts(fetchImpl = fetch) {
  const results = {
    fetchedAt: new Date().toISOString(),
    noaa: [],
    usgs: [],
    errors: []
  };

  try {
    const res = await fetchImpl("https://api.weather.gov/alerts/active?status=actual&limit=25", {
      headers: { Accept: "application/geo+json" }
    });
    if (!res.ok) throw new Error(`NOAA HTTP ${res.status}`);
    const data = await res.json();
    const features = Array.isArray(data?.features) ? data.features : [];
    results.noaa = features.map((f) => ({
      id: f.id || f.properties?.id,
      source: "NOAA",
      severity: f.properties?.severity || "Unknown",
      headline: f.properties?.headline || f.properties?.event || "Alert"
    }));
  } catch (err) {
    results.errors.push({ source: "NOAA", message: err?.message || String(err) });
  }

  try {
    const res = await fetchImpl("https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/4.5_day.geojson");
    if (!res.ok) throw new Error(`USGS HTTP ${res.status}`);
    const data = await res.json();
    const features = Array.isArray(data?.features) ? data.features : [];
    results.usgs = features.map((f) => ({
      id: f.id,
      source: "USGS",
      magnitude: f.properties?.mag ?? null,
      headline: f.properties?.title || "Earthquake"
    }));
  } catch (err) {
    results.errors.push({ source: "USGS", message: err?.message || String(err) });
  }

  return results;
}