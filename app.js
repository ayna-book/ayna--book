// ==================================================
// AYNA BOOK — app.js — Firebase Connected Version
// Project: ayna-book | Sender: 805601138500
// ==================================================
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import { getAnalytics } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-analytics.js";
import { getAuth, createUserWithEmailAndPassword, signInWithEmailAndPassword, sendPasswordResetEmail, signOut, onAuthStateChanged, setPersistence, browserLocalPersistence } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import { getFirestore, collection, addDoc, getDocs, query, orderBy, serverTimestamp, doc, setDoc, getDoc } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

// ---------- 1. FIREBASE CONFIG — তোমার আসলটা ----------
const firebaseConfig = {
  apiKey: "AIzaSyAIW4FK9Il2yct-tOSCKuSodso8KN2UsTA",
  authDomain: "ayna-book.firebaseapp.com",
  databaseURL: "https://ayna-book-default-rtdb.asia-southeast1.firebasedatabase.app",
  projectId: "ayna-book",
  storageBucket: "ayna-book.firebasestorage.app",
  messagingSenderId: "805601138500",
  appId: "1:805601138500:web:47acdc90cb0cb521626911",
  measurementId: "G-RKHHSKNB4B"
};

// ---------- 2. INIT ----------
let app, auth, db, analytics;
let currentUser = null;
let isFirebaseReady = false;

try {
  app = initializeApp(firebaseConfig);
  analytics = getAnalytics(app);
  auth = getAuth(app);
  db = getFirestore(app);
  // লগইন মনে রাখবে
  setPersistence(auth, browserLocalPersistence).catch(()=>{});
  isFirebaseReady = true;
  setStatus("✅ Firebase Connected — ayna-book", "#00FF88");
  console.log("AYNA BOOK Firebase CONNECTED");
} catch(e) {
  console.error("Firebase Init Error:", e);
  setStatus("⚠️ Firebase Init Error: " + e.message, "#FF4444");
  // Firebase না চললেও অ্যাপ চলবে — Local Mode
  isFirebaseReady = false;
}

function setStatus(text, color){
  const el = document.getElementById('firebaseStatus');
  if(el){ el.innerText = text; el.style.color = color || "#FFD700"; }
}

// ---------- 3. HELPERS ----------
function showToast(msg){
  const t = document.getElementById('toast');
  if(!t) return alert(msg);
  t.innerText = msg; t.style.display = 'block';
  setTimeout(()=> t.style.display='none', 3000);
}
window.showToast = showToast;

function showPage(id){
  document.querySelectorAll('.page').forEach(p=>p.classList.remove('active'));
  const el = document.getElementById(id);
  if(el) el.classList.add('active');
  window.scrollTo(0,0);
}
window.showPage = showPage;

function goRegister(){ showPage('registerPage'); }
function goLogin(){ showPage('loginPage'); }
window.goRegister = goRegister; window.goLogin = goLogin;

function guestExplore(){ showToast("👋 Guest Mode — দেখছো, কিন্তু পোস্ট করতে লগইন লাগবে"); showPage('dashboardPage'); }
window.guestExplore = guestExplore;

const TITLES = ["HOME","EXPLORE WORLD","CREATE POST","MESSENGER","MY PROFILE","EDUCATION","AI CENTER","SATELLITE","HUMANITY","SAFETY CENTER"];
function goInner(n){
  showPage('innerPage');
  document.querySelectorAll('.inner-box').forEach(b=>b.style.display='none');
  const box = document.getElementById('inner-'+n);
  if(box) box.style.display='block';
  const tt = document.getElementById('innerTitle');
  if(tt) tt.innerText = TITLES[n] || "AYNA BOOK";
  window.scrollTo(0,0);
  if(n===0) loadFeed();
  if(n===4) updateProfileUI();
}
window.goInner = goInner;

function togglePassword(id, btn){
  const i = document.getElementById(id);
  if(!i) return;
  i.type = i.type==='password' ? 'text' : 'password';
  if(btn) btn.innerText = i.type==='password' ? 'SHOW' : 'HIDE';
}
window.togglePassword = togglePassword;

