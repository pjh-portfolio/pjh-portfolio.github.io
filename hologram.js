/* 메인 화면 홀로그램 (3D 와이어프레임 + 원형 HUD 링)
   - 메인(index.html)에서만 불러옵니다.
   - 타이틀 오른쪽(모바일은 타이틀 위) 빈 공간의 크기를 재서 글자와 겹치지 않게 그립니다.
   - 마우스와 상관없이 항상 천천히 회전합니다.
   - 모션 감소 설정이면 마우스 반응 없이 더 느리게만 회전합니다 (마퀴와 같은 방식).
   - 처음 접속하면 intro.js가 이 캔버스를 화면 중앙에서 조립했다가 메인 자리로 옮깁니다. (window.PJH_HOLO) */
(function () {
  "use strict";

  var hero = document.querySelector(".hero");
  var canvas = document.querySelector(".hero-holo");
  if (!hero || !canvas || !canvas.getContext) return;
  var ctx = canvas.getContext("2d");
  if (!ctx) return;

  var mm = window.matchMedia ? function (q) { return window.matchMedia(q).matches; } : function () { return false; };
  var reduce = mm("(prefers-reduced-motion: reduce)");
  var finePointer = mm("(hover: hover) and (pointer: fine)");

  var BLUE = "64,123,255";    // 사이트 포인트 컬러 (#407bff)
  var LIGHT = "150,188,255";  // 하이라이트용 밝은 파랑
  var SPEED = reduce ? 0.6 : 1; // 전체 회전 속도 배율
  var TAU = Math.PI * 2;

  var DPR = Math.min(window.devicePixelRatio || 1, finePointer ? 1.75 : 1.5);
  var W = 0, H = 0, cx = 0, cy = 0, R = 0;

  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function easeOut(t) { t = clamp(t, 0, 1); return 1 - Math.pow(1 - t, 3); }

  /* ---------- 3D 와이어프레임: 한 번 나눈 정이십면체(지오데식 구) + 안쪽 정팔면체 ---------- */
  function buildGeodesic() {
    var p = (1 + Math.sqrt(5)) / 2;
    var v = [[-1, p, 0], [1, p, 0], [-1, -p, 0], [1, -p, 0], [0, -1, p], [0, 1, p], [0, -1, -p], [0, 1, -p], [p, 0, -1], [p, 0, 1], [-p, 0, -1], [-p, 0, 1]];
    var f = [[0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11], [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8],
      [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9], [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1]];
    var cache = {};
    function norm(a) { var l = Math.sqrt(a[0] * a[0] + a[1] * a[1] + a[2] * a[2]); return [a[0] / l, a[1] / l, a[2] / l]; }
    v = v.map(norm);
    function mid(a, b) {
      var k = a < b ? a + "_" + b : b + "_" + a;
      if (cache[k] !== undefined) return cache[k];
      var m = norm([(v[a][0] + v[b][0]) / 2, (v[a][1] + v[b][1]) / 2, (v[a][2] + v[b][2]) / 2]);
      v.push(m);
      cache[k] = v.length - 1;
      return cache[k];
    }
    var edges = {};
    function edge(a, b) { edges[a < b ? a + "_" + b : b + "_" + a] = [a, b]; }
    f.forEach(function (t) {
      var a = mid(t[0], t[1]), b = mid(t[1], t[2]), c = mid(t[2], t[0]);
      [[t[0], a, c], [t[1], b, a], [t[2], c, b], [a, b, c]].forEach(function (s) { edge(s[0], s[1]); edge(s[1], s[2]); edge(s[2], s[0]); });
    });
    return { v: v, e: Object.keys(edges).map(function (k) { return edges[k]; }) };
  }
  var sphere = buildGeodesic();
  var octa = {
    v: [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]],
    e: [[0, 2], [0, 3], [0, 4], [0, 5], [1, 2], [1, 3], [1, 4], [1, 5], [2, 4], [4, 3], [3, 5], [5, 2]]
  };

  /* ---------- 크기 / 배치: 글자가 없는 영역을 재서 그 안에만 그림 ---------- */
  var word = hero.querySelector(".hero-title .word");
  var kicker = hero.querySelector(".hero-kicker");
  var bottom = hero.querySelector(".hero-bottom");
  var header = document.querySelector(".site-header");
  var stage = null;  // 인트로가 진행 중이면 인트로 무대 요소
  var REACH = 1.36;  // 그래픽 전체가 차지하는 반경 (R 배수)

  // 메인 화면에서 홀로그램이 놓일 자리 (hero 왼쪽 위 기준 중심 좌표와 반지름)
  function measure() {
    var h = hero.getBoundingClientRect();
    var w = word.getBoundingClientRect();
    var b = bottom.getBoundingClientRect();
    var base = bottom.offsetParent === hero ? 0 : bottom.offsetParent.offsetTop;  // .wrap 의 시작 위치
    var left, right = b.right - h.left, top, end;
    if (window.innerWidth <= 720) {
      // 모바일: VISUAL DESIGN 과 PORTFOLIO 사이
      left = b.left - h.left;
      top = base + kicker.offsetTop + kicker.offsetHeight + 14;
      end = w.top - h.top - 18;
    } else {
      // PC: PORTFOLIO 오른쪽
      left = w.right - h.left + clamp(h.width * 0.025, 20, 48);
      top = (header ? header.offsetHeight : 0) + 6;
      end = base + bottom.offsetTop - 14;
    }
    var rw = Math.max(40, right - left), rh = Math.max(40, end - top);
    return { x: left + rw / 2, y: top + rh / 2, r: Math.min(rw, rh) / 2 / REACH, left: h.left, top: h.top };
  }

  // 캔버스 크기를 반지름 r의 그래픽이 들어가는 크기로 맞춤
  function sizeCanvas(r) {
    W = H = Math.ceil(r * REACH * 2);
    canvas.style.width = W + "px";
    canvas.style.height = H + "px";
    canvas.width = Math.round(W * DPR);
    canvas.height = Math.round(H * DPR);
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    cx = W / 2;
    cy = H / 2;
  }

  function layout() {
    if (stage) return;  // 인트로 중에는 intro.js가 위치를 정함
    var m = measure();
    R = m.r;
    sizeCanvas(R);
    canvas.style.left = Math.round(m.x - W / 2) + "px";
    canvas.style.top = Math.round(m.y - H / 2) + "px";
  }

  /* ---------- 마우스 (미세하게 기울고, 벗어나면 원래대로) ---------- */
  var tx = 0, ty = 0, sx = 0, sy = 0;  // 목표·현재 기울기 (-1~1)
  var near = 0, nearT = 0;             // 홀로그램 근접도 (0~1)

  if (finePointer && !reduce) {
    hero.addEventListener("mousemove", function (e) {
      var h = hero.getBoundingClientRect(), c = canvas.getBoundingClientRect();
      tx = clamp((e.clientX - h.left - h.width / 2) / (h.width / 2), -1, 1);
      ty = clamp((e.clientY - h.top - h.height / 2) / (h.height / 2), -1, 1);
      var d = Math.hypot(e.clientX - (c.left + c.width / 2), e.clientY - (c.top + c.height / 2));
      nearT = clamp(1 - (d - R * 0.5) / (R * 1.3), 0, 1);
    });
    hero.addEventListener("mouseleave", function () { tx = ty = 0; nearT = 0; });
  }

  /* ---------- 그리기 ---------- */
  var start = performance.now(), last = start;
  var time = 0;  // 회전용 누적 시간 (탭을 벗어났다 와도 튀지 않음)

  function line(x1, y1, x2, y2) { ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke(); }

  // 실제 3D 좌표를 X·Y축으로 돌린 뒤 원근 투영
  function drawWire(model, scale, rx, ry, alphaMul, ox, oy, from, dur) {
    var cX = Math.cos(rx), sX = Math.sin(rx), cY = Math.cos(ry), sY = Math.sin(ry);
    var pts = new Array(model.v.length);
    for (var i = 0; i < model.v.length; i++) {
      var p = model.v[i];
      var x = p[0] * cY + p[2] * sY;
      var z = -p[0] * sY + p[2] * cY;
      var y = p[1] * cX - z * sX;
      z = p[1] * sX + z * cX;
      var k = 3.4 / (3.4 + z);
      pts[i] = [cx + ox + x * scale * k, cy + oy + y * scale * k, z];
    }
    for (var j = 0; j < model.e.length; j++) {
      var a = pts[model.e[j][0]], b = pts[model.e[j][1]];
      var depth = (a[2] + b[2]) / 2;  // -1(앞) ~ 1(뒤): 앞쪽 선일수록 밝게
      // 선마다 다른 시점에 은은하게 밝아졌다 어두워짐 (약 8초 주기)
      var tw = Math.pow(0.5 + 0.5 * Math.sin(time * 0.8 + j * 2.4), 4);
      var al = (0.42 - depth * 0.3) * (0.85 + tw * 0.6) * alphaMul;
      ctx.strokeStyle = "rgba(" + (tw > 0.6 && depth < 0.1 ? "110,158,255" : BLUE) + "," + clamp(al, 0.05, 0.95) + ")";
      if (build === null) { line(a[0], a[1], b[0], b[1]); continue; }

      // 조립 중: 선이 하나씩 바깥에서 제자리로 들어오면서 한쪽 끝부터 그려짐
      var o = ((j * 37) % model.e.length) / model.e.length;
      var g = easeOut((build - from - o * dur * 0.65) / (dur * 0.35));
      if (g <= 0) continue;
      var sp = 1 + (1 - g) * 0.45, mx = cx + ox, my = cy + oy;
      var x1 = mx + (a[0] - mx) * sp, y1 = my + (a[1] - my) * sp;
      var x2 = mx + (b[0] - mx) * sp, y2 = my + (b[1] - my) * sp;
      ctx.globalAlpha = g;
      line(x1, y1, x1 + (x2 - x1) * g, y1 + (y2 - y1) * g);
      ctx.globalAlpha = 1;
    }
  }

  function arc(r, a0, len, alpha, width, color) {
    ctx.strokeStyle = "rgba(" + (color || BLUE) + "," + alpha + ")";
    ctx.lineWidth = width || 1;
    ctx.beginPath();
    ctx.arc(0, 0, r, a0, a0 + len);
    ctx.stroke();
  }

  // 작은 틈이 있는 원 (틈이 있어야 회전이 눈에 보임)
  function ring(r, rot, parts, gap, alpha, width, reveal) {
    var step = TAU / parts;
    for (var i = 0; i < parts; i++) arc(r, rot + i * step, (step - gap) * reveal, alpha, width);
  }

  /* 조립 진행도: build는 초 단위. 부분마다 시작 시각과 길이가 달라서 순서대로 만들어짐 */
  var build = null;  // null이면 모두 완성된 상태
  var flash = 0;     // 클릭했을 때 살짝 밝아지는 정도 (0~1)
  function part(from, dur) { return build === null ? 1 : easeOut((build - from) / dur); }

  function draw(now) {
    var t = (now - start) / 1000;
    var dt = clamp((now - last) / 1000, 0, 0.05);
    last = now;
    // 조립되는 동안에는 회전이 서서히 시작됨
    time += dt * SPEED * (build === null ? 1 : 0.15 + 0.85 * clamp((build - 0.5) / 1, 0, 1));

    var act = reduce || build !== null || staged ? 1 : easeOut(t / 0.6);  // 처음 켜지는 정도

    // 부드러운 추종 (빠르게 따라가지 않도록)
    var f = 1 - Math.exp(-dt * 2.6);
    sx += (tx - sx) * f;
    sy += (ty - sy) * f;
    near += (nearT - near) * (1 - Math.exp(-dt * 3.2));

    ctx.clearRect(0, 0, W, H);
    if (act <= 0) return;

    var a = act * (1 + near * 0.3 + flash * 0.45);
    var grow = 1 + near * 0.03;

    ctx.save();
    ctx.globalCompositeOperation = "lighter";

    // 1) 은은한 배경 빛
    var gl = part(0, 0.9);
    var glow = ctx.createRadialGradient(cx, cy, 0, cx, cy, R * 1.3);
    glow.addColorStop(0, "rgba(" + BLUE + "," + (0.1 + near * 0.04 + flash * 0.08) * act * gl + ")");
    glow.addColorStop(1, "rgba(" + BLUE + ",0)");
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, W, H);

    // 조립 시작: 중앙의 작은 빛 (형태가 만들어지면서 사라짐)
    if (build !== null && build < 1.1) {
      var seed = easeOut(build / 0.25) * (1 - clamp((build - 0.45) / 0.6, 0, 1));
      var sr = R * (0.05 + 0.1 * easeOut(build / 0.5));
      var sg = ctx.createRadialGradient(cx, cy, 0, cx, cy, sr);
      sg.addColorStop(0, "rgba(" + LIGHT + "," + 0.95 * seed + ")");
      sg.addColorStop(0.25, "rgba(" + BLUE + "," + 0.55 * seed + ")");
      sg.addColorStop(1, "rgba(" + BLUE + ",0)");
      ctx.fillStyle = sg;
      ctx.fillRect(cx - sr, cy - sr, sr * 2, sr * 2);
    }

    // 2) 중앙 와이어프레임: X축·Y축으로 함께 회전, 안쪽 도형은 반대 방향
    var ws = R * 0.52 * (0.88 + 0.12 * act), ox = sx * 5, oy = sy * 5;
    ctx.lineWidth = 1.1;
    drawWire(sphere, ws, 0.38 + time * 0.17 + sy * 0.2, 0.6 + time * 0.3 + sx * 0.3, a, ox, oy, 0.25, 1.15);
    drawWire(octa, ws * 0.5, 0.2 - time * 0.22 - sy * 0.15, -time * 0.38 - sx * 0.2, a * 0.9, ox, oy, 0.1, 0.45);

    // 3) 원형 HUD: 링마다 방향과 속도가 모두 다름 (안쪽 → 바깥쪽)
    ctx.translate(cx + sx * 3, cy + sy * 3);

    var p1 = part(0.55, 0.45), p2 = part(0.75, 0.4), p3 = part(0.7, 0.5), p4 = part(0.85, 0.5), p5 = part(0.95, 0.5), p6 = part(1.05, 0.45);
    ring(R * 0.64 * grow, -time * 0.2, 3, 0.22, 0.3 * a * p1, 1, act * p1);          // 안쪽 원: 반시계

    ctx.fillStyle = "rgba(" + LIGHT + "," + 0.45 * a * p2 + ")";            // 삼각 표시: 시계
    for (var q = 0; q < 4; q++) {
      var qa = time * 0.13 + (q * TAU) / 4, rm = R * (0.72 + (1 - p2) * 0.12) * grow;
      ctx.save();
      ctx.translate(Math.cos(qa) * rm, Math.sin(qa) * rm);
      ctx.rotate(qa + Math.PI / 2);
      ctx.beginPath();
      ctx.moveTo(0, -3.5);
      ctx.lineTo(3, 2.5);
      ctx.lineTo(-3, 2.5);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    ring(R * 0.86 * grow, time * 0.27, 3, TAU / 3 - 1.15, 0.6 * a * p3, 1.5, act * p3); // 분할된 곡선: 시계
    ring(R * 1.0 * grow, -time * 0.09, 4, 0.12, 0.3 * a * p4, 1, act * p4);          // 중간 원: 반시계, 가장 느리게

    ctx.strokeStyle = "rgba(" + BLUE + "," + 0.42 * a + ")";                // 눈금: 시계
    ctx.lineWidth = 1;
    ctx.beginPath();
    var ticks = 96, rT = R * 1.09 * grow, tr = time * 0.06;
    for (var i = 0; i < Math.floor(ticks * act * p5); i++) {
      var ang = tr + (i / ticks) * TAU, l = i % 8 === 0 ? R * 0.055 : R * 0.024;
      ctx.moveTo(Math.cos(ang) * rT, Math.sin(ang) * rT);
      ctx.lineTo(Math.cos(ang) * (rT + l), Math.sin(ang) * (rT + l));
    }
    ctx.stroke();

    var ro = -time * 0.16, r5 = R * 1.26 * grow;                            // 바깥 곡선: 반시계
    for (var m = 0; m < 2; m++) {
      arc(r5, ro + m * Math.PI, 0.42 * act * p6, 0.6 * a * p6, 1.6, LIGHT);
      arc(r5, ro + m * Math.PI + 0.6, 0.9 * act * p6, 0.24 * a * p6);
    }

    ctx.restore();
  }

  /* ---------- 스크롤: 작품 목록으로 내려가면 서서히 사라짐 ---------- */
  var visible = 1;
  function onScroll() {
    if (stage) return;
    var p = clamp(window.scrollY / Math.max(1, hero.offsetHeight * 0.85), 0, 1);
    visible = 1 - p;
    canvas.style.opacity = String(Math.pow(visible, 1.4));
    canvas.style.transform = reduce ? "none" : "translateY(" + (p * 36).toFixed(1) + "px) scale(" + (1 - p * 0.06).toFixed(3) + ")";
  }

  /* ---------- 반복 (화면에 안 보일 때는 멈춰서 CPU·GPU를 쓰지 않음) ---------- */
  var raf = 0;
  function frame(now) {
    raf = 0;
    if (stage && onFrame) onFrame(now);
    draw(now);
    schedule();
  }
  function schedule() {
    if (raf || (!stage && visible <= 0.001) || document.hidden) return;
    raf = requestAnimationFrame(frame);
  }

  function relayout() { if (stage) return; layout(); draw(performance.now()); }

  /* ---------- 인트로 연결 (intro.js에서 사용) ---------- */
  var onFrame = null, staged = false;
  window.PJH_HOLO = {
    reach: REACH,
    reduce: reduce,
    // 캔버스를 인트로 무대로 옮기고 조립 시작 상태로 만듦
    begin: function (el, frameFn) {
      stage = el;
      staged = true;
      onFrame = frameFn;
      build = 0;
      canvas.classList.add("is-staged");
      canvas.style.left = canvas.style.top = "0";
      canvas.style.opacity = "1";
      el.appendChild(canvas);
      schedule();
    },
    resize: function (r) { sizeCanvas(r); },
    // 무대 왼쪽 위 기준 중심 좌표와 반지름
    place: function (x, y, r) {
      R = r;
      canvas.style.transform = "translate(" + (x - W / 2).toFixed(2) + "px," + (y - H / 2).toFixed(2) + "px)";
    },
    build: function (sec) { build = sec; },
    flash: function (v) { flash = v; },
    pointer: function (x, y, n) { tx = x; ty = y; nearT = n; },
    // 메인 화면에서의 최종 자리 (브라우저 창 기준)
    target: function () { var m = measure(); return { x: m.x + m.left, y: m.y + m.top, r: m.r }; },
    // 캔버스를 메인 화면으로 돌려놓음 (회전 상태는 그대로 이어짐)
    end: function () {
      stage = null;
      onFrame = null;
      build = null;
      flash = 0;
      tx = ty = nearT = 0;
      canvas.classList.remove("is-staged");
      hero.insertBefore(canvas, hero.firstChild);
      relayout();
      onScroll();
      schedule();
    }
  };

  relayout();
  onScroll();
  schedule();
  window.addEventListener("scroll", function () { onScroll(); schedule(); }, { passive: true });
  document.addEventListener("visibilitychange", schedule);

  // 타이틀 크기(폰트 로딩·화면 크기)가 바뀔 때마다 다시 배치
  if ("ResizeObserver" in window) {
    var ro = new ResizeObserver(relayout);
    ro.observe(hero);
    ro.observe(word);
  } else {
    window.addEventListener("resize", function () { window.setTimeout(relayout, 200); });
  }
})();
