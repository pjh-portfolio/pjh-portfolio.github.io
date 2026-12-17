/* 작품 목록 · 카테고리 필터 · 영상 재생 · 이전/다음 작품 */
(function () {
  "use strict";

  var hasData = typeof PROJECTS !== "undefined" && typeof CATEGORIES !== "undefined";

  var ARROW_UP_RIGHT =
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="M7 17L17 7M9 7h8v8"/></svg>';
  var ARROW_RIGHT =
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="M4 12h15M13 6l6 6-6 6"/></svg>';
  var ARROW_LEFT =
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="M20 12H5M11 6l-6 6 6 6"/></svg>';

  function escapeHtml(text) {
    return String(text).replace(/[&<>"']/g, function (ch) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch];
    });
  }

  function pad2(n) {
    return n < 10 ? "0" + n : String(n);
  }

  function categoryLabel(id) {
    if (!hasData) return "";
    for (var i = 0; i < CATEGORIES.length; i++) {
      if (CATEGORIES[i].id === id) return CATEGORIES[i].label;
    }
    return "";
  }

  /* ---------- 메인 페이지: 작품 목록 ---------- */
  var grid = document.getElementById("works-grid");
  var filter = document.getElementById("filter");

  if (grid && filter && hasData) {
    var validIds = CATEGORIES.map(function (c) { return c.id; });
    var statusEl = document.getElementById("filter-status");
    var totalEl = document.getElementById("total-count");

    if (totalEl) totalEl.textContent = pad2(PROJECTS.length);

    function countFor(id) {
      if (id === "all") return PROJECTS.length;
      return PROJECTS.filter(function (p) { return p.category === id; }).length;
    }

    function workHtml(p) {
      var number = pad2(PROJECTS.indexOf(p) + 1);
      return (
        '<article class="work">' +
          '<a href="' + escapeHtml(p.page) + '">' +
            '<div class="work-thumb">' +
              '<img src="' + escapeHtml(p.thumbnail) + '" alt="' + escapeHtml(p.title) + ' 썸네일" loading="lazy">' +
              '<span class="work-arrow">' + ARROW_UP_RIGHT + "</span>" +
            "</div>" +
            '<div class="work-meta">' +
              '<span class="num">' + number + "</span>" +
              "<div>" +
                '<h2 class="work-title">' + escapeHtml(p.title) + "</h2>" +
                '<p class="work-type">' + escapeHtml(p.type) + "</p>" +
              "</div>" +
              '<span class="label work-cat">' + escapeHtml(categoryLabel(p.category)) + "</span>" +
            "</div>" +
          "</a>" +
        "</article>"
      );
    }

    function revealCards() {
      var cards = grid.querySelectorAll(".work");
      for (var i = 0; i < cards.length; i++) {
        (function (card, delay) {
          card.style.transitionDelay = delay + "ms";
          window.requestAnimationFrame(function () {
            window.requestAnimationFrame(function () {
              card.classList.add("is-in");
            });
          });
        })(cards[i], i * 90);
      }
    }

    function render(categoryId) {
      var list = categoryId === "all"
        ? PROJECTS
        : PROJECTS.filter(function (p) { return p.category === categoryId; });

      grid.innerHTML = list.length
        ? list.map(workHtml).join("")
        : '<p class="coming-soon"><strong>COMING SOON</strong><span class="label">' +
          escapeHtml(categoryLabel(categoryId)) + "</span></p>";

      if (statusEl) {
        statusEl.textContent = list.length
          ? "SHOWING " + pad2(list.length) + " / " + pad2(PROJECTS.length)
          : "SHOWING 00 / " + pad2(PROJECTS.length);
      }

      revealCards();
    }

    function setActive(categoryId) {
      var buttons = filter.querySelectorAll("button");
      for (var i = 0; i < buttons.length; i++) {
        var on = buttons[i].getAttribute("data-category") === categoryId;
        buttons[i].classList.toggle("is-active", on);
        buttons[i].setAttribute("aria-pressed", on ? "true" : "false");
      }
    }

    function currentFromHash() {
      var id = window.location.hash.replace("#", "").toLowerCase();
      return validIds.indexOf(id) > -1 ? id : "all";
    }

    // 카테고리 버튼 만들기 (작품 개수를 작게 표시)
    filter.querySelector("ul").innerHTML = CATEGORIES.map(function (c) {
      return (
        '<li><button type="button" data-category="' + c.id + '" aria-pressed="false">' +
          c.label + "<sup>" + pad2(countFor(c.id)) + "</sup>" +
        "</button></li>"
      );
    }).join("");

    var current = currentFromHash();
    var switching = false;
    setActive(current);
    render(current);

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

      // 목록이 화면 위로 지나갔다면 목록 시작 위치로 부드럽게 이동
      var section = document.getElementById("works");
      if (section && section.getBoundingClientRect().top < 0) {
        section.scrollIntoView({ behavior: "smooth", block: "start" });
      }

      switching = true;
      grid.classList.add("is-leaving");
      window.setTimeout(function () {
        grid.classList.remove("is-leaving");
        render(current);
        switching = false;
      }, 260);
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
        player.scrollIntoView({ behavior: "smooth", block: "center" });
      });
    }
  }

  /* ---------- 상세 페이지: 이전 / 다음 작품 ---------- */
  var pager = document.getElementById("work-pager");
  var projectId = document.body.getAttribute("data-project");

  if (pager && hasData && projectId) {
    var idx = -1;
    for (var k = 0; k < PROJECTS.length; k++) {
      if (PROJECTS[k].id === projectId) idx = k;
    }

    if (idx > -1 && PROJECTS.length > 1) {
      var prev = PROJECTS[(idx - 1 + PROJECTS.length) % PROJECTS.length];
      var next = PROJECTS[(idx + 1) % PROJECTS.length];
      pager.innerHTML =
        '<a class="pager-link pager-link--prev" href="' + escapeHtml(prev.page) + '">' +
          '<span class="label">PREV WORK</span>' +
          '<span class="pager-title">' + ARROW_LEFT + escapeHtml(prev.title) + "</span>" +
        "</a>" +
        '<a class="pager-link pager-link--next" href="' + escapeHtml(next.page) + '">' +
          '<span class="label">NEXT WORK</span>' +
          '<span class="pager-title">' + escapeHtml(next.title) + ARROW_RIGHT + "</span>" +
        "</a>";
    }
  }

  /* ---------- 맨 위로 ---------- */
  var toTop = document.querySelector("[data-to-top]");
  if (toTop) {
    toTop.addEventListener("click", function () {
      window.scrollTo({ top: 0, behavior: "smooth" });
    });
  }
})();