function toggleBtn(b){ b.innerText = b.innerText==='ON' ? 'OFF' : 'ON'; }
window.toggleBtn = toggleBtn;

function insertEmoji(e){
  const ta = document.getElementById('postText');
  if(ta){ ta.value += e; updateCharCount(); ta.focus(); }
}
window.insertEmoji = insertEmoji;

function updateCharCount(){
  const ta = document.getElementById('postText');
  const c = document.getElementById('postChars');
  if(ta && c) c.innerText = ta.value.length;
}
document.addEventListener('input', (e)=>{
  if(e.target.id==='postText') updateCharCount();
  if(e.target.id==='registerPassword'){
    const v = e.target.value;
    const s = document.getElementById('passStrength');
    if(s) s.innerText = v.length===0 ? "" : v.length<6 ? "⚠️ পাসওয়ার্ড ছোট — ৬ অক্ষর লাগবে" : v.length<10 ? "🟡 মাঝারি পাসওয়ার্ড" : "✅ শক্তিশালী পাসওয়ার্ড";
  }
});

// Profile photo
document.getElementById('profilePhoto')?.addEventListener('change', (e)=>{
  const f = e.target.files[0]; if(!f) return;
  const r = new FileReader();
  r.onload = ev => {
    const pv = document.getElementById('profilePreview');
    if(pv){ pv.src = ev.target.result; pv.hidden = false; }
    const ph = document.getElementById('photoPlaceholder');
    if(ph) ph.style.display='none';
    const mp = document.getElementById('mainProfileImg');
    if(mp) mp.src = ev.target.result;
    localStorage.setItem('ayna_photo', ev.target.result);
    showToast("✅ প্রোফাইল ছবি সেভ হয়েছে");
  };
  r.readAsDataURL(f);
});
// Post image
document.getElementById('postImage')?.addEventListener('change', (e)=>{
  const f = e.target.files[0]; if(!f) return;
  const r = new FileReader();
  r.onload = ev => {
    const img = document.getElementById('postImagePreview');
    if(img){ img.src = ev.target.result; img.style.display='block'; }
  };
  r.readAsDataURL(f);
});
// Restore photo
try{
  const savedPhoto = localStorage.getItem('ayna_photo');
  if(savedPhoto){
    const mp = document.getElementById('mainProfileImg');
    if(mp) mp.src = savedPhoto;
    const pv = document.getElementById('profilePreview');
    if(pv){ pv.src = savedPhoto; pv.hidden = false; }
    const ph = document.getElementById('photoPlaceholder');
    if(ph) ph.style.display='none';
  }
}catch(e){}

// ---------- 4. AUTH STATE — লগইন থাকলে সরাসরি ড্যাশবোর্ড ----------
if(auth){
  onAuthStateChanged(auth, async (user)=>{
    currentUser = user;
    if(user){
      document.getElementById('dashEmail').innerText = user.email || "";
      document.getElementById('profileEmailLine').innerText = user.email + " • আমার পৃথিবী, আমার গল্প।";
      document.getElementById('profileUidLine').innerText = "UID: " + user.uid.slice(0,12) + "...";
      // Firestore থেকে নাম আনো
      try{
        const snap = await getDoc(doc(db, "users", user.uid));
        if(snap.exists() && snap.data().name){
          document.getElementById('profileName').innerText = snap.data().name;
          document.getElementById('dashUserLine').innerHTML = "স্বাগতম, <b>"+snap.data().name+"</b> • " + user.email;
        }
      }catch(e){}
      // যদি Welcome পেজে থাকে, ড্যাশবোর্ডে পাঠাও না — ইউজার নিজে যাবে
      console.log("Logged in:", user.email);
    } else {
      currentUser = null;
    }
  });
}

