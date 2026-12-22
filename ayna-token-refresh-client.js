// ayna-token-refresh-client.js — Short-lived TURN/ICE credential fetcher with expiry guard

export function createTurnCredentialClient({ endpointUrl, getIdToken, fetchImpl = fetch }) {
  let cached = null;

  async function getIceServers(skewMs = 60_000) {
    const now = Date.now();
    if (cached && cached.expiresAt - skewMs > now) {
      return cached.iceServers;
    }

    const token = typeof getIdToken === "function" ? await getIdToken() : "";
    const res = await fetchImpl(endpointUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {})
      }
    });

    if (!res.ok) {
      throw new Error(`TURN token endpoint failed: HTTP ${res.status}`);
    }

    const data = await res.json();
    const ttlSec = Number(data?.ttlSeconds || 3600);
    cached = {
      iceServers: Array.isArray(data?.iceServers) ? data.iceServers : [],
      expiresAt: now + ttlSec * 1000
    };
    return cached.iceServers;
  }

  function clearCache() {
    cached = null;
  }

  return { getIceServers, clearCache };
}