/* admin.qupda.com/t.js — privacy-friendly visit tracking for the qupda.com sites.
   No cookies, no personal data. Counts page views (also Next.js navigation), keeps a
   "live now" count while the tab is open, and counts App Store / Google Play link clicks.
   Custom events: window.qupTrack("signup", { plan: "free" }) */
(function () {
  var w = window, d = document, n = navigator;
  if (w.__qupTracked) return;
  w.__qupTracked = true;

  var s = d.currentScript;
  var endpoint = (s && s.getAttribute("data-api")) || (s ? new URL(s.src).origin : "") + "/api/hit";
  var touch = n.maxTouchPoints > 1;
  var robot = !!n.webdriver;
  var first = true;
  var lastPath = null;

  function send(type, extra) {
    var body = { t: type, u: location.href, r: "", tc: touch, wd: robot };
    for (var k in extra) body[k] = extra[k];
    var data = JSON.stringify(body);
    try {
      if (n.sendBeacon && n.sendBeacon(endpoint, new Blob([data], { type: "text/plain" }))) return;
    } catch (e) {}
    try {
      fetch(endpoint, { method: "POST", body: data, keepalive: true, mode: "no-cors", headers: { "Content-Type": "text/plain" } });
    } catch (e) {}
  }

  function pageview() {
    var path = location.pathname + location.search;
    if (path === lastPath) return; // same page (e.g. only the #hash changed)
    lastPath = path;
    send("pageview", { r: first ? d.referrer : "" });
    first = false;
  }

  // Next.js and other single-page apps change pages with the History API
  ["pushState", "replaceState"].forEach(function (name) {
    var original = history[name];
    history[name] = function () {
      var result = original.apply(this, arguments);
      setTimeout(pageview, 0);
      return result;
    };
  });
  w.addEventListener("popstate", pageview);

  // "Live now": a small ping every minute while the tab is visible
  setInterval(function () {
    if (d.visibilityState === "visible") send("ping");
  }, 60000);
  d.addEventListener("visibilitychange", function () {
    if (d.visibilityState === "visible") send("ping");
  });

  // App Store / Google Play download buttons
  d.addEventListener(
    "click",
    function (e) {
      var a = e.target && e.target.closest && e.target.closest("a[href]");
      if (!a) return;
      var href = a.href || "";
      var name = /\/\/(apps|itunes)\.apple\.com\//.test(href) ? "app_store_click" : /\/\/play\.google\.com\//.test(href) ? "play_store_click" : null;
      if (name) send("event", { n: name, p: { href: href.slice(0, 100) } });
    },
    true
  );

  w.qupTrack = function (name, props) {
    send("event", { n: String(name), p: props || undefined });
  };

  pageview();
})();
