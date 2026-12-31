/* 홀로그램 인트로 (처음 접속했을 때 한 번)
   홀로그램 조립 → 원형 HUD → 스테이터스 4개 → 역량 게이지 → 클릭 대기 → 홀로그램이 메인 자리로 이동
   - 실행 여부는 index.html <head>의 짧은 스크립트가 정하고, html에 intro-on 클래스를 붙입니다.
   - 홀로그램은 hologram.js의 캔버스를 그대로 씁니다. (새로 만들지 않으므로 회전이 끊기지 않음)
   - PROJECTS 숫자는 projects.js의 작품 목록에서 자동으로 셉니다. */
(function () {
  "use strict";

  var root = document.documentElement;
  if (!root.classList.contains("intro-on")) return;

  var holo = window.PJH_HOLO;
  if (!holo || typeof PROJECTS === "undefined") { root.classList.remove("intro-on"); return; }
  root.setAttribute("data-intro-ready", "");

  /* ---------- 스테이터스 내용: 수치와 도구는 여기서 바꿉니다 (level은 0~100) ---------- */
  var STATUS = [
    { id: "3d", title: "3D", level: 40, tools: ["Maya (Modeling / Rigging)"] },
    { id: "animation", title: "ANIMATION", level: 40, tools: ["Maya (3D Animation)", "AI Animation"] },
    { id: "motion-graphics", title: "MOTION GRAPHICS", level: 35, tools: ["Illustrator", "After Effects", "AI"] },
    { id: "digital-compositing", title: "DIGITAL COMPOSITING", level: 20, tools: ["Nuke", "Maya (Lighting)", "Photoshop"] }
  ];

  var REACH = holo.reach;
  var reduce = holo.reduce;

  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function out(t) { t = clamp(t, 0, 1); return 1 - Math.pow(1 - t, 3); }
  function inOut(t) { t = clamp(t, 0, 1); return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; }
  function count(id) { return PROJECTS.filter(function (p) { return p.category === id; }).length; }

  /* ---------- 화면 만들기 ---------- */
  var intro = document.createElement("div");
  intro.className = "intro";
  intro.setAttribute("role", "dialog");
  intro.setAttribute("aria-label", "인트로");
  intro.innerHTML =
    '<div class="intro-bg"></div>' +
    '<div class="intro-stage">' +
      '<svg class="intro-lines" aria-hidden="true">' +
        STATUS.map(function () { return '<path pathLength="1"/><circle r="2.2"/>'; }).join("") +
      "</svg>" +
      STATUS.map(function (s) {
        return '<section class="intro-panel" aria-label="' + s.title + '">' +
          '<div class="intro-panel-bg"></div>' +
          '<svg class="intro-frame" aria-hidden="true"><path class="edge" pathLength="1"/><path class="edge" pathLength="1"/><path class="corner"/></svg>' +
          '<div class="intro-head"><h2 class="intro-title">' + s.title + "</h2></div>" +
          '<div class="intro-skill">' +
            '<div class="intro-row"><p class="intro-key">SKILL LEVEL</p>' +
              '<div class="intro-percent" aria-hidden="true"><i></i><i>0</i><i>%</i></div></div>' +
            '<div class="intro-gauge" role="meter" aria-label="SKILL LEVEL" aria-valuemin="0" aria-valuemax="100" aria-valuenow="' + s.level + '"><span></span></div>' +
          "</div>" +
          '<div class="intro-info">' +
            '<div><p class="intro-key">TOOLS</p><ul class="intro-tools">' +
              s.tools.map(function (t) { return "<li>" + t + "</li>"; }).join("") + "</ul></div>" +
            '<div><p class="intro-key">PROJECTS</p><p class="intro-count">' + count(s.id) + "</p></div>" +
          "</div>" +
        "</section>";
      }).join("") +
      '<button class="intro-enter" type="button" aria-label="CLICK TO ENTER"><span class="intro-cta"><span>CLICK TO ENTER</span></span></button>' +
    "</div>" +
    '<button class="intro-skip" type="button">SKIP INTRO</button>';
  document.body.appendChild(intro);

  function $(sel, el) { return (el || intro).querySelector(sel); }
  var stage = $(".intro-stage"), bg = $(".intro-bg"), svg = $(".intro-lines");
  var enterBtn = $(".intro-enter"), cta = $(".intro-cta"), skipBtn = $(".intro-skip");
  var links = svg.querySelectorAll("path"), dots = svg.querySelectorAll("circle");
  var panels = Array.prototype.map.call(intro.querySelectorAll(".intro-panel"), function (el, i) {
    var info = el.querySelectorAll(".intro-info > div"), digits = el.querySelectorAll(".intro-percent i");
    return {
      el: el, data: STATUS[i], shown: -1,
      fill: $(".intro-panel-bg", el), frame: $(".intro-frame", el), edges: el.querySelectorAll(".edge"), corner: $(".corner", el),
      head: $(".intro-head", el), skill: $(".intro-skill", el), gauge: $(".intro-gauge span", el),
      tens: digits[0], ones: digits[1], tools: info[0], projects: info[1]
    };
  });

  /* ---------- 배치: 패널 사이 빈 공간에 맞춰 홀로그램 크기와 연결선을 계산 ---------- */
  var home = { x: 0, y: 0, r: 100 };

  function layout() {
    var s = stage.getBoundingClientRect();
    var b = panels.map(function (p) {
      var q = p.el.getBoundingClientRect();
      return { l: q.left - s.left, t: q.top - s.top, r: q.right - s.left, b: q.bottom - s.top, w: q.width, h: q.height };
    });
    var gapW = b[1].l - b[0].r;
    var stacked = gapW < 160;  // 모바일: 위 두 칸 / 홀로그램 / 아래 두 칸
    var ctaH = cta.offsetHeight;
    var reach, i;

    home.x = s.width / 2;
    if (stacked) {
      var top = Math.max(b[0].b, b[1].b), end = Math.min(b[2].t, b[3].t);
      reach = Math.min((end - top - ctaH - 14) / 2, s.width * 0.4, 190);
      home.y = top + (end - top - ctaH) / 2;
    } else {
      reach = Math.min((gapW - 88) / 2, (s.height - 76 - ctaH) / 2, 262);
      home.y = Math.max((b[0].t + b[2].b) / 2 - ctaH * 0.35, reach + 24);
    }
    reach = Math.max(reach, 56);
    home.r = reach / REACH;

    var d = Math.round(home.r * 1.3 * 2);
    enterBtn.style.width = enterBtn.style.height = d + "px";
    enterBtn.style.transform = "translate(" + (home.x - d / 2) + "px," + (home.y - d / 2) + "px)";

    // 연결선이 CLICK TO ENTER 글자를 지나지 않도록, 폭이 좁으면 바깥쪽으로 돌려서 연결
    var wide = home.x - cta.offsetWidth / 2 - (b[2].l + b[2].w / 2) > 12;

    for (i = 0; i < 4; i++) {
      var q = b[i], left = i % 2 === 0, upper = i < 2;
      var sx = left ? -1 : 1, sy = upper ? -1 : 1;
      var ang = stacked && wide ? 0.95 : 0.6;
      var px = home.x + sx * Math.cos(ang) * home.r * 1.31, py = home.y + sy * Math.sin(ang) * home.r * 1.31;
      var ex, ey, mx, my, lx, ly;
      if (stacked) {
        ex = left ? q.l + q.w * (wide ? 0.5 : 0.14) : q.r - q.w * (wide ? 0.5 : 0.14);
        ey = upper ? q.b : q.t;
        lx = ex - q.l; ly = upper ? q.h : 0;
        mx = ex; my = upper ? Math.max(ey + 4, py - Math.abs(px - ex)) : Math.min(ey - 4, py + Math.abs(px - ex));
      } else {
        ex = left ? q.r : q.l;
        ey = q.t + q.h * (upper ? 0.62 : 0.38);
        lx = left ? q.w : 0; ly = ey - q.t;
        my = ey; mx = px + sx * Math.min(Math.abs(py - ey), Math.abs(px - ex) - 10);
      }
      links[i].setAttribute("d", "M" + [px, py].map(fix) + "L" + [mx, my].map(fix) + "L" + [ex, ey].map(fix));
      dots[i].setAttribute("cx", fix(px));
      dots[i].setAttribute("cy", fix(py));

      // 프레임은 연결선이 닿은 곳에서 양쪽으로 그려짐
      var w = q.w, h = q.h, A, B;
      if (stacked) {
        var oy = h - ly;
        A = [[lx, ly], [0, ly], [0, oy], [lx, oy]];
        B = [[lx, ly], [w, ly], [w, oy], [lx, oy]];
      } else {
        var ox = w - lx;
        A = [[lx, ly], [lx, 0], [ox, 0], [ox, ly]];
        B = [[lx, ly], [lx, h], [ox, h], [ox, ly]];
      }
      panels[i].edges[0].setAttribute("d", poly(A));
      panels[i].edges[1].setAttribute("d", poly(B));
      var c = 12;
      panels[i].corner.setAttribute("d",
        poly([[0, c], [0, 0], [c, 0]]) + poly([[w - c, 0], [w, 0], [w, c]]) +
        poly([[w, h - c], [w, h], [w - c, h]]) + poly([[c, h], [0, h], [0, h - c]]));
    }

    holo.resize(Math.max(home.r, holo.target().r));
    if (!leaving) holo.place(home.x, home.y, home.r);
  }
  function fix(n) { return Math.round(n * 10) / 10; }
  function poly(pts) { return "M" + pts.map(function (p) { return fix(p[0]) + " " + fix(p[1]); }).join("L"); }

  /* ---------- 등장 타임라인 (초) ---------- */
  var FORMED = 1.5, DONE = 4.6;
  var t = 0, last = 0, done = false;
  var leaving = false, u = 0, fadeOnly = false;

  function show(el, k, dy) {
    el.style.opacity = k;
    if (!reduce) el.style.transform = k < 1 ? "translateY(" + ((1 - k) * (dy || 8)).toFixed(1) + "px)" : "none";
  }

  function setPercent(p, v) {
    if (v === p.shown) return;
    p.shown = v;
    p.tens.textContent = v >= 10 ? Math.floor(v / 10) : "";
    p.ones.textContent = v % 10;
  }

  function timeline() {
    holo.build(t);                                        // 0~1.5초: 홀로그램 조립
    if (t >= FORMED) intro.classList.add("is-formed");    // 이때부터 클릭 가능

    panels.forEach(function (p, i) {
      var s = 1.5 + i * 0.2;                              // 1.5~2.5초: 연결선 → 프레임 → 제목
      links[i].style.strokeDashoffset = 1 - out((t - s) / 0.3);
      dots[i].style.opacity = out((t - s) / 0.15);
      var f = out((t - s - 0.18) / 0.35);
      p.edges[0].style.strokeDashoffset = p.edges[1].style.strokeDashoffset = 1 - f;
      p.corner.style.opacity = out((t - s - 0.4) / 0.2);
      p.fill.style.opacity = out((t - s - 0.3) / 0.35);
      show(p.head, out((t - s - 0.32) / 0.3));
      show(p.skill, out((t - s - 0.42) / 0.3));

      var g = inOut((t - 2.5) / 1);                       // 2.5~3.5초: 0% → 설정값
      setPercent(p, Math.round(p.data.level * g));
      p.gauge.style.transform = "scaleX(" + (p.data.level / 100 * g).toFixed(4) + ")";

      show(p.tools, out((t - 3.5 - i * 0.06) / 0.35));    // 3.5초~: TOOLS → PROJECTS
      show(p.projects, out((t - 3.72 - i * 0.06) / 0.35));
    });

    cta.style.opacity = out((t - 4.15) / 0.4);            // CLICK TO ENTER
    if (t >= DONE) { done = true; holo.build(null); }
  }

  /* ---------- 클릭 후 전환 (초) ---------- */
  var from = null;

  function transition() {
    if (fadeOnly) {
      intro.style.opacity = 1 - out(u / 0.3);
      if (u >= 0.3) finish();
      return;
    }
    // 1) 홀로그램이 살짝 밝아졌다가 돌아옴
    holo.flash(u < 0.2 ? out(u / 0.2) : 1 - clamp((u - 0.2) / 0.6, 0, 1));
    // 2) 스테이터스 → 3) 연결선이 사라짐
    panels.forEach(function (p, i) {
      p.el.style.opacity = 1 - out((u - 0.08 - i * 0.04) / 0.28);
      links[i].style.strokeDashoffset = Math.max(parseFloat(from.dash[i]), out((u - 0.24 - i * 0.03) / 0.26));
      dots[i].style.opacity = Math.min(from.dot[i], 1 - out((u - 0.4) / 0.15));
    });
    cta.style.opacity = from.cta * (1 - out(u / 0.2));
    skipBtn.style.opacity = 1 - out(u / 0.2);
    // 4) 같은 홀로그램이 메인 화면 자리로 이동하면서 크기가 맞춰짐
    var k = inOut((u - 0.25) / 0.95), to = holo.target(), s = stage.getBoundingClientRect();
    holo.place(home.x + (to.x - s.left - home.x) * k, home.y + (to.y - s.top - home.y) * k, home.r + (to.r - home.r) * k);
    bg.style.opacity = 1 - clamp((u - 0.45) / 0.35, 0, 1);
    if (u >= 1.22) finish();
  }

  function leave(skip) {
    if (leaving) return;
    if (!skip && t < FORMED) return;
    leaving = true;
    fadeOnly = skip;
    if (t < DONE) holo.build(null);
    from = {
      dash: Array.prototype.map.call(links, function (l) { return l.style.strokeDashoffset || 1; }),
      dot: Array.prototype.map.call(dots, function (d) { return parseFloat(d.style.opacity) || 0; }),
      cta: parseFloat(cta.style.opacity) || 0
    };

    // 스크롤바가 생겨도 인트로 배치가 밀리지 않도록 폭을 고정한 뒤 메인 화면을 켬
    intro.style.width = intro.clientWidth + "px";
    intro.style.right = "auto";
    intro.classList.add("is-leaving");
    window.scrollTo(0, 0);
    root.classList.add(skip ? "intro-skipped" : "intro-leave");
    root.classList.remove("intro-on");
    window.dispatchEvent(new Event("resize"));  // 타이틀 크기를 스크롤바가 생긴 폭에 맞춤

    document.removeEventListener("keydown", onKey);
    window.removeEventListener("resize", onResize);
    if (skip) holo.end();  // 바로 메인 자리로 (hologram.js가 계속 그림)
    if (skip) { var t0 = performance.now(); (function f(n) { u = Math.max(0, (n - t0) / 1000); transition(); if (intro.parentNode) requestAnimationFrame(f); })(t0); }
  }

  function finish() {
    if (!intro.parentNode) return;
    if (!fadeOnly) holo.end();
    intro.parentNode.removeChild(intro);
  }

  function frame(now) {
    var dt = last ? clamp((now - last) / 1000, 0, 0.1) : 0;
    last = now;
    if (leaving) { u += dt; transition(); }
    else if (!done) { t += dt; timeline(); }
  }

  /* ---------- 입력: 클릭 · 터치 · 키보드 ---------- */
  enterBtn.addEventListener("click", function () { leave(false); });
  skipBtn.addEventListener("click", function () { leave(true); });

  function onKey(e) {
    if (e.key === "Escape") leave(true);
    else if ((e.key === "Enter" || e.key === " ") && e.target !== skipBtn && e.target !== enterBtn) { e.preventDefault(); leave(false); }
  }
  document.addEventListener("keydown", onKey);

  intro.addEventListener("pointermove", function (e) {
    if (leaving || e.pointerType === "touch") return;
    var over = enterBtn.contains(e.target) ? 1 : 0;
    var w = window.innerWidth / 2, h = window.innerHeight / 2;
    holo.pointer(reduce ? 0 : clamp((e.clientX - w) / w, -1, 1), reduce ? 0 : clamp((e.clientY - h) / h, -1, 1), over);
  });
  intro.addEventListener("pointerleave", function () { if (!leaving) holo.pointer(0, 0, 0); });
  enterBtn.addEventListener("focus", function () { holo.pointer(0, 0, enterBtn.matches(":focus-visible") ? 1 : 0); });
  enterBtn.addEventListener("blur", function () { holo.pointer(0, 0, 0); });

  function onResize() { if (!leaving) layout(); }
  window.addEventListener("resize", onResize);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(onResize);

  /* ---------- 시작 ---------- */
  holo.begin(stage, frame);
  layout();
  timeline();
})();