// ---------- 5. REGISTER / LOGIN / FORGOT ----------
async function registerAccount(){
  const name = document.getElementById('fullName').value.trim();
  const email = document.getElementById('registerEmail').value.trim();
  const phone = document.getElementById('registerPhone').value.trim();
  const country = document.getElementById('registerCountry').value.trim();
  const lang = document.getElementById('registerLang').value;
  const pass = document.getElementById('registerPassword').value;
  const conf = document.getElementById('confirmPassword').value;

  if(!name || !email || !pass) return showToast("⚠️ নাম, ইমেইল, পাসওয়ার্ড লাগবে");
  if(pass.length < 6) return showToast("⚠️ পাসওয়ার্ড কমপক্ষে ৬ অক্ষর হতে হবে");
  if(pass !== conf) return showToast("⚠️ পাসওয়ার্ড মিলছে না");
  if(!email.includes("@")) return showToast("⚠️ সঠিক ইমেইল দাও");

  const btn = document.getElementById('registerBtn');
  if(btn){ btn.disabled = true; btn.innerText = "⏳ অ্যাকাউন্ট হচ্ছে..."; }

  try{
    if(!isFirebaseReady) throw new Error("Firebase এখনো কানেক্ট হয়নি। পেজ রিফ্রেশ করো।");
    const cred = await createUserWithEmailAndPassword(auth, email, pass);
    const user = cred.user;
    // Firestore এ প্রোফাইল সেভ
    try{
      await setDoc(doc(db, "users", user.uid), {
        name, email, phone, country, lang,
        photo: localStorage.getItem('ayna_photo') || "",
        slogan: "আমার পৃথিবী, আমার গল্প।",
        createdAt: serverTimestamp(),
        lastLogin: serverTimestamp()
      });
    }catch(e){ console.log("Firestore save skip:", e.message); }
    // Local backup
    localStorage.setItem('ayna_user', JSON.stringify({name, email}));
    document.getElementById('profileName').innerText = name;
    showToast("✅ স্বাগতম AYNA BOOK-এ, " + name + "! এখন ফিঙ্গারপ্রিন্ট যোগ করতে পারো।");
    showPage('dashboardPage');
  }catch(e){
    let msg = e.message;
    if(msg.includes("api-key-not-valid")) msg = "API Key ভুল / Restricted। Google Cloud > Credentials > Key > Restrictions > None করো + Firebase > Authorized domains এ ayna-book.github.io যোগ করো।";
    if(msg.includes("email-already-in-use")) msg = "এই ইমেইল দিয়ে আগেই অ্যাকাউন্ট আছে — LOGIN করো।";
    if(msg.includes("invalid-email")) msg = "ইমেইলটা ঠিক নেই।";
    if(msg.includes("operation-not-allowed")) msg = "Firebase > Authentication > Sign-in method > Email/Password ON করো।";
    if(msg.includes("network")) msg = "ইন্টারনেট নেই — আবার চেষ্টা করো।";
    showToast("❌ " + msg);
    alert("Firebase Error:\n" + msg);
  } finally {
    if(btn){ btn.disabled = false; btn.innerText = "REGISTER WITH AI ASSISTANCE"; }
  }
}
window.registerAccount = registerAccount;

async function loginAccount(){
  const email = document.getElementById('loginEmail').value.trim();
  const pass = document.getElementById('loginPassword').value;
  if(!email || !pass) return showToast("⚠️ ইমেইল + পাসওয়ার্ড দাও");
  const btn = document.getElementById('loginBtn');
  if(btn){ btn.disabled = true; btn.innerText = "⏳ লগইন হচ্ছে..."; }
  try{
    if(!isFirebaseReady) throw new Error("Firebase কানেক্ট হয়নি। পেজ রিফ্রেশ করো।");
    const cred = await signInWithEmailAndPassword(auth, email, pass);
    try{
      const snap = await getDoc(doc(db, "users", cred.user.uid));
      if(snap.exists() && snap.data().name) document.getElementById('profileName').innerText = snap.data().name;
    }catch(e){}
    showToast("✅ লগইন হয়েছে! স্বাগতম");
    showPage('dashboardPage');
  }catch(e){
    let msg = e.message;
    if(msg.includes("api-key-not-valid")) msg = "API Key Restricted! Google Cloud > Credentials > Restrictions > None করো।";
    if(msg.includes("invalid-credential") || msg.includes("wrong-password") || msg.includes("user-not-found")) msg = "ইমেইল / পাসওয়ার্ড ভুল। আগে Register করো।";
    if(msg.includes("too-many-requests")) msg = "অনেকবার ভুল করেছো — ১ মিনিট পর চেষ্টা করো।";
    showToast("❌ " + msg);
    alert(msg);
  } finally {
    if(btn){ btn.disabled = false; btn.innerText = "LOGIN SECURELY"; }
  }
}
window.loginAccount = loginAccount;

