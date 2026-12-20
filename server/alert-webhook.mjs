import http from "node:http";

const PORT = Number(process.env.ALERT_PORT || 8790);
const WEBHOOK_TOKEN = process.env.ALERT_WEBHOOK_TOKEN || "";
const recentAlerts = [];

const server = http.createServer(async (req, res) => {
  res.setHeader("Content-Type", "application/json");
  res.setHeader("Access-Control-Allow-Origin", "*");

  if (req.method === "GET" && req.url === "/api/alerts") {
    res.writeHead(200);
    return res.end(JSON.stringify({ status: "OK", count: recentAlerts.length, alerts: recentAlerts.slice(0, 50) }));
  }

  if (req.method === "POST" && req.url === "/api/alerts/webhook") {
    const token = req.headers["x-alert-token"] || "";
    if (!WEBHOOK_TOKEN || token !== WEBHOOK_TOKEN) {
      res.writeHead(401);
      return res.end(JSON.stringify({ error: "Unauthorized webhook token" }));
    }

    let raw = "";
    for await (const chunk of req) raw += chunk;

    try {
      const payload = JSON.parse(raw || "{}");
      if (!payload.type || !payload.region || !payload.summary) {
        res.writeHead(400);
        return res.end(JSON.stringify({ error: "type, region, and summary are required" }));
      }

      const record = {
        id: payload.id || `al_${Date.now()}`,
        type: String(payload.type),
        severity: String(payload.severity || "Moderate"),
        region: String(payload.region),
        lat: typeof payload.lat === "number" ? payload.lat : null,
        lon: typeof payload.lon === "number" ? payload.lon : null,
        source: String(payload.source || "verified_webhook"),
        summary: String(payload.summary),
        issuedAt: new Date().toISOString()
      };

      recentAlerts.unshift(record);
      res.writeHead(201);
      return res.end(JSON.stringify({ ok: true, alert: record }));
    } catch (err) {
      res.writeHead(400);
      return res.end(JSON.stringify({ error: err.message }));
    }
  }

  res.writeHead(404);
  res.end(JSON.stringify({ error: "Not found" }));
});

server.listen(PORT, () => console.log(`AYNA alert webhook running on :${PORT}`));