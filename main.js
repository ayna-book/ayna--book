import {auth,firestore,storage,authPersistenceReady} from './firebase-init.js';

import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut,
  onAuthStateChanged,
  updateProfile,
  sendPasswordResetEmail
} from 'https://www.gstatic.com/firebasejs/11.10.0/firebase-auth.js';

import {
  collection,addDoc,query,orderBy,limit,onSnapshot,
  doc,updateDoc,deleteDoc,serverTimestamp
} from 'https://www.gstatic.com/firebasejs/11.10.0/firebase-firestore.js';

import {
  ref as storageRef,uploadBytesResumable,
  getDownloadURL,deleteObject
} from 'https://www.gstatic.com/firebasejs/11.10.0/firebase-storage.js';

const $ = id => document.getElementById(id);
const TOTAL = 15;

let currentPage=0;
let currentUser=null;
let selectedType='text';
let feedUnsubscribe=null;
let appScale=1;
let postScale=1;
let toastTimer=null;

const say = message => {
  const el=$('aynaToast');
  if(!el)return;
  el.textContent=message;
  el.style.opacity='1';
  clearTimeout(toastTimer);
  toastTimer=setTimeout(()=>el.style.opacity='0',2400);
};

const setStatus=(id,message)=>{
  const el=$(id);
  if(el)el.textContent=message;
};

const friendlyError=e=>({
  'auth/email-already-in-use':'এই ইমেইলে আগে থেকেই অ্যাকাউন্ট আছে।',
  'auth/invalid-email':'ইমেইল ঠিকানা সঠিক নয়।',
  'auth/weak-password':'পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের হতে হবে।',
  'auth/invalid-credential':'ইমেইল অথবা পাসওয়ার্ড সঠিক নয়।',
  'auth/user-not-found':'এই ইমেইলে কোনো অ্যাকাউন্ট পাওয়া যায়নি।',
  'auth/network-request-failed':'ইন্টারনেট সংযোগ পরীক্ষা করুন।',
  'permission-denied':'Firebase Firestore Rules অনুমতি দেয়নি।',
  'storage/unauthorized':'Firebase Storage Rules আপলোড অনুমোদন করেনি।'
}[e?.code]||e?.message||'একটি অজানা সমস্যা হয়েছে।');

function goToPage(index){
  currentPage=Math.max(0,Math.min(TOTAL-1,Number(index)||0));

  document.querySelectorAll('.app-page').forEach(s=>{
    const active=Number(s.dataset.pageIndex)===currentPage;
    s.hidden=!active;
    s.classList.toggle('active-page',active);
  });

  $('pageIndicator').textContent=
    String(currentPage+1).padStart(2,'0')+' / 15';

  document.querySelectorAll('[data-page]').forEach(b=>{
    b.setAttribute('aria-pressed',
      String(Number(b.dataset.page)===currentPage));
  });

  $('menuPanel').hidden=true;
  $('menuButton').setAttribute('aria-expanded','false');
  window.scrollTo({top:0,behavior:'smooth'});
}

function openAuth(mode='login'){
  const reg=mode==='register';
  $('authGate').hidden=false;
  $('loginForm').hidden=reg;
  $('registerForm').hidden=!reg;
  $('tabLoginBtn').classList.toggle('active',!reg);
  $('tabRegisterBtn').classList.toggle('active',reg);
  setStatus('authFeedback','');
}

function closeAuth(){
  $('authGate').hidden=true;
}

function updateAuthUI(user){
  currentUser=user||null;
  const signed=Boolean(user);

  $('activeUserBanner').textContent=signed
    ?`অ্যাকাউন্ট: ${user.displayName||user.email} • লগইন সক্রিয়`
    :'অ্যাকাউন্ট: Guest • পোস্ট প্রকাশের জন্য লগইন করুন';

  $('publishBtn').disabled=!signed;
  $('publishBtn').textContent=signed
    ?'🚀 পোস্ট প্রকাশ করুন'
    :'পোস্ট করতে লগইন করুন';

  $('logoutButton').disabled=!signed;

  $('profileDetailBox').textContent=signed
    ?`নাম: ${user.displayName||'নাম যোগ করা হয়নি'} | ইমেইল: ${user.email||''} | UID: ${user.uid}`
    :'আপনি এখন Guest হিসেবে আছেন।';

  if(signed)closeAuth();
}

