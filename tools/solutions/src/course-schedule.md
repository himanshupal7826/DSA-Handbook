@@ meta
id: course-schedule
title: Course Schedule
leetcode: 207
difficulty: Medium
pattern: 63-topological-sort
related: 62-graph-dfs, 61-graph-bfs, 98-strongly-connected-components

@@ statement
There are `numCourses` courses, labelled `0` to `numCourses − 1`. You're given a list `prerequisites` where `prerequisites[i] = [a, b]` means **you must take course `b` before course `a`**.

Return `true` if it is possible to finish **all** the courses, otherwise `false`.

@@ examples
**Example 1**
```text
Input:  numCourses = 2, prerequisites = [[1, 0]]
Output: true
Why:    take course 0, then course 1
```

**Example 2**
```text
Input:  numCourses = 2, prerequisites = [[1, 0], [0, 1]]
Output: false
Why:    course 1 needs 0 and course 0 needs 1 — each waits for the other forever
```

**Example 3**
```text
Input:  numCourses = 4, prerequisites = [[0, 1], [1, 3], [2, 3]]
Output: true
Why:    one valid order is 3, 1, 2, 0
```

@@ constraints
- `1 <= numCourses <= 2000`
- `0 <= prerequisites.length <= 5000`
- `prerequisites[i].length == 2`, `0 <= a, b < numCourses`
- All pairs `prerequisites[i]` are **unique**.

@@ recognition
This is a **Topological Sort** problem. Draw each course as a node and each prerequisite `[a, b]` as an arrow `b → a` ("b unlocks a"). Finishing every course means finding an order where **every arrow points forward** — a topological order.

Such an order exists **if and only if the graph has no cycle**. A cycle like `0 → 1 → 0` means every course on it waits for another course on it, so none of them can ever be first. So the question "can I finish?" is really "is this directed graph acyclic?" — and Kahn's algorithm answers it in O(V + E) while building the order.

@@ signals
- "**Prerequisites**", "dependencies", "must happen before", "build order".
- Pairs `[a, b]` that describe a **direction** (one thing before another).
- "Is it **possible** to do all of them?" — i.e. is there a **cycle**?
- Thousands of nodes and edges: anything that tries orderings or repeats a full traversal per node is too slow.

@@ recognize
Ask yourself: **"Are there things that must happen before other things, and am I asked whether (or in what order) everything can be done?"** If yes, build a directed graph and topologically sort it. "Impossible" always means "there's a cycle".

The same trick shows up in disguise:
- *Course Schedule II* (LC 210) — return the actual order: the order in which Kahn's algorithm pops nodes.
- *Find Eventual Safe States* (LC 802) — which nodes can never reach a cycle? Run Kahn on the **reversed** graph (or 3-color DFS).
- *Alien Dictionary* (LC 269) — compare adjacent words to get letter-before-letter edges, then topological sort.
- *Parallel Courses* (LC 1136) — the number of semesters is the number of **BFS levels** in Kahn's algorithm.

@@ interview
**You (clarify):** "So `[a, b]` means b comes before a? Can there be courses with no prerequisites at all? Duplicate pairs?" — *Yes; yes, those are free to take; pairs are unique.*

**You (brute force first):** "Let me just simulate a student. Repeatedly scan all courses and take any course whose prerequisites are all already taken. If a full scan takes nothing new, I'm stuck. At the end, I can finish iff I took every course. Each scan is O(V + E) and I might take only one course per scan, so it's O(V·(V + E)) — about 14 million steps for 2000 courses and 5000 edges."

**You (find the real question):** "I only get stuck when some courses wait on each other in a loop. So this is really: *does the prerequisite graph have a cycle?*"

**You (better):** "I can detect a cycle with DFS: if, while going deeper, I reach a node that's still on my current path, I've walked in a circle. Running a fresh DFS from every course is still O(V·(V + E)) in the worst case — same as the simulation — because I forget everything between starts."

**You (the idea):** "Both versions waste work the same way. The simulation recounts each course's untaken prerequisites on every scan; I can instead keep a **counter** — the in-degree — and decrement it when a prerequisite is taken. When it hits zero, the course goes into a queue. That's Kahn's algorithm: each node and edge is handled once."

