// AYNA BOOK — app.js v7.0 REAL — Bengali / English / Rohingya / Arabic
// Firebase + Fingerprint + i18n + Network + Accessible + Post + Chat + AI
// Starlink API লাগে না — সাধারণ ইন্টারনেট (WiFi / Data / Starlink) হলেই চলবে

// ---------- 1. UI HELPERS — Firebase ছাড়াই চলবে ----------
function showToast(m){var t=document.getElementById('toast');if(!t)return; t.innerText=m; t.style.display='block'; setTimeout(function(){t.style.display='none'},3500)}
function showPage(id){document.querySelectorAll('.page').forEach(function(p){p.classList.remove('active')}); var el=document.getElementById(id); if(el) el.classList.add('active'); window.scrollTo(0,0)}
var TITLES=["HOME","EXPLORE WORLD","CREATE POST","MESSENGER","MY PROFILE","EDUCATION","AI CENTER","SATELLITE","HUMANITY","SAFETY CENTER"];
function goInner(n){showPage('innerPage'); document.querySelectorAll('.inner-box').forEach(function(b){b.style.display='none'}); var box=document.getElementById('inner-'+n); if(box) box.style.display='block'; var tt=document.getElementById('innerTitle'); if(tt) tt.innerText=TITLES[n]; if(n===0) loadFeed()}
function esc(s){return String(s||"").replace(/</g,'&lt;').replace(/>/g,'&gt;')}

// ---------- 2. MULTILINGUAL — Bengali / English / Rohingya / Arabic ----------
var I18N = {
 bn:{slogan:"আমার পৃথিবী, আমার গল্প।",create_account:"CREATE ACCOUNT",login:"LOGIN",register:"REGISTER",back:"BACK",forgot:"FORGOT PASSWORD?",guest:"GUEST EXPLORE",finger_login:"ফিঙ্গারপ্রিন্ট দিয়ে লগইন",finger_register:"ফিঙ্গারপ্রিন্ট দিয়ে অ্যাকাউন্ট",online:"অনলাইন — ইন্টারনেট চলছে",offline:"অফলাইন — ইন্টারনেট নেই, তবুও দেখতে পারবে",update_available:"নতুন আপডেট এসেছে",font_size:"ফন্ট সাইজ",contrast:"কনট্রাস্ট",read_aloud:"পড়ে শোনাও"},
 en:{slogan:"My World, My Story.",create_account:"CREATE ACCOUNT",login:"LOGIN",register:"REGISTER",back:"BACK",forgot:"FORGOT PASSWORD?",guest:"GUEST EXPLORE",finger_login:"Login with Fingerprint",finger_register:"Create with Fingerprint",online:"Online — Internet is working",offline:"Offline — No internet, you can still view",update_available:"New update available",font_size:"Font Size",contrast:"Contrast",read_aloud:"Read Aloud"},
 rh:{slogan:"Mur Duniya, Mur Kahani.",create_account:"ACCOUNT BANO",login:"LOGIN",register:"REGISTER",back:"FICCHE",forgot:"PASSWORD BHULI GIYO?",guest:"GUEST SAIBO",finger_login:"Finger de Login",finger_register:"Finger de Account",online:"Online — Internet soler",offline:"Offline — Internet nai, tobu saibo paribo",update_available:"Notun Update Aise",font_size:"Font Size",contrast:"Contrast",read_aloud:"Fori Hunao"},
 ar:{slogan:"عالمي، قصتي.",create_account:"إنشاء حساب",login:"تسجيل الدخول",register:"تسجيل",back:"رجوع",forgot:"نسيت كلمة المرور؟",guest:"استكشاف كضيف",finger_login:"الدخول بالبصمة",finger_register:"إنشاء بالبصمة",online:"متصل — الإنترنت يعمل",offline:"غير متصل — لا يوجد إنترنت",update_available:"تحديث جديد متوفر",font_size:"حجم الخط",contrast:"التباين",read_aloud:"قراءة بصوت عال"}
};
var currentLang = localStorage.getItem('ayna_lang') || 'bn';
function setLang(lang){
  currentLang = lang; localStorage.setItem('ayna_lang', lang);
  var sel = document.getElementById('langSelect'); if(sel) sel.value = lang;
  document.documentElement.lang = lang;
  document.documentElement.dir = (lang==='ar') ? 'rtl' : 'ltr';
  document.querySelectorAll('[data-i18n]').forEach(function(el){
    var key = el.getAttribute('data-i18n');
    if(I18N[lang] && I18N[lang][key]) el.innerText = I18N[lang][key];
  });
  showToast("🌍 Language: " + lang);
}
function applyLangOnLoad(){ setLang(currentLang); }

