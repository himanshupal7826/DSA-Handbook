/* =====================================================================
 * solutions/registry.js — on-demand loader for Solution Explorer journeys.
 *
 * index.js (small, always loaded) lists every journey; the full content of a
 * journey lives in solutions/<id>.js, which calls DSASolutions.register().
 * Loading uses <script> injection, so it works under file:// (no fetch).
 *
 *   DSASolutions.index()            → catalog entries (DSA_SOLUTION_INDEX)
 *   DSASolutions.byPattern(slug)    → catalog entries for one pattern
 *   DSASolutions.load(id)           → Promise<full problem>
 * ===================================================================== */
(function () {
  "use strict";
  var store = {}, pending = {};
  var base = (function () {
    var s = document.currentScript && document.currentScript.src;
    return s ? s.replace(/registry\.js(\?.*)?$/, "") : "assets/js/solutions/";
  })();

  function index() { return window.DSA_SOLUTION_INDEX || []; }
  function find(id) { return index().filter(function (p) { return p.id === id; })[0] || null; }

  function load(id) {
    if (store[id]) return Promise.resolve(store[id]);
    if (!/^[a-z0-9-]+$/.test(id || "")) return Promise.reject(new Error("Invalid problem id."));
    if (!find(id)) return Promise.reject(new Error("No Solution Explorer journey exists for “" + id + "” yet."));
    if (pending[id]) return pending[id].promise;
    var entry = {};
    entry.promise = new Promise(function (resolve, reject) {
      entry.resolve = resolve; entry.reject = reject;
      var el = document.createElement("script");
      el.src = base + id + ".js";
      el.async = true;
      var timer = setTimeout(function () { fail("Timed out loading the journey."); }, 15000);
      function fail(msg) { clearTimeout(timer); delete pending[id]; el.remove(); reject(new Error(msg)); }
      el.onerror = function () { fail("Could not load assets/js/solutions/" + id + ".js."); };
      el.onload = function () {
        clearTimeout(timer);
        if (store[id]) resolve(store[id]);
        else fail("The journey file loaded but did not register “" + id + "”.");
      };
      document.head.appendChild(el);
    });
    pending[id] = entry;
    return entry.promise;
  }

  window.DSASolutions = {
    register: function (p) {
      if (!p || !p.id) return;
      store[p.id] = p;
      if (pending[p.id]) { pending[p.id].resolve(p); delete pending[p.id]; }
    },
    index: index,
    find: find,
    byPattern: function (slug) { return index().filter(function (p) { return p.pattern === slug; }); },
    patternsCovered: function () {
      var s = {}; index().forEach(function (p) { s[p.pattern] = 1; }); return Object.keys(s);
    },
    load: load
  };
})();
