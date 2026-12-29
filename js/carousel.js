(function () {
  var carousels = document.querySelectorAll("[data-carousel]");
  carousels.forEach(function (root) {
    var track = root.querySelector(".carousel-track");
    var prev = root.querySelector("[data-carousel-prev]");
    var next = root.querySelector("[data-carousel-next]");
    var status = root.querySelector("[data-carousel-status]");
    if (!track || !prev || !next) return;

    function slides() {
      return Array.prototype.slice.call(track.querySelectorAll("img"));
    }

    function index() {
      var items = slides();
      var left = track.scrollLeft;
      var best = 0;
      var bestDist = Infinity;
      items.forEach(function (img, i) {
        var dist = Math.abs(img.offsetLeft - left);
        if (dist < bestDist) {
          bestDist = dist;
          best = i;
        }
      });
      return best;
    }

    function update() {
      var items = slides();
      var i = index();
      prev.disabled = i <= 0;
      next.disabled = i >= items.length - 1;
      if (status) status.textContent = (i + 1) + " of " + items.length;
    }

    function go(delta) {
      var items = slides();
      var i = Math.max(0, Math.min(items.length - 1, index() + delta));
      items[i].scrollIntoView({ behavior: "smooth", inline: "start", block: "nearest" });
    }

    prev.addEventListener("click", function () { go(-1); });
    next.addEventListener("click", function () { go(1); });
    track.addEventListener("scroll", update, { passive: true });
    update();
  });
})();