**Interviewer:** "How does Kahn's detect the cycle?"

**You:** "Courses on a cycle never reach in-degree 0, so they're never queued. If the number of courses I pop is less than `numCourses`, there's a cycle → false."

**You (complexity):** "Building the graph is O(V + E); each node is queued once and each edge decremented once → O(V + E) time, O(V + E) space for the adjacency list."

**You (alternative):** "The equivalent DFS fix is 3 colours — white/gray/black — and **never resetting** them: a black node is proven cycle-free, so I never explore it again. Also O(V + E)."

@@ approach brute
@@ .title
Repeatedly take any available course
@@ .summary
Rescan for a course whose prerequisites are done
@@ .goal
Answer "can I finish everything?" by **acting it out**: be the student, take whatever you're allowed to take, and see whether you get stuck.
@@ .intuition
How would you actually plan your degree? You'd look down the list of courses and take any course whose prerequisites you've **already** taken. Courses with no prerequisites are free to take right away.

Taking a course may unlock others, so you **go through the list again**. Keep doing this. Eventually either:
- you've taken every course → `true`, or
- a full pass through the list takes **nothing new** → you're stuck. Every remaining course is waiting for another remaining course → `false`.

No graph theory needed — just a careful simulation.
@@ .steps
For each course `c`, build the list `needs[c]` of its prerequisites (for `[a, b]`, add `b` to `needs[a]`).
Mark every course as not taken; set `count = 0`.
Scan every course `c` that isn't taken. If **every** course in `needs[c]` is taken, take `c` (`count += 1`).
If the scan took at least one course, scan again. If it took none, stop.
Return `count == numCourses`.
@@ .whyWorks
**We never break a rule:** a course is only taken after all of its prerequisites were taken, so the order in which we take courses is a valid schedule.

**If we finish, the answer is `true`** — we just built a valid schedule.

**If we get stuck, the answer really is `false`.** Taking courses never makes another course *un*-available, so waiting longer can't help — a stuck scan stays stuck forever. And being stuck means every untaken course has at least one untaken prerequisite. Start at any untaken course and keep jumping to one of its untaken prerequisites: with finitely many courses you must eventually revisit one — a **cycle**. No order can satisfy a cycle, so no valid schedule exists.
@@ .dryRun
`numCourses = 4`, `prerequisites = [[0, 1], [1, 3], [2, 3]]` → `needs = {0: [1], 1: [3], 2: [3], 3: []}`

| scan | course 0 (needs 1) | course 1 (needs 3) | course 2 (needs 3) | course 3 (needs —) | taken after scan |
|---|---|---|---|---|---|
| 1 | 1 not taken ✗ | 3 not taken ✗ | 3 not taken ✗ | **take** | {3} |
| 2 | 1 not taken ✗ | **take** | **take** | — | {3, 1, 2} |
| 3 | **take** | — | — | — | {3, 1, 2, 0} |
| 4 | — | — | — | — | nothing new → stop |

`count = 4 == numCourses` → **true**.

`numCourses = 2`, `prerequisites = [[1, 0], [0, 1]]` → `needs = {0: [1], 1: [0]}`

| scan | course 0 (needs 1) | course 1 (needs 0) | taken |
|---|---|---|---|
| 1 | ✗ | ✗ | {} → stuck |

`count = 0 ≠ 2` → **false**.
@@ .time
O(V·(V + E))
@@ .space
O(V + E)
@@ .complexity
Let `V = numCourses` and `E = prerequisites.length`.
- **One scan** looks at every course and, for each untaken one, at its prerequisite list. All lists together have `E` entries → **O(V + E)** per scan.
- **Number of scans:** every scan except the last takes at least one course, so there are at most `V + 1` scans. The worst case is a long chain listed "backwards" (course 0 needs 1, 1 needs 2, …), where each scan unlocks exactly one course.
- Total: **O(V·(V + E))**. For `V = 2000`, `E = 5000`: about `2000 × 7000 = 1.4·10⁷` steps.

The `needs` lists store `E` entries plus `V` list headers, and `taken` has `V` flags → **O(V + E)** space.
@@ .bottleneck
Every scan **re-checks every prerequisite of every waiting course** from scratch, even though between two scans only a few courses changed status. A course with 50 prerequisites gets those 50 re-checked on every single pass until it's finally taken.

