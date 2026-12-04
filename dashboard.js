
import {auth,database,storage} from "./firebase.js";
import {onAuthStateChanged,signOut,updateProfile} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import {ref,push,set,onValue,remove,get} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-database.js";
import {ref as storageRef,uploadBytesResumable,getDownloadURL} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-storage.js";

const $=id=>document.getElementById(id);
const feed=$("feed"),postText=$("postText"),mediaFile=$("mediaFile");
let currentUser=null,allPosts=[],unsubscribePosts=null,activeUploadTask=null,postCancelled=false;
const AI_API_URL="/api/ai-writing",NEWS_API_URL="/api/news";

function userName(u){return u.displayName||(u.email?u.email.split("@")[0]:"AYNA BOOK User")}
function el(t,c,x){const n=document.createElement(t);if(c)n.className=c;if(x!==undefined)n.textContent=x;return n}
function status(t){$("status").textContent=t}
function profileUrl(uid){const u=new URL(location.href);u.search="";u.hash="";u.searchParams.set("profile",uid);return u.toString()}

function setAvatar(i,p,url,name){
 const img=$(i),ph=$(p);
 if(url){img.src=url;img.hidden=false;ph.hidden=true;img.onerror=()=>{img.hidden=true;ph.hidden=false}}
 else{img.hidden=true;ph.hidden=false;ph.textContent=(name||"A").trim().charAt(0).toUpperCase()||"A"}
}

async function syncPublicProfile(u,url=u.photoURL||""){
 const p={displayName:userName(u),updatedAt:Date.now()};
 if(url)p.photoURL=url;
 await set(ref(database,"publicProfiles/"+u.uid),p);
}

function makeQr(url){
 const b=$("qrCode");b.replaceChildren();
 if(typeof window.QRCode!=="function"){b.textContent="QR লাইব্রেরি লোড হয়নি।";return}
 new window.QRCode(b,{text:url,width:170,height:170,colorDark:"#10152f",colorLight:"#fff",correctLevel:window.QRCode.CorrectLevel.H});
}

async function shareUrl(url){
 try{
  if(navigator.share)await navigator.share({title:"AYNA BOOK Profile",text:"AYNA BOOK-এ আমার প্রোফাইল দেখুন",url});
  else if(navigator.clipboard){await navigator.clipboard.writeText(url);$("shareStatus").textContent="প্রোফাইল লিংক কপি হয়েছে।"}
 }catch(e){if(e.name!=="AbortError")$("shareStatus").textContent="শেয়ার করা যায়নি: "+e.message}
}

async function loadPublicProfile(uid){
 $("viewPublicProfile").hidden=false;
 $("publicName").textContent="প্রোফাইল লোড হচ্ছে...";
 try{
  const s=await get(ref(database,"publicProfiles/"+uid));
  if(!s.exists()){$("publicName").textContent="এই Public Profile পাওয়া যায়নি।";return}
  const p=s.val()||{};
  $("publicName").textContent=p.displayName||"AYNA BOOK User";
  $("publicBio").textContent=p.bio||"AYNA BOOK-এর সদস্য";
  setAvatar("publicAvatar","publicAvatarPlaceholder",p.photoURL||"",p.displayName||"A");
  $("publicShareBtn").onclick=()=>shareUrl(profileUrl(uid));
 }catch(e){$("publicName").textContent="প্রোফাইল লোড করা যায়নি: "+e.message}
}

async function runAI(action,text=postText.value.trim(),targetLanguage=""){
 if(!currentUser)throw Error("প্রথমে Login করুন।");
 if(!text&&action!=="caption")throw Error("আগে কিছু লেখা দিন।");
 const bs=document.querySelectorAll("[data-ai]");
 bs.forEach(b=>b.disabled=true);
 $("aiStatus").textContent="AI কাজ করছে...";
 try{
  const token=await currentUser.getIdToken();
  const r=await fetch(AI_API_URL,{
   method:"POST",
   headers:{"Content-Type":"application/json","Authorization":"Bearer "+token},
   body:JSON.stringify({action,text,targetLanguage})
  });
  const d=await r.json();
  if(!r.ok)throw Error(d.error||"AI server error");
  const out=d.result||d.text;
  if(typeof out!=="string"||!out.trim())throw Error("AI কোনো লেখা ফেরত দেয়নি।");
  return out;
 }finally{bs.forEach(b=>b.disabled=false)}
}

