/* ============================================================
   AYNA BOOK — FULL APPLICATION ENGINE
   File: app.js | Firebase SDK: 12.6.0
   ============================================================ */

import {
  auth, authReady, database, storage,
  ref, push, set, get, update, remove, onValue,
  query, orderByChild, limitToLast, runTransaction,
  databaseTimestamp, storageRef, uploadBytesResumable,
  getDownloadURL
} from "./firebase-config.js";

import {
  onAuthStateChanged, createUserWithEmailAndPassword,
  signInWithEmailAndPassword, signOut,
  sendEmailVerification, sendPasswordResetEmail, updateProfile
} from "https://www.gstatic.com/firebasejs/12.6.0/firebase-auth.js";

const AYNA = Object.freeze({
  name: "AYNA BOOK",
  version: "3.3.0",
  maxPostLength: 10000,
  maxMediaSize: 100 * 1024 * 1024,
  feedLimit: 30,
  searchLimit: 100,
  messageLimit: 100,
  aiEndpoint: "/api/ai/assistant"
});

const REACTION_TYPES = [
  {key:"like",emoji:"👍"},
  {key:"love",emoji:"❤️"},
  {key:"haha",emoji:"😂"},
  {key:"wow",emoji:"😮"},
  {key:"sad",emoji:"😢"},
  {key:"angry",emoji:"😡"}
];

/* ============================================================
   FUTURE TECHNOLOGY ROADMAP — 2026 TO 2076
   প্রযুক্তির তালিকা; সব প্রযুক্তি এখন সক্রিয় নয়।
   ============================================================ */

const FUTURE_TECHNOLOGY_ROADMAP = [
  {
    category:"AI ও বুদ্ধিমত্তা",
    phase:"বর্তমান",
    items:[
      "Artificial Intelligence (AI)","Machine Learning (ML)",
      "Deep Learning","Generative AI","Multimodal AI",
      "Large Language Models (LLM)","Natural Language Processing (NLP)",
      "Computer Vision","Speech Recognition","Text-to-Speech",
      "Speech-to-Text","AI Translation","Real-Time Voice Translation",
      "AI Image Generation","AI Video Generation","AI Audio Generation",
      "AI Content Moderation","AI Recommendation Systems",
      "Predictive AI","Explainable AI","Federated Learning",
      "Multi-Agent AI","AI Personal Assistant","AI Security",
      "Domain-Specific AI"
    ]
  },
  {
    category:"সোশ্যাল ও যোগাযোগ",
    phase:"বর্তমান",
    items:[
      "Global Social Networking","Real-Time Messaging",
      "Voice Calling","Video Calling","Live Video Streaming",
      "Group Chat","Social Feed","Content Sharing",
      "Reactions and Comments","Friend and Follow System",
      "Digital Communities","Online Marketplace","Creator Economy",
      "Digital Identity","Push Notifications","Live Events",
      "Digital Broadcasting","Social Search"
    ]
  },
  {
    category:"ক্লাউড ও অবকাঠামো",
    phase:"বর্তমান",
    items:[
      "Cloud Computing","Edge Computing","Serverless Computing",
      "Firebase Authentication","Realtime Database","Cloud Storage",
      "Cloudflare Workers","CDN","API Architecture","Microservices",
      "WebRTC","STUN/TURN","WebSockets","PWA",
      "Offline-First Computing","Blockchain","Distributed Systems",
      "Cybersecurity","Encryption","Backup and Disaster Recovery"
    ]
  },
  {
    category:"মিডিয়া ও অ্যাক্সেসিবিলিটি",
    phase:"বর্তমান",
    items:[
      "Image Processing","Video Processing","Audio Processing",
      "Live Broadcasting","4K/8K Media Support","Media Compression",
      "Video Editing","Streaming Technology","Digital Radio",
      "Internet Television","Screen Reader","Voice Navigation",
      "Live Captions","Sign Language Recognition","Accessibility AI",
      "Multilingual Interface","Adaptive User Interface"
    ]
  },
  {
    category:"উন্নত AI",
    phase:"আগামী ৫–১৫ বছর",
    items:[
      "Advanced Autonomous AI Agents","AGI Research",
      "Advanced Multi-Agent Systems","Self-Adaptive AI","Causal AI",
      "Personalized AI","Emotion-Aware Interfaces","AI Digital Humans",
      "AI Video Avatars","Universal Real-Time Translation",
      "AI-Powered Education","AI-Powered Agriculture",
      "AI Business Automation","AI Cyber Defense",
      "Human-AI Collaboration"
    ]
  },
  {
    category:"রোবোটিক্স ও ইমার্সিভ",
    phase:"আগামী ৫–১৫ বছর",
    items:[
      "Humanoid Robots","Social Robots","AI Service Robots",
      "Autonomous Delivery Robots","Agricultural Robots",
      "Medical Robots","Drone Swarms","Collaborative Robots",
      "Autonomous Vehicles","Physical AI","Augmented Reality",
      "Virtual Reality","Mixed Reality","Extended Reality",
      "Spatial Computing","Holographic Communication",
      "Volumetric Video","Digital Twins","Virtual Worlds",
      "Immersive Education"
    ]
  },
  {
    category:"পরবর্তী নেটওয়ার্ক",
    phase:"আগামী ৫–১৫ বছর",
    items:[
      "6G Networks","Satellite Internet","Intelligent Edge AI",
      "Distributed AI Computing","Quantum-Safe Cryptography",
      "Advanced Biometrics","Decentralized Identity",
      "Autonomous Cloud Infrastructure","Smart Data Networks",
      "Intelligent Cybersecurity"
    ]
  },
  {
    category:"কোয়ান্টাম প্রযুক্তি",
    phase:"দীর্ঘমেয়াদি গবেষণা",
    items:[
      "Quantum Computing","Quantum Communication",
      "Quantum Internet","Quantum Sensors",
      "Quantum Machine Learning","Quantum AI Research",
      "Post-Quantum Cryptography","Quantum Simulation",
      "Quantum Cloud Computing","Quantum-Secure Identity"
    ]
  },
  {
    category:"মানব–AI ও নিউরাল",
    phase:"দীর্ঘমেয়াদি গবেষণা",
    items:[
      "Artificial Superintelligence Research","Human-AI Symbiosis",
      "Brain-Computer Interface","Neural Interface",
      "Brain-to-Computer Communication Research",
      "Brain-Controlled Devices","Neural Digital Assistant",
      "Advanced Cognitive Computing","Human Digital Twin Research"
    ]
  },
  {
    category:"রোবোটিক্স ও বায়োটেক",
    phase:"দীর্ঘমেয়াদি গবেষণা",
    items:[
      "Self-Learning Robots","Swarm Intelligence Robotics",
      "Soft Robotics","Bio-Inspired Robotics","Microrobotics",
      "Medical Nanorobotics Research","Synthetic Biology",
      "Genetic Engineering","CRISPR Gene Editing",
      "Personalized Medicine","Regenerative Medicine","Bioinformatics",
      "Bioprinting","Lab-Grown Organs Research",
      "Molecular Computing","Bio-AI Integration"
    ]
  },
  {
    category:"ভবিষ্যৎ যোগাযোগ ও মহাকাশ",
    phase:"দীর্ঘমেয়াদি গবেষণা",
    items:[
      "Brain-to-Brain Communication Research",
      "Holographic Telepresence","Multisensory Communication",
      "Universal Language Interfaces","6G and Beyond",
      "Quantum Communication Networks","Spatial Social Networking",
      "AI-Generated Virtual Environments","Space-Based Internet",
      "Satellite Navigation","Autonomous Space Systems",
      "Space Robotics","Interplanetary Communication",
      "Earth Observation","Planetary Digital Twins",
      "Deep-Space Communication"
    ]
  },
  {
    category:"জ্বালানি ও পরিবেশ",
    phase:"দীর্ঘমেয়াদি গবেষণা",
    items:[
      "Fusion Energy","Advanced Solar Technology",
      "Solid-State Batteries","Smart Energy Networks",
      "Carbon Capture","Climate Prediction AI",
      "Environmental Digital Twins","Smart Agriculture",
      "Precision Farming","Autonomous Environmental Monitoring"
    ]
  }
];