There's also a conceptual gap: we discover that we're stuck, but we don't directly see *why*. The real reason is always a **cycle** in the "comes before" relationship.
@@ .improve
Name the real question: *"Does the prerequisite graph contain a cycle?"* A depth-first search answers that directly — walk along "unlocks" arrows, and if you ever step onto a course that's still on your current path, you've gone around in a circle.
@@ .code
```go
// canFinish acts out a student: keep taking any course whose prerequisites are all taken.
func canFinish(numCourses int, prerequisites [][]int) bool {
    needs := make([][]int, numCourses) // needs[a] = courses that must come before a
    for _, p := range prerequisites {
        needs[p[0]] = append(needs[p[0]], p[1])
    }
    taken := make([]bool, numCourses)
    count := 0
    for progress := true; progress; {
        progress = false
        for c := 0; c < numCourses; c++ {
            if taken[c] {
                continue
            }
            ready := true
            for _, p := range needs[c] { // re-checked on every scan: the waste
                if !taken[p] {
                    ready = false
                    break
                }
            }
            if ready {
                taken[c] = true
                count++
                progress = true
            }
        }
    }
    return count == numCourses // stuck before the end means a cycle
}
```
```python
def canFinish(numCourses, prerequisites):
    needs = [[] for _ in range(numCourses)]      # needs[a] = courses that must come before a
    for a, b in prerequisites:
        needs[a].append(b)

    taken = [False] * numCourses
    count = 0
    progress = True
    while progress:
        progress = False
        for c in range(numCourses):
            if not taken[c] and all(taken[p] for p in needs[c]):   # re-checked every scan
                taken[c] = True
                count += 1
                progress = True
    return count == numCourses               # stuck before the end means a cycle
```
```java
import java.util.*;

class Solution {
    public boolean canFinish(int numCourses, int[][] prerequisites) {
        List<List<Integer>> needs = new ArrayList<>();   // needs[a] = courses before a
        for (int i = 0; i < numCourses; i++) needs.add(new ArrayList<>());
        for (int[] p : prerequisites) needs.get(p[0]).add(p[1]);

        boolean[] taken = new boolean[numCourses];
        int count = 0;
        boolean progress = true;
        while (progress) {
            progress = false;
            for (int c = 0; c < numCourses; c++) {
                if (taken[c]) continue;
                boolean ready = true;
                for (int p : needs.get(c)) {            // re-checked on every scan
                    if (!taken[p]) { ready = false; break; }
                }
                if (ready) {
                    taken[c] = true;
                    count++;
                    progress = true;
                }
            }
        }
        return count == numCourses;                     // stuck early means a cycle
    }
}
```
```cpp
#include <vector>
using namespace std;

class Solution {
public:
    bool canFinish(int numCourses, vector<vector<int>>& prerequisites) {
        vector<vector<int>> needs(numCourses);          // needs[a] = courses before a
        for (auto& p : prerequisites) needs[p[0]].push_back(p[1]);

        vector<bool> taken(numCourses, false);
        int count = 0;
        bool progress = true;
        while (progress) {
            progress = false;
            for (int c = 0; c < numCourses; ++c) {
                if (taken[c]) continue;
                bool ready = true;
                for (int p : needs[c]) {                // re-checked on every scan
                    if (!taken[p]) { ready = false; break; }
                }
                if (ready) {
                    taken[c] = true;
                    ++count;
                    progress = true;
                }
            }
        }
        return count == numCourses;                     // stuck early means a cycle
    }
};
```

@@ approach better
@@ .title
DFS cycle check from every course
@@ .summary
Fresh DFS per course; on-path node = cycle
@@ .goal
Stop simulating and ask the real question directly: **is there a cycle** in the prerequisite graph?
@@ .intuition
**What did the simulation teach us?** We only ever get stuck because of a **cycle**: course A waits for B, B waits for C, C waits for A. So "can I finish?" is the same as "is the graph cycle-free?".

**How do you spot a cycle?** Walk the arrows with a depth-first search, and keep track of the courses on your **current path** (like a trail of breadcrumbs from where you started). If the next arrow leads to a course that already has a breadcrumb, you've walked in a circle → cycle.