async function forgotPass(){
  const email = document.getElementById('forgotEmail').value.trim();
  if(!email) return showToast("⚠️ ইমেইল দাও");
  try{
    await sendPasswordResetEmail(auth, email);
    showToast("✅ রিসেট লিংক পাঠানো হয়েছে — ইনবক্স / Spam দেখো");
  }catch(e){ showToast("❌ " + e.message); }
}
window.forgotPass = forgotPass;

async function logout(){
  try{ if(auth) await signOut(auth); }catch(e){}
  localStorage.removeItem('ayna_user');
  currentUser = null;
  showToast("👋 লগআউট হয়েছে");
  showPage('welcomePage');
}
window.logout = logout;

function updateProfileUI(){
  try{
    const u = JSON.parse(localStorage.getItem('ayna_user') || '{}');
    if(u.name) document.getElementById('profileName').innerText = u.name;
  }catch(e){}
}

// ---------- 6. FINGERPRINT / PASSKEY — WebAuthn ----------
function b64ToBuf(b64){
  const s = atob(b64); const b = new Uint8Array(s.length);
  for(let i=0;i<s.length;i++) b[i]=s.charCodeAt(i);
  return b.buffer;
}
function bufToB64(buf){
  let s=""; const bytes=new Uint8Array(buf);
  for(let i=0;i<bytes.length;i++) s+=String.fromCharCode(bytes[i]);
  return btoa(s);
}
function checkFingerUI(){
  const has = localStorage.getItem('ayna_passkey');
  const msg = has ? "✅ এই ফোনে ফিঙ্গারপ্রিন্ট সেভ আছে — ফিঙ্গার দিলেই খুলবে" : "⚠️ এই ফোনে এখনো ফিঙ্গারপ্রিন্ট সেভ হয়নি — ফিঙ্গারপ্রিন্ট দিয়ে অ্যাকাউন্ট করো";
  ['welcomeFinger','loginFinger','profileFinger'].forEach(id=>{
    const el=document.getElementById(id); if(el) el.innerText=msg;
  });
}
checkFingerUI();
window.checkFingerUI = checkFingerUI;

async function fingerRegister(){
  try{
    if(!window.PublicKeyCredential) return showToast("❌ এই ব্রাউজারে Passkey সাপোর্ট নেই। Chrome + HTTPS লাগবে।");
    if(location.protocol !== 'https:' && location.hostname !== 'localhost') return showToast("⚠️ ফিঙ্গারপ্রিন্ট HTTPS ছাড়া চলবে না। GitHub লিংক https দিয়ে খোলো।");
    let email = document.getElementById('registerEmail')?.value.trim() || document.getElementById('loginEmail')?.value.trim() || prompt('ইমেইল লেখো');
    if(!email) return showToast("⚠️ ইমেইল লাগবে");
    let name = document.getElementById('fullName')?.value.trim() || email;
    const cred = await navigator.credentials.create({ publicKey: {
      challenge: crypto.getRandomValues(new Uint8Array(32)),
      rp: { name: "AYNA BOOK", id: location.hostname },
      user: { id: new TextEncoder().encode(email), name: email, displayName: name },
      pubKeyCredParams: [{alg:-7,type:"public-key"},{alg:-257,type:"public-key"}],
      authenticatorSelection: { authenticatorAttachment:"platform", userVerification:"required" },
      timeout: 60000, attestation:"none"
    }});
    localStorage.setItem('ayna_passkey', JSON.stringify({ id: bufToB64(cred.rawId), email, name, created: Date.now() }));
    localStorage.setItem('ayna_user', JSON.stringify({name, email}));
    document.getElementById('profileName').innerText = name;
    checkFingerUI();
    showToast("✅ ফিঙ্গারপ্রিন্ট সেভ হয়ে গেছে!");
    showPage('dashboardPage');
  }catch(e){
    showToast("❌ ফিঙ্গারপ্রিন্ট হয়নি: " + e.message);
    alert("ফিঙ্গারপ্রিন্ট হয়নি:\n" + e.message + "\n\nফোনের Settings > Biometrics > Fingerprint ON আছে কিনা দেখো।");
  }
}
window.fingerRegister = fingerRegister;