const state = {
  user:null,
  profile:null,
  page:"home",
  feedUnsubscribe:null,
  chatUnsubscribe:null,
  conversationUnsubscribe:null,
  connectionUnsubscribe:null,
  isPublishing:false,
  selectedConversation:null,
  selectedMediaFilter:"all",
  feedPosts:[],
  currentMessages:[],
  connection:false
};

const $ = id => document.getElementById(id);
const safeText = v => String(v ?? "");
const escapeHTML = v => safeText(v).replace(/[&<>"']/g,c=>({
  "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#039;"
}[c]));

function toast(message) {
  const el=$("appToast");
  if(!el) return console.log(message);
  el.textContent=message;
  el.classList.add("show");
  clearTimeout(toast.timer);
  toast.timer=setTimeout(()=>el.classList.remove("show"),3500);
}

const status=(id,msg)=>{if($(id))$(id).textContent=msg;};
const loading=show=>{if($("appLoading"))$("appLoading").hidden=!show;};
const databasePath=p=>ref(database,p);

const safeUnsubscribe=key=>{
  if(typeof state[key]==="function")state[key]();
  state[key]=null;
};

function requireLogin() {
  if(state.user)return true;
  if($("authModal"))$("authModal").hidden=false;
  toast("প্রথমে লগইন করুন।");
  return false;
}

function firebaseError(error) {
  const map={
    "PERMISSION_DENIED":"Firebase Database অনুমতি নেই।",
    "storage/unauthorized":"Firebase Storage অনুমতি নেই।",
    "auth/email-already-in-use":"এই ইমেইলে অ্যাকাউন্ট আছে।",
    "auth/invalid-email":"সঠিক ইমেইল লিখুন।",
    "auth/weak-password":"আরও শক্তিশালী পাসওয়ার্ড দিন।",
    "auth/invalid-credential":"ইমেইল অথবা পাসওয়ার্ড সঠিক নয়।",
    "auth/network-request-failed":"ইন্টারনেট সংযোগ পরীক্ষা করুন।"
  };
  return map[error?.code]||error?.message||"একটি সমস্যা হয়েছে।";
}

/* CONNECTION */

function updateConnection(connected) {
  state.connection=connected===true;
  const light=$("onlineIndicator");
  if(!light)return;
  light.classList.toggle("online",state.connection);
  light.classList.toggle("offline",!state.connection);
  light.title=state.connection?"Firebase সংযোগ সক্রিয়":"Firebase সংযোগ বিচ্ছিন্ন";
  light.setAttribute("aria-label",state.connection?"Firebase connected":"Firebase disconnected");
}

function initializeConnectionMonitor() {
  safeUnsubscribe("connectionUnsubscribe");
  state.connectionUnsubscribe=onValue(
    databasePath(".info/connected"),
    snap=>updateConnection(snap.val()===true),
    ()=>updateConnection(false)
  );
}

/* DYNAMIC 3D BUTTONS */

function enhanceButtonsWithAIAnd3D() {
  if(document.documentElement.dataset.ayna3dReady==="1")return;
  document.documentElement.dataset.ayna3dReady="1";

  const selector="button, .gold-action, .gold-button, .primary-button";
  document.querySelectorAll(selector).forEach(btn=>btn.classList.add("ayna-3d-btn"));

  document.addEventListener("pointerdown",e=>{
    const btn=e.target.closest(selector);
    if(!btn)return;
    btn.classList.add("ayna-3d-btn","is-pressed");
    if(btn.closest(".bottom-navigation")||
       btn.closest(".media-tabs")||
       btn.classList.contains("square-btn")) {
      btn.classList.add("ayna-btn-60");
    }
    btn.parentElement?.classList.add("is-relaxing");
  },{passive:true});

  const release=e=>{
    const btn=e.target.closest(selector);
    if(!btn)return;
    btn.classList.remove("is-pressed");
    btn.parentElement?.classList.remove("is-relaxing");
  };

  ["pointerup","pointercancel","pointerleave"].forEach(type=>{
    document.addEventListener(type,release,{passive:true});
  });
}

/* NAVIGATION */

function openPage(pageName) {
  const page=$(`page-${pageName}`);
  if(!page)return toast("পেজ পাওয়া যায়নি।");

  document.querySelectorAll(".app-page").forEach(p=>p.classList.remove("active"));
  page.classList.add("active");
  state.page=pageName;

  $("sideMenu")?.classList.remove("open");
  $("menuToggle")?.setAttribute("aria-expanded","false");

  const loaders={
    home:loadFeed,
    profile:loadProfile,
    friends:loadFriends,
    chat:loadConversations,
    media:loadMediaGallery,
    marketplace:loadMarketplace,
    explore:loadExplore
  };

  if(loaders[pageName])loaders[pageName]();

  window.AYNA_AI?.setContext({
    activePage:pageName,
    user:state.user?.uid||"guest"
  });

  window.scrollTo({top:0,behavior:"smooth"});
}

$("menuToggle")?.addEventListener("click",()=>{
  const open=$("sideMenu")?.classList.toggle("open");
  $("menuToggle")?.setAttribute("aria-expanded",String(Boolean(open)));
});

$("closeMenu")?.addEventListener("click",()=>{
  $("sideMenu")?.classList.remove("open");
  $("menuToggle")?.setAttribute("aria-expanded","false");
});

document.querySelectorAll("[data-page]").forEach(btn=>{
  btn.addEventListener("click",()=>openPage(btn.dataset.page));
});

/* AUTHENTICATION — PASSWORD SHOW/HIDE */

function installPasswordVisibility(inputId) {
  const input=$(inputId);
  if(!input||input.dataset.visibilityReady==="1")return;

  input.dataset.visibilityReady="1";

  const button=document.createElement("button");
  button.type="button";
  button.className="password-visibility gold-button";
  button.textContent="দেখান";
  button.setAttribute("aria-label","পাসওয়ার্ড দেখান");

  button.addEventListener("click",()=>{
    const show=input.type==="password";
    input.type=show?"text":"password";
    button.textContent=show?"লুকান":"দেখান";
    button.setAttribute("aria-label",show?"পাসওয়ার্ড লুকান":"পাসওয়ার্ড দেখান");
  });

  input.insertAdjacentElement("afterend",button);
}

["loginPassword","registerPassword","confirmPassword"].forEach(installPasswordVisibility);

$("closeAuthModal")?.addEventListener("click",()=>{
  if($("authModal"))$("authModal").hidden=true;
});