A course that was visited earlier in this DFS but is **no longer** on the path is fine: we already explored everything beyond it and found no cycle there, so we skip it.

A cycle might not be reachable from every course (the graph can have several pieces), so we start a DFS from **every** course. In this version each start gets a **fresh** visited set — the simplest correct way to write it.

**Be honest about the speed:** this has the **same** worst-case Big-O as the simulation, O(V·(V + E)). What improves is the *understanding*: we now know the problem is cycle detection, and the remaining waste (forgetting between starts) is easy to see and fix.
@@ .steps
Build the graph: for `[a, b]`, add an arrow `b → a` ("taking b unlocks a").
For every course `start`: create fresh arrays `visited` and `onPath`, and run `dfs(start)`.
`dfs(u)`: mark `u` as visited and on the path.
For each neighbour `v` of `u`: if `v` is on the path → **cycle found**, return true. If `v` is not visited and `dfs(v)` finds a cycle → return true.
Before returning from `u`, take it off the path (`onPath[u] = false`) and return false.
If any start finds a cycle, return `false`. If none does, return `true`.
@@ .whyWorks
**If DFS reports a cycle, there is one.** `onPath` holds exactly the chain of nodes from `start` down to `u`, each with an arrow to the next. An arrow `u → v` with `v` on that chain closes a loop.

**If there is a cycle, DFS reports it.** Pick a node `x` on the cycle — we start a DFS from every node, so one DFS starts at `x`. That DFS keeps `x` on the path the whole time, and explores everything reachable from `x`, including the cycle node `y` whose arrow points back to `x`. When some node with an arrow to `x` is explored, `x` is on the path → cycle reported. Skipping a visited-but-finished node `w` can't hide this: when `w` was explored, `x` was already on the path (it's the start), so if `w` could reach `x`, that earlier exploration would have reported the cycle.

**No cycle ⇒ a valid order exists:** in an acyclic graph, there's always some course with no incoming arrow; take it, remove it, repeat.
@@ .dryRun
`numCourses = 4`, `prerequisites = [[0, 1], [1, 3], [2, 3]]` → arrows `1 → 0`, `3 → 1`, `3 → 2`.

```text
        3
       / \
      v   v
      1   2
      |
      v
      0
```

| start | DFS path explored (fresh visited set each time) | cycle? | nodes visited |
|---|---|---|---|
| 0 | 0 (no arrows out) | no | 1 |
| 1 | 1 → 0 | no | 2 |
| 2 | 2 (no arrows out) | no | 1 |
| 3 | 3 → 1 → 0, back up, 3 → 2 | no | 4 |

No start found a cycle → **true**. Notice the repeated work: start 3 re-explores `1 → 0`, which start 1 had already proven cycle-free. With a long chain, every start re-walks the whole rest of the chain.

`numCourses = 2`, `prerequisites = [[1, 0], [0, 1]]` → arrows `0 → 1`, `1 → 0`.

| step | node | onPath before | look at | result |
|---|---|---|---|---|
| 1 | dfs(0) | {} | arrow 0 → 1, 1 not visited | go deeper |
| 2 | dfs(1) | {0} | arrow 1 → 0, **0 is on the path** | cycle → return `false` |
@@ .time
O(V·(V + E))
@@ .space
O(V + E)
@@ .complexity
- One DFS visits each reachable node once and follows each of its arrows once → **O(V + E)**, plus **O(V)** to create the fresh `visited`/`onPath` arrays.
- We start a DFS from each of the `V` courses → **O(V·(V + E))** in the worst case (a long chain: the DFS from the head walks all of it, the next walks all but one, …).