document.querySelectorAll("[data-ai]").forEach(b=>b.onclick=async()=>{
 try{postText.value=await runAI(b.dataset.ai);$("aiStatus").textContent="✅ AI লেখা প্রস্তুত।"}
 catch(e){$("aiStatus").textContent="AI Backend সমস্যা: "+e.message}
});

$("upperBtn").onclick=()=>postText.value=postText.value.toUpperCase();
$("lowerBtn").onclick=()=>postText.value=postText.value.toLowerCase();
$("titleBtn").onclick=()=>postText.value.toLowerCase().replace(/\b\w/g,c=>c.toUpperCase());
$("sentenceBtn").onclick=()=>postText.value.toLowerCase().replace(/(^\s*\S|[.!?]\s+\S)/g,c=>c.toUpperCase());

$("translateBtn").onclick=async()=>{
 const t=$("translateText").value.trim(),l=$("targetLanguage").value.trim();
 if(!t||!l){$("translationResult").textContent="লেখা এবং অনুবাদের ভাষা দিন।";return}
 try{$("translationResult").textContent=await runAI("translate",t,l)}
 catch(e){$("translationResult").textContent="অনুবাদ করা যায়নি: "+e.message}
};

async function loadNews(){
 const list=$("newsList"),s=$("newsStatus");
 $("refreshNewsBtn").disabled=true;s.textContent="সংবাদ লোড হচ্ছে...";list.replaceChildren();
 try{
  const u=new URL(NEWS_API_URL,location.origin);
  u.searchParams.set("country",$("newsCountry").value);
  u.searchParams.set("language",$("newsLanguage").value);
  u.searchParams.set("category",$("newsCategory").value);
  const r=await fetch(u,{headers:currentUser?{"Authorization":"Bearer "+await currentUser.getIdToken()}:{}});
  if(!r.ok)throw Error(r.status===404?"News Backend এখনো তৈরি/সংযুক্ত করা হয়নি।":"News API উত্তর দেয়নি।");
  const d=await r.json();
  const items=Array.isArray(d.articles)?d.articles:Array.isArray(d.news)?d.news:[];
  if(!items.length)throw Error("এই বিভাগে এখন কোনো সংবাদ নেই।");
  items.slice(0,20).forEach(n=>{
   const card=el("article","news-item");
   if(n.image){const im=document.createElement("img");im.src=n.image;im.alt="News image";im.loading="lazy";card.append(im)}
   const body=el("div"),a=el("a","",n.title||"সংবাদ পড়ুন");
   a.href=n.url||"#";a.target="_blank";a.rel="noopener noreferrer";body.append(a);
   if(n.description)body.append(el("p","",n.description));
   body.append(el("div","news-meta",`${n.source||"সংবাদমাধ্যম"} · ${n.publishedAt||""}`));
   card.append(body);list.append(card);
  });
  s.textContent="সর্বশেষ সংবাদ দেখানো হচ্ছে।";
 }catch(e){
  list.append(el("div","status-note","লাইভ সংবাদ চালু করতে /api/news Backend এবং নির্ভরযোগ্য News API যুক্ত করতে হবে। কোনো বানানো খবর দেখানো হচ্ছে না।"));
  s.textContent=e.message;
 }finally{$("refreshNewsBtn").disabled=false}
}
$("refreshNewsBtn").onclick=loadNews;
["newsCountry","newsLanguage","newsCategory"].forEach(id=>$(id).onchange=loadNews);

