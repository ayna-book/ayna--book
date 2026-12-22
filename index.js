<!doctype html>
<html lang="bn">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover" />
  <title>AYNA BOOK</title>
  <link rel="stylesheet" href="./styles.css" />
  <style>
    :root {
      --bg: #070b16;
      --card: #10172a;
      --gold: #f5c400;
      --gold2: #9e6b00;
      --txt: #ffffff;
      --font-scale: 1;
    }
    * { box-sizing: border-box; color: var(--txt); }
    html, body {
      margin: 0; padding: 0; background: var(--bg);
      font-family: system-ui, -apple-system, sans-serif;
      font-size: calc(15px * var(--font-scale));
      overflow-x: hidden;
    }
    .ayna-header {
      position: sticky; top: 0; z-index: 60;
      display: flex; align-items: center; gap: 14px;
      padding: 12px 14px; background: #0b1120;
      border-bottom: 2px solid var(--gold);
    }
    .plain-menu-btn {
      background: none; border: none; padding: 6px 8px;
      font-size: 28px; line-height: 1; cursor: pointer;
      user-select: none; -webkit-user-select: none;
    }
    .title-3d {
      margin: 0; font-size: clamp(28px, 8vw, 42px); font-weight: 950;
      letter-spacing: 1px; text-transform: uppercase;
      text-shadow:
        0 1px 0 #e2e8f0, 0 2px 0 #cbd5e1, 0 4px 0 #64748b,
        0 7px 0 #334155, 0 12px 24px rgba(245, 196, 0, 0.55);
    }
    .drawer {
      position: fixed; top: 0; left: 0; width: min(92vw, 390px); height: 100dvh; z-index: 90;
      background: var(--card); border-right: 2px solid var(--gold); padding: 16px;
      transform: translateX(-106%); transition: transform .2s ease; overflow-y: auto;
    }
    .drawer.open { transform: translateX(0); }
    .stage { height: calc(100dvh - 146px); overflow: hidden; position: relative; touch-action: pan-y; }
    .pages { display: flex; width: 600%; height: 100%; transition: transform .22s ease; }
    .pages.dragging { transition: none; }
    .page { width: 16.6667%; height: 100%; overflow-y: auto; padding: 12px 12px 58px; }
    .card { background: var(--card); border: 2px solid var(--gold2); border-radius: 16px; padding: 14px; margin-bottom: 12px; }
    .composer-half {
      min-height: 50dvh;
      display: flex; flex-direction: column; justify-content: space-between; gap: 10px;
    }
    .composer-actions {
      position: relative; z-index: 40;
      display: flex; flex-wrap: wrap; gap: 8px;
      user-select: none; -webkit-user-select: none; -webkit-touch-callout: none; touch-action: manipulation;
    }
    .row { display: flex; gap: 8px; flex-wrap: wrap; align-items: center; }
    .grid-2 { display: grid; grid-template-columns: repeat(auto-fit, minmax(180px, 1fr)); gap: 10px; }
    .muted { opacity: .88; font-size: 13px; }
    input, select, textarea, button {
      border-radius: 12px; border: 1px solid var(--gold2);
      background: #0b1120; padding: 10px 12px; font-size: inherit;
    }
    button {
      cursor: pointer; font-weight: 800;
      user-select: none; -webkit-user-select: none; -webkit-touch-callout: none; touch-action: manipulation;
    }
    button.gold {
      background: linear-gradient(180deg, #ffe066, #9e6b00);
      text-shadow: 0 1px 2px #000; position: relative; z-index: 20;
    }
    .avatar { width: 52px; height: 52px; border-radius: 50%; object-fit: cover; border: 2px solid var(--gold); }
    video, audio { width: 100%; border-radius: 12px; margin-top: 8px; background: #000; }
    table { width: 100%; border-collapse: collapse; margin-top: 8px; font-size: 13px; }
    th, td { border-bottom: 1px solid rgba(245,196,0,.25); padding: 6px; text-align: left; }
    pre { white-space: pre-wrap; word-break: break-word; background: #060913; padding: 10px; border-radius: 12px; font-size: 12px; }
    .dock {
      position: fixed; left: 0; right: 0; bottom: 0; z-index: 60;
      display: grid; grid-template-columns: repeat(6, minmax(0, 1fr)); gap: 6px;
      padding: 8px 8px calc(8px + env(safe-area-inset-bottom));
      background: #070b16; border-top: 2px solid var(--gold2);
    }
    .dock button {
      min-width: 0; padding: 11px 4px; font-size: 12px;
      background: linear-gradient(180deg, #ffe066, #9e6b00); text-shadow: 0 1px 2px #000;
    }
    .dock button.active { outline: 3px solid #fff; }
  </style>
</head>
<body>
  <div id="aynaLiveAnnouncer" aria-live="assertive" style="position:absolute;width:1px;height:1px;overflow:hidden;"></div>

  <header class="ayna-header">
    <button id="menuBarBtn" class="plain-menu-btn" type="button" aria-label="মেনু ও সেটিংস">☰</button>
    <h1 class="title-3d">AYNA BOOK</h1>
  </header>

  <aside id="settingsDrawer" class="drawer" aria-label="অ্যাপ ও প্রোফাইল সেটিংস">
    <div class="row" style="justify-content:space-between">
      <div class="row">
        <img id="drawerAvatarPreview" class="avatar" alt="" />
        <div>
          <strong id="currentUserName">Member</strong>
          <div id="authStatusText" class="muted">Ready</div>
        </div>
      </div>
      <button id="closeDrawerBtn" type="button">✕</button>
    </div>

    <hr style="border-color:var(--gold2)" />
    <strong>প্রোফাইল ও রেজিস্ট্রেশন</strong>
    <div class="grid-2" style="margin-top:8px">
      <label>ছবি আপলোড <input id="regAvatarInput" type="file" accept="image/*" /></label>
      <input id="drawerProfileName" placeholder="প্রোফাইল নাম" />
      <input id="drawerPhone" placeholder="ফোন নম্বর" />
      <input id="regEmail" type="email" placeholder="রেজিস্ট্রেশন ইমেইল" />
      <input id="regPass" type="password" placeholder="পাসওয়ার্ড (৬+)" />
      <input id="regConfirm" type="password" placeholder="রি-পাসওয়ার্ড" />
    </div>
    <div class="row" style="margin-top:8px">
      <button id="drawerSaveProfileBtn" class="gold" type="button">সেভ</button>
      <button id="registerBtn" type="button">Register</button>
      <button id="logoutBtn" type="button">Logout</button>
    </div>

    <hr style="border-color:var(--gold2)" />
    <strong>লগইন (ইমেইল ও পাসওয়ার্ড)</strong>
    <div class="grid-2" style="margin-top:8px">
      <input id="loginEmail" type="email" placeholder="Login ইমেইল" />
      <input id="loginPass" type="password" placeholder="Login পাসওয়ার্ড" />
    </div>
    <div class="row" style="margin-top:8px">
      <button id="loginBtn" class="gold" type="button">Login</button>
      <button id="forgotBtn" type="button">Forgot Password</button>
    </div>

    <hr style="border-color:var(--gold2)" />
    <strong>অ্যাপ সেটিংস ও অন্ধ রিডার</strong>
    <div class="row" style="margin-top:8px">
      <button id="fontSmallerBtn" type="button">A- ছোট</button>
      <button id="fontResetBtn" type="button">A স্বাভাবিক</button>
      <button id="fontLargerBtn" type="button">A+ বড়</button>
    </div>
    <div class="row" style="margin-top:8px">
      <select id="langSelect">
        <option value="bn-BD" selected>বাংলা TTS</option>
        <option value="en-US">English TTS</option>
      </select>
      <button id="blindReaderBtn" class="gold" type="button">অন্ধ রিডার: ON</button>
      <button id="readScreenBtn" type="button">পড়ে শোনান</button>
      <button id="scrollTopBtn" type="button">↑ উপরে</button>
    </div>
  </aside>

  <main id="stage" class="stage">
    <div id="pagesTrack" class="pages">
      <section class="page" data-title="Feed">
        <div class="card composer-half">
          <textarea
            id="postInput"
            rows="6"
            style="width:100%;min-height:170px"
            placeholder="লেখা পোস্ট করুন..."
          ></textarea>
          <div>
            <div class="composer-actions">
              <input id="mediaFileInput" type="file" accept="image/*,audio/*,video/*" />
              <button id="recordAudioBtn" type="button">🎙️ অডিও</button>
              <button id="recordVideoBtn" type="button">🎥 ভিডিও</button>
              <button id="toggleLiveCamBtn" type="button">🔴 লাইভ ভিডিও</button>
              <button id="publishPostBtn" class="gold" type="button" style="min-width:110px">Post</button>
            </div>
            <div id="postStatus" class="muted" style="margin-top:8px;min-height:22px">Ready</div>
            <video id="livePreviewVideo" playsinline autoplay muted style="display:none"></video>
          </div>
        </div>
        <div id="feedList"></div>
      </section>

      <section class="page" data-title="Alarm">
        <div class="card">
          <h3>Talking Clock & Alarm</h3>
          <div class="row">
            <button id="speakNowBtn" class="gold" type="button">এখনকার সময় বলুন</button>
            <button id="readPageBtn" type="button">পেজ পড়ে শোনান</button>
          </div>
        </div>
      </section>

      <section class="page" data-title="DM">
        <div class="card">
          <h3>Messenger</h3>
          <div id="dmMessages"></div>
          <div class="row" style="margin-top:8px">
            <input id="dmInput" style="flex:1" placeholder="মেসেজ..." />
            <button id="dmSendBtn" class="gold" type="button">পাঠান</button>
          </div>
        </div>
      </section>

      <section class="page" data-title="Market">
        <div class="card">
          <h3>All Markets (দৈনিক মূল্যতালিকা)</h3>
          <div class="row">
            <select id="marketCatSelect">
              <option value="ALL">সব মার্কেট</option>
              <option value="Agriculture">কৃষি</option>
              <option value="Construction">নির্মাণ</option>
              <option value="Grocery">মুদি</option>
              <option value="Fish">মাছ</option>
              <option value="Gold">স্বর্ণ</option>
              <option value="EV">EV & Auto</option>
              <option value="Medicine">ঔষধ</option>
            </select>
            <input id="marketSearch" style="flex:1" placeholder="নাম বা মূল্য খুঁজুন..." />
            <button id="loadBulkMarketBtn" class="gold" type="button">দৈনিক Sync</button>
            <button id="openCategorySheetBtn" type="button">আলাদা পাতা</button>
          </div>
          <div id="marketMeta" class="muted" style="margin-top:8px"></div>
          <div id="marketCategorySheet" class="card" style="display:none;margin-top:10px"></div>
          <div id="marketGrid" class="grid-2" style="margin-top:10px"></div>
          <div class="row" style="margin-top:10px">
            <button id="marketPrevBtn" type="button">Prev</button>
            <button id="marketNextBtn" type="button">Next</button>
          </div>
        </div>
      </section>

      <section class="page" data-title="150km">
        <div class="card">
          <h3>Radio / TV Stream</h3>
          <div class="row">
            <input id="streamUrlInput" style="flex:1" placeholder="https://.../stream.m3u8 বা mp3" />
            <button id="playStreamBtn" class="gold" type="button">Play</button>
          </div>
          <audio id="radioAudioPlayer" controls style="width:100%;margin-top:8px"></audio>
        </div>
        <div class="card">
          <h3>GPS Anomaly / Spoof Monitor</h3>
          <button id="checkGpsBtn" type="button">GPS যাচাই</button>
          <pre id="gpsMonitorOut"></pre>
        </div>
        <div class="card">
          <h3>150km Radar & Alerts</h3>
          <button id="fetchAlertsBtn" class="gold" type="button">NOAA + USGS Alerts</button>
          <pre id="alertsOut"></pre>
        </div>
      </section>

      <section class="page" data-title="Officer">
        <div class="card">
          <h3>Module Audit & Repo Manifest</h3>
          <pre id="moduleAuditOut"></pre>
        </div>
      </section>
    </div>
  </main>

  <nav id="bottomDock" class="dock" aria-label="নেভিগেশন">
    <button data-page="0" class="active" type="button">Feed</button>
    <button data-page="1" type="button">Alarm</button>
    <button data-page="2" type="button">DM</button>
    <button data-page="3" type="button">Market</button>
    <button data-page="4" type="button">150km</button>
    <button data-page="5" type="button">Officer</button>
  </nav>

  <script type="module" src="./app.js"></script>
</body>
</html>