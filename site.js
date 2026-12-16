(function () {
  "use strict";

  var REPO = "Ahmetkeless/Lyra";
  var APK = "https://github.com/" + REPO + "/releases/latest/download/Lyra.apk";
  var CONTACT_EMAIL = ""; // e-posta belli olunca buraya yazilir; bos ise satir gizli kalir

  var reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  function store(k, v) { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch (e) { return null; } }

  // ---------------- dil ----------------
  var EN = {
    "nav.talk": "Talk", "nav.personas": "Personas", "nav.features": "Features", "nav.plans": "Plans", "nav.faq": "FAQ", "nav.download": "Get it", "nav.contact": "Contact",
    "hero.kicker": "A personal assistant that speaks Turkish",
    "hero.t1": "Ask.", "hero.t2": "Say it.", "hero.t3": "Lyra handles it.",
    "cta.android": "Download for Samsung", "cta.free": "Free · Android", "cta.iphone": "Use on iPhone",
    "words": "Lyra works less like an app and more like someone beside you. It understands what you mean, searches the web when it needs to, answers short and clear, then reads it out loud. It thinks in Turkish and speaks English too.",
    "talk.c1.t": "Live facts.", "talk.c1.d": "Currency, gold, crypto, weather, headlines. It looks the answer up right then instead of guessing.",
    "talk.c2.t": "Gets things done.", "talk.c2.d": "Sets alarms, reminds you, adds to your calendar, takes notes. You just say it.",
    "talk.c3.t": "Calls and texts.", "talk.c3.d": "Calls one of your contacts, drafts the SMS or WhatsApp message.",
    "talk.c4.t": "Sees.", "talk.c4.d": "Point the camera: it reads the bill, names the plant, explains the homework question.",
    "phone.input": "Type or talk to Lyra",
    "p.kicker": "Three personas, one assistant",
    "f.title": "A big assistant<br>in a small phone.",
    "f.live.t": "Live data", "f.live.d": "Exchange rates, gold, crypto, weather and today's headlines. Just ask \"How much is the dollar?\"",
    "f.wake.t": "\"Hey Lyra\"", "f.wake.d": "Wake it without touching the screen, or clap twice. (Android)",
    "f.voice.t": "Natural voices", "f.voice.d": "Gemini, ElevenLabs or your phone's own voice. Long answers are read to the end.",
    "f.cam.t": "Camera and photos", "f.cam.d": "Take a photo or pick one from your gallery and ask \"What is this?\"",
    "f.do.t": "Phone tasks", "f.do.d": "Calls, SMS, WhatsApp, alarms, timers, calendar, YouTube, music.",
    "f.theme.t": "15 color themes", "f.theme.d": "From Atlas blue to Lava orange. The orb, the screen and the accents take on the color you pick.",
    "f.lang.t": "Turkish and English", "f.lang.d": "Switch language in one tap; every persona speaks both.",
    "f.tab.t": "Tablet ready", "f.tab.d": "A two-pane layout on wide screens like the Galaxy Tab.",
    "f.upd.t": "Updates itself", "f.upd.d": "When a new version is out the app tells you and installs it in one tap.",
    "dl.title": "Start now.", "dl.sub": "Which device do you use? We'll walk you through it.",
    "seg.android": "Other Android", "seg.pc": "Computer",
    "dl.apk": "Download Lyra.apk", "dl.loading": "Fetching version info…",
    "dl.req": "Android 14 or later. No Play Store needed. Free.",
    "dl.all": "All versions and notes", "dl.notes": "What's new in this version",
    "ss1.t": "Download.", "ss1.d": "Tap the button. When it finishes, tap \"Lyra.apk\" in the notification or open it from My Files ▸ Downloads.",
    "ss2.t": "Allow once.", "ss2.d": "The \"Install unknown apps\" screen opens. Turn the switch on for your browser (Samsung Internet or Chrome) and go back.",
    "ss3.t": "Install.", "ss3.d": "Tap \"Install\". If Play Protect says the app wasn't scanned, choose \"More details ▸ Install anyway\". Every app from outside the store shows this.",
    "ss4.t": "Open and meet.", "ss4.d": "Pick your language, name and persona. Allow the microphone. That's it.",
    "as1.t": "Download.", "as1.d": "Tap the button and open the file when it's done.",
    "as2.t": "Allow.", "as2.d": "Your phone asks to allow installs from this source. Allow it for your browser. (Menu names differ a little on Xiaomi, Oppo and others.)",
    "as3.t": "Install and open.", "as3.d": "Choose \"Install anyway\" at the Play Protect warning. Then open Lyra; the setup guide greets you.",
    "ios.open": "Open Lyra in Safari", "ios.small": "Web app · nothing to install",
    "ios.req": "iOS 16.4 or later recommended. Use Safari; Chrome can't add it to the home screen.",
    "is1.t": "Open in Safari.", "is1.d": "Open this page in Safari and tap the button above.",
    "is2.t": "Share ▸ Add to Home Screen.", "is2.d": "Tap the square-and-arrow icon, scroll the list, then \"Add to Home Screen\" ▸ \"Add\".",
    "is3.t": "Open from the icon.", "is3.d": "Lyra sits on your home screen like an app and opens full screen. Tap \"Allow\" for the microphone.",
    "ios.note": "The new web version: four models, thinking levels, Google sign-in, plans, usage and remote control of your Windows computer. It updates itself and tells you when a new version is ready. Apple doesn't allow a \"Hey Lyra\" wake word or calling on its own on iPhone.",
    "pc.say": "Scan with your phone's camera, this page opens on your phone, download from there.",
    "pc.open": "Or use it on this computer",
    "pc.note": "In Chrome or Edge, the install icon in the address bar adds it to your computer as an app. It asks for microphone access.",
    "notes.title": "What's new in this version", "notes.loading": "Fetching release notes…",
    "m.title": "What works where.", "m.feature": "Feature", "m.pc": "Computer",
    "m.yes": "full", "m.half": "Lyra prepares, you confirm", "m.no": "not available",
    "pl.title": "Pick the power that fits you.", "pl.sub": "Start free. Move up when you want to talk more, think deeper and run your computer.",
    "pl.month": "Monthly", "pl.year": "Yearly · 2 months free",
    "pl.foot": "Purchases open very soon. If you have a code, enter it in the app under My plan ▸ I have a code. Prices include VAT. Yearly plans: 12 months for the price of 10.",
    "win.dl": "Download for Windows", "win.small": "Lyra Desktop · Windows 10 and 11", "win.req": "Works full screen and windowed. Opens anywhere with Ctrl+Space and can be run from your phone.",
    "win.mac": "Use it on a Mac or in the browser", "win.qr": "QR to get it on your phone",
    "ws1.t": "Download and open.", "ws1.d": "If the browser says the file isn't commonly downloaded, choose ⋯ ▸ Keep ▸ Keep anyway. Lyra is new, so this warning appears.",
    "ws2.t": "Install.", "ws2.d": "If a blue Windows box appears, press \"More info ▸ Run anyway\". Setup takes under a minute.",
    "ws3.t": "Sign in.", "ws3.d": "My plan ▸ Sign in with Google. Your phone plan opens on the computer too.",
    "ws4.t": "Run it from your phone.", "ws4.d": "Use My computer in the phone app, or just say \"open Spotify on my computer\".",
    "pv.title": "Your conversations stay with you.",
    "pv.1t": "Stored on your phone", "pv.1": "Your chats, notes, contacts and settings stay on your device only.",
    "pv.2t": "The server keeps no logs", "pv.2": "What you ask goes to Google Gemini for the answer. Lyra's server doesn't store it; it only counts your daily allowance.",
    "pv.3t": "No ads", "pv.3": "No account needed for free use; plans just need Google sign-in. No ads, your data isn't sold.",
    "pv.privacy": "Privacy policy", "pv.terms": "Terms of use",
    "faq.title": "Questions.",
    "c.title": "Talk to the developer.",
    "c.sub": "Found a bug, have an idea, want to talk about the code or working together? Write, I read everything.",
    "c.closed": "Lyra's source code is closed for now. You can write here about the code and collaboration too.",
    "c.copy": "Copy", "c.issue": "Leave a message", "c.issueSmall": "Via GitHub · bugs, ideas, collaboration",
    "c.gh": "You need a free GitHub account to write. Your message is public; don't include personal details."
  };
  var TR = {};
  $$("[data-i18n]").forEach(function (el) { TR[el.getAttribute("data-i18n")] = el.innerHTML; });

  var lang = store("lyra.lang") || ((navigator.language || "tr").toLowerCase().indexOf("tr") === 0 ? "tr" : "en");
  function t(tr, en) { return lang === "en" ? en : tr; }

  var DATA = {
    personas: [
      { name: "Atlas", acc: "#35c9e6", acc2: "#7aa8ff", on: "#06141a",
        trait: ["Sakin, ağırbaşlı, net.", "Calm, composed, precise."],
        quote: ["Efendim, yarın sabah yedide toplantınız var. Yağmur bekleniyor, şemsiyenizi almayı unutmayın.", "Sir, you have a meeting at seven tomorrow. Rain is expected, don't forget your umbrella."] },
      { name: "Lumi", acc: "#ffb547", acc2: "#ff6b9a", on: "#1c1004",
        trait: ["Sıcak, enerjik, neşeli.", "Warm, lively, cheerful."],
        quote: ["Günaydın! Dışarısı pırıl pırıl, tam yürüyüş havası. Sana güzel bir şarkı açayım mı?", "Good morning! It's bright out, perfect for a walk. Want me to put on a song?"] },
      { name: "Onyx", acc: "#ff5a5f", acc2: "#ff8a5c", on: "#1c0607",
        trait: ["Keskin, sorgulayan, sadık.", "Sharp, questioning, loyal."],
        quote: ["Komutanım, gece üçte alarm kurmak pek mantıklı değil. Ama emir sizin: 03:00'e kuruldu.", "Commander, a 3 a.m. alarm isn't very wise. But your call: it's set for 03:00."] }
    ],
    chat: [
      [["me", "Yarın İstanbul'da hava nasıl?", "What's the weather in Istanbul tomorrow?"],
       ["ai", "Yarın <b>parçalı bulutlu</b>, en yüksek 14 derece. Akşama doğru yağmur bekleniyor.", "Tomorrow is <b>partly cloudy</b>, high of 14°C. Rain is expected toward evening."]],
      [["me", "Yarın 7'de uyandır.", "Wake me at 7 tomorrow."],
       ["ai", "Alarm <b>07:00</b> için kuruldu.", "Alarm set for <b>07:00</b>."],
       ["me", "Cuma 3'te dişçi randevusu ekle.", "Add a dentist appointment Friday at 3."],
       ["ai", "Takvime eklendi: <b>Cuma 15:00, Dişçi</b>.", "Added to calendar: <b>Friday 15:00, Dentist</b>."]],
      [["me", "Annemi ara.", "Call Mom."],
       ["ai", "<b>Annem</b> aranıyor…", "Calling <b>Mom</b>…"],
       ["me", "Ali'ye WhatsApp'tan geliyorum yaz.", "WhatsApp Ali that I'm on my way."],
       ["ai", "Mesaj hazır: <b>\"Geliyorum.\"</b>", "Message ready: <b>\"On my way.\"</b>"]],
      [["me", "📷 Bu bitki ne?", "📷 What plant is this?"],
       ["ai", "Bu bir <b>Monstera</b>. Haftada bir sula, doğrudan güneşten koru.", "That's a <b>Monstera</b>. Water it weekly and keep it out of direct sun."]]
    ],
    matrix: [
      [["Sohbet ve sesli cevap", "Chat and spoken answers"], "y", "y", "y"],
      [["Canlı kur, hava, haber", "Live rates, weather, news"], "y", "y", "y"],
      [["Kamera ile görme", "Seeing through the camera"], "y", "y", "y"],
      [["Kişilikler ve 15 tema", "Personas and 15 themes"], "y", "y", "y"],
      [["Arama yapma", "Placing calls"], "y", "h", "n"],
      [["SMS ve WhatsApp", "SMS and WhatsApp"], "y", "h", "h"],
      [["Alarm ve zamanlayıcı", "Alarms and timers"], "y", "h", "n"],
      [["\"Hey Lyra\" ve alkışla uyandırma", "\"Hey Lyra\" and clap to wake"], "y", "n", "n"],
      [["Bilgisayarı uzaktan yönetme", "Running your computer remotely"], "y", "y", "y"],
      [["Ekranı görme ve sistem raporu", "Seeing the screen and system report"], "h", "h", "y"],
      [["Google ile giriş ve paketler", "Google sign-in and plans"], "y", "y", "y"],
      [["Kendiliğinden güncelleme", "Automatic updates"], "y", "y", "y"]
    ],
    faq: [
      [["Ücretli mi?", "Does it cost anything?"],
       ["Ücretsiz paketle başlarsın; her gün kullanım hakkın yenilenir. Daha çok konuşmak, Nova ve Orion'u açmak ya da bilgisayarını yönetmek için Pro, Elit, Max ve Ultra paketleri var. Satın alma yakında açılıyor.", "You start on the free plan with a daily allowance that resets every day. Pro, Elite, Max and Ultra add more messages, Nova and Orion, and computer control. Purchases open soon."]],
      [["Neden Play Store'da değil?", "Why isn't it on the Play Store?"],
       ["Henüz mağazaya çıkmadı. APK'yı doğrudan geliştiricinin yayınladığı sürümden indiriyorsun. Telefonun \"bilinmeyen kaynak\" ve Play Protect uyarısı verebilir; mağaza dışındaki her uygulamada böyledir.", "It isn't in the store yet. You download the APK straight from the developer's release. Your phone may show \"unknown source\" and Play Protect warnings; every app from outside the store does."]],
      [["Telefonum destekliyor mu?", "Will it run on my phone?"],
       ["Android uygulaması Android 14 ve üstü ister. Ayarlar ▸ Telefon hakkında ▸ Yazılım bilgileri'nden bakabilirsin. Daha eski bir telefonda tarayıcıdan web sürümünü kullanabilirsin.", "The Android app needs Android 14 or later. Check Settings ▸ About phone ▸ Software information. On an older phone you can use the web version in the browser."]],
      [["Verilerim nereye gidiyor?", "Where does my data go?"],
       ["Sohbetlerin ve ayarların telefonunda durur. Sorduğun soru cevap için Google Gemini'ye gider; Lyra'nın sunucusu içeriği kaydetmez. Ayrıntılar gizlilik politikasında.", "Your chats and settings stay on your phone. Your question goes to Google Gemini for the answer; Lyra's server doesn't store it. Details are in the privacy policy."]],
      [["Kimler kullanabilir?", "Who can use it?"],
       ["18 yaş ve üstü. Lyra, Google'ın yapay zekâ hizmetini kullanıyor ve bu hizmetin koşulları bunu istiyor. İlk açılışta onaylarsın.", "People aged 18 and over. Lyra uses Google's AI service, whose terms require it. You confirm this on first launch."]],
      [["Nasıl güncellenir?", "How do updates work?"],
       ["Android'de Ayarlar ▸ Kurulum ve hakkında ▸ Güncellemeleri denetle. Yeni sürüm varsa indirip kurar, verilerin kalır. iPhone ve bilgisayarda web sürümü kendiliğinden güncellenir.", "On Android: Settings ▸ Setup and about ▸ Check for updates. It downloads and installs the new version and keeps your data. On iPhone and computer the web version updates itself."]],
      [["iPhone'da neden bazı özellikler yok?", "Why are some features missing on iPhone?"],
       ["Apple, web uygulamalarının arka planda dinlemesine, kendi başına arama yapmasına ve alarm kurmasına izin vermiyor. Lyra bu işleri hazırlar, son tuşa sen basarsın.", "Apple doesn't let web apps listen in the background, place calls or set alarms on their own. Lyra prepares those and you tap the last button."]],
      [["İnternet olmadan çalışır mı?", "Does it work offline?"],
       ["Hayır, cevaplar internetten gelir. Zayıf bağlantıda yavaşlayabilir. Telefonun kendi sesini seçersen sesli okuma daha hızlı başlar.", "No, answers come from the internet and can slow down on a weak connection. Picking your phone's own voice makes speech start faster."]]
    ]
  };

  function applyLang() {
    document.documentElement.lang = lang;
    $("#lang").textContent = lang === "en" ? "TR" : "EN";
    $$("[data-i18n]").forEach(function (el) {
      var k = el.getAttribute("data-i18n");
      var v = lang === "en" ? EN[k] : TR[k];
      if (v != null) el.innerHTML = v;
    });
    buildWords(); buildChat(); buildMatrix(); buildFaq(); if (typeof buildPlans === 'function') buildPlans(); setPersona(curP, true); platformCta(); renderRelease();
    talkStep = -1; onScroll();
  }
  $("#lang").addEventListener("click", function () { lang = lang === "en" ? "tr" : "en"; store("lyra.lang", lang); applyLang(); });

  // ---------------- orb (uygulamadaki parcacik kure) ----------------
  function hex(h) { var n = parseInt(h.slice(1), 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; }
  var col = { a: hex("#35c9e6"), b: hex("#7aa8ff") }, colT = { a: col.a.slice(), b: col.b.slice() };

  function Orb(canvas, opts) {
    this.c = canvas; this.x = canvas.getContext("2d"); this.n = opts.n || 220; this.size = opts.size || .36;
    this.energy = opts.energy || .12; this.boost = 0; this.ang = 0; this.on = false; this.last = 0;
    var g = 2.3999632; this.p = [];
    for (var i = 0; i < this.n; i++) { var y = 1 - 2 * (i + .5) / this.n, r = Math.sqrt(1 - y * y), ph = i * g; this.p.push([Math.cos(ph) * r, y, Math.sin(ph) * r]); }
    var self = this;
    this.resize = function () {
      var d = Math.min(window.devicePixelRatio || 1, opts.dpr || 1.75), w = canvas.clientWidth, h = canvas.clientHeight;
      canvas.width = Math.max(1, w * d); canvas.height = Math.max(1, h * d); self.d = d;
    };
    this.resize(); window.addEventListener("resize", this.resize);
    if ("IntersectionObserver" in window) {
      new IntersectionObserver(function (es) { self.on = es[0].isIntersecting; if (self.on) self.loop(); }, { rootMargin: "100px" }).observe(canvas);
    } else { this.on = true; this.loop(); }
    if (reduce) { this.on = false; setTimeout(function () { self.draw(1.2); }, 50); }
  }
  Orb.prototype.loop = function () {
    var self = this;
    if (!this.on || reduce || this.raf) return;
    var step = function (ts) {
      self.raf = 0;
      if (!self.on || document.hidden) return;
      self.draw(ts / 1000);
      self.raf = requestAnimationFrame(step);
    };
    this.raf = requestAnimationFrame(step);
  };
  Orb.prototype.draw = function (t) {
    var x = this.x, W = this.c.width, H = this.c.height, cx = W / 2, cy = H / 2, d = this.d;
    var dt = Math.min(.05, Math.max(0, t - (this.last || t))); this.last = t;
    this.boost *= .94;
    var e = this.energy + this.boost;
    this.ang += dt * (.22 + e * .9);
    for (var k = 0; k < 3; k++) { col.a[k] += (colT.a[k] - col.a[k]) * .06; col.b[k] += (colT.b[k] - col.b[k]) * .06; }
    var A = col.a.map(Math.round).join(","), B = col.b.map(Math.round).join(",");
    var R = Math.min(W, H) * this.size;
    x.clearRect(0, 0, W, H);
    var gl = x.createRadialGradient(cx, cy, 0, cx, cy, R * 1.9);
    gl.addColorStop(0, "rgba(" + A + "," + (.22 + e * .25) + ")");
    gl.addColorStop(.45, "rgba(" + B + ",.07)");
    gl.addColorStop(1, "rgba(" + B + ",0)");
    x.fillStyle = gl; x.fillRect(0, 0, W, H);
    var ca = Math.cos(this.ang), sa = Math.sin(this.ang), ct = Math.cos(.38), st = Math.sin(.38), br = 1 + .03 * Math.sin(t * 1.4);
    for (var i = 0; i < this.n; i++) {
      var q = this.p[i];
      var x1 = q[0] * ca + q[2] * sa, z1 = -q[0] * sa + q[2] * ca;
      var y2 = q[1] * ct - z1 * st, z2 = q[1] * st + z1 * ct;
      var dd = (z2 + 1) / 2;
      var disp = 1 + e * .45 * (.5 + .5 * Math.sin(t * 7 + i * 1.7));
      var kk = (.8 + .2 * dd) * disp * br;
      var rad = (.9 + 2.3 * dd) * d * (1 + e * .6) * (R / 260 + .35);
      x.fillStyle = "rgba(" + (i % 5 === 0 ? B : A) + "," + (.16 + .84 * dd).toFixed(3) + ")";
      x.beginPath(); x.arc(cx + x1 * R * kk * .82, cy + y2 * R * kk * .82, rad, 0, 6.2832); x.fill();
    }
    x.strokeStyle = "rgba(" + A + ",.3)"; x.lineWidth = 1.2 * d;
    x.beginPath(); x.arc(cx, cy, R * .97, 0, 6.2832); x.stroke();
    var base = R * .11 * (1 + e * .7 + .05 * Math.sin(t * 3));
    for (var j = 4; j >= 1; j--) { x.fillStyle = "rgba(" + A + "," + (.1 * (5 - j)) + ")"; x.beginPath(); x.arc(cx, cy, base * (1 + j * .55), 0, 6.2832); x.fill(); }
    x.fillStyle = "rgba(255,255,255,.95)"; x.beginPath(); x.arc(cx, cy, base * .55, 0, 6.2832); x.fill();
  };

  var orbHero = new Orb($("#orbHero"), { n: 260, size: .3, energy: .1 });
  var orbPhone = new Orb($("#orbPhone"), { n: 150, size: .36, energy: .12, dpr: 2 });
  var orbPersona = new Orb($("#orbPersona"), { n: 260, size: .26, energy: .14 });

  // ---------------- kisilikler ----------------
  var curP = 0;
  function setPersona(i, quiet) {
    var p = DATA.personas[i], changed = i !== curP; curP = i;
    var root = document.documentElement.style;
    root.setProperty("--acc", p.acc); root.setProperty("--acc2", p.acc2); root.setProperty("--on-acc", p.on);
    colT.a = hex(p.acc); colT.b = hex(p.acc2);
    var nm = $("#pName");
    if (changed && !quiet && !reduce) { nm.classList.add("swap"); setTimeout(function () { nm.textContent = p.name; nm.classList.remove("swap"); }, 180); }
    else nm.textContent = p.name;
    $("#pTrait").textContent = t(p.trait[0], p.trait[1]);
    $("#pQuote").textContent = t(p.quote[0], p.quote[1]);
    $("#phName").textContent = p.name.toUpperCase();
    $$(".ptab").forEach(function (b) { b.setAttribute("aria-selected", String(+b.dataset.i === i)); });
    if (changed && !quiet) { orbPersona.boost = .5; orbHero.boost = .3; }
  }
  $$(".ptab").forEach(function (b) {
    b.addEventListener("click", function () {
      var i = +b.dataset.i, sc = $(".scene-persona");
      if (reduce) { setPersona(i); return; }
      var top = sc.getBoundingClientRect().top + window.scrollY, span = sc.offsetHeight - window.innerHeight;
      window.scrollTo({ top: top + span * ((i + .5) / 3), behavior: "smooth" });
    });
  });

  // ---------------- manifesto kelimeleri ----------------
  var words = [];
  function buildWords() {
    var el = $("#words"), txt = el.textContent.trim();
    el.innerHTML = txt.split(/\s+/).map(function (w) { return '<span class="w">' + w + "</span>"; }).join(" ");
    words = $$(".w", el);
  }

  // ---------------- sohbet ----------------
  var msgs = [], groupOf = [], talkStep = -1;
  function buildChat() {
    var chat = $("#chat"); chat.innerHTML = ""; msgs = []; groupOf = [];
    DATA.chat.forEach(function (g, gi) {
      g.forEach(function (m) {
        var d = document.createElement("div");
        d.className = "msg " + m[0]; d.innerHTML = t(m[1], m[2]);
        chat.appendChild(d); msgs.push(d); groupOf.push(gi);
      });
    });
  }

  // ---------------- tablolar ----------------
  function buildMatrix() {
    var sym = { y: '<span class="y" aria-label="' + t("tam", "full") + '">●</span>', h: '<span class="h" aria-label="' + t("Lyra hazırlar", "Lyra prepares") + '">◐</span>', n: '<span class="n" aria-label="' + t("yok", "no") + '">○</span>' };
    $("#matrix").innerHTML = DATA.matrix.map(function (r) {
      return "<tr><td>" + t(r[0][0], r[0][1]) + "</td><td>" + sym[r[1]] + "</td><td>" + sym[r[2]] + "</td><td>" + sym[r[3]] + "</td></tr>";
    }).join("");
  }
  function buildFaq() {
    $("#faq").innerHTML = DATA.faq.map(function (f, i) {
      return "<details" + (i === 0 ? " open" : "") + "><summary>" + t(f[0][0], f[0][1]) + "</summary><p>" + t(f[1][0], f[1][1]) + "</p></details>";
    }).join("");
  }

  // ---------------- paketler ----------------
  var PLANS = [
    { k: "free", n: ["Ücretsiz", "Free"], m: 0, tag: ["Merakla başla.", "Start curious."],
      f: [["Lite ve Vega modelleri", "Lite and Vega models"], ["Flash, Orta ve Yüksek efor", "Flash, Medium and High effort"], ["Oturum her 8 saatte yenilenir (~12 Vega mesajı)", "Session renews every 8 hours (~12 Vega messages)"], ["Günde 2 canlı sohbet · 30 bilgilik hafıza · 2 cihaz", "2 live chats a day · 30-item memory · 2 devices"]] },
    { k: "pro", n: ["Pro", "Pro"], m: 149, tag: ["Her gün yanında. Nova'yla daha derin düşünür.", "By your side every day. Thinks deeper with Nova."],
      f: [["Lite, Vega ve Nova", "Lite, Vega and Nova"], ["Flash'tan Hyper'a tüm eforlar", "All efforts from Flash to Hyper"], ["Oturum her 5 saatte yenilenir · ücretsizin 2,4 katı", "Session renews every 5 hours · 2.4× free"], ["Haftalık kullanım ücretsizin 3 katından fazla", "Weekly usage more than 3× free"], ["Günde 3 canlı sohbet · 60 bilgilik hafıza · 3 cihaz", "3 live chats a day · 60-item memory · 3 devices"]] },
    { k: "elit", n: ["Elit", "Elite"], m: 299, tag: ["Yoğun iş ve analiz. Lyra bilgisayarına da uzanır.", "Heavy work and analysis. Lyra reaches your computer too."],
      f: [["Lite, Vega ve Nova · Flash'tan Hyper'a", "Lite, Vega and Nova · Flash to Hyper"], ["Oturum her 4 saatte yenilenir · ücretsizin 4,4 katı", "Session renews every 4 hours · 4.4× free"], ["Haftalık kullanım ücretsizin 6,5 katı", "Weekly usage 6.5× free"], ["Telefondan bilgisayarına komut ver ya da yaz", "Command or type to your computer from your phone"], ["Günde 4 canlı sohbet · 100 bilgilik hafıza · 4 cihaz", "4 live chats a day · 100-item memory · 4 devices"]] },
    { k: "max", n: ["Max", "Max"], m: 499.99, tag: ["Orion ve Quantum açılır. En zor soruların cevabı burada.", "Orion and Quantum unlock. Answers to your hardest questions."],
      f: [["Dört model, Orion dahil · tüm eforlar, Quantum dahil", "All four models, including Orion · all efforts, including Quantum"], ["Oturum her 3 saatte yenilenir · ücretsizin 7 katı", "Session renews every 3 hours · 7× free"], ["Haftalık kullanım ücretsizin 11 katı", "Weekly usage 11× free"], ["Bilgisayar kontrolü: ekran, sistem raporu, uygulamalar, uyku, kapatma", "Computer control: screen, system report, apps, sleep, shut down"], ["Günde 6 canlı sohbet · 200 bilgilik hafıza · 4 cihaz", "6 live chats a day · 200-item memory · 4 devices"], ["Altın tema, orb ve sinematik açılış", "Gold theme, orb and cinematic intro"]] },
    { k: "ultra", n: ["Ultra", "Ultra"], m: 699.99, tag: ["Zirve. Lyra'nın her gücü, en geniş kullanımla.", "The summit. Every power of Lyra, with the biggest allowance."],
      f: [["Tüm modeller ve eforlar", "All models and efforts"], ["Oturum her 2 saatte yenilenir · ücretsizin 9 katı", "Session renews every 2 hours · 9× free"], ["Haftalık kullanım ücretsizin 15 katı", "Weekly usage 15× free"], ["Tam bilgisayar kontrolü, telefonundan", "Full computer control from your phone"], ["Yeni özelliklere herkesten önce erişim", "Early access to new features before anyone else"], ["Günde 10 canlı sohbet · 300 bilgilik hafıza · 5 cihaz · obsidyen ve şampanya kimlik", "10 live chats a day · 300-item memory · 5 devices · obsidian and champagne identity"]] }
  ];
  var period = "month";
  function money(v) {
    var loc = lang === "en" ? "en-GB" : "tr-TR";
    return v.toLocaleString(loc, { minimumFractionDigits: v % 1 ? 2 : 0, maximumFractionDigits: 2 }) + " TL";
  }
  function buildPlans() {
    var box = $("#plans"); if (!box) return;
    var esc = function (s) { return s.replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); };
    box.innerHTML = PLANS.map(function (p) {
      var price = p.m === 0 ? "0 TL" : money(period === "year" ? Math.round(p.m * 1000) / 100 : p.m);
      var per = p.m === 0 ? "" : '<span class="per">' + (period === "year" ? t(" / yıl", " / year") : t(" / ay", " / month")) + "</span>";
      var mo = p.m && period === "year" ? '<p class="pl-mo">' + t("Aylık ", "") + money(Math.round(p.m * 10 / 12 * 100) / 100) + t("'ye denk gelir", " a month") + "</p>" : "";
      return '<article class="plan plan-' + p.k + ' reveal in">' + (p.k === "ultra" ? '<span class="pl-badge">' + t("Zirve", "Summit") + "</span>" : "") +
        "<h3>" + t(p.n[0], p.n[1]) + '</h3><p class="pl-price">' + price + per + "</p>" + mo + '<p class="pl-tag">' + esc(t(p.tag[0], p.tag[1])) + "</p><ul>" +
        p.f.map(function (f) { var x = t(f[0], f[1]); return x.charAt(0) === "~" ? '<li class="soon">' + esc(x.slice(1)) + "</li>" : "<li>" + esc(x) + "</li>"; }).join("") + "</ul></article>";
    }).join("");
  }
  $$(".pl-seg button").forEach(function (b) {
    b.addEventListener("click", function () { period = b.dataset.period; $$(".pl-seg button").forEach(function (x) { x.setAttribute("aria-selected", String(x === b)); }); buildPlans(); });
  });
  var qt = $("#qrToggle");
  if (qt) qt.addEventListener("click", function (e) { e.preventDefault(); var q = $("#qrImg"); q.hidden = !q.hidden; });

  // ---------------- cihaz algilama ----------------
  var ua = navigator.userAgent || "";
  var isIOS = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
  var isAndroid = /Android/.test(ua);
  var isSamsung = /SAMSUNG|SM-[A-Z0-9]/i.test(ua);
  var plat = isIOS ? "iphone" : isAndroid ? (isSamsung ? "samsung" : "android") : "pc";

  function platformCta() {
    var main = $("#ctaMain"), alt = $("#ctaAlt"), lab = $("#ctaMainLabel"), meta = $("#ctaMainMeta");
    if (isIOS) {
      main.href = "app.html"; lab.textContent = t("iPhone'da aç", "Open on iPhone"); meta.textContent = t("Ücretsiz · Safari", "Free · Safari");
      alt.href = "#iphone"; alt.textContent = t("Nasıl kurulur?", "How to set up");
    } else if (isAndroid) {
      main.href = APK; lab.textContent = isSamsung ? t("Samsung için indir", "Download for Samsung") : t("Android için indir", "Download for Android");
      meta.textContent = relInfo ? relInfo.short : t("Ücretsiz · APK", "Free · APK");
      alt.href = "#indir"; alt.textContent = t("Kurulum adımları", "Install steps");
    } else {
      var mac = /Mac/.test(ua);
      main.href = mac ? "app.html" : "https://github.com/" + REPO + "/releases/download/masaustu/Lyra-Setup.exe";
      lab.textContent = mac ? t("Mac'te aç", "Open on Mac") : t("Windows için indir", "Download for Windows");
      meta.textContent = mac ? t("Web sürümü · kurulum gerekmez", "Web version · nothing to install") : t("Lyra Masaüstü · Ücretsiz", "Lyra Desktop · Free");
      alt.href = "#indir"; alt.textContent = t("Telefonuna indir", "Get it on your phone");
      alt.addEventListener("click", function () { selectPlat("pc"); }, { once: true });
    }
  }

  function selectPlat(p) {
    $$(".seg:not(.pl-seg) button").forEach(function (b) { b.setAttribute("aria-selected", String(b.dataset.plat === p)); });
    $$("[data-plat-panel]").forEach(function (panel) {
      var show = panel.getAttribute("data-plat-panel").split(" ").indexOf(p) >= 0;
      panel.hidden = !show;
      if (show) $$("[data-only]", panel).forEach(function (o) { o.hidden = o.getAttribute("data-only") !== p; });
    });
  }
  $$(".seg:not(.pl-seg) button").forEach(function (b) { b.addEventListener("click", function () { selectPlat(b.dataset.plat); }); });
  selectPlat(plat);
  if (location.hash === "#iphone") selectPlat("iphone");

  // ---------------- surum bilgisi ----------------
  var relInfo = null, relRaw = null;
  function renderRelease() {
    var meta = $("#relMeta"), notes = $("#relNotes"), foot = $("#footVer");
    if (!relRaw) {
      if (relRaw === false) {
        meta.textContent = t("Doğrudan indirme · Ücretsiz", "Direct download · Free");
        notes.innerHTML = '<p class="fine">' + t("Sürüm notları şu an alınamadı.", "Release notes are unavailable right now.") + "</p>";
      }
      return;
    }
    var r = relRaw, asset = (r.assets || []).filter(function (a) { return /\.apk$/i.test(a.name); })[0];
    var ver = (r.tag_name || "").replace(/^v/, "");
    var mb = asset ? (asset.size / 1048576).toFixed(1).replace(".", lang === "tr" ? "," : ".") + " MB" : "";
    var date = r.published_at ? new Date(r.published_at).toLocaleDateString(lang === "tr" ? "tr-TR" : "en-GB", { day: "numeric", month: "long", year: "numeric" }) : "";
    relInfo = { short: t("Sürüm ", "Version ") + ver + (mb ? " · " + mb : "") };
    meta.textContent = [t("Sürüm ", "Version ") + ver, mb, date].filter(Boolean).join(" · ");
    foot.textContent = t("Güncel sürüm ", "Latest version ") + ver;
    var lines = (r.body || "").split(/\r?\n/).map(function (s) { return s.trim(); }).filter(Boolean);
    var items = lines.filter(function (s) { return /^[-*•]/.test(s); }).map(function (s) { return s.replace(/^[-*•]\s*/, ""); });
    var head = lines.filter(function (s) { return !/^[-*•]/.test(s); })[0] || ("Lyra " + ver);
    var esc = function (s) { return s.replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); };
    notes.innerHTML = "<p><b>" + esc(head) + "</b></p>" + (items.length ? "<ul>" + items.map(function (s) { return "<li>" + esc(s) + "</li>"; }).join("") + "</ul>" : "");
    if (isAndroid) platformCta();
  }
  fetch("https://api.github.com/repos/" + REPO + "/releases/latest", { headers: { Accept: "application/vnd.github+json" } })
    .then(function (r) { if (!r.ok) throw 0; return r.json(); })
    .then(function (j) { relRaw = j; renderRelease(); })
    .catch(function () { relRaw = false; renderRelease(); });

  // ---------------- iletisim ----------------
  if (CONTACT_EMAIL) {
    $("#mailRow").hidden = false; $("#mail").textContent = CONTACT_EMAIL;
    $("#copyMail").addEventListener("click", function () {
      var b = this;
      var done = function () { b.textContent = t("Kopyalandı", "Copied"); setTimeout(function () { b.textContent = t("Kopyala", "Copy"); }, 1600); };
      if (navigator.clipboard) navigator.clipboard.writeText(CONTACT_EMAIL).then(done, function () {});
    });
  }

  // ---------------- kaydirma motoru ----------------
  var scenes = $$(".scene"), bar = $("#bar"), ticking = false;
  function prog(sc) {
    var r = sc.getBoundingClientRect(), span = sc.offsetHeight - window.innerHeight;
    return span <= 0 ? 0 : Math.min(1, Math.max(0, -r.top / span));
  }
  function onScroll() {
    ticking = false;
    bar.classList.toggle("solid", window.scrollY > 40);
    if (reduce) return;
    scenes.forEach(function (sc) {
      var p = prog(sc), name = sc.getAttribute("data-scene");
      sc.style.setProperty("--p", p.toFixed(4));
      if (name === "words") {
        var on = Math.floor(p * 1.25 * words.length);
        words.forEach(function (w, i) { w.classList.toggle("on", i < on); });
      } else if (name === "talk") {
        var n = msgs.length, step = Math.min(n, Math.floor(p * (n + 1.2)));
        if (step !== talkStep) {
          if (step > talkStep && step > 0) orbPhone.boost = .55;
          talkStep = step;
          msgs.forEach(function (m, i) { m.classList.toggle("on", i < step); });
          // yalnizca son grubun mesajlari gorunur, ekran sade kalir
          var g = step > 0 ? groupOf[step - 1] : 0;
          msgs.forEach(function (m, i) { if (groupOf[i] !== g) m.classList.remove("on"); });
          $$(".cap").forEach(function (c) { c.classList.toggle("on", +c.dataset.at === g); });
          $$(".progress i").forEach(function (d, i) { d.classList.toggle("on", i <= g); });
        }
      } else if (name === "persona") {
        var idx = Math.min(2, Math.floor(p * 3));
        if (idx !== curP) setPersona(idx);
      }
    });
  }
  window.addEventListener("scroll", function () { if (!ticking) { ticking = true; requestAnimationFrame(onScroll); } }, { passive: true });
  window.addEventListener("resize", onScroll);

  // gorunur olunca beliren bolumler
  if ("IntersectionObserver" in window && !reduce) {
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); } });
    }, { threshold: .15 });
    $$(".reveal").forEach(function (el) { io.observe(el); });
  } else $$(".reveal").forEach(function (el) { el.classList.add("in"); });

  applyLang();
  if (reduce) { msgs.forEach(function (m) { m.classList.add("on"); }); $$(".cap").forEach(function (c) { c.classList.add("on"); }); }
})();
