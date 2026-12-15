
/* =================================================
   AYNA BOOK — AUTO NETWORK MONITOR
   2G / 3G / 4G / 5G / Wi-Fi
   Uses the phone's active internet connection.
================================================= */

const connection =
  navigator.connection ||
  navigator.mozConnection ||
  navigator.webkitConnection;

export function startNetworkMonitor() {
  const status = document.getElementById("networkStatus");

  function updateNetwork() {
    const online = navigator.onLine;

    if (!online) {
      if (status) status.textContent = "OFFLINE";
      document.documentElement.dataset.network = "offline";
      return;
    }

    const type = connection?.type || "unknown";
    const speed = connection?.effectiveType || "unknown";
    const saveData = connection?.saveData || false;

    let label = "ONLINE";

    if (type === "wifi") {
      label = "Wi-Fi Connected";
    } else if (type === "cellular") {
      label = `Mobile Data (${speed})`;
    } else if (speed !== "unknown") {
      label = `ONLINE (${speed})`;
    }

    if (status) status.textContent = label;

    document.documentElement.dataset.network = online
      ? "online"
      : "offline";

    document.documentElement.dataset.dataSaver =
      saveData || ["slow-2g", "2g", "3g"].includes(speed)
        ? "on"
        : "off";

    window.dispatchEvent(
      new CustomEvent("ayna:networkchange", {
        detail: {
          online,
          type,
          effectiveType: speed,
          saveData
        }
      })
    );
  }

  window.addEventListener("online", updateNetwork);
  window.addEventListener("offline", updateNetwork);

  connection?.addEventListener("change", updateNetwork);

  updateNetwork();

  return updateNetwork;
}
