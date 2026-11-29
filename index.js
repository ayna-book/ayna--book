
import { auth, database } from "./firebase-init.js";

import {
  onAuthStateChanged,
  signOut
} from "https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js";

import {
  ref,
  onValue,
  push,
  set,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/13.4.0/firebase-database.js";

const $ = id => document.getElementById(id);

let currentUser = null;
let selectedFeature = null;

const features = [
  {
    title:"সামাজিক যোগাযোগ",
    icon:"🌐",
    items:[
      ["💬","Messenger","messenger.html"],
      ["👥","Friends","friends.html"],
      ["✍️","Create Post","post.html"],
      ["🎬","Reels","reels.html"],
      ["📖","Stories","stories.html"],
      ["🔔","Notifications","notifications.html"],
      ["🖼️","Photos","photos.html"],
      ["🎥","Videos","videos.html"]
    ]
  },
  {
    title:"AI ও ডিজিটাল সেবা",
    icon:"🤖",
    items:[
      ["🧠","AYNA BOOK HUB","ayna-book-complete-hub.html"],
      ["🎨","Creative Studio","studio.html"],
      ["🌍","World Information","countries.html"]
    ]
  },
  {
    title:"বিশ্ব সংবাদ ও মিডিয়া",
    icon:"🌍",
    items:[
      ["📰","Breaking News","breaking-news.html"],
      ["📻","Radio & TV","radio-tv.html"],
      ["📺","World TV","world-tv.html"],
      ["🌎","Countries","countries.html"],
      ["👑","World Leaders","world-leaders.html"],
      ["🏛️","World Officials","world-officials.html"]
    ]
  },
  {
    title:"GPS ও রাডার",
    icon:"📡",
    items:[
      ["📍","GPS Location","gps.html"],
      ["🧭","Compass","compass.html"],
      ["🌦️","Weather Radar","weather-radar.html"],
      ["✈️","Aviation Radar","aviation-radar.html"],
      ["🛰️","Radar Compass","radar-compass.html"]
    ]
  },
  {
    title:"শিক্ষা ও গবেষণা",
    icon:"📚",
    items:[
      ["📚","Education Hub","ayna-book-complete-hub.html"],
      ["🔬","Quantum","quantum.html"],
      ["⚛️","Quantum Engine","ayna-quantum-engine.html"],
      ["🖥️","Supercomputer","supercomputer.html"],
      ["📖","Research","ulema-research.html"]
    ]
  },
  {
    title:"ইসলামিক সেবা",
    icon:"🕌",
    items:[
      ["📖","Quran & Hadith","ayna-book-complete-hub.html"],
      ["🕌","Prayer Times","prayer.html"],
      ["🌙","Arabic Calendar","arabic-calendar.html"]
    ]
  },
  {
    title:"জরুরি সেবা",
    icon:"🚨",
    items:[
      ["🚨","Global Alert","global-alert.html"],
      ["📍","Location Alert","location-alert.html"],
      ["🇧🇩","Bangladesh Directory","bd-directory.html"]
    ]
  },
  {
    title:"ব্যবসা ও বাজার",
    icon:"💼",
    items:[
      ["🛍️","Marketplace","marketplace.html"],
      ["🌐","World Market","world-market.html"],
      ["🚗","Auto Market","world-bazaar-auto.html"],
      ["💳","Payment","payment.html"],
      ["💱","Currency Exchange","currency-exchange.html"],
      ["🛒","World Grocery","world-grocery.html"]
    ]
  },
  {
    title:"নিরাপত্তা ও অ্যাকাউন্ট",
    icon:"🔐",
    items:[
      ["🔒","Privacy","privacy.html"],
      ["🛡️","Security","security.html"],
      ["⚙️","Account Security","account-security.html"],
      ["👤","My Profile","profile.html"],
      ["📱","Login Activity","login-activity.html"]
    ]
  }
];

function showToast(message){
  const toast = $("toast");
  if(!toast) return;

  toast.textContent = message;
  toast.style.display = "block";

  clearTimeout(showToast.timer);
  showToast.timer = setTimeout(()=>{
    toast.style.display = "none";
  },3000);
}

function renderFeatures(){
  const container = $("featureContainer");
  if(!container) return;

  container.innerHTML = "";

  features.forEach((feature,index)=>{
    const button = document.createElement("button");
    button.className = "feature-card";
    button.type = "button";

    const icon = document.createElement("span");
    icon.className = "emoji";
    icon.textContent = feature.icon;

    const title = document.createElement("span");
    title.textContent = feature.title;

    const count = document.createElement("small");
    count.textContent = feature.items.length + " টি সেবা";

    button.append(icon,title,count);

    button.addEventListener("click",()=>{
      openFeature(index);
    });

    container.appendChild(button);
  });
}

function openFeature(index){
  const feature = features[index];
  if(!feature) return;

  selectedFeature = feature;

  $("modalTitle").textContent =
    feature.icon + " " + feature.title;

  const grid = $("innerGrid");
  grid.innerHTML = "";

  feature.items.forEach(item=>{
    const [icon,name,url] = item;

    const link = document.createElement("a");
    link.href = url;
    link.textContent = icon + " " + name;

    grid.appendChild(link);
  });

  $("featureNote").value = "";
  $("modalBackdrop").classList.add("open");
}

function closeFeature(){
  $("modalBackdrop").classList.remove("open");
}

$("modalClose")?.addEventListener("click",closeFeature);

$("modalBackdrop")?.addEventListener("click",event=>{
  if(event.target === $("modalBackdrop")){
    closeFeature();
  }
});

async function saveFeatureNote(){
  if(!currentUser || !selectedFeature){
    showToast("প্রথমে লগইন করুন");
    return;
  }

  const note = $("featureNote").value.trim();

  if(!note){
    showToast("নোট লিখুন");
    return;
  }

  try{
    const notesRef = ref(
      database,
      "users/" + currentUser.uid + "/featureNotes"
    );

    await set(push(notesRef),{
      feature:selectedFeature.title,
      note:note,
      createdAt:serverTimestamp()
    });

    showToast("নোট সংরক্ষণ হয়েছে");
    $("featureNote").value = "";

  }catch(error){
    console.error(error);
    showToast("নোট সংরক্ষণ হয়নি: " + error.message);
  }
}

$("saveNote")?.addEventListener("click",saveFeatureNote);

function makeQRCode(user){
  const qr = $("qrCode");
  if(!qr) return;

  qr.innerHTML = "";

  const profileURL =
    location.origin +
    location.pathname.replace(/[^/]*$/,"") +
    "public-profile.html?uid=" +
    encodeURIComponent(user.uid);

  if(window.QRCode){
    new window.QRCode(qr,{
      text:profileURL,
      width:82,
      height:82
    });
  }else{
    qr.textContent = "QR";
    qr.style.color = "#071b49";
    qr.style.display = "grid";
    qr.style.placeItems = "center";
  }
}

function loadUserData(user){
  const userRef = ref(database,"users/" + user.uid);

  onValue(userRef,snapshot=>{
    const data = snapshot.val() || {};

    $("userName").textContent =
      data.name || user.displayName || "AYNA User";

    $("userEmail").textContent =
      user.email || "Email নেই";

    $("friendCount").textContent =
      "AYNA BOOK GLOBAL MEMBER";

    if(data.photoURL){
      $("profilePhoto").src = data.photoURL;
    }else if(user.photoURL){
      $("profilePhoto").src = user.photoURL;
    }

    $("syncStatus").textContent =
      "Firebase সংযোগ সক্রিয়";
  },error=>{
    console.error("Database error:",error);
    $("syncStatus").textContent =
      "ডাটাবেস সংযোগে সমস্যা: " + error.message;
  });
}

function setupDrawer(){
  const drawer = $("drawer");
  const backdrop = $("drawerBackdrop");

  if(!drawer || !backdrop) return;

  function open(){
    drawer.classList.add("open");
    backdrop.classList.add("open");
  }

  function close(){
    drawer.classList.remove("open");
    backdrop.classList.remove("open");
  }

  $("menuButton")?.addEventListener("click",open);
  $("closeMenu")?.addEventListener("click",close);
  backdrop.addEventListener("click",close);

  drawer.querySelectorAll("a").forEach(link=>{
    link.addEventListener("click",close);
  });
}

$("logout")?.addEventListener("click",async()=>{
  try{
    await signOut(auth);
    window.location.href = "login.html";
  }catch(error){
    console.error(error);
    showToast("লগআউট হয়নি: " + error.message);
  }
});

$("year").textContent = new Date().getFullYear();

renderFeatures();
setupDrawer();

onAuthStateChanged(auth,user=>{
  if(!user){
    window.location.replace("login.html");
    return;
  }

  if(user.email && !user.emailVerified){
    window.location.replace("verify-email.html");
    return;
  }

  currentUser = user;

  makeQRCode(user);
  loadUserData(user);

  $("loading")?.style.setProperty("display","none");
  $("app").style.display = "block";
});