async function fingerLogin(){
  try{
    const saved = localStorage.getItem('ayna_passkey');
    if(!saved) return showToast("⚠️ এই ফোনে এখনো ফিঙ্গারপ্রিন্ট সেভ হয়নি। আগে ফিঙ্গারপ্রিন্ট দিয়ে অ্যাকাউন্ট করো।");
    const data = JSON.parse(saved);
    const assertion = await navigator.credentials.get({ publicKey: {
      challenge: crypto.getRandomValues(new Uint8Array(32)),
      rpId: location.hostname,
      allowCredentials: [{ id: b64ToBuf(data.id), type:"public-key" }],
      userVerification: "required", timeout: 60000
    }});
    if(assertion){
      document.getElementById('profileName').innerText = data.name;
      document.getElementById('dashEmail').innerText = data.email;
      showToast("✅ ফিঙ্গারপ্রিন্ট মিলেছে! স্বাগতম " + data.name);
      showPage('dashboardPage');
    }
  }catch(e){
    showToast("❌ ফিঙ্গারপ্রিন্ট মিলেনি: " + e.message);
  }
}
window.fingerLogin = fingerLogin;

function removeFinger(){
  if(confirm('ফিঙ্গারপ্রিন্ট মুছবে?')){
    localStorage.removeItem('ayna_passkey');
    checkFingerUI();
    showToast("🗑️ ফিঙ্গারপ্রিন্ট মুছে গেছে");
  }
}
window.removeFinger = removeFinger;

// ---------- 7. POSTS — Firestore + Local Backup ----------
function escapeHtml(s){ return s.replace(/</g,'&lt;').replace(/>/g,'&gt;'); }

async function loadFeed(){
  const feed = document.getElementById('feed');
  if(!feed) return;
  // Local posts first
  let localPosts = [];
  try{ localPosts = JSON.parse(localStorage.getItem('ayna_posts')||'[]'); }catch(e){}
  let html = "";
  // Firestore posts
  if(isFirebaseReady && db){
    try{
      const q = query(collection(db, "posts"), orderBy("createdAt","desc"));
      const snap = await getDocs(q);
      let count = 0;
      snap.forEach(d=>{
        const p = d.data(); count++;
        html += `<div class="post-card"><p style="font-size:16px;color:#FFD700">${escapeHtml(p.authorName||"AYNA User")} • ${p.createdAt ? "Firebase" : ""}</p><p style="margin-top:6px">${escapeHtml(p.text||"")}</p>${p.image ? `<img src="${p.image}">` : ""}<p style="font-size:16px;color:#FFD700;margin-top:8px">❤️ ${p.likes||0} • 💬 কমেন্ট • ↗ শেয়ার • ✓ AI সংশোধন</p></div>`;
      });
      const fc = document.getElementById('feedCount');
      if(fc) fc.innerText = "মোট পোস্ট: " + (count + localPosts.length);
    }catch(e){ console.log("Feed load:", e.message); }
  }
  localPosts.forEach(p=>{
    html += `<div class="post-card"><p style="font-size:16px;color:#FFD700">${escapeHtml(p.author||"তুমি")} • Local</p><p style="margin-top:6px">${escapeHtml(p.text)}</p>${p.image ? `<img src="${p.image}">` : ""}<p style="font-size:16px;color:#FFD700;margin-top:8px">❤️ 0 • 💬 কমেন্ট • ↗ শেয়ার</p></div>`;
  });
  if(!html) html = `<div class="card"><p>এখনো কোনো পোস্ট নেই। প্রথম পোস্টটা তুমি করো! ✍️</p></div>`;
  feed.innerHTML = html;
}

