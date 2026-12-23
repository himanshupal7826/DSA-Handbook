#!/usr/bin/env node
/* =====================================================================
 * tools/solutions/build.js — Solution Explorer content pipeline.
 *
 * Source : tools/solutions/src/<problem-id>.md   (authoring format below)
 * Output : assets/js/solutions/<problem-id>.js   (DSASolutions.register({...}))
 *          assets/js/solutions/index.js          (lightweight catalog)
 *
 * Usage (from the project root):
 *   node tools/solutions/build.js                 # parse + lint + emit
 *   node tools/solutions/build.js --run           # ...and compile/run every
 *                                                 #    approach in Go/Python/Java/C++
 *   node tools/solutions/build.js --run --only two-sum,3sum
 *   node tools/solutions/build.js --run --lang python
 *
 * ---------------------------------------------------------------------
 * AUTHORING FORMAT — a file is a list of blocks. A block starts with a line
 * "@@ <name>" and runs until the next "@@" line. Markdown everywhere.
 *
 *   @@ meta              key: value lines — id, title, leetcode, difficulty,
 *                        pattern (slug), related (comma-separated slugs)
 *   @@ statement         problem statement (md)
 *   @@ examples          examples (md)
 *   @@ constraints       md list
 *   @@ recognition       "Pattern identification": why this pattern fits (md)
 *   @@ signals           md list of recognition signals
 *   @@ recognize         how to recognize this pattern in a NEW question (md)
 *   @@ interview         think-aloud interview script (md)
 *   @@ approach <brute|better|optimal>
 *   @@ .<field>          a field of the current approach (see FIELDS)
 *   @@ harness           fenced blocks "```<lang> pre" / "```<lang> post";
 *                        pre is placed before the solution, post after it.
 *   @@ expected          exact stdout every approach/language must print
 *
 * An approach with no meaningful version (typically "better") uses a single
 * field "@@ .none" whose body explains WHY there is no intermediate step.
 * ===================================================================== */
"use strict";
const fs = require("fs");
const path = require("path");
const os = require("os");
const { execFile } = require("child_process");

const ROOT = path.resolve(__dirname, "..", "..");
const SRC = path.join(__dirname, "src");
const OUT = path.join(ROOT, "assets", "js", "solutions");
const LANGS = ["go", "python", "java", "cpp"];
const APPROACH_KEYS = ["brute", "better", "optimal"];
const FIELDS = {
  title: "text", summary: "text", goal: "md", intuition: "md", insight: "md",
  steps: "list", whyWorks: "md", dryRun: "md", visual: "json",
  time: "text", space: "text", complexity: "md", bottleneck: "md",
  improve: "md", tradeoffs: "md", edgeCases: "list", code: "code", none: "md"
};
const REQUIRED_APPROACH = ["title", "summary", "goal", "intuition", "steps", "whyWorks", "dryRun", "time", "space", "complexity", "code"];

const args = process.argv.slice(2);
const RUN = args.includes("--run");
const only = argVal("--only");
const langOnly = argVal("--lang");
function argVal(name) {
  const i = args.indexOf(name);
  return i !== -1 && args[i + 1] ? args[i + 1].split(",").map(s => s.trim()) : null;
}

/* ------------------------------ parsing ------------------------------ */
function parseList(md) {
  const items = [];
  // Plain lines (no "-", "*" or "1." markers anywhere) → one item per line.
  if (!/^\s*(?:[-*]|\d+\.)\s+/m.test(md)) return md.split("\n").map(s => s.trim()).filter(Boolean);
  md.split("\n").forEach(line => {
    const m = line.match(/^\s*(?:[-*]|\d+\.)\s+(.*)$/);
    if (m && !/^\s{2,}/.test(line)) items.push(m[1]);
    else if (line.trim() && items.length) items[items.length - 1] += "\n" + line.replace(/^\s{2,}/, "");
  });
  return items;
}
function parseCode(md) {
  const out = {};
  const re = /```(\w+)(?:[ \t]+(\w+))?[ \t]*\n([\s\S]*?)\n```/g;
  let m;
  while ((m = re.exec(md))) {
    const lang = normLang(m[1]);
    if (m[2]) { out[lang] = out[lang] || {}; out[lang][m[2]] = m[3]; }
    else out[lang] = m[3];
  }
  return out;
}
function normLang(l) {
  l = l.toLowerCase();
  return { golang: "go", py: "python", "c++": "cpp", cc: "cpp" }[l] || l;
}

