# Solution Explorer — Authoring Guide

Every problem journey lives in **`tools/solutions/src/<problem-id>.md`**. The build turns it into
`assets/js/solutions/<problem-id>.js` (loaded on demand by `solution-explorer.html`) plus the catalog
`assets/js/solutions/index.js`. **Never hand-edit the generated files.**

The reference journey is **`src/two-sum.md`**. Read it before writing a new one: it sets the tone,
the depth, and the format.

```bash
# from the project root
node tools/solutions/build.js --run --only <id>[,<id>…]   # lint + compile + run ONE journey (does not emit)
node tools/solutions/build.js --run                       # lint + run everything + emit all outputs
node tools/solutions/build.js                             # lint + emit (no compile)
```

The runner needs `python3`, `go`, `javac`/`java` and `g++` (C++17).

---

## 1. Teaching standard (most important)

Write as a good senior engineer explaining to a junior developer at a whiteboard, **not** as a textbook.

- Short sentences and plain English. Assume the reader is seeing the problem for the first time.
- Every approach answers: *What am I trying to achieve? What's the first idea? Why does it work?
  Where's the bottleneck? How do I remove it? Why does the final solution work? How do I spot this
  pattern next time?*
- Use concrete numbers ("for n = 10⁵ that's 5·10⁹ steps"), not vague claims ("it's slow").
- Correctness arguments must be real reasoning (an invariant, an exchange argument, "every pair is
  visited exactly once at…"), not "it works because we use a hash map".
- **Never invent a "better" approach just to fill the slot.** If no meaningful intermediate exists, use
  `@@ .none` and explain *why* (e.g. "the jump from O(n²) to O(n) comes from a single observation; any
  halfway house like sorting destroys the indices we need"). A better approach with the *same* Big-O
  is allowed only if it is genuinely a different, commonly-taught technique; then say plainly that the
  complexity class is the same and what *does* improve (passes, memory, recursion depth…).
- All dry runs, tables, and complexity numbers must be **verified**: trace the actual code by hand.

## 2. File format

A file is a sequence of blocks. A block starts with a line `@@ <name>` and runs until the next `@@`.
Content is Markdown (tables, `inline code`, **bold**, fenced ```text blocks for diagrams).

| Block | Required | What goes in it |
|---|---|---|
| `@@ meta` | ✓ | `id:` (kebab-case, = file name), `title:`, `leetcode:` (number), `difficulty:` Easy/Medium/Hard, `pattern:` (slug from `assets/js/patterns-data.js`), `related:` comma-separated pattern slugs |
| `@@ statement` | ✓ | The problem statement in your own words |
| `@@ examples` | ✓ | 2–3 examples as ```text blocks with Input/Output/Why |
| `@@ constraints` | ✓ | Markdown list |
| `@@ recognition` | ✓ | "Pattern identification": why THIS pattern fits this problem |
| `@@ signals` | ✓ | List of recognition signals/keywords in the statement |
| `@@ recognize` | ✓ | How to recognize the pattern in a NEW question + 2–3 disguised look-alikes |
| `@@ interview` | ✓ | Think-aloud script: `**You (clarify):**`, `**You (brute force first):**`, `**You (find the bottleneck):**`, `**Interviewer:** …`, complexity, test trace |
| `@@ approach brute` / `better` / `optimal` | ✓ | Exactly these three, in this order |
| `@@ harness` | ✓ | Test driver per language (see §4) |
| `@@ expected` | ✓ | Exact stdout every approach must print in every language |

### Approach fields (`@@ .<field>` lines after `@@ approach …`)

| Field | Req. | Meaning |
|---|---|---|
| `.title` | ✓ | Short name: "Check every pair" |
| `.summary` | ✓ | ≤ 8 words for the comparison table "Main idea" column |
| `.goal` | ✓ | What am I trying to achieve at this stage? |
| `.insight` | optimal | The key observation that unlocks the optimal solution |
| `.intuition` | ✓ | Brute: the first idea, how to think before coding. Better: what was wasteful + the fix. Optimal: how it works, in simple words (analogy welcome) |
| `.steps` | ✓ | One step per line (or a Markdown list) |
| `.whyWorks` | ✓ | Correctness argument |
| `.dryRun` | ✓ | Markdown table(s) tracing a small example |
| `.visual` | recommended | JSON for the visual stepper (see §3) |
| `.time` / `.space` | ✓ | Just the Big-O, e.g. `O(n log n)` — with a `+` / `·` as needed |
| `.complexity` | ✓ | HOW the complexity is calculated |
| `.bottleneck` | brute, better | Where it slows down / its limitations. Optimal: remaining limits & trade-offs |
| `.improve` | brute, better | How to remove that bottleneck → leads into the next approach |
| `.tradeoffs` | better | What the improvement costs |
| `.edgeCases` | optimal ✓ | One edge case per line, `**Case**: explanation` |
| `.code` | ✓ | Four fenced blocks: ```go, ```python, ```java, ```cpp |
| `.none` | — | Use **instead of all other fields** for an approach that doesn't meaningfully exist |

## 3. Visual stepper JSON (`.visual`)

For array/string problems (one row of cells). Strings: give an array of single characters.

```json
{"array":[3,2,4],"caption":"nums = [3, 2, 4], target = 6","steps":[
 {"hl":[0],"ptr":{"i":0},"note":"What happens at this step, in one or two sentences.","state":"seen = {3: 0}"},
 {"hl":[1,2],"ok":[],"dim":[0],"ptr":{"L":1,"R":2},"note":"…","state":"…"}
]}
```

- `hl` = highlighted cells (accent), `ok` = success cells (green), `dim` = cells ruled out,
  `ptr` = pointer labels → index (several labels may share an index), `note` = the narration,
  `state` = one monospace line of auxiliary state (map, stack, window sum…).
- Optional per-step `"array"` replaces the row for that step (for in-place mutation, stacks, DP rows…).
- 3–8 steps. Trees/graphs/grids: skip `.visual` and draw a ```text diagram in `.dryRun` instead.
- Must be valid JSON (double quotes, no trailing commas).

## 4. Code conventions + harness

Match the handbook's house style (4-space indent, short explanatory comments, idiomatic code):

- **Go** — a plain `func` with the LeetCode name. Put needed imports at the top (`import "sort"`); no `package` line.
- **Python** — a plain `def` with the LeetCode (camelCase) name, no class wrapper. Standard library only.
- **Java** — `class Solution { public … }` (not `public class`), `import java.util.*;` at the top if needed.
- **C++** — `#include`s + `using namespace std;` at the top, then `class Solution { public: … };`.
- Design problems (e.g. `NumArray`) use the LeetCode class name in all four languages; Go uses a struct + `Constructor` + methods.
- The **same signature** across brute/better/optimal, so one harness tests all three.
- Shared node types (`ListNode`, `TreeNode`) are defined **in the harness `pre`**, never in the solution
  code (exactly like LeetCode). Mention the definition in a code comment at the top of the solution.

**Harness:** for each language write a ```` ```<lang> pre ```` (optional, placed *before* the solution —
types, includes) and a ```` ```<lang> post ```` (required, placed *after* — `main`). Go `main` and Java
`public class Main` go in `post`. Imports in Go/Java are hoisted and de-duplicated automatically.

- Use 4–6 tests including edge cases. Print **one line per test** in a canonical format that is
  byte-identical across languages: space-separated numbers, `true`/`false`, nested lists as
  `[1,2],[3,4]`… Normalise answers that may come back in any order (sort them) before printing.
- Copy inputs before calling if the solution mutates them.
- Brute-force tests must stay small enough to finish in < 2 s.

## 5. Self-check before you finish

1. `node tools/solutions/build.js --run --only <id>` → 0 lint errors and every program passes.
2. Re-read every dry-run table against the code.
3. The comparison story is consistent: `time`/`space` of brute → better → optimal actually improve
   (or `.none` explains why not), and `.improve` of each stage leads into the next.
