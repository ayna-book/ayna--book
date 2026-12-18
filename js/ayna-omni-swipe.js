export const AYNA_ALL_ROUTES = [
  { key: "home", href: "./index.html", label: "হোম" },
  { key: "text", href: "./index.html#page=text", label: "লেখা পোস্ট" },
  { key: "media", href: "./posts.html", label: "পোস্ট ও ফাইল" },
  { key: "videos", href: "./videos.html", label: "ভিডিও" },
  { key: "tv", href: "./radio-tv.html", label: "রেডিও ও ৩০০ টিভি" },
  { key: "markets", href: "./markets.html", label: "৪ বাজার" },
  { key: "news", href: "./index.html#page=news", label: "ভাইরাল সংবাদ" },
  { key: "marketplace", href: "./marketplace/marketplace.html", label: "মার্কেটপ্লেস" },
  { key: "admin", href: "./admin/admin.html", label: "অ্যাডমিন" }
];

function resolvePrefix() {
  const segs = window.location.pathname.split("/").filter(Boolean);
  const lastFolder = segs.length >= 2 ? segs[segs.length - 2] : "";
  return ["marketplace", "admin"].includes(lastFolder) ? "../" : "./";
}

function currentRouteIndex() {
  const path = (window.location.pathname.split("/").pop() || "index.html").toLowerCase();
  const full = `${path}${window.location.hash || ""}`.toLowerCase();
  const exact = AYNA_ALL_ROUTES.findIndex((r) =>
    full.endsWith(r.href.replace("./", "").toLowerCase())
  );
  if (exact >= 0) return exact;
  const byFile = AYNA_ALL_ROUTES.findIndex((r) => r.href.toLowerCase().includes(path));
  return byFile >= 0 ? byFile : 0;
}

function getVerticalSections() {
  return Array.from(
    document.querySelectorAll(
      "[data-swipe-section], main > section, main > .panel-3d, main > .ayna-panel, main > .ayna-card"
    )
  ).filter((el) => el.offsetParent !== null && el.getBoundingClientRect().height > 40);
}

function stepSection(dir) {
  const sections = getVerticalSections();
  if (sections.length < 2) return false;

  const y = window.scrollY;
  const currentIdx = sections.findIndex((sec) => {
    const top = sec.offsetTop - 90;
    const bot = top + sec.offsetHeight;
    return y >= top && y < bot;
  });

  const active = currentIdx >= 0 ? currentIdx : 0;
  const targetIdx = active + dir;
  if (targetIdx < 0 || targetIdx >= sections.length) return false;

  sections[targetIdx].scrollIntoView({ behavior: "smooth", block: "start" });
  return true;
}

export function navigateOmniRoute(delta, onHashRoute = null) {
  const idx = currentRouteIndex();
  const next =
    AYNA_ALL_ROUTES[(idx + delta + AYNA_ALL_ROUTES.length) % AYNA_ALL_ROUTES.length];
  const here = (window.location.pathname.split("/").pop() || "index.html").toLowerCase();
  const prefix = resolvePrefix();
  const targetHref = next.href.replace("./", prefix);

  if (
    next.href.startsWith("./index.html#") &&
    here === "index.html" &&
    prefix === "./" &&
    typeof onHashRoute === "function"
  ) {
    const hashKey = next.href.split("#page=")[1];
    window.location.hash = `page=${hashKey}`;
    onHashRoute(hashKey);
    window.scrollTo({ top: 0, behavior: "smooth" });
    return;
  }
  window.location.href = targetHref;
}

export function initOmniSwipe({
  onHashRoute = null,
  horizontalThreshold = 70,
  verticalThreshold = 85
} = {}) {
  let sx = 0;
  let sy = 0;
  let lockedIgnore = false;

  const isIgnoredTarget = (target) => {
    if (!(target instanceof Element)) return false;
    return Boolean(
      target.closest(
        "input, textarea, select, [contenteditable='true'], pre, code, .ayna-drawer, .tv-grid, .tv-directory-grid"
      )
    );
  };

  document.addEventListener(
    "touchstart",
    (e) => {
      if (!e.touches?.length) return;
      lockedIgnore = isIgnoredTarget(e.target);
      sx = e.touches[0].clientX;
      sy = e.touches[0].clientY;
    },
    { passive: true }
  );

  document.addEventListener(
    "touchend",
    (e) => {
      if (lockedIgnore || !e.changedTouches?.length) return;
      const dx = e.changedTouches[0].clientX - sx;
      const dy = e.changedTouches[0].clientY - sy;
      const absX = Math.abs(dx);
      const absY = Math.abs(dy);

      if (absX >= horizontalThreshold && absX > absY * 1.35) {
        navigateOmniRoute(dx < 0 ? 1 : -1, onHashRoute);
        return;
      }

      if (absY >= verticalThreshold && absY > absX * 1.35) {
        if (dy < 0) {
          const moved = stepSection(1);
          if (!moved) navigateOmniRoute(1, onHashRoute);
        } else {
          const moved = stepSection(-1);
          if (!moved) navigateOmniRoute(-1, onHashRoute);
        }
      }
    },
    { passive: true }
  );
}