function parseFile(file) {
  const text = fs.readFileSync(file, "utf8").replace(/\r\n/g, "\n");
  const blocks = [];
  let cur = null;
  text.split("\n").forEach(line => {
    const m = line.match(/^@@\s+(.+?)\s*$/);
    if (m) { cur = { head: m[1], body: [] }; blocks.push(cur); }
    else if (cur) cur.body.push(line);
  });
  const prob = { approaches: [] };
  const errors = [];
  let ap = null;
  blocks.forEach(b => {
    const body = b.body.join("\n").replace(/^\n+|\s+$/g, "");
    if (b.head === "meta") {
      body.split("\n").forEach(l => {
        const mm = l.match(/^(\w+):\s*(.*)$/);
        if (mm) prob[mm[1]] = mm[2].trim();
      });
    } else if (b.head.startsWith("approach")) {
      const key = b.head.split(/\s+/)[1];
      if (!APPROACH_KEYS.includes(key)) errors.push("unknown approach key: " + key);
      ap = { key };
      prob.approaches.push(ap);
    } else if (b.head.startsWith(".")) {
      const f = b.head.slice(1);
      if (!ap) { errors.push("field ." + f + " outside an approach"); return; }
      if (!FIELDS[f]) { errors.push("unknown field ." + f + " in " + ap.key); return; }
      if (FIELDS[f] === "list") ap[f] = parseList(body);
      else if (FIELDS[f] === "code") ap[f] = parseCode(body);
      else if (FIELDS[f] === "json") {
        try { ap[f] = JSON.parse(body); } catch (e) { errors.push("bad JSON in ." + f + " (" + ap.key + "): " + e.message); }
      } else ap[f] = body;
    } else if (b.head === "harness") {
      ap = null; prob.harness = parseCode(body);
    } else if (b.head === "expected") {
      ap = null; prob.expected = body;
    } else if (b.head === "signals" || b.head === "constraints") {
      ap = null; prob[b.head] = parseList(body);
    } else {
      ap = null; prob[b.head] = body;
    }
  });
  if (prob.leetcode) prob.leetcode = Number(prob.leetcode);
  prob.related = prob.related ? prob.related.split(",").map(s => s.trim()).filter(Boolean) : [];
  return { prob, errors };
}

