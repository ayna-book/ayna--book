/**
 * ============================================================================
 * AYNA BOOK — 4-DIRECTION SWIPE ENGINE (ayna-swipe-engine.js)
 * Directions: Left (Next Page), Right (Prev Page), Up, Down
 * Supports Touch (Mobile/Android/PWA) & Pointer/Mouse Drag Gestures
 * Theme Sync: Pure Black (#000000), White (#FFFFFF), 24K Gold (#FFD700)
 * ============================================================================
 */

const SWIPE_CONFIG = Object.freeze({
  minHorizontalDistance: 65,   // px threshold for Left / Right swipe
  minVerticalDistance: 75,     // px threshold for Up / Down swipe
  maxOffAxisRatio: 0.65,       // Prevents diagonal accidental page switches
  maxSwipeDurationMs: 900,     // Max gesture duration in ms
  cooldownMs: 280,             // Prevents double triggers on rapid gestures
  scrollStepPx: 320            // Smooth vertical scroll distance on Up/Down swipe
});

export class AynaSwipeEngine {
  constructor(options = {}) {
    this.options = { ...SWIPE_CONFIG, ...options };
    this.target = options.target || document.getElementById("pageViewport") || document.body;
    this.startX = 0;
    this.startY = 0;
    this.startTime = 0;
    this.isTracking = false;
    this.pointerId = null;
    this.lastSwipeAt = 0;
    this.indicatorEl = null;

    this._onTouchStart = this._onTouchStart.bind(this);
    this._onTouchMove = this._onTouchMove.bind(this);
    this._onTouchEnd = this._onTouchEnd.bind(this);
    this._onPointerDown = this._onPointerDown.bind(this);
    this._onPointerUp = this._onPointerUp.bind(this);
  }

  /**
   * Ignore swipe gestures when starting inside form controls or opt-out nodes
   */
  _shouldIgnoreTarget(el) {
    if (!el || typeof el.closest !== "function") return false;
    return Boolean(
      el.closest("input, textarea, select, [contenteditable='true'], [data-no-swipe], .no-swipe")
    );
  }

  /**
   * Optional visual 24K gold swipe feedback badge
   */
  _ensureIndicator() {
    if (this.indicatorEl) return this.indicatorEl;
    const badge = document.createElement("div");
    badge.id = "aynaSwipeBadge";
    badge.setAttribute("aria-hidden", "true");
    Object.assign(badge.style, {
      position: "fixed",
      top: "78px",
      left: "50%",
      transform: "translateX(-50%) translateY(-8px)",
      backgroundColor: "#000000",
      color: "#FFD700",
      border: "2px solid #FFD700",
      borderRadius: "999px",
      padding: "6px 16px",
      fontSize: "0.85rem",
      fontWeight: "800",
      letterSpacing: "0.5px",
      zIndex: "990",
      pointerEvents: "none",
      opacity: "0",
      boxShadow: "0 0 16px rgba(255, 215, 0, 0.35)",
      transition: "opacity 0.18s ease, transform 0.18s ease"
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
    }, 650);
  }

  _emitSwipe(direction, meta = {}) {
    const now = Date.now();
    if (now - this.lastSwipeAt < this.options.cooldownMs) return;
    this.lastSwipeAt = now;

    const detail = {
      direction, // "left" | "right" | "up" | "down"
      ...meta,
      timestamp: now
    };

    document.dispatchEvent(new CustomEvent("ayna:swipe", { detail }));
    document.dispatchEvent(new CustomEvent(`ayna:swipe${direction.charAt(0).toUpperCase()}${direction.slice(1)}`, { detail }));

    if (window.AYNA_FIREBASE_BRIDGE && typeof window.AYNA_FIREBASE_BRIDGE.emit === "function") {
      window.AYNA_FIREBASE_BRIDGE.emit("swipe", detail);
    }

    this._handleDefaultAction(direction, detail);
  }

