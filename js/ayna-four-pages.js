const ROUTES = [
  { key: "text", label: "১/৪ লেখা পোস্ট", hash: "#page=text" },
  { key: "media", label: "২/৪ অডিও·ভিডিও·লাইভ", hash: "#page=media" },
  { key: "tv", label: "৩/৪ রেডিও ও টিভি", hash: "#page=tv" },
  { key: "news", label: "৪/৪ ভাইরাল সংবাদ", hash: "#page=news" }
];

const STORE_KEYS = {
  text: "ayna_p1_text_v1",
  media: "ayna_p2_media_v1",
  news: "ayna_p4_news_v1"
};

export function getPageKey() {
  const m = window.location.hash.match(/page=(text|media|tv|news)/);
  return m ? m[1] : "text";
}

export function goPage(key) {
  const r = ROUTES.find((x) => x.key === key) || ROUTES[0];
  window.location.hash = r.hash;
  renderApp();
}

export function bindFingerSwipeOnly() {
  let sx = 0,
    sy = 0;
  const stage = document.getElementById("swipeStage");
  if (!stage) return;

  stage.addEventListener(
    "touchstart",
    (e) => {
      if (!e.touches?.length) return;
      sx = e.touches[0].clientX;
      sy = e.touches[0].clientY;
    },
    { passive: true }
  );

  stage.addEventListener(
    "touchend",
    (e) => {
      if (!e.changedTouches?.length) return;
      const dx = e.changedTouches[0].clientX - sx;
      const dy = e.changedTouches[0].clientY - sy;
      if (Math.abs(dx) < 70 || Math.abs(dx) <= Math.abs(dy) * 1.35) return;
      const idx = ROUTES.findIndex((r) => r.key === getPageKey());
      const nextIdx =
        dx < 0 ? (idx + 1) % ROUTES.length : (idx - 1 + ROUTES.length) % ROUTES.length;
      goPage(ROUTES[nextIdx].key);
    },
    { passive: true }
  );
}

function readList(key, fallback = []) {
  try {
    const v = JSON.parse(localStorage.getItem(key) || "null");
    return Array.isArray(v) ? v : fallback;
  } catch (_) {
    return fallback;
  }
}

function writeList(key, list) {
  try {
    localStorage.setItem(key, JSON.stringify(list.slice(0, 80)));
  } catch (_) {}
}

function bindDrawer() {
  const drawer = document.getElementById("aynaDrawer");
  const backdrop = document.getElementById("aynaBackdrop");
  const openBtn = document.getElementById("aynaMenuBtn");
  const close = () => {
    drawer?.classList.remove("open");
    backdrop?.classList.remove("open");
  };
  openBtn?.addEventListener("click", () => {
    drawer?.classList.toggle("open");
    backdrop?.classList.toggle("open");
  });
  backdrop?.addEventListener("click", close);
  drawer?.querySelectorAll("[data-go]").forEach((el) => {
    el.addEventListener("click", (e) => {
      e.preventDefault();
      goPage(el.dataset.go);
      close();
    });
  });
}

function renderTextPage(root) {
  root.innerHTML = `
    <div class="ayna-gold-grid">
      <div class="ayna-gold-tile"><div class="ayna-sq-60">✍️</div><strong>লেখা পোস্ট</strong><button class="ayna-uniform-btn" data-go="media">মিডিয়া পেইজে যান</button></div>
      <div class="ayna-gold-tile"><div class="ayna-sq-60">📡</div><strong>রেডিও ও টিভি</strong><button class="ayna-uniform-btn" data-go="tv">টিভি পেইজে যান</button></div>
    </div>
    <form class="ayna-panel" id="textForm">
      <textarea id="textInput" rows="4" placeholder="শুধু লেখা পোস্ট লিখুন..." required></textarea>
      <button class="ayna-uniform-btn" type="submit">প্রকাশ করুন</button>
    </form>
    <div class="ayna-panel" id="textFeed"></div>
  `;

  const feed = root.querySelector("#textFeed");
  const draw = () => {
    const items = readList(STORE_KEYS.text);
    feed.innerHTML = items.length
      ? items
          .map((p) => `<div class="ayna-card"><small>${p.time}</small><div>${p.text}</div></div>`)
          .join("")
      : `<div class="ayna-card">এখনো কোনো লেখা পোস্ট নেই।</div>`;
  };
  draw();

  root.querySelector("#textForm").addEventListener("submit", (e) => {
    e.preventDefault();
    const ta = root.querySelector("#textInput");
    const text = ta.value.trim();
    if (!text) return;
    const list = readList(STORE_KEYS.text);
    list.unshift({ text, time: new Date().toLocaleString("bn-BD") });
    writeList(STORE_KEYS.text, list);
    ta.value = "";
    draw();
  });
}

