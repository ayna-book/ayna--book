
/* =========================================================
   AYNA BOOK — LIVE DAILY MARKET AUTO UPDATE ENGINE
   File: ayna-live-daily-market-engine.js
   Version: 1.0.0

   Features:
   1. Daily automatic price updates
   2. Configurable live polling
   3. Chicken, Beef, Vegetables, Grocery, Cosmetics
   4. Old vs new price comparison
   5. Price increase/decrease detection
   6. Last update timestamp
   7. Offline cache
   8. Update event notifications

   IMPORTANT:
   Requires a trusted market data API.
   ========================================================= */

const DEFAULT_CONFIG = {
  apiBase: "",
  categories: [
    "chicken",
    "beef",
    "vegetables",
    "grocery",
    "cosmetics"
  ],

  // Automatic refresh while page is open
  liveIntervalMs: 15 * 60 * 1000,

  // Daily update target (local device time)
  dailyHour: 6,
  dailyMinute: 0,

  storageKey: "ayna_live_market_v1",
  timeoutMs: 20000
};

export class AynaLiveDailyMarketEngine {
  constructor(config = {}) {
    this.config = { ...DEFAULT_CONFIG, ...config };

    this.prices = new Map();
    this.history = [];
    this.listeners = new Set();

    this.liveTimer = null;
    this.dailyTimer = null;
    this.running = false;
    this.busy = false;

    this.lastDailyDate = null;

    this.loadCache();
  }

  emit(event, data = {}) {
    const payload = {
      event,
      data,
      timestamp: new Date().toISOString()
    };

    this.listeners.forEach(listener => {
      try {
        listener(payload);
      } catch (error) {
        console.error("AYNA event error:", error);
      }
    });
  }

  subscribe(listener) {
    if (typeof listener !== "function") {
      throw new TypeError("Listener must be a function");
    }

    this.listeners.add(listener);

    return () => this.listeners.delete(listener);
  }

  getAllPrices() {
    return [...this.prices.values()];
  }

  getPrices(category) {
    return this.getAllPrices().filter(item =>
      !category || item.category === category
    );
  }

  getPrice(id) {
    return this.prices.get(String(id)) || null;
  }

  getHistory(limit = 100) {
    return this.history.slice(0, limit);
  }

  getStatus() {
    return {
      running: this.running,
      busy: this.busy,
      totalProducts: this.prices.size,
      lastDailyDate: this.lastDailyDate,
      lastUpdated: this.getAllPrices()
        .reduce((latest, item) => {
          if (!item.updatedAt) return latest;
          return !latest || item.updatedAt > latest
            ? item.updatedAt
            : latest;
        }, null)
    };
  }

  validateItem(item) {
    if (!item || typeof item !== "object") {
      throw new Error("Invalid market item");
    }

    const id = String(item.id || "").trim();
    const category = String(item.category || "").toLowerCase();
    const price = Number(item.price);

    if (!id) throw new Error("Missing product ID");

    if (!this.config.categories.includes(category)) {
      throw new Error("Unsupported market category: " + category);
    }

    if (!Number.isFinite(price) || price < 0) {
      throw new Error("Invalid product price: " + id);
    }

    return {
      id,
      name: String(item.name || ""),
      nameBn: String(item.nameBn || ""),
      category,
      price,
      currency: String(item.currency || "BDT").toUpperCase(),
      unit: String(item.unit || "kg"),
      country: String(item.country || ""),
      region: String(item.region || ""),
      market: String(item.market || ""),
      seller: String(item.seller || ""),
      source: String(item.source || ""),
      updatedAt: item.updatedAt || new Date().toISOString(),
      verified: item.verified === true,
      stock: Number.isFinite(Number(item.stock))
        ? Number(item.stock)
        : null
    };
  }

  async fetchCategory(category) {
    if (!this.config.apiBase) {
      throw new Error("Market API URL is not configured");
    }

    const controller = new AbortController();

    const timeout = setTimeout(
      () => controller.abort(),
      this.config.timeoutMs
    );

    try {
      const base = this.config.apiBase.replace(/\/$/, "");

      const url = new URL(
        `${base}/market/prices`
      );

      url.searchParams.set("category", category);

      const response = await fetch(url.toString(), {
        method: "GET",
        headers: {
          Accept: "application/json"
        },
        signal: controller.signal,
        cache: "no-store"
      });

      if (!response.ok) {
        throw new Error(
          `API error ${response.status} for ${category}`
        );
      }

      const result = await response.json();

      if (!Array.isArray(result.items)) {
        throw new Error("Invalid API response: items array required");
      }

      return result.items.map(item =>
        this.validateItem({
          ...item,
          category
        })
      );
    } finally {
      clearTimeout(timeout);
    }
  }

  comparePrice(oldItem, newItem) {
    if (!oldItem) {
      return {
        change: "new",
        difference: null,
        percentage: null
      };
    }

    if (oldItem.currency !== newItem.currency ||
        oldItem.unit !== newItem.unit) {
      return {
        change: "incomparable",
        difference: null,
        percentage: null
      };
    }

    const difference = newItem.price - oldItem.price;

    const percentage = oldItem.price === 0
      ? null
      : (difference / oldItem.price) * 100;

    return {
      change: difference > 0
        ? "increased"
        : difference < 0
          ? "decreased"
          : "unchanged",

      difference,
      percentage:
        percentage === null
          ? null
          : Number(percentage.toFixed(2))
    };
  }

