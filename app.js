
import { initializeApp } from 'https://www.gstatic.com/firebasejs/11.6.0/firebase-app.js';
import {
  getAuth,
  onAuthStateChanged
} from 'https://www.gstatic.com/firebasejs/11.6.0/firebase-auth.js';

import {
  getDatabase,
  ref,
  push,
  set,
  query,
  limitToLast,
  onValue
} from 'https://www.gstatic.com/firebasejs/11.6.0/firebase-database.js';

const $ = id => document.getElementById(id);

let auth, db, user;

const views = [
  'home', 'profile', 'friends', 'chat', 'media',
  'market', 'agri', 'radio', 'ai', 'settings'
];

function show(v) {
  views.forEach(x => {
    if ($(x)) $(x).classList.toggle('active', x === v);
  });

  if ($('title')) {
    $('title').textContent = ({
      home: 'হোম',
      profile: 'প্রোফাইল',
      friends: 'বন্ধু',
      chat: 'চ্যাট',
      media: 'মিডিয়া',
      market: 'মার্কেটপ্লেস',
      agri: 'কৃষি ও ফসল',
      radio: 'রেডিও ও টিভি',
      ai: 'AI সহকারী',
      settings: 'সেটিংস'
    })[v];
  }

  $('drawer')?.classList.remove('open');
}

document.addEventListener('click', e => {
  const b = e.target.closest('[data-view]');
  if (b) show(b.dataset.view);
});

$('menu')?.addEventListener('click', () => {
  const opened = $('drawer').classList.toggle('open');
  $('menu').setAttribute('aria-expanded', String(opened));
});

$('account')?.addEventListener('click', () => show('profile'));

// PROFILE SETTINGS

const profileFields = [
  'profileName',
  'profileBio',
  'profilePhoto',
  'profileLocation',
  'profileWebsite',
  'profileVisibility'
];

function loadProfile() {
  const p = JSON.parse(
    localStorage.getItem('aynaProfile') || '{}'
  );

  profileFields.forEach(id => {
    if ($(id) && p[id] !== undefined) {
      $(id).value = p[id];
    }
  });
}

$('saveProfile')?.addEventListener('click', () => {
  const p = {};

  profileFields.forEach(id => {
    if ($(id)) p[id] = $(id).value.trim();
  });

  localStorage.setItem('aynaProfile', JSON.stringify(p));

  if ($('profileStatus')) {
    $('profileStatus').textContent =
      'প্রোফাইল সেটিংস এই ডিভাইসে সংরক্ষিত হয়েছে। Firebase profile sync এখনো যুক্ত করা হয়নি।';
  }
});

// APP SETTINGS

function loadAppSettings() {
  const s = JSON.parse(
    localStorage.getItem('aynaAppSettings') || '{}'
  );

  [
    'appLanguage',
    'appTheme',
    'fontScale',
    'defaultPrivacy'
  ].forEach(id => {
    if ($(id) && s[id] !== undefined) {
      $(id).value = s[id];
    }
  });

  if ($('notificationsEnabled') &&
      s.notificationsEnabled !== undefined) {
    $('notificationsEnabled').checked =
      s.notificationsEnabled;
  }

  document.documentElement.dataset.theme =
    s.appTheme || 'dark';

  document.documentElement.dataset.font =
    s.fontScale || 'normal';
}

function saveAppSettings() {
  const s = {};

  [
    'appLanguage',
    'appTheme',
    'fontScale',
    'defaultPrivacy'
  ].forEach(id => {
    if ($(id)) s[id] = $(id).value;
  });

  s.notificationsEnabled =
    $('notificationsEnabled')?.checked || false;

  localStorage.setItem(
    'aynaAppSettings',
    JSON.stringify(s)
  );

  document.documentElement.dataset.theme =
    s.appTheme || 'dark';

  document.documentElement.dataset.font =
    s.fontScale || 'normal';

  if ($('settingsStatus')) {
    $('settingsStatus').textContent =
      'অ্যাপ সেটিংস এই ডিভাইসে সংরক্ষিত হয়েছে।';
  }
}

// FIREBASE AND SERVICE SETTINGS

$('save')?.addEventListener('click', () => {
  try {
    const config = $('firebase').value.trim();

    if (config) JSON.parse(config);

    if (config) {
      localStorage.setItem('aynaFirebase', config);
    } else {
      localStorage.removeItem('aynaFirebase');
    }

    localStorage.setItem(
      'aynaCloud',
      $('cloud').value.trim()
    );

    localStorage.setItem(
      'aynaPreset',
      $('preset').value.trim()
    );

    localStorage.setItem(
      'aynaWorker',
      $('worker').value.trim()
    );

    saveAppSettings();

    $('settingsStatus').textContent =
      'অ্যাপ ও সার্ভিস সেটিংস সংরক্ষিত। Firebase সংযোগের জন্য পেজ রিলোড করুন।';

  } catch (e) {
    $('settingsStatus').textContent =
      'Firebase JSON সঠিক নয়: ' + e.message;
  }
});

function hydrateServiceSettings() {
  $('firebase').value =
    localStorage.getItem('aynaFirebase') || '';

  $('cloud').value =
    localStorage.getItem('aynaCloud') || '';

  $('preset').value =
    localStorage.getItem('aynaPreset') || '';

  $('worker').value =
    localStorage.getItem('aynaWorker') || '';
}

