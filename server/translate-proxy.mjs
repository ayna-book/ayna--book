import http from "node:http";

const PORT = Number(process.env.PORT || 8787);
const PROVIDER_URL = process.env.TRANSLATE_PROVIDER_URL || "";
const PROVIDER_KEY = process.env.TRANSLATE_PROVIDER_KEY || "";

const server = http.createServer(async (req, res) => {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");

  if (req.method === "OPTIONS") { res.writeHead(204); return res.end(); }
  if (req.method !== "POST" || req.url !== "/translate") {
    res.writeHead(404, { "Content-Type": "application/json" });
    return res.end(JSON.stringify({ error: "Not found" }));
  }

  let body = "";
  for await (const chunk of req) body += chunk;

  try {
    const { text, targetLang } = JSON.parse(body || "{}");
    if (!text || !targetLang) {
      res.writeHead(400, { "Content-Type": "application/json" });
      return res.end(JSON.stringify({ error: "text and targetLang are required" }));
    }

    if (!PROVIDER_URL) {
      res.writeHead(200, { "Content-Type": "application/json" });
      return res.end(JSON.stringify({ translatedText: `[${targetLang}] ${text}`, mode: "stub" }));
    }

    const upstream = await fetch(PROVIDER_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(PROVIDER_KEY ? { Authorization: `Bearer ${PROVIDER_KEY}` } : {})
      },
      body: JSON.stringify({ q: text, target: targetLang })
    });
    const data = await upstream.json();
    res.writeHead(upstream.ok ? 200 : 502, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ translatedText: data.translatedText || data.text || text }));
  } catch (err) {
    res.writeHead(500, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ error: err.message }));
  }
});

server.listen(PORT, () => console.log(`AYNA translate proxy running on :${PORT}`));