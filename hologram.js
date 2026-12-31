/* 메인 화면 홀로그램 (3D 와이어프레임 + 원형 HUD 링)
   - 메인(index.html)에서만 불러옵니다.
   - 타이틀 오른쪽(모바일은 타이틀 위) 빈 공간의 크기를 재서 글자와 겹치지 않게 그립니다.
   - 마우스와 상관없이 항상 천천히 회전합니다.
   - 모션 감소 설정이면 마우스 반응 없이 더 느리게만 회전합니다 (마퀴와 같은 방식).
   - 처음 접속하면 intro.js가 이 캔버스로 인트로를 그린 뒤, 메인 자리에서 처음부터 다시 형성합니다. (window.PJH_HOLO) */
(function () {
  "use strict";

  var hero = document.querySelector(".hero");
  var canvas = document.querySelector(".hero-holo");
  if (!hero || !canvas || !canvas.getContext) return;
  var ctx = canvas.getContext("2d");
  if (!ctx) return;

  var mm = window.matchMedia ? function (q) { return window.matchMedia(q).matches; } : function () { return false; };
  var reduce = mm("(prefers-reduced-motion: reduce)") &&
    document.documentElement.getAttribute("data-motion") !== "full";  // index.html <head> 참고
  var finePointer = mm("(hover: hover) and (pointer: fine)");

  var BLUE = "64,123,255";    // 사이트 포인트 컬러 (#407bff)
  var LIGHT = "150,188,255";  // 하이라이트용 밝은 파랑
  var SPEED = reduce ? 0.6 : 1; // 전체 회전 속도 배율
  var TAU = Math.PI * 2;

  var DPR = Math.min(window.devicePixelRatio || 1, finePointer ? 1.75 : 1.5);
  var W = 0, H = 0, cx = 0, cy = 0, R = 0;

  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function easeOut(t) { t = clamp(t, 0, 1); return 1 - Math.pow(1 - t, 3); }
  function backOut(t) { t = clamp(t, 0, 1) - 1; return 1 + 2.1 * t * t * t + 1.1 * t * t; }  // 살짝 커졌다가 안정
  function mix(a, b, k) { return a + (b - a) * k; }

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

  // 선이 이어지는 순서: 한 꼭짓점에서 시작해 이웃한 꼭짓점으로 퍼져 나감
  [sphere, octa].forEach(function (m) {
    var dist = [0], queue = [0], i, a, b;
    while (queue.length) {
      var c = queue.shift();
      for (i = 0; i < m.e.length; i++) {
        a = m.e[i][0]; b = m.e[i][1];
        var n = a === c ? b : b === c ? a : -1;
        if (n >= 0 && dist[n] === undefined) { dist[n] = dist[c] + 1; queue.push(n); }
      }
    }
    var max = Math.max.apply(null, dist) + 1;
    m.at = m.e.map(function (e, j) {
      if (dist[e[0]] > dist[e[1]]) e.reverse();
      return (dist[e[0]] + (dist[e[0]] === dist[e[1]] ? 0.5 : 0) + ((j * 37) % 11) / 11 * 0.5) / max;
    });
  });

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
      var zoom = parseFloat(getComputedStyle(word.parentNode).getPropertyValue("--title-zoom")) || 1;
      left = w.left + w.width / zoom - h.left + clamp(h.width * 0.025, 20, 48);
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

  /* 상태 (인트로에서만 바뀌고, 메인 화면에서는 항상 기본값) */
  var CAM = 3.4;      // 카메라와 홀로그램 중심의 거리
  var cam = CAM;      // 클릭하면 이 값이 줄어들어 카메라가 홀로그램 안으로 들어감
  var fade = 1;       // 전체 투명도
  var flash = 0;      // 클릭했을 때 밝아지는 정도 (0~1)
  var boost = 0;      // 클릭했을 때 HUD 회전이 빨라지는 정도
  var live = 0;       // 0: 메인 화면의 차분한 움직임, 1: 인트로의 강한 움직임
  var build = null;   // 조립 진행도(초). null이면 모두 완성된 상태
  var auto = null;    // 메인 자리에서 스스로 다시 형성될 때의 진행 정보
  var BUILD = 1.5;
  function part(from, dur) { return build === null ? 1 : easeOut((build - from) / dur); }

  /* 인트로의 작품 수집 단계: 원형 HUD가 멈춘 채 게이지로 쓰이다가, 다 채워지면 원래의 회전형 HUD로 이어짐 */
  var hud = null;     // 원형 HUD만 따로 형성할 때의 진행도(초). null이면 build를 그대로 따름
  var gauge = 0;      // 1: 게이지, 0: 회전형 HUD (사이 값은 전환 중)
  var level = 0, levelTo = 0;  // 게이지가 채워진 정도와 목표 (0~1)
  var surge = 0;               // 충전이 끝나는 순간 살짝 커지는 정도 (0~1)
  var hit = 0, hitTo = 0;      // 이미지가 흡수될 때 밝아지는 정도
  function hudPart(from, dur) { return hud === null ? part(from, dur) : easeOut((hud - from) / dur); }

  // 회전 속도 [메인, 인트로]: 부호가 방향, 값이 모두 달라서 따로따로 돌아감
  var SPIN = {
    wx: [0.17, 0.46], wy: [0.3, 0.92], ox: [-0.22, -0.7], oy: [-0.38, -1.15],
    inner: [-0.2, -0.58], tri: [0.13, 0.34], seg: [0.27, 0.86], mid: [-0.09, -0.2], tick: [0.06, 0.14], outer: [-0.16, -0.48]
  };
  var ang = {}, key;
  for (key in SPIN) ang[key] = 0;

  // 실제 3D 좌표를 X·Y축으로 돌린 뒤 원근 투영
  function drawWire(model, scale, rx, ry, alphaMul, ox, oy, from, dur) {
    var cX = Math.cos(rx), sX = Math.sin(rx), cY = Math.cos(ry), sY = Math.sin(ry);
    var pts = new Array(model.v.length), i, j;
    for (i = 0; i < model.v.length; i++) {
      var p = model.v[i];
      var x = p[0] * cY + p[2] * sY;
      var z = -p[0] * sY + p[2] * cY;
      pts[i] = [x, p[1] * cX - z * sX, p[1] * sX + z * cX];
    }
    // 와이어 주위를 도는 빛: 그쪽을 향한 선만 밝아짐
    var la = time * 0.9, lx = Math.cos(la), ly = 0.55 * Math.sin(la * 0.63), lz = -0.35 + 0.65 * Math.sin(la);
    var mx = cx + ox, my = cy + oy, NEAR = 0.1;

    for (j = 0; j < model.e.length; j++) {
      var a = pts[model.e[j][0]], b = pts[model.e[j][1]];
      var depth = (a[2] + b[2]) / 2;  // -1(앞) ~ 1(뒤): 앞쪽 선일수록 밝게
      // 선마다 다른 시점에 은은하게 밝아졌다 어두워짐
      var tw = Math.pow(0.5 + 0.5 * Math.sin(time * 0.8 + j * 2.4), 4);
      var al = (0.42 - depth * 0.3) * (0.85 + tw * 0.6) * alphaMul;
      var hot = 0;
      if (live) {
        hot = Math.max(0, (a[0] + b[0]) * lx + (a[1] + b[1]) * ly + (a[2] + b[2]) * lz) / 2;
        hot = Math.min(1, hot * hot * 1.5) * live;
        al *= 1 + hot * 1.1;
      }

      var x1 = a[0], y1 = a[1], z1 = a[2] + cam, x2 = b[0], y2 = b[1], z2 = b[2] + cam, g = 1;
      if (build !== null) {
        // 조립 중: 앞 선이 닿은 꼭짓점에서 다음 꼭짓점으로 선이 이어짐
        g = easeOut((build - from - model.at[j] * dur * 0.74) / (dur * 0.26));
        if (g <= 0) continue;
        x2 = mix(x1, x2, g); y2 = mix(y1, y2, g); z2 = mix(z1, z2, g);
        hot = Math.max(hot, 1 - g);
        al *= 1 + (1 - g) * 1.6;
      }
      // 카메라를 지나친 부분은 잘라 냄
      if (z1 < NEAR && z2 < NEAR) continue;
      var c;
      if (z1 < NEAR) { c = (NEAR - z1) / (z2 - z1); x1 = mix(x1, x2, c); y1 = mix(y1, y2, c); z1 = NEAR; }
      else if (z2 < NEAR) { c = (NEAR - z2) / (z1 - z2); x2 = mix(x2, x1, c); y2 = mix(y2, y1, c); z2 = NEAR; }
      var k1 = CAM / z1, k2 = CAM / z2;
      if (cam !== CAM) ctx.lineWidth = clamp(1.1 * Math.sqrt((k1 + k2) / 2), 1, 4);

      ctx.strokeStyle = "rgba(" + (live || build !== null
        ? Math.round(mix(64, 170, hot)) + "," + Math.round(mix(123, 203, hot)) + ",255"
        : (tw > 0.6 && depth < 0.1 ? "110,158,255" : BLUE)) + "," + clamp(al, 0.05 * fade, 0.95 * fade) + ")";
      line(mx + x1 * scale * k1, my + y1 * scale * k1, mx + x2 * scale * k2, my + y2 * scale * k2);
    }
  }

  function arc(r, a0, len, alpha, width, color) {
    if (len <= 0 || r <= 0) return;
    ctx.strokeStyle = "rgba(" + (color || BLUE) + "," + Math.min(alpha, 1) + ")";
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

  // 링마다 다른 시점에 한 번씩 활성화됨 (밝아지고, 조금 커지고, 회전이 빨라짐)
  function pulse(i) {
    if (!live || gauge > 0) return 0;
    var x = ((time + 5.6 - i * 1.03) % 5.6) / 1.5;
    if (x >= 1) return 0;
    var v = Math.sin(Math.PI * x);
    return v * v * live;
  }

  function draw(now) {
    var t = (now - start) / 1000;
    var dt = clamp((now - last) / 1000, 0, 0.05);
    last = now;

    // 메인 자리에서 다시 형성되는 중이면 스스로 진행
    if (auto) {
      auto.t += dt;
      build = Math.max(0, auto.t / auto.dur * BUILD);
      if (build >= BUILD) { build = null; auto = null; }
    }

    time += dt * SPEED;
    // 형성되는 동안에는 빠르게 돌다가 안정됨 / 클릭하면 순간적으로 빨라짐
    var hurry = (build === null ? 1 : 1 + 3.2 * Math.pow(1 - clamp(build / BUILD, 0, 1), 1.5)) * (1 + boost * 6);
    var sway = 1 + live * 0.45 * Math.sin(time * 0.85);  // 와이어 회전에 완급을 줌
    var pu = { inner: pulse(0), tri: pulse(1), seg: pulse(2), mid: pulse(3), tick: pulse(4), outer: pulse(5) };
    for (key in SPIN) {
      var v = mix(SPIN[key][0], SPIN[key][1], live);
      ang[key] += dt * SPEED * v * hurry * (pu[key] === undefined ? sway * (1 - gauge * 0.35) : (1 + pu[key] * 2.4) * (1 - gauge));
    }
    level += (levelTo - level) * (1 - Math.exp(-dt * 28));
    hitTo *= Math.exp(-dt * 6);
    hit += (hitTo - hit) * (1 - Math.exp(-dt * 22));

    var act = reduce || build !== null || staged ? 1 : easeOut(t / 0.6);  // 처음 켜지는 정도

    // 부드러운 추종 (빠르게 따라가지 않도록)
    var f = 1 - Math.exp(-dt * (2.6 + live * 2.4));
    sx += (tx - sx) * f;
    sy += (ty - sy) * f;
    near += (nearT - near) * (1 - Math.exp(-dt * 3.2));

    ctx.clearRect(0, 0, W, H);
    if (act <= 0 || fade <= 0 || build === 0) return;

    var a = act * (1 + near * 0.3 + flash * 0.9) * fade;
    var grow = 1 + near * 0.03 + surge * 0.04;
    var flying = cam !== CAM;

    ctx.save();
    ctx.globalCompositeOperation = "lighter";

    // 1) 은은한 배경 빛
    var gl = part(0, 0.9), gr = Math.min(R * 1.3 * (cam > 0.6 ? CAM / cam : CAM / 0.6), Math.max(W, H));
    var glow = ctx.createRadialGradient(cx, cy, 0, cx, cy, gr);
    glow.addColorStop(0, "rgba(" + BLUE + "," + (0.1 + live * 0.03 + near * 0.04 + flash * 0.1) * act * gl * fade + ")");
    glow.addColorStop(1, "rgba(" + BLUE + ",0)");
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, W, H);

    // 2) 중앙 와이어프레임: X축·Y축으로 함께 회전, 안쪽 도형은 반대 방향
    var ws = R * mix(0.52, 0.575, live) * (0.88 + 0.12 * act);
    if (build !== null) ws *= reduce ? 0.9 + 0.1 * part(0, 1.1) : mix(0.3, 1, backOut((build - 0.05) / 1.15));
    ws *= 1 + live * 0.022 * Math.sin(time * 1.3) + hit * 0.05 + surge * 0.09;
    var wa = a * (1 + hit * 0.8);
    var off = 5 + live * R * 0.03, ox = sx * off, oy = sy * off;
    ctx.lineWidth = mix(1.1, 1.35, live);
    drawWire(sphere, ws, 0.38 + ang.wx + sy * mix(0.2, 0.75, live), 0.6 + ang.wy + sx * mix(0.3, 1.1, live), wa, ox, oy, 0.12, 1.0);
    drawWire(octa, ws * 0.5, 0.2 + ang.ox - sy * mix(0.15, 0.5, live), ang.oy - sx * mix(0.2, 0.7, live), wa * (0.9 + hit * 0.5), ox, oy, 0, 0.5);

    // 3) 원형 HUD: 링마다 방향과 속도가 모두 다름 (안쪽 → 바깥쪽)
    ctx.translate(cx + sx * off * 0.6, cy + sy * off * 0.6);
    if (live && !flying) {
      // 원판 전체가 공간 안에서 살짝 기울어짐
      var tX = live * (sy * 0.34 + 0.1 * Math.sin(time * 0.52)), tY = live * (sx * 0.42 + 0.13 * Math.sin(time * 0.39 + 1));
      ctx.transform(Math.cos(tY), Math.sin(tX) * Math.sin(tY), 0, Math.cos(tX), 0, 0);
    }

    var p1 = hudPart(0.6, 0.45), p2 = hudPart(0.72, 0.4), p3 = hudPart(0.8, 0.45), p4 = hudPart(0.9, 0.45), p5 = hudPart(0.95, 0.5), p6 = hudPart(1.05, 0.45);
    // 게이지일 때: 전체는 어둡게 두고, 채워진 만큼만 12시 방향부터 시계 방향으로 밝게 겹쳐 그림
    var dim = 1 - gauge * 0.4, on = gauge * (1.5 + hit * 0.5), LIT = "118,166,255";
    function fill(r, rot, parts, gap, alpha, width) {
      if (!gauge) return;
      var step = TAU / parts;
      for (var i = 0; i < parts; i++) arc(r, rot + i * step, (step - gap) * clamp(level * parts - i, 0, 1), alpha * on, width, LIT);
    }
    function lamp(i, n) { return dim + on * clamp((level * n - i) * 1.6, 0, 1); }  // n개 중 i번째 표시등
    // 클릭 후: 바깥쪽 링부터 카메라를 지나 화면 밖으로 나감
    function size(k, p, z) {
      var s = grow * (1 + pu[k] * 0.03) * mix(reduce ? 0.96 : 0.72, 1, backOut(p));
      if (flying) { if (cam + z < 0.08) return 0; s *= (CAM + z) / (cam + z); }
      return s;
    }
    function lw(w, s) { return flying ? Math.min(w * Math.sqrt(s), 5) : w; }
    function br(k) { return 1 + pu[k] * 0.9; }
    function turn(k, p, d) { return ang[k] - (reduce ? 0 : (1 - p) * d); }
    var s;

    if ((s = size("inner", p1, 0.3))) {                                      // 안쪽 원: 반시계
      ring(R * 0.64 * s, turn("inner", p1, -1.6), 3, 0.22 + pu.inner * 0.5, 0.3 * a * p1 * br("inner") * dim, lw(1, s), p1);
      fill(R * 0.64 * s, turn("inner", p1, -1.6), 3, 0.22, 0.3 * a, 1);
    }

    if ((s = size("tri", p2, 0.2))) {                                        // 삼각 표시: 시계
      for (var q = 0; q < 4; q++) {
        ctx.fillStyle = "rgba(" + LIGHT + "," + Math.min(1, 0.45 * a * p2 * br("tri") * lamp(q, 4)) + ")";
        var qa = turn("tri", p2, 1.2) + (q * TAU) / 4, rm = R * (0.72 + (1 - p2) * 0.12) * s;
        ctx.save();
        ctx.translate(Math.cos(qa) * rm, Math.sin(qa) * rm);
        ctx.rotate(qa + Math.PI / 2);
        ctx.scale(mix(1, s, flying ? 1 : 0) * (1 + live * 0.25), mix(1, s, flying ? 1 : 0) * (1 + live * 0.25));
        ctx.beginPath();
        ctx.moveTo(0, -3.5);
        ctx.lineTo(3, 2.5);
        ctx.lineTo(-3, 2.5);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
    }

    if ((s = size("seg", p3, 0.08))) {                                       // 분할된 곡선: 시계 (게이지일 때는 이어진 원)
      var sg = mix(TAU / 3 - 1.15 + live * 0.32 * Math.sin(time * 0.8), 0.05, gauge), sr = turn("seg", p3, 2.4), sw = mix(1.5, 2, live);
      ring(R * 0.86 * s, sr, 3, sg, 0.6 * a * p3 * br("seg") * (1 - gauge * 0.58), lw(sw, s), p3);
      fill(R * 0.86 * s, sr, 3, sg, 0.07 * a, 13);        // 채워진 부분의 은은한 빛
      fill(R * 0.86 * s, sr, 3, sg, 0.6 * a, sw + 1.4 * gauge);
    }
    if ((s = size("mid", p4, -0.05))) {                                      // 중간 원: 반시계, 가장 느리게
      ring(R * 1.0 * s, turn("mid", p4, -1.4), 4, 0.12 + pu.mid * 0.3, 0.3 * a * p4 * br("mid") * dim, lw(1, s), p4);
      fill(R * 1.0 * s, turn("mid", p4, -1.4), 4, 0.12, 0.3 * a, 1);
    }

    if ((s = size("tick", p5, -0.18))) {                                     // 눈금: 시계
      var ticks = 96, rT = R * 1.09 * s, tr = ang.tick, lit = level * ticks;
      ctx.lineWidth = lw(1, s);
      ctx.strokeStyle = "rgba(" + BLUE + "," + Math.min(1, 0.42 * a * br("tick") * dim) + ")";
      ctx.beginPath();
      for (var i = 0; i < Math.floor(ticks * p5 * act); i++) {
        var an = tr + (i / ticks) * TAU, l = (i % 8 === 0 ? R * 0.055 : R * 0.024) * s;
        // 인트로: 눈금을 따라 길이가 차례로 변함
        if (live) l *= 1 + live * 0.7 * Math.pow(Math.max(0, Math.cos(i / ticks * TAU - time * 1.1)), 6);
        ctx.moveTo(Math.cos(an) * rT, Math.sin(an) * rT);
        ctx.lineTo(Math.cos(an) * (rT + l), Math.sin(an) * (rT + l));
      }
      ctx.stroke();
      if (gauge) {                                                           // 채워진 눈금: 하나씩 켜지고, 맨 앞쪽이 길어짐
        ctx.strokeStyle = "rgba(" + LIT + "," + Math.min(1, 0.5 * a * on) + ")";
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        for (i = 0; i < Math.floor(lit + 0.02); i++) {
          an = tr + (i / ticks) * TAU;
          l = (i % 8 === 0 ? R * 0.055 : R * 0.03) + R * 0.05 * gauge * Math.exp((i - lit) * 0.45) * (level < 0.995 ? 1 : 0);
          ctx.moveTo(Math.cos(an) * rT, Math.sin(an) * rT);
          ctx.lineTo(Math.cos(an) * (rT + l), Math.sin(an) * (rT + l));
        }
        ctx.stroke();
      }
    }

    if ((s = size("outer", p6, -0.32))) {                                    // 바깥 곡선: 반시계
      var ro = turn("outer", p6, -2), r5 = R * 1.26 * s, wide = live * 0.2 * (1 + Math.sin(time * 0.6));
      for (var m = 0; m < 2; m++) {
        arc(r5, ro + m * Math.PI, (0.42 + wide) * p6, 0.6 * a * p6 * br("outer") * lamp(m, 2), lw(mix(1.6, 2.2, live), s), LIGHT);
        arc(r5, ro + m * Math.PI + 0.6 + wide, 0.9 * p6, 0.24 * a * p6 * br("outer") * lamp(m, 2), lw(1, s));
      }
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
    cam: CAM,
    // 캔버스를 인트로 무대로 옮기고 조립 시작 상태로 만듦
    begin: function (el, frameFn) {
      stage = el;
      staged = true;
      onFrame = frameFn;
      build = 0;
      live = reduce ? 0.4 : 1;
      hud = 0;
      gauge = 1;
      level = levelTo = hit = hitTo = 0;
      ang.inner = ang.seg = ang.mid = ang.tick = -Math.PI / 2;  // 게이지는 12시 방향에서 시작
      canvas.classList.add("is-staged");
      canvas.style.left = canvas.style.top = "0";
      canvas.style.opacity = "1";
      el.appendChild(canvas);
      schedule();
    },
    // 무대 왼쪽 위 기준 중심 좌표와 반지름
    place: function (x, y, r) {
      R = r;
      sizeCanvas(r);
      canvas.style.transform = "translate(" + (x - W / 2).toFixed(2) + "px," + (y - H / 2).toFixed(2) + "px)";
    },
    // 와이어프레임과 원형 HUD의 형성 진행도 (null이면 완성)
    build: function (sec, hudSec) { build = sec; hud = hudSec === undefined ? null : hudSec; },
    // 게이지: 목표 채움(0~1)과 게이지 상태(1 → 0이면 회전형 HUD로 전환). 현재 채워진 정도를 돌려줌
    fill: function (to, g) { levelTo = to; gauge = g; return level; },
    surge: function (v) { surge = v; },
    // 이미지 하나가 흡수됨
    absorb: function () { hitTo = Math.min(1, hitTo + 0.4); },
    pointer: function (x, y, n) { tx = x; ty = y; nearT = n; },
    // 확장 시작: 화면 전체를 덮는 캔버스로 바꿈 (x, y는 브라우저 창 기준 중심)
    open: function (x, y, w, h) {
      build = hud = null;
      gauge = hit = hitTo = surge = 0;
      W = w; H = h; cx = x; cy = y;
      var d = Math.min(DPR, Math.sqrt(5.2e6 / (w * h)));  // 큰 화면에서도 부담 없게
      canvas.style.width = w + "px";
      canvas.style.height = h + "px";
      canvas.width = Math.round(w * d);
      canvas.height = Math.round(h * d);
      ctx.setTransform(d, 0, 0, d, 0, 0);
      canvas.style.transform = "none";
      canvas.classList.add("is-open");
    },
    // 확장 진행: 카메라 거리, 밝기, HUD 가속, 전체 투명도
    fly: function (c, fl, bo, fa) { cam = c; flash = fl; boost = bo; fade = fa; },
    // 인트로를 끝내고 메인 자리로 돌려놓음. delay초 뒤 dur초 동안 처음부터 다시 형성 (생략하면 바로 표시)
    end: function (delay, dur) {
      stage = null;
      onFrame = null;
      cam = CAM;
      fade = 1;
      flash = boost = live = gauge = hit = hitTo = surge = 0;
      hud = null;
      tx = ty = sx = sy = near = nearT = 0;
      build = dur ? 0 : null;
      auto = dur ? { t: -delay, dur: dur } : null;
      canvas.classList.remove("is-staged", "is-open");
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