Space: the graph is **O(V + E)**; `visited`, `onPath` and the recursion stack are **O(V)**.
@@ .tradeoffs
- **Same worst-case Big-O as the simulation** — this is not a speed-up, and you should say so.
- What it *does* give you: the right mental model (**infeasible ⇔ cycle**), the ability to report the actual cycle (the `onPath` chain), and on typical inputs it explores only what's reachable from each start.
- It's **recursive**: a chain of 2000 courses means recursion 2000 deep — beyond Python's default limit (we raise it), and something to mention for much larger inputs.
@@ .bottleneck
**We forget what we've proven.** After the DFS from course 1 finishes with no cycle, we *know* nothing reachable from 1 is on a cycle. Then the DFS from course 3 walks into 1 again and re-explores all of it. In a long chain, the same nodes are re-explored up to `V` times.
@@ .improve
Never re-explore a node we've already cleared. Two equivalent ways to get there:
- **Kahn's algorithm** (the optimal approach): fix the *simulation's* waste instead. Keep a counter of unmet prerequisites per course (its **in-degree**), decrement it when a prerequisite is taken, and queue a course the moment its counter hits 0. Each arrow is processed once.
- **3-colour DFS**: keep one `state` array across **all** starts — white (unvisited), gray (on the current path), black (finished, proven safe). A black node is never explored again.
@@ .code
```go
// canFinish runs a fresh DFS from every course, looking for an arrow back onto the current path.
func canFinish(numCourses int, prerequisites [][]int) bool {
    graph := make([][]int, numCourses) // graph[b] = courses that b unlocks
    for _, p := range prerequisites {
        graph[p[1]] = append(graph[p[1]], p[0])
    }
    for start := 0; start < numCourses; start++ {
        visited := make([]bool, numCourses) // fresh for every start: the waste
        onPath := make([]bool, numCourses)
        var dfs func(u int) bool
        dfs = func(u int) bool {
            visited[u], onPath[u] = true, true
            for _, v := range graph[u] {
                if onPath[v] {
                    return true // stepped back onto our own path: a cycle
                }
                if !visited[v] && dfs(v) {
                    return true
                }
            }
            onPath[u] = false // leaving u: it's no longer on the path
            return false
        }
        if dfs(start) {
            return false
        }
    }
    return true
}
```
```python
import sys

def canFinish(numCourses, prerequisites):
    sys.setrecursionlimit(10000)                 # a chain can be numCourses deep
    graph = [[] for _ in range(numCourses)]      # graph[b] = courses that b unlocks
    for a, b in prerequisites:
        graph[b].append(a)

    for start in range(numCourses):
        visited = [False] * numCourses           # fresh for every start: the waste
        on_path = [False] * numCourses

        def dfs(u):
            visited[u] = on_path[u] = True
            for v in graph[u]:
                if on_path[v]:
                    return True                  # stepped back onto our own path: a cycle
                if not visited[v] and dfs(v):
                    return True
            on_path[u] = False                   # leaving u: no longer on the path
            return False

        if dfs(start):
            return False
    return True
```
```java
import java.util.*;

class Solution {
    private List<List<Integer>> graph;
    private boolean[] visited, onPath;

    public boolean canFinish(int numCourses, int[][] prerequisites) {
        graph = new ArrayList<>();                        // graph[b] = courses that b unlocks
        for (int i = 0; i < numCourses; i++) graph.add(new ArrayList<>());
        for (int[] p : prerequisites) graph.get(p[1]).add(p[0]);

        for (int start = 0; start < numCourses; start++) {
            visited = new boolean[numCourses];            // fresh for every start: the waste
            onPath = new boolean[numCourses];
            if (hasCycle(start)) return false;
        }
        return true;
    }

    private boolean hasCycle(int u) {
        visited[u] = onPath[u] = true;
        for (int v : graph.get(u)) {
            if (onPath[v]) return true;                   // back onto our own path: a cycle
            if (!visited[v] && hasCycle(v)) return true;
        }
        onPath[u] = false;                                // leaving u
        return false;
    }
}
```
```cpp
#include <vector>
using namespace std;

class Solution {
    vector<vector<int>> graph;
    vector<bool> visited, onPath;

    bool hasCycle(int u) {
        visited[u] = onPath[u] = true;
        for (int v : graph[u]) {
            if (onPath[v]) return true;                   // back onto our own path: a cycle
            if (!visited[v] && hasCycle(v)) return true;
        }
        onPath[u] = false;                                // leaving u
        return false;
    }

public:
    bool canFinish(int numCourses, vector<vector<int>>& prerequisites) {
        graph.assign(numCourses, {});                     // graph[b] = courses that b unlocks
        for (auto& p : prerequisites) graph[p[1]].push_back(p[0]);

        for (int start = 0; start < numCourses; ++start) {
            visited.assign(numCourses, false);            // fresh for every start: the waste
            onPath.assign(numCourses, false);
            if (hasCycle(start)) return false;
        }
        return true;
    }
};
```