$("showLogin")?.addEventListener("click",()=>{
  $("loginForm").hidden=false;
  $("registerForm").hidden=true;
  status("authStatus","");
});

$("showRegister")?.addEventListener("click",()=>{
  $("loginForm").hidden=true;
  $("registerForm").hidden=false;
  status("authStatus","");
});

/* REGISTRATION */

$("registerForm")?.addEventListener("submit",async e=>{
  e.preventDefault();

  const name=$("registerName").value.trim();
  const email=$("registerEmail").value.trim();
  const password=$("registerPassword").value;

  if(password!==$("confirmPassword").value)
    return status("authStatus","পাসওয়ার্ড মিলছে না।");

  if(!$("acceptTerms").checked)
    return status("authStatus","শর্তাবলি গ্রহণ করুন।");

  try {
    loading(true);
    await authReady;

    const res=await createUserWithEmailAndPassword(auth,email,password);

    await updateProfile(res.user,{displayName:name});

    await set(databasePath(`users/${res.user.uid}`),{
      uid:res.user.uid,
      name,
      email,
      username:"",
      bio:"",
      photoURL:"",
      createdAt:Date.now(),
      accountStatus:"active"
    });

    await sendEmailVerification(res.user);

    $("authModal").hidden=true;
    toast("অ্যাকাউন্ট তৈরি হয়েছে। ইমেইল যাচাই করুন।");

  } catch(err) {
    status("authStatus",firebaseError(err));
  } finally {
    loading(false);
  }
});

/* LOGIN */

$("loginForm")?.addEventListener("submit",async e=>{
  e.preventDefault();

  try {
    loading(true);
    await authReady;

    await signInWithEmailAndPassword(
      auth,
      $("loginEmail").value.trim(),
      $("loginPassword").value
    );

    $("authModal").hidden=true;
    toast("লগইন সফল হয়েছে।");

  } catch(err) {
    status("authStatus",firebaseError(err));
  } finally {
    loading(false);
  }
});

/* LOGOUT AND PASSWORD RESET */

async function logout() {
  try {
    await signOut(auth);
    $("sideMenu")?.classList.remove("open");
    toast("লগআউট সফল হয়েছে।");
  } catch(err) {
    toast(firebaseError(err));
  }
}

$("menuLogout")?.addEventListener("click",logout);
$("logoutBtn")?.addEventListener("click",logout);

$("forgotPasswordBtn")?.addEventListener("click",async()=>{
  const email=$("loginEmail").value.trim();
  if(!email)return toast("প্রথমে ইমেইল লিখুন।");

  try {
    await sendPasswordResetEmail(auth,email);
    toast("পাসওয়ার্ড রিসেট ইমেইল পাঠানো হয়েছে।");
  } catch(err) {
    toast(firebaseError(err));
  }
});

$("verifyEmailBtn")?.addEventListener("click",async()=>{
  if(requireLogin()) {
    await sendEmailVerification(state.user);
    toast("যাচাইকরণ ইমেইল পাঠানো হয়েছে।");
  }
});

$("resetPasswordBtn")?.addEventListener("click",async()=>{
  if(requireLogin()) {
    await sendPasswordResetEmail(auth,state.user.email);
    toast("রিসেট ইমেইল পাঠানো হয়েছে।");
  }
});

/* AUTH STATE */

onAuthStateChanged(auth,async user=>{
  state.user=user||null;

  safeUnsubscribe("feedUnsubscribe");
  safeUnsubscribe("chatUnsubscribe");
  safeUnsubscribe("conversationUnsubscribe");

  const name=user?.displayName||"AYNA BOOK User";

  if($("composerUsername"))$("composerUsername").textContent=name;
  if($("profileName"))$("profileName").textContent=name;
  if($("profileUsername")) {
    $("profileUsername").textContent=user
      ?`@${user.uid.slice(0,10)}`
      :"@username";
  }

  if(!user) {
    state.profile=null;
    if($("authModal"))$("authModal").hidden=false;
    return;
  }

  if($("authModal"))$("authModal").hidden=true;

  await loadProfile();
  loadFeed();
  loadFriends();
  loadConversations();
  loadSettings();
  loadCart();
  loadGroups();
});

/* PROFILE */

async function loadProfile() {
  if(!state.user)return;

  try {
    const snap=await get(databasePath(`users/${state.user.uid}`));
    state.profile=snap.val()||{};

    const p=state.profile;

    if($("displayName"))$("displayName").value=p.name||"";
    if($("username"))$("username").value=p.username||"";
    if($("bio"))$("bio").value=p.bio||"";
    if($("location"))$("location").value=p.location||"";
    if($("website"))$("website").value=p.website||"";

    if(p.photoURL&&$("profileAvatar")) {
      $("profileAvatar").innerHTML=
        `<img class="profile-avatar" src="${escapeHTML(p.photoURL)}" alt="Profile">`;
    }

    if(p.coverURL&&$("coverPhoto")) {
      $("coverPhoto").style.backgroundImage=`url("${p.coverURL}")`;
      $("coverPhoto").style.backgroundSize="cover";
    }

  } catch(err) {
    console.error("Profile load:",err);
  }
}

$("profileForm")?.addEventListener("submit",async e=>{
  e.preventDefault();
  if(!requireLogin())return;

  const profile={
    name:$("displayName").value.trim(),
    username:$("username").value.trim().replace(/^@/,""),
    bio:$("bio").value.trim(),
    location:$("location").value.trim(),
    website:$("website").value.trim(),
    updatedAt:Date.now()
  };

  try {
    await update(databasePath(`users/${state.user.uid}`),profile);
    await updateProfile(state.user,{displayName:profile.name});
    state.profile={...state.profile,...profile};
    toast("প্রোফাইল আপডেট হয়েছে।");
  } catch(err) {
    toast(firebaseError(err));
  }
});

/* STORAGE UPLOAD */

const postFileInputs=["imageInput","videoInput","audioInput"];
const getPostFiles=()=>postFileInputs.flatMap(id=>[...($(id)?.files||[])]);

async function uploadMedia(file,folder="user-media") {
  if(!requireLogin())throw new Error("Login required");
  if(!(file instanceof File))throw new Error("সঠিক ফাইল নির্বাচন করুন।");
  if(file.size>AYNA.maxMediaSize)
    throw new Error("ফাইল ১০০ MB-এর বেশি হতে পারবে না।");

  const allowed=[
    "image/jpeg","image/png","image/webp","image/gif",
    "video/mp4","video/webm",
    "audio/mpeg","audio/wav","audio/ogg","audio/mp4"
  ];

  if(!allowed.includes(file.type))
    throw new Error("এই ফাইল ফরম্যাট সমর্থিত নয়।");

  const safeName=file.name.replace(/[^a-zA-Z0-9._-]/g,"_");
  const path=`${folder}/${state.user.uid}/${Date.now()}-${safeName}`;

  const task=uploadBytesResumable(storageRef(storage,path),file);

  return new Promise((resolve,reject)=>{
    task.on(
      "state_changed",
      s=>{
        status(
          "postStatus",
          `আপলোড হচ্ছে ${Math.round((s.bytesTransferred/s.totalBytes)*100)}%`
        );
      },
      reject,
      async()=>{
        try {
          resolve({
            name:file.name,
            type:file.type,
            size:file.size,
            url:await getDownloadURL(task.snapshot.ref),
            storagePath:path
          });
        } catch(err) {
          reject(err);
        }
      }
    );
  });
}

