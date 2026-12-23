/* =====================================================================
 * revision-content.js — builds a Pattern Revision Card from the pattern's
 * existing markdown (markdown/<slug>.md, embedded in content.js), so the 100
 * patterns are never duplicated. Every pattern file shares the same 15
 * sections; this module extracts the parts a revision needs.
 *
 *   DSARevisionContent.load(slug) → Promise<card>
 *   card = { slug, pattern, oneLiner, solves, intuition, coreIdea, whenToUse,
 *            hiddenClues, interviewHints, keywords, constraints, algorithm,
 *            time, space, mistakes, edgeCases, example:{title,leetcode,statement,
 *            thought,dryRun,code}, templates, practice:[{num,name,difficulty}],
 *            fiveMinute:[...], journeys:[index entries] }
 *
 * Depends on: DSA_PATTERNS, DSAApp.loadContent (content.js or fetch fallback),
 * optional DSA_SOLUTION_INDEX (to link Solution Explorer journeys).
 * ===================================================================== */
(function () {
  "use strict";
  var cache = {};

  function h2Sections(md) {
    var out = {}, re = /^## (\d+)\.\s+(.+)$/gm, m, marks = [];
    while ((m = re.exec(md))) marks.push({ n: +m[1], title: m[2], start: m.index, bodyStart: re.lastIndex });
    marks.forEach(function (mk, i) {
      var end = i + 1 < marks.length ? marks[i + 1].start : md.length;
      out[mk.n] = { title: mk.title, body: md.slice(mk.bodyStart, end).replace(/\n---\s*$/m, "").trim() };
    });
    return out;
  }
  function h3(body, re) {
    if (!body) return "";
    var parts = body.split(/^### /m);
    for (var i = 1; i < parts.length; i++) {
      var nl = parts[i].indexOf("\n");
      var head = nl === -1 ? parts[i] : parts[i].slice(0, nl);
      if (re.test(head)) return (nl === -1 ? "" : parts[i].slice(nl + 1)).replace(/\n---\s*$/, "").trim();
    }
    return "";
  }
  function h3Head(body, re) {
    var m = (body || "").match(new RegExp("^### (" + re.source + ".*)$", "m"));
    return m ? m[1] : "";
  }
  function bullets(text, max) {
    var out = [];
    (text || "").split("\n").forEach(function (l) {
      var m = l.match(/^\s*(?:[-*]|\d+\.)\s+(.+)/);
      if (m && !/^\s{2,}/.test(l)) out.push(m[1].trim());
    });
    return max ? out.slice(0, max) : out;
  }
  function firstPara(text) {
    return (text || "").split(/\n\s*\n/).map(function (s) { return s.trim(); }).filter(function (s) { return s && !/^(```|\||#)/.test(s); })[0] || "";
  }
  function stripMd(s) { return String(s || "").replace(/\*\*|__|`/g, "").replace(/^>\s*/gm, "").trim(); }

  var EDGE_RE = /edge|empty|single|overflow|duplicate|negative|zero|boundar|null|nil|off-by-one|inclusive|exclusive|equal/i;

  function build(slug, md) {
    var p = (window.DSA_PATTERNS || []).filter(function (x) { return x.slug === slug; })[0];
    var S = h2Sections(md);
    var s1 = (S[1] || {}).body, s2 = (S[2] || {}).body, s4 = (S[4] || {}).body;
    var one = md.match(/\*\*One-liner:\*\*\s*(.+)/);
    var core = h3(s4, /^Core idea/i);
    var coreQuote = (core.match(/^>\s*(.+)$/m) || [])[1] || "";
    var cheat = h3((S[15] || {}).body, /One-Page Cheat Sheet/i);
    var tm = cheat.match(/TIME\s*:\s*(.+?)\s{2,}SPACE\s*:\s*(.+)/);
    var time = tm ? tm[1].trim() : "", space = tm ? tm[2].trim() : "";
    if (!time) {
      var row = ((S[6] || {}).body || "").match(/^\|\s*Time \(worst\)\s*\|.*\|\s*([^|]+?)\s*\|\s*$/m);
      if (row) time = stripMd(row[1]);
    }
    var mistakes = bullets((S[7] || {}).body);
    var s9 = (S[9] || {}).body || "";
    var probHead = h3Head(s9, /Problem/);
    var lcm = probHead.match(/LeetCode\s+(\d+)/i);
    var practice = [];
    ((S[12] || {}).body || "").split("\n").forEach(function (l) {
      var c = l.split("|").map(function (x) { return x.trim(); });
      if (c.length >= 5 && /^\d+$/.test(c[1])) practice.push({ num: +c[1], name: c[2], difficulty: c[3], why: c[4] });
    });
    var journeys = (window.DSA_SOLUTION_INDEX || []).filter(function (j) { return j.pattern === slug; });
    var related = (window.DSA_SOLUTION_INDEX || []).filter(function (j) { return j.pattern !== slug && (j.related || []).indexOf(slug) !== -1; });

    return {
      slug: slug, pattern: p,
      oneLiner: one ? stripMd(one[1]) : (p ? p.summary : ""),
      solves: h3(s1, /^Definition/i) || (p ? p.summary : ""),
      intuition: h3(s1, /^Intuition/i),
      coreIdea: (coreQuote || firstPara(core)).replace(/^>\s*/, "").replace(/^\*\*([\s\S]*)\*\*$/, "$1").trim(), // markdown, render inline
      coreIdeaMd: core,
      whenToUse: h3(s4, /How should I recognize/i),
      hiddenClues: bullets(h3(s2, /Hidden clues/i)),
      interviewHints: bullets(h3(s2, /Interview hints/i)),
      keywords: (function () {
        var kw = h3(s2, /^Keywords/i).replace(/\.$/, "").split(/,\s*/).map(stripMd).filter(Boolean);
        return kw.length ? kw : (p ? p.keywords : []);
      })(),
      constraints: bullets(h3(s2, /^Constraints/i)),
      algorithm: h3(s4, /^Steps/i) || h3(s4, /thought process/i) || firstPara(core) || h3((S[3] || {}).body, /^Algorithm/i),
      thoughtProcess: h3(s4, /thought process/i),
      time: time, space: space,
      mistakes: mistakes.slice(0, 6),
      edgeCases: mistakes.filter(function (m) { return EDGE_RE.test(m); }).slice(0, 4),
      example: {
        title: probHead.replace(/^Problem\s*[—-]\s*/, "").replace(/\s*\(LeetCode \d+\)\s*$/, ""),
        leetcode: lcm ? +lcm[1] : null,
        statement: firstPara(s9.split(/^### /m)[1] ? s9.split(/^### /m)[1].replace(/^.*\n/, "") : ""),
        thought: h3(s9, /Thought Process/i),
        dryRun: h3(s9, /Dry Run/i),
        code: h3(s9, /^Code/i)
      },
      templates: (S[5] || {}).body || "",
      practice: practice,
      fiveMinute: bullets(h3((S[15] || {}).body, /5-Minute Revision/i)),
      journeys: journeys,
      relatedJourneys: related
    };
  }

  function load(slug) {
    if (cache[slug]) return Promise.resolve(cache[slug]);
    if (!window.DSAApp || !window.DSAApp.loadContent) return Promise.reject(new Error("content loader unavailable"));
    return window.DSAApp.loadContent(slug).then(function (md) {
      if (!md || md.indexOf("## 1.") === -1) throw new Error("pattern content is empty or malformed");
      cache[slug] = build(slug, md);
      return cache[slug];
    });
  }

  /* LeetCode link — same convention as the rest of the handbook (search by number). */
  function lcUrl(num, title) {
    return "https://leetcode.com/problemset/all/?search=" + encodeURIComponent(num || title || "");
  }

  /* Pick the practice problem for a revision session: rotates through the
     pattern's LeetCode set (skipping the worked example) so each session
     tests recall on a different problem. A Solution Explorer journey for the
     pattern is preferred on the first session. */
  function practiceFor(card, sessionNumber) {
    var n = sessionNumber || 0;
    var js = card.journeys || [];
    if (js.length && n % 2 === 0) {
      var j = js[(n / 2) % js.length];
      return { num: j.leetcode, name: j.title, difficulty: j.difficulty, journey: j.id };
    }
    var pool = card.practice.filter(function (x) { return x.num !== card.example.leetcode; });
    if (!pool.length) pool = card.practice;
    if (!pool.length) return card.example.leetcode ? { num: card.example.leetcode, name: card.example.title, difficulty: "" } : null;
    var pick = pool[n % pool.length];
    var jj = js.filter(function (x) { return x.leetcode === pick.num; })[0];
    return { num: pick.num, name: pick.name, difficulty: pick.difficulty, journey: jj ? jj.id : null };
  }

  window.DSARevisionContent = { load: load, build: build, lcUrl: lcUrl, practiceFor: practiceFor };
})();
