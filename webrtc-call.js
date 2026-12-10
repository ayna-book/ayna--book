/**
 * AYNA BOOK - Real-Time Audio & HD Video Calling System (WebRTC + PeerJS)
 * সব লেখা সাদা (#FFFFFF) এবং 3D গোল্ড থিমের সাথে সামঞ্জস্যপূর্ণ
 */

let peer = null;
let localStream = null;
let currentCall = null;
let myCallId = "";

// ১. ব্যবহারকারীর ইউনিক কল আইডি তৈরি ও PeerJS কানেকশন চালু করা
function initAynaCallSystem(userEmailOrPhone) {
    // ইমেইল বা নাম থেকে একটি পরিষ্কার ইউনিক আইডি তৈরি (যেমন: aynabook_mahbub)
    const cleanId = userEmailOrPhone
        ? "aynabook_" + userEmailOrPhone.replace(/[^a-zA-Z0-9]/g, "").toLowerCase()
        : "aynabook_user_" + Math.floor(1000 + Math.random() * 9000);

    peer = new Peer(cleanId, {
        debug: 2
    });

    peer.on('open', (id) => {
        myCallId = id;
        console.log("AYNA BOOK কল সিস্টেম সচল! আপনার কল আইডি:", id);
        const idDisplay = document.getElementById('my-ayna-call-id');
        if (idDisplay) idDisplay.innerText = id;
    });

    // ২. ইনকামিং কল রিসিভ করার ব্যবস্থা
    peer.on('call', (incomingCall) => {
        const acceptCall = confirm(`📞 AYNA BOOK ইনকামিং কল আসছে (${incomingCall.peer})! রিসিভ করবেন?`);
        if (acceptCall) {
            navigator.mediaDevices.getUserMedia({ video: true, audio: true })
                .then((stream) => {
                    localStream = stream;
                    showLocalVideo(stream);
                    incomingCall.answer(stream);
                    currentCall = incomingCall;

                    incomingCall.on('stream', (remoteStream) => {
                        showRemoteVideo(remoteStream);
                    });

                    incomingCall.on('close', endAynaCall);
                })
                .catch((err) => {
                    alert("ক্যামেরা বা মাইক্রোফোন পারমিশন পাওয়া যায়নি: " + err.message);
                });
        } else {
            incomingCall.close();
        }
    });

    peer.on('error', (err) => {
        console.error("কল এরর:", err);
        alert("কল সংযোগে সমস্যা হয়েছে: " + err.type);
    });
}

// ৩. আউটগোয়িং কল করা (অডিও বা ভিডিও)
function startAynaCall(targetUserId, isVideo = true) {
    if (!targetUserId) {
        alert("দয়া করে যাকে কল করবেন তার AYNA BOOK কল আইডি লিখুন!");
        return;
    }

    navigator.mediaDevices.getUserMedia({ video: isVideo, audio: true })
        .then((stream) => {
            localStream = stream;
            if (isVideo) showLocalVideo(stream);

            const call = peer.call(targetUserId.trim(), stream);
            currentCall = call;

            call.on('stream', (remoteStream) => {
                showRemoteVideo(remoteStream);
            });

            call.on('close', endAynaCall);
        })
        .catch((err) => {
            alert("কল শুরু করা যাচ্ছে না (ক্যামেরা/মাইক চেক করুন): " + err.message);
        });
}

// ৪. নিজের ভিডিও স্ক্রিনে দেখানো
function showLocalVideo(stream) {
    const localVideo = document.getElementById('ayna-local-video');
    if (localVideo) {
        localVideo.srcObject = stream;
        localVideo.muted = true;
        localVideo.play();
    }
}

// ৫. অপর প্রান্তের ভিডিও/অডিও স্ক্রিনে দেখানো
function showRemoteVideo(remoteStream) {
    const remoteVideo = document.getElementById('ayna-remote-video');
    if (remoteVideo) {
        remoteVideo.srcObject = remoteStream;
        remoteVideo.play();
    }
}

// ৬. মাইক্রোফোন মিউট / আনমিউট করা
function toggleAynaMute() {
    if (!localStream) return;
    const audioTrack = localStream.getAudioTracks()[0];
    if (audioTrack) {
        audioTrack.enabled = !audioTrack.enabled;
        alert(audioTrack.enabled ? "🎙️ মাইক্রোফোন চালু হয়েছে" : "🔇 মাইক্রোফোন মিউট করা হয়েছে");
    }
}

// ৭. ক্যামেরা অন / অফ করা
function toggleAynaCamera() {
    if (!localStream) return;
    const videoTrack = localStream.getVideoTracks()[0];
    if (videoTrack) {
        videoTrack.enabled = !videoTrack.enabled;
        alert(videoTrack.enabled ? "📹 ক্যামেরা চালু হয়েছে" : "🚫 ক্যামেরা বন্ধ করা হয়েছে");
    }
}

// ৮. কল কেটে দেওয়া
function endAynaCall() {
    if (currentCall) {
        currentCall.close();
        currentCall = null;
    }
    if (localStream) {
        localStream.getTracks().forEach(track => track.stop());
        localStream = null;
    }
    const localVideo = document.getElementById('ayna-local-video');
    const remoteVideo = document.getElementById('ayna-remote-video');
    if (localVideo) localVideo.srcObject = null;
    if (remoteVideo) remoteVideo.srcObject = null;
    alert("📴 কল সম্পন্ন হয়েছে।");
}

// পেজ লোড হলে অটোমেটিক কল সিস্টেম চালু করা
window.addEventListener('DOMContentLoaded', () => {
    const savedUser = localStorage.getItem('aynabook_user_email') || "guest";
    initAynaCallSystem(savedUser);
});