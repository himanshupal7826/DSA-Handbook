/* =====================================================================
 * srs.js — Smart Revision engine (spaced repetition for the 100 patterns).
 * Pure logic + localStorage persistence; no DOM. Used by revision-planner.html,
 * solution-explorer.html, pattern.html and dsa.html.
 *
 * Storage key "dsa-revision" (separate from "dsa-progress", which it syncs to):
 * {
 *   v: 1,
 *   settings: { ladder:[1,3,7,14,30,60], again:1, hard:2, easyMin:14,
 *               dailyLimit:5, minutesPerReview:15, newPerWeek:3 },
 *   records: { <slug>: {
 *       patternId, learnedAt, nextReviewAt, lastReviewedAt,   // "YYYY-MM-DD"
 *       level,            // ladder steps completed (0 right after learning)
 *       revisionCount,    // total revision sessions completed
 *       confidenceRating, // last rating: again|hard|good|easy
 *       lapses,           // times rated "again"
 *       masteryStatus,    // learning | reviewing | mastered
 *       reviewHistory: [{ at, day, rating, solved, level, interval, problem }]
 *   } }
 * }
 *
 * Scheduling rules (documented to the learner in the planner's Settings tab):
 *   learned → Revision 1 after ladder[0] days (default: next day)
 *   Again → back 2 ladder steps, revise after `again` days (1)
 *   Hard  → stay on this step, revise after `hard` days (2)
 *   Good  → one step up the ladder: 1 → 3 → 7 → 14 → 30 → 60 days
 *   Easy  → two steps up, and at least `easyMin` days (14)
 *   Weak pattern (≥2 "again" in the last 5, or avg confidence of the last 3 < 2.5)
 *         → Good/Easy gaps are halved, so it comes back more often.
 *   Mastered = completed ≥5 ladder steps, last two ratings Good/Easy, not weak.
 *   Opening a page never changes mastery — only rated revision sessions do.
 * ===================================================================== */