function renderMediaPage(root) {
  root.innerHTML = `
    <div class="ayna-gold-grid">
      <div class="ayna-gold-tile"><div class="ayna-sq-60">🎙️</div><strong>অডিও পোস্ট</strong><button class="ayna-uniform-btn" id="pickAudioBtn">অডিও বাছুন</button></div>
      <div class="ayna-gold-tile"><div class="ayna-sq-60">🎬</div><strong>ভিডিও ও লাইভ</strong><button class="ayna-uniform-btn" id="liveCamBtn">লাইভ ক্যামেরা</button></div>
    </div>
    <form class="ayna-panel" id="mediaForm">
      <select id="mediaKind">
        <option value="audio">অডিও পোস্ট</option>
        <option value="video">ভিডিও পোস্ট</option>
        <option value="live">লাইভ ভিডিও পোস্ট</option>
      </select>
      <input id="mediaTitle" placeholder="শিরোনাম লিখুন..." required />
      <input type="file" id="mediaFile" accept="audio/*,video/*" />
      <button class="ayna-uniform-btn" type="submit">মিডিয়া পোস্ট করুন</button>
    </form>
    <video id="livePreview" autoplay playsinline muted style="width:100%; max-height:220px; display:none; border-radius:12px; background:#000;"></video>
    <div class="ayna-panel" id="mediaFeed"></div>
  `;

  let liveStream = null;
  root.querySelector("#pickAudioBtn").onclick = () => root.querySelector("#mediaFile").click();
  root.querySelector("#liveCamBtn").onclick = async () => {
    const pv = root.querySelector("#livePreview");
    try {
      if (liveStream) liveStream.getTracks().forEach((t) => t.stop());
      liveStream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
      pv.srcObject = liveStream;
      pv.style.display = "block";
      root.querySelector("#mediaKind").value = "live";
    } catch (_) {}
  };

  const feed = root.querySelector("#mediaFeed");
  const draw = () => {
    const items = readList(STORE_KEYS.media);
    feed.innerHTML = items.length
      ? items
          .map(
            (m) => `
        <div class="ayna-card">
          <strong>${m.title} (${m.kind})</strong>
          ${m.kind === "audio" && m.src ? `<audio src="${m.src}" controls style="width:100%;"></audio>` : ""}
          ${(m.kind === "video" || m.kind === "live") && m.src ? `<video src="${m.src}" controls playsinline style="width:100%; max-height:260px;"></video>` : ""}
        </div>`
          )
          .join("")
      : `<div class="ayna-card">এখনো কোনো অডিও/ভিডিও/লাইভ পোস্ট নেই।</div>`;
  };
  draw();

  root.querySelector("#mediaForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    const kind = root.querySelector("#mediaKind").value;
    const title = root.querySelector("#mediaTitle").value.trim();
    const file = root.querySelector("#mediaFile").files[0];
    let src = "";
    if (file) {
      src = await new Promise((res) => {
        const r = new FileReader();
        r.onload = () => res(String(r.result || ""));
        r.readAsDataURL(file);
      });
    }
    const list = readList(STORE_KEYS.media);
    list.unshift({ kind, title, src, time: new Date().toLocaleString("bn-BD") });
    writeList(STORE_KEYS.media, list);
    e.target.reset();
    draw();
  });
}

