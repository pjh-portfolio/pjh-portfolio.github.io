/* 카테고리 필터 + 작품 목록 + 영상 재생 */
(function () {
  "use strict";

  /* ---------- 메인 페이지: 작품 목록 ---------- */
  var grid = document.getElementById("works-grid");
  var filter = document.getElementById("filter");

  if (grid && filter && typeof PROJECTS !== "undefined") {
    var validIds = CATEGORIES.map(function (c) { return c.id; });

    function escapeHtml(text) {
      return String(text).replace(/[&<>"']/g, function (ch) {
        return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch];
      });
    }

    function workHtml(p) {
      return (
        '<article class="work">' +
          '<a href="' + escapeHtml(p.page) + '">' +
            '<div class="work-thumb">' +
              '<img src="' + escapeHtml(p.thumbnail) + '" alt="' + escapeHtml(p.title) + ' 썸네일" loading="lazy">' +
            "</div>" +
            '<div class="work-meta">' +
              '<h2 class="work-title">' + escapeHtml(p.title) + "</h2>" +
              '<p class="work-type">' + escapeHtml(p.type) + "</p>" +
            "</div>" +
          "</a>" +
        "</article>"
      );
    }

    function render(categoryId) {
      var list = categoryId === "all"
        ? PROJECTS
        : PROJECTS.filter(function (p) { return p.category === categoryId; });

      grid.innerHTML = list.length
        ? list.map(workHtml).join("")
        : '<p class="coming-soon">COMING SOON</p>';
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

    // 카테고리 버튼 만들기
    filter.querySelector("ul").innerHTML = CATEGORIES.map(function (c) {
      return '<li><button type="button" data-category="' + c.id + '" aria-pressed="false">' + c.label + "</button></li>";
    }).join("");

    var current = currentFromHash();
    setActive(current);
    render(current);

    filter.addEventListener("click", function (e) {
      var btn = e.target.closest("button[data-category]");
      if (!btn) return;
      var next = btn.getAttribute("data-category");
      if (next === current) return;
      current = next;
      setActive(current);

      // 주소에 선택한 카테고리를 남겨 두면 상세 페이지에서 뒤로 가기 했을 때 그대로 유지됩니다.
      var url = current === "all" ? window.location.pathname : "#" + current;
      if (window.history && window.history.replaceState) {
        window.history.replaceState(null, "", url);
      }

      grid.classList.add("is-fading");
      window.setTimeout(function () {
        render(current);
        grid.classList.remove("is-fading");
      }, 250);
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
})();