async function postNow(){
  const ta = document.getElementById('postText');
  const text = ta.value.trim();
  if(!text) return showToast("⚠️ আগে গল্প লেখো");
  if(!currentUser && !localStorage.getItem('ayna_user')) {
    // Guest কে Register এ পাঠাবো না — Guest পোস্ট করতে পারবে, Local এ সেভ হবে
    showToast("👤 Guest হিসেবে পোস্ট করছো — লগইন করলে Firebase এ সেভ হবে");
  }
  const imgEl = document.getElementById('postImagePreview');
  const image = (imgEl && imgEl.style.display!=='none') ? imgEl.src : "";
  const btn = document.getElementById('postBtn');
  if(btn){ btn.disabled=true; btn.innerText="⏳ পোস্ট হচ্ছে..."; }
  const authorName = document.getElementById('profileName').innerText || "AYNA User";
  try{
    if(isFirebaseReady && db && currentUser){
      await addDoc(collection(db, "posts"), { text, image, authorName, authorUid: currentUser.uid, authorEmail: currentUser.email, likes: 0, createdAt: serverTimestamp() });
      showToast("✅ পোস্ট Firebase এ সেভ হয়েছে!");
    } else {
      let arr = []; try{ arr = JSON.parse(localStorage.getItem('ayna_posts')||'[]'); }catch(e){}
      arr.unshift({text, image, author: authorName, at: Date.now()});
      localStorage.setItem('ayna_posts', JSON.stringify(arr.slice(0,50)));
      showToast("✅ পোস্ট ফোনে সেভ হয়েছে (Local Mode)");
    }
  }catch(e){
    // Firebase fail হলে Local এ সেভ
    let arr = []; try{ arr = JSON.parse(localStorage.getItem('ayna_posts')||'[]'); }catch(e2){}
    arr.unshift({text, image, author: authorName, at: Date.now()});
    localStorage.setItem('ayna_posts', JSON.stringify(arr.slice(0,50)));
    showToast("✅ পোস্ট Local এ সেভ হয়েছে — Firebase Error: " + e.message);
  } finally {
    if(btn){ btn.disabled=false; btn.innerText="পোস্ট প্রকাশ করুন"; }
    ta.value=""; updateCharCount();
    if(imgEl){ imgEl.src=""; imgEl.style.display='none'; }
    const pi = document.getElementById('postImage'); if(pi) pi.value="";
    loadFeed(); goInner(0);
  }
}
window.postNow = postNow;

function saveDraft(){
  const t = document.getElementById('postText').value.trim();
  if(!t) return showToast("⚠️ ড্রাফটে লেখা নেই");
  localStorage.setItem('ayna_draft', t);
  showToast("📝 ড্রাফট সেভ হয়েছে");
}
window.saveDraft = saveDraft;
// Draft restore
try{
  const d = localStorage.getItem('ayna_draft');
  if(d){ const ta=document.getElementById('postText'); if(ta) ta.value=d; }
}catch(e){}

// ---------- 8. CHAT / AI / GROUP ----------
function sendChat(){
  const inp = document.getElementById('chatInput');
  const v = inp.value.trim(); if(!v) return;
  const box = document.getElementById('chatBox');
  box.innerHTML += `<p>তুমি: ${escapeHtml(v)}</p><p style="color:#FFD700;font-size:16px">বন্ধু (আরবি): ${escapeHtml(v)} — AI অনুবাদ • ✓ Seen</p>`;
  inp.value='';
}
window.sendChat = sendChat;