@@ approach optimal
@@ .title
Kahn's algorithm (in-degree queue)
@@ .summary
Queue zero-in-degree courses; count what gets taken
@@ .goal
Do the student simulation **without rescanning**: know instantly, after each course is taken, which courses just became available.
@@ .insight
A course becomes available at the exact moment its **last** missing prerequisite is taken. So keep a **counter** per course — how many prerequisites it still lacks (its **in-degree**). Taking a course decrements the counters of the courses it unlocks; when a counter hits 0, that course goes straight into a queue. Each arrow is touched **once**. Courses on a cycle never reach 0, so "taken fewer than `numCourses`" means "there's a cycle".
@@ .intuition
It's the same student as in the brute force, but now with a smart to-do list.

- Next to each course, write how many prerequisites it still needs (its **in-degree**).
- Every course with a 0 goes on the **ready queue**.
- Take a course from the queue. For each course it unlocks, cross off one prerequisite (decrement). If that course is now at 0, add it to the queue.
- Repeat until the queue is empty.

No more re-reading the whole list: the queue **tells** you what's available.

If you took every course → `true`. If the queue ran dry early, the leftover courses all still wait for something — they're stuck on a cycle → `false`.

**Equivalent DFS version (3 colours):** colour every node white. DFS from each white node; colour it gray on entry and black on exit. An arrow into a **gray** node is a cycle; a **black** node is skipped forever. That's the better approach with one fix — the colours are **not** reset between starts — and it's also O(V + E).
@@ .steps
Build the graph (`b → a` for each `[a, b]`) and count `indegree[a] += 1` for each pair.
Push every course with `indegree == 0` into a queue.
Set `taken = 0`. While the queue isn't empty: pop course `c`, do `taken += 1`.
For each course `nxt` that `c` unlocks: `indegree[nxt] -= 1`; if it becomes 0, push `nxt`.
Return `taken == numCourses`.
@@ .whyWorks
**Every popped course is legal to take:** it's pushed only when its in-degree hits 0, i.e. after **all** of its prerequisites were popped (taken). So the pop order is a valid schedule.

**If there's no cycle, every course gets popped.** Suppose some course is never popped. Then it has a prerequisite that was never popped, which has a prerequisite that was never popped, and so on. Following this chain backwards through finitely many courses must repeat a course — a cycle. So no cycle ⇒ all `numCourses` courses are taken ⇒ `true`.

**If there's a cycle, its courses are never popped.** Each course on the cycle has a prerequisite that is also on the cycle. For the first of them to be popped, its cycle-predecessor must already have been popped — impossible. So `taken < numCourses` ⇒ `false`.
@@ .dryRun
`numCourses = 4`, `prerequisites = [[0, 1], [1, 3], [2, 3]]` → arrows `1 → 0`, `3 → 1`, `3 → 2`.

Initial in-degrees: `0: 1, 1: 1, 2: 1, 3: 0` → `queue = [3]`.

| pop | taken | decrement | in-degrees after | pushed | queue after |
|---|---|---|---|---|---|
| 3 | 1 | 1: 1→0, 2: 1→0 | `0:1 1:0 2:0 3:0` | 1, 2 | `[1, 2]` |
| 1 | 2 | 0: 1→0 | `0:0 1:0 2:0 3:0` | 0 | `[2, 0]` |
| 2 | 3 | — | same | — | `[0]` |
| 0 | 4 | — | same | — | `[]` |

`taken = 4 == numCourses` → **true** (and `3, 1, 2, 0` is a valid order).

**A cycle in a separate piece:** `numCourses = 6`, `prerequisites = [[1,0],[2,1],[4,3],[5,4],[3,5]]`

```text
0 → 1 → 2          3 → 4 → 5
                   ^       |
                   └───────┘   (cycle 3 → 4 → 5 → 3)
```

In-degrees: `0:0, 1:1, 2:1, 3:1, 4:1, 5:1` → `queue = [0]`.

| pop | taken | unlocks | queue after |
|---|---|---|---|
| 0 | 1 | 1 → 0 | `[1]` |
| 1 | 2 | 2 → 0 | `[2]` |
| 2 | 3 | — | `[]` |