async function initAuth(){
  await authPersistenceReady;

  onAuthStateChanged(auth,user=>{
    updateAuthUI(user);

    if(feedUnsubscribe){
      feedUnsubscribe();
      feedUnsubscribe=null;
    }

    startFeed();
  });
}

$('loginForm').addEventListener('submit',async e=>{
  e.preventDefault();

  const btn=$('loginSubmit');
  btn.disabled=true;
  setStatus('authFeedback','লগইন হচ্ছে...');

  try{
    await signInWithEmailAndPassword(
      auth,
      $('loginEmail').value.trim(),
      $('loginPassword').value
    );
    setStatus('authFeedback','লগইন সফল হয়েছে।');
  }catch(err){
    setStatus('authFeedback',friendlyError(err));
  }finally{
    btn.disabled=false;
  }
});

$('registerForm').addEventListener('submit',async e=>{
  e.preventDefault();

  const name=$('regName').value.trim();
  const email=$('regEmail').value.trim();
  const password=$('regPassword').value;
  const password2=$('regPassword2').value;
  const btn=$('registerSubmit');

  if(password!==password2){
    setStatus('authFeedback','দুটি পাসওয়ার্ড এক নয়।');
    return;
  }

  btn.disabled=true;
  setStatus('authFeedback','অ্যাকাউন্ট তৈরি হচ্ছে...');

  try{
    const credential=await createUserWithEmailAndPassword(
      auth,email,password
    );

    await updateProfile(credential.user,{displayName:name});

    setStatus('authFeedback','রেজিস্ট্রেশন সফল হয়েছে।');
    updateAuthUI(auth.currentUser);
  }catch(err){
    setStatus('authFeedback',friendlyError(err));
  }finally{
    btn.disabled=false;
  }
});

$('forgotPasswordBtn').addEventListener('click',async()=>{
  const email=$('loginEmail').value.trim();

  if(!email){
    setStatus('authFeedback','প্রথমে ইমেইল লিখুন।');
    return;
  }

  try{
    await sendPasswordResetEmail(auth,email);
    setStatus('authFeedback','পাসওয়ার্ড রিসেট লিংক ইমেইলে পাঠানো হয়েছে।');
  }catch(e){
    setStatus('authFeedback',friendlyError(e));
  }
});

$('logoutButton').addEventListener('click',async()=>{
  try{
    await signOut(auth);
    say('লগআউট হয়েছে।');
  }catch(e){
    say(friendlyError(e));
  }
});

$('tabLoginBtn').addEventListener('click',()=>openAuth('login'));
$('tabRegisterBtn').addEventListener('click',()=>openAuth('register'));
$('closeAuthBtn').addEventListener('click',closeAuth);

['openAuthHeaderBtn','openAuthHomeBtn','profileAuthBtn'].forEach(id=>{
  $(id).addEventListener('click',()=>openAuth('login'));
});

$('menuButton').addEventListener('click',()=>{
  const open=$('menuPanel').hidden;
  $('menuPanel').hidden=!open;
  $('menuButton').setAttribute('aria-expanded',String(open));
});

document.querySelectorAll('[data-page]').forEach(b=>{
  b.addEventListener('click',()=>goToPage(b.dataset.page));
});

$('previousPage').addEventListener('click',()=>{
  goToPage((currentPage+TOTAL-1)%TOTAL);
});

$('nextPage').addEventListener('click',()=>{
  goToPage((currentPage+1)%TOTAL);
});

function getSelectedFile(){
  if($('postImage').files[0])
    return {file:$('postImage').files[0],type:'image'};

  if($('postAudio').files[0])
    return {file:$('postAudio').files[0],type:'audio'};

  if($('postVideo').files[0])
    return {file:$('postVideo').files[0],type:'video'};

  return {file:null,type:'text'};
}

