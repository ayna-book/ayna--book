export function haversineKm(lat1, lon1, lat2, lon2) {
  const toRad = d => (d * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(a));
}

export function filterAlertsByRadius(alerts = [], userLat, userLon, maxRadiusKm = 150) {
  if (typeof userLat !== "number" || typeof userLon !== "number") {
    return alerts.map(a => ({ ...a, distanceKm: null, inRange: false }));
  }

  return alerts
    .map(a => {
      if (typeof a.lat !== "number" || typeof a.lon !== "number") {
        return { ...a, distanceKm: null, inRange: false };
      }
      const distanceKm = Number(haversineKm(userLat, userLon, a.lat, a.lon).toFixed(1));
      return { ...a, distanceKm, inRange: distanceKm <= maxRadiusKm };
    })
    .filter(a => a.inRange)
    .sort((a, b) => (a.distanceKm ?? 999999) - (b.distanceKm ?? 999999));
}