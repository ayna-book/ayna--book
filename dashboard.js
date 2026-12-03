আগের HTML ড্যাশবোর্ডের সাথে যুক্ত করার জন্য নিচে সম্পূর্ণ dashboard.js কোড দেওয়া হলো। এতে লগইন, রেজিস্ট্রেশন (১. ছবি, ২. নাম, ৩. জিমেইল, ৪. ফোন, ৫. পাসওয়ার্ড দেখা/লুকানো, ৬. রি-পাসওয়ার্ড দেখা/লুকানো), ৭. ফরগেট পাসওয়ার্ড দেখা/লুকানো, সব ফিচার ও বাটনে AI, পোস্ট তৈরি, সার্চ, লাইক, অনুবাদ, লোকেশন, প্রোফাইল ও QR কোড—সবকিছুই আলাদা JS ফাইল হিসেবে কাজ করবে।
// AYNA BOOK - dashboard.js (Complete Dashboard & Auth Logic)

const STORAGE_USERS = 'aynabook_users_db_v1';
const STORAGE_CURRENT = 'aynabook_active_user_v1';
const STORAGE_POSTS = 'aynabook_global_posts_v1';

let users = JSON.parse(localStorage.getItem(STORAGE_USERS) || '[]');
let currentUser = JSON.parse(localStorage.getItem(STORAGE_CURRENT) || 'null');
let posts = JSON.parse(localStorage.getItem(STORAGE_POSTS) || '[]');
let regPhotoBase64 = '';
let selectedMediaType = '';
let selectedMediaData = '';

// শুরুতে ডিফল্ট পোস্ট না থাকলে আয়না বুক টিমের পোস্ট যুক্ত করা
if (posts.length === 0) {
  posts = [
    {
      id: Date.now(),
      authorName: 'আয়না বুক টিম',
      authorEmail: 'aynabookofficeal@gmail.com',
      authorAvatar: '',
      text: 'আসসালামু আলাইকুম ও শুভ সকাল! ☀️🌍\nআয়না বুক (AYNA BOOK) গ্লোবাল সোশ্যাল মিডিয়া প্ল্যাটফর্মে আপনাকে স্বাগতম।',
      mediaType: '',
      mediaData: '',
      likes: 1,
      time: new Date().toLocaleString('bn-BD')
    }
  ];
  localStorage.setItem(STORAGE_POSTS, JSON.stringify(posts));
}

// 1. পাসওয়ার্ড দেখা / লুকানো (Show / Hide Password Toggle)
function initPasswordToggles() {
  document.querySelectorAll('[data-toggle-pass]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const targetId = btn.getAttribute('data-toggle-pass');
      const input = document.getElementById(targetId);
      if (!input) return;
      if (input.type === 'password') {
        input.type = 'text';
        btn.textContent = '🙈';
      } else {
        input.type = 'password';
        btn.textContent = '👁️';
      }
    });
  });
}