/* ------------------------------- linting ------------------------------ */
function patternSlugs() {
  const src = fs.readFileSync(path.join(ROOT, "assets/js/patterns-data.js"), "utf8");
  return new Set([...src.matchAll(/slug:\s*"([^"]+)"/g)].map(m => m[1]));
}
function lint(prob, errors, slugs) {
  ["id", "title", "difficulty", "pattern", "statement", "examples", "recognition", "recognize", "interview", "expected"].forEach(k => {
    if (!prob[k]) errors.push("missing " + k);
  });
  if (prob.pattern && !slugs.has(prob.pattern)) errors.push("unknown pattern slug " + prob.pattern);
  prob.related.forEach(r => { if (!slugs.has(r)) errors.push("unknown related slug " + r); });
  if (!["Easy", "Medium", "Hard"].includes(prob.difficulty)) errors.push("difficulty must be Easy|Medium|Hard");
  const keys = prob.approaches.map(a => a.key);
  if (keys.join() !== "brute,better,optimal") errors.push("approaches must be exactly brute, better, optimal in order (got " + keys.join() + ")");
  prob.approaches.forEach(a => {
    if (a.none) return;
    REQUIRED_APPROACH.forEach(f => { if (!a[f] || (Array.isArray(a[f]) && !a[f].length)) errors.push(a.key + ": missing ." + f); });
    LANGS.forEach(l => { if (!a.code || typeof a.code[l] !== "string") errors.push(a.key + ": missing " + l + " code"); });
    if (a.visual) {
      if (!Array.isArray(a.visual.array) || !Array.isArray(a.visual.steps)) errors.push(a.key + ": visual needs array[] and steps[]");
    }
  });
  const opt = prob.approaches.find(a => a.key === "optimal");
  if (opt && !opt.none && (!opt.edgeCases || !opt.edgeCases.length)) errors.push("optimal: missing .edgeCases");
  if (!prob.harness) errors.push("missing harness");
  else LANGS.forEach(l => { if (!prob.harness[l] || !prob.harness[l].post) errors.push("harness: missing " + l + " post"); });
}

/* ------------------------------- emitting ------------------------------ */
function emit(probs) {
  if (!fs.existsSync(OUT)) fs.mkdirSync(OUT, { recursive: true });
  const keep = new Set(["index.js", "registry.js"]);
  probs.forEach(p => {
    const pub = Object.assign({}, p);
    delete pub.harness; delete pub.expected;
    const file = p.id + ".js";
    keep.add(file);
    fs.writeFileSync(path.join(OUT, file),
      "/* AUTO-GENERATED by tools/solutions/build.js from tools/solutions/src/" + p.id + ".md — edit the source, not this file. */\n" +
      "DSASolutions.register(" + JSON.stringify(pub) + ");\n");
  });
  // remove stale outputs
  fs.readdirSync(OUT).forEach(f => { if (f.endsWith(".js") && !keep.has(f)) fs.unlinkSync(path.join(OUT, f)); });
  const index = probs.map(p => ({
    id: p.id, title: p.title, leetcode: p.leetcode || null, difficulty: p.difficulty,
    pattern: p.pattern, related: p.related,
    approaches: p.approaches.map(a => a.none ? { key: a.key, none: true } : { key: a.key, title: a.title, summary: a.summary, time: a.time, space: a.space })
  }));
  fs.writeFileSync(path.join(OUT, "index.js"),
    "/* AUTO-GENERATED by tools/solutions/build.js — the Solution Explorer catalog (no heavy content).\n" +
    "   Each entry's full journey lives in assets/js/solutions/<id>.js and is loaded on demand. */\n" +
    "window.DSA_SOLUTION_INDEX = " + JSON.stringify(index, null, 1) + ";\n");
}

/* ------------------------------- running ------------------------------- */
function sh(cmd, argv, opts) {
  return new Promise(resolve => {
    execFile(cmd, argv, Object.assign({ timeout: 60000, maxBuffer: 8 << 20 }, opts), (err, stdout, stderr) => {
      resolve({ ok: !err, stdout: String(stdout), stderr: String(stderr) + (err && err.killed ? "\n[timeout]" : "") });
    });
  });
}
function goSource(code, h) {
  const imports = new Set();
  const strip = src => src.replace(/^package\s+\w+\s*$/m, "")
    .replace(/^import\s*\(\s*\n([\s\S]*?)\n\s*\)\s*$/gm, (_, body) => { body.split("\n").forEach(l => { l = l.trim(); if (l) imports.add(l); }); return ""; })
    .replace(/^import\s+("[^"]+")\s*$/gm, (_, x) => { imports.add(x); return ""; });
  const parts = [strip(h.pre || ""), strip(code), strip(h.post || "")];
  return "package main\n\nimport (\n" + [...imports].map(i => "\t" + i).join("\n") + "\n)\n\n" + parts.join("\n\n");
}
function javaSource(code, h) {
  const imports = new Set();
  const strip = src => src.replace(/^import\s+[\w.*]+;\s*$/gm, m => { imports.add(m.trim()); return ""; });
  const parts = [strip(h.pre || ""), strip(code).replace(/^public\s+class\s+Solution/m, "class Solution"), strip(h.post || "")];
  return [...imports].join("\n") + "\n\n" + parts.join("\n\n");
}
async function runOne(prob, ap, lang, tmp) {
  const h = prob.harness[lang] || {};
  const code = ap.code[lang];
  const dir = fs.mkdtempSync(path.join(tmp, prob.id + "-" + ap.key + "-" + lang + "-"));
  let r;
  if (lang === "python") {
    const f = path.join(dir, "main.py");
    fs.writeFileSync(f, [h.pre || "", code, h.post || ""].join("\n\n"));
    r = await sh("python3", ["-I", f], { cwd: dir });
  } else if (lang === "go") {
    const f = path.join(dir, "main.go");
    fs.writeFileSync(f, goSource(code, h));
    r = await sh("go", ["run", f], { cwd: dir });
  } else if (lang === "java") {
    fs.writeFileSync(path.join(dir, "Main.java"), javaSource(code, h));
    r = await sh("javac", ["-nowarn", "Main.java"], { cwd: dir });
    if (r.ok) r = await sh("java", ["-Xss64m", "-cp", dir, "Main"], { cwd: dir });
  } else if (lang === "cpp") {
    fs.writeFileSync(path.join(dir, "main.cpp"), [h.pre || "", code, h.post || ""].join("\n\n"));
    r = await sh("g++", ["-std=c++17", "-O2", "-Wall", "-o", "main", "main.cpp"], { cwd: dir });
    if (r.ok && /warning:/.test(r.stderr)) r.warn = r.stderr;
    if (r.ok) r = Object.assign(await sh(path.join(dir, "main"), [], { cwd: dir }), { warn: r.warn });
  }
  const norm = s => s.replace(/[ \t]+$/gm, "").trim();
  const pass = r.ok && norm(r.stdout) === norm(prob.expected);
  return { pass, dir, r };
}
async function runAll(probs) {
  const tmp = process.env.SOL_TMP || fs.mkdtempSync(path.join(os.tmpdir(), "dsa-sol-"));
  const jobs = [];
  probs.forEach(p => p.approaches.forEach(a => {
    if (a.none) return;
    LANGS.forEach(l => { if (!langOnly || langOnly.includes(l)) jobs.push([p, a, l]); });
  }));
  let fails = 0, i = 0;
  const results = [];
  async function worker() {
    while (i < jobs.length) {
      const [p, a, l] = jobs[i++];
      const res = await runOne(p, a, l, tmp);
      results.push([p, a, l, res]);
      if (!res.pass) {
        fails++;
        console.log("✗ " + p.id + " / " + a.key + " / " + l + "  (" + res.dir + ")");
        console.log("  expected:\n" + indent(p.expected) + "\n  got:\n" + indent(res.r.stdout || "") + (res.r.stderr ? "\n  stderr:\n" + indent(res.r.stderr.slice(0, 2000)) : ""));
      } else if (res.r.warn) {
        console.log("⚠ " + p.id + " / " + a.key + " / cpp compiler warnings:\n" + indent(res.r.warn.slice(0, 1500)));
      }
    }
  }
  await Promise.all([worker(), worker(), worker(), worker()]);
  console.log("\nRan " + jobs.length + " program(s): " + (jobs.length - fails) + " passed, " + fails + " failed.");
  return fails;
}
function indent(s) { return String(s).split("\n").map(l => "    " + l).join("\n"); }

/* -------------------------------- main -------------------------------- */
(async function main() {
  const slugs = patternSlugs();
  const files = fs.readdirSync(SRC).filter(f => f.endsWith(".md")).sort();
  const probs = [];
  let bad = 0;
  files.forEach(f => {
    const { prob, errors } = parseFile(path.join(SRC, f));
    lint(prob, errors, slugs);
    if (prob.id && prob.id + ".md" !== f) errors.push("file name must be <id>.md");
    if (errors.length) { bad++; console.log("✗ " + f + "\n" + errors.map(e => "    - " + e).join("\n")); }
    probs.push(prob);
  });
  const ids = new Set();
  probs.forEach(p => { if (ids.has(p.id)) { bad++; console.log("✗ duplicate id " + p.id); } ids.add(p.id); });
  // stable order: pattern id, then title
  const pid = s => parseInt(String(s).split("-")[0], 10) || 999;
  probs.sort((a, b) => pid(a.pattern) - pid(b.pattern) || String(a.title).localeCompare(b.title));
  console.log("Parsed " + probs.length + " problem(s), " + bad + " with lint errors.");
  if (bad && !only) { process.exitCode = 1; return; }
  if (!only) emit(probs);
  if (RUN) {
    const sel = only ? probs.filter(p => only.includes(p.id)) : probs;
    const fails = await runAll(sel);
    if (fails) process.exitCode = 1;
  }
})();
