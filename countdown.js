// The "Next free game in" timer on the home and welcome pages. free-games/home.js writes its HTML,
// with the time in data-next. Without JavaScript the page shows that time as plain text instead.
(function () {
  var box = document.getElementById("countdown");
  if (!box) return;
  var next = new Date(box.dataset.next);
  var part = function (name) { return box.querySelector("[data-" + name + "]"); };
  var timer;

  function show() {
    var left = Math.ceil((next - Date.now()) / 1000);
    // Live on Epic, but this page only gets the new game when it's rebuilt, a little later.
    if (left <= 0) {
      clearInterval(timer);
      part("running").hidden = true;
      part("live").hidden = false;
      return;
    }
    var values = { days: Math.floor(left / 86400), hours: Math.floor(left / 3600) % 24, minutes: Math.floor(left / 60) % 60, seconds: left % 60 };
    for (var name in values) part(name).textContent = String(values[name]).padStart(2, "0");
  }

  part("when").textContent =
    next.toLocaleString(undefined, { weekday: "long", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }) + " your time";
  part("clock").hidden = false;
  timer = setInterval(show, 1000);
  show();
})();