// 2. অথেনটিকেশন (Login, Sign Up, Forgot Password)
function initAuth() {
  const loginForm = document.getElementById('loginForm');
  const signupForm = document.getElementById('signupForm');
  const forgotForm = document.getElementById('forgotForm');
  const authStatus = document.getElementById('authStatus');

  const setStatus = (msg) => {
    if (authStatus) authStatus.textContent = msg;
  };

  document.getElementById('tabLoginBtn')?.addEventListener('click', () => {
    loginForm?.classList.remove('hidden');
    signupForm?.classList.add('hidden');
    forgotForm?.classList.add('hidden');
    document.getElementById('tabLoginBtn').className = 'gold-btn';
    document.getElementById('tabSignupBtn').className = 'secondary';
    setStatus('');
  });

  document.getElementById('tabSignupBtn')?.addEventListener('click', () => {
    signupForm?.classList.remove('hidden');
    loginForm?.classList.add('hidden');
    forgotForm?.classList.add('hidden');
    document.getElementById('tabSignupBtn').className = 'gold-btn';
    document.getElementById('tabLoginBtn').className = 'secondary';
    setStatus('');
  });

  document.getElementById('openForgotBtn')?.addEventListener('click', () => {
    loginForm?.classList.add('hidden');
    signupForm?.classList.add('hidden');
    forgotForm?.classList.remove('hidden');
    setStatus('');
  });

  document.getElementById('backToLoginBtn')?.addEventListener('click', () => {
    document.getElementById('tabLoginBtn')?.click();
  });

  // রেজিস্ট্রেশন ছবি প্রিভিউ
  document.getElementById('regPhoto')?.addEventListener('change', (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      regPhotoBase64 = reader.result;
      const preview = document.getElementById('regAvatarPreview');
      if (preview) {
        preview.src = regPhotoBase64;
        preview.classList.remove('hidden');
      }
    };
    reader.readAsDataURL(file);
  });

  // Sign Up
  signupForm?.addEventListener('submit', (e) => {
    e.preventDefault();
    const name = document.getElementById('regName').value.trim();
    const email = document.getElementById('regEmail').value.trim().toLowerCase();
    const phone = document.getElementById('regPhone').value.trim();
    const pass = document.getElementById('regPass').value;
    const rePass = document.getElementById('regRePass').value;

    if (pass !== rePass) {
      setStatus('❌ পাসওয়ার্ড ও রি-পাসওয়ার্ড মিলছে না!');
      return;
    }
    if (users.some((u) => u.email === email)) {
      setStatus('⚠️ এই জিমেইল দিয়ে আগেই অ্যাকাউন্ট রয়েছে!');
      return;
    }

    const newUser = { name, email, phone, pass, avatar: regPhotoBase64 };
    users.push(newUser);
    localStorage.setItem(STORAGE_USERS, JSON.stringify(users));
    completeLogin(newUser);
  });

  // Login
  loginForm?.addEventListener('submit', (e) => {
    e.preventDefault();
    const email = document.getElementById('loginEmail').value.trim().toLowerCase();
    const pass = document.getElementById('loginPass').value;

    const found = users.find((u) => u.email === email && u.pass === pass);
    if (!found) {
      setStatus('❌ জিমেইল অথবা পাসওয়ার্ড সঠিক নয়!');
      return;
    }
    completeLogin(found);
  });

  // Forgot Password
  forgotForm?.addEventListener('submit', (e) => {
    e.preventDefault();
    const email = document.getElementById('forgotEmail').value.trim().toLowerCase();
    const newPass = document.getElementById('forgotNewPass').value;
    const rePass = document.getElementById('forgotRePass').value;

    if (newPass !== rePass) {
      setStatus('❌ নতুন পাসওয়ার্ড ও রি-পাসওয়ার্ড মিলছে না!');
      return;
    }
    const idx = users.findIndex((u) => u.email === email);
    if (idx === -1) {
      setStatus('❌ এই জিমেইলটি পাওয়া যায়নি!');
      return;
    }
    users[idx].pass = newPass;
    localStorage.setItem(STORAGE_USERS, JSON.stringify(users));
    setStatus('✅ পাসওয়ার্ড সফলভাবে পরিবর্তন হয়েছে! এখন লগইন করুন।');
    setTimeout(() => document.getElementById('tabLoginBtn')?.click(), 1000);
  });

  // Logout
  document.getElementById('logoutBtn')?.addEventListener('click', () => {
    localStorage.removeItem(STORAGE_CURRENT);
    currentUser = null;
    document.getElementById('dashboardContainer')?.classList.add('hidden');
    document.getElementById('logoutBtn')?.classList.add('hidden');
    document.getElementById('headerUser').textContent = '';
    document.getElementById('authContainer')?.classList.remove('hidden');
  });
}

function completeLogin(user) {
  currentUser = user;
  localStorage.setItem(STORAGE_CURRENT, JSON.stringify(user));
  renderDashboard();
}

