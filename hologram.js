/* 메인 화면 홀로그램 (HUD 링 · 3D 와이어프레임 · 파티클 · 스캔 라인)
   - 메인(index.html)에서만 불러옵니다.
   - 타이틀 뒤 캔버스에 그리며, 글자와 클릭에는 영향을 주지 않습니다.
   - 모션 감소 설정이면 움직이지 않는 한 장면만 그립니다. */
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
  var intro = document.documentElement.classList.contains("has-intro") && !reduce;

  var BLUE = "64,123,255";    // 사이트 포인트 컬러 (#407bff)
  var LIGHT = "150,188,255";  // 스캔·하이라이트용 밝은 파랑
  var TAU = Math.PI * 2;

  var DPR = Math.min(window.devicePixelRatio || 1, finePointer ? 1.75 : 1.5);
  var W = 0, H = 0, cx = 0, cy = 0, R = 0, baseAlpha = 1;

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

  /* ---------- 파티클 ---------- */
  var particles = [];
  function buildParticles() {
    var n = W <= 720 ? 26 : 64;
    particles = [];
    for (var i = 0; i < n; i++) {
      particles.push({
        a: Math.random() * TAU,
        r: 0.45 + Math.random() * 1.25,       // R 배수
        y: (Math.random() - 0.5) * 1.5,       // 세로 위치 (R 배수)
        z: 0.25 + Math.random() * 0.75,       // 깊이 (패럴랙스·밝기)
        s: (0.02 + Math.random() * 0.05) * (Math.random() < 0.5 ? -1 : 1),
        tw: Math.random() * TAU,
        ox: 0, oy: 0, vx: 0, vy: 0
      });
    }
  }

  /* ---------- 크기 / 배치 ---------- */
  function layout() {
    var rect = hero.getBoundingClientRect();
    W = rect.width;
    H = rect.height;
    canvas.width = Math.max(1, Math.round(W * DPR));
    canvas.height = Math.max(1, Math.round(H * DPR));
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    if (W <= 720) {
      // 모바일: 오른쪽 위 빈 공간 쪽으로 작고 흐리게
      R = Math.min(W * 0.28, H * 0.24);
      cx = W - R * 1.1;
      cy = H * 0.32;
      baseAlpha = 0.7;
    } else {
      // PC: 오른쪽 위 빈 공간을 중심으로 (타이틀 왼쪽 시작 부분은 비워 둠, 위아래가 잘리지 않게)
      R = Math.min(H * 0.3, W * 0.155);
      cx = W * 0.775;
      cy = H * 0.47;
      baseAlpha = 1;
    }
    buildParticles();
  }

  /* ---------- 마우스 (부드럽게 따라가고, 벗어나면 원래대로) ---------- */
  var mouse = { x: -9999, y: -9999, inside: false };
  var tx = 0, ty = 0, sx = 0, sy = 0;  // 목표·현재 기울기 (-1~1)
  var near = 0, nearT = 0;             // 홀로그램 근접도 (0~1)

  if (finePointer && !reduce) {
    hero.addEventListener("mousemove", function (e) {
      var r = hero.getBoundingClientRect();
      mouse.x = e.clientX - r.left;
      mouse.y = e.clientY - r.top;
      mouse.inside = true;
      tx = clamp((mouse.x - W / 2) / (W / 2), -1, 1);
      ty = clamp((mouse.y - H / 2) / (H / 2), -1, 1);
      var d = Math.hypot(mouse.x - cx, mouse.y - cy);
      nearT = clamp(1 - (d - R * 0.5) / (R * 1.3), 0, 1);
    });
    hero.addEventListener("mouseleave", function () {
      mouse.inside = false;
      mouse.x = mouse.y = -9999;
      tx = ty = 0;
      nearT = 0;
    });
  }

  /* ---------- 그리기 ---------- */
  var start = performance.now();
  var rotY = 0.6, last = start;

  function line(x1, y1, x2, y2) { ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke(); }

  function drawWire(model, scale, rx, ry, alphaMul, scanY, ox, oy) {
    var cX = Math.cos(rx), sX = Math.sin(rx), cY = Math.cos(ry), sY = Math.sin(ry);
    var pts = new Array(model.v.length);
    for (var i = 0; i < model.v.length; i++) {
      var p = model.v[i];
      var x = p[0] * cY + p[2] * sY;
      var z = -p[0] * sY + p[2] * cY;
      var y = p[1] * cX - z * sX;
      z = p[1] * sX + z * cX;
      var k = 3.4 / (3.4 + z);
      pts[i] = [cx + ox + x * scale * k, cy + oy + y * scale * k, z, y];
    }
    for (var j = 0; j < model.e.length; j++) {
      var a = pts[model.e[j][0]], b = pts[model.e[j][1]];
      var depth = (a[2] + b[2]) / 2;                    // -1(앞) ~ 1(뒤)
      var al = (0.34 - depth * 0.2) * alphaMul;
      var my = (a[3] + b[3]) / 2;
      var scan = scanY === null ? 0 : Math.max(0, 1 - Math.abs(my - scanY) / 0.16);
      if (scan > 0) {
        ctx.strokeStyle = "rgba(" + LIGHT + "," + Math.min(0.85, al + scan * 0.55 * alphaMul) + ")";
      } else {
        ctx.strokeStyle = "rgba(" + BLUE + "," + al + ")";
      }
      line(a[0], a[1], b[0], b[1]);
    }
    return pts;
  }

  function arc(r, a0, len, alpha, width, color) {
    ctx.strokeStyle = "rgba(" + (color || BLUE) + "," + alpha + ")";
    ctx.lineWidth = width || 1;
    ctx.beginPath();
    ctx.arc(0, 0, r, a0, a0 + len);
    ctx.stroke();
  }

  function draw(now) {
    var t = (now - start) / 1000;
    var dt = Math.min(0.05, (now - last) / 1000);
    last = now;

    // 인트로: 0~0.5초 스캔 라인, 0.5~1초 HUD 활성화
    var act = intro ? easeOut((t - 0.5) / 0.5) : reduce ? 1 : easeOut(t / 0.6);

    // 부드러운 추종 (빠르게 따라가지 않도록)
    var f = 1 - Math.exp(-dt * 2.6);
    sx += (tx - sx) * f;
    sy += (ty - sy) * f;
    near += (nearT - near) * (1 - Math.exp(-dt * 3.2));

    ctx.clearRect(0, 0, W, H);

    // 인트로 스캔 라인 (화면 위에서 아래로 한 번)
    if (intro && t < 0.75) {
      var p = clamp(t / 0.5, 0, 1);
      var yy = H * easeOut(p);
      var fade = t < 0.5 ? 1 : 1 - (t - 0.5) / 0.25;
      var g = ctx.createLinearGradient(0, yy - 90, 0, yy);
      g.addColorStop(0, "rgba(" + BLUE + ",0)");
      g.addColorStop(1, "rgba(" + BLUE + "," + 0.12 * fade + ")");
      ctx.fillStyle = g;
      ctx.fillRect(0, yy - 90, W, 90);
      ctx.strokeStyle = "rgba(" + LIGHT + "," + 0.75 * fade + ")";
      ctx.lineWidth = 1;
      line(0, yy, W, yy);
    }

    if (act <= 0) return;

    var pulse = reduce ? 0.5 : 0.5 + 0.5 * Math.sin(t * 0.9);
    var boost = 1 + near * 0.45;
    var grow = 1 + near * 0.045;

    ctx.save();
    ctx.globalCompositeOperation = "lighter";

    // 1) 은은한 발광 (가장 뒤 레이어)
    var gx = cx + sx * 6, gy = cy + sy * 6;
    var glow = ctx.createRadialGradient(gx, gy, 0, gx, gy, R * 1.35);
    glow.addColorStop(0, "rgba(" + BLUE + "," + (0.07 + pulse * 0.05 + near * 0.05) * act + ")");
    glow.addColorStop(1, "rgba(" + BLUE + ",0)");
    ctx.fillStyle = glow;
    ctx.fillRect(gx - R * 1.4, gy - R * 1.4, R * 2.8, R * 2.8);

    // 2) 3D 와이어프레임 (스캔 라인이 위에서 아래로 7초마다 통과)
    if (!reduce) rotY += dt * 0.16;
    var cyc = (t % 7) / 2.4;
    var scanY = !reduce && cyc <= 1 ? -1.1 + cyc * 2.2 : null;
    var wireScale = R * 0.52 * (0.86 + 0.14 * act) * grow;
    ctx.lineWidth = 1;
    drawWire(sphere, wireScale, 0.38 + sy * 0.22, rotY + sx * 0.4, act * boost, scanY, sx * 14, sy * 14);
    drawWire(octa, wireScale * 0.5, 0.2 - sy * 0.18, -rotY * 1.6 - sx * 0.3, act * 0.9 * boost, scanY, sx * 14, sy * 14);

    // 스캔 평면 (오브젝트를 지나가는 얇은 수평선)
    if (scanY !== null) {
      var sYpx = cy + sy * 14 + scanY * wireScale * 0.95;
      var half = wireScale * 1.35;
      var sg = ctx.createLinearGradient(cx - half, 0, cx + half, 0);
      sg.addColorStop(0, "rgba(" + LIGHT + ",0)");
      sg.addColorStop(0.5, "rgba(" + LIGHT + "," + 0.5 * act + ")");
      sg.addColorStop(1, "rgba(" + LIGHT + ",0)");
      ctx.strokeStyle = sg;
      line(cx - half + sx * 14, sYpx, cx + half + sx * 14, sYpx);
    }

    // 3) 원형 HUD 링 (서로 다른 속도·방향, 마우스에 따라 살짝 기울어짐)
    ctx.save();
    ctx.translate(cx + sx * 9, cy + sy * 9);
    ctx.scale(1 - Math.abs(sx) * 0.05, 1 - Math.abs(sy) * 0.08);
    var spin = reduce ? 0 : t;
    var draw01 = act; // 링이 그려지는 진행도
    var a = act * boost;

    arc(R * 1.0 * grow, -Math.PI / 2, TAU * draw01, 0.2 * a);
    arc(R * 0.64 * grow, Math.PI / 2, TAU * draw01, 0.14 * a);

    // 눈금 링
    ctx.strokeStyle = "rgba(" + BLUE + "," + 0.26 * a + ")";
    ctx.lineWidth = 1;
    var ticks = 96, rT = R * 1.1 * grow, rot1 = -spin * 0.05;
    ctx.beginPath();
    for (var i = 0; i < Math.floor(ticks * draw01); i++) {
      var ang = rot1 + (i / ticks) * TAU;
      var l = i % 8 === 0 ? 9 : 4;
      ctx.moveTo(Math.cos(ang) * rT, Math.sin(ang) * rT);
      ctx.lineTo(Math.cos(ang) * (rT + l), Math.sin(ang) * (rT + l));
    }
    ctx.stroke();

    // 끊어진 호 3개 (시계 방향)
    var rot2 = spin * 0.16;
    for (var k = 0; k < 3; k++) arc(R * 0.86 * grow, rot2 + (k * TAU) / 3, 1.15 * draw01, 0.36 * a, 1.4);

    // 바깥 밝은 짧은 호 2개 (반시계 방향, 조금 빠르게)
    var rot3 = -spin * 0.32;
    arc(R * 1.26 * grow, rot3, 0.42 * draw01, 0.55 * a, 1.6, LIGHT);
    arc(R * 1.26 * grow, rot3 + Math.PI, 0.42 * draw01, 0.55 * a, 1.6, LIGHT);
    arc(R * 1.26 * grow, rot3 + 0.6, 0.9 * draw01, 0.14 * a);
    arc(R * 1.26 * grow, rot3 + Math.PI + 0.6, 0.9 * draw01, 0.14 * a);

    // 안쪽 작은 삼각 표시 4개
    ctx.fillStyle = "rgba(" + LIGHT + "," + 0.4 * a + ")";
    var rot4 = spin * 0.24, rm = R * 0.7 * grow;
    for (var q = 0; q < 4; q++) {
      var aa = rot4 + (q * TAU) / 4;
      var px = Math.cos(aa) * rm, py = Math.sin(aa) * rm;
      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(aa + Math.PI / 2);
      ctx.beginPath();
      ctx.moveTo(0, -3.5);
      ctx.lineTo(3, 2.5);
      ctx.lineTo(-3, 2.5);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    // 수평·수직 기준선 (얇은 직선)
    ctx.strokeStyle = "rgba(" + BLUE + "," + 0.22 * a + ")";
    ctx.lineWidth = 1;
    var e1 = R * 1.36 * grow, e2 = R * 1.36 * grow + R * 0.38 * draw01;
    line(-e2, 0, -e1, 0);
    line(e1, 0, e2, 0);
    line(0, -e2 * 0.92, 0, -e1 * 0.92);
    line(0, e1 * 0.92, 0, e2 * 0.92);
    ctx.restore();

    // 4) 파티클 (깊이에 따라 패럴랙스, 마우스 근처에서는 살짝 밀려남)
    for (var n = 0; n < particles.length; n++) {
      var pt = particles[n];
      if (!reduce) pt.a += pt.s * dt;
      var bx = cx + Math.cos(pt.a) * pt.r * R * 1.15 + sx * 20 * pt.z;
      var by = cy + pt.y * R + Math.sin(pt.a) * pt.r * R * 0.22 + sy * 20 * pt.z;
      if (mouse.inside) {
        var dx = bx + pt.ox - mouse.x, dy = by + pt.oy - mouse.y;
        var dd = dx * dx + dy * dy;
        if (dd < 14400 && dd > 0.01) {
          var dist = Math.sqrt(dd), push = (1 - dist / 120) * 90;
          pt.vx += (dx / dist) * push * dt;
          pt.vy += (dy / dist) * push * dt;
        }
      }
      pt.vx += -pt.ox * 3 * dt;  // 제자리로 돌아오는 힘
      pt.vy += -pt.oy * 3 * dt;
      pt.vx *= 1 - Math.min(1, dt * 4);
      pt.vy *= 1 - Math.min(1, dt * 4);
      pt.ox += pt.vx * dt * 10;
      pt.oy += pt.vy * dt * 10;
      var tw = reduce ? 0.7 : 0.55 + 0.45 * Math.sin(t * 0.7 + pt.tw);
      ctx.fillStyle = "rgba(" + LIGHT + "," + (0.12 + pt.z * 0.38) * tw * act + ")";
      var sz = 0.8 + pt.z * 1.1;
      ctx.fillRect(bx + pt.ox - sz / 2, by + pt.oy - sz / 2, sz, sz);
    }

    ctx.restore();
  }

  /* ---------- 스크롤: 작품 목록으로 내려가면 서서히 사라짐 ---------- */
  var visible = 1;
  function onScroll() {
    var p = clamp(window.scrollY / Math.max(1, H * 0.85), 0, 1);
    visible = 1 - p;
    canvas.style.opacity = String(baseAlpha * Math.pow(visible, 1.4));
    canvas.style.transform = "translateY(" + (p * 36).toFixed(1) + "px) scale(" + (1 - p * 0.06).toFixed(3) + ")";
  }

  /* ---------- 반복 (보이지 않을 때는 멈춤) ---------- */
  var raf = 0;
  function frame(now) {
    raf = 0;
    if (visible > 0.001 && !document.hidden) draw(now);
    schedule();
  }
  function schedule() {
    if (reduce || raf) return;
    if (visible <= 0.001 || document.hidden) return;  // 다시 보이면 onScroll/visibility에서 재개
    raf = requestAnimationFrame(frame);
  }

  layout();
  onScroll();
  window.addEventListener("scroll", function () { onScroll(); schedule(); if (reduce) draw(performance.now()); }, { passive: true });
  document.addEventListener("visibilitychange", function () { last = performance.now(); schedule(); });

  var resizeTimer;
  window.addEventListener("resize", function () {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(function () { layout(); onScroll(); if (reduce) draw(performance.now()); }, 120);
  });
  // 웹폰트가 늦게 적용되면 히어로 높이가 바뀌므로 다시 배치
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { layout(); onScroll(); if (reduce) draw(performance.now()); });

  if (reduce) draw(performance.now());
  else schedule();
})();
