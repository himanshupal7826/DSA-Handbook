@@ meta
id: merge-intervals
title: Merge Intervals
leetcode: 56
difficulty: Medium
pattern: 29-merge-intervals
related: 30-insert-interval, 31-meeting-rooms, 32-sweep-line, 05-sorting-based

@@ statement
You are given an array of `intervals`, where `intervals[i] = [start, end]`. Merge **all overlapping** intervals and return an array of the non-overlapping intervals that together cover exactly the same ranges as the input.

Two intervals that merely **touch** (one ends exactly where the other starts, like `[1,4]` and `[4,5]`) count as overlapping. The input is **not** sorted; the answer may be returned in any order.

@@ examples
**Example 1**
```text
Input:  intervals = [[1,3], [2,6], [8,10], [15,18]]
Output: [[1,6], [8,10], [15,18]]
Why:    [1,3] and [2,6] overlap (2 ≤ 3) → [1,6]. The others touch nothing.
```

**Example 2**
```text
Input:  intervals = [[1,4], [4,5]]
Output: [[1,5]]
Why:    they touch at 4, which counts as overlapping.
```

**Example 3**
```text
Input:  intervals = [[1,4], [6,8], [3,7]]
Output: [[1,8]]
Why:    [1,4] and [6,8] don't overlap each other, but both overlap [3,7] — so all three become one block.
```

@@ constraints
- `1 <= intervals.length <= 10^4`
- `intervals[i].length == 2`
- `0 <= start_i <= end_i <= 10^4`

@@ recognition
This is the **Merge Intervals** pattern. The input is a bag of ranges on a number line, and the question is *"which ranges are really one range?"*.

Ranges on a line have a natural order. If you **sort by start**, every interval that could overlap the one in your hand is right next to it — in fact, only the **last block you've built** can overlap it. That turns a messy "compare everything with everything" problem into one left-to-right sweep.

@@ signals
- The input is a list of `[start, end]` pairs (meetings, bookings, ranges, segments).
- Words like **merge**, **overlap**, **union**, **combine**, **total covered length**.
- The input is **unsorted** and the order of the output doesn't matter → sorting is free to use.
- `n` up to 10⁴–10⁵: an O(n²) "every pair" check is too slow or borderline.

@@ recognize
Ask yourself: **"Are these things ranges on a line, and do I care how they overlap?"** If yes, the first move is almost always **sort** — by start to merge or insert, by end to pick a maximum set of non-overlapping ones — and then **one pass** comparing each interval with only the most recent one.

The same idea shows up in disguise:
- *Insert Interval* (57) — already sorted; copy what's left of the new interval, absorb what overlaps it, copy the rest.
- *Meeting Rooms* (252) — "can one person attend all?" is just "after sorting by start, does any meeting start before the previous one ends?".
- *Employee Free Time* (759) — merge everyone's busy intervals, then report the gaps between merged blocks.

@@ interview
**You (clarify):** "Do touching intervals like `[1,4]` and `[4,5]` count as overlapping? Is the input sorted? Does the output order matter?" — *Touching counts, unsorted input, any output order.*

**You (brute force first):** "The most direct idea: look for any pair that overlaps, fuse it into one interval, and repeat until no pair overlaps. Each fuse removes one interval, so there are at most n − 1 fuses, but finding each one can take O(n²) pair checks — O(n³) worst case."

**You (find the bottleneck):** "Restarting after every fuse is wasteful. Really I'm finding groups of intervals that are connected through overlaps. I could treat intervals as nodes and overlaps as edges, find connected components in O(n²), and each component becomes `[min start, max end]`. That's better, but still checks every pair."

**You (the idea):** "If I sort by start, an interval can only overlap the block I'm currently building — anything earlier was already closed off because its end came before the current block began. So: sort, then sweep once. If the next start is ≤ the current end, stretch the end with `max`; otherwise start a new block."

**Interviewer:** "Why `max` and not just the new end?"

**You:** "Because the new interval might be completely inside the current block. `[1,10]` then `[2,3]` must stay `[1,10]`, not shrink to `[1,3]`."

**You (complexity):** "Sorting is O(n log n), the sweep is O(n), so O(n log n) total. O(n) for the output."

