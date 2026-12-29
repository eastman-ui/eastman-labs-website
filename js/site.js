/* Adds tabs, carousel buttons, the picture viewer and the nav marker.
   Without this script every section still shows, the picture rows scroll,
   and each picture links to its full-size file. */
(function () {
  "use strict";

  var ARROWS = { prev: "M15 5l-7 7 7 7", next: "M9 5l7 7-7 7" };
  var reduce = window.matchMedia("(prefers-reduced-motion: reduce)");

  function each(sel, fn, root) {
    Array.prototype.forEach.call((root || document).querySelectorAll(sel), fn);
  }

  function el(tag, attrs, parent) {
    var node = document.createElement(tag);
    Object.keys(attrs).forEach(function (k) { node.setAttribute(k, attrs[k]); });
    if (parent) parent.appendChild(node);
    return node;
  }

  /* Tabs ------------------------------------------------------------- */
  each("[data-tabs]", function (root) {
    var panels = Array.prototype.slice.call(root.querySelectorAll(".tab-panel"));
    var list = el("div", { role: "tablist", "class": "tablist", "aria-label": root.getAttribute("aria-label") });
    root.removeAttribute("aria-label");

    var tabs = panels.map(function (panel) {
      var tab = el("button", { type: "button", role: "tab", id: panel.id + "-tab", "aria-controls": panel.id }, list);
      tab.textContent = panel.querySelector("h3").textContent;
      panel.setAttribute("role", "tabpanel");
      panel.setAttribute("aria-labelledby", tab.id);
      return tab;
    });

    function select(i) {
      tabs.forEach(function (tab, n) {
        tab.setAttribute("aria-selected", String(n === i));
        tab.tabIndex = n === i ? 0 : -1;
        panels[n].hidden = n !== i;
      });
    }

    tabs.forEach(function (tab, i) {
      tab.addEventListener("click", function () { select(i); });
      tab.addEventListener("keydown", function (e) {
        var to = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: tabs.length - 1 }[e.key];
        if (to === undefined) return;
        e.preventDefault();
        to = (to + tabs.length) % tabs.length;
        select(to);
        tabs[to].focus();
      });
    });

    root.insertBefore(list, root.firstChild);
    root.classList.add("is-enhanced");
    select(0);
  });

  /* Carousels ---------------------------------------------------------- */
  each("[data-carousel]", function (root) {
    var track = root.querySelector(".track");
    var items = Array.prototype.slice.call(track.children);
    var name = track.getAttribute("aria-label");
    var stops = [0];
    var shown = -1;

    var bar = el("div", { "class": "controls", role: "group", "aria-label": name });
    var prev = arrow("prev", "Previous");
    var dots = el("div", { "class": "dots" }, bar);
    var next = arrow("next", "Next");
    var count = el("span", { "class": "count" }, bar);
    root.appendChild(bar);
    root.classList.add("is-enhanced");

    function arrow(dir, label) {
      var b = el("button", { type: "button", "class": "icon-btn", "aria-label": label }, bar);
      b.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="' + ARROWS[dir] + '"/></svg>';
      return b;
    }

    function nearest() {
      var x = track.scrollLeft;
      return stops.reduce(function (best, s, i) {
        return Math.abs(s - x) < Math.abs(stops[best] - x) ? i : best;
      }, 0);
    }

    function go(i) {
      i = Math.max(0, Math.min(stops.length - 1, i));
      track.scrollTo({ left: stops[i], behavior: reduce.matches ? "auto" : "smooth" });
    }

    function update() {
      var i = nearest();
      if (i === shown) return;
      shown = i;
      prev.setAttribute("aria-disabled", String(i === 0));
      next.setAttribute("aria-disabled", String(i === stops.length - 1));
      count.textContent = (i + 1) + " / " + stops.length;
      Array.prototype.forEach.call(dots.children, function (d, n) {
        if (n === i) d.setAttribute("aria-current", "true"); else d.removeAttribute("aria-current");
      });
    }

    /* A stop is a scroll position. Pictures that already fit need none. */
    function measure() {
      if (!track.clientWidth) return;
      var max = track.scrollWidth - track.clientWidth;
      var first = items[0].offsetLeft;
      stops = [];
      items.forEach(function (li) {
        var s = Math.min(li.offsetLeft - first, max);
        if (!stops.length || s - stops[stops.length - 1] > 4) stops.push(Math.max(0, s));
      });
      /* Keep the same buttons when the count is unchanged, so focus stays put. */
      if (dots.children.length !== stops.length) dots.textContent = "";
      if (!dots.children.length) stops.forEach(function (s, i) {
        var title = items[i].querySelector("h3").textContent;
        el("button", { type: "button", "class": "dot", "aria-label": "Go to " + title }, dots)
          .addEventListener("click", function () { go(i); });
      });
      var scrolls = stops.length > 1;
      bar.hidden = !scrolls;
      if (scrolls) track.tabIndex = 0; else track.removeAttribute("tabindex");
      shown = -1;
      update();
    }

    prev.addEventListener("click", function () { go(nearest() - 1); });
    next.addEventListener("click", function () { go(nearest() + 1); });
    track.addEventListener("scroll", update, { passive: true });
    track.addEventListener("keydown", function (e) {
      var to = { ArrowRight: nearest() + 1, ArrowLeft: nearest() - 1, Home: 0, End: stops.length - 1 }[e.key];
      if (to === undefined) return;
      e.preventDefault();
      go(to);
    });
    if (window.ResizeObserver) new ResizeObserver(measure).observe(track);
    measure();
  });

  /* Picture viewer --------------------------------------------------------- */
  var box = document.getElementById("lightbox");
  if (box && box.showModal) {
    var pic = box.querySelector(".lightbox-pic");
    var title = box.querySelector("#lightbox-title");
    var text = box.querySelector(".lightbox-text");
    var tally = box.querySelector(".lightbox-count");
    var back = box.querySelector("[data-prev]");
    var fwd = box.querySelector("[data-next]");
    var set = [];
    var at = 0;
    var touchX = null;

    var show = function (i) {
      if (i < 0 || i >= set.length) return;
      at = i;
      var link = set[i];
      var cap = link.parentNode.querySelector(".cap p");
      pic.textContent = "";
      el("img", { src: link.getAttribute("href"), alt: link.querySelector("img").alt }, pic);
      title.textContent = link.getAttribute("data-title");
      text.textContent = cap ? cap.textContent : "";
      tally.textContent = set.length > 1 ? (i + 1) + " of " + set.length : "";
      back.hidden = fwd.hidden = set.length < 2;
      back.setAttribute("aria-disabled", String(i === 0));
      fwd.setAttribute("aria-disabled", String(i === set.length - 1));
    };

    each("[data-zoom]", function (link) {
      link.setAttribute("aria-haspopup", "dialog");
      link.addEventListener("click", function (e) {
        if (e.ctrlKey || e.metaKey || e.shiftKey) return;
        e.preventDefault();
        var group = link.closest("[data-carousel], [data-gallery]");
        set = group ? Array.prototype.slice.call(group.querySelectorAll("[data-zoom]")) : [link];
        show(set.indexOf(link));
        box.showModal();
      });
    });

    back.addEventListener("click", function () { show(at - 1); });
    fwd.addEventListener("click", function () { show(at + 1); });
    box.querySelector("[data-close]").addEventListener("click", function () { box.close(); });
    box.addEventListener("keydown", function (e) {
      if (e.key === "ArrowLeft") show(at - 1);
      if (e.key === "ArrowRight") show(at + 1);
    });
    box.addEventListener("click", function (e) {
      if (e.target === box || e.target === pic || e.target.className === "lightbox-stage") box.close();
    });
    pic.addEventListener("touchstart", function (e) {
      touchX = e.touches.length === 1 ? e.touches[0].clientX : null;
    }, { passive: true });
    pic.addEventListener("touchend", function (e) {
      if (touchX === null) return;
      var dx = e.changedTouches[0].clientX - touchX;
      if (Math.abs(dx) > 45) show(at + (dx < 0 ? 1 : -1));
      touchX = null;
    });
    /* Go back to the picture the viewer ended on. */
    box.addEventListener("close", function () {
      if (set[at]) set[at].focus();
      pic.textContent = "";
    });
  }

  /* Mark the current section in the nav ---------------------------------------- */
  var nav = document.querySelector(".site-nav ul");
  var links = Array.prototype.slice.call(nav.querySelectorAll("a"));
  var targets = links.map(function (a) { return document.querySelector(a.getAttribute("href")); });
  var current = null;
  var queued = false;

  function mark() {
    queued = false;
    var line = window.innerHeight * 0.35;
    var found = null;
    var bestTop = -Infinity;
    var bottom = window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4;
    targets.forEach(function (t, i) {
      var top = t.getBoundingClientRect().top;
      /* Side-by-side sections share a top; the first one wins. */
      if (top <= line && top > bestTop + 1) { bestTop = top; found = links[i]; }
    });
    if (bottom) found = links[links.length - 1];
    if (found === current) return;
    if (current) current.removeAttribute("aria-current");
    current = found;
    if (!found) return;
    found.setAttribute("aria-current", "true");
    nav.scrollTo({ left: found.offsetLeft - (nav.clientWidth - found.offsetWidth) / 2, behavior: "auto" });
  }

  window.addEventListener("scroll", function () {
    if (!queued) { queued = true; window.requestAnimationFrame(mark); }
  }, { passive: true });
  window.addEventListener("resize", mark);
  mark();
})();