loadProfile();
loadAppSettings();
hydrateServiceSettings();

// ONLINE STATUS

function updateOnline() {
  const led = document.querySelector('.online-status');

  if (led) {
    led.innerHTML =
      '<i aria-hidden="true"></i> ' +
      (navigator.onLine ? 'Online' : 'Offline');

    led.style.color = navigator.onLine
      ? '#a7f7c8'
      : '#ff8b8b';
  }
}

window.addEventListener('online', updateOnline);
window.addEventListener('offline', updateOnline);

updateOnline();

// FIREBASE CONNECTION

function connect() {
  try {
    const c = JSON.parse(
      localStorage.getItem('aynaFirebase') || '{}'
    );

    if (
      !c.apiKey ||
      !c.databaseURL ||
      !c.projectId ||
      !c.appId
    ) return;

    const a = initializeApp(c);

    auth = getAuth(a);
    db = getDatabase(a);

    onAuthStateChanged(auth, u => {
      user = u;

      if (u) loadFeed();
    });

  } catch (e) {
    if ($('postStatus')) {
      $('postStatus').textContent =
        'Firebase Config পরীক্ষা করুন: ' + e.message;
    }
  }
}

// LOAD SOCIAL FEED

function loadFeed() {
  onValue(
    query(ref(db, 'posts'), limitToLast(40)),

    snapshot => {
      $('feed').replaceChildren();

      Object.values(snapshot.val() || {})
        .reverse()
        .forEach(p => {
          const el = document.createElement('article');
          el.className = 'panel';

          const t = document.createElement('p');
          t.textContent = p.text || '';

          el.append(t);

          if (p.mediaUrl) {
            const m = document.createElement(
              p.mediaType === 'image'
                ? 'img'
                : p.mediaType === 'video'
                ? 'video'
                : 'audio'
            );

            m.src = p.mediaUrl;
            m.controls = p.mediaType !== 'image';
            m.style.width = '100%';

            el.append(m);
          }

          $('feed').append(el);
        });
    },

    error => {
      $('postStatus').textContent = error.message;
    }
  );
}

// MEDIA UPLOAD

async function upload(f) {
  const cloud = localStorage.getItem('aynaCloud');
  const preset = localStorage.getItem('aynaPreset');

  if (!cloud || !preset) {
    throw Error(
      'Settings-এ Cloudinary Cloud Name ও Unsigned Preset দিন'
    );
  }

  const type = f.type.startsWith('image/')
    ? 'image'
    : 'video';

  const fd = new FormData();

  fd.append('file', f);
  fd.append('upload_preset', preset);

  const r = await fetch(
    `https://api.cloudinary.com/v1_1/${encodeURIComponent(cloud)}/${type}/upload`,
    {
      method: 'POST',
      body: fd
    }
  );

  const d = await r.json();

  if (!r.ok) {
    throw Error(
      d.error?.message || 'Upload failed'
    );
  }

  return {
    mediaUrl: d.secure_url,

    mediaType: f.type.startsWith('image/')
      ? 'image'
      : f.type.startsWith('audio/')
      ? 'audio'
      : 'video'
  };
}

// PUBLISH POST

$('publish')?.addEventListener('click', async () => {
  try {
    if (!user || !db) {
      throw Error(
        'Firebase config ও authenticated account প্রয়োজন'
      );
    }

    const text = $('post').value.trim();
    const f = $('media').files[0];

    if (!text && !f) {
      throw Error('লেখা বা ফাইল দিন');
    }

    const m = f ? await upload(f) : {};

    await set(
      push(ref(db, 'posts')),
      {
        authorUid: user.uid,
        text,
        createdAt: Date.now(),
        ...m
      }
    );

    $('post').value = '';
    $('media').value = '';

    $('postStatus').textContent =
      'পোস্ট প্রকাশিত';

  } catch (e) {
    $('postStatus').textContent = e.message;
  }
});

// AI ASSISTANT

$('ask')?.addEventListener('click', async () => {
  try {
    const endpoint =
      localStorage.getItem('aynaWorker');

    if (!endpoint) {
      throw Error('AI Worker URL সেট করুন');
    }

    if (!user) {
      throw Error('লগইন প্রয়োজন');
    }

    const r = await fetch(endpoint, {
      method: 'POST',

      headers: {
        'Content-Type': 'application/json',
        'Authorization':
          'Bearer ' + await user.getIdToken()
      },

      body: JSON.stringify({
        prompt: $('prompt').value
      })
    });

    const d = await r.json();

    if (!r.ok) {
      throw Error(d.error || 'AI request failed');
    }

    $('answer').textContent = d.response;

  } catch (e) {
    $('answer').textContent = e.message;
  }
});

// RADIO AND TV PLAYER

$('play')?.addEventListener('click', () => {
  try {
    const u = new URL($('stream').value);

    if (u.protocol !== 'https:') {
      throw Error();
    }

    $('player').src = u.href;
    $('player').play();

  } catch {
    $('answer').textContent =
      'বৈধ HTTPS stream URL দিন';
  }
});

// START APPLICATION

connect();
