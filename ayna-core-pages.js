const SESSION_KEY = "ayna_session_v1";
const POSTS_KEY = "ayna_v3_media_posts_v1";
const MARKET_KEY = "ayna_v3_market_v1";

export const PAGE_FLOW = [
  { id: "home", file: "./index.html", label: "হোম" },
  { id: "posts", file: "./posts.html", label: "পোস্ট ও ফাইল" },
  { id: "videos", file: "./videos.html", label: "ভিডিও" },
  { id: "radio-tv", file: "./radio-tv.html", label: "রেডিও ও ৩০০ টিভি" },
  { id: "markets", file: "./markets.html", label: "৪ বাজার" }
];

export function requireAuthGate() {
  try {
    const s = JSON.parse(localStorage.getItem(SESSION_KEY) || "null");
    if (!s || !s.email) {
      window.location.replace("./auth.html");
      return null;
    }
    return s;
  } catch (_) {
    window.location.replace("./auth.html");
    return null;
  }
}

export function bindPageSwipe(currentId) {
  const idx = PAGE_FLOW.findIndex((p) => p.id === currentId);
  const go = (delta) => {
    const next = PAGE_FLOW[(idx + delta + PAGE_FLOW.length) % PAGE_FLOW.length];
    window.location.href = next.file;
  };

  let sx = 0,
    sy = 0;
  document.addEventListener(
    "touchstart",
    (e) => {
      if (!e.touches?.length) return;
      sx = e.touches[0].clientX;
      sy = e.touches[0].clientY;
    },
    { passive: true }
  );

  document.addEventListener(
    "touchend",
    (e) => {
      if (!e.changedTouches?.length) return;
      const dx = e.changedTouches[0].clientX - sx;
      const dy = e.changedTouches[0].clientY - sy;
      if (Math.abs(dx) > 75 && Math.abs(dx) > Math.abs(dy) * 1.4) {
        if (dx < 0) go(1);
        else go(-1);
      }
    },
    { passive: true }
  );

  return {
    prev: () => go(-1),
    next: () => go(1),
    current: PAGE_FLOW[idx] || PAGE_FLOW[0],
    index: idx + 1,
    total: PAGE_FLOW.length
  };
}

export const FULL_MARKETS = {
  grocery: [
    "মিনিকেট চাল (৫ কেজি)",
    "নাজিরশাইল চাল (৫ কেজি)",
    "সয়াবিন তেল (১ লিটার)",
    "সরিষার তেল (১ লিটার)",
    "মসুর ডাল (১ কেজি)",
    "ছোলা (১ কেজি)",
    "চিনি (১ কেজি)",
    "আয়োডিন লবণ (১ কেজি)",
    "চা পাতা (৪০০ গ্রাম)",
    "গুঁড়া দুধ (৫০০ গ্রাম)",
    "ময়দা (২ কেজি)",
    "সুজি (১ কেজি)"
  ],
  agri: [
    "দেশি আলু (১ কেজি)",
    "বেগুন (১ কেজি)",
    "টমেটো (১ কেজি)",
    "রুই মাছ (১ কেজি)",
    "কাতল মাছ (১ কেজি)",
    "পাঙ্গাস মাছ (১ কেজি)",
    "খামারের ডিম (ডজন)",
    "গরুর মাংস (১ কেজি)",
    "খাসির মাংস (১ কেজি)",
    "ব্রয়লার মুরগি (১ কেজি)",
    "কাঁচা মরিচ (২৫০ গ্রাম)",
    "পেঁয়াজ (১ কেজি)"
  ],
  world: [
    "২২K স্বর্ণ (ভরি)",
    "২৪K স্বর্ণ (ভরি)",
    "রৌপ্য (ভরি)",
    "ব্রেন্ট ক্রুড অয়েল",
    "USD/BDT রেট",
    "EUR/BDT রেট",
    "GBP/BDT রেট",
    "SAR/BDT রেট",
    "গম (মেট্রিক টন)",
    "ভুট্টা (মেট্রিক টন)",
    "কফি (পাউন্ড)",
    "বিটকয়েন ইনডেক্স"
  ],
  cosmetic: [
    "সানস্ক্রিন SPF 50",
    "হার্বাল ফেসওয়াশ",
    "নিয়াসিনামাইড সিরাম",
    "হায়ালুরনিক ময়েশ্চারাইজার",
    "রোজহিপ অয়েল",
    "অ্যালোভেরা জেল",
    "অ্যান্টি-ড্যানড্রাফ শ্যাম্পু",
    "কেরাটিন হেয়ার মাস্ক",
    "লিপ বাম",
    "মাইসেলার ওয়াটার",
    "ক্লে মাস্ক",
    "বডি লোশন"
  ]
};

