// The "Next free game in" timer on the home and welcome pages. free-games/home.js writes its HTML,
// with the time in data-next. Without JavaScript the page shows that time as plain text instead.
(function () {
  var box = document.getElementById("countdown");
  if (!box) return;
  var next = new Date(box.dataset.next);
  var part = function (name) { return box.querySelector("[data-" + name + "]"); };
  var clock = box.querySelector("[role=timer]");
  var timer;

  function show() {
    var left = Math.ceil((next - Date.now()) / 1000);
    // Live on Epic, but this page only gets the new game when it's rebuilt, usually a few minutes
    // later. Until then it checks once a minute for the rebuilt page, and reloads when it's there.
    if (left <= 0) {
      clearInterval(timer);
      part("running").hidden = true;
      part("live").hidden = false;
      waitForRebuild();
      return;
    }
    var pad = function (n) { return String(n).padStart(2, "0"); };
    var days = Math.floor(left / 86400);
    clock.textContent =
      (days ? days + "d " : "") + pad(Math.floor(left / 3600) % 24) + "h " + pad(Math.floor(left / 60) % 60) + "m " + pad(left % 60) + "s";
  }

  // The rebuilt page has a later data-next. Gives up after an hour; the link to Epic stays.
  function waitForRebuild() {
    var tries = 0;
    var check = setInterval(async function () {
      if (++tries > 60) return clearInterval(check);
      try {
        var res = await fetch(location.pathname + "?rebuilt=" + Date.now(), { cache: "no-store" });
        var later = /data-next="([^"]+)"/.exec(await res.text());
        if (later && new Date(later[1]) > next) {
          clearInterval(check);
          location.reload();
        }
      } catch (err) {
        // Offline for a moment: try again next minute.
      }
    }, 60000);
  }

  part("clock").hidden = false;
  timer = setInterval(show, 1000);
  show();
})();