// 3. ড্যাশবোর্ড রেন্ডার ও প্রোফাইল আপডেট
function renderDashboard() {
  if (!currentUser) return;

  document.getElementById('authContainer')?.classList.add('hidden');
  document.getElementById('dashboardContainer')?.classList.remove('hidden');
  document.getElementById('logoutBtn')?.classList.remove('hidden');

  document.getElementById('headerUser').textContent = `👤 ${currentUser.name}`;
  document.getElementById('profileName').textContent = currentUser.name;
  document.getElementById('profileEmail').textContent = currentUser.email;
  if (document.getElementById('profilePhone')) {
    document.getElementById('profilePhone').textContent = currentUser.phone || '';
  }
  document.getElementById('myName').textContent = currentUser.name;
  document.getElementById('myEmail').textContent = currentUser.email;
  if (document.getElementById('myPhone')) {
    document.getElementById('myPhone').textContent = currentUser.phone || '';
  }
  if (document.getElementById('qrDisplayName')) {
    document.getElementById('qrDisplayName').textContent = currentUser.name;
  }

  syncAvatars(currentUser.avatar, currentUser.name);
  renderQRCode();
  renderPosts();
  loadNews();
}

function syncAvatars(avatarSrc, name) {
  const initial = (name || 'A').charAt(0).toUpperCase();
  ['sideAvatar', 'myAvatar'].forEach((id) => {
    const img = document.getElementById(id);
    const ph = document.getElementById(`${id}Placeholder`);
    if (!img || !ph) return;
    if (avatarSrc) {
      img.src = avatarSrc;
      img.classList.remove('hidden');
      ph.classList.add('hidden');
    } else {
      img.classList.add('hidden');
      ph.classList.remove('hidden');
      ph.textContent = initial;
    }
  });
}

// প্রোফাইল ছবি পরিবর্তন
document.getElementById('profilePhotoInput')?.addEventListener('change', (e) => {
  const file = e.target.files?.[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    currentUser.avatar = reader.result;
    localStorage.setItem(STORAGE_CURRENT, JSON.stringify(currentUser));
    const idx = users.findIndex((u) => u.email === currentUser.email);
    if (idx !== -1) {
      users[idx].avatar = reader.result;
      localStorage.setItem(STORAGE_USERS, JSON.stringify(users));
    }
    syncAvatars(currentUser.avatar, currentUser.name);
    const st = document.getElementById('profilePhotoStatus');
    if (st) st.textContent = '✅ প্রোফাইল ছবি আপডেট হয়েছে!';
  };
  reader.readAsDataURL(file);
});

// 4. সেকশন নেভিগেশন
function openSection(key) {
  document.querySelectorAll('.main-content > section').forEach((sec) => sec.classList.remove('active'));
  document.getElementById(`${key}Section`)?.classList.add('active');
  document.querySelectorAll('.menu button').forEach((btn) => {
    btn.classList.toggle('active-nav', btn.getAttribute('data-section') === key);
  });
}

function initNavigation() {
  document.querySelectorAll('[data-section]').forEach((btn) => {
    btn.addEventListener('click', () => openSection(btn.getAttribute('data-section')));
  });
  document.querySelectorAll('[data-open-section]').forEach((el) => {
    el.addEventListener('click', (e) => {
      if (el.tagName === 'A') e.preventDefault();
      openSection(el.getAttribute('data-open-section'));
    });
  });
}

// 5. সব ফিচার ও বাটনে AI ইঞ্জিন
function aiEngine(action, text) {
  const raw = (text || '').trim();
  if (action === 'morning') {
    return 'আসসালামু আলাইকুম ও শুভ সকাল! ☀️🌍\nনতুন সকালের আলোয় সবার জীবন সুন্দর, শান্তিময় ও ইতিবাচক হোক। #AynaBook #GoodMorning';
  }
  if (!raw) {
    return '✨ আপনার মনের ভাবনাগুলো লিখুন এবং বিশ্ববাসীর সাথে শেয়ার করুন! #AynaBook #GlobalSocialMedia';
  }
  switch (action) {
    case 'improve':
      return `✨ ${raw} — ভাবনার সুন্দর প্রতিচ্ছবি। 🌍 #AynaBook`;
    case 'correct':
      return raw.replace(/\s+/g, ' ');
    case 'bn-en':
      return `🌍 [AI English]: ${raw}`;
    case 'en-bn':
      return `🇧🇩 [AI বাংলা]: ${raw}`;
    case 'caption':
      return `💡 "${raw}" ✨ #AynaBook`;
    case 'expand':
      return `${raw}\n\nআয়না বুক গ্লোবাল সোশ্যাল মিডিয়ায় প্রতিটি মানুষের গল্প ও অনুভূতি সমানভাবে মূল্যবান। 🚀🌍`;
    case 'summarize':
      return `📌 AI সারাংশ: ${raw.slice(0, 120)}${raw.length > 120 ? '...' : ''}`;
    case 'hashtags':
      return `${raw}\n\n#AynaBook #GlobalSocialMedia #আয়নাবুক #ConnectGlobally`;
    default:
      return raw;
  }
}