postFileInputs.forEach(id=>{
  $(id)?.addEventListener("change",()=>{
    if($("selectedMedia")) {
      $("selectedMedia").textContent=getPostFiles()
        .map(f=>`${f.name} (${Math.round(f.size/1024)} KB)`)
        .join(" • ");
    }
  });
});

/* CREATE POSTS — TEXT / IMAGE / VIDEO / AUDIO */

$("publishPost")?.addEventListener("click",async()=>{
  if(!requireLogin()||state.isPublishing)return;

  const text=$("postText").value.trim();
  const audience=$("postAudience").value;
  const files=getPostFiles();

  if(!text&&!files.length)
    return toast("পোস্ট লিখুন অথবা মিডিয়া নির্বাচন করুন।");

  if(text.length>AYNA.maxPostLength)
    return toast("পোস্টের দৈর্ঘ্য বেশি হয়েছে।");

  state.isPublishing=true;
  $("publishPost").disabled=true;

  try {
    loading(true);

    const media=[];

    for(const file of files) {
      media.push(await uploadMedia(file,"user-media"));
    }

    const postRef=push(databasePath("posts"));

    await set(postRef,{
      postId:postRef.key,
      authorUid:state.user.uid,
      authorName:state.user.displayName||"AYNA User",
      authorPhoto:state.user.photoURL||"",
      text,
      audience,
      media,
      createdAt:Date.now(),
      serverCreatedAt:databaseTimestamp(),
      likes:{},
      reactions:{},
      commentsCount:0,
      status:"published"
    });

    $("postText").value="";
    postFileInputs.forEach(id=>{
      if($(id))$(id).value="";
    });

    if($("selectedMedia"))$("selectedMedia").textContent="";
    status("postStatus","");
    toast("পোস্ট প্রকাশিত হয়েছে।");

  } catch(err) {
    status("postStatus",firebaseError(err));
  } finally {
    state.isPublishing=false;
    $("publishPost").disabled=false;
    loading(false);
  }
});

/* FEED */

function loadFeed() {
  if(!$("feedContainer"))return;

  safeUnsubscribe("feedUnsubscribe");

  const q=query(
    databasePath("posts"),
    orderByChild("createdAt"),
    limitToLast(AYNA.feedLimit)
  );

  state.feedUnsubscribe=onValue(q,snap=>{
    const posts=[];

    snap.forEach(c=>{
      const p=c.val();

      if(!p||p.status!=="published")return;

      if(p.audience==="public"||
         (state.user&&p.authorUid===state.user.uid)) {
        posts.push(p);
      }
    });

    posts.sort((a,b)=>(b.createdAt||0)-(a.createdAt||0));
    state.feedPosts=posts;
    renderFeed(posts);

  },err=>{
    $("feedContainer").innerHTML=
      `<div class="content-card">${escapeHTML(firebaseError(err))}</div>`;
  });
}

function getReactionSummary(reactions={}) {
  const counts={};
  let total=0;
  let myReaction=null;

  Object.entries(reactions||{}).forEach(([uid,type])=>{
    if(!type)return;
    total++;
    counts[type]=(counts[type]||0)+1;
    if(uid===state.user?.uid)myReaction=type;
  });

  const topEmojis=REACTION_TYPES
    .filter(r=>counts[r.key])
    .slice(0,3)
    .map(r=>r.emoji)
    .join("");

  return {total,myReaction,topEmojis};
}

/* POST DISPLAY */

function renderPost(post) {
  const postId=escapeHTML(post.postId);
  const isOwner=Boolean(state.user&&post.authorUid===state.user.uid);

  const merged={...(post.reactions||{})};

  Object.keys(post.likes||{}).forEach(uid=>{
    if(!merged[uid])merged[uid]="like";
  });

  const {total,myReaction,topEmojis}=getReactionSummary(merged);
  const myEmoji=REACTION_TYPES.find(r=>r.key===myReaction)?.emoji||"👍";

  const mediaHTML=(post.media||[]).map(m=>{
    const u=escapeHTML(m.url||"");

    if(m.type?.startsWith("image/"))
      return `<img class="post-media" src="${u}" alt="" loading="lazy">`;

    if(m.type?.startsWith("video/"))
      return `<video class="post-media" src="${u}" controls playsinline></video>`;

    if(m.type?.startsWith("audio/"))
      return `<audio src="${u}" controls></audio>`;

    return "";
  }).join("");

  const pickerHTML=REACTION_TYPES.map(r=>
    `<button type="button" data-react-pick="${postId}" data-react-type="${r.key}">${r.emoji}</button>`
  ).join("");

  return `
    <article class="post-card" data-post-id="${postId}">
      <div class="post-header">
        <div class="post-header-left">
          <img class="post-avatar"
            src="${escapeHTML(post.authorPhoto||"")}"
            alt=""
            onerror="this.style.display='none'">
          <div>
            <strong class="post-author">${escapeHTML(post.authorName||"AYNA User")}</strong>
            <div class="post-time">
              ${new Date(post.createdAt||Date.now()).toLocaleString()}
              ${post.editedAt?'<span class="post-badge-edited">(সংশোধিত)</span>':""}
              ${post.republishedAt?'<span class="post-badge-edited">(পুনরায় পাবলিশড)</span>':""}
            </div>
          </div>
        </div>

        <div class="post-menu-wrap">
          <button type="button" class="post-more-btn"
            data-post-menu-toggle="${postId}" aria-label="Post options">⋯</button>

          <div class="post-dropdown" id="postMenu-${postId}">
            <button type="button" data-copy-post-text="${postId}">
              📋 শুধু পোস্টের লেখা কপি
            </button>
            <button type="button" data-share="${postId}">
              ↗ শেয়ার লিংক কপি
            </button>
            <button type="button" data-republish-post="${postId}">
              🔁 পুনরায় পাবলিশ
            </button>
            ${isOwner?`
              <button type="button" data-edit-post="${postId}">✏️ সংশোধন</button>
              <button type="button" class="danger" data-delete-post="${postId}">🗑️ ডিলিট</button>
            `:""}
          </div>
        </div>
      </div>

      <div class="post-content">${escapeHTML(post.text||"")}</div>
      ${mediaHTML}

      <div class="post-actions">
        <div class="react-wrap">
          <div class="react-picker" id="reactPicker-${postId}">${pickerHTML}</div>
          <button type="button" class="gold-button"
            data-react-toggle="${postId}">
            ${myEmoji} ${topEmojis?`${topEmojis} `:""}${total}
          </button>
        </div>

        <button type="button" class="gold-button" data-comment-toggle="${postId}">
          💬 ${post.commentsCount||0}
        </button>

        <button type="button" class="gold-button" data-share="${postId}">
          ↗ Share
        </button>
      </div>

      <div class="post-comments-box" id="commentsBox-${postId}" hidden>
        <div class="comments-list" id="commentsList-${postId}">লোড হচ্ছে...</div>
        <form class="comment-form" data-comment-form="${postId}">
          <input type="text" placeholder="মন্তব্য লিখুন..." maxlength="1000" required>
          <button type="submit" class="gold-button">পাঠান</button>
        </form>
      </div>
    </article>
  `;
}