**You (test):** "`[[1,3],[2,6],[8,10],[15,18]]` is already sorted. Start with `[1,3]`. `[2,6]`: 2 ≤ 3 → `[1,6]`. `[8,10]`: 8 > 6 → new block. `[15,18]`: new block. Result `[[1,6],[8,10],[15,18]]`. ✓"

@@ approach brute
@@ .title
Fuse any overlapping pair, repeat
@@ .summary
Merge one overlapping pair; restart until stable
@@ .goal
Get **any** correct answer: keep combining intervals that overlap until no two of them overlap anymore.
@@ .intuition
Think of each interval as a strip of tape on a ruler. If two strips overlap, you can replace them with one longer strip that covers both: from the smaller start to the larger end.

So: look for **any** two strips that overlap. Replace them with one. Now the new, longer strip might overlap something you already checked, so **start looking again from the beginning**. When a full pass finds no overlapping pair at all, you're done.

**When do `[a, b]` and `[c, d]` overlap?** When neither one ends before the other begins: `a ≤ d` **and** `c ≤ b`. Touching (`b == c`) counts.
@@ .steps
Copy the intervals into a working list.
Scan every pair `(i, j)` with `i < j`.
If they overlap (`list[i].start ≤ list[j].end` and `list[j].start ≤ list[i].end`): set `list[i] = [min of starts, max of ends]`, delete `list[j]`, and restart the scan.
If a full scan finds no overlapping pair, return the list.
@@ .whyWorks
- **It never loses or adds coverage:** replacing two overlapping intervals by `[min start, max end]` covers exactly the same points (they overlap, so there's no gap between them to accidentally fill).
- **It stops:** each fuse removes one interval, so there are at most `n − 1` fuses.
- **The result is correct:** it stops only when a full scan finds no overlapping pair, which is exactly the condition the output must satisfy.
@@ .dryRun
`intervals = [[2,3], [4,5], [6,7], [1,10]]`

| Pass | Pair checked | Overlap? | Action | List after |
|---|---|---|---|---|
| 1 | [2,3] vs [4,5] | no (4 > 3) | — | |
| 1 | [2,3] vs [6,7] | no | — | |
| 1 | [2,3] vs [1,10] | **yes** | fuse → [1,10], restart | `[1,10] [4,5] [6,7]` |
| 2 | [1,10] vs [4,5] | **yes** | fuse, restart | `[1,10] [6,7]` |
| 3 | [1,10] vs [6,7] | **yes** | fuse, restart | `[1,10]` |
| 4 | (no pairs left) | — | stop | `[1,10]` |

Four passes for four intervals — and the first pass wasted two checks before finding anything.
@@ .visual
{"array":["[2,3]","[4,5]","[6,7]","[1,10]"],"caption":"intervals = [[2,3], [4,5], [6,7], [1,10]]","steps":[
 {"hl":[0,1],"ptr":{"i":0,"j":1},"note":"Pass 1. [2,3] vs [4,5]: 4 > 3, no overlap. Then [2,3] vs [6,7]: no overlap either.","state":"fuses so far: 0"},
 {"hl":[0,3],"ptr":{"i":0,"j":3},"note":"[2,3] vs [1,10]: 1 ≤ 3 and 2 ≤ 10 → overlap. Fuse into [min(2,1), max(3,10)] = [1,10], delete the old [1,10], restart.","state":"fuses so far: 1"},
 {"array":["[1,10]","[4,5]","[6,7]"],"hl":[0,1],"ptr":{"i":0,"j":1},"note":"Pass 2. [1,10] vs [4,5] overlap → fuse (still [1,10]), delete [4,5], restart.","state":"fuses so far: 2"},
 {"array":["[1,10]","[6,7]"],"hl":[0,1],"ptr":{"i":0,"j":1},"note":"Pass 3. [1,10] vs [6,7] overlap → fuse, delete [6,7], restart.","state":"fuses so far: 3"},
 {"array":["[1,10]"],"ok":[0],"note":"Pass 4 finds no overlapping pair → done. Every fuse restarted the scan from scratch.","state":"result = [[1,10]]"}
]}
@@ .time
O(n³)
@@ .space
O(n)
@@ .complexity
- Each fuse removes one interval → at most **n − 1** fuses, so at most **n** scans.
- One scan checks up to `n(n − 1)/2` pairs → **O(n²)** per scan (deleting from the list adds O(n), which doesn't change that).
- Total: **O(n) scans × O(n²) = O(n³)**.

This worst case is real, not just a loose bound. Put `n/2` far-apart intervals first and a chain of `n/2` overlapping intervals at the end: every scan wades through Θ(n²) useless pairs (each far-apart interval is compared with everything after it) before it reaches the chain, and the chain needs `n/2 − 1` fuses, each followed by a restart. Counting it exactly for this input gives about `n³/8` checks — for `n = 10⁴`, over **10¹¹**.

Space: the working copy of the list → **O(n)**.
@@ .bottleneck
Two kinds of waste:
1. **Restarting from scratch after every fuse** — the same non-overlapping pairs are re-checked on every pass.
2. **Checking pairs that obviously can't overlap** — an interval ending at 3 is compared against one starting at 15, again and again.
@@ .improve
Notice what we're really computing: intervals that are **connected through a chain of overlaps** all end up in one block (in Example 3, `[1,4]` and `[6,8]` never overlap directly, yet they merge through `[3,7]`). That's **connected components** in a graph where intervals are nodes and overlaps are edges. Find each component once, with no restarts, and the merged block is just `[min start, max end]` of that component.
@@ .code
```go
// merge repeatedly fuses any overlapping pair until no pair overlaps.
func merge(intervals [][]int) [][]int {
    list := make([][]int, len(intervals))
    for i, in := range intervals {
        list[i] = []int{in[0], in[1]} // work on a copy
    }
    for changed := true; changed; {
        changed = false
        for i := 0; i < len(list) && !changed; i++ {
            for j := i + 1; j < len(list); j++ {
                a, b := list[i], list[j]
                if a[0] <= b[1] && b[0] <= a[1] { // overlap (touching counts)
                    list[i] = []int{min(a[0], b[0]), max(a[1], b[1])}
                    list = append(list[:j], list[j+1:]...) // delete j
                    changed = true                         // restart the scan
                    break
                }
            }
        }
    }
    return list
}
```
```python
def merge(intervals):
    lst = [list(x) for x in intervals]              # work on a copy
    changed = True
    while changed:
        changed = False
        for i in range(len(lst)):
            for j in range(i + 1, len(lst)):
                a, b = lst[i], lst[j]
                if a[0] <= b[1] and b[0] <= a[1]:   # overlap (touching counts)
                    lst[i] = [min(a[0], b[0]), max(a[1], b[1])]
                    lst.pop(j)
                    changed = True                  # restart the scan
                    break
            if changed:
                break
    return lst
```
```java
import java.util.*;

class Solution {
    public int[][] merge(int[][] intervals) {
        List<int[]> list = new ArrayList<>();
        for (int[] in : intervals) list.add(new int[] {in[0], in[1]});   // work on a copy
        boolean changed = true;
        while (changed) {
            changed = false;
            outer:
            for (int i = 0; i < list.size(); i++) {
                for (int j = i + 1; j < list.size(); j++) {
                    int[] a = list.get(i), b = list.get(j);
                    if (a[0] <= b[1] && b[0] <= a[1]) {               // overlap (touching counts)
                        list.set(i, new int[] {Math.min(a[0], b[0]), Math.max(a[1], b[1])});
                        list.remove(j);
                        changed = true;                               // restart the scan
                        break outer;
                    }
                }
            }
        }
        return list.toArray(new int[0][]);
    }
}
```
```cpp
#include <algorithm>
#include <vector>
using namespace std;

class Solution {
public:
    vector<vector<int>> merge(vector<vector<int>>& intervals) {
        vector<vector<int>> list = intervals;              // work on a copy
        bool changed = true;
        while (changed) {
            changed = false;
            for (size_t i = 0; i < list.size() && !changed; ++i) {
                for (size_t j = i + 1; j < list.size(); ++j) {
                    vector<int>& a = list[i];
                    vector<int>& b = list[j];
                    if (a[0] <= b[1] && b[0] <= a[1]) {   // overlap (touching counts)
                        a = {min(a[0], b[0]), max(a[1], b[1])};
                        list.erase(list.begin() + j);
                        changed = true;                   // restart the scan
                        break;
                    }
                }
            }
        }
        return list;
    }
};
```

@@ approach better
@@ .title
Connected components of the overlap graph
@@ .summary
Group intervals linked by overlaps; one DFS
@@ .goal
Stop restarting. Find every group of intervals that belong together **in one go**, then turn each group into a single block.
@@ .intuition
**What was wasteful?** Brute force fuses one pair, forgets everything, and starts over. But the final answer only depends on *which intervals belong together*.

**Reframe it as a graph.** Make every interval a node. Draw an edge between two intervals if they overlap. Intervals that end up merged are exactly those **connected by a chain of edges** — like `[1,4] — [3,7] — [6,8]`, where the two ends never touch directly.

So: pick an interval nobody has claimed yet, and do a DFS — "everyone who overlaps me joins my group, and everyone who overlaps them, and so on". While exploring, track the smallest start and the largest end. When the DFS runs out, that group is one merged block `[minStart, maxEnd]`.

Each interval is explored **once**, and exploring it means checking it against all `n` intervals — no restarts.
@@ .steps
Keep a `seen[]` flag for each interval.
For each interval `s` not yet seen: mark it, push it on a stack, and set `lo, hi = start, end` of `s`.
While the stack isn't empty: pop `u`; update `lo = min(lo, u.start)`, `hi = max(hi, u.end)`.
For every `v` not yet seen that overlaps `u`: mark `v` seen and push it.
When the stack empties, the component is finished — output `[lo, hi]`.
@@ .whyWorks
- **Same component ⇒ same block.** If two intervals overlap they must end up in the same merged block; chains of overlaps carry that along. DFS collects exactly the intervals reachable through overlaps.
- **One component ⇒ one gap-free block.** A connected set of intervals covers a range with no holes (each link overlaps, so there is no gap anywhere along the chain), so its union is exactly `[min start, max end]`.
- **Different components ⇒ separate blocks.** If two components' ranges overlapped, some interval of one would overlap some interval of the other, and they'd be in the same component. So the output blocks don't overlap each other.
@@ .dryRun
`intervals = [[1,4], [6,8], [3,7]]` (indices 0, 1, 2)

| Step | Pop | lo, hi after | Unseen neighbours that overlap | Stack after |
|---|---|---|---|---|
| start at 0 | — | 1, 4 | — | `[0]` |
| 1 | 0 = [1,4] | 1, 4 | [6,8]? no (6 > 4). [3,7]? **yes** | `[2]` |
| 2 | 2 = [3,7] | 1, 7 | [6,8]? **yes** (6 ≤ 7) | `[1]` |
| 3 | 1 = [6,8] | 1, 8 | none left | `[]` → emit **[1,8]** |

Indices 1 and 2 are already seen, so the outer loop skips them. Result: `[[1,8]]`. Note that `[1,4]` and `[6,8]` never overlapped directly — the DFS still put them together through `[3,7]`.

`intervals = [[1,3], [2,6], [8,10], [15,18]]` gives three components: `{[1,3],[2,6]}` → `[1,6]`, `{[8,10]}`, `{[15,18]}`.
@@ .visual
{"array":["[1,4]","[6,8]","[3,7]"],"caption":"intervals = [[1,4], [6,8], [3,7]] — overlap graph DFS","steps":[
 {"hl":[0],"ptr":{"u":0},"note":"Start a new component at [1,4]. Scan everyone: [6,8] doesn't overlap (6 > 4); [3,7] does → push it.","state":"group lo..hi = 1..4   stack = [2]"},
 {"hl":[2],"ok":[0],"ptr":{"u":2},"note":"Pop [3,7]: hi grows to 7. Scan: [6,8] overlaps [3,7] (6 ≤ 7) → push it.","state":"group lo..hi = 1..7   stack = [1]"},
 {"hl":[1],"ok":[0,2],"ptr":{"u":1},"note":"Pop [6,8]: hi grows to 8. No unseen interval left to add.","state":"group lo..hi = 1..8   stack = []"},
 {"ok":[0,1,2],"note":"Stack empty → this component becomes one block [1,8]. Every interval was popped once and scanned all n others: O(n²).","state":"result = [[1,8]]"}
]}
@@ .time
O(n²)
@@ .space
O(n)
@@ .complexity
- Each interval is pushed and popped **exactly once** (it's marked seen when pushed).
- When popped, it is compared with all `n` intervals → **O(n)** per pop.
- Total: `n × n = `**O(n²)** — for `n = 10⁴`, about 10⁸ checks, versus over 10¹¹ for the brute force.

Space: the `seen` array and the stack, each at most `n` → **O(n)**. (We never build an adjacency list; storing every edge explicitly could take O(n²) memory.)
@@ .tradeoffs
- **Much faster than brute force** (O(n²) vs O(n³)) and no restarts.
- **Costs O(n) extra memory** for `seen` and the stack.
- It still compares **every pair** of intervals, including ones that are obviously far apart on the line. It treats intervals as an abstract graph and ignores the fact that they live on a **sorted number line**.
- Bonus: this graph view is the right tool when "overlap" isn't one-dimensional (e.g. rectangles), where sorting no longer lines things up.
@@ .bottleneck
The O(n) scan per interval. We ask "who overlaps me?" by checking everyone, because the intervals are in no particular order.
@@ .improve
Put them in order. **Sort by start**, and the intervals in one component become **consecutive** in the sorted list. Then "who overlaps me?" only ever needs one comparison: with the block we're currently building. One sort + one pass.
@@ .code
```go
// merge finds connected components of the "overlaps" graph with an iterative DFS.
func merge(intervals [][]int) [][]int {
    n := len(intervals)
    seen := make([]bool, n)
    res := [][]int{}
    for s := 0; s < n; s++ {
        if seen[s] {
            continue
        }
        seen[s] = true
        stack := []int{s}
        lo, hi := intervals[s][0], intervals[s][1]
        for len(stack) > 0 {
            u := stack[len(stack)-1]
            stack = stack[:len(stack)-1]
            lo, hi = min(lo, intervals[u][0]), max(hi, intervals[u][1])
            for v := 0; v < n; v++ { // who overlaps u? check everyone
                if !seen[v] && intervals[u][0] <= intervals[v][1] && intervals[v][0] <= intervals[u][1] {
                    seen[v] = true
                    stack = append(stack, v)
                }
            }
        }
        res = append(res, []int{lo, hi}) // one component = one merged block
    }
    return res
}
```
```python
def merge(intervals):
    n = len(intervals)
    seen = [False] * n
    res = []
    for s in range(n):
        if seen[s]:
            continue
        seen[s] = True
        stack = [s]
        lo, hi = intervals[s]
        while stack:
            u = stack.pop()
            lo, hi = min(lo, intervals[u][0]), max(hi, intervals[u][1])
            for v in range(n):                      # who overlaps u? check everyone
                if not seen[v] and intervals[u][0] <= intervals[v][1] and intervals[v][0] <= intervals[u][1]:
                    seen[v] = True
                    stack.append(v)
        res.append([lo, hi])                        # one component = one merged block
    return res
```
```java
import java.util.*;

class Solution {
    public int[][] merge(int[][] intervals) {
        int n = intervals.length;
        boolean[] seen = new boolean[n];
        List<int[]> res = new ArrayList<>();
        Deque<Integer> stack = new ArrayDeque<>();
        for (int s = 0; s < n; s++) {
            if (seen[s]) continue;
            seen[s] = true;
            stack.push(s);
            int lo = intervals[s][0], hi = intervals[s][1];
            while (!stack.isEmpty()) {
                int u = stack.pop();
                lo = Math.min(lo, intervals[u][0]);
                hi = Math.max(hi, intervals[u][1]);
                for (int v = 0; v < n; v++) {              // who overlaps u? check everyone
                    if (!seen[v] && intervals[u][0] <= intervals[v][1] && intervals[v][0] <= intervals[u][1]) {
                        seen[v] = true;
                        stack.push(v);
                    }
                }
            }
            res.add(new int[] {lo, hi});                   // one component = one merged block
        }
        return res.toArray(new int[0][]);
    }
}
```
```cpp
#include <algorithm>
#include <vector>
using namespace std;

class Solution {
public:
    vector<vector<int>> merge(vector<vector<int>>& intervals) {
        int n = intervals.size();
        vector<bool> seen(n, false);
        vector<vector<int>> res;
        for (int s = 0; s < n; ++s) {
            if (seen[s]) continue;
            seen[s] = true;
            vector<int> stack = {s};
            int lo = intervals[s][0], hi = intervals[s][1];
            while (!stack.empty()) {
                int u = stack.back();
                stack.pop_back();
                lo = min(lo, intervals[u][0]);
                hi = max(hi, intervals[u][1]);
                for (int v = 0; v < n; ++v) {             // who overlaps u? check everyone
                    if (!seen[v] && intervals[u][0] <= intervals[v][1] && intervals[v][0] <= intervals[u][1]) {
                        seen[v] = true;
                        stack.push_back(v);
                    }
                }
            }
            res.push_back({lo, hi});                      // one component = one merged block
        }
        return res;
    }
};
```

@@ approach optimal
@@ .title
Sort by start, then sweep once
@@ .summary
Sort by start; extend or start a block
@@ .goal
Use the fact that intervals live on a **line**: put them in order so each one only needs to be compared with the block being built.
@@ .insight
After sorting by start, **an interval can only overlap the most recent merged block** — never an earlier one. Every earlier block ended *before* the current block started (otherwise they'd have been merged), and the new interval starts *at or after* the current block's start. So one comparison per interval is enough.
@@ .intuition
Lay your calendar blocks out in order of start time and run your finger down the list, holding one "current block":
- The next interval **starts before (or exactly when) the current block ends**? They overlap → stretch the current block's end to cover it.
- It **starts after** the current block ends? There's a gap → the current block is finished forever; the new interval begins the next block.

**Stretch with `max`, not a plain assignment.** The new interval might sit completely inside the current block: `[1,10]` then `[2,3]` must stay `[1,10]`. Writing `end = 3` would silently shrink it.
@@ .steps
Sort the intervals by start.
Start the result with the first interval (as a new copy).
For each next interval `[s, e]`: let `last` be the final block in the result.
If `s ≤ last.end` → overlap: `last.end = max(last.end, e)`.
Otherwise → gap: append `[s, e]` as a new block.
Return the result.
@@ .whyWorks
**Invariant:** after processing the first `i` sorted intervals, the result holds exactly their merged blocks, in increasing order, and with gaps between them.

Take the next interval `[s, e]`. Every block before `last` ended before `last` started (they're separated by gaps), and `s ≥ last.start` (sorted by start). So `[s, e]` cannot reach back to any earlier block — the only possible overlap is with `last`.
- If `s ≤ last.end`, it overlaps `last`; their union is `[last.start, max(last.end, e)]`. ✓
- If `s > last.end`, it overlaps nothing in the result, and every later interval starts at `≥ s`, so `last` can never grow again — it's final. ✓

The invariant holds after every step, so at the end the result is the full merge.
@@ .dryRun
`intervals = [[1,3], [2,6], [8,10], [15,18]]` (already sorted by start)

| Interval | last block | s ≤ last.end? | Action | Result |
|---|---|---|---|---|
| [1,3] | — | — | first block | `[1,3]` |
| [2,6] | [1,3] | 2 ≤ 3 ✅ | end = max(3, 6) = 6 | `[1,6]` |
| [8,10] | [1,6] | 8 ≤ 6 ❌ | new block | `[1,6] [8,10]` |
| [15,18] | [8,10] | 15 ≤ 10 ❌ | new block | `[1,6] [8,10] [15,18]` |

`intervals = [[1,4], [6,8], [3,7]]` → sorted: `[1,4], [3,7], [6,8]`

| Interval | last block | s ≤ last.end? | Action | Result |
|---|---|---|---|---|
| [1,4] | — | — | first block | `[1,4]` |
| [3,7] | [1,4] | 3 ≤ 4 ✅ | end = max(4, 7) = 7 | `[1,7]` |
| [6,8] | [1,7] | 6 ≤ 7 ✅ | end = max(7, 8) = 8 | `[1,8]` |

Sorting put the "bridge" `[3,7]` right where it belongs, so no chain-following is needed.
@@ .visual
{"array":["[1,3]","[2,6]","[8,10]","[15,18]"],"caption":"sorted by start: [[1,3], [2,6], [8,10], [15,18]]","steps":[
 {"hl":[0],"ptr":{"i":0},"note":"First interval starts the first block.","state":"result = [1,3]"},
 {"hl":[1],"ok":[0],"ptr":{"i":1},"note":"[2,6]: start 2 ≤ current end 3 → overlap. Stretch: end = max(3, 6) = 6.","state":"result = [1,6]"},
 {"hl":[2],"ok":[0,1],"ptr":{"i":2},"note":"[8,10]: start 8 > end 6 → gap. Block [1,6] is final; start a new block.","state":"result = [1,6] [8,10]"},
 {"hl":[3],"ok":[0,1,2],"ptr":{"i":3},"note":"[15,18]: start 15 > end 10 → gap. New block.","state":"result = [1,6] [8,10] [15,18]"},
 {"ok":[0,1,2,3],"note":"Done: one comparison per interval after the sort.","state":"answer = [[1,6],[8,10],[15,18]]"}
]}
@@ .time
O(n log n)
@@ .space
O(n)
@@ .complexity
- Sorting: **O(n log n)** — this dominates.
- The sweep: one comparison and an O(1) update per interval → **O(n)**.
- Total: **O(n log n)** — for `n = 10⁴`, roughly 1.3·10⁵ steps versus 10⁸ for the components approach.

Space: the output can hold up to `n` blocks → **O(n)**. The sort itself uses O(log n) (introsort / pdqsort) to O(n) (Timsort, Java's object sort) extra memory depending on the language.
@@ .bottleneck
- The sort is the cost floor here. If the intervals arrive **already sorted** (Insert Interval, streaming), the sweep alone is O(n).
- If the coordinates are small integers (like ≤ 10⁴ here), a **counting / difference-array** approach over the coordinate range can avoid comparison sorting — but it must handle touching intervals and single points carefully, and it's rarely what an interviewer wants.
- Sorting in place changes the caller's array; copy first if that matters.
@@ .edgeCases
**Touching intervals** (`[1,4]`, `[4,5]`): use `s ≤ last.end` (not `<`) so they merge into `[1,5]`.
**One interval inside another** (`[1,10]`, `[2,3]`): use `max(last.end, e)` so the block doesn't shrink.
**Unsorted input** (`[[1,4],[0,4]]`): sorting first gives `[0,4]`, `[1,4]` → `[0,4]`.
**Single interval or single points** (`[[5,5]]`): returned unchanged.
**Everything overlaps**: the result is one block from the smallest start to the largest end.
**Mutation aliasing**: when you append an input interval to the result and later stretch its end, you modify the input too — append a fresh copy.
@@ .code
```go
import "sort"

// merge sorts by start and extends or starts blocks in one sweep.
func merge(intervals [][]int) [][]int {
    sort.Slice(intervals, func(a, b int) bool { return intervals[a][0] < intervals[b][0] })
    res := [][]int{}
    for _, in := range intervals {
        if len(res) > 0 && in[0] <= res[len(res)-1][1] { // overlaps the current block
            last := res[len(res)-1]
            last[1] = max(last[1], in[1]) // max: `in` may sit entirely inside
        } else {
            res = append(res, []int{in[0], in[1]}) // gap: start a new block (a copy)
        }
    }
    return res
}
```
```python
def merge(intervals):
    intervals.sort(key=lambda x: x[0])              # sort by start
    res = []
    for s, e in intervals:
        if res and s <= res[-1][1]:                 # overlaps the current block
            res[-1][1] = max(res[-1][1], e)         # max: [s, e] may sit entirely inside
        else:
            res.append([s, e])                      # gap: start a new block
    return res
```
```java
import java.util.*;

class Solution {
    public int[][] merge(int[][] intervals) {
        Arrays.sort(intervals, (a, b) -> Integer.compare(a[0], b[0]));   // sort by start
        List<int[]> res = new ArrayList<>();
        for (int[] in : intervals) {
            if (!res.isEmpty() && in[0] <= res.get(res.size() - 1)[1]) {   // overlaps current block
                int[] last = res.get(res.size() - 1);
                last[1] = Math.max(last[1], in[1]);                        // max: `in` may be inside
            } else {
                res.add(new int[] {in[0], in[1]});                         // gap: new block (a copy)
            }
        }
        return res.toArray(new int[0][]);
    }
}
```
```cpp
#include <algorithm>
#include <vector>
using namespace std;

class Solution {
public:
    vector<vector<int>> merge(vector<vector<int>>& intervals) {
        sort(intervals.begin(), intervals.end(),
             [](const vector<int>& a, const vector<int>& b) { return a[0] < b[0]; });   // by start
        vector<vector<int>> res;
        for (const auto& in : intervals) {
            if (!res.empty() && in[0] <= res.back()[1]) {   // overlaps the current block
                res.back()[1] = max(res.back()[1], in[1]);  // max: `in` may sit entirely inside
            } else {
                res.push_back({in[0], in[1]});              // gap: start a new block
            }
        }
        return res;
    }
};
```

@@ harness
```python post
tests = [[[1, 3], [2, 6], [8, 10], [15, 18]], [[1, 4], [4, 5]], [[1, 4], [0, 4]], [[1, 4], [2, 3]],
         [[5, 5]], [[1, 4], [6, 8], [3, 7]], [[2, 3], [4, 5], [6, 7], [8, 9], [1, 10]], [[6, 8], [1, 2], [3, 4]]]
for t in tests:
    r = sorted(merge([list(x) for x in t]))
    print(",".join("[%d,%d]" % (a, b) for a, b in r))
```
```go post
import (
    "fmt"
    "sort"
    "strings"
)

func main() {
    tests := [][][]int{
        {{1, 3}, {2, 6}, {8, 10}, {15, 18}}, {{1, 4}, {4, 5}}, {{1, 4}, {0, 4}}, {{1, 4}, {2, 3}},
        {{5, 5}}, {{1, 4}, {6, 8}, {3, 7}}, {{2, 3}, {4, 5}, {6, 7}, {8, 9}, {1, 10}}, {{6, 8}, {1, 2}, {3, 4}},
    }
    for _, t := range tests {
        in := make([][]int, len(t))
        for i, x := range t {
            in[i] = []int{x[0], x[1]}
        }
        r := merge(in)
        sort.Slice(r, func(a, b int) bool {
            if r[a][0] != r[b][0] {
                return r[a][0] < r[b][0]
            }
            return r[a][1] < r[b][1]
        })
        parts := make([]string, len(r))
        for i, x := range r {
            parts[i] = fmt.Sprintf("[%d,%d]", x[0], x[1])
        }
        fmt.Println(strings.Join(parts, ","))
    }
}
```
```java post
public class Main {
    public static void main(String[] args) {
        int[][][] tests = {
            {{1, 3}, {2, 6}, {8, 10}, {15, 18}}, {{1, 4}, {4, 5}}, {{1, 4}, {0, 4}}, {{1, 4}, {2, 3}},
            {{5, 5}}, {{1, 4}, {6, 8}, {3, 7}}, {{2, 3}, {4, 5}, {6, 7}, {8, 9}, {1, 10}}, {{6, 8}, {1, 2}, {3, 4}}
        };
        for (int[][] t : tests) {
            int[][] in = new int[t.length][];
            for (int i = 0; i < t.length; i++) in[i] = t[i].clone();
            int[][] r = new Solution().merge(in);
            java.util.Arrays.sort(r, (a, b) -> a[0] != b[0] ? Integer.compare(a[0], b[0]) : Integer.compare(a[1], b[1]));
            StringBuilder sb = new StringBuilder();
            for (int i = 0; i < r.length; i++) {
                if (i > 0) sb.append(",");
                sb.append("[").append(r[i][0]).append(",").append(r[i][1]).append("]");
            }
            System.out.println(sb);
        }
    }
}
```
```cpp post
#include <iostream>

int main() {
    vector<vector<vector<int>>> tests = {
        {{1, 3}, {2, 6}, {8, 10}, {15, 18}}, {{1, 4}, {4, 5}}, {{1, 4}, {0, 4}}, {{1, 4}, {2, 3}},
        {{5, 5}}, {{1, 4}, {6, 8}, {3, 7}}, {{2, 3}, {4, 5}, {6, 7}, {8, 9}, {1, 10}}, {{6, 8}, {1, 2}, {3, 4}}
    };
    for (auto& t : tests) {
        vector<vector<int>> in = t;
        vector<vector<int>> r = Solution().merge(in);
        sort(r.begin(), r.end());
        for (size_t i = 0; i < r.size(); ++i) {
            if (i > 0) cout << ",";
            cout << "[" << r[i][0] << "," << r[i][1] << "]";
        }
        cout << "\n";
    }
}
```

@@ expected
[1,6],[8,10],[15,18]
[1,5]
[0,4]
[1,4]
[5,5]
[1,8]
[1,10]
[1,2],[3,4],[6,8]
