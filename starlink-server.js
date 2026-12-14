
/* =====================================================
   AYNA BOOK — STARLINK LOCAL DEVICE BRIDGE
   File: starlink-server.js
   Requires: Node.js 22+
===================================================== */

import express from "express";
import cors from "cors";
import { Dishy } from "@gibme/starlink/dishy";

const app = express();
const PORT = 8787;

// Local Starlink device connection
const dishy = new Dishy();

app.disable("x-powered-by");

app.use(cors({
  origin: [
    "http://localhost:5500",
    "http://127.0.0.1:5500",
    "http://localhost:8787",
    "http://127.0.0.1:8787"
  ],
  methods: ["GET"]
}));

app.use(express.json({ limit: "10kb" }));

// Health check
app.get("/health", (req, res) => {
  res.json({
    service: "AYNA BOOK Starlink Bridge",
    status: "running",
    time: new Date().toISOString()
  });
});

// Read Starlink Dish diagnostics
app.get("/api/starlink/diagnostics", async (req, res) => {
  try {
    const diagnostics = await dishy.fetch_diagnostics();

    res.set("Cache-Control", "no-store");

    res.json({
      success: true,
      device: "Starlink Dish",
      diagnostics,
      checkedAt: new Date().toISOString()
    });

  } catch (error) {
    console.error("Starlink API error:", error);

    res.status(503).json({
      success: false,
      device: "Starlink Dish",
      message:
        "Starlink Dish পাওয়া যাচ্ছে না। Dish, Router এবং স্থানীয় নেটওয়ার্ক পরীক্ষা করুন।",
      error: error.message
    });
  }
});

// Localhost only: do not expose the Dish API publicly.
app.listen(PORT, "127.0.0.1", () => {
  console.log(
    `AYNA Starlink Bridge: http://127.0.0.1:${PORT}`
  );
});