  _handleDefaultAction(direction, detail) {
    const app = window.aynaApp;

    if (direction === "left") {
      // Swipe Left -> Next Page (পরের পেজ)
      if (app && typeof app.nextPage === "function") {
        app.nextPage();
      } else {
        document.getElementById("nextPage")?.click();
      }
      this._showBadge("◀ পরের পেজ (Swipe Left)");
    } else if (direction === "right") {
      // Swipe Right -> Previous Page (আগের পেজ)
      if (app && typeof app.prevPage === "function") {
        app.prevPage();
      } else {
        document.getElementById("previousPage")?.click();
      }
      this._showBadge("▶ আগের পেজ (Swipe Right)");
    } else if (direction === "up") {
      // Swipe Up -> Smooth scroll down through content / notify
      window.scrollBy({
        top: this.options.scrollStepPx,
        left: 0,
        behavior: "smooth"
      });
      this._showBadge("▲ নিচে স্ক্রল / Swipe Up");
    } else if (direction === "down") {
      // Swipe Down -> Smooth scroll up or top refresh trigger
      if (window.scrollY <= 10 && Math.abs(detail.deltaY || 0) >= 130) {
        window.scrollTo({ top: 0, left: 0, behavior: "smooth" });
        this._showBadge("▼ শীর্ষে ফেরা / Top Ready");
      } else {
        window.scrollBy({
          top: -this.options.scrollStepPx,
          left: 0,
          behavior: "smooth"
        });
        this._showBadge("▼ উপরে স্ক্রল / Swipe Down");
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

    // Horizontal Swipe: Left or Right
    if (
      absX >= this.options.minHorizontalDistance &&
      absY <= absX * this.options.maxOffAxisRatio
    ) {
      const direction = deltaX < 0 ? "left" : "right";
      this._emitSwipe(direction, {
        deltaX,
        deltaY,
        durationMs: elapsed
      });
      return;
    }

    // Vertical Swipe: Up or Down
    if (
      absY >= this.options.minVerticalDistance &&
      absX <= absY * this.options.maxOffAxisRatio
    ) {
      const direction = deltaY < 0 ? "up" : "down";
      this._emitSwipe(direction, {
        deltaX,
        deltaY,
        durationMs: elapsed
      });
    }
  }

  _onTouchStart(e) {
    if (!e.touches || e.touches.length !== 1) return;
    const touch = e.touches[0];
    this._beginGesture(touch.clientX, touch.clientY, e.target);
  }

  _onTouchMove() {
    // Kept passive so native vertical page scrolling remains smooth
  }

  _onTouchEnd(e) {
    if (!this.isTracking) return;
    const touch = (e.changedTouches && e.changedTouches[0]) || null;
    if (!touch) {
      this.isTracking = false;
      return;
    }
    this._finishGesture(touch.clientX, touch.clientY);
  }

  _onPointerDown(e) {
    // Only track mouse drag if primary button; touch events use touch handlers on touch devices
    if (e.pointerType === "mouse" && e.button !== 0) return;
    if (e.pointerType === "touch") return;
    this.pointerId = e.pointerId;
    this._beginGesture(e.clientX, e.clientY, e.target);
  }

  _onPointerUp(e) {
    if (!this.isTracking) return;
    if (e.pointerType === "touch") return;
    if (this.pointerId !== null && e.pointerId !== this.pointerId) return;
    this.pointerId = null;
    this._finishGesture(e.clientX, e.clientY);
  }

  mount() {
    if (!this.target) return;

    this.target.addEventListener("touchstart", this._onTouchStart, { passive: true });
    this.target.addEventListener("touchmove", this._onTouchMove, { passive: true });
    this.target.addEventListener("touchend", this._onTouchEnd, { passive: true });

    this.target.addEventListener("pointerdown", this._onPointerDown);
    window.addEventListener("pointerup", this._onPointerUp);

    window.AYNA_SWIPE_ENGINE = this;
  }

  unmount() {
    if (!this.target) return;

    this.target.removeEventListener("touchstart", this._onTouchStart);
    this.target.removeEventListener("touchmove", this._onTouchMove);
    this.target.removeEventListener("touchend", this._onTouchEnd);

    this.target.removeEventListener("pointerdown", this._onPointerDown);
    window.removeEventListener("pointerup", this._onPointerUp);
  }
}

export function initSwipeEngine(options = {}) {
  const engine = new AynaSwipeEngine(options);
  engine.mount();
  return engine;
}

// Auto-initialize when imported as a module
if (typeof document !== "undefined") {
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", () => initSwipeEngine(), { once: true });
  } else {
    initSwipeEngine();
  }
}

export default AynaSwipeEngine;