$("satelliteBtn").onclick=()=>window.open("https://www.google.com/maps/@0,0,2z/data=!5m1!1e1","_blank","noopener");
$("locationBtn").onclick=()=>{
 const o=$("locationStatus");
 if(!navigator.geolocation){o.textContent="এই Browser-এ Location সুবিধা নেই।";return}
 o.textContent="অবস্থান খোঁজা হচ্ছে...";
 navigator.geolocation.getCurrentPosition(
  p=>{o.textContent="অবস্থান পাওয়া গেছে। Satellite Map খুলছে...";window.open(`https://www.google.com/maps?q=${p.coords.latitude},${p.coords.longitude}&t=k`,"_blank","noopener")},
  ()=>o.textContent="Location পাওয়া যায়নি। Permission পরীক্ষা করুন।",
  {enableHighAccuracy:true,timeout:15000}
 );
};

$("shareProfileBtn").onclick=()=>currentUser&&shareUrl(profileUrl(currentUser.uid));
$("copyProfileBtn").onclick=async()=>{
 if(!currentUser)return;
 try{await navigator.clipboard.writeText(profileUrl(currentUser.uid));$("shareStatus").textContent="লিংক কপি হয়েছে।"}
 catch(e){$("shareStatus").textContent="লিংক কপি করা যায়নি।"}
};

$("profilePhotoInput").onchange=async()=>{
 const f=$("profilePhotoInput").files[0],s=$("profilePhotoStatus");
 if(!f||!currentUser)return;
 if(!f.type.startsWith("image/")||f.size>10*1024*1024){s.textContent="শুধু ১০ MB-এর মধ্যে ছবি নির্বাচন করুন।";return}
 s.textContent="ছবি আপলোড হচ্ছে...";
 try{
  const r=storageRef(storage,`profilePhotos/${currentUser.uid}/${Date.now()}_${f.name.replace(/[^a-zA-Z0-9._-]/g,"_")}`);
  const task=uploadBytesResumable(r,f,{contentType:f.type});
  await new Promise((ok,no)=>task.on("state_changed",x=>s.textContent=`আপলোড হচ্ছে ${Math.round(x.bytesTransferred/x.totalBytes*100)}%`,no,ok));
  const url=await getDownloadURL(task.snapshot.ref);
  await updateProfile(currentUser,{photoURL:url});
  await syncPublicProfile(currentUser,url);
  setAvatar("sideAvatar","sideAvatarPlaceholder",url,userName(currentUser));
  setAvatar("myAvatar","myAvatarPlaceholder",url,userName(currentUser));
  s.textContent="প্রোফাইল ছবি আপডেট হয়েছে.";
  makeQr(profileUrl(currentUser.uid));
 }catch(e){s.textContent="ছবি আপডেট হয়নি: "+e.message}
 finally{$("profilePhotoInput").value=""}
};

function mediaInfo(f){
 if(!f)return null;
 const t=f.type||"";
 if(t.startsWith("image/"))return{type:"image",folder:"posts",max:50*1048576,label:"ছবি"};
 if(t.startsWith("audio/"))return{type:"audio",folder:"audioPosts",max:100*1048576,label:"অডিও"};
 if(t.startsWith("video/"))return{type:"video",folder:"videoPosts",max:500*1048576,label:"ভিডিও"};
 throw Error("এই ফাইল ফরম্যাট সমর্থিত নয়।");
}

mediaFile.onchange=()=>{
 const f=mediaFile.files[0];if(!f)return;
 try{
  const i=mediaInfo(f);
  if(f.size>i.max){$("fileName").textContent=`${i.label} ফাইলের সাইজ সীমা অতিক্রম করেছে।`;mediaFile.value="";return}
  $("fileName").textContent=`নির্বাচিত ${i.label}: ${f.name} (${(f.size/1048576).toFixed(1)} MB)`;
 }catch(e){$("fileName").textContent=e.message;mediaFile.value=""}
};

function resetPost(){
 $("publishBtn").disabled=false;
 $("cancelPostBtn").hidden=true;
 $("uploadProgress").style.display="none";
 $("uploadProgress").value=0;
 activeUploadTask=null;
}

$("cancelPostBtn").onclick=()=>{
 postCancelled=true;
 if(activeUploadTask)activeUploadTask.cancel();
 else resetPost();
};

