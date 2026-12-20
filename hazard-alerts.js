export const HAZARD_TYPES = {
  FLOOD: "বন্যা",
  DROUGHT: "খরা",
  VOLCANO: "আগ্নেয়গিরি অগ্ন্যুৎপাত",
  LANDSLIDE: "ভূমিধস / পাহাড়ি ধস",
  EARTHQUAKE: "ভূমিকম্প",
  CYCLONE: "ঘূর্ণিঝড় / ঝড়",
  WILDFIRE: "দাবানল",
  EXTREME_HEAT: "তীব্র তাপপ্রবাহ",
  EPIDEMIC: "স্বাস্থ্য / মহামারি",
  CONFLICT: "সংঘাত / যুদ্ধ সতর্কতা"
};

export function normalizeHazardAlert(raw = {}) {
  return {
    id: raw.id || `haz_${Date.now()}`,
    type: HAZARD_TYPES[raw.type] || raw.type || "অন্যান্য দুর্যোগ",
    severity: raw.severity || "UNKNOWN", // Info | Moderate | Severe | Extreme
    region: raw.region || "Unspecified",
    source: raw.source || "Unverified",
    issuedAt: raw.issuedAt || null,
    summary: raw.summary || "বিস্তারিত ফিড সংযুক্ত নয়"
  };
}

export async function loadHazardFeed(proxyUrl = "") {
  if (!proxyUrl) {
    return { status: "NO_FEED_CONNECTED", items: [] };
  }
  const res = await fetch(proxyUrl, { cache: "no-store" });
  if (!res.ok) throw new Error(`Hazard feed error: ${res.status}`);
  const data = await res.json();
  const list = Array.isArray(data.alerts) ? data.alerts.map(normalizeHazardAlert) : [];
  return { status: "LIVE_PROXY", items: list };
}