function renderTvPage(root) {
  const streams = [
    { name: "বাংলা রেডিও স্ট্রিম", url: "https://stream.zeno.fm/0r0xa792kwzuv", type: "audio" },
    { name: "Mux Test HLS TV", url: "https://test-streams.mux.dev/x36xhzz/x36xhzz.m3u8", type: "video" }
  ];

  root.innerHTML = `
    <video id="tvPlayer" class="ayna-tv-frameless" controls playsinline preload="none"></video>
    <audio id="radioPlayer" controls preload="none" style="width:100%; margin-top:8px;"></audio>
    <div class="ayna-gold-grid" style="margin-top:10px;">
      <div class="ayna-gold-tile"><div class="ayna-sq-60">📻</div><strong>রেডিও সাউন্ড</strong><button class="ayna-uniform-btn" id="playRadio">রেডিও চালু</button></div>
      <div class="ayna-gold-tile"><div class="ayna-sq-60">📺</div><strong>লাইভ টিভি</strong><button class="ayna-uniform-btn" id="playTv">টিভি চালু</button></div>
    </div>
    <div class="ayna-panel">
      <input id="customStream" placeholder="কাস্টম MP3/HLS/M3U8 লিংক দিন..." />
      <button class="ayna-uniform-btn" id="playCustom">কাস্টম সাউন্ড/টিভি চালু</button>
      <div id="tvDiag" style="font-size:13px; color:#ffd700;">সাউন্ড স্ট্যাটাস: প্রস্তুত</div>
    </div>
  `;

  const tv = root.querySelector("#tvPlayer");
  const radio = root.querySelector("#radioPlayer");
  const diag = root.querySelector("#tvDiag");

  const playUrl = (url, isAudio) => {
    const el = isAudio ? radio : tv;
    el.muted = false;
    el.volume = 1.0;
    el.src = url;
    el
      .play()
      .then(() => {
        diag.textContent = `সাউন্ড চালু: ${url}`;
      })
      .catch((err) => {
        diag.textContent = `সাউন্ড ব্লক/ত্রুটি (${err?.name || "CORS/Codec"}): অন্য HTTPS স্ট্রিম দিন।`;
      });
  };

  root.querySelector("#playRadio").onclick = () => playUrl(streams[0].url, true);
  root.querySelector("#playTv").onclick = () => playUrl(streams[1].url, false);
  root.querySelector("#playCustom").onclick = () => {
    const u = root.querySelector("#customStream").value.trim();
    if (!u) return;
    playUrl(u, /\.(mp3|aac|ogg|wav)(\?|$)/i.test(u));
  };
}

function renderNewsPage(root) {
  const defaults = [
    { title: "ভাইরাল সংবাদ ১: ডিজিটাল ইকোসিস্টেম আপডেট", body: "আঙুলের সোয়াইপে ৪টি আলাদা ফিচার পেইজ সক্রিয়।" },
    { title: "ভাইরাল সংবাদ ২: এশিয়া স্যাটেলাইট ও রেডিও নোট", body: "সরাসরি HTTPS স্ট্রিম ব্যবহার করলে সাউন্ড দ্রুত চালু হয়।" }
  ];
  const saved = readList(STORE_KEYS.news, defaults);

  root.innerHTML = `
    <div class="ayna-gold-grid">
      <div class="ayna-gold-tile"><div class="ayna-sq-60">📰</div><strong>ভাইরাল সংবাদ</strong><button class="ayna-uniform-btn" id="refreshNews">রিফ্রেশ</button></div>
      <div class="ayna-gold-tile"><div class="ayna-sq-60">✍️</div><strong>লেখা পেইজ</strong><button class="ayna-uniform-btn" data-go="text">পেইজ ১-এ যান</button></div>
    </div>
    <div class="ayna-panel" id="newsList">
      ${saved.map((n) => `<div class="ayna-card"><strong>${n.title}</strong><div>${n.body}</div></div>`).join("")}
    </div>
  `;
  root.querySelector("#refreshNews").onclick = () => {
    writeList(STORE_KEYS.news, defaults);
    renderApp();
  };
}

export function renderApp() {
  const key = getPageKey();
  const route = ROUTES.find((r) => r.key === key) || ROUTES[0];
  const tag = document.getElementById("pageTag");
  const root = document.getElementById("pageRoot");
  if (tag) tag.textContent = route.label;
  if (!root) return;

  if (key === "text") renderTextPage(root);
  else if (key === "media") renderMediaPage(root);
  else if (key === "tv") renderTvPage(root);
  else renderNewsPage(root);

  root.querySelectorAll("[data-go]").forEach((btn) => {
    btn.onclick = () => goPage(btn.dataset.go);
  });
}

window.aynaRenderHashPage = (key) => goPage(key);
bindDrawer();
bindFingerSwipeOnly();
renderApp();
window.addEventListener("hashchange", renderApp);