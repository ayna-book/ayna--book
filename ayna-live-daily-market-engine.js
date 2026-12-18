const DEFAULT_CONFIG = Object.freeze({
  apiBase: "",
  categories: [
    "chicken",
    "beef",
    "vegetables",
    "grocery",
    "cosmetics"
  ],
  liveIntervalMs: 15 * 60 * 1000,
  dailyHour: 6,
  dailyMinute: 0,
  storageKey: "ayna_live_market_v1",
  timeoutMs: 20000
});

class AynaLiveDailyMarketEngine {
  constructor(config = {}) {
    const mergedCategories = Array.isArray(config.categories) && config.categories.length
      ? config.categories.map((c) => String(c).toLowerCase().trim())
      : [...DEFAULT_CONFIG.categories];

    this.config = {
      ...DEFAULT_CONFIG,
      ...config,
      categories: mergedCategories
    };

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

    [...this.listeners].forEach((listener) => {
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
    if (!category) return this.getAllPrices();
    const target = String(category).toLowerCase().trim();
    return this.getAllPrices().filter((item) => item.category === target);
  }

  getPrice(id) {
    return this.prices.get(String(id)) || null;
  }

  getHistory(limit = 100) {
    return this.history.slice(0, Math.max(0, Number(limit) || 0));
  }

  getStatus() {
    const lastUpdated = this.getAllPrices().reduce((latest, item) => {
      if (!item.updatedAt) return latest;
      return !latest || item.updatedAt > latest ? item.updatedAt : latest;
    }, null);

    return {
      running: this.running,
      busy: this.busy,
      totalProducts: this.prices.size,
      lastDailyDate: this.lastDailyDate,
      lastUpdated
    };
  }

  validateItem(item) {
    if (!item || typeof item !== "object") {
      throw new Error("Invalid market item");
    }

    const id = String(item.id || "").trim();
    const category = String(item.category || "").toLowerCase().trim();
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
      previousPrice: item.previousPrice ?? null,
      priceChange: item.priceChange || "new",
      priceDifference: item.priceDifference ?? null,
      priceChangePercent: item.priceChangePercent ?? null,
      currency: String(item.currency || "BDT").toUpperCase(),
      unit: String(item.unit || "kg"),
      country: String(item.country || ""),
      region: String(item.region || ""),
      market: String(item.market || ""),
      seller: String(item.seller || ""),
      source: String(item.source || ""),
      updatedAt: item.updatedAt || new Date().toISOString(),
      checkedAt: item.checkedAt || null,
      verified: item.verified === true,
      stock: Number.isFinite(Number(item.stock)) ? Number(item.stock) : null
    };
  }

  async fetchCategory(category) {
    if (!this.config.apiBase) {
      throw new Error("Market API URL is not configured");
    }

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), this.config.timeoutMs);

    try {
      const base = String(this.config.apiBase).replace(/\/+$/, "");
      const url = new URL(`${base}/market/prices`);
      url.searchParams.set("category", category);

      const response = await fetch(url.toString(), {
        method: "GET",
        headers: { Accept: "application/json" },
        signal: controller.signal,
        cache: "no-store"
      });

      if (!response.ok) {
        throw new Error(`API error ${response.status} for ${category}`);
      }

      const result = await response.json();
      if (!result || !Array.isArray(result.items)) {
        throw new Error("Invalid API response: items array required");
      }

      return result.items
        .map((item) => {
          try {
            return this.validateItem({ ...item, category });
          } catch (_) {
            return null;
          }
        })
        .filter(Boolean);
    } finally {
      clearTimeout(timeout);
    }
  }

  comparePrice(oldItem, newItem) {
    if (!oldItem) {
      return { change: "new", difference: null, percentage: null };
    }
    if (oldItem.currency !== newItem.currency || oldItem.unit !== newItem.unit) {
      return { change: "incomparable", difference: null, percentage: null };
    }
    const difference = newItem.price - oldItem.price;
    const percentage =
      oldItem.price === 0 ? null : Number(((difference / oldItem.price) * 100).toFixed(2));

    return {
      change: difference > 0 ? "increased" : difference < 0 ? "decreased" : "unchanged",
      difference,
      percentage
    };
  }

  applyItems(category, items = []) {
    const normalizedCat = String(category || "").toLowerCase().trim();
    const changes = [];
    const nowIso = new Date().toISOString();

    for (const raw of items) {
      const item = this.validateItem({ ...raw, category: normalizedCat });
      const previous = this.prices.get(item.id);
      const comparison = this.comparePrice(previous, item);

      const updated = {
        ...item,
        previousPrice: previous?.price ?? null,
        priceChange: comparison.change,
        priceDifference: comparison.difference,
        priceChangePercent: comparison.percentage,
        checkedAt: nowIso
      };

      this.prices.set(item.id, updated);

      if (
        !previous ||
        previous.price !== item.price ||
        previous.currency !== item.currency ||
        previous.unit !== item.unit
      ) {
        const changeRecord = {
          id: item.id,
          name: item.name,
          nameBn: item.nameBn,
          category: item.category,
          oldPrice: previous?.price ?? null,
          newPrice: item.price,
          currency: item.currency,
          unit: item.unit,
          change: comparison.change,
          difference: comparison.difference,
          percentage: comparison.percentage,
          timestamp: nowIso
        };
        changes.push(changeRecord);
        this.history.unshift(changeRecord);
      }
    }

    this.history = this.history.slice(0, 1000);
    this.saveCache();

    this.emit("category-updated", {
      category: normalizedCat,
      count: items.length,
      changes
    });

    return { category: normalizedCat, count: items.length, changes };
  }

  async updateCategory(category) {
    const items = await this.fetchCategory(category);
    return this.applyItems(category, items);
  }

  async updateAll() {
    if (this.busy) {
      return { success: false, reason: "update-already-running" };
    }

    this.busy = true;
    this.emit("update-started");

    const results = [];
    const errors = [];

    try {
      for (const category of this.config.categories) {
        try {
          results.push(await this.updateCategory(category));
        } catch (error) {
          const message = error?.message || String(error);
          errors.push({ category, message });
          this.emit("category-error", { category, message });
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
      return { success: true, skipped: true, reason: "already-updated-today" };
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
    next.setHours(this.config.dailyHour, this.config.dailyMinute, 0, 0);
    if (next <= now) next.setDate(next.getDate() + 1);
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

    this.emit("daily-scheduled", { nextUpdate: next.toISOString() });
  }

  start() {
    if (this.running) return this.getStatus();
    this.running = true;

    if (this.config.apiBase) {
      this.updateAll().catch(() => {});
      this.liveTimer = setInterval(() => {
        this.updateAll().catch(() => {});
      }, this.config.liveIntervalMs);
    }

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
          history: this.history.slice(0, 1000),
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
      const saved = JSON.parse(localStorage.getItem(this.config.storageKey) || "{}");

      if (Array.isArray(saved.prices)) {
        saved.prices.forEach((item) => {
          try {
            const valid = this.validateItem(item);
            this.prices.set(valid.id, valid);
          } catch (_) {}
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

function createAynaLiveDailyMarketEngine(config = {}) {
  return new AynaLiveDailyMarketEngine(config);
}

if (typeof window !== "undefined") {
  window.AynaLiveDailyMarketEngine = AynaLiveDailyMarketEngine;
  window.createAynaLiveDailyMarketEngine = createAynaLiveDailyMarketEngine;
}
// ES module হিসেবে ব্যবহার করলে: export { AynaLiveDailyMarketEngine, createAynaLiveDailyMarketEngine }; export default createAynaLiveDailyMarketEngine;