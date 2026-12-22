// ayna-signaling-restart.js — WebRTC ICE restart negotiation & TURN credential guard

export function normalizeIceServers(rawList = [], fallbackStun = "stun:stun.l.google.com:19302") {
  const cleaned = (Array.isArray(rawList) ? rawList : [])
    .filter((entry) => entry && entry.urls)
    .map((entry) => ({
      urls: entry.urls,
      ...(entry.username ? { username: entry.username } : {}),
      ...(entry.credential ? { credential: entry.credential } : {})
    }));

  if (!cleaned.some((s) => String(s.urls).startsWith("stun:"))) {
    cleaned.unshift({ urls: fallbackStun });
  }
  return cleaned;
}

export async function negotiateIceRestart(pc, sendSignal, options = {}) {
  if (!pc || typeof sendSignal !== "function") {
    throw new Error("PeerConnection and sendSignal callback are required");
  }

  const offer = await pc.createOffer({ iceRestart: true });
  await pc.setLocalDescription(offer);

  await sendSignal({
    type: "ice-restart-offer",
    sdp: pc.localDescription?.sdp || offer.sdp,
    callId: options.callId || null,
    sentAt: Date.now()
  });

  return { ok: true, type: "ice-restart-offer" };
}

export async function applyRemoteAnswer(pc, answerPayload) {
  if (!pc || !answerPayload?.sdp) {
    throw new Error("Valid remote answer SDP is required");
  }
  await pc.setRemoteDescription({
    type: answerPayload.type || "answer",
    sdp: answerPayload.sdp
  });
  return { ok: true, state: pc.signalingState };
}