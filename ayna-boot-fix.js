// ayna-boot-fix.js — Safe Swipe, Accessibility (STT/TTS/Live Region) & Module Fallback

(() => {
  const PAGE_COUNT = 6;
  let currentPage = 0;

  function getLang() {
    return document.getElementById("langSelect")?.value || localStorage.getItem("ayna_locale") || "bn-BD";
  }

  function announce(msg) {
    let live = document.getElementById("aynaLiveAnnouncer");
    if (!live) {
      live = document.createElement("div");
      live.id = "aynaLiveAnnouncer";
      live.setAttribute("aria-live", "assertive");
      live.setAttribute("aria-atomic", "true");
      live.style.cssText = "position:fixed;left:-9999px;width:1px;height:1px;overflow:hidden";
      document.body.appendChild(live);
    }
    live.textContent = "";
    setTimeout(() => { live.textContent = String(msg || ""); }, 40);
  }

  function goPage(idx) {
    currentPage = Math.max(0, Math.min(PAGE_COUNT - 1, Number(idx) || 0));
    const track = document.getElementById("swipeTrack");
    if (track) {
      track.classList.remove("dragging");
      track.style.transform = `translateX(-${currentPage * (100 / PAGE_COUNT)}%)`;
    }
    const pages = Array.from(document.querySelectorAll(".swipe-track > .page"));
    pages.forEach((p, i) => p.classList.toggle("active", i === currentPage));
    const title = pages[currentPage]?.dataset?.pageTitle || `পাতা ${currentPage + 1}`;
    announce(`${title} খোলা হয়েছে`);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  window.aynaGoPage = goPage;

  function bindNavAndSwipe() {
    document.querySelectorAll("[data-p]").forEach((btn) => {
      btn.addEventListener("click", (e) => {
        e.preventDefault();
        goPage(Number(btn.dataset.p));
        document.getElementById("drawerMenu")?.classList.remove("open");
      });
    });

    const viewport = document.querySelector(".swipe-viewport") || document.getElementById("swipeRoot");
    const track = document.getElementById("swipeTrack");
    if (!viewport || !track) return;

    let startX = 0;
    let startY = 0;
    let deltaX = 0;
    let tracking = false;
    let horizontalLock = false;

    viewport.addEventListener("touchstart", (e) => {
      if (e.touches.length !== 1) return;
      if (e.target.closest("input, textarea, select, video, audio, canvas, .chat-stream")) return;
      startX = e.touches[0].clientX;
      startY = e.touches[0].clientY;
      deltaX = 0;
      tracking = true;
      horizontalLock = false;
      track.classList.add("dragging");
    }, { passive: true });

    viewport.addEventListener("touchmove", (e) => {
      if (!tracking || e.touches.length !== 1) return;
      const dx = e.touches[0].clientX - startX;
      const dy = e.touches[0].clientY - startY;
      if (!horizontalLock && Math.abs(dx) > 16 && Math.abs(dx) > Math.abs(dy) * 1.4) {
        horizontalLock = true;
      }
      if (horizontalLock) {
        deltaX = dx;
        const w = viewport.clientWidth || 1;
        const basePct = -(currentPage * (100 / PAGE_COUNT));
        const dragPct = (deltaX / w) * (100 / PAGE_COUNT);
        track.style.transform = `translateX(${basePct + dragPct}%)`;
      }
    }, { passive: true });

    viewport.addEventListener("touchend", () => {
      if (!tracking) return;
      tracking = false;
      track.classList.remove("dragging");
      const w = viewport.clientWidth || 320;
      if (horizontalLock && Math.abs(deltaX) > w * 0.18) {
        goPage(currentPage + (deltaX < 0 ? 1 : -1));
      } else {
        goPage(currentPage);
      }
    }, { passive: true });
  }

  function speakText(text) {
    const clean = String(text || "").trim();
    if (!clean) return;
    announce(clean);
    if (!("speechSynthesis" in window)) return;
    try {
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(clean.slice(0, 600));
      utter.lang = getLang();
      utter.rate = 0.98;
      window.speechSynthesis.speak(utter);
    } catch (_) {}
  }

  function bindAccessibility() {
    document.getElementById("speakClockBtn")?.addEventListener("click", () => {
      const clock = document.getElementById("clockText")?.textContent || new Date().toLocaleTimeString(getLang());
      speakText(`এখন সময় ${clock}`);
    });

    document.getElementById("readScreenBtn")?.addEventListener("click", () => {
      const active = document.querySelector(".swipe-track > .page.active") || document.querySelector(".page.active");
      const text = active?.innerText || document.body.innerText || "";
      speakText(text);
    });

    document.getElementById("micBtn")?.addEventListener("click", () => {
      const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
      const ta = document.getElementById("postInput");
      if (!SpeechRec) {
        speakText("এই WebView-তে সরাসরি ভয়েস টাইপিং সাপোর্ট নেই। কিবোর্ডের মাইক্রোফোন ব্যবহার করুন।");
        ta?.focus();
        return;
      }
      try {
        const rec = new SpeechRec();
        rec.lang = getLang();
        rec.interimResults = false;
        rec.onstart = () => announce("কথা বলুন, লেখা হচ্ছে");
        rec.onresult = (e) => {
          const transcript = e.results?.[0]?.[0]?.transcript || "";
          if (ta && transcript) {
            ta.value = (ta.value ? `${ta.value} ` : "") + transcript;
            announce(`যুক্ত হয়েছে: ${transcript}`);
          }
        };
        rec.onerror = () => {
          speakText("মাইক্রোফোন চালু করা যায়নি। পারমিশন যাচাই করুন।");
        };
        rec.start();
      } catch (_) {
        speakText("মাইক্রোফোন চালু করা যায়নি।");
      }
    });
  }

  function bindHeaderAndStatus() {
    document.getElementById("drawerBtn")?.addEventListener("click", () => {
      const menu = document.getElementById("drawerMenu");
      if (!menu) return;
      const open = menu.classList.toggle("open");
      announce(open ? "মেনু খোলা হয়েছে" : "মেনু বন্ধ হয়েছে");
    });

    document.getElementById("themeBtn")?.addEventListener("click", () => {
      document.body.classList.toggle("light-mode");
    });

    const tick = () => {
      const el = document.getElementById("clockText");
      if (el) el.textContent = new Date().toLocaleTimeString(getLang());
      const lamp = document.getElementById("onlineLamp");
      const txt = document.getElementById("onlineText");
      const on = navigator.onLine;
      lamp?.classList.toggle("on", on);
      if (txt) txt.textContent = on ? "Online" : "Offline";
    };
    tick();
    setInterval(tick, 1000);
  }

  window.addEventListener("DOMContentLoaded", () => {
    bindHeaderAndStatus();
    bindNavAndSwipe();
    bindAccessibility();
    goPage(0);
  });
})();