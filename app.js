const KEY = "AYNA_FB_STATE_V2";

const state = {
  page: 0,
  theme: "dark",
  eye: false,
  aiApp: true,
  aiProf: "AUTO",
  fb: false,
  profile: {
    name: "AYNA সদস্য",
    bio: "বাংলাদেশের স্মার্ট কমিউনিটি নির্মাতা",
    city: "কক্সবাজার, বাংলাদেশ",
    friendsCount: 745
  },
  userAccount: null,
  stories: [
    { name: "স্টোরি যুক্ত", tag: "+" },
    { name: "খাদিজা", tag: "AI" },
    { name: "কক্সবাজার", tag: "HD" },
    { name: "আয়না নিউজ", tag: "BN" }
  ],
  posts: [
    { id: 1, author: "AYNA AI", text: "স্বাগতম AYNA BOOK-এ! রেজিস্ট্রেশন পাতাসহ ৮ পাতা প্রস্তুত।", hidden: false, likes: 12 },
    { id: 2, author: "তানভীর", text: "প্রোফাইল, ফ্রেন্ডস, নোটিফিকেশন ও Reels লেআউট যুক্ত হয়েছে। #AYNABOOK", hidden: false, likes: 24 }
  ],
  friends: [
    { id: 1, name: "Mahbub Alam", meta: "1 mutual friend · 13w" },
    { id: 2, name: "আল হেরা নূরানী একাডেমি", meta: "17 mutual friends · 2w" },
    { id: 3, name: "A M Numan", meta: "2 mutual friends · 19w" }
  ],
  notifs: [
    { id: 1, text: "Abu Hena invited you to follow নারী উদ্যোক্তা Shop.", time: "3d", invite: true },
    { id: 2, text: "You're featured on Ukhiya71's public weekly engagement list.", time: "1d", invite: false }
  ]
};

function load() {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return;
    const d = JSON.parse(raw);
    if (!d || typeof d !== "object") return;
    Object.assign(state, d, {
      profile: { ...state.profile, ...(d.profile || {}) }
    });
  } catch (_) {}
}

function save() {
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
  } catch (_) {}
}

function toast(msg) {
  const t = document.createElement("div");
  t.className = "toast";
  t.textContent = msg;
  document.body.appendChild(t);
  setTimeout(() => t.remove(), 2200);
}

function speak(txt) {
  if (!("speechSynthesis" in window)) return;
  window.speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(txt);
  u.lang = "bn-BD";
  window.speechSynthesis.speak(u);
}

function stopSpeak() {
  if ("speechSynthesis" in window) window.speechSynthesis.cancel();
}

function setDrawer(open) {
  document.getElementById("drawer")?.classList.toggle("open", open);
  document.getElementById("drawerBackdrop")?.classList.toggle("open", open);
}

function goPage(i) {
  state.page = (i + 8) % 8;
  const track = document.getElementById("swipeTrack");
  if (track) track.style.transform = `translateX(-${state.page * 12.5}%)`;

  document.querySelectorAll("#drawerNav .drawer-nav-btn").forEach((b, idx) => {
    b.classList.toggle("active", idx === state.page);
  });
  document.querySelectorAll(".bottom-bar .tab-btn").forEach((b) => {
    b.classList.toggle("active", Number(b.dataset.idx) === state.page);
  });

  save();
  const slide = document.querySelectorAll(".page-slide")[state.page];
  if (slide) speak(`${state.page + 1} নম্বর পাতা: ${slide.dataset.title}`);
}

function toggleAIApp() {
  state.aiApp = !state.aiApp;
  document.getElementById("aiAppVal").textContent = state.aiApp ? "ON" : "OFF";
  save();
  toast(`AI অ্যাপ সেটিং ${state.aiApp ? "ON" : "OFF"}`);
}

function toggleAIProfile() {
  state.aiProf = state.aiProf === "AUTO" ? "STRICT" : "AUTO";
  document.getElementById("aiProfVal").textContent = state.aiProf;
  save();
  toast(`AI প্রোফাইল: ${state.aiProf}`);
}

