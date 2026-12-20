export function parseMarketCsv(csvText = "") {
  const lines = csvText
    .split(/\r?\n/)
    .map(l => l.trim())
    .filter(Boolean);
  if (lines.length < 2) return [];

  const headers = lines[0].split(",").map(h => h.trim().toLowerCase());
  const idxName = headers.indexOf("name");
  const idxCat = headers.indexOf("category");
  const idxPrice = headers.indexOf("price");
  const idxUnit = headers.indexOf("unit");
  const idxRegion = headers.indexOf("region");

  return lines.slice(1).map((line, i) => {
    const cols = line.split(",").map(c => c.trim());
    return {
      id: `csv_${i + 1}`,
      name: cols[idxName] || `Item ${i + 1}`,
      category: cols[idxCat] || "General",
      price: cols[idxPrice] || "",
      unit: cols[idxUnit] || "unit",
      region: cols[idxRegion] || "Local",
      sourceType: "user_csv_import"
    };
  });
}

export async function importMarketFile(file) {
  const text = await file.text();
  if (file.name.toLowerCase().endsWith(".json")) {
    const parsed = JSON.parse(text);
    const items = Array.isArray(parsed) ? parsed : (parsed.items || []);
    return items.map((item, i) => ({
      id: item.id || `json_${i + 1}`,
      name: item.name || `Item ${i + 1}`,
      category: item.category || "General",
      price: item.price ?? "",
      unit: item.unit || "unit",
      region: item.region || "Local",
      sourceType: "user_json_import"
    }));
  }
  return parseMarketCsv(text);
}