const BASE_PRICES = {
  grocery: [365, 420, 170, 240, 120, 110, 132, 42, 220, 410, 115, 75],
  agri: [55, 70, 85, 340, 380, 190, 145, 760, 1150, 195, 60, 95],
  world: [136500, 148000, 2300, 81, 120, 130, 152, 32, 285, 210, 240, 98000],
  cosmetic: [650, 320, 890, 740, 920, 280, 460, 590, 190, 520, 480, 410]
};

export function getAutoMarketData(category, forceRefresh = false) {
  const day = new Date().toISOString().slice(0, 10);
  let store = {};
  try {
    store = JSON.parse(localStorage.getItem(MARKET_KEY) || "{}");
  } catch (_) {}
  if (!forceRefresh && store.day === day && store.data?.[category]) return store.data[category];

  const seed =
    Number(day.replaceAll("-", "")) + (forceRefresh ? Math.floor(Math.random() * 19) + 1 : 0);
  const items = (FULL_MARKETS[category] || []).map((name, i) => {
    const base = (BASE_PRICES[category] || [])[i] || 100;
    const pct = (((seed + i * 7) % 9) - 4) * 0.015;
    return {
      name,
      price: Math.max(1, Math.round(base * (1 + pct))),
      updatedAt: new Date().toLocaleTimeString("bn-BD")
    };
  });

  const nextData = { ...(store.data || {}), [category]: items };
  try {
    localStorage.setItem(MARKET_KEY, JSON.stringify({ day, data: nextData }));
  } catch (_) {}
  return items;
}

export function loadMediaPosts() {
  try {
    const arr = JSON.parse(localStorage.getItem(POSTS_KEY) || "[]");
    return Array.isArray(arr) ? arr : [];
  } catch (_) {
    return [];
  }
}

export function saveMediaPost(post) {
  const arr = loadMediaPosts();
  arr.unshift({ id: "mp-" + Date.now(), time: new Date().toLocaleString("bn-BD"), ...post });
  try {
    localStorage.setItem(POSTS_KEY, JSON.stringify(arr.slice(0, 120)));
  } catch (_) {}
  return arr;
}

export function buildAsiaPriority300TV() {
  const asia = [
    "BTV Asia",
    "Somoy Asia",
    "Channel i",
    "ATN Bangla",
    "NTV",
    "DD News",
    "WION",
    "NHK World",
    "Arirang",
    "CNA Asia",
    "CCTV Asia",
    "PTV World"
  ];
  const me = ["Al Jazeera", "Al Arabiya", "Saudi Quran", "Dubai One", "TRT World"];
  const sat = ["NASA Earth", "DW News", "France 24", "Euronews", "Sky Sat"];
  const list = [];
  for (let i = 1; i <= 300; i += 1) {
    let region = "global-sat",
      name = `${sat[i % sat.length]} #${i}`,
      beam = "Global-Sat";
    if (i <= 180) {
      region = "asia-priority";
      name = `${asia[(i - 1) % asia.length]} এশিয়া #${i}`;
      beam = "Bangabandhu-1 / AsiaSat-7";
    } else if (i <= 240) {
      region = "middle-east";
      name = `${me[(i - 1) % me.length]} #${i}`;
      beam = "Arabsat / Nilesat";
    }
    if (i % 10 === 1) {
      region = "bangladesh";
      name = `বাংলাদেশ স্যাটেলাইট লাইভ #${i}`;
      beam = "Bangabandhu-1 (119.1°E)";
    }
    list.push({
      id: i,
      name,
      region,
      beam,
      url: "https://test-streams.mux.dev/x36xhzz/x36xhzz.m3u8"
    });
  }
  return list;
}