function toggleTheme() {
  state.theme = state.theme === "dark" ? "light" : "dark";
  document.body.dataset.theme = state.theme;
  document.getElementById("themeVal").textContent = state.theme.toUpperCase();
  save();
}

function toggleEye() {
  state.eye = !state.eye;
  document.body.dataset.eyeProtect = String(state.eye);
  document.getElementById("eyeVal").textContent = state.eye ? "ON" : "OFF";
  save();
}

function connectFB() {
  const k = document.getElementById("fbKey").value.trim();
  const p = document.getElementById("fbProj").value.trim();
  state.fb = Boolean(k && p);
  document.body.dataset.fbConnected = String(state.fb);
  document.getElementById("fbTxt").textContent = state.fb
    ? `Firebase: সংযুক্ত (${p})`
    : "Firebase: অফলাইন/লোকাল";
  save();
  toast(state.fb ? "Firebase সংযুক্ত ও সংরক্ষিত" : "apiKey ও projectId দিন");
}

function setProfileTab(btn, msg) {
  btn.parentElement.querySelectorAll(".pill-btn").forEach((b) => b.classList.remove("active"));
  btn.classList.add("active");
  document.getElementById("profileTabMsg").textContent = msg;
}

function aiTagPost() {
  const inp = document.getElementById("quickPostInput");
  if (!inp.value.trim()) return toast("আগে কিছু লিখুন");
  if (!inp.value.includes("#AYNABOOK")) {
    inp.value = `${inp.value.trim()} #AYNABOOK #AI`;
  }
  toast("AI হ্যাশট্যাগ যুক্ত হয়েছে");
}

function renderProfile() {
  const initial = (state.profile.name || "A").slice(0, 1).toUpperCase();
  document.getElementById("avatarLetter").textContent = initial;
  document.getElementById("profileBigAvatar").textContent = initial;
  document.getElementById("profileDispName").textContent = state.profile.name;
  document.getElementById("profileDispBio").textContent = state.profile.bio;
  document.getElementById("profileFriendsCount").textContent =
    `${state.profile.friendsCount} friends · ${state.profile.city}`;
}

function renderStories() {
  document.getElementById("storiesRow").innerHTML = state.stories
    .map(
      (s) => `
      <div class="story-card" onclick="speak('${s.name} এর স্টোরি')">
        <div class="story-badge">${s.tag}</div>
        <strong style="font-size:12px;color:#fff;">${s.name}</strong>
      </div>
    `
    )
    .join("");
}

function renderFeed() {
  const q = (document.getElementById("feedFilter")?.value || "").toLowerCase();
  const items = state.posts.filter((p) => !p.hidden && p.text.toLowerCase().includes(q));
  document.getElementById("feedList").innerHTML = items.length
    ? items
        .map(
          (p) => `
        <article class="card">
          <div class="post-head">
            <div class="post-author-wrap">
              <div class="avatar-40">${p.author.slice(0, 1)}</div>
              <div><strong>${p.author}</strong><div class="status-line">AI মডারেশন ✓</div></div>
            </div>
            <div class="menu-wrap">
              <button class="btn-40" onclick="toggleMenu(${p.id})">⋮</button>
              <div class="menu-pop hidden" id="pop-${p.id}">
                <button onclick="editPost(${p.id})">✏️ Edit</button>
                <button onclick="hidePost(${p.id})">🙈 Hide</button>
                <button onclick="deletePost(${p.id})">🗑️ Delete</button>
              </div>
            </div>
          </div>
          <p style="margin:10px 0;">${p.text}</p>
          <button class="sec-btn" onclick="likePost(${p.id})">👍 লাইক (${p.likes})</button>
        </article>
      `
        )
        .join("")
    : `<div class="card"><span class="status-line">কোনো পোস্ট নেই।</span></div>`;
}