Courses 3, 4, 5 never reach in-degree 0. `taken = 3 ≠ 6` → **false**.
@@ .time
O(V + E)
@@ .space
O(V + E)
@@ .complexity
- Building the adjacency list and in-degrees: one pass over the `E` pairs plus `V` empty lists → **O(V + E)**.
- Each course is pushed and popped **at most once** (only when its in-degree drops to exactly 0) → **O(V)**.
- Each arrow `c → nxt` is followed exactly once, when `c` is popped → **O(E)**.
- Total: **O(V + E)**. For `V = 2000`, `E = 5000`: about 7,000 steps instead of 14 million.

Space: adjacency list **O(V + E)**, in-degree array and queue **O(V)**.
@@ .bottleneck
- Linear time is the floor — we must at least read every prerequisite.
- It answers *whether* a schedule exists and gives *one* order; if a specific order is required (e.g. lexicographically smallest), swap the queue for a min-heap — O(V log V + E).
- It tells you a cycle exists, but not *which* courses form it (leftover courses include ones merely blocked *behind* the cycle). If you must print the cycle, 3-colour DFS with a parent pointer is easier.
@@ .edgeCases
**No prerequisites** (`numCourses = 1`, `[]`): every in-degree is 0, all courses are popped → `true`.
**Two-course cycle** (`[[1,0],[0,1]]`): queue starts empty → `taken = 0` → `false`.
**Cycle in a disconnected piece**: the other piece is taken fine, but `taken < numCourses` still catches it — no need to "start from every node" explicitly.
**Courses blocked behind a cycle** (e.g. a course that needs a course on the cycle): also never reach 0 — correctly counted as not finishable.
**Self-loop** (`[a, a]`): `a`'s in-degree is at least 1 and only `a` could decrement it → never taken → `false`.
**Long chain** (2000 courses in a line): Kahn's is iterative, so no recursion-depth issue.
@@ .code
```go
// canFinish is Kahn's algorithm: repeatedly take a course whose in-degree is 0.
func canFinish(numCourses int, prerequisites [][]int) bool {
    graph := make([][]int, numCourses) // graph[b] = courses that b unlocks
    indegree := make([]int, numCourses) // prerequisites still missing
    for _, p := range prerequisites {
        graph[p[1]] = append(graph[p[1]], p[0])
        indegree[p[0]]++
    }
    queue := []int{}
    for c := 0; c < numCourses; c++ {
        if indegree[c] == 0 {
            queue = append(queue, c) // free to take right now
        }
    }
    taken := 0
    for len(queue) > 0 {
        c := queue[0]
        queue = queue[1:]
        taken++
        for _, nxt := range graph[c] {
            indegree[nxt]--
            if indegree[nxt] == 0 { // its last prerequisite was just taken
                queue = append(queue, nxt)
            }
        }
    }
    return taken == numCourses // anything left is on (or behind) a cycle
}
```
```python
from collections import deque

def canFinish(numCourses, prerequisites):
    graph = [[] for _ in range(numCourses)]      # graph[b] = courses that b unlocks
    indegree = [0] * numCourses                  # prerequisites still missing
    for a, b in prerequisites:
        graph[b].append(a)
        indegree[a] += 1

    queue = deque(c for c in range(numCourses) if indegree[c] == 0)
    taken = 0
    while queue:
        c = queue.popleft()
        taken += 1
        for nxt in graph[c]:
            indegree[nxt] -= 1
            if indegree[nxt] == 0:               # its last prerequisite was just taken
                queue.append(nxt)
    return taken == numCourses               # anything left is on (or behind) a cycle
```
```java
import java.util.*;

class Solution {
    public boolean canFinish(int numCourses, int[][] prerequisites) {
        List<List<Integer>> graph = new ArrayList<>();    // graph[b] = courses that b unlocks
        for (int i = 0; i < numCourses; i++) graph.add(new ArrayList<>());
        int[] indegree = new int[numCourses];             // prerequisites still missing
        for (int[] p : prerequisites) {
            graph.get(p[1]).add(p[0]);
            indegree[p[0]]++;
        }
        Deque<Integer> queue = new ArrayDeque<>();
        for (int c = 0; c < numCourses; c++) if (indegree[c] == 0) queue.add(c);

        int taken = 0;
        while (!queue.isEmpty()) {
            int c = queue.poll();
            taken++;
            for (int nxt : graph.get(c)) {
                if (--indegree[nxt] == 0) queue.add(nxt); // last prerequisite just taken
            }
        }
        return taken == numCourses;                       // leftovers are on/behind a cycle
    }
}
```
```cpp
#include <queue>
#include <vector>
using namespace std;

class Solution {
public:
    bool canFinish(int numCourses, vector<vector<int>>& prerequisites) {
        vector<vector<int>> graph(numCourses);            // graph[b] = courses that b unlocks
        vector<int> indegree(numCourses, 0);              // prerequisites still missing
        for (auto& p : prerequisites) {
            graph[p[1]].push_back(p[0]);
            ++indegree[p[0]];
        }
        queue<int> q;
        for (int c = 0; c < numCourses; ++c) if (indegree[c] == 0) q.push(c);

        int taken = 0;
        while (!q.empty()) {
            int c = q.front();
            q.pop();
            ++taken;
            for (int nxt : graph[c]) {
                if (--indegree[nxt] == 0) q.push(nxt);    // last prerequisite just taken
            }
        }
        return taken == numCourses;                       // leftovers are on/behind a cycle
    }
};
```

