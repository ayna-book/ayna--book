(function () {
  var POST_STORAGE = "ayna_posts_simple_v1";
  var defaultPosts = [
    {
      author: "Mohammed Mahbub Alam",
      text: "AYNA BOOK — Global Ecosystem এখন সক্রিয়!"
    }
  ];

  function setBanner(msg) {
    var banner = document.getElementById("liveBanner");
    if (banner) {
      banner.textContent = msg;
    }
  }

  function getPosts() {
    try {
      var data = localStorage.getItem(POST_STORAGE);
      return data ? JSON.parse(data) : defaultPosts;
    } catch (e) {
      return defaultPosts;
    }
  }

  function savePosts(list) {
    try {
      localStorage.setItem(POST_STORAGE, JSON.stringify(list));
    } catch (e) {}
  }

  function openPanel(title, html) {
    var box = document.getElementById("panelBox");
    var t = document.getElementById("panelTitle");
    var c = document.getElementById("panelContent");
    if (!box || !t || !c) return;
    t.textContent = title;
    c.innerHTML = html;
    box.classList.add("open");
    box.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }

  function showFeed() {
    var posts = getPosts();
    var html =
      '<textarea id="postArea" rows="3" placeholder="এখানে পোস্ট লিখুন..."></textarea>' +
      '<button id="doPostBtn" class="btn-gold" type="button">পোস্ট করুন</button>' +
      '<div id="postList">';

    for (var i = 0; i < posts.length; i++) {
      html +=
        '<div class="item-box">' +
        '<strong style="color:#f5c542;">' +
        escapeText(posts[i].author) +
        "</strong>" +
        '<p style="margin-top:4px;">' +
        escapeText(posts[i].text) +
        "</p>" +
        "</div>";
    }
    html += "</div>";

    openPanel("🌐 Social Feed", html);

    var postBtn = document.getElementById("doPostBtn");
    if (postBtn) {
      postBtn.onclick = function () {
        var area = document.getElementById("postArea");
        if (!area) return;
        var val = area.value.trim();
        if (!val) {
          setBanner("পোস্ট করার আগে কিছু লিখুন।");
          return;
        }
        var current = getPosts();
        current.unshift({ author: "Mohammed Mahbub Alam", text: val });
        savePosts(current);
        setBanner("নতুন পোস্ট সফলভাবে যুক্ত হয়েছে!");
        showFeed();
      };
    }
  }

  function showRadio() {
    openPanel(
      "📻 Radio & TV",
      '<div class="item-box"><strong>📻 AYNA Global Radio</strong><p style="color:#b8b8b8;font-size:0.84rem;">FM 98.4 • Live Directory</p><br/><button class="btn-gold" type="button" onclick="window.__aynaSelectChannel(\'AYNA Global Radio\')">সিলেক্ট করুন</button></div>' +
        '<div class="item-box"><strong>📺 AYNA Edu & News TV</strong><p style="color:#b8b8b8;font-size:0.84rem;">HD Stream • Public Info</p><br/><button class="btn-gold" type="button" onclick="window.__aynaSelectChannel(\'AYNA Edu & News TV\')">সিলেক্ট করুন</button></div>'
    );
  }

  window.__aynaSelectChannel = function (name) {
    setBanner("চ্যানেল নির্বাচিত হয়েছে: " + name);
  };

  function showMarket() {
    openPanel(
      "🛍️ Marketplace",
      '<div class="item-box"><strong>Handcrafted Basket</strong><div class="price">৳450</div><button class="btn-gold" type="button" onclick="window.__aynaBuy(\'Handcrafted Basket - ৳450\')">অর্ডার করুন</button></div>' +
        '<div class="item-box"><strong>Solar Study Lamp</strong><div class="price">৳1,250</div><button class="btn-gold" type="button" onclick="window.__aynaBuy(\'Solar Study Lamp - ৳1,250\')">অর্ডার করুন</button></div>'
    );
  }

  window.__aynaBuy = function (item) {
    setBanner("অর্ডার রিকোয়েস্ট যুক্ত হয়েছে: " + item);
  };

  function showAI() {
    openPanel(
      "🤖 AYNA AI",
      '<input id="aiBox" type="text" placeholder="AYNA AI-কে প্রশ্ন লিখুন..." />' +
        '<button id="aiAskBtn" class="btn-gold" type="button">জানুন</button>' +
        '<div id="aiOut" class="item-box" style="color:#fff0a8;">AYNA AI প্রস্তুত রয়েছে।</div>'
    );
    var askBtn = document.getElementById("aiAskBtn");
    if (askBtn) {
      askBtn.onclick = function () {
        var inp = document.getElementById("aiBox");
        var out = document.getElementById("aiOut");
        if (!inp || !out) return;
        var q = inp.value.trim();
        out.textContent = q
          ? 'AYNA AI ("' + q + '"): এই বিষয়ে বিস্তারিত সহায়তা প্রস্তুত।'
          : "দয়া করে একটি প্রশ্ন লিখুন।";
        setBanner("AYNA AI উত্তর তৈরি করেছে।");
      };
    }
  }

  function showGPS() {
    openPanel("🧭 GPS & Alert", '<p style="color:#fff0a8;">GPS লোকেশন যাচাই করা হচ্ছে...</p>');
    if (!navigator.geolocation) {
      openPanel("🧭 GPS & Alert", '<p style="color:#ff8a80;">এই ডিভাইসে GPS সমর্থিত নয়।</p>');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      function (pos) {
        var lat = pos.coords.latitude.toFixed(6);
        var lng = pos.coords.longitude.toFixed(6);
        setBanner("GPS পাওয়া গেছে: " + lat + ", " + lng);
        openPanel(
          "🧭 GPS & Alert",
          '<div class="item-box"><p><strong>Latitude:</strong> ' +
            lat +
            "</p><p><strong>Longitude:</strong> " +
            lng +
            "</p></div>"
        );
      },
      function () {
        setBanner("লোকেশন অনুমতি দেওয়া হয়নি বা পাওয়া যায়নি।");
        openPanel(
          "🧭 GPS & Alert",
          '<p style="color:#ff8a80;">লোকেশন অনুমতি দিন অথবা ফোনের Location চালু করুন।</p>'
        );
      }
    );
  }

  function handleFeature(key) {
    setBanner("ফিচার খোলা হয়েছে: " + key.toUpperCase());
    if (key === "feed") showFeed();
    else if (key === "radio") showRadio();
    else if (key === "market") showMarket();
    else if (key === "ai") showAI();
    else if (key === "gps") showGPS();
    else {
      openPanel(
        "AYNA BOOK — " + key.toUpperCase(),
        '<div class="item-box"><p>' + key.toUpperCase() + " মডিউল সক্রিয় রয়েছে।</p></div>"
      );
    }
  }

  function escapeText(str) {
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  document.addEventListener("DOMContentLoaded", function () {
    var closeBtn = document.getElementById("closePanelBtn");
    if (closeBtn) {
      closeBtn.onclick = function () {
        var box = document.getElementById("panelBox");
        if (box) box.classList.remove("open");
        setBanner("প্যানেল বন্ধ করা হয়েছে।");
      };
    }

    var loginBtn = document.getElementById("loginBtn");
    if (loginBtn) {
      loginBtn.onclick = function () {
        setBanner("LOGIN বাটন ক্লিক কাজ করছে — Firebase Auth যুক্ত করার জন্য প্রস্তুত।");
        openPanel("LOGIN", '<input type="email" placeholder="Email" /><input type="password" placeholder="Password" /><button class="btn-gold" type="button" onclick="alert(\'Login form ready\')">Continue</button>');
      };
    }

    var regBtn = document.getElementById("registerBtn");
    if (regBtn) {
      regBtn.onclick = function () {
        setBanner("REGISTER বাটন ক্লিক কাজ করছে।");
        openPanel("REGISTER", '<input type="text" placeholder="Full Name" /><input type="email" placeholder="Email" /><button class="btn-gold" type="button" onclick="alert(\'Register form ready\')">Create Account</button>');
      };
    }

    var passkeyBtn = document.getElementById("passkeyBtn");
    if (passkeyBtn) {
      passkeyBtn.onclick = function () {
        setBanner("Passkey / Biometric এন্ট্রি প্রস্তুত।");
      };
    }

    var sosBtn = document.getElementById("sosBtn");
    if (sosBtn) {
      sosBtn.onclick = function () {
        showGPS();
      };
    }

    var langSelect = document.getElementById("langSelect");
    if (langSelect) {
      langSelect.onchange = function () {
        setBanner("ভাষা নির্বাচিত: " + langSelect.value.toUpperCase());
      };
    }

    var featButtons = document.querySelectorAll(".feat");
    for (var i = 0; i < featButtons.length; i++) {
      featButtons[i].onclick = function () {
        var k = this.getAttribute("data-feat");
        handleFeature(k);
      };
    }

    var navButtons = document.querySelectorAll(".b-btn");
    for (var j = 0; j < navButtons.length; j++) {
      navButtons[j].onclick = function () {
        for (var x = 0; x < navButtons.length; x++) {
          navButtons[x].classList.remove("active");
        }
        this.classList.add("active");
        var navKey = this.getAttribute("data-nav");
        handleFeature(navKey);
      };
    }

    showFeed();
  });
})();