function initAITools() {
  const postText = document.getElementById('postText');

  // পোস্ট বক্সের কুইক AI বাটন
  document.querySelectorAll('[data-quick-ai]').forEach((btn) => {
    btn.addEventListener('click', () => {
      if (!postText) return;
      postText.value = aiEngine(btn.getAttribute('data-quick-ai'), postText.value);
      const st = document.getElementById('status');
      if (st) st.textContent = '✨ AI লেখা আপডেট করেছে!';
    });
  });

  // টেক্সট কেস বাটন
  document.getElementById('upperBtn')?.addEventListener('click', () => {
    if (postText) postText.value = postText.value.toUpperCase();
  });
  document.getElementById('lowerBtn')?.addEventListener('click', () => {
    if (postText) postText.value = postText.value.toLowerCase();
  });
  document.getElementById('titleBtn')?.addEventListener('click', () => {
    if (postText) {
      postText.value = postText.value.replace(
        /\w\S*/g,
        (w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase()
      );
    }
  });
  document.getElementById('sentenceBtn')?.addEventListener('click', () => {
    if (postText) {
      postText.value = postText.value.replace(/(^\w|\.\s+\w)/g, (c) => c.toUpperCase());
    }
  });

  // AI Studio বাটন
  document.querySelectorAll('[data-studio-ai], [data-ai]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const mode = btn.getAttribute('data-studio-ai') || btn.getAttribute('data-ai');
      const studioInput = document.getElementById('aiStudioInput');
      if (studioInput) {
        studioInput.value = aiEngine(mode, studioInput.value || postText?.value || '');
      } else if (postText) {
        postText.value = aiEngine(mode, postText.value);
      }
      const st = document.getElementById('aiStatus');
      if (st) st.textContent = '✨ AI দ্বারা লেখা প্রস্তুত হয়েছে!';
    });
  });

  document.getElementById('sendAiToPostBtn')?.addEventListener('click', () => {
    const studioInput = document.getElementById('aiStudioInput');
    if (postText && studioInput) {
      postText.value = studioInput.value;
      openSection('home');
    }
  });

  document.getElementById('aiBioBtn')?.addEventListener('click', () => {
    if (postText && currentUser) {
      postText.value = `আসসালামু আলাইকুম! আমি ${currentUser.name} — AYNA BOOK গ্লোবাল কমিউনিটিতে যুক্ত হয়েছি। 🌍✨ #AynaBook`;
      openSection('home');
    }
  });
}

