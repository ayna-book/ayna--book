export async function fetchRadioStations({ countryCode = "BD", limit = 30 } = {}) {
  const url = `https://de1.api.radio-browser.info/json/stations/bycountrycodeexact/${encodeURIComponent(countryCode)}?limit=${limit}&hidebroken=true`;
  const res = await fetch(url, { headers: { "User-Agent": "AYNA-BOOK/1.0" } });
  if (!res.ok) throw new Error(`Radio API error: ${res.status}`);
  return res.json();
}

export async function fetchProxyFeed(proxyEndpoint, params = {}) {
  const qs = new URLSearchParams(params).toString();
  const url = qs ? `${proxyEndpoint}?${qs}` : proxyEndpoint;
  const res = await fetch(url, { cache: "no-store" });
  if (!res.ok) throw new Error(`Feed proxy error: ${res.status}`);
  return res.json();
}