function askAI(){
  const q = document.getElementById('aiQ').value.trim();
  const a = document.getElementById('aiA');
  if(!q){ a.innerText=""; return showToast("⚠️ AI কে প্রশ্ন লেখো"); }
  a.innerText = "🤖 AYNA AI ভাবছে...";
  setTimeout(()=>{
    a.innerText = `AI: "${q}" — খুব সুন্দর প্রশ্ন! তোমার গল্প, তোমার পৃথিবী। এই গল্পটা আরও সুন্দর করে লিখতে চাইলে CREATE POST এ গিয়ে লেখো, আমি ঠিক করে দিবো।`;
  }, 800);
}
window.askAI = askAI;

function aiFixPost(){
  const ta = document.getElementById('postText');
  if(!ta || !ta.value.trim()) return showToast("⚠️ আগে CREATE POST এ কিছু লেখো");
  let t = ta.value.trim();
  t = t.charAt(0).toUpperCase() + t.slice(1);
  if(!t.endsWith("।") && !t.endsWith(".") && !t.endsWith("!")) t += "।";
  ta.value = t + " — আমার পৃথিবী, আমার গল্প।";
  updateCharCount();
  showToast("✨ AI তোমার লেখা ঠিক করে দিয়েছে!");
  goInner(2);
}
window.aiFixPost = aiFixPost;

function aiTranslatePost(){
  const ta = document.getElementById('postText');
  if(!ta || !ta.value.trim()) return showToast("⚠️ আগে কিছু লেখো");
  showToast("🌍 অনুবাদ: " + ta.value + " → (English) My World, My Story.");
}
window.aiTranslatePost = aiTranslatePost;

function createGroup(){
  const n = document.getElementById('groupName').value.trim();
  if(!n) return showToast("⚠️ গ্রুপের নাম লেখো");
  const list = document.getElementById('groupList');
  list.innerHTML += `<div class="card" style="margin:10px 0"><p>👥 ${escapeHtml(n)} • তুমি Admin • 1 জন</p></div>`;
  document.getElementById('groupName').value='';
  showToast("✅ গ্রুপ তৈরি হয়েছে: " + n);
}
window.createGroup = createGroup;

function shareProfile(){
  const name = document.getElementById('profileName').innerText;
  const text = "AYNA BOOK — " + name + " • আমার পৃথিবী, আমার গল্প। https://ayna-book.github.io/";
  if(navigator.share){ navigator.share({title:"AYNA BOOK", text}).catch(()=>{}); }
  else { navigator.clipboard?.writeText(text); showToast("🔗 প্রোফাইল লিংক কপি হয়েছে"); }
}
window.shareProfile = shareProfile;

function exportMyData(){
  const data = { user: localStorage.getItem('ayna_user'), posts: localStorage.getItem('ayna_posts'), passkey: !!localStorage.getItem('ayna_passkey'), exportedAt: new Date().toISOString() };
  const blob = new Blob([JSON.stringify(data, null, 2)], {type:'application/json'});
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'ayna-book-my-data.json'; a.click();
  showToast("⬇️ ডাটা ডাউনলোড হচ্ছে...");
}
window.exportMyData = exportMyData;

// ---------- 9. DEVICE + SWIPE ----------
try{
  const di = document.getElementById('deviceInfo');
  if(di) di.innerText = "ডিভাইস: " + (navigator.userAgent.slice(0,80)) + " • HTTPS: " + (location.protocol==='https:' ? "✅" : "❌");
  const cl = document.getElementById('currentLang');
  if(cl) cl.innerText = navigator.language || "বাংলা";
}
// Swipe
let sx=0;
document.addEventListener('touchstart', e=>{ sx=e.touches[0].clientX; }, {passive:true});
document.addEventListener('touchend', e=>{
  const ip = document.getElementById('innerPage');
  if(!ip || !ip.classList.contains('active')) return;
  const dx = e.changedTouches[0].clientX - sx;
  // Inner page এ swipe এ Dashboard এ ফেরত
  if(dx > 80) showPage('dashboardPage');
}, {passive:true});

// Auto load feed on start
loadFeed();
console.log("AYNA BOOK app.js loaded — v2.0");