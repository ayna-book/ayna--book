export function renderTelemetryBadge(el, { connected, savedAt, label }) {
  if (!el) return;
  if (connected) {
    el.textContent = `${label}: LIVE`;
    el.dataset.state = "LIVE";
    return;
  }
  if (savedAt) {
    el.textContent = `${label}: CACHED (${new Date(savedAt).toLocaleTimeString()})`;
    el.dataset.state = "CACHED_SNAPSHOT";
    return;
  }
  el.textContent = `${label}: NO_FEED_CONNECTED`;
  el.dataset.state = "NO_FEED_CONNECTED";
}