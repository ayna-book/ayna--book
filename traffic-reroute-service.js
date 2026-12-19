export function detectGpsSignalStatus(position) {
  const { latitude, longitude, accuracy = 999, speed = null } = position.coords;
  let signalStatus = "LOCKED";
  if (accuracy > 150) signalStatus = "WEAK_OR_MULTIPATH";
  if (accuracy > 500) signalStatus = "POSSIBLE_INTERFERENCE";
  return { latitude, longitude, accuracy, speed, signalStatus };
}

export async function fetchRouteAlternatives({ from, to, proxyUrl = "" }) {
  // Prefer your backend proxy so API keys stay hidden and CORS is controlled.
  if (proxyUrl) {
    const res = await fetch(proxyUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ from, to, alternatives: true })
    });
    if (!res.ok) throw new Error(`Route proxy error: ${res.status}`);
    return res.json();
  }

  // Public OSRM fallback (distance/duration alternatives; live congestion needs a traffic feed)
  const coords = `${from.lng},${from.lat};${to.lng},${to.lat}`;
  const url = `https://router.project-osrm.org/route/v1/driving/${coords}?alternatives=true&overview=false`;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`OSRM error: ${res.status}`);
  const data = await res.json();
  return (data.routes || []).map((r, idx) => ({
    routeId: idx === 0 ? "primary" : `alt_${idx}`,
    label: idx === 0 ? "Primary Route" : `Alternative Route ${idx}`,
    distanceKm: +(r.distance / 1000).toFixed(2),
    durationMin: Math.round(r.duration / 60),
    congestion: "UNKNOWN_WITHOUT_TRAFFIC_FEED"
  }));
}