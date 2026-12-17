export async function shareAynaContent({ title = "AYNA BOOK", text = "", url = window.location.href }) {
  if (typeof navigator.share === "function") {
    try {
      await navigator.share({ title, text, url });
      return { ok: true, method: "native-share" };
    } catch (err) {
      if (err?.name === "AbortError") {
        return { ok: false, method: "cancelled" };
      }
    }
  }

  const combined = `${title}\n${text}\n${url}`.trim();
  try {
    await navigator.clipboard?.writeText(combined);
    return { ok: true, method: "clipboard" };
  } catch (_) {
    return { ok: false, method: "unsupported" };
  }
}

// দ্রুত QR-স্টাইল ম্যাট্রিক্স/ক্যানভাস রেন্ডারার (বাহ্যিক লাইব্রেরি ছাড়াই কাজ করে)
export function renderAynaIdentityQR(canvasEl, payloadText = "AYNA-BOOK-ID") {
  if (!canvasEl || !canvasEl.getContext) return false;
  const ctx = canvasEl.getContext("2d");
  const size = canvasEl.width || 200;
  canvasEl.height = size;

  const cells = 21;
  const pad = 12;
  const cellSize = Math.floor((size - pad * 2) / cells);

  ctx.fillStyle = "#050505";
  ctx.fillRect(0, 0, size, size);

  ctx.strokeStyle = "#FFD700";
  ctx.lineWidth = 2;
  ctx.strokeRect(2, 2, size - 4, size - 4);

  // ডিটারমিনিস্টিক হ্যাশ থেকে ম্যাট্রিক্স তৈরি
  let hash = 2166136261;
  for (let i = 0; i < payloadText.length; i += 1) {
    hash ^= payloadText.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }

  function isFinderCell(r, c) {
    const inTopLeft = r < 7 && c < 7;
    const inTopRight = r < 7 && c >= cells - 7;
    const inBottomLeft = r >= cells - 7 && c < 7;
    if (!inTopLeft && !inTopRight && !inBottomLeft) return false;

    const lr = inTopRight ? r : inBottomLeft ? r - (cells - 7) : r;
    const lc = inTopRight ? c - (cells - 7) : inBottomLeft ? c : c;
    const onBorder = lr === 0 || lr === 6 || lc === 0 || lc === 6;
    const inCenter = lr >= 2 && lr <= 4 && lc >= 2 && lc <= 4;
    return onBorder || inCenter;
  }

  for (let r = 0; r < cells; r += 1) {
    for (let c = 0; c < cells; c += 1) {
      let dark = false;
      if (isFinderCell(r, c)) {
        dark = true;
      } else {
        const mix = (hash ^ (r * 73856093) ^ (c * 19349663)) >>> 0;
        dark = (mix % 3) === 0;
      }
      if (dark) {
        ctx.fillStyle = (r + c) % 5 === 0 ? "#00D9FF" : "#FFD700";
        ctx.fillRect(pad + c * cellSize, pad + r * cellSize, cellSize - 1, cellSize - 1);
      }
    }
  }
  return true;
}