function renderFeed(posts) {
  const box=$("feedContainer");
  if(!box)return;

  box.innerHTML=posts.length
    ?posts.map(renderPost).join("")
    :`<div class="content-card">এখনো কোনো পোস্ট নেই।</div>`;

  if($("profilePostCount")) {
    $("profilePostCount").textContent=
      posts.filter(p=>p.authorUid===state.user?.uid).length;
  }
}

/* POST ACTIONS */

document.addEventListener("click",e=>{
  if(!e.target.closest(".post-menu-wrap")) {
    document.querySelectorAll(".post-dropdown.open")
      .forEach(el=>el.classList.remove("open"));
  }

  if(!e.target.closest(".react-wrap")) {
    document.querySelectorAll(".react-picker.open")
      .forEach(el=>el.classList.remove("open"));
  }
});

$("feedContainer")?.addEventListener("click",async e=>{
  /* Copy ONLY the selected post text */
  const copyBtn=e.target.closest("[data-copy-post-text]");

  if(copyBtn) {
    const post=state.feedPosts.find(
      p=>p.postId===copyBtn.dataset.copyPostText
    );

    const onlyText=String(post?.text||"").trim();

    if(!onlyText)
      return toast("এই পোস্টে কপি করার মতো লেখা নেই।");

    try {
      if(navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(onlyText);
      } else {
        const temp=document.createElement("textarea");
        temp.value=onlyText;
        temp.setAttribute("readonly","");
        temp.style.position="fixed";
        temp.style.opacity="0";
        document.body.appendChild(temp);
        temp.select();

        const ok=document.execCommand("copy");
        temp.remove();

        if(!ok)throw new Error("Copy unavailable");
      }

      toast("শুধু পোস্টের লেখাটি কপি হয়েছে।");

    } catch {
      toast("কপি করা যায়নি। ব্রাউজারের অনুমতি পরীক্ষা করুন।");
    }

    return;
  }

  const menuBtn=e.target.closest("[data-post-menu-toggle]");

  if(menuBtn) {
    const menu=$(`postMenu-${menuBtn.dataset.postMenuToggle}`);

    document.querySelectorAll(".post-dropdown.open").forEach(el=>{
      if(el!==menu)el.classList.remove("open");
    });

    return menu?.classList.toggle("open");
  }

  const reactBtn=e.target.closest("[data-react-toggle]");

  if(reactBtn) {
    const picker=$(`reactPicker-${reactBtn.dataset.reactToggle}`);

    document.querySelectorAll(".react-picker.open").forEach(el=>{
      if(el!==picker)el.classList.remove("open");
    });

    return picker?.classList.toggle("open");
  }

  const pick=e.target.closest("[data-react-pick]");

  if(pick) {
    if(!requireLogin())return;

    await runTransaction(
      databasePath(`posts/${pick.dataset.reactPick}/reactions/${state.user.uid}`),
      current=>current===pick.dataset.reactType?null:pick.dataset.reactType
    );

    pick.closest(".react-picker")?.classList.remove("open");
    return;
  }

  const cToggle=e.target.closest("[data-comment-toggle]");

  if(cToggle) {
    const id=cToggle.dataset.commentToggle;
    const box=$(`commentsBox-${id}`);

    box.hidden=!box.hidden;

    if(!box.hidden) {
      const snap=await get(
        query(databasePath(`post_comments/${id}`),limitToLast(30))
      );

      const list=[];
      snap.forEach(c=>list.push(c.val()));

      $(`commentsList-${id}`).innerHTML=list.length
        ?list.map(c=>
          `<div class="comment-item"><strong>${escapeHTML(c.authorName)}:</strong> ${escapeHTML(c.text)}</div>`
        ).join("")
        :"<p>কোনো মন্তব্য নেই।</p>";
    }

    return;
  }

  const editBtn=e.target.closest("[data-edit-post]");

  if(editBtn&&requireLogin()) {
    const id=editBtn.dataset.editPost;
    const post=state.feedPosts.find(p=>p.postId===id);

    if(!post||post.authorUid!==state.user.uid)
      return toast("শুধুমাত্র নিজের পোস্ট সংশোধন করা যাবে।");

    const next=prompt("পোস্ট সংশোধন করুন:",post.text||"");

    if(next!==null) {
      await update(databasePath(`posts/${id}`),{
        text:next.trim(),
        editedAt:Date.now()
      });
      toast("সংশোধিত হয়েছে।");
    }

    return;
  }

  const repubBtn=e.target.closest("[data-republish-post]");

  if(repubBtn&&requireLogin()) {
    const original=state.feedPosts.find(
      p=>p.postId===repubBtn.dataset.republishPost
    );

    if(!original)return;

    const newRef=push(databasePath("posts"));

    await set(newRef,{
      ...original,
      postId:newRef.key,
      authorUid:state.user.uid,
      authorName:state.user.displayName||"AYNA User",
      authorPhoto:state.user.photoURL||"",
      reactions:{},
      likes:{},
      commentsCount:0,
      republishedAt:Date.now(),
      createdAt:Date.now(),
      serverCreatedAt:databaseTimestamp()
    });

    toast("পুনরায় পাবলিশ হয়েছে।");
    return;
  }

  const delBtn=e.target.closest("[data-delete-post]");

  if(delBtn&&requireLogin()) {
    const id=delBtn.dataset.deletePost;
    const post=state.feedPosts.find(p=>p.postId===id);

    if(!post||post.authorUid!==state.user.uid)return;

    if(confirm("পোস্টটি ডিলিট করবেন?")) {
      await remove(databasePath(`posts/${id}`));
      toast("ডিলিট হয়েছে।");
    }

    return;
  }

  const shareBtn=e.target.closest("[data-share]");

  if(shareBtn) {
    const url=`${location.origin}${location.pathname}#post-${shareBtn.dataset.share}`;

    try {
      await navigator.clipboard.writeText(url);
      toast("শেয়ার লিংক কপি হয়েছে।");
    } catch {
      toast(url);
    }
  }
});

/* COMMENTS */

$("feedContainer")?.addEventListener("submit",async e=>{
  const form=e.target.closest("[data-comment-form]");
  if(!form||!requireLogin())return;

  e.preventDefault();

  const id=form.dataset.commentForm;
  const input=form.querySelector("input");
  const text=input?.value.trim();

  if(!text)return;

  const commentRef=push(databasePath(`post_comments/${id}`));

  await set(commentRef,{
    commentId:commentRef.key,
    authorUid:state.user.uid,
    authorName:state.user.displayName||"AYNA User",
    text,
    createdAt:Date.now()
  });

  input.value="";

  $(`commentsList-${id}`)?.insertAdjacentHTML(
    "beforeend",
    `<div class="comment-item"><strong>${escapeHTML(state.user.displayName||"AYNA User")}:</strong> ${escapeHTML(text)}</div>`
  );

  toast("মন্তব্য প্রকাশিত হয়েছে।");
});

$("loadMorePosts")?.addEventListener("click",()=>{
  toast("বর্তমান ফিডে সর্বশেষ ৩০টি পোস্ট দেখানো হচ্ছে।");
});

/* MEDIA GALLERY */

