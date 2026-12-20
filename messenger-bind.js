// messenger-bind.js — Binds messenger-ui.html to AynaMessengerEngine

export function bindMessengerUI({ messenger, translateFn = null, esc = (v) => String(v ?? "") }) {
  const friendInput = document.getElementById("dmFriendInput");
  const addFriendBtn = document.getElementById("dmAddFriendBtn");
  const friendsListEl = document.getElementById("dmFriendsList");
  const activePeerLabel = document.getElementById("dmActivePeerLabel");
  const messagesBox = document.getElementById("dmMessagesBox");
  const msgInput = document.getElementById("dmMessageInput");
  const langSelect = document.getElementById("dmTranslateLang");
  const sendBtn = document.getElementById("dmSendBtn");

  const localVid = document.getElementById("dmLocalVideo");
  const remoteVid = document.getElementById("dmRemoteVideo");

  let currentPeer = null;

  const renderMessages = (list = []) => {
    if (!messagesBox) return;
    if (!list.length) {
      messagesBox.innerHTML = `<div class="muted">কোনো মেসেজ নেই।</div>`;
      return;
    }
    messagesBox.innerHTML = list.map((m) => `
      <div class="chat-msg">
        <div style="display:flex;justify-content:space-between;font-size:11px">
          <strong>${esc(m.senderLabel || m.senderUid || "AYNA")}</strong>
          <span>${m.createdAt ? new Date(m.createdAt).toLocaleTimeString() : ""}</span>
        </div>
        ${m.text ? `<div style="margin-top:4px">${esc(m.text)}</div>` : ""}
        ${m.translatedText ? `<div class="muted" style="margin-top:2px">🌐 ${esc(m.translatedText)}</div>` : ""}
      </div>
    `).join("");
    messagesBox.scrollTop = messagesBox.scrollHeight;
  };

  const renderFriends = (list = []) => {
    if (!friendsListEl) return;
    if (!list.length) {
      friendsListEl.innerHTML = `<div class="muted">কোনো বন্ধু যুক্ত নেই।</div>`;
      return;
    }
    friendsListEl.innerHTML = list.map((f) => {
      const active = currentPeer?.uid === f.uid ? "gold-btn" : "dark-btn";
      return `
        <button type="button" class="${active}" data-peer-uid="${esc(f.uid)}" data-peer-handle="${esc(f.handle || f.uid)}" style="text-align:left;width:100%">
          ${esc(f.handle || f.uid)}
        </button>
      `;
    }).join("");
  };

  const selectPeer = (peer) => {
    currentPeer = peer;
    if (activePeerLabel) activePeerLabel.textContent = peer.handle || peer.uid;
    messenger.openThread(peer, renderMessages);
    messenger.subscribeFriends(renderFriends);
  };

  messenger.subscribeFriends((list) => {
    renderFriends(list);
    if (!currentPeer && list.length > 0) {
      selectPeer(list[0]);
    }
  });

  addFriendBtn?.addEventListener("click", async () => {
    const handle = (friendInput?.value || "").trim();
    if (!handle) return;
    try {
      const next = await messenger.addFriend({ peerHandle: handle });
      if (friendInput) friendInput.value = "";
      renderFriends(next);
      if (next[0]) selectPeer(next[0]);
    } catch (err) {
      messenger.onToast("Messenger", err.message);
    }
  });

  friendsListEl?.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-peer-uid]");
    if (!btn) return;
    selectPeer({
      uid: btn.getAttribute("data-peer-uid"),
      handle: btn.getAttribute("data-peer-handle")
    });
  });

  const sendCurrentMessage = async () => {
    const text = (msgInput?.value || "").trim();
    if (!text) return;
    const targetLang = (langSelect?.value || "").trim();
    try {
      await messenger.sendMessage({ text, targetLang, translateFn });
      if (msgInput) msgInput.value = "";
    } catch (err) {
      messenger.onToast("Messenger", err.message);
    }
  };

  sendBtn?.addEventListener("click", sendCurrentMessage);
  msgInput?.addEventListener("keydown", (e) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      sendCurrentMessage();
    }
  });

  document.querySelectorAll("[data-call-q]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const q = btn.getAttribute("data-call-q");
      messenger.setQualityProfile(q);
    });
  });

  document.getElementById("dmAudioCallBtn")?.addEventListener("click", () => {
    messenger.startCall({ video: false, localVideoEl: localVid, remoteVideoEl: remoteVid });
  });

  document.getElementById("dmVideoCallBtn")?.addEventListener("click", () => {
    messenger.startCall({ video: true, localVideoEl: localVid, remoteVideoEl: remoteVid });
  });

  document.getElementById("dmAnswerCallBtn")?.addEventListener("click", () => {
    messenger.answerIncomingOffer({ video: true, localVideoEl: localVid, remoteVideoEl: remoteVid });
  });

  document.getElementById("dmHangupBtn")?.addEventListener("click", () => {
    messenger.hangup(true);
    if (localVid) localVid.srcObject = null;
    if (remoteVid) remoteVid.srcObject = null;
  });
}