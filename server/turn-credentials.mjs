import crypto from "node:crypto";
import http from "node:http";

const PORT = Number(process.env.TURN_API_PORT || 8788);
const SECRET = process.env.TURN_SHARED_SECRET || ""; // Set on your server only
const TTL_SECONDS = Number(process.env.TURN_TTL_SECONDS || 3600);
const TURN_URLS = (process.env.TURN_URLS || "turn:turn.example.com:3478,turns:turn.example.com:5349")
  .split(",")
  .map(s => s.trim())
  .filter(Boolean);

function createTurnCredentials(userId = "ayna-user") {
  const expiry = Math.floor(Date.now() / 1000) + TTL_SECONDS;
  const username = `${expiry}:${userId}`;
  const credential = crypto
    .createHmac("sha1", SECRET)
    .update(username)
    .digest("base64");

  return {
    urls: TURN_URLS,
    username,
    credential,
    ttl: TTL_SECONDS
  };
}

const server = http.createServer((req, res) => {
  res.setHeader("Content-Type", "application/json");
  if (req.url !== "/api/turn-credentials") {
    res.writeHead(404);
    return res.end(JSON.stringify({ error: "Not found" }));
  }
  if (!SECRET) {
    res.writeHead(503);
    return res.end(JSON.stringify({ error: "TURN_SHARED_SECRET is not configured" }));
  }
  const creds = createTurnCredentials("ayna-client");
  res.writeHead(200);
  res.end(JSON.stringify(creds));
});

server.listen(PORT, () => console.log(`TURN credential API running on :${PORT}`));