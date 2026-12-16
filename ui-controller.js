
/* =====================================================
   AYNA BOOK — SMART CONNECT + UI ACTION CONTROLLER
   Real server reachability check
   Firebase post integration
===================================================== */

(() => {
  "use strict";

  const $ = id => document.getElementById(id);

  function showMessage(message) {
    const toast = $("toast");
    if (!toast) return;

    toast.textContent = message;
    toast.classList.add("show");

    clearTimeout(showMessage.timer);

    showMessage.timer = setTimeout(() => {
      toast.classList.remove("show");
    }, 3500);
  }

  function updateText(id, value) {
    const element = $(id);
    if (element) element.textContent = value;
  }

  /* REAL AYNA SERVER CHECK */

  async function refreshNetwork() {
    updateText("networkStatus", "CHECKING");
    updateText("internetStatus", "CHECKING");
    updateText("networkSpeed", "CHECKING");
    updateText("connectionType", "CHECKING");

    const connection =
      navigator.connection ||
      navigator.mozConnection ||
      navigator.webkitConnection ||
      null;

    const started = performance.now();

    let serverReachable = false;

    try {
      const controller = new AbortController();

      const timeout = setTimeout(
        () => controller.abort(),
        7000
      );

      const response = await fetch(
        new URL("./", location.href),
        {
          method: "HEAD",
          cache: "no-store",
          credentials: "same-origin",
          signal: controller.signal
        }
      );

      clearTimeout(timeout);

      serverReachable = response.ok;

    } catch (error) {
      serverReachable = false;
    }

    const ping = Math.round(
      performance.now() - started
    );

    const online =
      navigator.onLine && serverReachable;

    updateText(
      "networkStatus",
      online ? "ONLINE" : "OFFLINE / UNREACHABLE"
    );

    updateText(
      "internetStatus",
      online ? "SERVER REACHABLE" : "NOT VERIFIED"
    );

    updateText(
      "connectionType",
      connection?.effectiveType ||
      connection?.type ||
      "NOT REPORTED"
    );

    updateText(
      "networkSpeed",
      Number.isFinite(connection?.downlink)
        ? connection.downlink + " Mbps (ESTIMATED)"
        : "NOT AVAILABLE"
    );

    updateText(
      "dataSaverStatus",
      connection?.saveData ? "ENABLED" : "NORMAL"
    );

    updateText(
      "connectionLabel",
      online
        ? "● AYNA SERVER REACHABLE"
        : "● CONNECTION NOT VERIFIED"
    );

    updateText(
      "satelliteStatus",
      "NOT VERIFIED"
    );

    updateText(
      "networkMessage",
      online
        ? "AYNA সার্ভারে সংযোগ পাওয়া গেছে। Ping: " +
          ping + " ms. স্যাটেলাইট সংযোগ আলাদাভাবে যাচাই করতে হবে।"
        : "AYNA সার্ভারে সংযোগ পাওয়া যায়নি। Mobile Data অথবা Wi-Fi পরীক্ষা করুন।"
    );

    return {
      online,
      serverReachable,
      ping,
      effectiveType: connection?.effectiveType || null,
      downlink: connection?.downlink || null
    };
  }

  /* REFRESH BUTTON */

  $("refreshNetwork")?.addEventListener(
    "click",
    async () => {
      const button = $("refreshNetwork");

      button.disabled = true;

      try {
        await refreshNetwork();
        showMessage("Smart Connect পরীক্ষা সম্পন্ন।");
      } finally {
        button.disabled = false;
      }
    }
  );

  /* SATELLITE CHECK */

  function checkSatellite() {
    updateText(
      "satelliteStatus",
      "PROVIDER VERIFICATION REQUIRED"
    );

    updateText(
      "satelliteDetails",
      "Banglalink/Mukto provider verification required."
    );

    updateText(
      "networkMessage",
      "ইন্টারনেট চালু থাকা মানেই স্যাটেলাইট সংযোগ নয়। Banglalink-এর অনুমোদিত তথ্য ছাড়া AYNA BOOK এটি নিশ্চিত করতে পারে না।"
    );

    showMessage(
      "স্যাটেলাইট অবস্থা Mukto থেকে যাচাই করুন।"
    );
  }

  $("checkSatellite")?.addEventListener(
    "click",
    checkSatellite
  );

  $("satellitePageCheck")?.addEventListener(
    "click",
    checkSatellite
  );

  /* FIREBASE ACTION HANDLER */

  async function handleAction(event) {
    const detail = event.detail || {};
    const action = detail.action;

    try {

      /* PUBLISH POST */

      if (action === "publish-post") {
        updateText(
          "publishStatus",
          "পোস্ট প্রকাশের চেষ্টা চলছে..."
        );

        const api = window.AYNA;

        if (!api?.ready || !api?.post?.createPost) {
          throw new Error(
            "AYNA application engine পাওয়া যায়নি।"
          );
        }

        await api.ready;

        const result = await api.post.createPost({
          text: detail.content
        });

        updateText(
          "publishStatus",
          "সফলভাবে প্রকাশিত হয়েছে। Post ID: " +
          result.postId
        );

        showMessage("আপনার পোস্ট প্রকাশিত হয়েছে।");
        return;
      }

      /* EXPLORE FEED */

      if (action === "load-explore") {
        const api = window.AYNA;

        if (!api?.ready || !api?.post?.getFeed) {
          throw new Error("Feed engine পাওয়া যায়নি।");
        }

        await api.ready;

        const posts = await api.post.getFeed({
          limit: 20
        });

        const panel = document.querySelector(
          "#explore .content-panel"
        );

        if (!panel) return;

        let feed = $("aynaExploreFeed");

        if (!feed) {
          feed = document.createElement("div");
          feed.id = "aynaExploreFeed";
          panel.append(feed);
        }

        feed.replaceChildren();

        if (!posts.length) {
          feed.textContent = "এখনো কোনো পোস্ট নেই।";
        }

        posts.forEach(post => {
          const article =
            document.createElement("article");

          const author =
            document.createElement("strong");

          const body =
            document.createElement("p");

          author.textContent =
            post.authorName || "AYNA Member";

          body.textContent = post.text || "";

          article.append(author, body);

          article.style.cssText =
            "padding:12px;margin:10px 0;" +
            "border:1px solid #806722;" +
            "border-radius:8px;color:white;";

          feed.append(article);
        });

        showMessage(posts.length + "টি পোস্ট পাওয়া গেছে।");
        return;
      }

      /* AI — HONEST STATUS */

      if (action === "ai-request") {
        updateText(
          "aiResponse",
          "AI backend/API এখনো সংযুক্ত নয়।"
        );

        showMessage("AI service সংযুক্ত করতে হবে।");
        return;
      }

      /* OTHER FEATURES */

      const messages = {
        "open-messenger":
          "Messenger backend এখনো সংযুক্ত নয়।",

        "open-account":
          "Account Settings এখনো সংযুক্ত নয়।",

        "open-education":
          "Education service এখনো সংযুক্ত নয়।",

        "load-news":
          "News API এখনো সংযুক্ত নয়।",

        "security-settings":
          "Security service এখনো সংযুক্ত নয়।",

        "notifications":
          "Notification service এখনো সংযুক্ত নয়।",

        "live":
          "Live Video-এর জন্য streaming provider প্রয়োজন।"
      };

      /* MEDIA FILE PICKER */

      if (["photo", "video", "audio"].includes(action)) {
        const input = document.createElement("input");

        input.type = "file";

        input.accept =
          action === "photo" ? "image/*" :
          action === "video" ? "video/*" :
          "audio/*";

        input.onchange = () => {
          showMessage(
            input.files?.length
              ? "ফাইল নির্বাচিত হয়েছে। Upload service এখনো যুক্ত নয়।"
              : "কোনো ফাইল নির্বাচন করা হয়নি।"
          );
        };

        input.click();
      }

      showMessage(
        messages[action] ||
        "এই ফিচারের service এখনো সংযুক্ত নয়।"
      );

    } catch (error) {
      const message =
        error?.message || "কাজটি সম্পন্ন হয়নি।";

      if (action === "publish-post") {
        updateText("publishStatus", message);
      }

      showMessage(message);
    }
  }

  window.addEventListener(
    "ayna:action",
    handleAction
  );

  /* NETWORK EVENTS */

  window.addEventListener("online", refreshNetwork);
  window.addEventListener("offline", refreshNetwork);

  if (navigator.connection?.addEventListener) {
    navigator.connection.addEventListener(
      "change",
      refreshNetwork
    );
  }

  refreshNetwork();

})();
