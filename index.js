
import { auth } from "./firebase-init.js";
import {
 onAuthStateChanged,
 signOut
} from "https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js";

const sections = [
{
 id:"social",title:"🌐 SOCIAL & COMMUNICATION",
 items:[
 ["👤","My Profile","profile.html"],
 ["👥","Friends & Connections","friends.html"],
 ["💬","AYNA Messenger","messenger.html"],
 ["📝","Posts & News Feed","posts.html"],
 ["⭕","Stories","stories.html"],
 ["🎬","Reels & Short Videos","reels.html"],
 ["📡","Live Streaming","live.html"],
 ["👨‍👩‍👧‍👦","Groups & Communities","groups.html"],
 ["🔔","Notifications","notifications.html"],
 ["🖼️","Memories","memories.html"],
 ["🎂","Birthdays","birthdays.html"],
 ["🔳","QR Code & Identity","qr.html"],
 ["🔖","Saved Items","saved.html"],
 ["❤️","Following & Followers","following.html"],
 ["📹","Video & Voice Calls","video-call.html"]
]},
{
 id:"ai",title:"🤖 ARTIFICIAL INTELLIGENCE",
 items:[
 ["🤖","AYNA AI Hub","ai-hub.html"],
 ["🧠","AI World Assistant","ai-assistant.html"],
 ["🌍","AI Translator","ai-translate.html"],
 ["✍️","AI Writing Studio","ai-writing.html"],
 ["🎨","AI Image Studio","ai-image.html"],
 ["🎙️","AI Audio Studio","ai-audio.html"],
 ["🎥","AI Video Studio","ai-video.html"],
 ["🔬","AI Research Assistant","ai-research.html"],
 ["📚","AI Learning Assistant","ai-learning.html"],
 ["🗣️","AI Voice Assistant","ai-voice.html"]
]},
{
 id:"quantum",title:"⚛️ QUANTUM & TECHNOLOGY",
 items:[
 ["🖥️","Supercomputer Hub","supercomputer.html"],
 ["⚛️","Quantum Computing","quantum.html"],
 ["🔗","Quantum Circuit Lab","quantum-circuit.html"],
 ["🧪","Quantum Research Lab","quantum-lab.html"],
 ["🚀","Future Technology","future-tech.html"],
 ["🔭","Science & Innovation","science-lab.html"]
]},
{
 id:"world",title:"🌎 WORLD INFORMATION & NEWS",
 items:[
 ["🌐","International News","world-news.html"],
 ["🔥","Viral News","viral-news.html"],
 ["💻","Technology News","technology-news.html"],
 ["📺","World Live TV","world-tv.html"],
 ["📻","Radio & TV","bangla-radio-tv.html"],
 ["🗺️","World Map","world-map.html"],
 ["🕒","World Clock","world-time.html"],
 ["💱","World Currency","world-currency.html"],
 ["📈","World Economy","world-economy.html"],
 ["🏪","World Market","world-market.html"]
]},
{
 id:"radar",title:"🛰️ RADAR, WEATHER & LOCATION",
 items:[
 ["📡","Live Weather Radar","radar.html"],
 ["🛡️","Military Radar Information","military-radar.html"],
 ["🌦️","World Weather","weather.html"],
 ["🌀","Cyclone & Storm Tracker","cyclone.html"],
 ["🛰️","Satellite Tracker","satellite.html"],
 ["✈️","Civil Aviation Radar","aviation.html"],
 ["📍","GPS & Live Location","gps.html"],
 ["🧭","Digital Compass","compass.html"],
 ["🌋","Earthquake Monitor","earthquake.html"]
]},
{
 id:"education",title:"🎓 EDUCATION & RESEARCH",
 items:[
 ["🎓","Global Education","education.html"],
 ["📚","Digital Library","digital-library.html"],
 ["➗","Mathematics Lab","mathematics.html"],
 ["⚛️","Physics Lab","physics.html"],
 ["🧪","Chemistry Lab","chemistry.html"],
 ["🌌","Space & Astronomy","space.html"],
 ["🔍","Research Center","research.html"]
]},
{
 id:"calendar",title:"📅 CALENDAR & PRAYER",
 items:[
 ["📅","World Calendar","world-calendar.html"],
 ["🌙","Hijri Calendar","hijri-calendar.html"],
 ["🎉","World Holidays","holidays.html"],
 ["🕌","Prayer & Ramadan","prayer.html"],
 ["🔊","Voice Clock","voice-clock.html"]
]},
{
 id:"alerts",title:"🚨 ALERTS & EMERGENCY",
 items:[
 ["🚨","World Emergency Alerts","world-alerts.html"],
 ["🩺","Health & Safety Information","health-safety.html"],
 ["🆘","Emergency Help","emergency.html"]
]},
{
 id:"business",title:"💼 BUSINESS & ACCOUNT",
 items:[
 ["🏢","Business Account","business.html"],
 ["⭐","VIP Membership","vip.html"],
 ["👑","VVIP Membership","vvip.html"],
 ["⚙️","Account Settings","account-settings.html"],
 ["🔐","Security & Privacy","security.html"],
 ["❓","Help & Support","help.html"]
]}
];

