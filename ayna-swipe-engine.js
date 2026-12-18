const SWIPE_CONFIG = Object.freeze({
  minHorizontalDistance: 60,
  minVerticalDistance: 85,
  maxOffAxisRatio: 0.65,
  maxSwipeDurationMs: 900,
  cooldownMs: 280,
  scrollStepPx: 320,
  autoInit: false
});

class AynaSwipeEngine {
  constructor(options = {}) {
    this.options = { ...SWIPE_CONFIG, ...options };
    this.target =
      options.target ||
      document.getElementById("swipeTrack") ||
      document.getElementById("pageViewport") ||
      document.body;
    this.startX = 0;
    this.startY = 0;
    this.startTime = 0;
    this.isTracking = false;
    this.pointerId = null;
    this.lastSwipeAt = 0;
    this.indicatorEl = null;
    this._badgeTimer = null;
    this._mounted = false;

    this._onTouchStart = this._onTouchStart.bind(this);
    this._onTouchMove = this._onTouchMove.bind(this);
    this._onTouchEnd = this._onTouchEnd.bind(this);
    this._onPointerDown = this._onPointerDown.bind(this);
    this._onPointerUp = this._onPointerUp.bind(this);
  }

  _shouldIgnoreTarget(el) {
    if (!el || typeof el.closest !== "function") return false;
    return Boolean(
      el.closest(
        "input, textarea, select, button, a, video, audio, [contenteditable='true'], [data-no-swipe], .no-swipe, .tv-list, .drawer, .story-strip"
      )
    );
  }

  _ensureIndicator() {
    if (this.indicatorEl) return this.indicatorEl;
    const badge = document.createElement("div");
    badge.id = "aynaSwipeBadge";
    badge.setAttribute("aria-hidden", "true");
    Object.assign(badge.style, {
      position: "fixed",
      top: "74px",
      left: "50%",
      transform: "translateX(-50%) translateY(-8px)",
      backgroundColor: "#000000",
      color: "#FFD700",
      border: "1px solid #FFD700",
      borderRadius: "999px",
      padding: "6px 14px",
      fontSize: "0.82rem",
      fontWeight: "800",
      letterSpacing: "0.4px",
      zIndex: "990",
      pointerEvents: "none",
      opacity: "0",
      transition: "opacity 0.16s ease, transform 0.16s ease"
    });
    document.body.appendChild(badge);
    this.indicatorEl = badge;
    return badge;
  }

  _showBadge(label) {
    const badge = this._ensureIndicator();
    badge.textContent = label;
    badge.style.opacity = "1";
    badge.style.transform = "translateX(-50%) translateY(0)";
    clearTimeout(this._badgeTimer);
    this._badgeTimer = setTimeout(() => {
      badge.style.opacity = "0";
      badge.style.transform = "translateX(-50%) translateY(-8px)";
    }, 600);
  }

  _emitSwipe(direction, meta = {}) {
    const now = Date.now();
    if (now - this.lastSwipeAt < this.options.cooldownMs) return;
    this.lastSwipeAt = now;

    const detail = { direction, ...meta, timestamp: now };
    document.dispatchEvent(new CustomEvent("ayna:swipe", { detail }));
    document.dispatchEvent(
      new CustomEvent(`ayna:swipe${direction.charAt(0).toUpperCase()}${direction.slice(1)}`, { detail })
    );

    if (window.AYNA_FIREBASE_BRIDGE && typeof window.AYNA_FIREBASE_BRIDGE.emit === "function") {
      try {
        window.AYNA_FIREBASE_BRIDGE.emit("swipe", detail);
      } catch (_) {}
    }

    this._handleDefaultAction(direction, detail);
  }

  _isHorizontalSnapTrack() {
    if (!this.target) return false;
    const cs = getComputedStyle(this.target);
    return (cs.overflowX === "auto" || cs.overflowX === "scroll") && this.target.scrollWidth > this.target.clientWidth + 16;
  }

