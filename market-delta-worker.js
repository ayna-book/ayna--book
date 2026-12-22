// market-delta-worker.js — Incremental market catalog sync & offline search helpers

export function createDeltaIndex(existingItems = []) {
  const index = new Map();
  for (const item of existingItems) {
    if (!item?.id) continue;
    index.set(String(item.id), item);
  }
  return index;
}

export function applyMarketDelta(index, updates = [], tombstones = []) {
  let upserted = 0;
  let removed = 0;
  let ignoredStale = 0;

  for (const raw of updates) {
    const id = String(raw.id);
    const current = index.get(id);
    const incomingTs = Number(raw.updatedAt ?? 0);
    const currentTs = Number(current?.updatedAt ?? 0);

    if (!current || incomingTs >= currentTs) {
      index.set(id, {
        ...current,
        ...raw,
        id,
        category: raw.category || current?.category || "General",
        updatedAt: incomingTs || Date.now()
      });
      upserted += 1;
    } else {
      ignoredStale += 1;
    }
  }

  for (const rawId of tombstones) {
    const id = String(rawId);
    if (index.delete(id)) removed += 1;
  }

  return {
    items: Array.from(index.values()),
    summary: {
      total: index.size,
      upserted,
      removed,
      ignoredStale
    }
  };
}

export function searchMarketCatalog(items, { query = "", category = "ALL", limit = 50 } = {}) {
  const q = String(query).trim().toLowerCase();
  const cat = String(category).trim().toLowerCase();

  const out = [];
  for (const item of items) {
    if (cat !== "all" && String(item.category || "").toLowerCase() !== cat) continue;
    if (q) {
      const hay = `${item.name || ""} ${item.category || ""} ${item.unit || ""}`.toLowerCase();
      if (!hay.includes(q)) continue;
    }
    out.push(item);
    if (out.length >= limit) break;
  }
  return out;
}