function uploadMedia(f,r,type){
 return new Promise((resolve,reject)=>{
  const task=uploadBytesResumable(r,f,{contentType:f.type,customMetadata:{uploadedBy:currentUser.uid,mediaType:type}});
  activeUploadTask=task;
  task.on("state_changed",x=>{
   const n=Math.round(x.bytesTransferred/x.totalBytes*100);
   $("uploadProgress").value=n;status(`মিডিয়া আপলোড হচ্ছে... ${n}%`);
  },reject,async()=>{
   try{resolve(await getDownloadURL(task.snapshot.ref))}
   catch(e){reject(e)}
  });
 });
}

$("postForm").onsubmit=async e=>{
 e.preventDefault();
 if(!currentUser){status("প্রথমে Login করুন।");return}
 if(activeUploadTask)return;
 const text=postText.value.trim(),f=mediaFile.files[0];
 if(!text&&!f){status("লেখা অথবা মিডিয়া দিন।");return}
 let info;
 try{
  info=mediaInfo(f);
  if(f&&(!f.type||f.size>info.max))throw Error("ফাইলের ধরন বা সাইজ সীমা সঠিক নয়।");
 }catch(err){status(err.message);return}
 postCancelled=false;
 $("publishBtn").disabled=true;$("cancelPostBtn").hidden=false;
 if(f){$("uploadProgress").style.display="block";$("uploadProgress").value=0}
 status("পোস্ট প্রকাশের প্রস্তুতি...");
 try{
  let mediaUrl="";
  if(f)mediaUrl=await uploadMedia(f,storageRef(storage,`${info.folder}/${currentUser.uid}/${Date.now()}_${f.name.replace(/[^a-zA-Z0-9._-]/g,"_")}`),info.type);
  if(postCancelled)throw Error("পোস্ট বাতিল করা হয়েছে।");
  const pr=push(ref(database,"posts"));
  await set(pr,{uid:currentUser.uid,authorName:userName(currentUser),authorEmail:currentUser.email||"",text,mediaUrl,mediaType:f?info.type:"",mediaName:f?f.name:"",createdAt:Date.now()});
  postText.value="";mediaFile.value="";$("fileName").textContent="";
  status("✅ আপনার পোস্ট প্রকাশ হয়েছে!");
 }catch(err){
  const code=err.code?` [${err.code}]`:"";
  status("পোস্ট করা যায়নি: "+err.message+code);
 }finally{resetPost()}
};

function renderFeed(){
 feed.replaceChildren();
 const q=$("searchInput").value.trim().toLowerCase();
 const rows=allPosts.filter(p=>[p.text,p.authorName,p.authorEmail,p.mediaName].some(v=>String(v||"").toLowerCase().includes(q)));
 if(!rows.length){feed.append(el("div","empty",q?"কোনো পোস্ট পাওয়া যায়নি।":"এখনো কোনো পোস্ট নেই।"));return}
 rows.forEach(p=>feed.append(createPostCard(p)));
}