async function loadMediaGallery() {
  if(!state.user||!$("mediaGallery"))return;

  const snap=await get(
    query(databasePath("media"),orderByChild("createdAt"),limitToLast(100))
  );

  const items=[];

  snap.forEach(c=>{
    const item=c.val();

    if(item.ownerUid===state.user.uid&&
       (state.selectedMediaFilter==="all"||
        item.type?.startsWith(state.selectedMediaFilter+"/"))) {
      items.push(item);
    }
  });

  items.reverse();

  $("mediaGallery").innerHTML=items.map(item=>
    item.type?.startsWith("image/")
      ?`<img src="${escapeHTML(item.url)}" alt="">`
      :item.type?.startsWith("video/")
        ?`<video src="${escapeHTML(item.url)}" controls></video>`
        :`<audio src="${escapeHTML(item.url)}" controls></audio>`
  ).join("")||"<p>কোনো মিডিয়া নেই।</p>";
}

$("mediaUploadInput")?.addEventListener("change",async e=>{
  if(!requireLogin())return;

  try {
    for(const file of [...e.target.files]) {
      const uploaded=await uploadMedia(file,"user-media");
      const mediaRef=push(databasePath("media"));

      await set(mediaRef,{
        ...uploaded,
        ownerUid:state.user.uid,
        createdAt:Date.now()
      });
    }

    status("mediaUploadStatus","মিডিয়া আপলোড সম্পন্ন হয়েছে।");
    loadMediaGallery();

  } catch(err) {
    status("mediaUploadStatus",firebaseError(err));
  }
});

document.querySelectorAll("[data-media-filter]").forEach(button=>{
  button.addEventListener("click",()=>{
    state.selectedMediaFilter=button.dataset.mediaFilter;
    loadMediaGallery();
  });
});

/* PROFILE PHOTO AND COVER */

async function uploadProfileImage(file,type) {
  if(!requireLogin())return;

  const uploaded=await uploadMedia(file,"profilePhotos");
  const field=type==="cover"?"coverURL":"photoURL";

  await update(databasePath(`users/${state.user.uid}`),{
    [field]:uploaded.url,
    updatedAt:Date.now()
  });

  if(type==="cover"&&$("coverPhoto")) {
    $("coverPhoto").style.backgroundImage=`url("${uploaded.url}")`;
    $("coverPhoto").style.backgroundSize="cover";
  }

  if(type==="avatar") {
    if($("profileAvatar")) {
      $("profileAvatar").innerHTML=
        `<img class="profile-avatar" src="${escapeHTML(uploaded.url)}" alt="">`;
    }

    await updateProfile(state.user,{photoURL:uploaded.url});
  }

  toast("ছবি আপডেট হয়েছে।");
}

$("profilePhotoInput")?.addEventListener("change",e=>{
  if(e.target.files?.[0])uploadProfileImage(e.target.files[0],"avatar")
    .catch(err=>toast(firebaseError(err)));
});

$("coverInput")?.addEventListener("change",e=>{
  if(e.target.files?.[0])uploadProfileImage(e.target.files[0],"cover")
    .catch(err=>toast(firebaseError(err)));
});

/* FRIENDS */

async function loadFriends() {
  if(!state.user)return;

  const [requestSnap,friendsSnap]=await Promise.all([
    get(databasePath(`friend_requests/${state.user.uid}`)),
    get(databasePath(`friends/${state.user.uid}`))
  ]);

  const requests=Object.entries(requestSnap.val()||{});

  if($("friendRequests")) {
    $("friendRequests").innerHTML=requests.length
      ?requests.map(([uid,data])=>`
        <div class="friend-item">
          <strong>${escapeHTML(data.name)}</strong>
          <button class="gold-button" data-accept-friend="${escapeHTML(uid)}">Accept</button>
          <button class="gold-button" data-reject-friend="${escapeHTML(uid)}">Reject</button>
        </div>
      `).join("")
      :"<p>কোনো অনুরোধ নেই।</p>";
  }

  const friends=Object.entries(friendsSnap.val()||{});

  if($("peopleResults")&&friends.length) {
    $("peopleResults").innerHTML=friends.map(([uid,data])=>`
      <div class="friend-item">
        <strong>${escapeHTML(data.name)}</strong>
        <button class="gold-button" data-open-chat="${escapeHTML(uid)}">Message</button>
      </div>
    `).join("");
  }

  if($("followerCount"))$("followerCount").textContent=friends.length;
}

$("friendRequests")?.addEventListener("click",async e=>{
  const accept=e.target.closest("[data-accept-friend]");
  const reject=e.target.closest("[data-reject-friend]");

  if(accept&&requireLogin()) {
    const uid=accept.dataset.acceptFriend;

    const snap=await get(
      databasePath(`friend_requests/${state.user.uid}/${uid}`)
    );

    if(!snap.exists())return;

    await update(databasePath(""),{
      [`friends/${state.user.uid}/${uid}`]:{
        uid,
        name:snap.val().name,
        since:Date.now()
      },
      [`friends/${uid}/${state.user.uid}`]:{
        uid:state.user.uid,
        name:state.user.displayName||"AYNA User",
        since:Date.now()
      },
      [`friend_requests/${state.user.uid}/${uid}`]:null
    });

    loadFriends();
  }

  if(reject&&requireLogin()) {
    await remove(
      databasePath(`friend_requests/${state.user.uid}/${reject.dataset.rejectFriend}`)
    );
    loadFriends();
  }
});

/* PEOPLE SEARCH */

$("searchPeopleBtn")?.addEventListener("click",async()=>{
  if(!requireLogin())return;

  const term=$("peopleSearch").value.trim().toLowerCase();
  if(!term)return toast("নাম লিখুন।");

  try {
    const snap=await get(
      query(databasePath("users"),limitToLast(AYNA.searchLimit))
    );

    const results=[];

    snap.forEach(c=>{
      const user=c.val();

      if(user.uid!==state.user.uid&&
         `${user.name||""} ${user.username||""}`.toLowerCase().includes(term)) {
        results.push(user);
      }
    });

    $("peopleResults").innerHTML=results.length
      ?results.map(user=>`
        <div class="friend-item">
          <strong>${escapeHTML(user.name)}</strong>
          <button class="gold-button" data-add-friend="${escapeHTML(user.uid)}">Add</button>
        </div>
      `).join("")
      :"<p>পাওয়া যায়নি।</p>";

  } catch(err) {
    toast(firebaseError(err));
  }
});

$("peopleResults")?.addEventListener("click",async e=>{
  const chat=e.target.closest("[data-open-chat]");
  if(chat)return openConversation(chat.dataset.openChat);

  const add=e.target.closest("[data-add-friend]");

  if(add&&requireLogin()) {
    await set(
      databasePath(`friend_requests/${add.dataset.addFriend}/${state.user.uid}`),
      {
        uid:state.user.uid,
        name:state.user.displayName||"AYNA User",
        createdAt:Date.now()
      }
    );

    toast("অনুরোধ পাঠানো হয়েছে।");
  }
});

/* GROUPS */

async function loadGroups() {
  if(!state.user||!$("groupsContainer"))return;

  const snap=await get(
    query(databasePath("groups"),limitToLast(50))
  );

  const groups=[];
  snap.forEach(c=>groups.push(c.val()));

  $("groupsContainer").innerHTML=groups.map(group=>`
    <div class="explore-item">
      <strong>${escapeHTML(group.name)}</strong>
      <p>${escapeHTML(group.description||"")}</p>
      <button class="gold-button" data-join-group="${escapeHTML(group.groupId)}">Join</button>
    </div>
  `).join("")||"<p>কোনো গ্রুপ নেই।</p>";
}