  _handleDefaultAction(direction, detail) {
    const app = window.aynaApp;
    const hasSnap = this._isHorizontalSnapTrack();

    if (direction === "left") {
      if (!hasSnap) {
        if (app && typeof app.nextPage === "function") app.nextPage();
        else document.getElementById("nextPage")?.click();
      }
      this._showBadge("◀ পরের পেজ");
    } else if (direction === "right") {
      if (!hasSnap) {
        if (app && typeof app.prevPage === "function") app.prevPage();
        else document.getElementById("previousPage")?.click();
      }
      this._showBadge("▶ আগের পেজ");
    } else if (direction === "up") {
      this._showBadge("▲ নিচে");
    } else if (direction === "down") {
      if (window.scrollY <= 10 && Math.abs(detail.deltaY || 0) >= 130) {
        window.scrollTo({ top: 0, left: 0, behavior: "smooth" });
        this._showBadge("▼ শীর্ষে ফেরা");
      } else {
        this._showBadge("▼ উপরে");
      }
    }
  }

  _beginGesture(x, y, targetEl) {
    if (this._shouldIgnoreTarget(targetEl)) {
      this.isTracking = false;
      return;
    }
    this.startX = x;
    this.startY = y;
    this.startTime = Date.now();
    this.isTracking = true;
  }

  _finishGesture(endX, endY) {
    if (!this.isTracking) return;
    this.isTracking = false;

    const elapsed = Date.now() - this.startTime;
    if (elapsed > this.options.maxSwipeDurationMs) return;

    const deltaX = endX - this.startX;
    const deltaY = endY - this.startY;
    const absX = Math.abs(deltaX);
    const absY = Math.abs(deltaY);

    if (absX >= this.options.minHorizontalDistance && absY <= absX * this.options.maxOffAxisRatio) {
      this._emitSwipe(deltaX < 0 ? "left" : "right", { deltaX, deltaY, durationMs: elapsed });
      return;
    }

    if (absY >= this.options.minVerticalDistance && absX <= absY * this.options.maxOffAxisRatio) {
      this._emitSwipe(deltaY < 0 ? "up" : "down", { deltaX, deltaY, durationMs: elapsed });
    }
  }

  _onTouchStart(e) {
    if (!e.touches || e.touches.length !== 1) return;
    const t = e.touches[0];
    this._beginGesture(t.clientX, t.clientY, e.target);
  }

  _onTouchMove() {}

  _onTouchEnd(e) {
    if (!this.isTracking) return;
    const t = e.changedTouches && e.changedTouches[0];
    this.isTracking = false;
    if (t) this._finishGesture(t.clientX, t.clientY);
  }

  _onPointerDown(e) {
    if (e.pointerType === "touch") return;
    if (e.pointerType === "mouse" && e.button !== 0) return;
    this.pointerId = e.pointerId;
    this._beginGesture(e.clientX, e.clientY, e.target);
  }

  _onPointerUp(e) {
    if (!this.isTracking || e.pointerType === "touch") return;
    if (this.pointerId !== null && e.pointerId !== this.pointerId) return;
    this.pointerId = null;
    this._finishGesture(e.clientX, e.clientY);
  }

  mount() {
    if (!this.target || this._mounted) return;
    this._mounted = true;

    this.target.addEventListener("touchstart", this._onTouchStart, { passive: true });
    this.target.addEventListener("touchmove", this._onTouchMove, { passive: true });
    this.target.addEventListener("touchend", this._onTouchEnd, { passive: true });

    this.target.addEventListener("pointerdown", this._onPointerDown);
    window.addEventListener("pointerup", this._onPointerUp);

    window.AYNA_SWIPE_ENGINE = this;
  }

  unmount() {
    if (!this.target || !this._mounted) return;
    this._mounted = false;

    this.target.removeEventListener("touchstart", this._onTouchStart);
    this.target.removeEventListener("touchmove", this._onTouchMove);
    this.target.removeEventListener("touchend", this._onTouchEnd);

    this.target.removeEventListener("pointerdown", this._onPointerDown);
    window.removeEventListener("pointerup", this._onPointerUp);
  }
}

function initSwipeEngine(options = {}) {
  if (window.AYNA_SWIPE_ENGINE && typeof window.AYNA_SWIPE_ENGINE.unmount === "function") {
    window.AYNA_SWIPE_ENGINE.unmount();
  }
  const engine = new AynaSwipeEngine(options);
  engine.mount();
  return engine;
}

if (typeof window !== "undefined") {
  window.AynaSwipeEngine = AynaSwipeEngine;
  window.initSwipeEngine = initSwipeEngine;
}
// ES module হিসেবে ব্যবহার করলে: export { AynaSwipeEngine, initSwipeEngine }; export default AynaSwipeEngine;