function showPreview(file,type){
  const box=$('mediaPreview');
  box.replaceChildren();

  if(!file)return;

  const url=URL.createObjectURL(file);
  let node;

  if(type==='image'){
    node=document.createElement('img');
    node.alt='ছবির প্রিভিউ';
  }else if(type==='video'){
    node=document.createElement('video');
    node.controls=true;
    node.playsInline=true;
  }else{
    node=document.createElement('audio');
    node.controls=true;
  }

  node.src=url;
  box.append(node);
}

[['postImage','image',10],['postAudio','audio',20],['postVideo','video',50]]
.forEach(([id,type,mb])=>{
  $(id).addEventListener('change',()=>{
    const file=$(id).files[0];
    if(!file)return;

    for(const other of ['postImage','postAudio','postVideo']){
      if(other!==id)$(other).value='';
    }

    if(file.size>mb*1024*1024){
      $(id).value='';
      showPreview(null);
      setStatus('uploadStatus',`ফাইল ${mb} MB-এর বেশি হতে পারবে না।`);
      return;
    }

    showPreview(file,type);
    selectedType=type;
    setStatus('uploadStatus','ফাইল প্রস্তুত: '+file.name);
  });
});

document.querySelectorAll('.post-type').forEach(b=>{
  b.addEventListener('click',()=>{
    selectedType=b.dataset.postType;

    document.querySelectorAll('.post-type').forEach(x=>{
      const active=x===b;
      x.classList.toggle('selected',active);
      x.setAttribute('aria-pressed',String(active));
    });
  });
});

async function uploadMedia(file,type){
  const safeName=file.name.replace(/[^a-zA-Z0-9._-]/g,'_');
  const path=`posts/${currentUser.uid}/${Date.now()}_${safeName}`;

  const task=uploadBytesResumable(
    storageRef(storage,path),
    file,
    {contentType:file.type}
  );

  return await new Promise((resolve,reject)=>{
    task.on('state_changed',snap=>{
      $('uploadProgress').hidden=false;
      $('uploadProgress').value=
        snap.totalBytes?100*snap.bytesTransferred/snap.totalBytes:0;
    },reject,async()=>{
      try{
        resolve({
          url:await getDownloadURL(task.snapshot.ref),
          path,
          type
        });
      }catch(e){
        reject(e);
      }
    });
  });
}

$('postForm').addEventListener('submit',async e=>{
  e.preventDefault();

  if(!currentUser){
    openAuth('login');
    return;
  }

  const text=$('postText').value.trim();
  const selected=getSelectedFile();

  if(!text&&!selected.file){
    setStatus('uploadStatus','পোস্টে লেখা অথবা মিডিয়া যোগ করুন।');
    return;
  }

  const btn=$('publishBtn');
  btn.disabled=true;
  setStatus('uploadStatus','পোস্ট প্রকাশ করা হচ্ছে...');

  try{
    let media={url:'',path:'',type:'text'};

    if(selected.file){
      media=await uploadMedia(selected.file,selected.type);
    }

    await addDoc(collection(firestore,'posts'),{
      uid:currentUser.uid,
      authorName:currentUser.displayName||currentUser.email||'AYNA BOOK Member',
      authorEmail:currentUser.email||'',
      text,
      mediaType:media.type,
      mediaUrl:media.url,
      mediaPath:media.path,
      likesCount:0,
      createdAt:serverTimestamp()
    });

    $('postText').value='';
    ['postImage','postAudio','postVideo'].forEach(id=>$(id).value='');
    $('mediaPreview').replaceChildren();
    $('uploadProgress').hidden=true;
    $('uploadProgress').value=0;

    setStatus('uploadStatus','আপনার পোস্ট সফলভাবে প্রকাশিত হয়েছে।');
  }catch(err){
    console.error(err);
    setStatus('uploadStatus',friendlyError(err));
  }finally{
    btn.disabled=!currentUser;
  }
});

