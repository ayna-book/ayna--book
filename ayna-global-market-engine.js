
/* =========================================================
   AYNA BOOK — GLOBAL GROCERY & COSMETICS MARKET ENGINE
   File: ayna-global-market-engine.js
   Version: 1.0.0

   Features:
   - Global grocery catalog
   - Cosmetics catalog
   - Product search and filters
   - Country and currency
   - Shopping cart
   - Quantity management
   - Price calculation
   - Stock management
   - Backend API integration
========================================================= */

const DEFAULT_CONFIG = {
  apiBaseUrl: "",
  currency: "BDT",
  country: "Bangladesh"
};

export function createAynaGlobalMarketEngine(options = {}) {
  const config = { ...DEFAULT_CONFIG, ...options };

  const products = new Map();
  const cart = new Map();
  const listeners = new Map();

  function emit(event, data = {}) {
    (listeners.get(event) || []).forEach(callback => {
      try {
        callback(data);
      } catch (error) {
        console.error("AYNA Market Event:", error);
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

  function validateProduct(product) {
    if (!product || !product.id || !product.name) {
      throw new Error("Product ID and name are required.");
    }

    const price = Number(product.price);

    if (!Number.isFinite(price) || price < 0) {
      throw new Error("Invalid product price.");
    }

    const category = String(product.category || "").toLowerCase();

    if (!["grocery", "cosmetics"].includes(category)) {
      throw new Error("Category must be grocery or cosmetics.");
    }

    return {
      id: String(product.id),
      name: String(product.name),
      category,
      price,
      currency: product.currency || config.currency,
      country: product.country || config.country,
      brand: product.brand || "",
      description: product.description || "",
      imageUrl: product.imageUrl || "",
      stock: Math.max(0, Number(product.stock || 0)),
      unit: product.unit || "piece",
      active: product.active !== false
    };
  }

  function addProduct(productInput) {
    const product = validateProduct(productInput);

    products.set(product.id, product);

    emit("product-added", product);

    return { ...product };
  }

  function removeProduct(productId) {
    const removed = products.delete(String(productId));

    if (removed) {
      cart.delete(String(productId));
      emit("product-removed", { productId });
    }

    return removed;
  }

  function getProducts(filters = {}) {
    let result = [...products.values()];

    if (filters.category) {
      result = result.filter(
        item => item.category === filters.category
      );
    }

    if (filters.country) {
      result = result.filter(
        item => item.country.toLowerCase() ===
          String(filters.country).toLowerCase()
      );
    }

    if (filters.search) {
      const query = String(filters.search).toLowerCase();

      result = result.filter(item =>
        item.name.toLowerCase().includes(query) ||
        item.brand.toLowerCase().includes(query) ||
        item.description.toLowerCase().includes(query)
      );
    }

    if (filters.maxPrice !== undefined) {
      result = result.filter(
        item => item.price <= Number(filters.maxPrice)
      );
    }

    return result.map(item => ({ ...item }));
  }

  function addToCart(productId, quantity = 1) {
    const id = String(productId);
    const product = products.get(id);
    const amount = Number(quantity);

    if (!product || !product.active) {
      throw new Error("Product not available.");
    }

    if (!Number.isInteger(amount) || amount < 1) {
      throw new Error("Invalid quantity.");
    }

    const current = cart.get(id)?.quantity || 0;
    const totalQuantity = current + amount;

    if (totalQuantity > product.stock) {
      throw new Error("পর্যাপ্ত পণ্য স্টকে নেই।");
    }

    cart.set(id, {
      productId: id,
      quantity: totalQuantity
    });

    emit("cart-updated", getCart());

    return getCart();
  }

  function updateQuantity(productId, quantity) {
    const id = String(productId);
    const product = products.get(id);
    const amount = Number(quantity);

    if (!product || !Number.isInteger(amount) || amount < 0) {
      throw new Error("Invalid product or quantity.");
    }

    if (amount === 0) {
      cart.delete(id);
    } else {
      if (amount > product.stock) {
        throw new Error("স্টকে পর্যাপ্ত পণ্য নেই।");
      }

      cart.set(id, {
        productId: id,
        quantity: amount
      });
    }

    emit("cart-updated", getCart());

    return getCart();
  }

  function getCart() {
    const items = [];

    for (const [id, entry] of cart) {
      const product = products.get(id);
      if (!product) continue;

      items.push({
        ...product,
        quantity: entry.quantity,
        subtotal: Number(
          (product.price * entry.quantity).toFixed(2)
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

  async function syncProducts() {
    if (!config.apiBaseUrl) {
      throw new Error("Market API server is not configured.");
    }

    const response = await fetch(
      new URL("/market/products", config.apiBaseUrl),
      {
        headers: { Accept: "application/json" }
      }
    );

    if (!response.ok) {
      throw new Error("Product synchronization failed.");
    }

    const data = await response.json();

    if (!Array.isArray(data.products)) {
      throw new Error("Invalid product catalog.");
    }

    data.products.forEach(addProduct);

    emit("products-synced", {
      count: data.products.length
    });

    return getProducts();
  }

  function getDashboard() {
    return {
      engine: "AYNA Global Market",
      version: "1.0.0",
      country: config.country,
      currency: config.currency,
      products: products.size,
      cart: getCart(),
      categories: ["grocery", "cosmetics"]
    };
  }

  return Object.freeze({
    on,
    addProduct,
    removeProduct,
    getProducts,
    addToCart,
    updateQuantity,
    getCart,
    clearCart,
    syncProducts,
    getDashboard
  });
}

export default createAynaGlobalMarketEngine;
