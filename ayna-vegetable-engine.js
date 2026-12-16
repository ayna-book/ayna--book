
/* =========================================================
   AYNA BOOK — GLOBAL VEGETABLE MARKET ENGINE
   File: ayna-vegetable-engine.js
   Version: 1.0.0

   Features:
   - Global vegetable catalog
   - Vegetable search
   - Country and region filters
   - Seasonal vegetable information
   - Price and stock management
   - Shopping cart
   - Freshness information
   - Backend API synchronization

   Note:
   Prices are supplied by sellers/API, not invented.
========================================================= */

const DEFAULT_CONFIG = {
  currency: "BDT",
  country: "Bangladesh",
  apiBaseUrl: ""
};

export function createAynaVegetableEngine(options = {}) {
  const config = { ...DEFAULT_CONFIG, ...options };

  const vegetables = new Map();
  const cart = new Map();
  const listeners = new Map();

  function emit(event, data = {}) {
    (listeners.get(event) || []).forEach(callback => {
      try {
        callback(data);
      } catch (error) {
        console.error("AYNA Vegetable Event:", error);
      }
    });
  }

  function on(event, callback) {
    if (typeof callback !== "function") {
      throw new TypeError("Callback required.");
    }

    if (!listeners.has(event)) {
      listeners.set(event, new Set());
    }

    listeners.get(event).add(callback);

    return () => listeners.get(event)?.delete(callback);
  }

  function validateVegetable(item) {
    if (!item || !item.id || !item.name) {
      throw new Error("Vegetable ID and name are required.");
    }

    const price = Number(item.price);
    const stock = Number(item.stock);

    if (!Number.isFinite(price) || price < 0) {
      throw new Error("Invalid vegetable price.");
    }

    if (!Number.isFinite(stock) || stock < 0) {
      throw new Error("Invalid vegetable stock.");
    }

    return {
      id: String(item.id),
      name: String(item.name),
      nameBn: String(item.nameBn || item.name),
      price,
      currency: item.currency || config.currency,
      country: item.country || config.country,
      region: item.region || "",
      category: item.category || "vegetable",
      unit: item.unit || "kg",
      stock,
      imageUrl: item.imageUrl || "",
      season: item.season || "all-season",
      freshness: item.freshness || "not-verified",
      organic: item.organic === true,
      sellerId: item.sellerId || "",
      updatedAt: item.updatedAt || new Date().toISOString(),
      active: item.active !== false
    };
  }

  function addVegetable(item) {
    const vegetable = validateVegetable(item);
    vegetables.set(vegetable.id, vegetable);

    emit("vegetable-added", { ...vegetable });

    return { ...vegetable };
  }

  function updateVegetable(id, changes = {}) {
    const old = vegetables.get(String(id));

    if (!old) {
      throw new Error("Vegetable not found.");
    }

    const updated = validateVegetable({
      ...old,
      ...changes,
      id: old.id,
      updatedAt: new Date().toISOString()
    });

    vegetables.set(updated.id, updated);
    emit("vegetable-updated", { ...updated });

    return { ...updated };
  }

  function removeVegetable(id) {
    const key = String(id);
    const removed = vegetables.delete(key);
    cart.delete(key);

    if (removed) {
      emit("vegetable-removed", { id: key });
    }

    return removed;
  }

  function getVegetables(filters = {}) {
    let result = [...vegetables.values()];

    if (filters.country) {
      result = result.filter(
        item => item.country.toLowerCase() ===
          String(filters.country).toLowerCase()
      );
    }

    if (filters.region) {
      result = result.filter(
        item => item.region.toLowerCase().includes(
          String(filters.region).toLowerCase()
        )
      );
    }

    if (filters.season) {
      result = result.filter(
        item => item.season === filters.season
      );
    }

    if (filters.organic !== undefined) {
      result = result.filter(
        item => item.organic === Boolean(filters.organic)
      );
    }

    if (filters.search) {
      const q = String(filters.search).toLowerCase();

      result = result.filter(item =>
        item.name.toLowerCase().includes(q) ||
        item.nameBn.toLowerCase().includes(q) ||
        item.country.toLowerCase().includes(q) ||
        item.region.toLowerCase().includes(q)
      );
    }

    if (filters.maxPrice !== undefined) {
      result = result.filter(
        item => item.price <= Number(filters.maxPrice)
      );
    }

    if (filters.inStock) {
      result = result.filter(item => item.stock > 0);
    }

    return result.map(item => ({ ...item }));
  }

  function addToCart(id, quantity = 1) {
    const key = String(id);
    const item = vegetables.get(key);
    const amount = Number(quantity);

    if (!item || !item.active) {
      throw new Error("সবজিটি বর্তমানে পাওয়া যাচ্ছে না।");
    }

    if (!Number.isInteger(amount) || amount <= 0) {
      throw new Error("সঠিক পরিমাণ দিন।");
    }

    const current = cart.get(key)?.quantity || 0;
    const next = current + amount;

    if (next > item.stock) {
      throw new Error("পর্যাপ্ত সবজি স্টকে নেই।");
    }

    cart.set(key, { id: key, quantity: next });

    emit("cart-updated", getCart());

    return getCart();
  }

  function updateCartQuantity(id, quantity) {
    const key = String(id);
    const item = vegetables.get(key);
    const amount = Number(quantity);

    if (!item || !Number.isInteger(amount) || amount < 0) {
      throw new Error("সঠিক পণ্য বা পরিমাণ দিন।");
    }

    if (amount === 0) {
      cart.delete(key);
    } else {
      if (amount > item.stock) {
        throw new Error("স্টকে পর্যাপ্ত সবজি নেই।");
      }

      cart.set(key, { id: key, quantity: amount });
    }

    emit("cart-updated", getCart());

    return getCart();
  }

  function getCart() {
    const items = [];

    for (const [id, entry] of cart) {
      const vegetable = vegetables.get(id);
      if (!vegetable) continue;

      items.push({
        ...vegetable,
        quantity: entry.quantity,
        subtotal: Number(
          (vegetable.price * entry.quantity).toFixed(2)
        )
      });
    }

    const total = items.reduce(
      (sum, item) => sum + item.subtotal,
      0
    );

    return {
      items,
      itemCount: items.reduce(
        (sum, item) => sum + item.quantity,
        0
      ),
      total: Number(total.toFixed(2)),
      currency: config.currency
    };
  }

  function clearCart() {
    cart.clear();
    emit("cart-updated", getCart());
  }

  async function syncFromServer() {
    if (!config.apiBaseUrl) {
      throw new Error("Vegetable API server is not configured.");
    }

    const url = new URL(
      "/market/vegetables",
      config.apiBaseUrl
    );

    const response = await fetch(url, {
      headers: { Accept: "application/json" }
    });

    if (!response.ok) {
      throw new Error(`Server error: ${response.status}`);
    }

    const data = await response.json();

    if (!Array.isArray(data.vegetables)) {
      throw new Error("Invalid vegetable catalog.");
    }

    data.vegetables.forEach(addVegetable);

    emit("catalog-synced", {
      count: data.vegetables.length
    });

    return getVegetables();
  }

  function getDashboard() {
    return {
      engine: "AYNA Global Vegetable Market",
      version: "1.0.0",
      country: config.country,
      currency: config.currency,
      vegetableCount: vegetables.size,
      cart: getCart(),
      features: {
        search: true,
        countryFilter: true,
        seasonalFilter: true,
        stockManagement: true,
        shoppingCart: true,
        liveMarketPrices: Boolean(config.apiBaseUrl)
      }
    };
  }

  return Object.freeze({
    on,
    addVegetable,
    updateVegetable,
    removeVegetable,
    getVegetables,
    addToCart,
    updateCartQuantity,
    getCart,
    clearCart,
    syncFromServer,
    getDashboard
  });
}

export default createAynaVegetableEngine;