function createMedia(post){
  if(!post.mediaUrl)return null;

  let el;

  if(post.mediaType==='image'){
    el=document.createElement('img');
    el.alt='Post image';
  }else if(post.mediaType==='video'){
    el=document.createElement('video');
    el.controls=true;
    el.playsInline=true;
  }else if(post.mediaType==='audio'){
    el=document.createElement('audio');
    el.controls=true;
  }else{
    return null;
  }

  el.src=post.mediaUrl;
  el.className='feed-media'+(post.mediaType==='audio'?' audio':'');
  el.loading='lazy';

  return el;
}

function renderPost(id,p){
  const card=document.createElement('article');
  card.className='feed-item';

  const head=document.createElement('div');
  head.className='feed-head';

  const author=document.createElement('strong');
  author.style.color='var(--gold)';
  author.textContent=p.authorName||'AYNA BOOK Member';

  const date=document.createElement('span');
  date.className='small-muted';

  const d=p.createdAt?.toDate?p.createdAt.toDate():null;
  date.textContent=d?d.toLocaleString('bn-BD'):'সাম্প্রতিক';

  head.append(author,date);
  card.append(head);

  if(p.text){
    const body=document.createElement('p');
    body.className='post-body-text';
    body.textContent=p.text;
    card.append(body);
  }

  const media=createMedia(p);
  if(media)card.append(media);

  const actions=document.createElement('div');
  actions.className='action-row';

  if(currentUser&&currentUser.uid===p.uid){
    const edit=document.createElement('button');
    edit.className='gold-button';
    edit.textContent='✏️ Edit';

    edit.addEventListener('click',async()=>{
      const next=prompt('পোস্ট সংশোধন করুন:',p.text||'');
      if(next===null)return;

      if(!next.trim()&&!p.mediaUrl){
        say('খালি পোস্ট রাখা যাবে না।');
        return;
      }

      try{
        await updateDoc(doc(firestore,'posts',id),{
          text:next.trim(),
          updatedAt:serverTimestamp()
        });
        say('পোস্ট আপডেট হয়েছে।');
      }catch(e){
        say(friendlyError(e));
      }
    });

    const del=document.createElement('button');
    del.className='gold-button';
    del.textContent='🗑️ Delete';

    del.addEventListener('click',async()=>{
      if(!confirm('আপনি কি নিজের পোস্টটি মুছতে চান?'))return;

      try{
        await deleteDoc(doc(firestore,'posts',id));

        if(p.mediaPath){
          try{
            await deleteObject(storageRef(storage,p.mediaPath));
          }catch(e){
            console.warn('Media cleanup:',e);
          }
        }

        say('পোস্ট মুছে ফেলা হয়েছে।');
      }catch(e){
        say(friendlyError(e));
      }
    });

    actions.append(edit,del);
  }

  const copy=document.createElement('button');
  copy.className='gold-button';
  copy.textContent='🔗 লিংক কপি';

  copy.addEventListener('click',async()=>{
    const url=location.origin+location.pathname+'?post='+encodeURIComponent(id);

    try{
      await navigator.clipboard.writeText(url);
      say('পোস্ট লিংক কপি হয়েছে।');
    }catch{
      prompt('লিংক কপি করুন:',url);
    }
  });

  actions.append(copy);
  card.append(actions);

  return card;
}

function startFeed(){
  const box=$('feed');
  box.innerHTML='<p>পোস্ট লোড হচ্ছে...</p>';

  const q=query(
    collection(firestore,'posts'),
    orderBy('createdAt','desc'),
    limit(50)
  );

  feedUnsubscribe=onSnapshot(q,snap=>{
    box.replaceChildren();

    if(snap.empty){
      box.textContent='এখনো কোনো পোস্ট নেই। প্রথম পোস্টটি আপনিই করুন।';
      return;
    }

    snap.forEach(d=>box.append(renderPost(d.id,d.data())));
  },err=>{
    console.error('Feed error',err);
    box.textContent='পোস্ট লোড করা যায়নি: '+friendlyError(err);
  });
}

$('refreshFeedBtn').addEventListener('click',()=>{
  if(feedUnsubscribe){
    feedUnsubscribe();
    feedUnsubscribe=null;
  }

  startFeed();
  say('Feed রিফ্রেশ হচ্ছে।');
});