$("createGroupBtn")?.addEventListener("click",async()=>{
  if(!requireLogin())return;

  const name=prompt("গ্রুপের নাম:");
  if(!name?.trim())return;

  const groupRef=push(databasePath("groups"));

  await set(groupRef,{
    groupId:groupRef.key,
    name:name.trim(),
    description:prompt("বিবরণ:")||"",
    ownerUid:state.user.uid,
    members:{[state.user.uid]:true},
    createdAt:Date.now()
  });

  loadGroups();
});

$("groupsContainer")?.addEventListener("click",async e=>{
  const button=e.target.closest("[data-join-group]");

  if(button&&requireLogin()) {
    await set(
      databasePath(`groups/${button.dataset.joinGroup}/members/${state.user.uid}`),
      true
    );

    toast("যোগ দিয়েছেন।");
  }
});

/* CHAT */

async function openConversation(otherUid) {
  if(!requireLogin()||otherUid===state.user.uid)return;

  const id=[state.user.uid,otherUid].sort().join("_");

  state.selectedConversation=id;
  openPage("chat");

  if($("chatHeader"))
    $("chatHeader").textContent=`Conversation: ${otherUid}`;

  safeUnsubscribe("conversationUnsubscribe");

  state.conversationUnsubscribe=onValue(
    query(
      databasePath(`messages/${id}`),
      orderByChild("createdAt"),
      limitToLast(AYNA.messageLimit)
    ),
    snap=>{
      const messages=[];
      snap.forEach(c=>messages.push(c.val()));

      const box=$("messageContainer");
      if(!box)return;

      box.innerHTML=messages.map(message=>{
        const mediaHTML=
          message.media?.type?.startsWith("image/")
            ?`<img class="chat-media" src="${escapeHTML(message.media.url)}" alt="সংযুক্ত ছবি">`
            :message.media?.type?.startsWith("video/")
              ?`<video class="chat-media" src="${escapeHTML(message.media.url)}" controls playsinline></video>`
              :message.media?.type?.startsWith("audio/")
                ?`<audio src="${escapeHTML(message.media.url)}" controls></audio>`
                :"";

        return `
          <div class="chat-message ${message.senderUid===state.user?.uid?"mine":""}">
            <p>${escapeHTML(message.text||"")}</p>
            ${mediaHTML}
          </div>
        `;
      }).join("");

      box.scrollTop=box.scrollHeight;
    }
  );
}

$("messageForm")?.addEventListener("submit",async e=>{
  e.preventDefault();

  if(!requireLogin()||!state.selectedConversation)return;

  const text=$("messageInput").value.trim();
  const file=$("chatMediaInput")?.files?.[0];

  if(!text&&!file)return;

  try {
    const media=file?await uploadMedia(file,"user-media"):null;

    const messageRef=push(
      databasePath(`messages/${state.selectedConversation}`)
    );

    await set(messageRef,{
      messageId:messageRef.key,
      senderUid:state.user.uid,
      senderName:state.user.displayName||"AYNA User",
      text,
      media,
      createdAt:Date.now()
    });

    const participants=state.selectedConversation.split("_");

    for(const uid of participants) {
      await update(
        databasePath(`conversations/${uid}/${state.selectedConversation}`),
        {
          lastMessage:text||"Media",
          lastMessageAt:Date.now(),
          participants
        }
      );
    }

    $("messageInput").value="";
    if($("chatMediaInput"))$("chatMediaInput").value="";

  } catch(err) {
    toast(firebaseError(err));
  }
});

async function loadConversations() {
  if(!state.user||!$("conversationList"))return;

  safeUnsubscribe("chatUnsubscribe");

  state.chatUnsubscribe=onValue(
    databasePath(`conversations/${state.user.uid}`),
    snap=>{
      const list=[];

      snap.forEach(c=>list.push({id:c.key,...c.val()}));

      list.sort((a,b)=>(b.lastMessageAt||0)-(a.lastMessageAt||0));

      $("conversationList").innerHTML=list.map(item=>{
        const other=(item.participants||[])
          .find(uid=>uid!==state.user.uid)||"";

        return `
          <button class="gold-action" data-conversation="${escapeHTML(other)}">
            ${escapeHTML(item.lastMessage||"Chat")}
          </button>
        `;
      }).join("")||"<p>কোনো চ্যাট নেই।</p>";
    }
  );
}

$("conversationList")?.addEventListener("click",e=>{
  const button=e.target.closest("[data-conversation]");
  if(button)openConversation(button.dataset.conversation);
});

$("chatSearch")?.addEventListener("input",e=>{
  const term=e.target.value.toLowerCase();

  document.querySelectorAll("#conversationList button").forEach(button=>{
    button.hidden=!button.textContent.toLowerCase().includes(term);
  });
});

/* MARKETPLACE */

async function loadMarketplace() {
  if(!$("marketplaceProducts"))return;

  const snap=await get(
    query(databasePath("products"),limitToLast(100))
  );

  const products=[];

  snap.forEach(c=>{
    const product=c.val();
    if(product.status==="published")products.push(product);
  });

  $("marketplaceProducts").innerHTML=products.reverse().map(product=>`
    <div class="market-item">
      <h3>${escapeHTML(product.name)}</h3>
      <p>${escapeHTML(product.description||"")}</p>
      <strong>${escapeHTML(product.price||"")}</strong>
      <button class="gold-button" data-add-cart="${escapeHTML(product.productId)}">Cart</button>
    </div>
  `).join("")||"<p>কোনো পণ্য নেই।</p>";
}

$("addProductBtn")?.addEventListener("click",async()=>{
  if(!requireLogin())return;

  const name=prompt("পণ্যের নাম:");
  if(!name?.trim())return;

  const productRef=push(databasePath("products"));

  await set(productRef,{
    productId:productRef.key,
    ownerUid:state.user.uid,
    name:name.trim(),
    price:prompt("মূল্য:")||"",
    description:prompt("বিবরণ:")||"",
    status:"published",
    createdAt:Date.now()
  });

  loadMarketplace();
});

$("marketplaceProducts")?.addEventListener("click",async e=>{
  const button=e.target.closest("[data-add-cart]");

  if(button&&requireLogin()) {
    await set(
      databasePath(`shopping_carts/${state.user.uid}/${button.dataset.addCart}`),
      {
        productId:button.dataset.addCart,
        addedAt:Date.now(),
        quantity:1
      }
    );

    toast("কার্টে যোগ হয়েছে।");
    loadCart();
  }
});

async function loadCart() {
  if(!state.user||!$("shoppingCart"))return;

  const snap=await get(
    databasePath(`shopping_carts/${state.user.uid}`)
  );

  const cart=snap.val()||{};

  $("shoppingCart").innerHTML=Object.keys(cart).map(id=>`
    <div>
      <span>${escapeHTML(id)}</span>
      <button class="gold-button" data-remove-cart="${escapeHTML(id)}">Remove</button>
    </div>
  `).join("")||"<p>কার্ট খালি।</p>";
}

$("shoppingCart")?.addEventListener("click",async e=>{
  const button=e.target.closest("[data-remove-cart]");

  if(button&&requireLogin()) {
    await remove(
      databasePath(`shopping_carts/${state.user.uid}/${button.dataset.removeCart}`)
    );
    loadCart();
  }
});