(function () {
  "use strict";

  var KEY = "dsa-revision";
  var RATINGS = ["again", "hard", "good", "easy"];
  var SCORE = { again: 1, hard: 2, good: 3, easy: 4 };
  var DEFAULTS = { ladder: [1, 3, 7, 14, 30, 60], again: 1, hard: 2, easyMin: 14, dailyLimit: 5, minutesPerReview: 15, newPerWeek: 3 };
  var MASTERY_LEVEL = 5;

  /* ----------------------------- dates ----------------------------- */
  var clock = function () { return new Date(); };
  function fmt(d) {
    return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
  }
  function parse(s) { var p = String(s).split("-"); return new Date(+p[0], +p[1] - 1, +p[2], 12); } // noon: DST-safe
  function today() { return fmt(clock()); }
  function addDays(s, n) { var d = parse(s); d.setDate(d.getDate() + n); return fmt(d); }
  function diffDays(a, b) { return Math.round((parse(b) - parse(a)) / 86400000); } // b − a

  /* ---------------------------- storage ---------------------------- */
  var listeners = [];
  function load() {
    var s;
    try { s = JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { s = {}; }
    if (!s.records || typeof s.records !== "object") s.records = {};
    s.settings = normSettings(s.settings);
    s.v = 1;
    return s;
  }
  function save(s) {
    try { localStorage.setItem(KEY, JSON.stringify(s)); }
    catch (e) { R.lastError = "Could not save revision data (storage full or disabled)."; }
    fire();
  }
  function fire() { listeners.forEach(function (fn) { try { fn(); } catch (e) {} }); }
  window.addEventListener("storage", function (e) { if (e.key === KEY) fire(); }); // other tabs

  function normSettings(st) {
    st = st || {};
    var out = {};
    Object.keys(DEFAULTS).forEach(function (k) { out[k] = st[k] != null ? st[k] : DEFAULTS[k]; });
    var lad = (Array.isArray(out.ladder) ? out.ladder : DEFAULTS.ladder)
      .map(function (x) { return Math.max(1, Math.min(365, Math.round(+x) || 1)); });
    lad.sort(function (a, b) { return a - b; });
    out.ladder = lad.length ? lad : DEFAULTS.ladder.slice();
    ["again", "hard", "easyMin", "dailyLimit", "minutesPerReview", "newPerWeek"].forEach(function (k) {
      var v = Math.round(+out[k]); out[k] = isFinite(v) && v >= 0 ? v : DEFAULTS[k];
    });
    out.again = Math.max(1, out.again); out.hard = Math.max(1, out.hard); out.dailyLimit = Math.max(1, out.dailyLimit);
    return out;
  }

  /* --------------------------- helpers ----------------------------- */
  function patterns() { return window.DSA_PATTERNS || []; }
  function patternBySlug(slug) { return patterns().filter(function (p) { return p.slug === slug; })[0]; }
  function statusFor(rec) {
    if (!rec) return "new";
    var h = rec.reviewHistory || [];
    var last2 = h.slice(-2).map(function (x) { return x.rating; });
    if (rec.level >= MASTERY_LEVEL && last2.length === 2 && last2.every(function (r) { return r === "good" || r === "easy"; }) && !isWeak(rec)) return "mastered";
    return rec.level >= 2 ? "reviewing" : "learning";
  }
  function isWeak(rec) {
    var h = (rec && rec.reviewHistory) || [];
    if (!h.length) return false;
    var last5 = h.slice(-5), againCount = last5.filter(function (x) { return x.rating === "again"; }).length;
    var last3 = h.slice(-3), avg = last3.reduce(function (a, x) { return a + SCORE[x.rating]; }, 0) / last3.length;
    return againCount >= 2 || (last3.length >= 2 && avg < 2.5) || (h.length === 1 && h[0].rating === "again");
  }
  function syncProgress(slug, prevStatus, nextStatus) {
    var P = window.DSAProgress; if (!P) return;
    try {
      if (nextStatus === "mastered") P.setRevision(slug, "mastered");
      else if (prevStatus === "mastered" || P.getRevision(slug) === "new") P.setRevision(slug, "learning");
    } catch (e) {}
  }

  /* Compute the next interval (days) and level for a rating — pure. */
  function schedule(rec, rating, settings) {
    var L = settings.ladder, top = L.length - 1, level = rec ? rec.level : 0, days;
    var weak = rec ? isWeak(rec) : false;
    if (rating === "again") { level = Math.max(0, level - 2); days = settings.again; }
    else if (rating === "hard") { days = settings.hard; }
    else if (rating === "good") { level = level + 1; days = L[Math.min(level, top)]; }
    else { level = level + 2; days = Math.max(settings.easyMin, L[Math.min(level, top)]); }
    if (weak && (rating === "good" || rating === "easy")) days = Math.max(1, Math.ceil(days / 2));
    return { level: level, days: days };
  }

  /* Pre-compute what each rating would do, for the rating buttons. */
  function preview(slug) {
    var s = load(), rec = s.records[slug], t = today(), out = {};
    RATINGS.forEach(function (r) {
      var sc = schedule(rec, r, s.settings);
      out[r] = { days: sc.days, date: addDays(t, sc.days), level: sc.level };
    });
    return out;
  }

  /* ---------------------------- mutations --------------------------- */
  function markLearned(slug, opts) {
    if (!patternBySlug(slug)) return null;
    var s = load();
    if (s.records[slug]) return s.records[slug];
    var day = (opts && opts.day) || today();
    var first = (opts && opts.firstGap) || s.settings.ladder[0];
    var rec = {
      patternId: slug, learnedAt: day, nextReviewAt: addDays(day, first), lastReviewedAt: null,
      level: 0, revisionCount: 0, confidenceRating: null, lapses: 0, masteryStatus: "learning",
      reviewHistory: [], source: (opts && opts.source) || "manual"
    };
    s.records[slug] = rec;
    save(s);
    syncProgress(slug, "new", "learning");
    return rec;
  }

  function unlearn(slug) {
    var s = load();
    if (!s.records[slug]) return;
    delete s.records[slug];
    save(s);
  }

  /* Record a completed revision session. opts: { solved: yes|hints|no|skipped, problem } */
  function review(slug, rating, opts) {
    if (RATINGS.indexOf(rating) === -1) throw new Error("rating must be one of " + RATINGS.join(", "));
    if (!patternBySlug(slug)) return null;
    opts = opts || {};
    var s = load();
    if (!s.records[slug]) { markLearned(slug, { source: "revision" }); s = load(); }
    var rec = s.records[slug], t = today();
    var prevStatus = rec.masteryStatus;
    var sc = schedule(rec, rating, s.settings);
    rec.level = sc.level;
    rec.revisionCount = (rec.revisionCount || 0) + 1;
    rec.confidenceRating = rating;
    if (rating === "again") rec.lapses = (rec.lapses || 0) + 1;
    rec.lastReviewedAt = t;
    rec.nextReviewAt = addDays(t, sc.days);
    rec.reviewHistory = (rec.reviewHistory || []).concat([{
      at: clock().toISOString(), day: t, rating: rating,
      solved: opts.solved || "skipped", level: sc.level, interval: sc.days,
      problem: opts.problem || null,
      note: opts.note ? String(opts.note).slice(0, 2000) : undefined
    }]);
    rec.masteryStatus = statusFor(rec);
    save(s);
    syncProgress(slug, prevStatus, rec.masteryStatus);
    return rec;
  }

  /* Move a pattern's next review to a specific date (e.g. "review now"). */
  function reschedule(slug, day) {
    var s = load(); if (!s.records[slug]) return;
    s.records[slug].nextReviewAt = day; save(s);
  }

  /* Bring previously "completed" patterns (DSAProgress) into the schedule,
     spreading their first revision across days so they don't all land tomorrow. */
  function importCompleted() {
    var P = window.DSAProgress; if (!P) return 0;
    var s = load(), limit = s.settings.dailyLimit, todo = [];
    patterns().forEach(function (p) { if (P.isComplete(p.slug) && !s.records[p.slug]) todo.push(p.slug); });
    var load_ = loadByDay(s);
    var t = today(), added = 0, d = 1;
    todo.forEach(function (slug) {
      while ((load_[addDays(t, d)] || 0) >= limit) d++;
      var day = addDays(t, d);
      load_[day] = (load_[day] || 0) + 1;
      s.records[slug] = {
        patternId: slug, learnedAt: t, nextReviewAt: day, lastReviewedAt: null, level: 0, revisionCount: 0,
        confidenceRating: null, lapses: 0, masteryStatus: "learning", reviewHistory: [], source: "imported"
      };
      added++;
    });
    if (added) save(s);
    return added;
  }
  function loadByDay(s) {
    var m = {};
    Object.keys(s.records).forEach(function (k) { var d = s.records[k].nextReviewAt; m[d] = (m[d] || 0) + 1; });
    return m;
  }

  function setSettings(patch) {
    var s = load();
    s.settings = normSettings(Object.assign({}, s.settings, patch));
    save(s);
    return s.settings;
  }

  /* ----------------------------- queries ---------------------------- */
  function get(slug) { return load().records[slug] || null; }
  function all() {
    var s = load();
    return Object.keys(s.records).map(function (k) { return decorate(s.records[k]); }).filter(Boolean);
  }
  function decorate(rec) {
    var p = patternBySlug(rec.patternId); if (!p) return null;
    var t = today(), h = rec.reviewHistory || [];
    var overdue = rec.nextReviewAt ? diffDays(rec.nextReviewAt, t) : 0; // >0 overdue, 0 due today, <0 future
    var recalled = h.filter(function (x) { return x.rating !== "again"; }).length;
    var solvedAttempts = h.filter(function (x) { return x.solved && x.solved !== "skipped"; });
    return {
      slug: rec.patternId, pattern: p, rec: rec,
      due: overdue >= 0, overdueBy: Math.max(0, overdue), dueIn: Math.max(0, -overdue),
      weak: isWeak(rec), status: rec.masteryStatus || statusFor(rec),
      accuracy: h.length ? Math.round(recalled / h.length * 100) : null,
      avgConfidence: h.length ? +(h.reduce(function (a, x) { return a + SCORE[x.rating]; }, 0) / h.length).toFixed(2) : null,
      independent: solvedAttempts.filter(function (x) { return x.solved === "yes"; }).length,
      attempts: solvedAttempts.length,
      daysSinceReview: rec.lastReviewedAt ? diffDays(rec.lastReviewedAt, t) : diffDays(rec.learnedAt, t)
    };
  }

  /* Priority: 1 overdue (most overdue first) → 2 weak → 3 longest since revised. */
  function priorityCompare(a, b) {
    if ((a.overdueBy > 0) !== (b.overdueBy > 0)) return a.overdueBy > 0 ? -1 : 1;
    if (a.overdueBy !== b.overdueBy) return b.overdueBy - a.overdueBy;
    if (a.weak !== b.weak) return a.weak ? -1 : 1;
    if (a.daysSinceReview !== b.daysSinceReview) return b.daysSinceReview - a.daysSinceReview;
    return a.pattern.id - b.pattern.id;
  }

  function dueToday() { return all().filter(function (x) { return x.due; }).sort(priorityCompare); }

  /* Today's queue: due items (capped at dailyLimit), then — only if there is room —
     weak patterns that aren't due yet, then the next new pattern to learn. */
  function todayQueue() {
    var s = load(), limit = s.settings.dailyLimit;
    var due = dueToday();
    var queue = due.slice(0, limit).map(function (x) { return { kind: x.overdueBy > 0 ? "overdue" : "due", item: x }; });
    var deferred = Math.max(0, due.length - limit);
    if (queue.length < limit) {
      all().filter(function (x) { return !x.due && x.weak; }).sort(priorityCompare)
        .slice(0, limit - queue.length).forEach(function (x) { queue.push({ kind: "weak", item: x }); });
    }
    var nextNew = queue.length < limit ? suggestNew(1) : [];
    return { queue: queue, deferred: deferred, newSuggestions: nextNew, limit: limit };
  }

  /* Next patterns to learn: completed-but-untracked first, then manifest order. */
  function suggestNew(n) {
    var s = load(), P = window.DSAProgress, out = [];
    var untracked = patterns().filter(function (p) { return !s.records[p.slug]; });
    untracked.filter(function (p) { return P && P.isComplete(p.slug); }).forEach(function (p) { out.push(p); });
    untracked.forEach(function (p) { if (out.indexOf(p) === -1) out.push(p); });
    return out.slice(0, n);
  }

  /* 7-day plan. Simulates the queue day by day: each day takes up to dailyLimit
     items (overflow carries forward), weak patterns fill spare capacity on the
     lightest day, and new patterns are suggested only where there's room. */
  function weeklyPlan() {
    var s = load(), limit = s.settings.dailyLimit, t = today();
    var items = all();
    var byDay = {};
    items.forEach(function (x) {
      var d = x.due ? t : x.rec.nextReviewAt;
      (byDay[d] = byDay[d] || []).push(x);
    });
    var days = [], carry = [];
    for (var i = 0; i < 7; i++) {
      var day = addDays(t, i);
      var pool = carry.concat((byDay[day] || []).sort(priorityCompare));
      days.push({ day: day, offset: i, reviews: pool.slice(0, limit), extra: [], learn: [] });
      carry = pool.slice(limit);
    }
    // Weak-pattern drill: weak items NOT already scheduled this week go to the lightest day.
    var scheduled = {};
    days.forEach(function (d) { d.reviews.forEach(function (x) { scheduled[x.slug] = 1; }); });
    var weakExtra = items.filter(function (x) { return x.weak && !scheduled[x.slug]; }).sort(priorityCompare);
    weakExtra.forEach(function (x) {
      var light = days.slice(1).sort(function (a, b) { return (a.reviews.length + a.extra.length) - (b.reviews.length + b.extra.length) || a.offset - b.offset; })[0];
      if (light && light.reviews.length + light.extra.length < limit) light.extra.push(x);
    });
    // New patterns: spread up to newPerWeek over days with spare room.
    var newbies = suggestNew(s.settings.newPerWeek), ni = 0;
    days.forEach(function (d) {
      if (ni < newbies.length && d.reviews.length + d.extra.length <= limit - 2) d.learn.push(newbies[ni++]);
    });
    days.forEach(function (d) {
      var cats = [];
      d.reviews.concat(d.extra).forEach(function (x) { if (cats.indexOf(x.pattern.category) === -1) cats.push(x.pattern.category); });
      d.label = cats.length ? cats.slice(0, 3).join(" + ") + (cats.length > 3 ? " + …" : "") : (d.learn.length ? "Learn something new" : "Rest / free practice");
      d.minutes = (d.reviews.length + d.extra.length) * s.settings.minutesPerReview + d.learn.length * 45;
    });
    return { days: days, overflow: carry.length, limit: limit };
  }

  /* Planned dates for Revision 1..N assuming every review is rated "Good". */
  function projectedSchedule(slug) {
    var s = load(), rec = s.records[slug]; if (!rec) return [];
    var L = s.settings.ladder, out = [], level = rec.level, day = rec.nextReviewAt;
    var count = Math.max(1, L.length - rec.revisionCount);
    for (var k = 0; k < count; k++) {
      out.push({ n: rec.revisionCount + k + 1, day: day });
      level++;
      day = addDays(day, L[Math.min(level, L.length - 1)]);
    }
    return out;
  }

  function streak() {
    var days = {};
    all().forEach(function (x) { (x.rec.reviewHistory || []).forEach(function (h) { days[h.day] = 1; }); });
    var t = today(), cur = 0, d = days[t] ? t : addDays(t, -1);
    while (days[d]) { cur++; d = addDays(d, -1); }
    var sorted = Object.keys(days).sort(), best = 0, run = 0, prev = null;
    sorted.forEach(function (x) { run = prev && diffDays(prev, x) === 1 ? run + 1 : 1; best = Math.max(best, run); prev = x; });
    return { current: cur, best: best, activeDays: days };
  }

  function stats() {
    var items = all(), total = patterns().length;
    var hist = [];
    items.forEach(function (x) { (x.rec.reviewHistory || []).forEach(function (h) { hist.push(h); }); });
    var recalled = hist.filter(function (h) { return h.rating !== "again"; }).length;
    var solved = hist.filter(function (h) { return h.solved === "yes" || h.solved === "hints"; }).length;
    var independent = hist.filter(function (h) { return h.solved === "yes"; }).length;
    var st = streak();
    var t = today(), active30 = 0;
    for (var i = 0; i < 30; i++) if (st.activeDays[addDays(t, -i)]) active30++;
    return {
      total: total,
      learned: items.length,
      notStarted: total - items.length,
      pending: items.filter(function (x) { return x.status !== "mastered"; }).length,
      dueToday: items.filter(function (x) { return x.due; }).length,
      overdue: items.filter(function (x) { return x.overdueBy > 0; }).length,
      mastered: items.filter(function (x) { return x.status === "mastered"; }).length,
      weak: items.filter(function (x) { return x.weak; }).length,
      streak: st.current, bestStreak: st.best,
      reviews: hist.length,
      problemsSolved: solved, independent: independent,
      accuracy: hist.length ? Math.round(recalled / hist.length * 100) : null,
      avgConfidence: hist.length ? +(hist.reduce(function (a, h) { return a + SCORE[h.rating]; }, 0) / hist.length).toFixed(2) : null,
      consistency30: Math.round(active30 / 30 * 100), activeDays30: active30
    };
  }

  /* Weakest patterns with a concrete, performance-based recommendation. */
  function weakest(n) {
    var scored = all().filter(function (x) { return x.rec.reviewHistory && x.rec.reviewHistory.length; }).map(function (x) {
      var h = x.rec.reviewHistory, last3 = h.slice(-3);
      var recent = last3.reduce(function (a, r) { return a + SCORE[r.rating]; }, 0) / last3.length;
      var solveFail = h.filter(function (r) { return r.solved === "no"; }).length;
      var score = recent + (x.accuracy / 100) * 1.5 - (x.rec.lapses || 0) * 0.4 - solveFail * 0.3;
      var reasons = [], recs = [];
      if (x.rec.lapses >= 2) { reasons.push("forgotten " + x.rec.lapses + "× (rated Again)"); recs.push("Re-read the Optimal Approach and Recognition Signals sections, then do a recall session tomorrow."); }
      if (solveFail) { reasons.push("couldn't solve the practice problem " + solveFail + "×"); recs.push("Walk through a full Brute → Optimal journey in the Solution Explorer, then re-implement the template from memory."); }
      if (recent < 2.5) { reasons.push("recent confidence " + recent.toFixed(1) + "/4"); recs.push("Write the template in all your interview languages without notes; compare with §5 Generic Templates."); }
      if (x.overdueBy > 3) { reasons.push("overdue by " + x.overdueBy + " days"); recs.push("Revise it first today — long gaps after a lapse make it decay fastest."); }
      if (!reasons.length) reasons.push("lowest combined accuracy and confidence among your patterns");
      if (!recs.length) recs.push("Solve one more problem from its LeetCode set without hints before your next revision.");
      return { item: x, score: score, reasons: reasons, recommendations: recs };
    });
    scored.sort(function (a, b) { return a.score - b.score; });
    return scored.filter(function (s) { return s.item.weak || s.score < 4.2; }).slice(0, n || 5);
  }

  function history(limit) {
    var out = [];
    all().forEach(function (x) { (x.rec.reviewHistory || []).forEach(function (h) { out.push({ slug: x.slug, pattern: x.pattern, h: h }); }); });
    out.sort(function (a, b) { return a.h.at < b.h.at ? 1 : -1; });
    return limit ? out.slice(0, limit) : out;
  }

  /* --------------------------- backup ------------------------------- */
  function exportJSON() { return JSON.stringify(load(), null, 2); }
  function importJSON(json) {
    try {
      var data = JSON.parse(json);
      if (!data || typeof data.records !== "object") return false;
      localStorage.setItem(KEY, JSON.stringify({ v: 1, settings: normSettings(data.settings), records: data.records }));
      fire(); return true;
    } catch (e) { return false; }
  }
  function reset() { localStorage.removeItem(KEY); fire(); }

  var R = {
    RATINGS: RATINGS, SCORE: SCORE, DEFAULTS: DEFAULTS,
    onChange: function (fn) { listeners.push(fn); },
    today: today, addDays: addDays, diffDays: diffDays,
    settings: function () { return load().settings; }, setSettings: setSettings,
    get: get, all: all, isLearned: function (slug) { return !!load().records[slug]; },
    info: function (slug) { var r = load().records[slug]; return r ? decorate(r) : null; },
    markLearned: markLearned, unlearn: unlearn, review: review, reschedule: reschedule,
    importCompleted: importCompleted, preview: preview, schedule: schedule,
    dueToday: dueToday, todayQueue: todayQueue, suggestNew: suggestNew,
    weeklyPlan: weeklyPlan, projectedSchedule: projectedSchedule,
    streak: streak, stats: stats, weakest: weakest, history: history,
    exportJSON: exportJSON, importJSON: importJSON, reset: reset,
    _setClock: function (fn) { clock = fn || function () { return new Date(); }; },
    lastError: null
  };
  window.DSARevision = R;
})();