  async updateCategory(category) {
    const items = await this.fetchCategory(category);
    const changes = [];

    for (const item of items) {
      const previous = this.prices.get(item.id);
      const comparison = this.comparePrice(previous, item);

      const updated = {
        ...item,
        previousPrice: previous?.price ?? null,
        priceChange: comparison.change,
        priceDifference: comparison.difference,
        priceChangePercent: comparison.percentage,
        checkedAt: new Date().toISOString()
      };

      this.prices.set(item.id, updated);

      if (!previous ||
          previous.price !== item.price ||
          previous.currency !== item.currency ||
          previous.unit !== item.unit) {
        const changeRecord = {
          id: item.id,
          name: item.name,
          category: item.category,
          oldPrice: previous?.price ?? null,
          newPrice: item.price,
          currency: item.currency,
          unit: item.unit,
          change: comparison.change,
          difference: comparison.difference,
          percentage: comparison.percentage,
          timestamp: new Date().toISOString()
        };

        changes.push(changeRecord);
        this.history.unshift(changeRecord);
      }
    }

    this.history = this.history.slice(0, 1000);

    this.saveCache();

    this.emit("category-updated", {
      category,
      count: items.length,
      changes
    });

    return {
      category,
      count: items.length,
      changes
    };
  }

  async updateAll() {
    if (this.busy) {
      return {
        success: false,
        reason: "update-already-running"
      };
    }

    this.busy = true;

    this.emit("update-started");

    const results = [];
    const errors = [];

    try {
      for (const category of this.config.categories) {
        try {
          results.push(
            await this.updateCategory(category)
          );
        } catch (error) {
          errors.push({
            category,
            message: error.message
          });

          this.emit("category-error", {
            category,
            message: error.message
          });
        }
      }

      const report = {
        success: errors.length === 0,
        results,
        errors,
        completedAt: new Date().toISOString()
      };

      this.emit("update-completed", report);

      return report;
    } finally {
      this.busy = false;
    }
  }

  async updateDaily() {
    const today = new Date().toLocaleDateString("en-CA");

    if (this.lastDailyDate === today) {
      return {
        success: true,
        skipped: true,
        reason: "already-updated-today"
      };
    }

    const report = await this.updateAll();

    if (report.success) {
      this.lastDailyDate = today;
      this.saveCache();
      this.emit("daily-update-completed", report);
    }

    return report;
  }

  getNextDailyTime() {
    const now = new Date();

    const next = new Date(now);

    next.setHours(
      this.config.dailyHour,
      this.config.dailyMinute,
      0,
      0
    );

    if (next <= now) {
      next.setDate(next.getDate() + 1);
    }

    return next;
  }

  scheduleDaily() {
    if (!this.running) return;

    clearTimeout(this.dailyTimer);

    const next = this.getNextDailyTime();

    this.dailyTimer = setTimeout(async () => {
      await this.updateDaily();
      this.scheduleDaily();
    }, Math.max(1000, next.getTime() - Date.now()));

    this.emit("daily-scheduled", {
      nextUpdate: next.toISOString()
    });
  }

  start() {
    if (this.running) return this.getStatus();

    this.running = true;

    // Initial market update
    this.updateAll();

    // Repeated live polling
    this.liveTimer = setInterval(() => {
      this.updateAll();
    }, this.config.liveIntervalMs);

    // Daily scheduled update
    this.scheduleDaily();

    this.emit("engine-started");

    return this.getStatus();
  }

  stop() {
    this.running = false;

    clearInterval(this.liveTimer);
    clearTimeout(this.dailyTimer);

    this.liveTimer = null;
    this.dailyTimer = null;

    this.emit("engine-stopped");

    return this.getStatus();
  }

  saveCache() {
    try {
      if (typeof localStorage === "undefined") return;

      localStorage.setItem(
        this.config.storageKey,
        JSON.stringify({
          prices: [...this.prices.values()],
          history: this.history,
          lastDailyDate: this.lastDailyDate
        })
      );
    } catch (error) {
      console.warn("AYNA cache save failed:", error);
    }
  }

  loadCache() {
    try {
      if (typeof localStorage === "undefined") return;

      const saved = JSON.parse(
        localStorage.getItem(this.config.storageKey) || "{}"
      );

      if (Array.isArray(saved.prices)) {
        saved.prices.forEach(item => {
          const valid = this.validateItem(item);
          this.prices.set(valid.id, valid);
        });
      }

      if (Array.isArray(saved.history)) {
        this.history = saved.history.slice(0, 1000);
      }

      this.lastDailyDate = saved.lastDailyDate || null;
    } catch (error) {
      console.warn("AYNA cache load failed:", error);
    }
  }

  destroy() {
    this.stop();
    this.listeners.clear();
  }
}

export function createAynaLiveDailyMarketEngine(config = {}) {
  return new AynaLiveDailyMarketEngine(config);
}

export default createAynaLiveDailyMarketEngine;