function renderFriends() {
  document.getElementById("friendsBox").innerHTML = state.friends.length
    ? state.friends
        .map(
          (f) => `
        <div class="row-card">
          <div class="avatar-40">${f.name.slice(0, 1)}</div>
          <div style="flex:1;">
            <strong>${f.name}</strong>
            <div class="status-line">${f.meta}</div>
            <div class="row-actions">
              <button class="blue-btn" onclick="confirmFriend(${f.id})">Confirm</button>
              <button class="sec-btn" style="flex:1;" onclick="removeFriend(${f.id})">Delete</button>
            </div>
          </div>
        </div>
      `
        )
        .join("")
    : `<div class="card"><span class="status-line">নতুন রিকোয়েস্ট নেই।</span></div>`;
}

function renderNotifs() {
  document.getElementById("notifBox").innerHTML = state.notifs
    .map(
      (n) => `
      <div class="row-card">
        <div class="avatar-40">🔔</div>
        <div style="flex:1;">
          <div>${n.text} <span class="status-line">${n.time}</span></div>
          ${
            n.invite
              ? `<div class="row-actions">
                  <button class="blue-btn" onclick="resolveNotif(${n.id},'Accept')">Accept</button>
                  <button class="sec-btn" style="flex:1;" onclick="resolveNotif(${n.id},'Decline')">Decline</button>
                </div>`
              : ""
          }
        </div>
      </div>
    `
    )
    .join("");
}

function toggleMenu(id) {
  document.querySelectorAll(".menu-pop").forEach((m) => {
    if (m.id !== `pop-${id}`) m.classList.add("hidden");
  });
  document.getElementById(`pop-${id}`)?.classList.toggle("hidden");
}

function likePost(id) {
  const p = state.posts.find((x) => x.id === id);
  if (p) {
    p.likes += 1;
    save();
    renderFeed();
  }
}

function editPost(id) {
  const p = state.posts.find((x) => x.id === id);
  const next = p && prompt("পোস্ট এডিট করুন:", p.text);
  if (next && next.trim()) {
    p.text = next.trim();
    save();
    renderFeed();
    toast("পোস্ট আপডেট হয়েছে");
  }
}

function hidePost(id) {
  const p = state.posts.find((x) => x.id === id);
  if (p) {
    p.hidden = true;
    save();
    renderFeed();
    toast("পোস্ট লুকানো হয়েছে");
  }
}

function deletePost(id) {
  state.posts = state.posts.filter((x) => x.id !== id);
  save();
  renderFeed();
  toast("পোস্ট মুছে ফেলা হয়েছে");
}

function confirmFriend(id) {
  state.friends = state.friends.filter((f) => f.id !== id);
  state.profile.friendsCount += 1;
  save();
  renderFriends();
  renderProfile();
  toast("বন্ধু যুক্ত হয়েছে");
}

function removeFriend(id) {
  state.friends = state.friends.filter((f) => f.id !== id);
  save();
  renderFriends();
}

function resolveNotif(id, act) {
  state.notifs = state.notifs.filter((n) => n.id !== id);
  save();
  renderNotifs();
  toast(`${act} সম্পন্ন`);
}