// ---------- 3. ACCESSIBLE INTERFACE ----------
var baseFont = 20;
function toggleAccess(){ var p=document.getElementById('accessPanel'); p.hidden = !p.hidden; }
function changeFont(d){ baseFont = Math.max(16, Math.min(32, baseFont + d)); document.documentElement.style.setProperty('--font', baseFont+'px'); document.body.style.fontSize = baseFont+'px'; }
function resetFont(){ baseFont=20; document.body.style.fontSize='20px'; }
function setContrast(mode){ document.body.classList.toggle('high-contrast', mode==='high'); showToast(mode==='high' ? "♿ High Contrast ON" : "♿ Normal Contrast"); }
function readAloud(){
  var text = "AYNA BOOK. Amar Prithibi, Amar Golpo. My World, My Story. Mur Duniya, Mur Kahani.";
  try{ var u = new SpeechSynthesisUtterance(text); u.lang = currentLang==='ar' ? 'ar-SA' : currentLang==='en' ? 'en-US' : 'bn-BD'; speechSynthesis.speak(u); }catch(e){ showToast("🔊 Voice এই ফোনে চলছে না"); }
}

// ---------- 4. NETWORK STATUS — Online / Offline / Speed ----------
function updateNet(){
  var bar = document.getElementById('netBar'); if(!bar) return;
  var online = navigator.onLine;
  bar.className = 'net-bar ' + (online ? 'net-online' : 'net-offline');
  var label = bar.querySelector('[data-i18n]');
  if(label) label.innerText = online ? (I18N[currentLang].online) : (I18N[currentLang].offline);
  var speed = document.getElementById('netSpeed');
  if(speed && navigator.connection){ speed.innerText = (navigator.connection.effectiveType || '') + " • " + (navigator.connection.downlink || '') + " Mbps"; }
}
window.addEventListener('online', function(){ updateNet(); showToast("🟢 ইন্টারনেট ফিরে এসেছে"); });
window.addEventListener('offline', function(){ updateNet(); showToast("🔴 ইন্টারনেট নেই — Offline Mode এ দেখতে পারবে"); });
setInterval(updateNet, 10000);

// ---------- 5. FIREBASE ----------
var auth=null, db=null, currentUser=null, firebaseOK=false;
try{
  var cfg = window.FIREBASE_CONFIG || {apiKey:"AIzaSyAIW4FK9Il2yct-tOSCKuSodso8KN2UsTA",authDomain:"ayna-book.firebaseapp.com",projectId:"ayna-book",storageBucket:"ayna-book.firebasestorage.app",messagingSenderId:"805601138500",appId:"1:805601138500:web:47acdc90cb0cb521626911"};
  if(typeof firebase!=="undefined"){
    firebase.initializeApp(cfg); auth=firebase.auth(); db=firebase.firestore(); firebaseOK=true;
    var fs=document.getElementById('firebaseStatus'); if(fs){ fs.innerText="✅ Firebase Connected — ayna-book"; fs.style.color="#00FF88"; }
    auth.onAuthStateChanged(function(u){ currentUser=u; if(u){ var d=document.getElementById('dashUserLine'); if(d) d.innerText="স্বাগতম • "+u.email; var pe=document.getElementById('profileEmailLine'); if(pe) pe.innerText=u.email+" • আমার পৃথিবী, আমার গল্প।"; }});
  } else throw new Error("Firebase CDN লোড হয়নি");
}catch(e){ firebaseOK=false; var fs2=document.getElementById('firebaseStatus'); if(fs2){ fs2.innerText="⚠️ Local Mode — "+e.message; fs2.style.color="#FFAA00"; } }