$('cleanTextBtn').addEventListener('click',()=>{
  $('postText').value=$('postText').value
    .replace(/[ \t]+/g,' ')
    .replace(/\s+([,।.!?])/g,'$1')
    .replace(/\n{3,}/g,'\n\n')
    .trim();

  say('লেখার অতিরিক্ত স্পেস ঠিক হয়েছে।');
});

$('clearTextBtn').addEventListener('click',()=>{
  $('postText').value='';
  say('লেখা মুছে ফেলা হয়েছে।');
});

$('aiFixPromptBtn').addEventListener('click',()=>{
  $('aiPrompt').value=$('aiPrompt').value
    .replace(/[ \t]+/g,' ')
    .replace(/\s+([,।.!?])/g,'$1')
    .trim();

  $('aiResponse').textContent=
    'সাধারণ বানান/স্পেস পরিষ্কার করা হয়েছে। এটি প্রকৃত AI সংশোধন নয়।';
});

$('aiSendButton').addEventListener('click',()=>{
  $('aiResponse').textContent=
    'AYNA AI backend এখনো সংযুক্ত নয়। প্রকৃত AI উত্তর পেতে নিরাপদ সার্ভার/API সংযোগ প্রয়োজন।';
});

$('appFontInc').addEventListener('click',()=>{
  appScale=Math.min(1.35,appScale+.05);
  document.documentElement.style.setProperty('--app-scale',appScale);
});

$('appFontDec').addEventListener('click',()=>{
  appScale=Math.max(.85,appScale-.05);
  document.documentElement.style.setProperty('--app-scale',appScale);
});

$('postFontInc').addEventListener('click',()=>{
  postScale=Math.min(1.5,postScale+.1);
  document.documentElement.style.setProperty('--post-scale',postScale);
});

$('appFontReset').addEventListener('click',()=>{
  appScale=1;
  postScale=1;
  document.documentElement.style.setProperty('--app-scale','1');
  document.documentElement.style.setProperty('--post-scale','1');
});

$('checkUpdateBtn').addEventListener('click',async()=>{
  try{
    if('serviceWorker'in navigator){
      const reg=await navigator.serviceWorker.getRegistration();
      if(reg)await reg.update();
    }
    say('Update check সম্পন্ন। নতুন ভার্সন থাকলে পেজ রিলোড করুন।');
  }catch(e){
    say('Update পরীক্ষা করা যায়নি।');
  }
});

$('gpsButton').addEventListener('click',()=>{
  if(!navigator.geolocation){
    setStatus('gpsResult','এই ব্রাউজারে GPS সমর্থিত নয়।');
    return;
  }

  setStatus('gpsResult','অবস্থান নেওয়া হচ্ছে...');

  navigator.geolocation.getCurrentPosition(pos=>{
    setStatus(
      'gpsResult',
      `অক্ষাংশ: ${pos.coords.latitude.toFixed(5)}, দ্রাঘিমাংশ: ${pos.coords.longitude.toFixed(5)} (±${Math.round(pos.coords.accuracy)} মিটার)`
    );
  },err=>{
    setStatus('gpsResult','অবস্থান পাওয়া যায়নি: '+err.message);
  },{
    enableHighAccuracy:true,
    timeout:12000
  });
});

function updateClock(){
  $('clockText').textContent='🕒 '+new Date().toLocaleTimeString('bn-BD',{
    hour:'2-digit',
    minute:'2-digit'
  });
}

updateClock();
setInterval(updateClock,15000);

function network(){
  $('netStatusText').textContent=navigator.onLine?'● Online':'● Offline';
}

window.addEventListener('online',network);
window.addEventListener('offline',network);
network();

window.addEventListener('error',e=>{
  const log=$('systemLog');
  if(log)log.textContent+='\n'+(e.message||'JavaScript error');
});

try{
  await initAuth();
  goToPage(0);
  $('systemLog').textContent+='\nFirebase module initialized.';
}catch(e){
  console.error(e);
  $('netStatusText').textContent='Firebase Error';
  $('systemLog').textContent+='\nFirebase initialization failed: '+friendlyError(e);
  setStatus('uploadStatus','Firebase সংযোগ হয়নি: '+friendlyError(e));
}