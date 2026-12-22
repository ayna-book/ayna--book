<!DOCTYPE html>
<html lang="bn" dir="ltr">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover">
  <meta name="theme-color" content="#05070d">
  <title>AYNA BOOK</title>
  <style>
    :root{--bg:#05070d;--panel:#0b0f1b;--elev:#12182b;--gold:#ffd700;--gold2:#fff176;--text:#fff;--muted:#d6d0be;--ok:#22c55e;--line:rgba(255,215,0,.85)}
    body.light-mode{--bg:#f4f6fb;--panel:#fff;--elev:#eef2f8;--text:#111827;--muted:#4b5563;--line:#b45309}
    *{box-sizing:border-box}
    body{margin:0;background:var(--bg);color:var(--text);font-family:system-ui,-apple-system,"Noto Sans Bengali",sans-serif;padding-bottom:105px}
    .wrap{width:min(1180px,100%);margin:auto;padding:10px}
    .card,.feature{background:var(--panel);border:1.5px solid var(--line);border-radius:14px;padding:14px;margin:10px 0}
    .hero-header{display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:12px}
    .dots4-btn{min-width:52px;height:48px;border-radius:12px;border:1.5px solid var(--gold2);background:linear-gradient(180deg,#fff176,#ffd700 45%,#a87400);color:#090b10;font-weight:900;cursor:pointer}
    .brand-3d{margin:0;font-size:clamp(28px,6vw,48px);font-weight:900;background:linear-gradient(180deg,#fffbe0,#ffd700 50%,#b47800);-webkit-background-clip:text;background-clip:text;color:transparent;filter:drop-shadow(0 3px 0 #4d3200)}
    .drawer-menu{display:none;width:100%;margin-top:10px;padding:12px;border-radius:12px;background:var(--elev);border:1.5px solid var(--line)}
    .drawer-menu.open{display:block}
    .btn-3d{background:linear-gradient(180deg,#fff176,#ffd700 45%,#a87400);color:#090b10;font-weight:900;border:1.5px solid var(--gold2);border-radius:12px;padding:10px 13px;cursor:pointer}
    .btn-mini{padding:7px 11px;font-size:13px}
    .row{display:flex;flex-wrap:wrap;gap:8px;align-items:center}
    .between{display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap}
    .grid-2{display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:12px}
    input,textarea,select{width:100%;background:#060912;color:#fff;border:1.5px solid var(--line);border-radius:10px;padding:10px}
    body.light-mode input,body.light-mode textarea,body.light-mode select{background:#f8fafc;color:#111827}
    .swipe-viewport{overflow:hidden;width:100%;touch-action:pan-y}
    .swipe-track{display:flex;width:600%;transition:transform .25s ease}
    .swipe-track.dragging{transition:none}
    .page{width:16.6666%;flex:0 0 16.6666%}
    .avatar{width:42px;height:42px;border-radius:50%;object-fit:cover;border:2px solid var(--gold)}
    .post-media{width:100%;max-height:420px;border-radius:12px;margin-top:10px;object-fit:cover;background:#000}
    .post-menu-wrap{position:relative}
    .dots-popover{display:none;position:absolute;right:0;top:110%;z-index:30;background:var(--elev);border:1.5px solid var(--line);border-radius:10px;padding:6px;gap:6px}
    .dots-popover.open{display:flex;flex-direction:column}
    .action-bar,.comment-box{display:flex;flex-wrap:wrap;gap:8px;margin-top:10px;padding-top:10px;border-top:1px solid rgba(255,215,0,.25)}
    .comment-item{width:100%;padding:8px 10px;border-radius:10px;background:var(--elev)}
    .lamp-2px{width:12px;height:12px;border-radius:50%;border:2px solid #bbf7d0;background:#334155;display:inline-block}
    .lamp-2px.on{background:var(--ok);box-shadow:0 0 10px var(--ok)}
    .online-pill{display:inline-flex;align-items:center;gap:6px;padding:6px 10px;border-radius:999px;border:1.5px solid var(--line);background:var(--elev);font-size:13px;font-weight:800}
    .muted{color:var(--muted);font-size:13px}
    .toast{position:fixed;right:14px;bottom:92px;z-index:120;display:none;background:var(--elev);border:1.5px solid var(--gold);border-radius:12px;padding:10px 14px}
    .bottom-nav{position:fixed;left:0;right:0;bottom:0;z-index:50;display:grid;grid-template-columns:repeat(6,1fr);gap:4px;padding:6px;background:var(--bg);border-top:1.5px solid var(--line)}
    .bottom-nav button{min-height:58px;font-size:12px}
    .sr-only{position:fixed;left:-9999px;width:1px;height:1px;overflow:hidden}
  </style>
</head>
<body>
<div id="aynaLiveAnnouncer" class="sr-only" aria-live="assertive" aria-atomic="true"></div>
<div class="wrap">
  <header class="card hero-header">
    <div class="row">
      <button class="dots4-btn" type="button" id="drawerBtn">::::</button>
      <h1 class="brand-3d">AYNA BOOK</h1>
    </div>
    <div class="row">
      <span class="online-pill"><span class="lamp-2px" id="onlineLamp"></span><span id="onlineText">Offline</span></span>
      <span class="online-pill" id="clockText">--:--:--</span>
      <button class="btn-3d btn-mini" type="button" id="speakClockBtn">🔊</button>
      <button class="btn-3d btn-mini" type="button" id="themeBtn">🌓</button>
      <span class="online-pill" id="firebaseStatusChip">সদস্য</span>
    </div>
    <nav class="drawer-menu" id="drawerMenu">
      <div class="row">
        <button class="btn-3d btn-mini" type="button" data-p="0">Feed</button>
        <button class="btn-3d btn-mini" type="button" data-p="1">Alarm</button>
        <button class="btn-3d btn-mini" type="button" data-p="2">DM</button>
        <button class="btn-3d btn-mini" type="button" data-p="3">Market</button>
        <button class="btn-3d btn-mini" type="button" data-p="4">150km</button>
        <button class="btn-3d btn-mini" type="button" data-p="5">Officer</button>
        <select id="langSelect" style="width:auto"><option value="bn-BD">bn-BD</option><option value="en-US">en-US</option></select>
      </div>
      <div class="grid-2" style="margin-top:8px">
        <input id="profileNameInput" placeholder="আপনার নাম">
        <div class="row">
          <label class="btn-3d btn-mini" style="cursor:pointer">ছবি<input type="file" id="profileAvatarInput" accept="image/*" hidden></label>
          <button class="btn-3d btn-mini" type="button" id="saveProfileBtn">Save</button>
        </div>
      </div>
    </nav>
  </header>

  <main class="swipe-viewport">
    <div class="swipe-track" id="swipeTrack">
      <section class="page active" data-page-title="Feed">
        <div class="card">
          <div class="grid-2">
            <input type="email" id="authEmail" placeholder="Email (e.g. name@gmail.com)" autocomplete="email">
            <input type="password" id="authPassword" placeholder="Password (min 6 chars)" autocomplete="current-password">
          </div>
          <div class="row" style="margin-top:8px">
            <button class="btn-3d btn-mini" type="button" id="loginEmailBtn">Login</button>
            <button class="btn-3d btn-mini" type="button" id="registerEmailBtn">Register</button>
            <button class="btn-3d btn-mini" type="button" id="logoutBtn">Logout</button>
            <span class="online-pill" id="authUserStatus">সদস্য</span>
          </div>
        </div>

        <div class="card">
          <div class="between">
            <div class="row"><img id="currentUserAvatar" class="avatar" alt=""><strong id="currentUserName">সদস্য</strong></div>
            <div class="row">
              <select id="postPrivacy" style="width:auto"><option value="Public">Public</option><option value="Friends">Friends</option></select>
              <button class="btn-3d btn-mini" type="button" id="micBtn">🎙️</button>
              <button class="btn-3d btn-mini" type="button" id="postBtn">Post</button>
            </div>
          </div>
          <textarea id="postInput" rows="3" placeholder="লিখুন..." style="margin-top:8px"></textarea>
          <div class="row" style="margin-top:8px">
            <label class="btn-3d btn-mini" style="cursor:pointer">🖼️<input type="file" id="postImageInput" accept="image/*" hidden></label>
            <label class="btn-3d btn-mini" style="cursor:pointer">🎵<input type="file" id="postAudioInput" accept="audio/*" hidden></label>
            <label class="btn-3d btn-mini" style="cursor:pointer">🎬<input type="file" id="postVideoInput" accept="video/*" hidden></label>
            <button class="btn-3d btn-mini" type="button" id="liveCamToggleBtn">🔴 Live</button>
            <button class="btn-3d btn-mini" type="button" id="clearMediaBtn">✖</button>
          </div>
          <progress id="uploadProgress" value="0" max="100" hidden style="width:100%;margin-top:8px"></progress>
          <div id="liveStage" style="display:none;margin-top:8px">
            <video id="livePreview" autoplay playsinline muted class="post-media" style="max-height:220px"></video>
            <div class="row" style="margin-top:6px">
              <button class="btn-3d btn-mini" type="button" id="recordClipBtn">⏺️ 15s</button>
              <button class="btn-3d btn-mini" type="button" id="stopLiveBtn">⏹️</button>
            </div>
          </div>
          <div id="composerPreview"></div>
        </div>
        <div id="feedList"></div>
      </section>

      <section class="page" data-page-title="Alarm">
        <div class="card">
          <strong>⏰ Native Alarm</strong>
          <div class="row" style="margin-top:8px">
            <label><input type="checkbox" id="nativeAlarmEnabled" style="width:auto"> Enable</label>
            <select id="nativeAlarmInterval" style="width:auto"><option value="0">Daily</option><option value="1">1h</option></select>
            <input type="time" id="nativeAlarmTime" value="07:00" style="width:auto">
            <button class="btn-3d btn-mini" type="button" id="saveNativeAlarmBtn">Save</button>
            <button class="btn-3d btn-mini" type="button" id="openAlarmChannelBtn">Channel</button>
            <button class="btn-3d btn-mini" type="button" id="openDndPolicyBtn">DND</button>
          </div>
        </div>
      </section>

      <section class="page" data-page-title="Messenger">
        <div class="card">
          <div class="between"><strong>💬 Messenger</strong><span class="online-pill" id="dmCallState">Idle</span></div>
          <div class="grid-2" style="margin-top:8px">
            <div class="card">
              <div class="row"><input id="dmFriendInput" placeholder="handle"><button class="btn-3d btn-mini" id="dmAddFriendBtn">Add</button></div>
              <div id="dmFriendsList" style="margin-top:8px"></div>
            </div>
            <div class="card">
              <div class="between">
                <strong id="dmActivePeerLabel">Peer</strong>
                <div class="row">
                  <button class="btn-3d btn-mini" id="dmAudioCallBtn">📞</button>
                  <button class="btn-3d btn-mini" id="dmVideoCallBtn">🎥</button>
                  <button class="btn-3d btn-mini" id="dmAnswerCallBtn">📲</button>
                  <button class="btn-3d btn-mini" id="dmHangupBtn">✖</button>
                </div>
              </div>
              <div class="grid-2" style="margin-top:8px">
                <video id="dmLocalVideo" autoplay playsinline muted style="width:100%;background:#000"></video>
                <video id="dmRemoteVideo" autoplay playsinline style="width:100%;background:#000"></video>
              </div>
              <div id="dmMessagesBox" class="chat-stream" style="max-height:220px;overflow:auto;margin-top:8px"></div>
              <div class="row" style="margin-top:8px">
                <input id="dmMessageInput" placeholder="Message..." style="flex:1">
                <select id="dmTranslateLang" style="width:auto"><option value="">Off</option><option value="bn">BN</option><option value="en">EN</option></select>
                <button class="btn-3d btn-mini" id="dmSendBtn">Send</button>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section class="page" data-page-title="Market">
        <div class="card">
          <div class="between"><strong>🛒 Market (IndexedDB)</strong><span class="online-pill" id="badge_market">MARKET</span></div>
          <div class="row" style="margin-top:8px">
            <input id="marketFeedUrl" placeholder="https://.../market.json" style="flex:1">
            <button class="btn-3d btn-mini" id="marketSyncNowBtn">Sync</button>
            <input type="file" id="marketImportFile" accept=".json,.csv" style="width:auto">
            <input id="marketSearch" placeholder="Search..." style="width:200px">
          </div>
          <div id="marketImportedGrid" class="grid-2" style="margin-top:8px"></div>
          <div class="row" style="margin-top:8px">
            <button class="btn-3d btn-mini" id="mPrev">Prev</button>
            <span id="mPageInfo" class="muted"></span>
            <button class="btn-3d btn-mini" id="mNext">Next</button>
          </div>
        </div>
      </section>

      <section class="page" data-page-title="150km Alerts">
        <div class="card">
          <div class="between"><strong>🛰️ GPS & 150km Alerts</strong><button class="btn-3d btn-mini" id="refreshGpsAlertsBtn">GPS</button></div>
          <div id="gpsStatusText" class="muted" style="margin-top:6px">GPS: অপেক্ষমাণ</div>
          <div class="row" style="margin-top:8px">
            <input id="alertsProxyUrl" placeholder="Verified Alerts JSON URL" style="flex:1">
          </div>
          <pre id="weatherAlertsOutput" class="muted" style="white-space:pre-wrap;margin-top:8px"></pre>
        </div>
      </section>

      <section class="page" data-page-title="Officer">
        <div class="card">
          <strong>📡 Streams & Officer</strong>
          <div class="row" style="margin-top:8px">
            <input id="presetStreamUrl" placeholder="https://.../stream.m3u8" style="flex:1">
            <button class="btn-3d btn-mini" id="saveStreamPresetBtn">Play</button>
          </div>
          <video id="tvPlayer" controls playsinline style="width:100%;max-height:260px;margin-top:8px;background:#000"></video>
          <pre id="officerAuditOutput" class="muted" style="white-space:pre-wrap;margin-top:8px"></pre>
        </div>
      </section>
    </div>
  </main>
</div>

<div class="toast" id="toastBox"><strong id="toastTitle"></strong><div id="toastBody" class="muted"></div></div>
<nav class="bottom-nav">
  <button class="btn-3d" data-p="0">Feed</button>
  <button class="btn-3d" data-p="1">Alarm</button>
  <button class="btn-3d" data-p="2">DM</button>
  <button class="btn-3d" data-p="3">Market</button>
  <button class="btn-3d" data-p="4">150km</button>
  <button class="btn-3d" data-p="5">Officer</button>
</nav>
<script type="module" src="./app.js"></script>
</body>
</html>