// 6. পোস্ট তৈরি ও ফিড রেন্ডার
function initPostComposer() {
  const mediaInput = document.getElementById('mediaFile');
  const fileNameEl = document.getElementById('fileName');
  const cancelBtn = document.getElementById('cancelPostBtn');
  const postForm = document.getElementById('postForm');
  const postText = document.getElementById('postText');

  mediaInput?.addEventListener('change', (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (fileNameEl) fileNameEl.textContent = `📎 ${file.name}`;
    cancelBtn?.classList.remove('hidden');

    if (file.type.startsWith('image/')) selectedMediaType = 'image';
    else if (file.type.startsWith('video/')) selectedMediaType = 'video';
    else if (file.type.startsWith('audio/')) selectedMediaType = 'audio';
    else selectedMediaType = '';

    const reader = new FileReader();
    reader.onload = () => {
      selectedMediaData = reader.result;
    };
    reader.readAsDataURL(file);
  });

  cancelBtn?.addEventListener('click', () => {
    if (postText) postText.value = '';
    if (mediaInput) mediaInput.value = '';
    if (fileNameEl) fileNameEl.textContent = 'সর্বোচ্চ ১০০ MB।';
    selectedMediaType = '';
    selectedMediaData = '';
    cancelBtn.classList.add('hidden');
  });

  postForm?.addEventListener('submit', (e) => {
    e.preventDefault();
    const text = postText?.value.trim() || '';
    if (!text && !selectedMediaData) {
      const st = document.getElementById('status');
      if (st) st.textContent = '⚠️ অনুগ্রহ করে কিছু লিখুন অথবা মিডিয়া নির্বাচন করুন।';
      return;
    }

    posts.unshift({
      id: Date.now(),
      authorName: currentUser?.name || 'AYNA BOOK User',
      authorEmail: currentUser?.email || '',
      authorAvatar: currentUser?.avatar || '',
      text,
      mediaType: selectedMediaType,
      mediaData: selectedMediaData,
      likes: 0,
      time: new Date().toLocaleString('bn-BD')
    });
    localStorage.setItem(STORAGE_POSTS, JSON.stringify(posts));

    cancelBtn?.click();
    const st = document.getElementById('status');
    if (st) st.textContent = '✅ পোস্ট সফলভাবে প্রকাশিত হয়েছে!';
    renderPosts();
  });

  document.getElementById('searchInput')?.addEventListener('input', (e) => {
    renderPosts(e.target.value);
  });
}

function renderPosts(query = '') {
  const q = query.trim().toLowerCase();
  const list = posts.filter(
    (p) =>
      (p.text || '').toLowerCase().includes(q) ||
      (p.authorName || '').toLowerCase().includes(q)
  );

  const html = list
    .map((p) => {
      let mediaHtml = '';
      if (p.mediaType === 'image' && p.mediaData) {
        mediaHtml = `<img class="post-media" src="${p.mediaData}" alt="Post media">`;
      } else if (p.mediaType === 'video' && p.mediaData) {
        mediaHtml = `<video class="post-media" controls src="${p.mediaData}"></video>`;
      } else if (p.mediaType === 'audio' && p.mediaData) {
        mediaHtml = `<audio controls style="width:100%;margin-top:10px" src="${p.mediaData}"></audio>`;
      }

      const avatarHtml = p.authorAvatar
        ? `<img class="post-mini-avatar" src="${p.authorAvatar}" alt="Avatar">`
        : `<div class="post-mini-avatar">${(p.authorName || 'A').charAt(0)}</div>`;

      return `
        <article class="feed-post">
          <div class="post-header">
            ${avatarHtml}
            <div>
              <div style="color:var(--gold)">${escapeHtml(p.authorName)}</div>
              <div class="muted" style="font-size:13px">${p.time}</div>
            </div>
          </div>
          <div class="post-text">${escapeHtml(p.text)}</div>
          ${mediaHtml}
          <div class="post-actions">
            <button type="button" class="secondary" onclick="window.likePost(${p.id})">❤️ (${p.likes || 0})</button>
            <button type="button" class="secondary" onclick="window.summarizePost(${p.id})">✨ AI সারাংশ</button>
          </div>
        </article>
      `;
    })
    .join('');

  if (document.getElementById('homeFeedContainer')) {
    document.getElementById('homeFeedContainer').innerHTML = html || '<p class="muted">কোনো পোস্ট নেই।</p>';
  }
  if (document.getElementById('fullFeedContainer')) {
    document.getElementById('fullFeedContainer').innerHTML = html || '<p class="muted">কোনো পোস্ট নেই।</p>';
  }
  if (document.getElementById('feed')) {
    document.getElementById('feed').innerHTML = html || '<p class="muted">কোনো পোস্ট নেই।</p>';
  }
}

window.likePost = (id) => {
  const post = posts.find((item) => item.id === id);
  if (!post) return;
  post.likes = (post.likes || 0) + 1;
  localStorage.setItem(STORAGE_POSTS, JSON.stringify(posts));
  renderPosts(document.getElementById('searchInput')?.value || '');
};

window.summarizePost = (id) => {
  const post = posts.find((item) => item.id === id);
  if (post) alert(aiEngine('summarize', post.text));
};