function createPostCard(p){
 const c=el("article","post"),h=el("div","post-head");
 h.append(el("strong","",p.authorName||"AYNA BOOK User"),el("div","muted",p.authorEmail||""),el("div","muted",p.createdAt?new Date(p.createdAt).toLocaleString("bn-BD"):"সময় অজানা"));
 c.append(h);
 if(p.text)c.append(el("div","post-text",p.text));
 if(p.mediaUrl){
  let m;
  if(p.mediaType==="video"){m=document.createElement("video");m.controls=true;m.preload="metadata";m.playsInline=true;m.className="post-media post-video"}
  else if(p.mediaType==="audio"){m=document.createElement("audio");m.controls=true;m.preload="metadata";m.className="post-audio"}
  else{m=document.createElement("img");m.alt="Post image";m.loading="lazy";m.className="post-media"}
  m.src=p.mediaUrl;c.append(m);
 }
 const likes=p.likes||{};
 const like=el("button","secondary",`${likes[currentUser.uid]?"❤️ Liked":"🤍 Like"} (${Object.keys(likes).length})`);
 like.onclick=async()=>{
  like.disabled=true;
  try{
   const r=ref(database,`posts/${p.id}/likes/${currentUser.uid}`);
   if(p.likes?.[currentUser.uid])await remove(r);else await set(r,true);
  }catch(e){alert("Like করা যায়নি: "+e.message)}
  finally{like.disabled=false}
 };
 const copy=el("button","secondary","📋 Copy");
 copy.onclick=async()=>{
  try{await navigator.clipboard.writeText(p.text||p.mediaUrl||"");copy.textContent="কপি হয়েছে"}
  catch(e){alert("কপি করা যায়নি।")}
 };
 const share=el("button","secondary","↗ Share");
 share.onclick=async()=>{
  const d={title:"AYNA BOOK",text:p.text||"AYNA BOOK Post",url:location.href};
  try{
   if(navigator.share)await navigator.share(d);
   else{await navigator.clipboard.writeText(d.text+" "+d.url);alert("লিংক কপি হয়েছে।")}
  }catch(e){if(e.name!=="AbortError")alert("Share করা যায়নি।")}
 };
 const comments=p.comments||{};
 const cb=el("button","secondary",`💬 Comment (${Object.keys(comments).length})`);
 const area=el("div","comment-area"),list=el("div");
 Object.values(comments).filter(x=>x&&typeof x==="object").sort((a,b)=>(a.createdAt||0)-(b.createdAt||0)).slice(-10).forEach(x=>list.append(el("div","comment",`${x.authorName||"User"}: ${x.text||""}`)));
 const form=el("form","comment-box"),inp=document.createElement("input");
 inp.placeholder="মন্তব্য লিখুন...";inp.maxLength=1000;inp.required=true;
 const send=el("button","gold-btn","Send");send.type="submit";form.append(inp,send);
 form.onsubmit=async e=>{
  e.preventDefault();const t=inp.value.trim();if(!t)return;send.disabled=true;
  try{
   await set(push(ref(database,`posts/${p.id}/comments`)),{uid:currentUser.uid,authorName:userName(currentUser),text:t,createdAt:Date.now()});
   inp.value="";
  }catch(err){alert("মন্তব্য পাঠানো যায়নি: "+err.message)}
  finally{send.disabled=false}
 };
 cb.onclick=()=>area.hidden=!area.hidden;
 area.append(list,form);area.hidden=true;
 const actions=el("div","post-actions");actions.append(like,cb,copy,share);
 c.append(actions,area);
 return c;
}

$("searchInput").oninput=renderFeed;
$("logoutBtn").onclick=async()=>{
 try{await signOut(auth);location.replace("./index.html")}
 catch(e){alert("Logout করা যায়নি: "+e.message)}
};

onAuthStateChanged(auth,async user=>{
 if(!user){if(unsubscribePosts)unsubscribePosts();location.replace("./index.html");return}
 currentUser=user;
 const name=userName(user);
 $("headerUser").textContent=name;
 $("profileName").textContent=name;
 $("profileEmail").textContent=user.email||"";
 $("myName").textContent=name;
 $("myEmail").textContent="Email: "+(user.email||"");
 setAvatar("sideAvatar","sideAvatarPlaceholder",user.photoURL||"",name);
 setAvatar("myAvatar","myAvatarPlaceholder",user.photoURL||"",name);
 $("qrDisplayName").textContent=name;
 const url=profileUrl(user.uid);
 $("profileShareUrl").textContent=url;
 makeQr(url);
 try{await syncPublicProfile(user,user.photoURL||"")}
 catch(e){$("shareStatus").textContent="Public Profile সংরক্ষণ হয়নি: "+e.message}
 const requested=new URLSearchParams(location.search).get("profile");
 if(requested){await loadPublicProfile(requested);$("viewPublicProfile").scrollIntoView({behavior:"smooth",block:"center"})}
 if(unsubscribePosts)unsubscribePosts();
 unsubscribePosts=onValue(ref(database,"posts"),snap=>{
  const data=snap.val()||{};
  allPosts=Object.entries(data).filter(([,p])=>p&&typeof p==="object").map(([id,p])=>({...p,id}));
  allPosts.sort((a,b)=>(b.createdAt||0)-(a.createdAt||0));
  renderFeed();
 },()=>feed.replaceChildren(el("div","empty","পোস্ট লোড করা যায়নি। Firebase Database Rules পরীক্ষা করুন।")));
 loadNews();
});
