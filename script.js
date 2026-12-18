/* 작품 목록 · 카테고리 필터 · 영상 재생 · 페이지 전환 · 커서 */
(function () {
  "use strict";

  var root = document.documentElement;
  var hasData = typeof PROJECTS !== "undefined" && typeof CATEGORIES !== "undefined";
  var reduceMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var finePointer = window.matchMedia && window.matchMedia("(hover: hover) and (pointer: fine)").matches;

  var ARROW_UP_RIGHT =
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M7 17L17 7M9 7h8v8"/></svg>';
  var ARROW_RIGHT =
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="M4 12h15M13 6l6 6-6 6"/></svg>';
  var ARROW_LEFT =
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="M20 12H5M11 6l-6 6 6 6"/></svg>';

  function escapeHtml(text) {
    return String(text).replace(/[&<>"']/g, function (ch) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch];
    });
  }

  function categoryLabel(id) {
    if (!hasData) return "";
    for (var i = 0; i < CATEGORIES.length; i++) {
      if (CATEGORIES[i].id === id) return CATEGORIES[i].label;
    }
    return "";
  }

  /* ---------- 페이지 전환 ---------- */
  var curtain = document.querySelector(".page-curtain");

  if (curtain && !reduceMotion) {
    window.setTimeout(function () {
      root.classList.remove("is-entering");
    }, 900);

    document.addEventListener("click", function (e) {
      var a = e.target.closest("a[href]");
      if (!a) return;
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      if (a.target === "_blank" || a.hasAttribute("download")) return;
      var href = a.getAttribute("href");
      if (!href || href.charAt(0) === "#" || /^(https?:|mailto:|tel:)/i.test(href)) return;

      // 같은 페이지 안에서 카테고리만 바뀌는 링크는 전환 효과 없이 이동
      var url = new URL(a.href, window.location.href);
      if (url.pathname === window.location.pathname) return;

      e.preventDefault();
      root.classList.remove("is-entering");
      root.classList.add("is-leaving");
      window.setTimeout(function () {
        window.location.href = a.href;
      }, 420);
    });

    // 뒤로 가기로 돌아왔을 때 막이 남아 있지 않도록
    window.addEventListener("pageshow", function (e) {
      if (e.persisted) {
        root.classList.remove("is-leaving");
        root.classList.remove("is-entering");
      }
    });
  } else {
    root.classList.remove("is-entering");
  }

  /* ---------- 헤더: 스크롤하면 배경 생김 ---------- */
  var header = document.querySelector(".site-header");
  function onScroll() {
    if (header) header.classList.toggle("is-solid", window.scrollY > 24);
  }
  window.addEventListener("scroll", onScroll, { passive: true });
  onScroll();

  /* ---------- 큰 글자를 화면 폭에 맞추기 ---------- */
  var fitTargets = document.querySelectorAll("[data-fit]");

  function fitText() {
    for (var i = 0; i < fitTargets.length; i++) {
      var el = fitTargets[i];
      var inner = el.querySelector("[data-fit-inner]") || el;
      var avail = el.clientWidth;
      if (!avail) continue;
      el.style.fontSize = "100px";
      var w = inner.getBoundingClientRect().width;
      if (!w) continue;
      var size = Math.floor((100 * avail) / w * 1000) / 1000;
      var max = parseFloat(el.getAttribute("data-fit-max")) || 600;
      el.style.fontSize = Math.min(size, max) + "px";
    }
  }

  if (fitTargets.length) {
    fitText();
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(fitText);
    var fitTimer;
    window.addEventListener("resize", function () {
      window.clearTimeout(fitTimer);
      fitTimer = window.setTimeout(fitText, 80);
    });
  }

  /* ---------- 마퀴: 화면 폭만큼 글자 묶음을 복제해서 끊김 없이 흐르게 ---------- */
  var marqueeTrack = document.querySelector(".marquee-track");

  function setupMarquee() {
    if (!marqueeTrack) return;
    var groups = marqueeTrack.querySelectorAll(".marquee-group");
    if (!groups.length) return;
    var groupWidth = groups[0].getBoundingClientRect().width;
    if (!groupWidth) return;

    // (화면 폭 + 묶음 1개) 이상이 되도록 복제 → 이동 중 오른쪽에 빈 공간이 생기지 않음
    var needed = Math.ceil(window.innerWidth / groupWidth) + 1;
    for (var n = groups.length; n < needed; n++) {
      var copy = groups[0].cloneNode(true);
      copy.setAttribute("aria-hidden", "true");
      marqueeTrack.appendChild(copy);
    }

    // 묶음 1개 길이만큼 이동하면 처음과 똑같은 모습이 되므로 튀지 않고 반복됩니다
    var speed = 63;        // 1초에 63px (읽기 편한 느린 속도)
    var reducedSpeed = 18; // 모션 감소 설정 시 더 느리게
    marqueeTrack.style.setProperty("--marquee-shift", -groupWidth + "px");
    marqueeTrack.style.setProperty("--marquee-duration", (groupWidth / speed).toFixed(2) + "s");
    marqueeTrack.style.setProperty("--marquee-duration-reduced", (groupWidth / reducedSpeed).toFixed(2) + "s");
  }

  if (marqueeTrack) {
    setupMarquee();
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(setupMarquee);
    var marqueeTimer;
    window.addEventListener("resize", function () {
      window.clearTimeout(marqueeTimer);
      marqueeTimer = window.setTimeout(setupMarquee, 150);
    });
  }

  /* ---------- 스크롤 등장 효과 ---------- */
  var io = null;
  if ("IntersectionObserver" in window && !reduceMotion) {
    io = new IntersectionObserver(function (entries) {
      // 화면에 들어온 작품 + 빠르게 스크롤해서 이미 지나간 작품을 함께 보여 줍니다
      var batch = entries.filter(function (en) {
        return en.isIntersecting || en.boundingClientRect.bottom < 0;
      });
      batch.forEach(function (en, n) {
        en.target.style.transitionDelay = n * 110 + "ms";
        en.target.classList.add("is-in");
        io.unobserve(en.target);
      });
    }, { rootMargin: "0px 0px -8% 0px", threshold: 0.08 });
  }

  function reveal(nodes) {
    for (var i = 0; i < nodes.length; i++) {
      if (io) io.observe(nodes[i]);
      else nodes[i].classList.add("is-in");
    }
  }

  /* ---------- 메인 페이지: 작품 목록 ---------- */
  var grid = document.getElementById("works-grid");
  var filter = document.getElementById("filter");

  if (grid && filter && hasData) {
    var validIds = CATEGORIES.map(function (c) { return c.id; });
    var statusEl = document.getElementById("filter-status");
    var list = filter.querySelector(".filter-list");
    var indicator = document.createElement("span");
    indicator.className = "filter-indicator";

    function countFor(id) {
      if (id === "all") return PROJECTS.length;
      return PROJECTS.filter(function (p) { return p.category === id; }).length;
    }

    function workHtml(p) {
      // 카테고리를 고른 상태에서 작품을 누르면 그 카테고리를 주소에 남겨, 상세 페이지의 이전·다음 기준으로 씁니다. (ALL은 표시 없음)
      var from = current && current !== "all" ? "?from=" + encodeURIComponent(current) : "";
      return (
        '<article class="work">' +
          '<a href="' + escapeHtml(p.page + from) + '">' +
            '<div class="work-thumb">' +
              '<img src="' + escapeHtml(p.thumbnail) + '" alt="' + escapeHtml(p.title) + ' 썸네일" loading="lazy">' +
              '<span class="corner corner--tl" aria-hidden="true"></span>' +
              '<span class="corner corner--br" aria-hidden="true"></span>' +
            "</div>" +
            '<div class="work-meta">' +
              '<h2 class="work-title">' + escapeHtml(p.title) + '<span class="arrow">' + ARROW_UP_RIGHT + "</span></h2>" +
              '<p class="work-type">' + escapeHtml(p.type) + "</p>" +
              '<span class="label work-cat"><span class="dot" aria-hidden="true"></span>' + escapeHtml(categoryLabel(p.category)) + "</span>" +
            "</div>" +
          "</a>" +
        "</article>"
      );
    }

    function render(categoryId) {
      var items = categoryId === "all"
        ? PROJECTS
        : PROJECTS.filter(function (p) { return p.category === categoryId; });

      grid.innerHTML = items.length
        ? items.map(workHtml).join("")
        : '<p class="coming-soon"><strong>COMING SOON</strong><span class="label"><span class="dot" aria-hidden="true"></span>' +
          escapeHtml(categoryLabel(categoryId)) + "</span></p>";

      if (statusEl) {
        statusEl.innerHTML = '<span class="dot" aria-hidden="true"></span>SHOWING ' + items.length + " / " + PROJECTS.length;
      }

      reveal(grid.querySelectorAll(".work"));
    }

    function moveIndicator() {
      var active = filter.querySelector("button.is-active");
      if (!active) return;
      var listBox = list.getBoundingClientRect();
      var box = active.getBoundingClientRect();
      indicator.style.width = box.width + "px";
      indicator.style.transform = "translate(" + (box.left - listBox.left) + "px, " + (box.bottom - listBox.top - listBox.height) + "px)";
    }

    function setActive(categoryId) {
      var buttons = filter.querySelectorAll("button");
      for (var i = 0; i < buttons.length; i++) {
        var on = buttons[i].getAttribute("data-category") === categoryId;
        buttons[i].classList.toggle("is-active", on);
        buttons[i].setAttribute("aria-pressed", on ? "true" : "false");
      }
      moveIndicator();
    }

    function currentFromHash() {
      var id = window.location.hash.replace("#", "").toLowerCase();
      return validIds.indexOf(id) > -1 ? id : "all";
    }

    // 카테고리 버튼 만들기 (작품 개수는 자동으로 계산)
    list.innerHTML = CATEGORIES.map(function (c) {
      return (
        '<li><button type="button" data-category="' + c.id + '" aria-pressed="false">' +
          c.label + "<sup>" + countFor(c.id) + "</sup>" +
        "</button></li>"
      );
    }).join("");
    list.appendChild(indicator);

    var current = currentFromHash();
    var switching = false;
    setActive(current);
    render(current);

    window.addEventListener("resize", moveIndicator);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(moveIndicator);

    filter.addEventListener("click", function (e) {
      var btn = e.target.closest("button[data-category]");
      if (!btn) return;
      var next = btn.getAttribute("data-category");
      if (next === current || switching) return;
      current = next;
      setActive(current);

      // 주소에 선택한 카테고리를 남겨 두면, 상세 페이지에서 뒤로 가기 했을 때 그대로 유지됩니다.
      var url = current === "all" ? window.location.pathname : "#" + current;
      if (window.history && window.history.replaceState) {
        window.history.replaceState(null, "", url);
      }

      var section = document.getElementById("works");
      if (section && filter.getBoundingClientRect().top <= parseFloat(getComputedStyle(root).getPropertyValue("--header-h")) + 1) {
        var top = section.getBoundingClientRect().top + window.scrollY - parseFloat(getComputedStyle(root).getPropertyValue("--header-h"));
        window.scrollTo({ top: top, behavior: reduceMotion ? "auto" : "smooth" });
      }

      switching = true;
      grid.classList.add("is-leaving");
      window.setTimeout(function () {
        grid.classList.remove("is-leaving");
        render(current);
        switching = false;
      }, reduceMotion ? 0 : 280);
    });

    window.addEventListener("hashchange", function () {
      current = currentFromHash();
      setActive(current);
      render(current);
    });
  }

  /* ---------- 상세 페이지: 클릭하면 유튜브 플레이어로 전환 ---------- */
  var player = document.querySelector(".player[data-embed]");

  if (player) {
    var playButtons = document.querySelectorAll("[data-play]");

    function loadVideo() {
      if (player.querySelector("iframe")) return;
      var embed = player.getAttribute("data-embed");
      var iframe = document.createElement("iframe");
      iframe.src = embed + "?autoplay=1&rel=0&playsinline=1";
      iframe.title = player.getAttribute("data-title") || "YouTube video";
      iframe.allow = "accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share";
      iframe.referrerPolicy = "strict-origin-when-cross-origin";
      iframe.allowFullscreen = true;
      player.innerHTML = "";
      player.appendChild(iframe);
    }

    for (var j = 0; j < playButtons.length; j++) {
      playButtons[j].addEventListener("click", function () {
        loadVideo();
        player.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "center" });
      });
    }
  }

  /* ---------- 상세 페이지: 이전 / 다음 작품 ---------- */
  var pager = document.getElementById("work-pager");
  var projectId = document.body.getAttribute("data-project");

  if (pager && hasData && projectId) {
    var currentWork = null;
    for (var k = 0; k < PROJECTS.length; k++) {
      if (PROJECTS[k].id === projectId) currentWork = PROJECTS[k];
    }

    // 목록에서 작품을 누르기 직전에 선택했던 카테고리 (주소의 ?from= 값). 없거나 맞지 않으면 ALL 기준.
    var fromCat = "all";
    var fromMatch = /[?&]from=([^&#]+)/.exec(window.location.search);
    if (fromMatch && currentWork) {
      var wanted = decodeURIComponent(fromMatch[1]).toLowerCase();
      var known = typeof CATEGORIES !== "undefined" && CATEGORIES.some(function (c) { return c.id === wanted; });
      if (known && wanted !== "all" && currentWork.category === wanted) fromCat = wanted;
    }
    var fromQuery = fromCat === "all" ? "" : "?from=" + encodeURIComponent(fromCat);

    // 작품 목록으로 돌아가는 링크도 처음 선택했던 카테고리로
    var listHref = "index.html" + (fromCat === "all" ? "" : "#" + fromCat);
    var backLinks = document.querySelectorAll(".back-link, .breadcrumb a[href='index.html']");
    for (var bl = 0; bl < backLinks.length; bl++) backLinks[bl].setAttribute("href", listHref);

    // 선택한 카테고리의 작품만 (projects.js 목록 순서 그대로) 모아서 이동 순서로 사용
    var group = [];
    if (currentWork) {
      for (var g = 0; g < PROJECTS.length; g++) {
        if (fromCat === "all" || PROJECTS[g].category === fromCat) group.push(PROJECTS[g]);
      }
    }

    // 기준 목록에 작품이 하나뿐이면 이전·다음 영역을 비워 둡니다 (CSS에서 자동으로 숨김).
    if (currentWork && group.length > 1) {
      var pos = group.indexOf(currentWork);
      var prev = pos > 0 ? group[pos - 1] : null;
      var next = pos < group.length - 1 ? group[pos + 1] : null;

      var prevHtml = prev
        ? '<a class="pager-link pager-link--prev" href="' + escapeHtml(prev.page + fromQuery) + '">' +
            '<span class="label">PREV WORK</span>' +
            '<span class="pager-title">' + ARROW_LEFT + escapeHtml(prev.title) + "</span>" +
          "</a>"
        : '<span class="pager-link pager-link--prev is-disabled" aria-disabled="true">' +
            '<span class="label">PREV WORK</span>' +
            '<span class="pager-title">' + ARROW_LEFT + "</span>" +
          "</span>";

      var nextHtml = next
        ? '<a class="pager-link pager-link--next" href="' + escapeHtml(next.page + fromQuery) + '">' +
            '<span class="label">NEXT WORK</span>' +
            '<span class="pager-title">' + escapeHtml(next.title) + ARROW_RIGHT + "</span>" +
          "</a>"
        : '<span class="pager-link pager-link--next is-disabled" aria-disabled="true">' +
            '<span class="label">NEXT WORK</span>' +
            '<span class="pager-title">' + ARROW_RIGHT + "</span>" +
          "</span>";

      pager.innerHTML = prevHtml + nextHtml;
    }
  }

  /* ---------- 맨 위로 ---------- */
  var toTop = document.querySelector("[data-to-top]");
  if (toTop) {
    toTop.addEventListener("click", function () {
      window.scrollTo({ top: 0, behavior: reduceMotion ? "auto" : "smooth" });
    });
  }
})();