function bindEvents() {
  document.getElementById("drawerOpenBtn").onclick = () => setDrawer(true);
  document.getElementById("drawerCloseBtn").onclick = () => setDrawer(false);
  document.getElementById("drawerBackdrop").onclick = () => setDrawer(false);

  document.querySelectorAll("#drawerNav .drawer-nav-btn").forEach((b) => {
    b.onclick = () => {
      goPage(Number(b.dataset.idx));
      setDrawer(false);
    };
  });

  document.querySelectorAll(".bottom-bar .tab-btn").forEach((b) => {
    b.onclick = () => goPage(Number(b.dataset.idx));
  });

  document.getElementById("prevBtn").onclick = () => goPage(state.page - 1);
  document.getElementById("nextBtn").onclick = () => goPage(state.page + 1);
  document.getElementById("feedFilter").oninput = renderFeed;

  document.getElementById("publishBtn").onclick = () => {
    const inp = document.getElementById("quickPostInput");
    if (!inp.value.trim()) return toast("পোস্টের লেখা দিন");
    state.posts.unshift({
      id: Date.now(),
      author: state.profile.name,
      text: inp.value.trim(),
      hidden: false,
      likes: 0
    });
    inp.value = "";
    save();
    renderFeed();
    toast("পোস্ট প্রকাশিত হয়েছে");
  };

  document.getElementById("regForm").onsubmit = (e) => {
    e.preventDefault();
    const name = document.getElementById("regName").value.trim();
    const contact = document.getElementById("regContact").value.trim();
    const city = document.getElementById("regCity").value.trim() || "বাংলাদেশ";
    const blind = document.getElementById("regBlindMode").checked;

    state.userAccount = { name, contact };
    state.profile.name = name;
    state.profile.city = city;
    state.profile.bio = `AYNA BOOK সদস্য • ${city}`;
    if (blind) {
      state.eye = true;
      document.body.dataset.eyeProtect = "true";
      document.getElementById("eyeVal").textContent = "ON";
    }
    save();
    renderProfile();
    goPage(2);
    toast("রেজিস্ট্রেশন সম্পন্ন হয়েছে");
  };

  document.getElementById("loginForm").onsubmit = (e) => {
    e.preventDefault();
    const contact = document.getElementById("loginContact").value.trim();
    state.profile.name = state.userAccount?.name || contact;
    save();
    renderProfile();
    goPage(0);
    toast("লগইন সফল হয়েছে");
  };

  document.getElementById("msgForm").onsubmit = (e) => {
    e.preventDefault();
    const inp = document.getElementById("msgInp");
    document.getElementById("msgBox").innerHTML += `<div><strong>আপনি:</strong> ${inp.value}</div>`;
    speak(inp.value);
    inp.value = "";
  };

  document.getElementById("aiForm").onsubmit = (e) => {
    e.preventDefault();
    const inp = document.getElementById("aiInp");
    const ans = `AI উত্তর: "${inp.value}" বিষয়ে সাহায্য প্রস্তুত।`;
    document.getElementById("aiBox").innerHTML += `<div><strong>আপনি:</strong> ${inp.value}</div><div>${ans}</div>`;
    speak(ans);
    inp.value = "";
  };

  document.getElementById("readBtn").onclick = () => {
    const slide = document.querySelectorAll(".page-slide")[state.page];
    speak(slide ? slide.innerText.slice(0, 450) : "AYNA BOOK");
  };

  document.getElementById("micBtn").onclick = () => {
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) return toast("ব্রাউজারে ভয়েস রিকগনিশন নেই");
    const r = new SR();
    r.lang = "bn-BD";
    r.onresult = (ev) => {
      const c = ev.results[0][0].transcript;
      if (c.includes("পরের")) goPage(state.page + 1);
      else if (c.includes("আগের")) goPage(state.page - 1);
      else toast(`কমান্ড: ${c}`);
    };
    r.start();
  };

  let sx = 0;
  const shell = document.getElementById("swipeShell");
  shell.addEventListener("touchstart", (e) => { sx = e.changedTouches[0].screenX; }, { passive: true });
  shell.addEventListener(
    "touchend",
    (e) => {
      const dx = e.changedTouches[0].screenX - sx;
      if (Math.abs(dx) > 55) goPage(state.page + (dx < 0 ? 1 : -1));
    },
    { passive: true }
  );

  window.addEventListener("online", () => { document.getElementById("netTxt").textContent = "অনলাইন"; });
  window.addEventListener("offline", () => { document.getElementById("netTxt").textContent = "অফলাইন"; });
}

function initApp() {
  load();
  document.body.dataset.theme = state.theme;
  document.body.dataset.eyeProtect = String(state.eye);
  document.body.dataset.fbConnected = String(state.fb);

  document.getElementById("themeVal").textContent = state.theme.toUpperCase();
  document.getElementById("eyeVal").textContent = state.eye ? "ON" : "OFF";
  document.getElementById("aiAppVal").textContent = state.aiApp ? "ON" : "OFF";
  document.getElementById("aiProfVal").textContent = state.aiProf;
  document.getElementById("fbTxt").textContent = state.fb
    ? "Firebase: সংযুক্ত"
    : "Firebase: অফলাইন/লোকাল";

  bindEvents();
  renderProfile();
  renderStories();
  renderFeed();
  renderFriends();
  renderNotifs();
  goPage(state.page);
}

document.addEventListener("DOMContentLoaded", initApp);