
import { auth } from "./firebase-init.js";

import {
  onAuthStateChanged,
  signOut
} from "https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js";

import {
  getDatabase,
  ref,
  onValue,
  push,
  set,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/13.4.0/firebase-database.js";

const db = getDatabase(auth.app);

const $ = (id) => document.getElementById(id);

let currentUser = null;
let selectedFeature = null;
let stopUserListener = null;

const features = [
  {icon:"🌐",name:"সোশ্যাল ও<br>কমিউনিকেশন",title:"SOCIAL & COMMUNICATION",items:[["💬","Messenger"],["👥","Friends"],["👨‍👩‍👧‍👦","Groups"],["🎬","Reels"],["📖","Stories"],["🔔","Notifications"]]},
  {icon:"🤖",name:"আর্টিফিশিয়াল<br>ইন্টেলিজেন্স",title:"ARTIFICIAL INTELLIGENCE",items:[["🤖","AYNA AI"],["✍️","AI Writing"],["🌐","AI Translation"],["🎨","AI Creator"]]},
  {icon:"⚛️",name:"কোয়ান্টাম ও<br>প্রযুক্তি",title:"QUANTUM & TECHNOLOGY",items:[["⚛️","Quantum"],["💻","Technology"],["🔬","Research"],["🛰️","Satellite"]]},
  {icon:"🌍",name:"বিশ্ব সংবাদ ও<br>তথ্য",title:"WORLD NEWS & INFORMATION",items:[["📰","World News"],["📻","World Radio"],["📺","World TV"],["🌏","Countries"]]},
  {icon:"📡",name:"GPS, রাডার ও<br>আবহাওয়া",title:"GPS, RADAR & WEATHER",items:[["📍","GPS Location"],["🧭","Compass"],["📡","Civil Radar"],["🌦️","Weather"]]},
  {icon:"🎓",name:"শিক্ষা, বিজ্ঞান<br>ও গবেষণা",title:"EDUCATION & SCIENCE",items:[["📚","Education"],["🔬","Science"],["🧮","Learning"],["🌱","Environment"]]},
  {icon:"🕌",name:"ধর্ম, কুরআন<br>ও হাদিস",title:"QURAN & HADITH",items:[["📖","Al Quran"],["🕌","Prayer Times"],["📿","Hadith"],["🌙","Islamic Calendar"]]},
  {icon:"🚨",name:"সতর্কতা ও<br>জরুরি সেবা",title:"ALERTS & EMERGENCY",items:[["🚨","Global Alerts"],["🆘","Emergency"],["🏥","Health Help"],["☎️","Important Contacts"]]},
  {icon:"💼",name:"ব্যবসা ও<br>মার্কেটপ্লেস",title:"BUSINESS & MARKETPLACE",items:[["🏪","Marketplace"],["💼","Business"],["🛍️","Shopping"],["💳","Payments"]]},
  {icon:"🛡️",name:"নিরাপত্তা ও<br>সেটিংস",title:"SECURITY & SETTINGS",items:[["🛡️","Privacy"],["🔐","Security"],["⚙️","Settings"],["👤","My Profile"]]}
];

function renderFeatures(){
  const container = $("featureContainer");
  container.innerHTML = "";

  features.forEach((feature,index)=>{
    const card = document.createElement("button");
    card.type = "button";
    card.className = "square-box";

    const icon = document.createElement("span");
    icon.className = "icon";
    icon.textContent = feature.icon;

    const label = document.createElement("span");
    label.className = "label";
    label.innerHTML = feature.name;

    card.append(icon,label);
    card.addEventListener("click",()=>openFeature(index));
    container.appendChild(card);
  });
}

function openFeature(index){
  selectedFeature = features[index];

  $("modalTitle").textContent = selectedFeature.title;
  $("featureNote").value = "";
  $("syncStatus").textContent = "Firebase সংযোগ প্রস্তুত হচ্ছে...";

  const grid = $("innerGrid");
  grid.innerHTML = "";

  selectedFeature.items.forEach(item=>{
    const card = document.createElement("div");
    card.className = "inner-card";

    const icon = document.createElement("span");
    icon.textContent = item[0];

    const label = document.createElement("span");
    label.textContent = item[1];

    card.append(icon,label);
    grid.appendChild(card);
  });

  $("modalBackdrop").classList.add("open");
}

function closeFeature(){
  $("modalBackdrop").classList.remove("open");
}

$("modalClose").addEventListener("click",closeFeature);

$("modalBackdrop").addEventListener("click",event=>{
  if(event.target === $("modalBackdrop")) closeFeature();
});

async function saveFeatureNote(){
  if(!currentUser){
    $("syncStatus").textContent = "প্রথমে লগইন করুন।";
    return;
  }

  const message = $("featureNote").value.trim();

  if(!message){
    $("syncStatus").textContent = "লেখা লিখুন।";
    return;
  }

  $("saveNote").disabled = true;
  $("syncStatus").textContent = "Firebase-এ সংরক্ষণ হচ্ছে...";

  try{
    const notesRef = ref(
      db,
      "users/" + currentUser.uid + "/featureNotes"
    );

    await push(notesRef,{
      feature: selectedFeature.title,
      message: message,
      createdAt: serverTimestamp()
    });

    $("featureNote").value = "";
    $("syncStatus").textContent = "Firebase-এ সফলভাবে সংরক্ষিত হয়েছে।";
  }catch(error){
    console.error(error);
    $("syncStatus").textContent =
      "সংরক্ষণ হয়নি: " + error.message;
  }finally{
    $("saveNote").disabled = false;
  }
}

$("saveNote").addEventListener("click",saveFeatureNote);

function makeQRCode(user){
  const qrBox = $("qrCode");
  qrBox.innerHTML = "";

  if(typeof window.QRCode !== "function"){
    qrBox.textContent = "QR";
    return;
  }

  const profileURL =
    window.location.origin +
    window.location.pathname.replace(/[^/]*$/,"") +
    "public-profile.html?uid=" +
    encodeURIComponent(user.uid);

  new window.QRCode(qrBox,{
    text:profileURL,
    width:150,
    height:150,
    colorDark:"#000000",
    colorLight:"#ffffff",
    correctLevel:window.QRCode.CorrectLevel.H
  });
}

function loadUserData(user){
  if(stopUserListener) stopUserListener();

  const userRef = ref(db,"users/" + user.uid);

  stopUserListener = onValue(userRef,snapshot=>{
    const data = snapshot.val() || {};

    $("userName").textContent =
      data.name || user.displayName || "AYNA BOOK USER";

    $("userEmail").textContent =
      user.email || "";

    $("friendCount").textContent =
      "Friends: " + (data.friendCount || 0);

    if(data.photoURL){
      $("profilePhoto").src = data.photoURL;
    }else if(user.photoURL){
      $("profilePhoto").src = user.photoURL;
    }
  },error=>{
    console.error("Profile read error:",error);
    $("userName").textContent =
      user.displayName || "AYNA BOOK USER";
    $("userEmail").textContent = user.email || "";
    $("friendCount").textContent = "Friends: 0";
  });
}

function setupDrawer(){
  const drawer = $("drawer");
  const backdrop = $("drawerBackdrop");

  function open(){
    drawer.classList.add("open");
    backdrop.classList.add("open");
  }

  function close(){
    drawer.classList.remove("open");
    backdrop.classList.remove("open");
  }

  $("menuButton").addEventListener("click",open);
  $("closeMenu").addEventListener("click",close);
  backdrop.addEventListener("click",close);
}

$("logout").addEventListener("click",async()=>{
  try{
    await signOut(auth);
    window.location.href = "login.html";
  }catch(error){
    alert("লগআউট হয়নি: " + error.message);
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

  $("loading").style.display = "none";
  $("app").style.display = "block";
});