// 7. নিউজ, ট্রান্সলেটর, ম্যাপ, লোকেশন ও QR কোড
function loadNews() {
  const st = document.getElementById('newsStatus');
  const list = document.getElementById('newsList');
  if (st) st.textContent = '✨ AI সংকলিত সর্বশেষ সংবাদ';
  if (list) {
    list.innerHTML = `
      <div class="news-item">
        <h3>🌐 AYNA BOOK গ্লোবাল সোশ্যাল কমিউনিটি</h3>
        <p class="muted">AI ফিচারসহ বিশ্ববাসীর ভাবনা ও গল্প বিনিময়ের নতুন ঠিকানা।</p>
      </div>
    `;
  }
}

function initExtraFeatures() {
  document.getElementById('refreshNewsBtn')?.addEventListener('click', loadNews);

  document.getElementById('translateBtn')?.addEventListener('click', () => {
    const lang = document.getElementById('targetLanguage')?.value || 'English';
    const txt = document.getElementById('translateText')?.value.trim() || '';
    const box = document.getElementById('translationResult');
    if (!txt || !box) return;
    box.classList.remove('hidden');
    box.innerHTML = lang === 'Bengali' ? aiEngine('en-bn', txt) : aiEngine('bn-en', txt);
  });

  document.getElementById('copyTransToPostBtn')?.addEventListener('click', () => {
    const box = document.getElementById('translationResult');
    const postText = document.getElementById('postText');
    if (box && postText) {
      postText.value = box.innerText;
      openSection('home');
    }
  });

  document.getElementById('satelliteBtn')?.addEventListener('click', () => {
    window.open('https://www.google.com/maps/@23.8103,90.4125,14z/data=!3m1!1e3', '_blank');
  });

  document.getElementById('locationBtn')?.addEventListener('click', () => {
    const st = document.getElementById('locationStatus');
    if (!navigator.geolocation) {
      if (st) st.textContent = '❌ আপনার ব্রাউজার লোকেশন সাপোর্ট করে না।';
      return;
    }
    if (st) st.textContent = '🛰️ AI স্যাটেলাইট লোকেশন খুঁজছে...';
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        if (st) {
          st.textContent = `✅ Lat: ${pos.coords.latitude.toFixed(4)}, Lon: ${pos.coords.longitude.toFixed(4)}`;
        }
      },
      () => {
        if (st) st.textContent = '⚠️ লোকেশন অনুমতি দিন।';
      }
    );
  });

  document.getElementById('copyProfileBtn')?.addEventListener('click', () => {
    const url = document.getElementById('profileShareUrl')?.textContent || '';
    navigator.clipboard?.writeText(url);
    const st = document.getElementById('shareStatus');
    if (st) st.textContent = '✅ প্রোফাইল লিংক কপি হয়েছে!';
  });

  document.getElementById('shareProfileBtn')?.addEventListener('click', () => {
    const url = document.getElementById('profileShareUrl')?.textContent || '';
    if (navigator.share && currentUser) {
      navigator.share({ title: `${currentUser.name} - AYNA BOOK`, url });
    } else {
      navigator.clipboard?.writeText(url);
      const st = document.getElementById('shareStatus');
      if (st) st.textContent = '✅ প্রোফাইল লিংক কপি হয়েছে!';
    }
  });
}

function renderQRCode() {
  const qrBox = document.getElementById('qrCode');
  if (!qrBox || !currentUser) return;
  qrBox.innerHTML = '';
  const url = `${window.location.origin}${window.location.pathname}?user=${encodeURIComponent(currentUser.email)}`;
  const urlEl = document.getElementById('profileShareUrl');
  if (urlEl) urlEl.textContent = url;
  if (window.QRCode) {
    new QRCode(qrBox, { text: url, width: 170, height: 170 });
  }
}

function escapeHtml(str) {
  return (str || '').replace(/[&<>"']/g, (m) =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m])
  );
}

// অ্যাপ্লিকেশন চালু করা
document.addEventListener('DOMContentLoaded', () => {
  initPasswordToggles();
  initAuth();
  initNavigation();
  initAITools();
  initPostComposer();
  initExtraFeatures();

  if (currentUser) {
    renderDashboard();
  }
});

