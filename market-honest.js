function esc(s) {
  return String(s ?? "").replace(/[&<>"']/g, (c) => (
    { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]
  ));
}

export async function loadVerifiedMarket() {
  const meta = document.getElementById("marketMeta");
  const grid = document.getElementById("marketGrid");
  if (!meta || !grid) return;

  meta.textContent = "যাচাইকৃত মূল্যতালিকা লোড হচ্ছে...";
  try {
    const res = await fetch("./products.json", { cache: "no-store" });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    const items = Array.isArray(data?.items) ? data.items : (Array.isArray(data) ? data : []);
    const updatedAt = data?.updatedAt || "তারিখ উল্লেখ নেই";
    const source = data?.source || "products.json (manual/verified)";

    if (!items.length) {
      meta.textContent = "আজকের যাচাইকৃত বাজার মূল্য পাওয়া যায়নি।";
      grid.innerHTML = `<div class="card muted">products.json খালি আছে। অ্যাডমিন বা API থেকে তথ্য দিন।</div>`;
      return;
    }

    meta.textContent = `মোট পণ্য: ${items.length} | সোর্স: ${source} | আপডেট: ${updatedAt}`;
    grid.innerHTML = items.map((m) => `
      <div class="card">
        <strong>${esc(m.name || "নাম নেই")}</strong>
        <div class="muted">${esc(m.category || "সাধারণ")} • ${esc(m.price || "মূল্য নেই")}</div>
      </div>
    `).join("");
  } catch (err) {
    meta.textContent = "লাইভ/যাচাইকৃত বাজার মূল্য লোড হয়নি।";
    grid.innerHTML = `<div class="card muted">সোর্স ত্রুটি: ${esc(err.message)}। কোনো বানোয়াট দাম দেখানো হচ্ছে না।</div>`;
  }
}

window.addEventListener("DOMContentLoaded", () => {
  setTimeout(loadVerifiedMarket, 300);
  document.getElementById("loadBulkMarketBtn")?.addEventListener("click", loadVerifiedMarket);
});