// ---------- 6. PHOTO ----------
var photoInput = document.getElementById('profilePhoto');
if(photoInput) photoInput.addEventListener('change', function(e){
  var f=e.target.files[0]; if(!f) return; var r=new FileReader();
  r.onload=function(ev){ var pv=document.getElementById('profilePreview'); if(pv){pv.src=ev.target.result; pv.hidden=false;} var ph=document.getElementById('photoPlaceholder'); if(ph) ph.style.display='none'; var mp=document.getElementById('mainProfileImg'); if(mp) mp.src=ev.target.result; try{localStorage.setItem('ayna_photo',ev.target.result)}catch(e){} showToast("✅ প্রোফাইল ছবি সেভ হয়েছে"); };
  r.readAsDataURL(f);
});
var postImg = document.getElementById('postImage');
if(postImg) postImg.addEventListener('change', function(e){
  var f=e.target.files[0]; if(!f) return; var r=new FileReader();
  r.onload=function(ev){ var img=document.getElementById('postImagePreview'); if(img){img.src=ev.target.result; img.style.display='block';} };
  r.readAsDataURL(f);
});
try{ var sp=localStorage.getItem('ayna_photo'); if(sp){ var mp2=document.getElementById('mainProfileImg'); if(mp2) mp2.src=sp; var pv2=document.getElementById('profilePreview'); if(pv2){pv2.src=sp; pv2.hidden=false;} var ph2=document.getElementById('photoPlaceholder'); if(ph2) ph2.style.display='none'; } }catch(e){}
function openBig(src){ var b=document.getElementById('bigImage'); if(b){ b.src=src; b.style.display='block'; } }

