export async function buildIceServers({ turnEndpoint = "", fallbackStun = "stun:stun.l.google.com:19302" } = {}) {
  const servers = [{ urls: fallbackStun }];

  if (!turnEndpoint) {
    return servers;
  }

  const res = await fetch(turnEndpoint, {
    method: "GET",
    credentials: "include"
  });
  if (!res.ok) {
    throw new Error(`TURN config fetch failed: ${res.status}`);
  }

  const data = await res.json();
  // Expected backend response:
  // { urls: ["turn:turn.example.com:3478", "turns:turn.example.com:5349"], username: "...", credential: "..." }
  if (Array.isArray(data.iceServers)) {
    return [...servers, ...data.iceServers];
  }
  if (data.urls && data.username && data.credential) {
    servers.push({
      urls: data.urls,
      username: data.username,
      credential: data.credential
    });
  }
  return servers;
}