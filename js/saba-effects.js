/*!
 * مؤثرات تفاعلية — مجمع سبأ روكب للبنين
 * ملف واحد مستقل، لا يحتاج أي مكتبة، ولا يعدّل كودك.
 *
 * طريقة التركيب: ضع هذا الملف بجانب index.html ثم أضف قبيل </body> هذا السطر:
 *   <script src="saba-effects.js" defer></script>
 */
(function () {
  "use strict";

  if (window.__sabaFX) return;
  window.__sabaFX = true;

  var mq = window.matchMedia ? window.matchMedia.bind(window) : null;
  var reduce = !!(mq && mq("(prefers-reduced-motion: reduce)").matches);
  var fine = !!(mq && mq("(hover:hover) and (pointer:fine)").matches);

  function $(s, c) { return (c || document).querySelector(s); }
  function $$(s, c) { return Array.prototype.slice.call((c || document).querySelectorAll(s)); }
  var raf = window.requestAnimationFrame || function (f) { return setTimeout(f, 16); };
  var now = function () { return Date.now ? Date.now() : new Date().getTime(); };

  /* =========================================================
     1) التنسيقات
     ========================================================= */
  var CSS = [
    "html{scroll-behavior:smooth}",
    /* شريط تقدّم القراءة */
    "#sfx-bar{position:fixed;top:0;right:0;left:0;height:3px;z-index:9998;transform:scaleX(0);" +
      "transform-origin:right center;pointer-events:none;border-radius:0 0 4px 4px;" +
      "background:linear-gradient(270deg,var(--brand2,#ff9f1c),var(--brand,#1d3f9e));" +
      "box-shadow:0 0 14px rgba(29,63,158,.45);will-change:transform}",

    /* ظل الهيدر عند التمرير */
    "header{transition:box-shadow .3s ease}",
    "body.sfx-scrolled header{box-shadow:0 12px 34px -16px rgba(8,18,48,.45)}",

    /* رابط التنقل النشط */
    "nav a{position:relative;transition:background .25s ease,color .25s ease,transform .25s ease}",
    "nav a.sfx-active{background:var(--soft,#e6ecfb);color:var(--brand,#1d3f9e);font-weight:700}",
    "nav a.sfx-active::after{content:'';position:absolute;right:50%;left:50%;bottom:2px;height:3px;" +
      "border-radius:3px;background:linear-gradient(90deg,var(--brand,#1d3f9e),var(--brand2,#ff9f1c));" +
      "transform:translateX(50%);animation:sfx-dot .45s ease forwards}",
    "@keyframes sfx-dot{to{right:10px;left:10px}}",

    /* الكشف عند التمرير (حركة) */
    ".sfx-r{opacity:0;transform:translate3d(0,26px,0);" +
      "transition:opacity .75s cubic-bezier(.2,.7,.3,1),transform .75s cubic-bezier(.2,.7,.3,1)}",
    ".sfx-r.sfx-in{opacity:1;transform:none}",
    /* بطاقات: تلاشي فقط حتى لا يتعارض مع ميلانها ثلاثي الأبعاد */
    ".sfx-f{opacity:0;transition:opacity .65s ease}",
    ".sfx-f.sfx-in{opacity:1}",

    /* خط متدرّج تحت عناوين الأقسام */
    "section>h2{position:relative}",
    "section>h2::after{content:'';display:block;width:58px;height:3px;margin-top:8px;border-radius:3px;" +
      "background:linear-gradient(90deg,var(--brand,#1d3f9e),var(--brand2,#ff9f1c));" +
      "transform:scaleX(0);transform-origin:right center;transition:transform .85s .1s cubic-bezier(.2,.7,.3,1)}",
    "section>h2.sfx-in::after{transform:scaleX(1)}",

    /* توهّج يتبع المؤشر داخل البطاقات */
    ".sfx-card{position:relative;isolation:isolate}",
    ".sfx-card>.sfx-glow{position:absolute;inset:0;border-radius:inherit;pointer-events:none;opacity:0;" +
      "transition:opacity .4s ease;z-index:0;" +
      "background:radial-gradient(240px circle at var(--sfx-x,50%) var(--sfx-y,50%),rgba(125,162,255,.30),transparent 62%)}",
    ".sfx-card:hover>.sfx-glow{opacity:1}",

    /* رقّة الضغط (ripple) */
    ".sfx-rip-host{position:relative;overflow:hidden}",
    ".sfx-rip{position:absolute;border-radius:50%;pointer-events:none;background:currentColor;opacity:.32;" +
      "transform:scale(0);animation:sfx-ripple .65s ease-out forwards}",
    "@keyframes sfx-ripple{to{transform:scale(2.8);opacity:0}}",

    /* نبضة عند الإرسال الناجح */
    "@keyframes sfx-pop{0%{transform:scale(1)}45%{transform:scale(1.045)}100%{transform:scale(1)}}",
    ".sfx-pop{animation:sfx-pop .5s ease}",

    /* كانفاس الجزيئات داخل الواجهة الرئيسية */
    ".sfx-hero-canvas{position:absolute;inset:0;z-index:0;pointer-events:none;opacity:.85}",
    ".hero>.wrap{position:relative;z-index:1}",

    /* دخول الشرائح والجداول المُدرجة لاحقاً */
    "@keyframes sfx-chip{from{opacity:0;transform:translateY(10px) scale(.96)}to{opacity:1;transform:none}}",
    ".sfx-chip{animation:sfx-chip .45s cubic-bezier(.2,.7,.3,1) both}",

    /* زر العودة للأعلى */
    "#sfx-top{position:fixed;left:14px;bottom:16px;width:48px;height:48px;padding:0;border:0;z-index:9997;" +
      "border-radius:50%;cursor:pointer;display:grid;place-items:center;color:var(--brand,#1d3f9e);" +
      "background:var(--card,#fff);box-shadow:0 10px 26px -10px rgba(10,22,54,.55);" +
      "opacity:0;transform:translateY(14px) scale(.9);pointer-events:none;" +
      "transition:opacity .3s ease,transform .3s ease}",
    "#sfx-top.is-on{opacity:1;transform:none;pointer-events:auto}",
    "#sfx-top:active{transform:scale(.94)}",
    "#sfx-top svg{position:absolute;inset:0;width:100%;height:100%;transform:rotate(-90deg)}",
    "#sfx-top svg circle{fill:none;stroke-width:2.5}",
    "#sfx-top .sfx-ring{stroke:var(--brand2,#ff9f1c);stroke-linecap:round;transition:stroke-dashoffset .15s linear}",
    "#sfx-top .sfx-track{stroke:var(--line,#dde3f2)}",
    "#sfx-top .sfx-arw{position:relative;font-size:20px;line-height:1}",

    /* كانفاس الاحتفال */
    "#sfx-conf{position:fixed;inset:0;width:100%;height:100%;z-index:9996;pointer-events:none}",

    /* تقليل الحركة */
    "@media (prefers-reduced-motion:reduce){" +
      ".sfx-r,.sfx-f{opacity:1!important;transform:none!important;transition:none!important}" +
      "section>h2::after{transform:scaleX(1)!important;transition:none!important}" +
      ".sfx-hero-canvas{display:none}" +
      "nav a.sfx-active::after{animation:none}" +
      "}"
  ].join("\n");

  var st = document.createElement("style");
  st.id = "saba-fx-css";
  st.appendChild(document.createTextNode(CSS));
  (document.head || document.documentElement).appendChild(st);

  /* =========================================================
     2) شريط التقدم + ظل الهيدر + زر العودة للأعلى
     ========================================================= */
  var bar = document.createElement("div");
  bar.id = "sfx-bar";
  document.body.appendChild(bar);

  var topBtn = document.createElement("button");
  topBtn.id = "sfx-top";
  topBtn.type = "button";
  topBtn.setAttribute("aria-label", "العودة إلى أعلى الصفحة");
  topBtn.innerHTML =
    '<svg viewBox="0 0 48 48" aria-hidden="true">' +
    '<circle class="sfx-track" cx="24" cy="24" r="21"></circle>' +
    '<circle class="sfx-ring" cx="24" cy="24" r="21" stroke-dasharray="132" stroke-dashoffset="132"></circle>' +
    "</svg><span class=\"sfx-arw\">↑</span>";
  document.body.appendChild(topBtn);
  var ring = topBtn.querySelector(".sfx-ring");
  var track = topBtn.querySelector(".sfx-track");
  track.setAttribute("stroke-dasharray", "132");

  topBtn.addEventListener("click", function () {
    window.scrollTo({ top: 0, behavior: reduce ? "auto" : "smooth" });
  });

  /* =========================================================
     3) الكشف عند التمرير + عدّادات الأرقام
     ========================================================= */
  var REVEAL = "section>h2,section>.sub,.about-text,#schedule .tw,#register>.card,.rvw-sum,.rvw-form,.news-item";
  var FADE = ".card,.stat,.quick a,.stage";
  var io = null;

  function markReveal() {
    if (reduce || !("IntersectionObserver" in window)) return;
    $$(REVEAL).forEach(function (el) {
      if (el.dataset.sfxR) return;
      el.dataset.sfxR = "1";
      el.classList.add("sfx-r");
      io.observe(el);
    });
    $$(FADE).forEach(function (el) {
      if (el.dataset.sfxF) return;
      el.dataset.sfxF = "1";
      el.classList.add("sfx-f");
      io.observe(el);
    });
  }

  if ("IntersectionObserver" in window) {
    io = new IntersectionObserver(
      function (entries) {
        entries.forEach(function (e) {
          if (!e.isIntersecting) return;
          var el = e.target;
          io.unobserve(el);
          var sibs = el.parentNode ? Array.prototype.indexOf.call(el.parentNode.children, el) : 0;
          el.style.transitionDelay = Math.min(sibs, 6) * 55 + "ms";
          el.classList.add("sfx-in");
          if (el.classList.contains("sfx-r") && el.tagName === "H2") el.classList.add("sfx-in");
        });
      },
      { rootMargin: "0px 0px -8% 0px", threshold: 0.12 }
    );
    markReveal();
    /* أمان: إن لم يعمل الرصد لأي سبب، أظهر كل شيء بعد لحظات */
    setTimeout(function () {
      $$(".sfx-r:not(.sfx-in),.sfx-f:not(.sfx-in)").forEach(function (el) {
        var r = el.getBoundingClientRect();
        if (r.top < window.innerHeight) el.classList.add("sfx-in");
      });
    }, 1200);
  }

  /* عدّاد الأرقام في شريط الإحصاءات */
  function countUp() {
    if (reduce) return;
    $$(".stats .stat b").forEach(function (b) {
      var raw = (b.textContent || "").trim();
      if (!/^\d{1,4}$/.test(raw)) return;
      if (b.dataset.sfxCount) return;
      b.dataset.sfxCount = "1";
      var target = parseInt(raw, 10), t0 = 0, dur = 1100 + Math.min(target, 40) * 20;
      function step(t) {
        if (!t0) t0 = t;
        var p = Math.min(1, (t - t0) / dur);
        var eased = 1 - Math.pow(1 - p, 3);
        b.textContent = String(Math.round(target * eased));
        if (p < 1) raf(step);
        else b.textContent = String(target);
      }
      b.textContent = "0";
      setTimeout(function () { raf(step); }, 260);
    });
  }

  /* =========================================================
     4) رصد الأقسام (Scrollspy)
     ========================================================= */
  var sections = $$("section[id]");
  var links = $$('nav a[href^="#"]');
  var activeId = "";

  function spy() {
    if (!sections.length) return;
    var probe = (window.pageYOffset || document.documentElement.scrollTop) + window.innerHeight * 0.32;
    var current = "";
    for (var i = 0; i < sections.length; i++) {
      if (sections[i].offsetTop <= probe) current = sections[i].id;
    }
    if (current === activeId) return;
    activeId = current;
    links.forEach(function (a) {
      var on = a.getAttribute("href") === "#" + current;
      a.classList.toggle("sfx-active", on);
      if (on) a.setAttribute("aria-current", "true");
      else a.removeAttribute("aria-current");
    });
  }

  /* =========================================================
     5) السحب والتمرير (مُجمَّع في إطار واحد)
     ========================================================= */
  var ticking = false, hero = $(".hero");

  function frame() {
    ticking = false;
    var y = window.pageYOffset || document.documentElement.scrollTop || 0;
    var max = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    var p = Math.min(1, y / max);

    bar.style.transform = "scaleX(" + p.toFixed(4) + ")";
    document.body.classList.toggle("sfx-scrolled", y > 10);
    topBtn.classList.toggle("is-on", y > 520);
    ring.setAttribute("stroke-dashoffset", String(132 - 132 * p));

    /* بارالاكس خفيف لخلفية الواجهة */
    if (hero && !reduce && fine) {
      var off = Math.min(y, 900) * 0.06;
      hero.style.backgroundPosition = "center " + (70 + off) + "%";
    }
    spy();
  }

  function onScroll() {
    if (ticking) return;
    ticking = true;
    raf(frame);
  }
  window.addEventListener("scroll", onScroll, { passive: true });
  window.addEventListener("resize", onScroll, { passive: true });
  frame();

  /* =========================================================
     6) توهّج البطاقات + الأزرار المغناطيسية
     ========================================================= */
  if (fine && !reduce) {
    $$(".card").forEach(function (card) {
      if (card.dataset.sfxGlow) return;
      card.dataset.sfxGlow = "1";
      card.classList.add("sfx-card");
      var g = document.createElement("span");
      g.className = "sfx-glow";
      g.setAttribute("aria-hidden", "true");
      card.insertBefore(g, card.firstChild);

      card.addEventListener(
        "pointermove",
        function (ev) {
          var r = card.getBoundingClientRect();
          card.style.setProperty("--sfx-x", (ev.clientX - r.left) + "px");
          card.style.setProperty("--sfx-y", (ev.clientY - r.top) + "px");
        },
        { passive: true }
      );
    });

    $$(".btn,.cta,.fab").forEach(function (b) {
      if (b.dataset.sfxMag) return;
      b.dataset.sfxMag = "1";
      b.addEventListener(
        "pointermove",
        function (ev) {
          var r = b.getBoundingClientRect();
          var dx = (ev.clientX - (r.left + r.width / 2)) / r.width;
          var dy = (ev.clientY - (r.top + r.height / 2)) / r.height;
          b.style.transform = "translate(" + (dx * 4).toFixed(2) + "px," + (dy * 3).toFixed(2) + "px)";
        },
        { passive: true }
      );
      b.addEventListener("pointerleave", function () {
        b.style.transform = "";
      });
    });
  }

  /* =========================================================
     7) رقّة الضغط (Ripple)
     ========================================================= */
  document.addEventListener(
    "pointerdown",
    function (ev) {
      var t = ev.target && ev.target.closest ? ev.target.closest(".btn,.cta,.quick a,nav a,.fab") : null;
      if (!t || reduce) return;
      var r = t.getBoundingClientRect();
      var d = Math.max(r.width, r.height);
      var s = document.createElement("span");
      s.className = "sfx-rip";
      s.style.width = s.style.height = d + "px";
      s.style.left = ev.clientX - r.left - d / 2 + "px";
      s.style.top = ev.clientY - r.top - d / 2 + "px";
      if (getComputedStyle(t).position === "static") t.classList.add("sfx-rip-host");
      t.appendChild(s);
      setTimeout(function () { s.remove(); }, 700);
    },
    { passive: true }
  );

  /* =========================================================
     8) جزيئات تفاعلية في الواجهة الرئيسية
     ========================================================= */
  (function heroParticles() {
    if (!hero || reduce) return;
    if (window.innerWidth < 520) return; /* توفير للأجهزة الصغيرة */

    var cv = document.createElement("canvas");
    cv.className = "sfx-hero-canvas";
    cv.setAttribute("aria-hidden", "true");
    hero.insertBefore(cv, hero.firstChild);
    var ctx = cv.getContext("2d");
    if (!ctx) return;

    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    var W = 0, H = 0, pts = [], alive = true, mouse = { x: -9999, y: -9999 };

    function size() {
      W = hero.offsetWidth;
      H = hero.offsetHeight;
      cv.width = Math.round(W * dpr);
      cv.height = Math.round(H * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      var n = Math.max(26, Math.min(64, Math.round((W * H) / 30000)));
      pts = [];
      for (var i = 0; i < n; i++) {
        pts.push({
          x: Math.random() * W,
          y: Math.random() * H,
          vx: (Math.random() - 0.5) * 0.26,
          vy: (Math.random() - 0.5) * 0.26,
          r: Math.random() * 1.7 + 0.9
        });
      }
    }

    function draw() {
      if (!alive) return;
      ctx.clearRect(0, 0, W, H);
      for (var i = 0; i < pts.length; i++) {
        var p = pts[i];
        p.x += p.vx;
        p.y += p.vy;
        if (p.x < 0 || p.x > W) p.vx *= -1;
        if (p.y < 0 || p.y > H) p.vy *= -1;

        var dxm = p.x - mouse.x, dym = p.y - mouse.y;
        var dm = Math.sqrt(dxm * dxm + dym * dym);
        if (dm < 130 && dm > 0.1) {
          p.x += (dxm / dm) * 0.55;
          p.y += (dym / dm) * 0.55;
        }

        for (var j = i + 1; j < pts.length; j++) {
          var q = pts[j];
          var dx = p.x - q.x, dy = p.y - q.y;
          var d = Math.sqrt(dx * dx + dy * dy);
          if (d < 112) {
            ctx.strokeStyle = "rgba(160,190,255," + (0.30 * (1 - d / 112)).toFixed(3) + ")";
            ctx.lineWidth = 0.7;
            ctx.beginPath();
            ctx.moveTo(p.x, p.y);
            ctx.lineTo(q.x, q.y);
            ctx.stroke();
          }
        }
        ctx.beginPath();
        ctx.fillStyle = "rgba(226,236,255,.85)";
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fill();
      }
      raf(draw);
    }

    hero.addEventListener(
      "pointermove",
      function (e) {
        var r = hero.getBoundingClientRect();
        mouse.x = e.clientX - r.left;
        mouse.y = e.clientY - r.top;
      },
      { passive: true }
    );
    hero.addEventListener("pointerleave", function () {
      mouse.x = -9999;
      mouse.y = -9999;
    });

    size();
    raf(draw);
    window.addEventListener("resize", function () { setTimeout(size, 180); }, { passive: true });

    if ("IntersectionObserver" in window) {
      new IntersectionObserver(function (es) {
        es.forEach(function (e) {
          if (e.isIntersecting && !alive) { alive = true; raf(draw); }
          else if (!e.isIntersecting) alive = false;
        });
      }).observe(hero);
    }
    document.addEventListener("visibilitychange", function () {
      if (document.hidden) alive = false;
      else if (!alive) { alive = true; raf(draw); }
    });
  })();

  /* =========================================================
     9) احتفال بنجاح الإرسال (تسجيل / تقييم)
     ========================================================= */
  var confCv = null;

  function confetti(x, y, count) {
    if (reduce) return;
    var cvw = document.createElement("canvas");
    cvw.id = "sfx-conf";
    document.body.appendChild(cvw);
    var c = cvw.getContext("2d");
    if (!c) { cvw.remove(); return; }
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    cvw.width = window.innerWidth * dpr;
    cvw.height = window.innerHeight * dpr;
    c.setTransform(dpr, 0, 0, dpr, 0, 0);

    var colors = ["#1d3f9e", "#ff9f1c", "#7da2ff", "#ffd166", "#2ec4b6"];
    var parts = [], W = window.innerWidth, H = window.innerHeight;
    for (var i = 0; i < (count || 70); i++) {
      var a = Math.random() * Math.PI * 2;
      var sp = 3 + Math.random() * 7;
      parts.push({
        x: x, y: y,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp - 3,
        w: 4 + Math.random() * 6,
        h: 7 + Math.random() * 8,
        rot: Math.random() * Math.PI,
        vr: (Math.random() - 0.5) * 0.3,
        col: colors[(Math.random() * colors.length) | 0],
        life: 1
      });
    }

    var t0 = now();
    function loop() {
      var el = now() - t0;
      c.clearRect(0, 0, W, H);
      for (var i = 0; i < parts.length; i++) {
        var p = parts[i];
        p.vy += 0.16;
        p.vx *= 0.995;
        p.x += p.vx;
        p.y += p.vy;
        p.rot += p.vr;
        p.life = Math.max(0, 1 - el / 1700);
        c.save();
        c.globalAlpha = p.life;
        c.translate(p.x, p.y);
        c.rotate(p.rot);
        c.fillStyle = p.col;
        c.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
        c.restore();
      }
      if (el < 1800) raf(loop);
      else cvw.remove();
    }
    confCv = cvw;
    raf(loop);
  }

  function celebrate(el) {
    var r = el ? el.getBoundingClientRect() : null;
    var x = r ? r.left + r.width / 2 : window.innerWidth / 2;
    var y = r ? r.top + r.height / 2 : window.innerHeight / 2;
    confetti(x, y, r ? 70 : 90);
    if (el && el.classList) {
      el.classList.add("sfx-pop");
      setTimeout(function () { el.classList.remove("sfx-pop"); }, 600);
    }
  }

  var OK = /تم|نجح|شكر|وصل|أرسل|استلم|سجل|بنجاح|جزاك|جميل/;
  var BAD = /خطأ|يرجى|فشل|لم |تعذر|أدخل|صلاحية|غير صحيح/;

  function watchResult(node) {
    if (!node) return;
    var last = "";
    var mo = new MutationObserver(function () {
      var txt = (node.textContent || "").trim();
      if (!txt || txt === last) return;
      last = txt;
      if (OK.test(txt) && !BAD.test(txt)) {
        var target = node.closest(".card") || node;
        setTimeout(function () { celebrate(target); }, 120);
      }
    });
    mo.observe(node, { childList: true, characterData: true, subtree: true });
  }

  watchResult($("#fm"));      /* رسالة نموذج التسجيل */
  watchResult($("#rv-msg"));  /* رسالة التقييم */

  /* =========================================================
     10) حركة دخول للعناصر المُدرجة لاحقاً (كتب/اختبارات/تقييمات/مسار)
     ========================================================= */
  function animateNew(root) {
    if (reduce || !root) return;
    var kids = root.children;
    for (var i = 0; i < Math.min(kids.length, 24); i++) {
      var k = kids[i];
      if (k.dataset.sfxChip) continue;
      k.dataset.sfxChip = "1";
      k.style.animationDelay = i * 40 + "ms";
      k.classList.add("sfx-chip");
    }
  }

  ["#g-mid", "#g-sec", "#tracks", "#plist", "#ex-g", "#ex-list", "#path", "#rv-list", "#news .grid"].forEach(function (sel) {
    var host = $(sel);
    if (!host) return;
    animateNew(host);
    new MutationObserver(function () { animateNew(host); }).observe(host, { childList: true });
  });

  /* لوحة الكتب: انزلاقة للبطاقة عند الفتح */
  var panel = $("#panel");
  if (panel && !reduce) {
    new MutationObserver(function () {
      if (panel.style.display === "none") return;
      panel.animate &&
        panel.animate(
          [{ opacity: 0.35, transform: "translateY(14px)" }, { opacity: 1, transform: "none" }],
          { duration: 420, easing: "cubic-bezier(.2,.7,.3,1)" }
        );
    }).observe(panel, { attributes: true, attributeFilter: ["style", "class"] });
  }

  countUp();
  /* بعد بناء محتوى JS الديناميكي، أعد محاولة العدّ */
  setTimeout(countUp, 1500);
})();
