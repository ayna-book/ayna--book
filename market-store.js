export async function loadMarketCatalog({ jsonUrl = "", localItems = [] } = {}) {
  if (jsonUrl) {
    const res = await fetch(jsonUrl, { cache: "no-store" });
    if (!res.ok) throw new Error(`Market feed error: ${res.status}`);
    const data = await res.json();
    return Array.isArray(data.items) ? data.items : [];
  }
  return localItems.map((item, idx) => ({
    id: item.id ?? `local_${idx + 1}`,
    name: item.name,
    category: item.category || "Uncategorized",
    priceText: item.priceText || "No live feed connected",
    updatedAt: item.updatedAt || null,
    verified: Boolean(item.verified)
  }));
}