const container=document.getElementById("featureContainer");

sections.forEach(section=>{
 const sectionBox=document.createElement("section");
 sectionBox.className="section";
 sectionBox.id=section.id;

 const title=document.createElement("h2");
 title.className="section-title";
 title.textContent=section.title;

 const grid=document.createElement("div");
 grid.className="feature-grid";

 section.items.forEach(item=>{
  const link=document.createElement("a");
  link.className="feature";
  link.href=item[2];

  const emoji=document.createElement("span");
  emoji.className="emoji";
  emoji.textContent=item[0];

  const name=document.createElement("span");
  name.textContent=item[1];

  link.append(emoji,name);
  grid.appendChild(link);
 });

 sectionBox.append(title,grid);
 container.appendChild(sectionBox);
});

/* SEARCH */
const search=document.getElementById("search");
const noResults=document.getElementById("noResults");

search.addEventListener("input",()=>{
 const query=search.value.trim().toLowerCase();
 let total=0;

 document.querySelectorAll(".section").forEach(section=>{
  let count=0;
  section.querySelectorAll(".feature").forEach(card=>{
   const matched=card.textContent.toLowerCase().includes(query);
   card.classList.toggle("hidden",!matched);
   if(matched){count++;total++;}
  });
  section.style.display=count?"":"none";
 });

 noResults.style.display=total?"none":"block";
});

/* MENU */
const drawer=document.getElementById("drawer");
const backdrop=document.getElementById("drawerBackdrop");

function closeDrawer(){
 drawer.classList.remove("open");
 backdrop.classList.remove("open");
}

document.getElementById("menuButton").addEventListener("click",()=>{
 drawer.classList.add("open");
 backdrop.classList.add("open");
});

document.getElementById("closeMenu").addEventListener("click",closeDrawer);
backdrop.addEventListener("click",closeDrawer);

/* YEAR */
document.getElementById("year").textContent=new Date().getFullYear();

/* FIREBASE AUTH CHECK */
const loading=document.getElementById("loading");
const app=document.getElementById("app");

onAuthStateChanged(auth,user=>{
 if(!user){
  location.replace("login.html");
  return;
 }

 if(!user.emailVerified){
  location.replace("verify-email.html");
  return;
 }

 document.getElementById("userName").textContent=
  user.displayName||"AYNA BOOK USER";

 document.getElementById("userEmail").textContent=
  user.email||"";

 if(user.photoURL){
  document.getElementById("profilePhoto").src=user.photoURL;
 }

 const qrBox=document.getElementById("qrCode");
 qrBox.innerHTML="";

 if(window.QRCode){
  const profileLink=
   location.origin+
   location.pathname.replace(/index\.html$/,"")+
   "public-profile.html?uid="+encodeURIComponent(user.uid);

  new window.QRCode(qrBox,{
   text:profileLink,
   width:140,
   height:140,
   colorDark:"#071b49",
   colorLight:"#ffffff",
   correctLevel:window.QRCode.CorrectLevel.M
  });
 }else{
  qrBox.textContent="QR";
 }

 loading.style.display="none";
 app.style.display="block";
});

/* LOGOUT */
document.getElementById("logout").addEventListener("click",async()=>{
 try{
  await signOut(auth);
  location.replace("login.html");
 }catch(error){
  alert("Logout failed: "+error.message);
 }
});