// ---------- 7. AUTH ----------
async function registerAccount(){
  var name=document.getElementById('fullName').value.trim(), email=document.getElementById('registerEmail').value.trim(), pass=document.getElementById('registerPassword').value, conf=document.getElementById('confirmPassword').value;
  if(!name||!email||!pass) return showToast("⚠️ নাম, ইমেইল, পাসওয়ার্ড লাগবে");
  if(pass.length<6) return showToast("⚠️ পাসওয়ার্ড ৬ অক্ষর লাগবে");
  if(pass!==conf) return showToast("⚠️ পাসওয়ার্ড মিলছে না");
  if(firebaseOK && auth){
    try{ var cred=await auth.createUserWithEmailAndPassword(email,pass);
      try{ await db.collection("users").doc(cred.user.uid).set({name:name,email:email,phone:document.getElementById('registerPhone').value,country:document.getElementById('registerCountry').value,lang:currentLang,createdAt:firebase.firestore.FieldValue.serverTimestamp()}); }catch(e){}
      localStorage.setItem('ayna_user', JSON.stringify({name:name,email:email})); var pn=document.getElementById('profileName'); if(pn) pn.innerText=name; showToast("✅ স্বাগতম "+name+" — Firebase এ সেভ হয়েছে"); showPage('dashboardPage'); return;
    }catch(e){ var m=e.message; if(m.includes("email-already-in-use")){ showToast("এই ইমেইল দিয়ে আগেই অ্যাকাউন্ট আছে — LOGIN করো"); showPage('loginPage'); return; } if(m.includes("api-key-not-valid")) m="API Key Restricted! Google Cloud > Credentials > Restrictions > None করো"; showToast("⚠️ Firebase: "+m+" — Local এ সেভ করছি"); }
  }
  localStorage.setItem('ayna_user', JSON.stringify({name:name,email:email,pass:pass})); var pn2=document.getElementById('profileName'); if(pn2) pn2.innerText=name; showToast("✅ অ্যাকাউন্ট হয়েছে (Local)"); showPage('dashboardPage');
}
async function loginAccount(){
  var email=document.getElementById('loginEmail').value.trim(), pass=document.getElementById('loginPassword').value;
  if(!email||!pass) return showToast("⚠️ ইমেইল + পাসওয়ার্ড দাও");
  if(firebaseOK && auth){ try{ await auth.signInWithEmailAndPassword(email,pass); showToast("✅ লগইন হয়েছে"); showPage('dashboardPage'); return; }catch(e){} }
  var u={}; try{ u=JSON.parse(localStorage.getItem('ayna_user')||'{}'); }catch(e){}
  if(u.email===email && u.pass===pass){ var pn=document.getElementById('profileName'); if(pn) pn.innerText=u.name; showToast("✅ লগইন (Local)"); showPage('dashboardPage'); }
  else showToast("❌ ভুল — আগে Register করো");
}
async function forgotPass(){ var email=document.getElementById('forgotEmail').value.trim(); if(!email) return showToast("⚠️ ইমেইল দাও"); if(firebaseOK && auth){ try{ await auth.sendPasswordResetEmail(email); showToast("✅ রিসেট লিংক পাঠানো হয়েছে"); return; }catch(e){ showToast("❌ "+e.message); return; } } showToast("⚠️ Firebase ছাড়া রিসেট হবে না"); }
async function logout(){ try{ if(auth) await auth.signOut(); }catch(e){} showPage('welcomePage'); showToast("👋 লগআউট হয়েছে"); }

// ---------- 8. FINGERPRINT / PASSKEY ----------
function b64ToBuf(b64){ var s=atob(b64); var b=new Uint8Array(s.length); for(var i=0;i<s.length;i++) b[i]=s.charCodeAt(i); return b.buffer; }
function bufToB64(buf){ var s=""; var by=new Uint8Array(buf); for(var i=0;i<by.length;i++) s+=String.fromCharCode(by[i]); return btoa(s); }
function checkFingerUI(){ var has=localStorage.getItem('ayna_passkey'); var msg=has?'✅ এই ফোনে ফিঙ্গারপ্রিন্ট সেভ আছে — ফিঙ্গার দিলেই খুলবে':'⚠️ এখনো ফিঙ্গারপ্রিন্ট সেভ হয়নি — ফিঙ্গারপ্রিন্ট দিয়ে অ্যাকাউন্ট করো'; ['welcomeFinger','loginFinger','profileFinger'].forEach(function(id){ var el=document.getElementById(id); if(el) el.innerText=msg; }); }
checkFingerUI();
async function fingerRegister(){
  try{
    if(!window.PublicKeyCredential) return showToast("❌ এই ব্রাউজারে Passkey নেই — Chrome ব্যবহার করো");
    var email=document.getElementById('registerEmail').value.trim() || document.getElementById('loginEmail').value.trim() || prompt('ইমেইল লেখো'); if(!email) return;
    var name=document.getElementById('fullName').value.trim() || email;
    var cred=await navigator.credentials.create({publicKey:{challenge:crypto.getRandomValues(new Uint8Array(32)),rp:{name:"AYNA BOOK",id:location.hostname},user:{id:new TextEncoder().encode(email),name:email,displayName:name},pubKeyCredParams:[{alg:-7,type:"public-key"},{alg:-257,type:"public-key"}],authenticatorSelection:{authenticatorAttachment:"platform",userVerification:"required"},timeout:60000,attestation:"none"}});
    localStorage.setItem('ayna_passkey', JSON.stringify({id:bufToB64(cred.rawId),email:email,name:name})); var pn=document.getElementById('profileName'); if(pn) pn.innerText=name; checkFingerUI(); showToast("✅ ফিঙ্গারপ্রিন্ট সেভ হয়েছে!"); showPage('dashboardPage');
  }catch(e){ showToast("❌ ফিঙ্গারপ্রিন্ট হয়নি: "+e.message); }
}
async function fingerLogin(){
  try{
    var saved=localStorage.getItem('ayna_passkey'); if(!saved) return showToast("⚠️ আগে ফিঙ্গারপ্রিন্ট দিয়ে অ্যাকাউন্ট করো");
    var data=JSON.parse(saved);
    var a=await navigator.credentials.get({publicKey:{challenge:crypto.getRandomValues(new Uint8Array(32)),rpId:location.hostname,allowCredentials:[{id:b64ToBuf(data.id),type:"public-key"}],userVerification:"required",timeout:60000}});
    if(a){ var pn=document.getElementById('profileName'); if(pn) pn.innerText=data.name; showToast("✅ ফিঙ্গারপ্রিন্ট মিলেছে! স্বাগতম "+data.name); showPage('dashboardPage'); }
  }catch(e){ showToast("❌ ফিঙ্গারপ্রিন্ট মিলেনি: "+e.message); }
}