/* REAL AI BACKEND — NO FAKE AI RESPONSE */

async function askAYNAAI(promptText,context={}) {
  const headers={"Content-Type":"application/json"};

  if(state.user) {
    headers.Authorization=`Bearer ${await state.user.getIdToken()}`;
  }

  let response;

  try {
    response=await fetch(AYNA.aiEndpoint,{
      method:"POST",
      headers,
      body:JSON.stringify({prompt:promptText,context})
    });
  } catch(error) {
    console.error("AYNA AI connection:",error);
    throw new Error("AYNA AI সার্ভারে সংযোগ করা যাচ্ছে না। AI backend সংযুক্ত করুন।");
  }

  if(!response.ok) {
    throw new Error(`AYNA AI সার্ভার ত্রুটি: HTTP ${response.status}`);
  }

  const data=await response.json();

  if(typeof data.answer!=="string"||!data.answer.trim()) {
    throw new Error("AI সার্ভার থেকে বৈধ উত্তর পাওয়া যায়নি।");
  }

  return data.answer;
}

window.AYNA_AI={
  context:{},

  setContext(context) {
    this.context={...this.context,...context};
  },

  ask:(prompt,context={})=>
    askAYNAAI(prompt,{...window.AYNA_AI.context,...context})
};

document.querySelectorAll("[data-ai-prompt]").forEach(button=>{
  button.addEventListener("click",()=>{
    if($("aiPrompt")) {
      $("aiPrompt").value=button.dataset.aiPrompt;
      $("aiPrompt").focus();
    }
  });
});

$("aiForm")?.addEventListener("submit",async e=>{
  e.preventDefault();

  const text=$("aiPrompt").value.trim();
  if(!text)return;

  $("aiConversation").insertAdjacentHTML(
    "beforeend",
    `<div class="chat-message mine"><strong>আপনি:</strong> ${escapeHTML(text)}</div>`
  );

  $("aiPrompt").value="";

  try {
    const answer=await askAYNAAI(text);

    $("aiConversation").insertAdjacentHTML(
      "beforeend",
      `<div class="chat-message"><strong>AYNA AI:</strong> ${escapeHTML(answer)}</div>`
    );
  } catch(err) {
    toast(err.message);
  }
});

$("aiPostAssist")?.addEventListener("click",async()=>{
  try {
    $("postText").value=await askAYNAAI(
      $("postText").value.trim()||"আয়না বুকের জন্য একটি মানবিক পোস্ট",
      {task:"post_writing_assistance"}
    );

    toast("AI পোস্ট তৈরি করেছে।");
  } catch(err) {
    toast(err.message);
  }
});

$("cropSearchBtn")?.addEventListener("click",async()=>{
  const term=$("cropSearch").value.trim();

  if(!term)return toast("ফসলের নাম লিখুন।");

  try {
    $("agricultureResults").textContent=await askAYNAAI(
      term,
      {task:"agriculture_assistant"}
    );
  } catch(err) {
    toast(err.message);
  }
});

/* EXPLORE */

async function loadExplore() {
  const snap=await get(
    query(databasePath("posts"),limitToLast(30))
  );

  const posts=[];

  snap.forEach(c=>{
    const post=c.val();

    if(post.status==="published"&&post.audience==="public") {
      posts.push(post);
    }
  });

  if($("exploreResults")) {
    $("exploreResults").innerHTML=posts.reverse().map(post=>`
      <div class="explore-item">
        <strong>${escapeHTML(post.authorName)}</strong>
        <p>${escapeHTML(post.text||"")}</p>
      </div>
    `).join("")||"<p>কোনো পোস্ট নেই।</p>";
  }

  if($("trendingTopics")) {
    $("trendingTopics").textContent="জনপ্রিয় বিষয় জানতে আরও পোস্ট প্রয়োজন।";
  }

  if($("aiRecommendations")) {
    $("aiRecommendations").textContent="AI Recommendations সক্রিয়।";
  }
}

/* SETTINGS */

async function loadSettings() {
  if(!state.user)return;

  const snap=await get(
    databasePath(`user_settings/${state.user.uid}`)
  );

  if(!snap.exists())return;

  const settings=snap.val();

  if($("languageSelect"))$("languageSelect").value=settings.language||"bn";
  if($("themeSelect"))$("themeSelect").value=settings.theme||"dark";
  if($("autoplaySetting"))$("autoplaySetting").checked=!!settings.autoplay;
  if($("notificationSetting"))$("notificationSetting").checked=settings.notifications!==false;
  if($("privacySetting"))$("privacySetting").checked=!!settings.privateProfile;
}

$("saveSettingsBtn")?.addEventListener("click",async()=>{
  if(!requireLogin())return;

  try {
    await set(
      databasePath(`user_settings/${state.user.uid}`),
      {
        language:$("languageSelect").value,
        theme:$("themeSelect").value,
        autoplay:$("autoplaySetting").checked,
        notifications:$("notificationSetting").checked,
        privateProfile:$("privacySetting").checked,
        updatedAt:Date.now()
      }
    );

    toast("সেটিংস সংরক্ষণ হয়েছে।");

  } catch(err) {
    toast(firebaseError(err));
  }
});

/* FUTURE TECHNOLOGY ROADMAP DISPLAY */

function renderFutureTechnology() {
  const target=$("futureTechnology");
  if(!target)return;

  const phaseText={
    "বর্তমান":"বর্তমানে ব্যবহারের উপযোগী",
    "আগামী ৫–১৫ বছর":"উন্নয়ন ও সংযুক্তির সম্ভাব্য পর্যায়",
    "দীর্ঘমেয়াদি গবেষণা":"গবেষণা/ভবিষ্যৎ প্রযুক্তি; এখনো নিশ্চিতভাবে বাস্তবায়িত নয়"
  };

  target.innerHTML=FUTURE_TECHNOLOGY_ROADMAP.map(group=>`
    <section class="technology-group">
      <h3>${escapeHTML(group.category)}</h3>
      <p class="technology-phase">${escapeHTML(phaseText[group.phase])}</p>
      <ul>
        ${group.items.map(item=>`<li>${escapeHTML(item)}</li>`).join("")}
      </ul>
    </section>
  `).join("");

  window.AYNA_TECHNOLOGY_ROADMAP=FUTURE_TECHNOLOGY_ROADMAP;
}

/* SERVICE WORKER — CHECK FOR NEW RELEASE */

async function registerServiceWorker() {
  if(!("serviceWorker" in navigator))return;

  try {
    const registration=await navigator.serviceWorker.register("./service-worker.js");

    await registration.update();

    document.addEventListener("visibilitychange",()=>{
      if(document.visibilityState==="visible") {
        registration.update().catch(()=>{});
      }
    });

  } catch(error) {
    console.warn("Service worker update check:",error);
  }
}

/* INITIALIZE AYNA BOOK */

async function initializeAYNA() {
  try {
    loading(true);

    enhanceButtonsWithAIAnd3D();

    await authReady;

    initializeConnectionMonitor();
    renderFutureTechnology();

    await registerServiceWorker();

    openPage("home");

  } catch(error) {
    console.error("AYNA BOOK initialization:",error);
    toast(firebaseError(error));
  } finally {
    loading(false);
  }
}

initializeAYNA();