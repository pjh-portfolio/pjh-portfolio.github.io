/* 홀로그램 인트로 (처음 접속했을 때 한 번)
   와이어프레임 형성 → 원형 HUD 게이지 → 작품 썸네일이 홀로그램으로 흡수되며 게이지 충전
   → 홀로그램 활성화 → 스테이터스 4개 → 역량 게이지 → 클릭 대기
   → (클릭) 홀로그램이 화면 밖까지 확장되며 소멸 → 어두운 화면 → PORTFOLIO → 오른쪽 홀로그램 재형성 → 나머지 요소
   - 실행 여부는 index.html <head>의 짧은 스크립트가 정하고, html에 intro-on 클래스를 붙입니다.
   - 홀로그램은 hologram.js가 그립니다.
   - 썸네일과 PROJECTS 숫자는 projects.js의 작품 목록에서 자동으로 가져옵니다. (작품을 추가·삭제하면 그대로 반영) */
(function () {
  "use strict";

  var root = document.documentElement;
  if (!root.classList.contains("intro-on")) return;

  var holo = window.PJH_HOLO;
  if (!holo || typeof PROJECTS === "undefined") { root.classList.remove("intro-on", "intro-lock"); return; }
  root.setAttribute("data-intro-ready", "");

  /* ---------- 스테이터스 내용: 수치와 도구는 여기서 바꿉니다 (level은 0~100) ---------- */
  var STATUS = [
    { id: "3d", title: "3D", level: 40, tools: ["Maya (Modeling / Rigging)"] },
    { id: "animation", title: "ANIMATION", level: 40, tools: ["Maya (3D Animation)", "AI Animation"] },
    { id: "motion-graphics", title: "MOTION GRAPHICS", level: 35, tools: ["Illustrator", "After Effects", "AI"] },
    { id: "digital-compositing", title: "DIGITAL COMPOSITING", level: 20, tools: ["Nuke", "Maya (Lighting)", "Photoshop"] }
  ];

  /* ---------- 시간 (초): 속도를 바꾸려면 여기만 고치면 됩니다 ---------- */
  var WIRE = 0.8;                         // 와이어프레임 형성
  var HUD = 0.75, HUD_DUR = 0.5;          // 원형 HUD 게이지 형성 시작, 걸리는 시간
  var CARDS = 1.15;                       // 첫 썸네일 등장
  var CARD_LIFE = 1.15, CARD_SPREAD = 1.1; // 썸네일 하나가 흡수되기까지, 첫 썸네일과 마지막 썸네일의 시간차
  var WAIT = 3;                           // 썸네일 로딩을 기다려 주는 최대 시간 (넘으면 그 썸네일은 빼고 진행)
  var ACTIVE = 0.65, PANEL = 0.2;         // 충전 완료 후: 회전형 HUD로 전환되는 시간, 첫 스테이터스 시작 시각
  var STEP = 0.17, PACE = 1.45;           // 스테이터스 사이의 시간차, 스테이터스 등장 속도 배율
  var CTA = 2.1, DONE = 2.65;             // (스테이터스 시작 기준) CLICK TO ENTER 등장, 등장 완료
  var REACT = 0.15, FLY = 0.7;            // 클릭 반응, 홀로그램이 화면 밖으로 모두 나가는 시각
  var DARK = 0.2;                         // 어두운 화면
  var TITLE = 0.5, REFORM = 0.8, REST = 0.35;  // PORTFOLIO, 오른쪽 홀로그램, 나머지 요소

  var REACH = holo.reach;
  var reduce = holo.reduce;

  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function out(t) { t = clamp(t, 0, 1); return 1 - Math.pow(1 - t, 3); }
  function expo(t) { t = clamp(t, 0, 1); return t === 1 ? 1 : 1 - Math.pow(2, -10 * t); }
  function back(t) { t = clamp(t, 0, 1) - 1; return 1 + 2.3 * t * t * t + 1.3 * t * t; }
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
        STATUS.map(function () { return '<g><path class="wire" pathLength="1"/><path class="glint" pathLength="1"/><circle r="2.6"/></g>'; }).join("") +
      "</svg>" +
      STATUS.map(function (s) {
        return '<section class="intro-panel" aria-label="' + s.title + '">' +
          '<div class="intro-panel-bg"></div>' +
          '<svg class="intro-frame" aria-hidden="true"><path class="edge" pathLength="1"/><path class="edge" pathLength="1"/><path class="corner"/></svg>' +
          '<h2 class="intro-title">' + s.title + "</h2>" +
          '<div class="intro-row"><p class="intro-key">SKILL LEVEL</p>' +
            '<div class="intro-percent" aria-hidden="true"><i></i><i>0</i><i>%</i></div></div>' +
          '<div class="intro-gauge" role="meter" aria-label="SKILL LEVEL" aria-valuemin="0" aria-valuemax="100" aria-valuenow="' + s.level + '"><b></b><span></span></div>' +
          '<div class="intro-info">' +
            '<div><p class="intro-key">TOOLS</p><ul class="intro-tools">' +
              s.tools.map(function (t) { return "<li>" + t + "</li>"; }).join("") + "</ul></div>" +
            '<div class="intro-projects"><p class="intro-key">PROJECTS</p><p class="intro-count">' + count(s.id) + "</p></div>" +
          "</div>" +
        "</section>";
      }).join("") +
      '<button class="intro-enter" type="button" aria-label="CLICK TO ENTER"><span class="intro-cta"><span>CLICK TO ENTER</span></span></button>' +
    "</div>" +
    '<button class="intro-skip" type="button">SKIP INTRO</button>';
  document.body.appendChild(intro);

  function $(sel, el) { return (el || intro).querySelector(sel); }
  function all(sel, el) { return Array.prototype.slice.call((el || intro).querySelectorAll(sel)); }
  var stage = $(".intro-stage"), bg = $(".intro-bg"), svg = $(".intro-lines");
  var enterBtn = $(".intro-enter"), cta = $(".intro-cta"), skipBtn = $(".intro-skip");
  var links = all("g", svg).map(function (g) { return { g: g, wire: $(".wire", g), glint: $(".glint", g), dot: $("circle", g) }; });
  var panels = all(".intro-panel").map(function (el, i) {
    var digits = all(".intro-percent i", el);
    return {
      el: el, data: STATUS[i], shown: -1, side: i % 2 ? 1 : -1, row: i < 2 ? -1 : 1,
      fill: $(".intro-panel-bg", el), edges: all(".edge", el), corner: $(".corner", el),
      title: $(".intro-title", el), label: $(".intro-row .intro-key", el), percent: $(".intro-percent", el),
      track: $(".intro-gauge", el), gauge: $(".intro-gauge span", el), glow: $(".intro-gauge b", el),
      tens: digits[0], ones: digits[1],
      info: [$(".intro-info .intro-key", el)].concat(all(".intro-tools li", el)), projects: $(".intro-projects", el)
    };
  });

  /* ---------- 배치: 패널과 겹치지 않는 가장 큰 원을 구해 홀로그램 크기와 연결선을 정함 ---------- */
  var home = { x: 0, y: 0, r: 100 }, view = { w: 0, h: 0 }, leaving = false;

  function layout() {
    var W = stage.clientWidth, H = stage.clientHeight;
    view.w = W; view.h = Math.min(H, intro.clientHeight);
    var b = panels.map(function (p) {
      var e = p.el;
      return { l: e.offsetLeft, t: e.offsetTop, r: e.offsetLeft + e.offsetWidth, b: e.offsetTop + e.offsetHeight, w: e.offsetWidth, h: e.offsetHeight };
    });
    var gapW = b[1].l - b[0].r;
    var stacked = gapW < 160;  // 모바일: 위 두 칸 / 홀로그램 / 아래 두 칸
    var ctaH = cta.offsetHeight;
    var css = getComputedStyle(intro);  // 크기 비율은 intro.css의 --scale, --holo에서 정함
    var scale = parseFloat(css.getPropertyValue("--scale")) || 1, holoScale = parseFloat(css.getPropertyValue("--holo")) || 1;
    var reach, i, n;

    // 중심에서 가장 가까운 패널 모서리까지의 거리
    function room(x, y) {
      return Math.min.apply(null, b.map(function (q) {
        return Math.hypot(Math.max(q.l - x, 0, x - q.r), Math.max(q.t - y, 0, y - q.b));
      }));
    }

    home.x = W / 2;
    if (stacked) {
      var top = Math.max(b[0].b, b[1].b), end = Math.min(b[2].t, b[3].t);
      reach = Math.min((end - top - ctaH - 10) / 2, W * 0.49, 250);
      home.y = top + (end - top - ctaH) / 2;
    } else {
      var mid = (b[0].b + b[2].t) / 2;
      reach = Math.min((H - ctaH - 16) / 2, Math.max(393, W * 0.205)) * scale;
      for (n = 0; n < 4; n++) {
        home.y = clamp(mid - ctaH * 0.3, reach + 6, H - reach - ctaH - 6);
        reach = Math.min(reach, room(home.x, home.y) - 12);
      }
    }
    reach = Math.max(reach * holoScale / scale, 56);
    home.r = reach / REACH;

    var d = Math.round(home.r * 1.3 * 2);
    enterBtn.style.width = enterBtn.style.height = d + "px";
    enterBtn.style.transform = "translate(" + (home.x - d / 2) + "px," + (home.y - d / 2) + "px)";

    // 연결선이 CLICK TO ENTER 글자를 지나지 않도록, 폭이 좁으면 바깥쪽으로 돌려서 연결
    var wide = home.x - cta.offsetWidth / 2 - (b[2].l + b[2].w / 2) > 12;
    var rr = home.r * 1.31;

    for (i = 0; i < 4; i++) {
      var q = b[i], left = i % 2 === 0, upper = i < 2;
      var sx = left ? -1 : 1, sy = upper ? -1 : 1;
      var px, py, ex, ey, mx, my, lx, ly;
      // 세로로 긴 화면에서는 패널의 위·아래 변에 연결
      var vert = stacked || home.x - rr * 0.51 < b[0].r + 26;
      if (vert) {
        var ang = wide || !stacked ? 0.95 : 0.6;
        px = home.x + sx * Math.cos(ang) * rr; py = home.y + sy * Math.sin(ang) * rr;
        ex = left ? q.l + q.w * (wide || !stacked ? 0.5 : 0.1) : q.r - q.w * (wide || !stacked ? 0.5 : 0.1);
        ey = upper ? q.b : q.t;
        lx = ex - q.l; ly = upper ? q.h : 0;
        mx = ex; my = upper ? Math.max(ey + 4, py - Math.abs(px - ex)) : Math.min(ey - 4, py + Math.abs(px - ex));
      } else {
        ex = left ? q.r : q.l;
        ey = q.t + q.h * (upper ? 0.52 : 0.4);
        lx = left ? q.w : 0; ly = ey - q.t;
        // 원 위의 점에서 사선으로 나와 패널까지 수평으로 이어짐
        var sin = clamp((Math.abs(ey - home.y) - Math.min(34, rr * 0.12)) / rr, 0.1, 0.86);
        py = home.y + sy * sin * rr;
        px = home.x + sx * Math.sqrt(1 - sin * sin) * rr;
        my = ey; mx = px + sx * Math.min(Math.abs(py - ey), Math.max(0, Math.abs(px - ex) - 10));
      }
      var path = "M" + [px, py].map(fix) + "L" + [mx, my].map(fix) + "L" + [ex, ey].map(fix);
      links[i].wire.setAttribute("d", path);
      links[i].glint.setAttribute("d", path);
      links[i].dot.setAttribute("cx", fix(px));
      links[i].dot.setAttribute("cy", fix(py));
      panels[i].lx = lx; panels[i].ly = ly;
      panels[i].dx = q.l + q.w / 2 - home.x; panels[i].dy = q.t + q.h / 2 - home.y;
      panels[i].el.style.transformOrigin = fix(lx) + "px " + fix(ly) + "px";

      // 프레임은 연결선이 닿은 곳에서 양쪽으로 그려짐
      var w = q.w, h = q.h, A, B;
      if (vert) {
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
      var c = Math.round(w * 0.042);
      panels[i].corner.setAttribute("d",
        poly([[0, c], [0, 0], [c, 0]]) + poly([[w - c, 0], [w, 0], [w, c]]) +
        poly([[w, h - c], [w, h], [w - c, h]]) + poly([[c, h], [0, h], [0, h - c]]));
    }
    svg.style.transformOrigin = fix(home.x) + "px " + fix(home.y) + "px";
    if (!leaving) holo.place(home.x, home.y, home.r);
  }
  function fix(n) { return Math.round(n * 10) / 10; }
  function poly(pts) { return "M" + pts.map(function (p) { return fix(p[0]) + " " + fix(p[1]); }).join("L"); }

  /* ---------- 작품 썸네일: projects.js에 있는 이미지를 그대로 불러옴 ---------- */
  var ready = [], pending = 0, flying = [], launched = 0, absorbed = 0;
  var clock = 0, waited = 0, dropped = false, full = -1;   // full: 충전이 끝난 뒤 흐른 시간 (-1이면 아직)

  function base() {  // 16:9 썸네일의 표시 폭
    return Math.min(view.w <= 900 ? Math.max(view.w * 0.4, 130) : clamp(view.w * 0.17, 180, 360), view.h * 0.37);
  }

  PROJECTS.forEach(function (p, order) {
    if (!p.thumbnail) return;
    pending++;
    var img = new Image(), settled = false;
    function fail() { if (!settled) { settled = true; pending--; } }
    function ok(source, w, h) {
      if (settled) return;
      settled = true;
      pending--;
      if (leaving || dropped) return;
      ready.push({ source: source, ratio: w / h, order: order });
      ready.sort(function (a, b) { return a.order - b.order; });  // 작품 목록 순서대로 출발
    }
    img.onerror = fail;
    img.onload = function () {
      var w = img.naturalWidth, h = img.naturalHeight;
      if (!w || !h) return fail();
      // 화면에 보일 크기로 미리 줄여 두면 큰 이미지도 끊기지 않음 (원본 파일과 비율은 그대로)
      if (window.createImageBitmap) {
        var bw = Math.min(w, Math.round(720 * Math.min(1, w / h)));
        createImageBitmap(img, { resizeWidth: bw, resizeHeight: Math.round(bw * h / w), resizeQuality: "high" })
          .then(function (bmp) { ok(bmp, w, h); }, function () { ok(img, w, h); });
      } else ok(img, w, h);
    };
    img.src = p.thumbnail;
  });

  function launch(item) {
    var i = launched++;
    var w = base() * Math.sqrt(item.ratio / (16 / 9)), h = w / item.ratio;
    var el = document.createElement("div"), cv = document.createElement("canvas"), dpr = Math.min(window.devicePixelRatio || 1, 2);
    el.className = "intro-card";
    el.setAttribute("aria-hidden", "true");
    el.style.width = w + "px";
    el.style.height = h + "px";
    cv.width = Math.round(w * dpr);
    cv.height = Math.round(h * dpr);
    var c2 = cv.getContext("2d");
    c2.imageSmoothingQuality = "high";
    c2.drawImage(item.source, 0, 0, cv.width, cv.height);
    if (item.source.close) item.source.close();
    el.appendChild(cv);
    stage.appendChild(el);
    // 출발 방향은 황금각으로 돌려 이웃한 썸네일끼리 멀리 떨어지게 하고, 속도와 휘는 방향도 서로 다르게 함
    flying.push({
      el: el, w: w, h: h, t: 0, inside: false,
      ang: -2.55 + i * 2.39996, life: CARD_LIFE * (0.94 + ((i * 7) % 5) * 0.03),
      bend: (i % 2 ? 1 : -1) * (0.75 + ((i * 3) % 4) * 0.12), roll: ((i * 5) % 7 - 3) * 1.6
    });
  }

  function move(c, dt) {
    c.t += dt;
    var k = clamp(c.t / c.life, 0, 1);
    if (k >= 1) {
      stage.removeChild(c.el);
      absorbed++;
      holo.absorb();
      return false;
    }
    // 천천히 들어와 잠시 떠 있다가(알아볼 수 있는 구간) 점점 빨라지며 빨려 들어감
    var enter = out(k / 0.42), suck = Math.pow(clamp((k - 0.4) / 0.6, 0, 1), 2.3), near = 1 - suck;
    var cos = Math.cos(c.ang), sin = Math.sin(c.ang), x, y, scale, op, rx = 0, ry = 0, rz = 0;
    if (reduce) {
      // 모션 감소: 멀리 날아오지 않고, 가까운 자리에서 조금만 다가가며 흐려짐
      var r0 = 0.72 - 0.2 * k;
      x = cos * (view.w / 2 - c.w * 0.5) * r0; y = sin * (view.h / 2 - c.h * 0.5) * r0;
      scale = 0.9 - 0.2 * k;
      op = Math.min(out(k / 0.25), 1 - inOut((k - 0.6) / 0.4));
    } else {
      // 화면 가장자리 바깥 → 안쪽. 가까워질수록 휘어지며 안으로 감김
      var a = c.ang + c.bend * Math.pow(suck, 0.8);
      var r = (1.28 - 0.42 * enter - 0.1 * k) * near;
      // 떠 있는 구간(r = 0.82)에서 썸네일 전체가 화면 안에 들어오도록
      x = Math.cos(a) * (view.w - c.w - 32) / 1.64 * r;
      y = Math.sin(a) * (view.h - c.h - 32) / 1.64 * r;
      scale = (1.18 - 0.18 * enter) * (0.05 + 0.95 * Math.pow(near, 0.85));
      op = out(k / 0.2);
      ry = -cos * (20 + 42 * suck) * (1.5 - 0.5 * enter);
      rx = sin * (14 + 40 * suck) * (1.5 - 0.5 * enter);
      rz = c.roll * (1.4 - enter) + c.bend * 46 * suck;
      // 와이어프레임 안으로 들어가면 선 뒤로 넘어가면서 빛으로 바뀌어 사라짐
      var wire = home.r * 0.6, d = Math.hypot(x, y);
      if (!c.inside && suck > 0 && d < wire) { c.inside = true; c.el.classList.add("is-inside"); }
      if (d < wire) op *= clamp(d / wire * 1.5, 0, 1);
      c.el.style.setProperty("--tint", (0.8 * Math.pow(suck, 1.2)).toFixed(3));
    }
    c.el.style.opacity = op.toFixed(3);
    c.el.style.transform = "translate3d(" + (home.x + x - c.w / 2).toFixed(1) + "px," + (home.y + y - c.h / 2).toFixed(1) + "px,0) perspective(900px) rotateX(" + rx.toFixed(1) + "deg) rotateY(" + ry.toFixed(1) + "deg) rotateZ(" + rz.toFixed(1) + "deg) scale(" + scale.toFixed(4) + ")";
    return true;
  }

  // 썸네일이 하나 흡수될 때마다 게이지 목표가 (흡수된 수 / 실제로 쓸 수 있는 썸네일 수)만큼 올라감
  function collect(dt) {
    if (full >= 0) {
      // 충전 완료: 홀로그램이 밝아지고, 게이지가 회전하는 HUD로 이어짐
      full += dt;
      holo.fill(1, 1 - inOut(full / ACTIVE));
      var fl = out(full / 0.14) * (1 - inOut((full - 0.14) / 0.7));
      if (full < 1) holo.fly(holo.cam, fl * (reduce ? 0.4 : 0.75), Math.sin(clamp(full / 0.95, 0, 1) * Math.PI) * (reduce ? 0.1 : 0.45), 1);
      else holo.fly(holo.cam, 0, 0, 1);
      if (full >= ACTIVE) intro.classList.add("is-formed");  // 이때부터 클릭 가능
      return;
    }
    if (t < CARDS) return;
    var total = launched + ready.length + (dropped ? 0 : pending);
    var gap = Math.min(0.16, CARD_SPREAD / Math.max(1, total - 1));
    if (clock >= launched * gap && !ready.length && pending && !dropped) {
      waited += dt;                       // 다음 썸네일이 아직 로딩 중: 날아가던 것들은 계속 움직임
      if (waited > WAIT) dropped = true;  // 더 기다리지 않고, 준비된 썸네일만으로 계산
    } else clock += dt;
    if (ready.length && clock >= launched * gap) launch(ready.shift());
    flying = flying.filter(function (c) { return move(c, dt); });

    total = launched + ready.length + (dropped ? 0 : pending);
    var level = holo.fill(total ? absorbed / total : 1, 1);
    if (absorbed === total && level > 0.97) full = 0;
  }

  /* ---------- 등장 ---------- */
  var t = 0, last = 0, done = false, doneAt = 0;
  var u = 0;
  var mouse = { x: 0, y: 0, cx: 0, cy: 0 };  // 스테이터스가 마우스에 따라 조금 움직이는 정도

  // 홀로그램 쪽에서 바깥으로 미끄러지며 나타남
  function show(el, k, dx, dy) {
    el.style.opacity = k;
    if (!reduce) el.style.transform = k < 1 ? "translate(" + ((1 - k) * (dx || 0)).toFixed(1) + "px," + ((1 - k) * (dy || 0)).toFixed(1) + "px)" : "none";
  }

  function setPercent(p, v) {
    if (v === p.shown) return;
    p.shown = v;
    p.tens.textContent = v >= 10 ? Math.floor(v / 10) : "";
    p.ones.textContent = v % 10;
  }

  function timeline() {
    // 와이어프레임만 먼저 → 원형 HUD
    var w = t / WIRE * 1.2, h = 0.6 + (t - HUD) / HUD_DUR * 0.9;
    holo.build(w < 1.2 ? w : null, h < 1.5 ? h : null);

    // 스테이터스는 게이지가 완전히 채워진 뒤에 시작
    var after = full < 0 ? -1 : (full - PANEL) * PACE;
    panels.forEach(function (p, i) {
      var s = after - i * STEP, L = links[i];
      // 연결선이 빠르게 뻗어 나감
      L.dot.style.opacity = out(s / 0.1);
      L.wire.style.strokeDashoffset = 1 - expo(s / 0.3);
      // 외곽 프레임이 그려지면서 패널이 바깥쪽으로 펼쳐짐
      var f = inOut((s - 0.12) / 0.4), e = back((s - 0.12) / 0.55);
      p.edges[0].style.strokeDashoffset = p.edges[1].style.strokeDashoffset = 1 - f;
      p.corner.style.opacity = out((s - 0.4) / 0.2);
      p.open = reduce ? 1 : s < 0.12 ? 0.4 : 0.4 + 0.6 * e;
      // 배경은 켜질 때 한 번 밝았다가 안정됨
      p.fill.style.opacity = out((s - 0.2) / 0.2) * (1 - 0.45 * out((s - 0.45) / 0.6));
      // 제목: 가려진 상태에서 드러남
      var k = expo((s - 0.36) / 0.5);
      p.title.style.opacity = k > 0 ? 1 : 0;
      p.title.style.clipPath = k < 1 ? "inset(-10% " + ((1 - k) * 100).toFixed(1) + "% -10% 0)" : "none";
      show(p.label, out((s - 0.5) / 0.3), -p.side * 14);
      show(p.percent, out((s - 0.5) / 0.25), 0, 14);
      p.track.style.opacity = out((s - 0.52) / 0.25);

      // 0% → 설정값, 게이지가 차오르는 동안 파랗게 빛남
      var g = out((s - 0.62) / 0.95), v = p.data.level / 100 * g;
      setPercent(p, Math.round(p.data.level * g));
      p.gauge.style.transform = "scaleX(" + v.toFixed(4) + ")";
      p.glow.style.transform = "scaleX(" + v.toFixed(4) + ")";
      p.glow.style.opacity = g <= 0 ? 0 : 0.3 + 0.7 * Math.pow(1 - clamp((s - 1.2) / 0.7, 0, 1), 1.5);

      // TOOLS → 도구 이름 하나씩 → PROJECTS
      p.info.forEach(function (el, n) { show(el, out((s - 1.0 - n * 0.09) / 0.3), -p.side * 16); });
      show(p.projects, out((s - 1.22) / 0.35), 0, 14);
    });

    show(cta.firstChild, out((after - CTA) / 0.5), 0, 12);    // CLICK TO ENTER
    if (after >= DONE) { done = true; doneAt = t; }
  }

  // 대기 중에도 계속: 스테이터스가 마우스에 반응하고, 연결선의 밝기가 차례로 흐름
  function idle(dt) {
    var f = 1 - Math.exp(-dt * 5), m = Math.min(8, home.r * 0.03);
    mouse.cx += (mouse.x - mouse.cx) * f;
    mouse.cy += (mouse.y - mouse.cy) * f;
    var move = "translate3d(" + (-mouse.cx * m).toFixed(2) + "px," + (-mouse.cy * m).toFixed(2) + "px,0)";
    svg.style.transform = move;
    panels.forEach(function (p, i) {
      p.el.style.transform = move + (p.open === 1 ? "" : " scale(" + p.open.toFixed(4) + ")");
      if (!reduce) {
        var x = !done ? -1 : ((t - doneAt) - i * 0.4) % 4.2 / 0.9;
        links[i].glint.style.strokeDashoffset = x > 0 && x < 1 ? 0.3 - inOut(x) * 1.3 : 0.31;
        p.corner.style.strokeWidth = x > 0.8 && x < 1.9 ? 1.8 + 1.4 * Math.sin((x - 0.8) / 1.1 * Math.PI) : 1.8;
      }
    });
    if (!reduce && done) cta.firstChild.style.opacity = 0.82 + 0.18 * Math.cos((t - doneAt) * 1.75);
  }

  /* ---------- 클릭 후: 홀로그램 확장 → 소멸 ---------- */
  var ctaFrom = 0, spread = 0, backdrop = document.createElement("div");

  function transition() {
    // 1) 반응: 밝아지고 HUD가 빨라지면서 살짝 움츠러듦 → 2) 카메라가 홀로그램 안으로 들어감
    var k = clamp((u - REACT) / (FLY - REACT), 0, 1), e = Math.pow(k, 1.7);
    var pull = out(u / REACT);
    var flash = out(u / 0.12) * (1 - 0.55 * clamp((u - 0.3) / 0.3, 0, 1));
    if (reduce) {
      // 모션 감소: 화면을 뚫고 나가지 않고, 조금 커지면서 서서히 사라짐
      holo.fly(holo.cam / (1 + 0.7 * inOut(k)), flash * 0.6, pull * 0.25, 1 - inOut((k - 0.15) / 0.85));
    } else {
      holo.fly(holo.cam + 0.32 * pull - e * (holo.cam + 1.25), flash, pull, 1 - inOut((k - 0.8) / 0.2));
    }

    // 스테이터스는 각자 화면 바깥쪽으로 밀려나고, 연결선도 함께 벌어짐
    var q = Math.pow(clamp((u - REACT * 0.7) / (FLY - REACT - 0.05), 0, 1), 2);
    panels.forEach(function (p) {
      var len = Math.hypot(p.dx, p.dy) || 1, d = (reduce ? 24 : spread) * q;
      p.el.style.transform = "translate3d(" + (p.dx / len * d).toFixed(1) + "px," + (p.dy / len * d).toFixed(1) + "px,0) scale(" + ((p.open || 1) + (reduce ? 0 : q * 0.55)).toFixed(4) + ")";
      p.el.style.opacity = 1 - (reduce ? inOut(k) : clamp((q - 0.12) / 0.6, 0, 1));
    });
    svg.style.transform = "scale(" + (1 + (reduce ? 0.05 : 1.7) * q).toFixed(4) + ")";
    svg.style.opacity = 1 - clamp(k / 0.6, 0, 1);
    cta.style.opacity = ctaFrom * (1 - out(u / 0.2));
    skipBtn.style.opacity = 1 - out(u / 0.2);

    if (u >= FLY) reveal();
  }

  /* ---------- 메인 화면: PORTFOLIO → 오른쪽 홀로그램 → 나머지 ---------- */
  function animate(sel, from, delay, dur, easing) {
    all(sel, document).forEach(function (el, i) {
      if (!el.animate) return;
      var a = { opacity: 0 }, b = { opacity: 1 };
      if (!reduce && from) { a.transform = from; b.transform = "none"; }
      el.animate([a, b], {
        delay: (typeof delay === "function" ? delay(i) : delay) * 1000, duration: dur * 1000,
        easing: easing || "cubic-bezier(0.16, 1, 0.3, 1)", fill: "backwards"
      });
    });
  }

  function reveal() {
    var title = DARK, form = title + TITLE, rest = form + REFORM - 0.1;
    remove();
    backdrop.className = "intro-back";  // 완성될 때까지 화면 전체에 같은 배경을 깔아 둠
    document.body.appendChild(backdrop);
    root.classList.add("intro-leave", "intro-form");
    root.classList.remove("intro-on", "intro-lock");
    window.dispatchEvent(new Event("resize"));  // 어두운 화면인 동안 타이틀 크기를 최종 폭에 맞춤
    ["wheel", "touchmove", "keydown"].forEach(function (n) { document.addEventListener(n, hold, { passive: false }); });

    // 1) PORTFOLIO: 글자마다 아래에서 올라오며 마스크 안에서 드러남
    all(".hero-title .ch > span", document).forEach(function (el, i) {
      if (!el.animate) return;
      el.animate(reduce ? [{ opacity: 0 }, { opacity: 1 }] : [
        { opacity: 0, transform: "translateY(0.62em)", clipPath: "inset(-5% -10% 62% -10%)" },
        { opacity: 1, offset: 0.35 },
        { opacity: 1, transform: "none", clipPath: "inset(-5% -10% -5% -10%)" }
      ], { delay: (title + i * 0.016) * 1000, duration: (TITLE - 0.13) * 1000, easing: "cubic-bezier(0.16, 1, 0.3, 1)", fill: "backwards" });
    });
    // 2) 오른쪽 홀로그램: 메인 자리에서 처음부터 다시 형성
    holo.end(form, REFORM);
    // 3) 나머지
    animate(".site-header .site-name", "translateY(-10px)", rest, REST);
    animate(".hero-kicker", "translateY(12px)", rest + 0.06, REST);
    animate(".hero-bottom", "translateY(14px)", rest + 0.12, REST);
    animate(".site-header .site-label, .marquee, .works-section", "", rest + 0.18, REST, "ease");
    window.setTimeout(unlock, (rest + 0.18 + REST) * 1000);
  }

  // 메인 화면이 완성될 때까지는 스크롤을 막음
  function hold(e) {
    if (e.type !== "keydown" || /^(Arrow|Page|Home|End| )/.test(e.key)) e.preventDefault();
  }

  function unlock() {
    root.classList.remove("intro-lock", "intro-form");
    ["wheel", "touchmove", "keydown"].forEach(function (n) { document.removeEventListener(n, hold, { passive: false }); });
    if (backdrop.parentNode) backdrop.parentNode.removeChild(backdrop);
  }

  function remove() {
    document.removeEventListener("keydown", onKey);
    window.removeEventListener("resize", onResize);
    if (intro.parentNode && !intro.classList.contains("is-skipped")) intro.parentNode.removeChild(intro);
  }

  function enter() {
    if (leaving || !intro.classList.contains("is-formed")) return;
    leaving = true;
    ctaFrom = (parseFloat(cta.firstChild.style.opacity) || 0);
    cta.firstChild.style.opacity = 1;
    cta.style.opacity = ctaFrom;
    spread = Math.max(window.innerWidth, window.innerHeight) * 0.5;
    intro.classList.add("is-leaving");
    var s = stage.getBoundingClientRect();
    holo.open(s.left + home.x, s.top + home.y, intro.clientWidth, intro.clientHeight);
  }

  // SKIP INTRO: 순서 없이 메인 화면을 바로 보여 줌
  function skip() {
    if (leaving) return;
    leaving = true;
    intro.classList.add("is-leaving", "is-skipped");
    root.classList.add("intro-leave");
    root.classList.remove("intro-on");
    unlock();
    holo.end();
    remove();
    var gone = function () { if (intro.parentNode) intro.parentNode.removeChild(intro); };
    if (intro.animate) intro.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 300, easing: "ease-out", fill: "forwards" }).onfinish = gone;
    window.setTimeout(gone, 400);
  }

  function frame(now) {
    var dt = last ? clamp((now - last) / 1000, 0, 0.1) : 0;
    last = now;
    if (leaving) { u += Math.min(dt, 0.05); transition(); return; }
    t += dt;
    if (!done || full < 1) { collect(dt); if (!done) timeline(); }
    idle(dt);
  }

  /* ---------- 입력: 클릭 · 터치 · 키보드 ---------- */
  enterBtn.addEventListener("click", enter);
  skipBtn.addEventListener("click", skip);

  function onKey(e) {
    if (e.key === "Escape") skip();
    else if ((e.key === "Enter" || e.key === " ") && e.target !== skipBtn && e.target !== enterBtn) { e.preventDefault(); enter(); }
  }
  document.addEventListener("keydown", onKey);

  intro.addEventListener("pointermove", function (e) {
    if (leaving || e.pointerType === "touch") return;
    var over = enterBtn.contains(e.target) ? 1 : 0;
    var w = window.innerWidth / 2, h = window.innerHeight / 2;
    if (!reduce) { mouse.x = clamp((e.clientX - w) / w, -1, 1); mouse.y = clamp((e.clientY - h) / h, -1, 1); }
    holo.pointer(mouse.x, mouse.y, over);
  });
  intro.addEventListener("pointerleave", function () { if (!leaving) { mouse.x = mouse.y = 0; holo.pointer(0, 0, 0); } });
  enterBtn.addEventListener("focus", function () { if (!leaving) holo.pointer(mouse.x, mouse.y, enterBtn.matches(":focus-visible") ? 1 : 0); });
  enterBtn.addEventListener("blur", function () { if (!leaving) holo.pointer(mouse.x, mouse.y, 0); });

  function onResize() { if (!leaving) layout(); }
  window.addEventListener("resize", onResize);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(onResize);

  /* ---------- 시작 ---------- */
  holo.begin(stage, frame);
  layout();
  timeline();
  idle(0);
})();