// ---------- 9. POST / CHAT / AI / GROUP ----------
async function loadFeed(){
  var feed=document.getElementById('feed'); if(!feed) return; var html="";
  if(firebaseOK && db){ try{ var snap=await db.collection("posts").orderBy("createdAt","desc").limit(20).get(); snap.forEach(function(d){ var p=d.data(); html+='<div class="card"><p><b>'+esc(p.authorName||"User")+'</b> • Firebase</p><p>'+esc(p.text||"")+'</p>'+(p.image?'<img src="'+p.image+'" style="width:100%;border-radius:12px;margin-top:8px">':"")+'</div>'; }); }catch(e){} }
  try{ var arr=JSON.parse(localStorage.getItem('ayna_posts')||'[]'); arr.forEach(function(p){ html+='<div class="card"><p><b>'+esc(p.author||"তুমি")+'</b> • Local</p><p>'+esc(p.text)+'</p>'+(p.image?'<img src="'+p.image+'" style="width:100%;border-radius:12px;margin-top:8px">':"")+'</div>'; }); }catch(e){}
  if(!html) html='<div class="card"><p>এখনো পোস্ট নেই। প্রথম পোস্টটা তুমি করো! ✍️</p><button class="gold-btn" onclick="goInner(2)">✍️ প্রথম পোস্ট করো</button></div>';
  feed.innerHTML=html;
}
async function postNow(){
  var t=document.getElementById('postText').value.trim(); if(!t) return showToast("⚠️ আগে গল্প লেখো");
  var imgEl=document.getElementById('postImagePreview'); var image=(imgEl && imgEl.style.display!=='none') ? imgEl.src : "";
  var author="User"; var pn=document.getElementById('profileName'); if(pn) author=pn.innerText;
  var saved=false;
  if(firebaseOK && db && currentUser){ try{ await db.collection("posts").add({text:t,image:image,authorName:author,authorUid:currentUser.uid,lang:currentLang,createdAt:firebase.firestore.FieldValue.serverTimestamp()}); saved=true; showToast("✅ পোস্ট Firebase এ সেভ হয়েছে"); }catch(e){} }
  if(!saved){ var arr=[]; try{arr=JSON.parse(localStorage.getItem('ayna_posts')||'[]')}catch(e){} arr.unshift({text:t,image:image,author:author}); localStorage.setItem('ayna_posts', JSON.stringify(arr.slice(0,100))); showToast("✅ পোস্ট ফোনে সেভ হয়েছে"); }
  document.getElementById('postText').value=''; if(imgEl){imgEl.src=''; imgEl.style.display='none';} loadFeed(); goInner(0);
}
function sendChat(){ var v=document.getElementById('chatInput').value.trim(); if(!v) return; var box=document.getElementById('chatBox'); box.innerHTML+='<p>তুমি: '+esc(v)+'</p><p style="color:#FFD700">বন্ধু: '+esc(v)+' — AI অনুবাদ ('+currentLang+')</p>'; document.getElementById('chatInput').value=''; }
function askAI(){ var q=document.getElementById('aiQ').value.trim(); var a=document.getElementById('aiA'); if(!q) return showToast("⚠️ AI কে প্রশ্ন লেখো"); a.innerText="🤖 AYNA AI ভাবছে..."; setTimeout(function(){ a.innerText='AI ('+currentLang+'): "'+q+'" — তোমার গল্প, তোমার পৃথিবী। My World, My Story. Mur Duniya, Mur Kahani. عالمي، قصتي'; },800); }
function aiTranslatePost(){ var ta=document.getElementById('postText'); if(!ta||!ta.value.trim()) return showToast("⚠️ আগে কিছু লেখো"); showToast("🌍 অনুবাদ: "+ta.value+" → My World, My Story. → Mur Duniya, Mur Kahani → عالمي، قصتي"); }
function createGroup(){ var n=document.getElementById('groupName').value.trim(); if(!n) return showToast("⚠️ গ্রুপের নাম লেখো"); document.getElementById('groupList').innerHTML+='<div class="card"><p>👥 '+esc(n)+' • তুমি Admin</p></div>'; document.getElementById('groupName').value=''; showToast("✅ গ্রুপ তৈরি: "+n); }
function shareProfile(){ var t="AYNA BOOK — "+(document.getElementById('profileName').innerText||"")+" https://ayna-book.github.io/"; if(navigator.share){ navigator.share({title:"AYNA BOOK",text:t}).catch(function(){}); } else { try{navigator.clipboard.writeText(t)}catch(e){} showToast("🔗 লিংক কপি হয়েছে"); } }
function exportMyData(){ var data={user:localStorage.getItem('ayna_user'),posts:localStorage.getItem('ayna_posts'),lang:currentLang,exportedAt:new Date().toISOString()}; var blob=new Blob([JSON.stringify(data,null,2)],{type:'application/json'}); var a=document.createElement('a'); a.href=URL.createObjectURL(blob); a.download='ayna-book-my-data.json'; a.click(); showToast("⬇️ ডাটা ডাউনলোড হচ্ছে..."); }

