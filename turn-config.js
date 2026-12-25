
import { getApp } from "https://www.gstatic.com/firebasejs/11.6.0/firebase-app.js";

import { getAuth } from "https://www.gstatic.com/firebasejs/11.6.0/firebase-auth.js";

const TURN_API_URL =
  "https://YOUR-AYNA-BOOK-TURN-BACKEND/api/turn-credentials";

const FALLBACK_ICE_SERVERS = [
  {
    urls: "stun:stun.l.google.com:19302"
  },
  {
    urls: "stun:stun1.l.google.com:19302"
  }
];

let cachedServers = null;
let cacheExpiresAt = 0;

export async function getTurnIceServers() {
  const now = Math.floor(Date.now() / 1000);

  if (cachedServers && now < cacheExpiresAt) {
    return cachedServers;
  }

  try {
    const auth = getAuth(getApp());
    const user = auth.currentUser;

    if (!user) {
      return FALLBACK_ICE_SERVERS;
    }

    const idToken = await user.getIdToken();

    const response = await fetch(TURN_API_URL, {
      method: "GET",
      headers: {
        Authorization: `Bearer ${idToken}`
      },
      cache: "no-store"
    });

    if (!response.ok) {
      throw new Error(`TURN server returned ${response.status}`);
    }

    const data = await response.json();

    if (
      !Array.isArray(data.iceServers) ||
      data.iceServers.length === 0
    ) {
      throw new Error("Invalid TURN server response.");
    }

    cachedServers = [
      ...FALLBACK_ICE_SERVERS,
      ...data.iceServers
    ];

    // Refresh credentials five minutes before expiration.
    const serverExpiry = Number(data.expiresAt) || now + 3600;
    cacheExpiresAt = Math.max(now, serverExpiry - 300);

    return cachedServers;

  } catch (error) {
    console.warn("TURN credentials unavailable:", error);

    cachedServers = null;
    cacheExpiresAt = 0;

    return FALLBACK_ICE_SERVERS;
  }
}

export function clearTurnIceServerCache() {
  cachedServers = null;
  cacheExpiresAt = 0;
}