@@ harness
```python post
tests = [
    (2, [[1, 0]]),
    (2, [[1, 0], [0, 1]]),
    (1, []),
    (4, [[0, 1], [1, 3], [2, 3]]),
    (5, [[1, 0], [2, 1], [3, 2], [1, 3]]),
    (6, [[1, 0], [2, 1], [4, 3], [5, 4], [3, 5]]),
    (4, [[1, 0], [2, 0], [3, 1], [3, 2]]),
]
for n, pre in tests:
    print("true" if canFinish(n, [list(p) for p in pre]) else "false")
```
```go post
import "fmt"

func main() {
    tests := []struct {
        n   int
        pre [][]int
    }{
        {2, [][]int{{1, 0}}},
        {2, [][]int{{1, 0}, {0, 1}}},
        {1, [][]int{}},
        {4, [][]int{{0, 1}, {1, 3}, {2, 3}}},
        {5, [][]int{{1, 0}, {2, 1}, {3, 2}, {1, 3}}},
        {6, [][]int{{1, 0}, {2, 1}, {4, 3}, {5, 4}, {3, 5}}},
        {4, [][]int{{1, 0}, {2, 0}, {3, 1}, {3, 2}}},
    }
    for _, t := range tests {
        fmt.Println(canFinish(t.n, t.pre))
    }
}
```
```java post
public class Main {
    public static void main(String[] args) {
        int[] ns = {2, 2, 1, 4, 5, 6, 4};
        int[][][] pres = {
            {{1, 0}},
            {{1, 0}, {0, 1}},
            {},
            {{0, 1}, {1, 3}, {2, 3}},
            {{1, 0}, {2, 1}, {3, 2}, {1, 3}},
            {{1, 0}, {2, 1}, {4, 3}, {5, 4}, {3, 5}},
            {{1, 0}, {2, 0}, {3, 1}, {3, 2}},
        };
        for (int t = 0; t < ns.length; t++) {
            System.out.println(new Solution().canFinish(ns[t], pres[t]));
        }
    }
}
```
```cpp post
#include <iostream>

int main() {
    vector<int> ns = {2, 2, 1, 4, 5, 6, 4};
    vector<vector<vector<int>>> pres = {
        {{1, 0}},
        {{1, 0}, {0, 1}},
        {},
        {{0, 1}, {1, 3}, {2, 3}},
        {{1, 0}, {2, 1}, {3, 2}, {1, 3}},
        {{1, 0}, {2, 1}, {4, 3}, {5, 4}, {3, 5}},
        {{1, 0}, {2, 0}, {3, 1}, {3, 2}},
    };
    for (size_t t = 0; t < ns.size(); ++t) {
        vector<vector<int>> pre = pres[t];
        cout << (Solution().canFinish(ns[t], pre) ? "true" : "false") << "\n";
    }
}
```

@@ expected
true
false
true
true
false
false
true
