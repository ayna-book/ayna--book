export function attachIceRecovery(pc, { callRef, onState, maxRetries = 3 } = {}) {
  let retryCount = 0;
  let disconnectTimer = null;

  const clearTimer = () => {
    if (disconnectTimer) {
      clearTimeout(disconnectTimer);
      disconnectTimer = null;
    }
  };

  async function attemptIceRestart() {
    if (retryCount >= maxRetries) {
      onState?.("FAILED");
      return;
    }
    retryCount += 1;
    onState?.(`RECONNECTING (${retryCount}/${maxRetries})`);

    try {
      const offer = await pc.createOffer({ iceRestart: true });
      await pc.setLocalDescription(offer);
      if (callRef) {
        await callRef.set(
          { offer: { type: offer.type, sdp: offer.sdp }, status: "reconnecting" },
          { merge: true }
        );
      }
    } catch (err) {
      console.error("ICE restart failed:", err);
      onState?.("FAILED");
    }
  }

  pc.oniceconnectionstatechange = () => {
    const state = pc.iceConnectionState;

    if (state === "connected" || state === "completed") {
      clearTimer();
      retryCount = 0;
      onState?.("CONNECTED");
      return;
    }

    if (state === "disconnected") {
      // Wait briefly before restarting ICE (handles brief Android network handoff)
      clearTimer();
      onState?.("NETWORK_INTERRUPTED");
      disconnectTimer = setTimeout(() => {
        if (pc.iceConnectionState === "disconnected") {
          attemptIceRestart();
        }
      }, 3000);
      return;
    }

    if (state === "failed") {
      clearTimer();
      attemptIceRestart();
      return;
    }

    if (state === "closed") {
      clearTimer();
      onState?.("ENDED");
    }
  };

  return () => clearTimer();
}