// ---------- 10. REAL RADIO / TV ----------
function playRadio(url,name){ var p=document.getElementById('radioPlayer'); if(!p) p=document.getElementById('radioMini'); if(!p) return; p.src=url; p.play().then(function(){ var np=document.getElementById('nowPlaying'); if(np) np.innerText="Now Playing: "+name+" 🔊"; showToast("📻 চলছে: "+name); }).catch(function(e){ showToast("❌ রেডিও চলেনি — ইন্টারনেট দেখো"); }); }
function stopRadio(){ var p=document.getElementById('radioPlayer'); if(p) p.pause(); showToast("⏹️ রেডিও বন্ধ"); }

// ---------- 11. INIT ----------
document.addEventListener('input', function(e){ if(e.target.id==='registerPassword'){ var v=e.target.value; var s=document.getElementById('passStrength'); if(s) s.innerText=v.length===0?"":v.length<6?"⚠️ ছোট — ৬ অক্ষর লাগবে":v.length<10?"🟡 মাঝারি":"✅ শক্তিশালী"; } });
try{ var di=document.getElementById('deviceInfo'); if(di) di.innerText="ডিভাইস: "+navigator.userAgent.slice(0,70)+" • HTTPS: "+(location.protocol==='https:'?'✅':'❌')+" • Lang: "+currentLang; }catch(e){}
applyLangOnLoad(); updateNet(); loadFeed();
console.log("AYNA BOOK v7.0 REAL LOADED — Lang:", currentLang, "Firebase:", firebaseOK);