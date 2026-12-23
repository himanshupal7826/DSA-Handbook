/* =====================================================================
 * revision-planner.js — UI for revision-planner.html.
 *
 * Views (hash-routed, so the back button works):
 *   #today  #patterns  #card/<slug>  #week  #analytics  #related  #settings
 *   ?session=<slug>   focused 4-step revision session
 *
 * Logic lives in srs.js (DSARevision); card content comes from the pattern
 * markdown via revision-content.js (DSARevisionContent). This file renders.
 * ===================================================================== */
(function () {
  "use strict";
  var R = window.DSARevision, C = window.DSARevisionContent;
  var root = document.getElementById("rp-root");
  var crumb = document.getElementById("breadcrumb");
  var PATS = window.DSA_PATTERNS || [];

  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function md(s) { return s ? DSAMarkdown.render(String(s)) : ""; }
  function inline(s) { return md(s).trim().replace(/^<p>([\s\S]*)<\/p>$/, "$1"); }
  function pat(slug) { return DSAApp.bySlug(slug); }
  function niceDay(d) { return new Date(d + "T12:00:00").toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric" }); }
  function rel(d) {
    var n = R.diffDays(R.today(), d);
    return n < 0 ? "overdue " + (-n) + "d" : n === 0 ? "due today" : n === 1 ? "tomorrow" : "in " + n + " days";
  }
  function spinner(msg) { return '<div class="spinner" role="status" aria-label="Loading"></div><p class="center muted">' + esc(msg || "Loading…") + "</p>"; }
  function tile(big, lbl, cls, title) { return '<div class="rp-tile ' + (cls || "") + '"' + (title ? ' title="' + esc(title) + '"' : "") + '><div class="big">' + big + '</div><div class="lbl">' + lbl + "</div></div>"; }
  function statusBadge(s) { return '<span class="rp-status ' + s + '">' + s + "</span>"; }
  function errorBox(msg, retry) {
    return '<div class="lx-error"><strong>Something went wrong.</strong> ' + esc(msg) + (retry ? ' <button class="btn" type="button" data-retry>↻ Retry</button>' : "") + "</div>";
  }

  var TABS = [["today", "📅 Today"], ["patterns", "🗂️ Revision Cards"], ["week", "🗓️ Weekly Plan"], ["analytics", "📈 Analytics"], ["related", "🔗 Related Patterns"], ["settings", "⚙️ Settings"]];

  /* ============================== shell ============================== */
  function shell(active, body) {
    var st = R.stats();
    crumb.innerHTML = '<a href="index.html">zariya.in</a> › <a href="dsa.html">DSA</a> › Revision Planner';
    root.innerHTML =
      '<section class="hero rp-hero" style="padding:24px 28px;margin-bottom:10px"><div class="txt">' +
      '<h1 style="font-size:28px">🔁 Revision Planner</h1>' +
      "<p>Stop solving new questions endlessly. Recall each pattern at the right moment — just before you'd forget it — until you can recognise it instantly and implement it without notes.</p></div>" +
      "<div>" + (st.dueToday ? '<a class="btn primary" href="#" data-start-first>▶ Start today\'s revision (' + st.dueToday + ")</a>"
        : '<span class="lx-pill good" style="font-size:13px;padding:7px 14px">✓ Nothing due today</span>') + "</div></section>" +
      '<nav class="lx-tabs" role="tablist">' + TABS.map(function (t) {
        var n = t[0] === "today" && st.dueToday ? '<span class="n">' + st.dueToday + "</span>" : "";
        return '<button type="button" role="tab" data-tab="' + t[0] + '" class="' + (t[0] === active ? "active" : "") + '" aria-selected="' + (t[0] === active) + '">' + t[1] + n + "</button>";
      }).join("") + "</nav>" +
      '<div id="rp-view" class="lx-fade">' + body + "</div>";
    root.querySelector(".lx-tabs").addEventListener("click", function (e) {
      var b = e.target.closest("button[data-tab]"); if (b) location.hash = b.dataset.tab;
    });
    var sf = root.querySelector("[data-start-first]");
    if (sf) sf.addEventListener("click", function (e) { e.preventDefault(); var d = R.dueToday()[0]; if (d) startSession(d.slug); });
    if (R.lastError) { root.insertAdjacentHTML("afterbegin", errorBox(R.lastError)); R.lastError = null; }
  }

  /* ============================== TODAY ============================== */
  function viewToday() {
    var st = R.stats(), tq = R.todayQueue(), items = R.all();
    var untracked = PATS.filter(function (p) { return window.DSAProgress && DSAProgress.isComplete(p.slug) && !R.isLearned(p.slug); });
    var counts = { mastered: 0, reviewing: 0, learning: 0 };
    items.forEach(function (x) { counts[x.status] = (counts[x.status] || 0) + 1; });
    var pct = function (n) { return (n / st.total * 100).toFixed(2) + "%"; };

    var h = '<h2 class="lx-h"><span class="bar"></span>Your revision dashboard</h2><div class="rp-tiles">' +
      tile(st.total, "Total patterns") +
      tile(st.learned, "Patterns learned") +
      tile(st.pending, "Pending revision", "", "Learned but not mastered yet") +
      tile(st.dueToday, "Due today", st.dueToday ? "hot" : "", st.overdue ? st.overdue + " overdue" : "") +
      tile(st.mastered, "Mastered", "good") +
      tile("🔥 " + st.streak, "Revision streak", "", "Best: " + st.bestStreak + " days") +
      tile(st.problemsSolved, "Problems solved", "", st.independent + " without hints") +
      tile(st.accuracy == null ? "—" : st.accuracy + "%", "Recall accuracy", "", "Share of revisions where you recalled the approach (rated Hard, Good or Easy)") +
      "</div>" +
      '<div class="lx-panel"><strong>Progress across all ' + st.total + ' patterns</strong>' +
      '<div class="rp-stack" role="img" aria-label="' + counts.mastered + " mastered, " + counts.reviewing + " reviewing, " + counts.learning + " learning, " + st.notStarted + ' not started">' +
      '<span class="c-mastered" style="width:' + pct(counts.mastered) + '"></span><span class="c-reviewing" style="width:' + pct(counts.reviewing) + '"></span>' +
      '<span class="c-learning" style="width:' + pct(counts.learning) + '"></span></div>' +
      '<div class="rp-legend"><span><i class="c-mastered"></i>Mastered ' + counts.mastered + '</span><span><i class="c-reviewing"></i>Reviewing ' + counts.reviewing +
      '</span><span><i class="c-learning"></i>Learning ' + counts.learning + '</span><span><i class="c-new"></i>Not started ' + st.notStarted + "</span></div></div>";

    if (untracked.length) {
      h += '<div class="lx-panel" style="border-color:var(--accent)"><strong>📥 ' + untracked.length + " pattern" + (untracked.length > 1 ? "s" : "") +
        " you completed earlier " + (untracked.length > 1 ? "aren't" : "isn't") + " scheduled yet.</strong>" +
        '<p class="muted" style="margin:6px 0 10px;font-size:14px">Add them to the planner — their first recall sessions are spread out so no day gets more than your daily limit (' + R.settings().dailyLimit + ').</p>' +
        '<button class="btn primary" type="button" id="rp-import">Schedule them</button></div>';
    }

    h += '<h2 class="lx-h"><span class="bar"></span>Today\'s queue</h2>';
    if (!items.length) {
      h += '<div class="lx-panel lx-empty"><div class="big">🌱</div><h3>No patterns in your revision cycle yet</h3>' +
        '<p>The cycle: <strong>learn a pattern</strong> (pattern page or a Solution Explorer journey) → <strong>mark it as learned</strong> → recall it tomorrow, then after 3, 7, 14, 30 and 60 days. Your ratings tune every gap.</p>' +
        '<div class="chips" style="justify-content:center;margin-top:12px"><a class="chip" href="solution-explorer.html">🧩 Explore a journey</a><a class="chip" href="pattern.html?p=01-frequency-counter">🧠 Start with Pattern 01</a></div></div>';
    } else if (!tq.queue.length) {
      var next = items.filter(function (x) { return !x.due; }).sort(function (a, b) { return a.rec.nextReviewAt < b.rec.nextReviewAt ? -1 : 1; })[0];
      h += '<div class="lx-panel lx-empty"><div class="big">✅</div><h3>All caught up</h3><p>' +
        (next ? "Next up: <strong>" + esc(next.pattern.name) + "</strong> on " + niceDay(next.rec.nextReviewAt) + " (" + rel(next.rec.nextReviewAt) + ")." : "") + "</p></div>";
    } else {
      h += '<div class="rp-queue">' + tq.queue.map(function (q) { return queueItem(q.item, q.kind); }).join("") + "</div>";
      if (tq.deferred) h += '<p class="muted" style="font-size:13.5px">+ ' + tq.deferred + " more due — held back to keep today within your limit of " + tq.limit +
        '. They stay at the top of tomorrow\'s queue (overdue first). <a href="#settings">Change limit</a></p>';
    }
    if (tq.newSuggestions.length) {
      var n = tq.newSuggestions[0];
      h += '<div class="lx-panel" style="margin-top:14px"><strong>🌱 Room for something new:</strong> ' + esc(n.name) + ' <span class="muted">(' + esc(n.category) + ")</span>" +
        '<div style="margin-top:8px;display:flex;gap:8px;flex-wrap:wrap"><a class="btn" href="pattern.html?p=' + n.slug + '">Study the pattern</a>' +
        (window.DSASolutions && DSASolutions.byPattern(n.slug).length ? '<a class="btn" href="solution-explorer.html?pattern=' + n.slug + '">🧩 Guided journey</a>' : "") + "</div></div>";
    }
    shell("today", h);
    var imp = document.getElementById("rp-import");
    if (imp) imp.onclick = function () { var n = R.importCompleted(); route(); toast(n + " pattern" + (n === 1 ? "" : "s") + " scheduled."); };
    wireStarts();
  }

  function queueItem(x, kind) {
    var kinds = { overdue: ["bad", "Overdue " + x.overdueBy + "d"], due: ["acc", "Due today"], weak: ["warn", "Weak — extra practice"] };
    var k = kinds[kind] || ["", ""];
    var L = R.settings().ladder.length;
    return '<div class="rp-item"><div class="who"><div class="nm">' + DSAApp.pad(x.pattern.id) + ". " + esc(x.pattern.name) + "</div>" +
      '<div class="sub">' + esc(x.pattern.category) + " · Revision " + Math.min(x.rec.revisionCount + 1, Math.max(L, x.rec.revisionCount + 1)) +
      (x.rec.confidenceRating ? " · last rated <strong>" + x.rec.confidenceRating + "</strong>" : " · first recall") + "</div></div>" +
      '<div class="tags"><span class="lx-pill ' + k[0] + '">' + k[1] + "</span>" + statusBadge(x.status) + "</div>" +
      '<a class="btn" href="#card/' + x.slug + '">Card</a><button class="btn primary" type="button" data-start="' + x.slug + '">▶ Start</button></div>';
  }
  function wireStarts() {
    root.querySelectorAll("[data-start]").forEach(function (b) { b.addEventListener("click", function () { startSession(b.dataset.start); }); });
  }

  /* ============================ PATTERNS ============================ */
  var pf = { filter: "all", q: "" };
  function viewPatterns() {
    var filters = [["all", "All"], ["due", "Due"], ["weak", "Weak"], ["learning", "Learning"], ["reviewing", "Reviewing"], ["mastered", "Mastered"], ["new", "Not started"]];
    var h = '<div class="lx-toolbar"><input class="lx-input" id="rp-q" type="search" placeholder="Search patterns…" aria-label="Search patterns" value="' + esc(pf.q) + '">' +
      '<div class="lx-seg" id="rp-f" role="group" aria-label="Filter">' + filters.map(function (f) {
        return '<button type="button" data-f="' + f[0] + '" class="' + (pf.filter === f[0] ? "active" : "") + '">' + f[1] + "</button>";
      }).join("") + '</div></div><div id="rp-cards"></div>';
    shell("patterns", h);
    function draw() {
      var info = {}; R.all().forEach(function (x) { info[x.slug] = x; });
      var ql = pf.q.toLowerCase();
      var list = PATS.filter(function (p) {
        var x = info[p.slug];
        if (ql && (p.name + " " + p.category + " " + p.keywords.join(" ")).toLowerCase().indexOf(ql) === -1) return false;
        switch (pf.filter) {
          case "due": return x && x.due;
          case "weak": return x && x.weak;
          case "new": return !x;
          case "all": return true;
          default: return x && x.status === pf.filter;
        }
      });
      document.getElementById("rp-cards").innerHTML = list.length ? '<div class="rp-grid">' + list.map(function (p) {
        var x = info[p.slug];
        var when = x ? (x.due ? '<span style="color:var(--red);font-weight:600">' + rel(x.rec.nextReviewAt) + "</span>" : "next " + rel(x.rec.nextReviewAt)) : "not started";
        var level = x ? Math.min(100, x.rec.level / 6 * 100) : 0;
        return '<button type="button" class="card rp-pc" data-card="' + p.slug + '"><div style="display:flex;justify-content:space-between;gap:6px">' +
          '<span class="muted" style="font-size:12px">' + DSAApp.pad(p.id) + " · " + esc(p.category) + "</span>" + statusBadge(x ? x.status : "new") + "</div>" +
          "<h3>" + esc(p.name) + "</h3>" +
          '<div class="row"><span>' + when + "</span><span>" + (x && x.accuracy != null ? x.accuracy + "% recall" : "") + (x && x.weak ? " · ⚠️ weak" : "") + "</span></div>" +
          '<div class="meter" title="Ladder progress"><span style="width:' + level + '%"></span></div></button>';
      }).join("") + "</div>" : '<div class="lx-panel lx-empty"><div class="big">🗂️</div><h3>No patterns match</h3><p>Try another filter.</p></div>';
      root.querySelectorAll("[data-card]").forEach(function (b) { b.addEventListener("click", function () { location.hash = "card/" + b.dataset.card; }); });
    }
    document.getElementById("rp-q").addEventListener("input", function (e) { pf.q = e.target.value.trim(); draw(); });
    document.getElementById("rp-f").addEventListener("click", function (e) {
      var b = e.target.closest("button"); if (!b) return;
      pf.filter = b.dataset.f;
      this.querySelectorAll("button").forEach(function (x) { x.classList.toggle("active", x === b); });
      draw();
    });
    draw();
  }

  /* ========================= FULL REVISION CARD ========================= */
  function viewCard(slug) {
    var p = pat(slug);
    if (!p) { shell("patterns", errorBox("No pattern called “" + slug + "”.")); return; }
    shell("patterns", spinner("Building the revision card…"));
    C.load(slug).then(function (c) {
      var x = R.info(slug);
      var h = '<p style="margin:14px 0 0"><a href="#patterns">← All revision cards</a></p>' +
        '<div class="lx-panel" style="margin-top:10px"><div class="sx-head"><div>' +
        '<div class="sx-meta"><span class="badge lvl-' + p.level + '">' + p.level + '</span><span class="tag">' + esc(p.category) + "</span>" + statusBadge(x ? x.status : "new") + (x && x.weak ? '<span class="lx-pill bad">⚠️ weak</span>' : "") + "</div>" +
        '<h1 style="font-size:26px;margin:6px 0 4px">' + DSAApp.pad(p.id) + ". " + esc(p.name) + "</h1>" +
        '<p class="muted" style="margin:0">' + esc(c.oneLiner) + "</p></div>" +
        '<div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn primary" type="button" data-start="' + slug + '">▶ Start Revision</button>' +
        (x ? "" : '<button class="btn" type="button" id="rp-learn">📌 Mark as learned</button>') + "</div></div>";

      if (x) {
        var L = R.settings().ladder.length, hist = x.rec.reviewHistory || [];
        var proj = R.projectedSchedule(slug);
        h += '<div class="rp-card-sec"><h4>Revision schedule</h4><div class="rp-timeline">' +
          '<div class="rp-tl done"><div class="dot"></div><div class="d">Learned</div>' + niceDay(x.rec.learnedAt) + "</div>" +
          hist.slice(-4).map(function (r) { return '<div class="rp-tl done"><div class="dot"></div><div class="d">' + esc(r.rating) + "</div>" + niceDay(r.day) + "</div>"; }).join("") +
          proj.slice(0, Math.max(2, L - Math.min(hist.length, 4))).map(function (r, i) {
            return '<div class="rp-tl' + (i === 0 ? " next" : "") + '"><div class="dot"></div><div class="d">Revision ' + r.n + "</div>" + niceDay(r.day) + (i === 0 ? "<br><strong>" + rel(r.day) + "</strong>" : "") + "</div>";
          }).join("") + "</div>" +
          '<div class="muted" style="font-size:12.5px">Future dates assume you rate each session <em>Good</em>; your actual ratings move them. ' + x.rec.revisionCount + " revisions · " +
          (x.accuracy != null ? x.accuracy + "% recall · " : "") + (x.rec.lapses || 0) + " lapses</div></div>";
      }

      h += sec("What problem does this pattern solve?", md(c.solves)) +
        '<div class="rp-two">' +
        sec("Core intuition", "<p><strong>" + inline(c.coreIdea) + "</strong></p>" + md(c.intuition)) +
        sec("Time & space", '<div class="sx-cx"><span class="lx-pill mono">Time ' + esc(c.time || "see page") + '</span><span class="lx-pill mono">Space ' + esc(c.space || "see page") + "</span></div>") +
        "</div>" +
        sec("When should I recognise this pattern?", md(c.whenToUse) + (c.hiddenClues.length ? "<ul>" + c.hiddenClues.map(function (s) { return "<li>" + inline(s) + "</li>"; }).join("") + "</ul>" : "")) +
        sec("Recognition signals & keywords", '<div class="chips">' + c.keywords.map(function (k) { return '<span class="chip">' + esc(k) + "</span>"; }).join("") + "</div>") +
        sec("Basic algorithm", md(c.algorithm)) +
        '<div class="rp-two">' +
        sec("Common mistakes", "<ul>" + c.mistakes.slice(0, 5).map(function (s) { return "<li>" + inline(s) + "</li>"; }).join("") + "</ul>") +
        sec("Important edge cases", '<div id="rp-edge">' + (c.edgeCases.length ? "<ul>" + c.edgeCases.map(function (s) { return "<li>" + inline(s) + "</li>"; }).join("") + "</ul>" : '<p class="muted">See the mistakes list and the solved examples on the pattern page.</p>') + "</div>") +
        "</div>" +
        sec("Representative example", "<p><strong>" + esc(c.example.title) + "</strong>" + (c.example.leetcode ? ' · <a href="' + C.lcUrl(c.example.leetcode) + '" target="_blank" rel="noopener">LeetCode ' + c.example.leetcode + " ↗</a>" : "") + "</p>" + md(c.example.statement) +
          "<details><summary>Show the worked thought process</summary>" + md(c.example.thought) + "</details>") +
        sec("Templates & code snippets", "<details><summary>Show the reusable templates (Go · Python · Java · C++)</summary>" + md(c.templates) + "</details>") +
        (c.journeys.length || c.relatedJourneys.length ? sec("Solution Explorer journeys", '<div class="chips">' + c.journeys.concat(c.relatedJourneys).map(function (j) {
          return '<a class="chip" href="solution-explorer.html?problem=' + j.id + '">🧩 ' + esc(j.title) + "</a>";
        }).join("") + "</div>") : "") +
        relatedFor(slug) +
        '<p style="margin-top:18px"><a href="pattern.html?p=' + slug + '">Open the full pattern page →</a>' +
        (x ? ' · <button class="btn" type="button" id="rp-unlearn" style="padding:3px 10px;font-size:12px">Remove from revision schedule</button>' : "") + "</p></div>";
      shell("patterns", h);
      var v = document.getElementById("rp-view"); DSAMarkdown.wire(v);
      wireStarts();
      var l = document.getElementById("rp-learn"); if (l) l.onclick = function () { R.markLearned(slug); viewCard(slug); toast("Scheduled — first recall " + rel(R.get(slug).nextReviewAt) + "."); };
      var u = document.getElementById("rp-unlearn"); if (u) u.onclick = function () {
        if (confirm("Remove " + p.name + " from your revision schedule? Its review history will be deleted.")) { R.unlearn(slug); viewCard(slug); }
      };
      // Prefer real, tested edge cases from a Solution Explorer journey when one exists.
      if (c.journeys.length && window.DSASolutions) DSASolutions.load(c.journeys[0].id).then(function (prob) {
        var opt = prob.approaches.filter(function (a) { return a.key === "optimal"; })[0];
        var el = document.getElementById("rp-edge");
        if (el && opt && opt.edgeCases && opt.edgeCases.length) el.innerHTML = '<div class="muted" style="font-size:12px">From the ' + esc(prob.title) + " journey</div><ul>" + opt.edgeCases.map(function (s) { return "<li>" + inline(s) + "</li>"; }).join("") + "</ul>";
      }).catch(function () {});
    }).catch(function (e) {
      shell("patterns", errorBox("Couldn't build this card: " + e.message + ". If you opened the file directly, make sure assets/js/content.js is present.", true));
      var r = root.querySelector("[data-retry]"); if (r) r.onclick = function () { viewCard(slug); };
    });
  }
  function sec(title, body) { return body ? '<div class="rp-card-sec md"><h4>' + title + "</h4>" + body + "</div>" : ""; }
  function relatedFor(slug) {
    var rels = (window.DSA_PATTERN_RELATIONS || []).filter(function (r) { return r.a === slug || r.b === slug; });
    if (!rels.length) return "";
    return sec("Related patterns — how to tell them apart", rels.map(relCard).join(""));
  }

  /* ============================ WEEKLY PLAN ============================ */
  function viewWeek() {
    var w = R.weeklyPlan(), st = R.settings();
    var h = '<h2 class="lx-h"><span class="bar"></span>Your next 7 days</h2>' +
      '<p class="muted" style="margin-top:-4px">Generated from your due dates and revision history: at most <strong>' + st.dailyLimit + "</strong> reviews a day (~" + st.minutesPerReview +
      " min each). Overdue patterns go first, weak patterns fill spare days, and new patterns are suggested only where there is room.</p>";
    if (!R.all().length) {
      h += '<div class="lx-panel lx-empty"><div class="big">🗓️</div><h3>Nothing to plan yet</h3><p>Mark a pattern as learned and its revisions appear here.</p></div>';
      shell("week", h); return;
    }
    h += '<div class="rp-week">' + w.days.map(function (d) {
      var chips = d.reviews.map(function (x) { return '<a class="chip" href="#card/' + x.slug + '">' + (x.overdueBy ? "⏰ " : "") + esc(x.pattern.name) + "</a>"; })
        .concat(d.extra.map(function (x) { return '<a class="chip weak" href="#card/' + x.slug + '" title="Weak pattern — extra practice">⚠️ ' + esc(x.pattern.name) + "</a>"; }))
        .concat(d.learn.map(function (p) { return '<a class="chip learn" href="pattern.html?p=' + p.slug + '" title="Suggested new pattern">🌱 ' + esc(p.name) + "</a>"; }));
      var dt = new Date(d.day + "T12:00:00");
      return '<div class="rp-day' + (d.offset === 0 ? " today" : "") + '"><div><div class="dn">' + (d.offset === 0 ? "Today" : dt.toLocaleDateString(undefined, { weekday: "long" })) + '</div><div class="dd">' + niceDay(d.day) + "</div></div>" +
        '<div><div class="lab">' + esc(d.label) + '</div><div class="chips">' + (chips.join("") || '<span class="muted" style="font-size:13px">No revisions scheduled</span>') + "</div></div>" +
        '<div class="min">' + (d.minutes ? "~" + d.minutes + " min" : "") + "</div></div>";
    }).join("") + "</div>" +
      '<div class="rp-legend" style="margin-top:10px"><span>⏰ overdue</span><span>⚠️ weak — extra practice</span><span>🌱 suggested new pattern</span></div>';
    if (w.overflow) h += '<div class="lx-error" style="background:var(--amber-bg);border-color:var(--amber)"><strong>' + w.overflow + " review" + (w.overflow > 1 ? "s" : "") +
      " didn't fit in this week</strong> at " + w.limit + ' per day. They will roll into next week — or <a href="#settings">raise your daily limit</a>.</div>';
    shell("week", h);
  }

  /* ============================= ANALYTICS ============================= */
  var sortKey = "accuracy", sortDir = 1;
  function viewAnalytics() {
    var st = R.stats(), items = R.all();
    if (!st.reviews) {
      shell("analytics", '<div class="lx-panel lx-empty" style="margin-top:20px"><div class="big">📈</div><h3>No revision data yet</h3><p>Analytics appear after your first rated revision session.</p>' +
        (R.dueToday().length ? '<button class="btn primary" type="button" data-start="' + R.dueToday()[0].slug + '">▶ Start your first revision</button>' : "") + "</div>");
      wireStarts(); return;
    }
    var h = '<h2 class="lx-h"><span class="bar"></span>Overview</h2><div class="rp-tiles">' +
      tile(st.reviews, "Revisions done") +
      tile(st.accuracy + "%", "Recall accuracy") +
      tile(st.avgConfidence + "/4", "Avg confidence", "", "Again 1 · Hard 2 · Good 3 · Easy 4") +
      tile(st.independent, "Solved independently", "good") +
      tile(st.consistency30 + "%", "Consistency (30d)", "", st.activeDays30 + " active days in the last 30") +
      tile(st.bestStreak, "Best streak") + "</div>";

    // heatmap — last 12 weeks
    var act = {}; R.history().forEach(function (e) { act[e.h.day] = (act[e.h.day] || 0) + 1; });
    var t = R.today(), start = R.addDays(t, -83), dow = new Date(start + "T12:00:00").getDay();
    start = R.addDays(start, -dow);
    var cells = "";
    for (var d = start; R.diffDays(d, t) >= 0; d = R.addDays(d, 1)) {
      var n = act[d] || 0;
      cells += '<span class="' + (n >= 4 ? "l3" : n >= 2 ? "l2" : n ? "l1" : "") + '" title="' + d + ": " + n + ' revision(s)"></span>';
    }
    h += '<div class="lx-panel"><strong>Revision consistency</strong> <span class="muted" style="font-size:12.5px">— last 12 weeks</span><div class="rp-heat" style="margin-top:10px">' + cells + "</div></div>";

    // weakest
    var weak = R.weakest(5);
    h += '<h2 class="lx-h"><span class="bar"></span>Your Weakest Patterns</h2>';
    h += weak.length ? weak.map(function (w) {
      var x = w.item;
      return '<div class="lx-panel rp-weak"><div style="display:flex;justify-content:space-between;gap:10px;flex-wrap:wrap;align-items:center"><div><strong>' + esc(x.pattern.name) + "</strong> " +
        '<span class="muted" style="font-size:13px">' + (x.accuracy != null ? x.accuracy + "% recall · " : "") + "avg confidence " + x.avgConfidence + "/4</span></div>" +
        '<div style="display:flex;gap:6px"><a class="btn" href="#card/' + x.slug + '">Card</a><button class="btn primary" type="button" data-start="' + x.slug + '">▶ Revise</button></div></div>' +
        '<div class="muted" style="font-size:13px;margin-top:6px">Why: ' + w.reasons.map(esc).join(" · ") + "</div><ul>" + w.recommendations.map(function (r) { return "<li>" + esc(r) + "</li>"; }).join("") +
        (window.DSASolutions && DSASolutions.byPattern(x.slug).length ? '<li><a href="solution-explorer.html?pattern=' + x.slug + '">Open its Solution Explorer journey</a></li>' : "") + "</ul></div>";
    }).join("") : '<div class="lx-panel"><p style="margin:0">🎉 No weak patterns right now — every pattern you\'ve revised is holding up.</p></div>';

    var forgotten = items.filter(function (x) { return (x.rec.lapses || 0) >= 2; });
    var mastered = items.filter(function (x) { return x.status === "mastered"; });
    h += '<div class="rp-two"><div class="lx-panel"><strong>🔁 Repeatedly forgotten</strong>' + (forgotten.length ? '<div class="chips" style="margin-top:8px">' + forgotten.map(function (x) { return '<a class="chip" href="#card/' + x.slug + '">' + esc(x.pattern.name) + " · " + x.rec.lapses + "×</a>"; }).join("") + "</div>" : '<p class="muted" style="margin:6px 0 0">None — nice.</p>') + "</div>" +
      '<div class="lx-panel"><strong>🏆 Mastered</strong>' + (mastered.length ? '<div class="chips" style="margin-top:8px">' + mastered.map(function (x) { return '<a class="chip" href="#card/' + x.slug + '">' + esc(x.pattern.name) + "</a>"; }).join("") + "</div>" : '<p class="muted" style="margin:6px 0 0">Mastery needs 5 successful ladder steps with your last two ratings Good or Easy.</p>') + "</div></div>";

    // per-pattern table
    var cols = [["name", "Pattern"], ["status", "Status"], ["reviews", "Revisions"], ["accuracy", "Accuracy"], ["avgConfidence", "Avg conf."], ["lapses", "Forgotten"], ["independent", "Solo solves"], ["next", "Next review"]];
    var rows = items.map(function (x) {
      return { x: x, name: x.pattern.name, status: x.status, reviews: x.rec.revisionCount, accuracy: x.accuracy == null ? -1 : x.accuracy, avgConfidence: x.avgConfidence || 0, lapses: x.rec.lapses || 0, independent: x.independent, next: x.rec.nextReviewAt };
    });
    rows.sort(function (a, b) { return (a[sortKey] > b[sortKey] ? 1 : a[sortKey] < b[sortKey] ? -1 : 0) * sortDir; });
    h += '<h2 class="lx-h"><span class="bar"></span>Pattern-wise performance</h2><div class="lx-panel rp-table-wrap"><table class="rp-table"><thead><tr>' +
      cols.map(function (c) { return '<th data-sort="' + c[0] + '">' + c[1] + (sortKey === c[0] ? (sortDir > 0 ? " ▲" : " ▼") : "") + "</th>"; }).join("") + "</tr></thead><tbody>" +
      rows.map(function (r) {
        return '<tr><td><a href="#card/' + r.x.slug + '">' + esc(r.name) + "</a></td><td>" + statusBadge(r.status) + "</td><td>" + r.reviews + "</td><td>" + (r.accuracy < 0 ? "—" : r.accuracy + "%") +
          "</td><td>" + (r.avgConfidence || "—") + "</td><td>" + r.lapses + "</td><td>" + r.independent + "</td><td>" + niceDay(r.next) + " <span class=\"muted\">(" + rel(r.next) + ")</span></td></tr>";
      }).join("") + "</tbody></table></div>";

    // history
    var hist = R.history(25);
    var solvedLabel = { yes: "solved solo", hints: "solved with hints", no: "couldn't solve", skipped: "—" };
    h += '<h2 class="lx-h"><span class="bar"></span>Revision history</h2><div class="lx-panel rp-table-wrap"><table class="rp-table"><thead><tr><th>Date</th><th>Pattern</th><th>Rating</th><th>Practice problem</th><th>Next gap</th></tr></thead><tbody>' +
      hist.map(function (e) {
        return "<tr><td>" + niceDay(e.h.day) + '</td><td><a href="#card/' + e.slug + '">' + esc(e.pattern.name) + "</a></td><td>" + esc(e.h.rating) + "</td><td>" + esc(e.h.problem || "") +
          (e.h.solved && e.h.solved !== "skipped" ? ' <span class="muted">(' + solvedLabel[e.h.solved] + ")</span>" : "") + "</td><td>" + e.h.interval + "d</td></tr>";
      }).join("") + "</tbody></table></div>";

    shell("analytics", h);
    wireStarts();
    root.querySelectorAll("th[data-sort]").forEach(function (th) {
      th.addEventListener("click", function () {
        if (sortKey === th.dataset.sort) sortDir = -sortDir; else { sortKey = th.dataset.sort; sortDir = 1; }
        viewAnalytics();
      });
    });
  }

  /* ============================== RELATED ============================== */
  function relCard(r) {
    var a = pat(r.a), b = pat(r.b);
    if (!a || !b) return "";
    return '<div class="lx-panel rp-rel"><h3>' + esc(r.title) + '</h3><p class="muted" style="margin:0 0 6px">' + esc(r.shared) + "</p>" +
      '<div class="vs"><div class="side"><b>Choose <a href="pattern.html?p=' + a.slug + '">' + esc(a.name) + "</a> when…</b>" + esc(r.chooseA) +
      '<div class="muted" style="font-size:12.5px;margin-top:6px">e.g. ' + esc((r.examples.a || []).join(" · ")) + "</div></div>" +
      '<div class="side"><b>Choose <a href="pattern.html?p=' + b.slug + '">' + esc(b.name) + "</a> when…</b>" + esc(r.chooseB) +
      '<div class="muted" style="font-size:12.5px;margin-top:6px">e.g. ' + esc((r.examples.b || []).join(" · ")) + "</div></div></div>" +
      '<div class="test">🧭 <strong>Deciding question:</strong> ' + esc(r.test) + "</div>" +
      '<div class="trap">⚠️ <strong>Classic trap:</strong> ' + esc(r.trap) + "</div></div>";
  }
  function viewRelated() {
    shell("related", '<h2 class="lx-h"><span class="bar"></span>Related Patterns</h2><p class="muted" style="margin-top:-4px">Patterns that look alike in a problem statement. For each pair: what they share, when to pick which, and the one question that decides it.</p>' +
      (window.DSA_PATTERN_RELATIONS || []).map(relCard).join(""));
  }

  /* ============================== SETTINGS ============================== */
  function viewSettings() {
    var s = R.settings();
    var h = '<h2 class="lx-h"><span class="bar"></span>Revision schedule</h2><div class="lx-panel rp-settings">' +
      "<label>Revision ladder (days between revisions when you rate <em>Good</em>)</label>" +
      '<div class="rp-ladder" id="rp-ladder">' + s.ladder.map(function (d, i) {
        return '<span class="muted" style="font-size:12px">R' + (i + 1) + '</span><input class="lx-input" type="number" min="1" max="365" value="' + d + '" aria-label="Revision ' + (i + 1) + ' gap in days">';
      }).join("") + '<button class="btn" type="button" id="rp-add">+ step</button><button class="btn" type="button" id="rp-rm">− step</button></div>' +
      '<div class="row" style="margin-top:14px">' +
      field("again", "Again → revise after (days)", s.again) + field("hard", "Hard → revise after (days)", s.hard) + field("easyMin", "Easy → at least (days)", s.easyMin) +
      field("dailyLimit", "Max reviews per day", s.dailyLimit) + field("minutesPerReview", "Minutes per review", s.minutesPerReview) + field("newPerWeek", "New patterns per week", s.newPerWeek) +
      '</div><div style="margin-top:16px;display:flex;gap:8px;flex-wrap:wrap"><button class="btn primary" type="button" id="rp-save">Save settings</button><button class="btn" type="button" id="rp-defaults">Restore defaults</button></div></div>' +

      '<div class="lx-panel md"><h3>How scheduling works</h3><ul>' +
      "<li><strong>Learned</strong> → first recall after " + s.ladder[0] + " day" + (s.ladder[0] > 1 ? "s" : "") + ".</li>" +
      "<li><strong>Good</strong> (understood, maybe with a hint) → one step up the ladder: " + s.ladder.join(" → ") + " days.</li>" +
      "<li><strong>Easy</strong> (solved independently) → two steps up, and at least " + s.easyMin + " days.</li>" +
      "<li><strong>Hard</strong> (remembered with difficulty) → same step, again in " + s.hard + " days.</li>" +
      "<li><strong>Again</strong> (couldn't remember) → two steps down, again in " + s.again + " day" + (s.again > 1 ? "s" : "") + ".</li>" +
      "<li><strong>Weak patterns</strong> (2+ <em>Again</em> in the last 5, or low recent confidence) get their Good/Easy gaps halved so they come back more often.</li>" +
      "<li><strong>Mastered</strong> = 5 ladder steps completed and your last two ratings Good or Easy. Opening a page never marks anything as mastered.</li>" +
      "<li><strong>Priority</strong> each day: overdue → weak → longest since revised; new patterns only fill spare capacity.</li></ul></div>" +

      '<h2 class="lx-h"><span class="bar"></span>Your data</h2><div class="lx-panel"><p class="muted" style="margin-top:0;font-size:14px">Revision history is stored in this browser (localStorage, key <code>dsa-revision</code>) — like the rest of the handbook\'s progress. Export a backup to move it to another device.</p>' +
      '<div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn" type="button" id="rp-export">⬇ Export backup</button><label class="btn" style="cursor:pointer">⬆ Import backup<input type="file" accept="application/json,.json" id="rp-importfile" hidden></label>' +
      '<button class="btn" type="button" id="rp-reset" style="color:var(--red)">Reset revision data</button></div></div>';
    shell("settings", h);

    document.getElementById("rp-add").onclick = function () {
      var box = document.getElementById("rp-ladder"), ins = box.querySelectorAll("input");
      if (ins.length >= 12) return;
      var last = +ins[ins.length - 1].value || 30;
      var lbl = document.createElement("span"); lbl.className = "muted"; lbl.style.fontSize = "12px"; lbl.textContent = "R" + (ins.length + 1);
      var inp = document.createElement("input"); inp.className = "lx-input"; inp.type = "number"; inp.min = 1; inp.max = 365; inp.value = Math.min(365, last * 2);
      box.insertBefore(lbl, document.getElementById("rp-add")); box.insertBefore(inp, document.getElementById("rp-add"));
    };
    document.getElementById("rp-rm").onclick = function () {
      var box = document.getElementById("rp-ladder"), ins = box.querySelectorAll("input");
      if (ins.length <= 2) return;
      var last = ins[ins.length - 1]; last.previousElementSibling.remove(); last.remove();
    };
    document.getElementById("rp-save").onclick = function () {
      var patch = { ladder: [].map.call(document.querySelectorAll("#rp-ladder input"), function (i) { return +i.value; }) };
      ["again", "hard", "easyMin", "dailyLimit", "minutesPerReview", "newPerWeek"].forEach(function (k) { patch[k] = +document.getElementById("rp-s-" + k).value; });
      R.setSettings(patch); viewSettings(); toast("Settings saved. Future revisions use the new schedule.");
    };
    document.getElementById("rp-defaults").onclick = function () { R.setSettings(JSON.parse(JSON.stringify(R.DEFAULTS))); viewSettings(); toast("Defaults restored."); };
    document.getElementById("rp-export").onclick = function () {
      var blob = new Blob([R.exportJSON()], { type: "application/json" });
      var a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = "dsa-revision-" + R.today() + ".json";
      document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 100);
    };
    document.getElementById("rp-importfile").onchange = function (e) {
      var f = e.target.files[0]; if (!f) return;
      var rd = new FileReader();
      rd.onload = function () { if (R.importJSON(rd.result)) { toast("Backup imported."); route(); } else toast("That file isn't a valid revision backup.", true); };
      rd.readAsText(f);
    };
    document.getElementById("rp-reset").onclick = function () {
      if (confirm("Delete ALL revision schedules and history? Your pattern completion and bookmarks are not affected.")) { R.reset(); toast("Revision data reset."); route(); }
    };
  }
  function field(k, label, v) { return '<div><label for="rp-s-' + k + '">' + label + '</label><input class="lx-input" style="width:100%" type="number" min="1" max="365" id="rp-s-' + k + '" value="' + v + '"></div>'; }

  /* ============================== SESSION ============================== */
  function startSession(slug) {
    var u = new URL(location.href); u.searchParams.set("session", slug); u.hash = "";
    history.pushState(null, "", u.pathname + u.search);
    route();
  }
  function endSession(to) {
    var u = new URL(location.href); u.searchParams.delete("session");
    history.pushState(null, "", u.pathname + u.search + (to ? "#" + to : ""));
    route();
  }

  function viewSession(slug) {
    var p = pat(slug);
    crumb.innerHTML = '<a href="index.html">zariya.in</a> › <a href="dsa.html">DSA</a> › <a href="revision-planner.html">Revision Planner</a> › Session';
    if (!p) { root.innerHTML = errorBox("No pattern called “" + slug + "”."); return; }
    root.innerHTML = spinner("Preparing your revision session…");
    C.load(slug).then(function (c) {
      var x = R.info(slug);
      var sessionNo = x ? x.rec.revisionCount : 0;
      var prac = C.practiceFor(c, sessionNo);
      var S = { step: 1, solved: null, notes: "", seconds: 0, timer: null };

      function frame(body) {
        var names = ["Recall the pattern", "Recall the algorithm", "Solve a problem", "Rate yourself"];
        root.innerHTML = '<div class="rp-session lx-fade">' +
          '<div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap"><div><div class="muted" style="font-size:12px;text-transform:uppercase;letter-spacing:.6px;font-weight:700">Revision session' +
          (x ? " · Revision " + (x.rec.revisionCount + 1) : " · first recall") + '</div><h1 style="margin:2px 0;font-size:26px">' + DSAApp.pad(p.id) + ". " + esc(p.name) + "</h1></div>" +
          '<button class="btn" type="button" id="rp-exit">✕ Exit session</button></div>' +
          '<div class="rp-progress">' + names.map(function (n, i) { return '<div class="' + (i + 1 === S.step ? "on" : i + 1 < S.step ? "done" : "") + '">' + (i + 1) + ". " + n + "</div>"; }).join("") + "</div>" +
          body + "</div>";
        document.getElementById("rp-exit").onclick = function () { stopTimer(); endSession("today"); };
        DSAMarkdown.wire(root);
        root.querySelectorAll("[data-reveal]").forEach(function (b) {
          b.addEventListener("click", function () { document.getElementById(b.dataset.reveal).hidden = false; b.remove(); });
        });
        window.scrollTo({ top: 0, behavior: "smooth" });
      }
      function prompt(id, question, answerHTML, placeholder) {
        return '<div class="rp-prompt"><div class="pq">' + question + "</div>" +
          '<textarea class="lx-textarea" data-note placeholder="' + esc(placeholder || "Answer from memory first (optional — thinking it through counts too)") + '"></textarea>' +
          '<div style="margin-top:8px"><button class="btn" type="button" data-reveal="' + id + '">👁 Reveal answer</button></div>' +
          '<div class="rp-answer md" id="' + id + '" hidden>' + answerHTML + "</div></div>";
      }
      function collectNotes() { [].forEach.call(root.querySelectorAll("[data-note]"), function (t) { if (t.value.trim()) S.notes += (S.notes ? "\n" : "") + t.value.trim(); }); }
      function stopTimer() { if (S.timer) { clearInterval(S.timer); S.timer = null; } }
      function nav(back, next, nextLabel) {
        return '<div style="display:flex;justify-content:space-between;margin-top:18px;gap:8px">' +
          (back ? '<button class="btn" type="button" id="rp-back">← Back</button>' : "<span></span>") +
          '<button class="btn primary" type="button" id="rp-next">' + (nextLabel || "Next →") + "</button></div>";
      }
      function wireNav(back, next) {
        var b = document.getElementById("rp-back"); if (b) b.onclick = function () { collectNotes(); S.step--; render(); };
        document.getElementById("rp-next").onclick = function () { collectNotes(); if (next) next(); else { S.step++; render(); } };
      }

      function render() {
        if (S.step === 1) {
          frame('<p class="muted">Before looking at anything, pull it out of memory. Retrieval — not re-reading — is what makes it stick.</p>' +
            prompt("a1", "1. What is this pattern? What problem does it solve?", "<p><strong>" + esc(c.oneLiner) + "</strong></p>" + md(c.solves)) +
            prompt("a2", "2. When should you use it? Which words or constraints in a problem give it away?", md(c.whenToUse) + '<div class="chips">' + c.keywords.map(function (k) { return '<span class="chip">' + esc(k) + "</span>"; }).join("") + "</div>") +
            prompt("a3", "3. What is the main intuition — the one idea that makes it work?", "<p><strong>" + inline(c.coreIdea) + "</strong></p>" + md(c.intuition)) +
            nav(false));
          wireNav(false);
        } else if (S.step === 2) {
          frame('<div class="lx-panel md"><h3 style="margin-top:0">' + esc(c.example.title) + (c.example.leetcode ? ' <span class="muted" style="font-weight:500;font-size:14px">LeetCode ' + c.example.leetcode + "</span>" : "") + "</h3>" + md(c.example.statement) + "</div>" +
            prompt("a4", "Explain the approach — in your head, out loud, or in the notes box. What would you do first, and why?",
              "<h4>Thought process</h4>" + md(c.example.thought) + "<h4>Algorithm</h4>" + md(c.algorithm), "Your approach, step by step…") +
            nav(true));
          wireNav(true);
        } else if (S.step === 3) {
          var url = prac ? C.lcUrl(prac.num, prac.name) : null;
          frame('<div class="lx-panel"><div class="muted" style="font-size:12px;text-transform:uppercase;letter-spacing:.6px;font-weight:700">Practice problem</div>' +
            (prac ? '<h3 style="margin:4px 0">' + (prac.num ? prac.num + ". " : "") + esc(prac.name) + "</h3>" +
              '<p class="muted" style="font-size:14px">Attempt it <strong>before</strong> opening any solution. Aim to recognise the pattern within a minute and finish in ~20 minutes.</p>' +
              '<div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap"><a class="btn primary" href="' + url + '" target="_blank" rel="noopener">Open on LeetCode ↗</a>' +
              '<button class="btn" type="button" id="rp-timer-btn">⏱ Start timer</button><span class="rp-timer" id="rp-timer">00:00</span></div>'
              : '<p>No practice problem is listed for this pattern — re-implement the template from memory instead.</p>') + "</div>" +
            '<div class="lx-panel"><strong>How did it go?</strong><div class="rp-solved" style="margin-top:10px">' +
            [["yes", "✅ Solved independently"], ["hints", "💡 Solved with hints"], ["no", "❌ Couldn't solve"], ["skipped", "⏭ Skipped"]].map(function (o) {
              return '<button class="btn' + (S.solved === o[0] ? " sel" : "") + '" type="button" data-solved="' + o[0] + '">' + o[1] + "</button>";
            }).join("") + "</div>" +
            '<div id="rp-sol" style="margin-top:12px" ' + (S.solved ? "" : "hidden") + ">" +
            (prac && prac.journey ? '<a class="btn" href="solution-explorer.html?problem=' + prac.journey + '" target="_blank" rel="noopener">🧩 Open the full Brute → Optimal journey ↗</a>' : "") +
            '<details style="margin-top:10px"><summary>Show the worked solution for ' + esc(c.example.title) + " (same pattern)</summary>" + md(c.example.code) + "</details>" +
            '<details style="margin-top:6px"><summary>Show the pattern templates</summary>' + md(c.templates) + "</details></div></div>" +
            nav(true, null, "Rate yourself →"));
          var tb = document.getElementById("rp-timer-btn"), tl = document.getElementById("rp-timer");
          function paint() { tl.textContent = String(Math.floor(S.seconds / 60)).padStart(2, "0") + ":" + String(S.seconds % 60).padStart(2, "0"); }
          if (tb) { paint(); tb.onclick = function () {
            if (S.timer) { stopTimer(); tb.textContent = "⏱ Resume"; }
            else { S.timer = setInterval(function () { S.seconds++; paint(); }, 1000); tb.textContent = "⏸ Pause"; }
          }; }
          root.querySelectorAll("[data-solved]").forEach(function (b) {
            b.addEventListener("click", function () {
              S.solved = b.dataset.solved; stopTimer();
              root.querySelectorAll("[data-solved]").forEach(function (o) { o.classList.toggle("sel", o === b); });
              document.getElementById("rp-sol").hidden = false;
            });
          });
          wireNav(true, function () {
            if (!S.solved) { toast("Pick how the attempt went first (or Skipped).", true); return; }
            stopTimer(); S.step = 4; render();
          });
        } else if (S.step === 4) {
          var pv = R.preview(slug);
          var opts = [["again", "Again", "I couldn't remember the approach."], ["hard", "Hard", "I remembered it, with difficulty."], ["good", "Good", "I understood it but needed some hints."], ["easy", "Easy", "I could solve it independently."]];
          frame('<p>Be honest — the schedule only works if the rating matches reality. ' +
            (S.solved === "yes" ? "You solved the problem on your own, so <strong>Easy</strong> or <strong>Good</strong> fits." : S.solved === "no" ? "You couldn't solve the problem, so <strong>Again</strong> or <strong>Hard</strong> is likely right." : "") + "</p>" +
            '<div class="rp-rate">' + opts.map(function (o) {
              return '<button type="button" class="' + o[0] + '" data-rate="' + o[0] + '"><b>' + o[1] + "</b><small>" + o[2] + '</small><span class="when">Next: ' + rel(pv[o[0]].date) + "</span></button>";
            }).join("") + "</div>" + nav(true, null, "Skip rating"));
          wireNav(true, function () { endSession("today"); });
          var nx = document.getElementById("rp-next"); nx.className = "btn"; nx.textContent = "Exit without saving";
          root.querySelectorAll("[data-rate]").forEach(function (b) {
            b.addEventListener("click", function () {
              var rec = R.review(slug, b.dataset.rate, { solved: S.solved, problem: prac ? ((prac.num ? prac.num + " " : "") + prac.name) : null, note: S.notes });
              done(rec);
            });
          });
        }
      }

      function done(rec) {
        var st = R.stats(), nextDue = R.dueToday().filter(function (d) { return d.slug !== slug; })[0];
        root.innerHTML = '<div class="rp-session lx-fade"><div class="lx-panel lx-empty"><div class="big">' + (rec.confidenceRating === "again" ? "💪" : "🎉") + "</div>" +
          "<h3>Revision saved</h3><p><strong>" + esc(p.name) + "</strong> comes back on <strong>" + niceDay(rec.nextReviewAt) + "</strong> (" + rel(rec.nextReviewAt) + "). " +
          "Status: " + statusBadge(rec.masteryStatus) + "</p>" +
          '<p class="muted">🔥 ' + st.streak + "-day streak · " + st.dueToday + " still due today</p>" +
          '<div style="display:flex;gap:8px;justify-content:center;flex-wrap:wrap;margin-top:12px">' +
          (nextDue ? '<button class="btn primary" type="button" data-start="' + nextDue.slug + '">▶ Next: ' + esc(nextDue.pattern.name) + "</button>" : "") +
          '<button class="btn" type="button" id="rp-back-planner">Back to planner</button></div></div></div>';
        wireStarts();
        document.getElementById("rp-back-planner").onclick = function () { endSession("today"); };
      }
      render();
    }).catch(function (e) {
      root.innerHTML = errorBox("Couldn't prepare this session: " + e.message, true) + '<p><a class="btn" href="revision-planner.html">← Back to planner</a></p>';
      var r = root.querySelector("[data-retry]"); if (r) r.onclick = function () { viewSession(slug); };
    });
  }

  /* =============================== misc =============================== */
  function toast(msg, bad) {
    var t = document.createElement("div");
    t.textContent = msg; t.setAttribute("role", "status");
    t.style.cssText = "position:fixed;left:50%;bottom:24px;transform:translateX(-50%);z-index:100;padding:10px 18px;border-radius:999px;font-size:14px;box-shadow:var(--shadow-lg);color:#fff;background:" + (bad ? "var(--red)" : "var(--accent)");
    document.body.appendChild(t);
    setTimeout(function () { t.remove(); }, 2600);
  }

  function route() {
    var session = DSAApp.qparam("session");
    if (session) { viewSession(session); return; }
    var h = location.hash.replace(/^#/, "");
    if (h.indexOf("card/") === 0) return viewCard(decodeURIComponent(h.slice(5)));
    ({ patterns: viewPatterns, week: viewWeek, analytics: viewAnalytics, related: viewRelated, settings: viewSettings }[h] || viewToday)();
  }

  try {
    if (!R || !C) throw new Error("The revision engine did not load.");
    window.addEventListener("hashchange", route);
    window.addEventListener("popstate", route);
    route();
  } catch (e) {
    root.innerHTML = errorBox(e.message);
  }
})();
