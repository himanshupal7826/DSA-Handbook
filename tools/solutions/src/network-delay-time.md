@@ meta
id: network-delay-time
title: Network Delay Time
leetcode: 743
difficulty: Medium
pattern: 65-dijkstra
related: 66-bellman-ford, 61-graph-bfs, 43-top-k-elements

@@ statement
There is a network of `n` nodes, labelled `1` to `n`. You're given `times`, a list of **directed**, weighted edges: `times[i] = [u, v, w]` means a signal sent from node `u` reaches node `v` after `w` units of time.

A signal is sent from node `k`. Return the **minimum time it takes for all `n` nodes** to receive it. If some node can never receive it, return `-1`.

In other words: compute the shortest travel time from `k` to every node, and return the **largest** of those times.

@@ examples
**Example 1**
```text
Input:  times = [[2,1,1], [2,3,1], [3,4,1]], n = 4, k = 2
Output: 2
Why:    2→1 takes 1, 2→3 takes 1, 2→3→4 takes 2. The last node hears the signal at time 2.
```

**Example 2**
```text
Input:  times = [[1,2,1]], n = 2, k = 1
Output: 1
```

**Example 3**
```text
Input:  times = [[1,2,1]], n = 2, k = 2
Output: -1
Why:    edges are one-way; nothing leaves node 2, so node 1 never hears the signal
```

@@ constraints
- `1 <= k <= n <= 100`
- `1 <= times.length <= 6000`
- `times[i] = [u, v, w]`, `1 <= u, v <= n`, `u != v`
- `0 <= w <= 100` (weights are **non-negative**)
- All `(u, v)` pairs are unique (no duplicate edges).

@@ recognition
This is a **Dijkstra** problem: **single-source shortest paths** on a directed graph whose edge weights are **different** and **non-negative**.

BFS would be enough if every edge took the same time, but here a route with more hops can be faster (`1 → 3 → 2` costing 2 beats the direct `1 → 2` costing 4). Non-negative weights are exactly what makes Dijkstra's greedy rule safe: the closest not-yet-finalised node can never be improved later.

@@ signals
- "Minimum **time / cost / distance** from **one source** to every node (or to a target)."
- **Weighted** edges, and the weights are **non-negative** (times, distances, prices).
- "How long until **all** nodes are reached?" → the **maximum** of the shortest distances.
- `-1` if unreachable → some nodes may keep distance ∞.

@@ recognize
Ask yourself: **"Is this a shortest-path question with different, non-negative edge costs?"** If yes, it's Dijkstra with a min-heap. If all costs are equal → plain BFS. If costs can be **negative** → Bellman-Ford. If you need **all pairs** on a small graph → Floyd-Warshall.

The same trick shows up in disguise:
- *Path With Minimum Effort* (LC 1631) — grid cells are nodes; the "distance" is the max step so far, still settled greedily by a heap.
- *Cheapest Flights Within K Stops* (LC 787) — shortest path with an extra limit on hops (Bellman-Ford with `k + 1` rounds, or Dijkstra over `(node, stops)` states).
- *Swim in Rising Water* (LC 778) — minimise the highest cell on the path: Dijkstra where a path's cost is a `max` instead of a sum.

@@ interview
**You (clarify):** "Edges are directed? Weights can be zero but never negative? Nodes are 1-indexed? If a node is unreachable I return −1?" — *Yes to all.*

**You (rephrase):** "The time when the last node hears the signal is the **largest shortest-path distance** from `k`. So I need single-source shortest paths, then a max."

**You (brute force first):** "The simplest correct method is Bellman-Ford: set `dist[k] = 0`, then relax every edge — `dist[v] = min(dist[v], dist[u] + w)` — and repeat that full pass `n − 1` times. A shortest path has at most `n − 1` edges, so after `n − 1` rounds every distance is final. That's O(V·E) — at most 99 × 6000 ≈ 600k relaxations here, fine, but it relaxes edges out of nodes whose distance isn't final yet, over and over."

**You (find the bottleneck):** "With non-negative weights, the unfinished node with the smallest tentative distance is already final — nothing that goes through a farther node can come back cheaper. So I should relax each node's edges once, in order of distance. That's Dijkstra."

**You (better):** "Simplest Dijkstra: an array of distances, and each round I scan all nodes to pick the closest unfinished one. That's O(V²) for the scans + O(E) for relaxations. For a **dense** graph — E close to V² — that's actually the best you can do."

**Interviewer:** "And for a sparse graph?"

**You (the idea):** "Replace the linear scan with a min-heap of `(distance, node)`. When I improve a distance I push a new entry instead of updating in place; when I pop an entry whose distance is larger than `dist[node]`, it's stale and I skip it. That's O(E log V)."

**You (complexity):** "At most E pushes and E pops of O(log E) = O(log V) each → O(E log V) time; O(V + E) space for the graph and heap."

**Interviewer:** "Why does it need non-negative weights?" — **You:** "When I pop the closest node, I declare its distance final. Any other route to it must leave through a node that's at least as far, and with non-negative edges it can only get longer. A negative edge could make a later route cheaper and break that promise — then Bellman-Ford is the right tool."

@@ approach brute
@@ .title
Bellman-Ford: relax every edge V − 1 times
@@ .summary
Relax all edges, n − 1 rounds
@@ .goal
Find the shortest time from `k` to every node **without being clever about the order** we process anything — then take the maximum.
@@ .intuition
The *truly* naive idea is to list every possible path from `k` to each node and keep the cheapest — but the number of paths grows exponentially, so that's hopeless even for 20 nodes. The simplest **workable** brute force is to keep improving guesses until they stop improving.

Start with a guess for every node: `dist[k] = 0`, everything else **∞** ("no route known yet").

Now look at an edge `u → v` with time `w`. If we can reach `u` in `dist[u]`, we can reach `v` in `dist[u] + w`. If that's better than `dist[v]`, update it. This one move is called **relaxing** the edge.

Relax **every** edge, in whatever order they're listed. Do it again. And again. Each full pass lets correct distances spread **one more edge** further along every shortest path. A shortest path never repeats a node, so it has at most `n − 1` edges — after `n − 1` passes, every distance is correct.
@@ .steps
Create `dist[1..n]` filled with ∞, and set `dist[k] = 0`.
Repeat `n − 1` times: for every edge `[u, v, w]`, if `dist[u] != ∞` and `dist[u] + w < dist[v]`, set `dist[v] = dist[u] + w`.
Let `answer` = the largest value in `dist[1..n]`.
If `answer` is ∞, some node was never reached → return `-1`. Otherwise return `answer`.
@@ .whyWorks
**Claim:** after pass `i`, every node whose shortest path uses at most `i` edges has its correct distance.

- Before any pass (`i = 0`), only `k` itself has a 0-edge path, and `dist[k] = 0`. ✓
- Take a node `v` whose shortest path has `i` edges, ending with `u → v`. The part up to `u` is a shortest path with `i − 1` edges, so `dist[u]` was correct after pass `i − 1`. During pass `i` we relax `u → v`, setting `dist[v]` to `dist[u] + w` — the true shortest distance. ✓

Distances only ever go **down**, and every value is the length of some real path, so they never drop *below* the truth. A shortest path visits each node at most once → at most `n − 1` edges → after `n − 1` passes, all distances are exact. Unreachable nodes are never relaxed and stay ∞.
@@ .dryRun
`times = [[1,2,4], [1,3,1], [3,2,1], [2,4,1]]`, `n = 4`, `k = 1`

```text
        (4)
   1 ────────▶ 2 ──(1)──▶ 4
   │           ▲
  (1)         (1)
   │           │
   ▼           │
   3 ──────────┘
```

**Pass 1** (edges in the listed order):

| edge | dist[u] + w | dist before | dist after |
|---|---|---|---|
| 1→2 (4) | 0 + 4 = 4 | `[0, ∞, ∞, ∞]` | `[0, 4, ∞, ∞]` |
| 1→3 (1) | 0 + 1 = 1 | `[0, 4, ∞, ∞]` | `[0, 4, 1, ∞]` |
| 3→2 (1) | 1 + 1 = 2 < 4 | `[0, 4, 1, ∞]` | `[0, 2, 1, ∞]` |
| 2→4 (1) | 2 + 1 = 3 | `[0, 2, 1, ∞]` | `[0, 2, 1, 3]` |

**Passes 2 and 3:** no edge improves anything. Final `dist = [0, 2, 1, 3]` (nodes 1..4) → max = **3**.

We got lucky: the edges happened to be listed in a helpful order. Listed in the worst order, a chain `1 → 2 → 3 → 4` as `[[3,4,1], [2,3,1], [1,2,1]]` needs **all** `n − 1 = 3` passes:

| after pass | dist (nodes 1..4) | why |
|---|---|---|
| 1 | `[0, 1, ∞, ∞]` | 3→4 and 2→3 come first, while 3 and 2 are still ∞ |
| 2 | `[0, 1, 2, ∞]` | now 2→3 works |
| 3 | `[0, 1, 2, 3]` | now 3→4 works → max = **3** |
@@ .time
O(V·E)
@@ .space
O(V)
@@ .complexity
Let `V = n` and `E = times.length`.
- Each pass relaxes all `E` edges, O(1) each → **O(E)** per pass.
- There are `V − 1` passes → **O(V·E)**. Here: at most `99 × 6000 ≈ 6·10⁵` relaxations.
- The final max is O(V).

We read the edges straight from the input list; the only extra memory is the `dist` array → **O(V)**.
@@ .bottleneck
Most of those relaxations are **wasted**. In the first example, passes 2 and 3 relaxed all 4 edges again and changed nothing. In general, Bellman-Ford relaxes edges out of a node:
- **before** that node's distance is final (the work will have to be redone), and
- **after** it's final, again and again (the work changes nothing).

On a graph with `V = 10⁴` and `E = 10⁵` that's about **10⁹** relaxations. (Stopping early when a pass changes nothing helps on lucky inputs, but not in the worst case.)

What Bellman-Ford doesn't use is the one thing this problem promises: **weights are never negative**.
@@ .improve
With non-negative weights, there's a node whose distance we can **lock in** right now: the unfinished node with the **smallest** tentative distance. Any other route to it must first pass through a node that's at least as far away, and adding non-negative edges can't make that shorter.

So process nodes **in order of distance**, relaxing each node's outgoing edges **exactly once** — that's Dijkstra's algorithm. The simplest way to find "the closest unfinished node" is to scan all nodes.
@@ .code
```go
// networkDelayTime runs Bellman-Ford: relax every edge n-1 times, then take the max.
func networkDelayTime(times [][]int, n int, k int) int {
    const inf = 1 << 30
    dist := make([]int, n+1)
    for i := range dist {
        dist[i] = inf
    }
    dist[k] = 0
    for round := 1; round <= n-1; round++ { // a shortest path has at most n-1 edges
        for _, e := range times {
            u, v, w := e[0], e[1], e[2]
            if dist[u] != inf && dist[u]+w < dist[v] {
                dist[v] = dist[u] + w // relax: found a faster way into v
            }
        }
    }
    ans := 0
    for i := 1; i <= n; i++ {
        if dist[i] == inf {
            return -1 // node i never hears the signal
        }
        if dist[i] > ans {
            ans = dist[i]
        }
    }
    return ans
}
```
```python
def networkDelayTime(times, n, k):
    INF = float("inf")
    dist = [INF] * (n + 1)                 # 1-indexed; dist[0] is unused
    dist[k] = 0
    for _ in range(n - 1):                 # a shortest path has at most n - 1 edges
        for u, v, w in times:
            if dist[u] + w < dist[v]:      # relax (inf + w stays inf, so no guard needed)
                dist[v] = dist[u] + w
    ans = max(dist[1:])
    return -1 if ans == INF else ans
```
```java
class Solution {
    public int networkDelayTime(int[][] times, int n, int k) {
        final int INF = Integer.MAX_VALUE;
        int[] dist = new int[n + 1];
        java.util.Arrays.fill(dist, INF);
        dist[k] = 0;
        for (int round = 1; round <= n - 1; round++) {   // at most n-1 edges per shortest path
            for (int[] e : times) {
                int u = e[0], v = e[1], w = e[2];
                if (dist[u] != INF && dist[u] + w < dist[v]) dist[v] = dist[u] + w;
            }
        }
        int ans = 0;
        for (int i = 1; i <= n; i++) {
            if (dist[i] == INF) return -1;               // node i never hears the signal
            ans = Math.max(ans, dist[i]);
        }
        return ans;
    }
}
```
```cpp
#include <algorithm>
#include <climits>
#include <vector>
using namespace std;

class Solution {
public:
    int networkDelayTime(vector<vector<int>>& times, int n, int k) {
        const int INF = INT_MAX;
        vector<int> dist(n + 1, INF);
        dist[k] = 0;
        for (int round = 1; round <= n - 1; ++round) {   // at most n-1 edges per shortest path
            for (auto& e : times) {
                int u = e[0], v = e[1], w = e[2];
                if (dist[u] != INF && dist[u] + w < dist[v]) dist[v] = dist[u] + w;
            }
        }
        int ans = 0;
        for (int i = 1; i <= n; ++i) {
            if (dist[i] == INF) return -1;               // node i never hears the signal
            ans = max(ans, dist[i]);
        }
        return ans;
    }
};
```

@@ approach better
@@ .title
Dijkstra with a linear scan
@@ .summary
Finalise closest node each round by scanning
@@ .goal
Relax each node's outgoing edges **once**, at the moment its distance is final — by always processing the closest unfinished node next.
@@ .insight
With non-negative weights, the unfinished node with the **smallest** tentative distance is already final.
@@ .intuition
**What was wasteful?** Bellman-Ford relaxed every edge `n − 1` times, mostly for nothing.

**The fix: grow a "finished" region outward, closest node first.** Think of the signal as water spreading through pipes. The node that gets wet first is the one with the smallest arrival time. Once it's wet, nothing can make it wet *earlier* — every other route goes through a node that gets wet later, and pipes never carry water back in time.

So, each round:
1. Look at all unfinished nodes and pick the one with the smallest `dist` (scan them all).
2. Mark it **finished** — its distance is final.
3. Relax its outgoing edges once.

Stop after `n` rounds, or as soon as the closest unfinished node is ∞ (the rest are unreachable).

**This version is the best choice for dense graphs.** Scanning costs O(V) per round, O(V²) total, and relaxing costs O(E). If the graph has close to `V²` edges, reading them already costs O(V²), so nothing can beat O(V²) — not even a heap.
@@ .steps
Build an adjacency list: for each `[u, v, w]`, add `(v, w)` to `graph[u]`.
Set `dist[k] = 0`, all others ∞; mark every node as not finished.
Repeat up to `n` times: scan all unfinished nodes and pick `u` with the smallest finite `dist[u]`. If there is none, stop.
Mark `u` finished. For each edge `(v, w)` in `graph[u]`: if `dist[u] + w < dist[v]`, set `dist[v] = dist[u] + w`.
Return the max of `dist[1..n]`, or `-1` if any is ∞.
@@ .whyWorks
**Invariant:** every finished node has its true shortest distance.

Suppose we're about to finish `u`, the unfinished node with the smallest `dist[u]`. Take any path from `k` to `u`. It starts in the finished region (at `k`) and ends outside it, so it leaves the region at some edge `x → y` with `x` finished and `y` unfinished. Because `x` is finished, that edge was relaxed, so `dist[y] <= (length of the path up to y)`. Because we chose `u` as the minimum, `dist[u] <= dist[y]`. And the rest of the path, from `y` to `u`, has **non-negative** length. So:

`dist[u] <= dist[y] <= path up to y <= whole path to u`.

No path to `u` is shorter than `dist[u]` → it's final. Every edge out of a finished node is relaxed with that final value, so the invariant carries on to the next node.
@@ .dryRun
`times = [[1,2,4], [1,3,1], [3,2,1], [2,4,1]]`, `n = 4`, `k = 1` → `graph = {1: [(2,4), (3,1)], 2: [(4,1)], 3: [(2,1)], 4: []}`

| round | scan of unfinished dist | pick | relax | dist after (nodes 1..4) |
|---|---|---|---|---|
| 1 | 1:0, 2:∞, 3:∞, 4:∞ | **1** (0) | 2 → 0+4 = 4; 3 → 0+1 = 1 | `[0, 4, 1, ∞]` |
| 2 | 2:4, 3:1, 4:∞ | **3** (1) | 2 → 1+1 = 2 < 4 ✓ | `[0, 2, 1, ∞]` |
| 3 | 2:2, 4:∞ | **2** (2) | 4 → 2+1 = 3 | `[0, 2, 1, 3]` |
| 4 | 4:3 | **4** (3) | none | `[0, 2, 1, 3]` |

Each edge was relaxed **exactly once** (4 relaxations, vs 12 for Bellman-Ford). Max = **3**.

Node 2 was finished at 2, not 4: it waited until node 3 (closer) had been processed and offered a cheaper route.
@@ .time
O(V² + E)
@@ .space
O(V + E)
@@ .complexity
- **Scans:** up to `V` rounds, each scanning `V` nodes → **O(V²)**.
- **Relaxations:** each node is finished once, and its outgoing edges are relaxed then → **O(E)** in total.
- Total: **O(V² + E)**. Here: `100² + 6000 ≈ 1.6·10⁴` steps vs `6·10⁵` for Bellman-Ford.

Memory: the adjacency list **O(V + E)** plus `dist` and `finished` arrays **O(V)**.
@@ .tradeoffs
- **Much faster than Bellman-Ford** — but it **requires non-negative weights**. Bellman-Ford works with negative edges (and can detect negative cycles); Dijkstra can't.
- It needs an adjacency list → **O(V + E)** memory instead of O(V).
- On a **dense** graph (`E ≈ V²`), O(V² + E) = O(V²) is optimal — reading the edges costs that much anyway — and it beats the heap version's O(E log V) = O(V² log V). Use this version when the graph is dense.
@@ .bottleneck
On a **sparse** graph the scan dominates. With `V = 10⁵` nodes and `E = 2·10⁵` edges, the relaxations are only `2·10⁵`, but the scans cost `V² = 10¹⁰`. We spend O(V) per round finding a minimum among mostly-unchanged values.
@@ .improve
"Repeatedly find the minimum of a changing set" is exactly what a **min-heap** is for. Push `(dist, node)` whenever a distance improves, and pop the smallest — O(log V) instead of O(V). A binary heap can't lower a key in place, so we just push the new, smaller entry and **skip stale entries** when they're popped (lazy deletion).
@@ .code
```go
// networkDelayTime is Dijkstra that finds the closest unfinished node by scanning all nodes.
func networkDelayTime(times [][]int, n int, k int) int {
    const inf = 1 << 30
    graph := make([][][2]int, n+1) // graph[u] = list of (v, w)
    for _, e := range times {
        graph[e[0]] = append(graph[e[0]], [2]int{e[1], e[2]})
    }
    dist := make([]int, n+1)
    for i := range dist {
        dist[i] = inf
    }
    dist[k] = 0
    finished := make([]bool, n+1)
    for round := 0; round < n; round++ {
        u := -1
        for v := 1; v <= n; v++ { // O(V) scan for the closest unfinished node
            if !finished[v] && dist[v] < inf && (u == -1 || dist[v] < dist[u]) {
                u = v
            }
        }
        if u == -1 {
            break // everything left is unreachable
        }
        finished[u] = true // dist[u] is final now
        for _, e := range graph[u] {
            if dist[u]+e[1] < dist[e[0]] {
                dist[e[0]] = dist[u] + e[1]
            }
        }
    }
    ans := 0
    for i := 1; i <= n; i++ {
        if dist[i] == inf {
            return -1
        }
        if dist[i] > ans {
            ans = dist[i]
        }
    }
    return ans
}
```
```python
def networkDelayTime(times, n, k):
    INF = float("inf")
    graph = [[] for _ in range(n + 1)]     # graph[u] = list of (v, w)
    for u, v, w in times:
        graph[u].append((v, w))

    dist = [INF] * (n + 1)
    dist[k] = 0
    finished = [False] * (n + 1)
    for _ in range(n):
        u = -1
        for v in range(1, n + 1):          # O(V) scan for the closest unfinished node
            if not finished[v] and dist[v] < INF and (u == -1 or dist[v] < dist[u]):
                u = v
        if u == -1:
            break                          # everything left is unreachable
        finished[u] = True                 # dist[u] is final now
        for v, w in graph[u]:
            if dist[u] + w < dist[v]:
                dist[v] = dist[u] + w

    ans = max(dist[1:])
    return -1 if ans == INF else ans
```
```java
import java.util.*;

class Solution {
    public int networkDelayTime(int[][] times, int n, int k) {
        final int INF = Integer.MAX_VALUE;
        List<List<int[]>> graph = new ArrayList<>();      // graph[u] = list of {v, w}
        for (int i = 0; i <= n; i++) graph.add(new ArrayList<>());
        for (int[] e : times) graph.get(e[0]).add(new int[] {e[1], e[2]});

        int[] dist = new int[n + 1];
        Arrays.fill(dist, INF);
        dist[k] = 0;
        boolean[] finished = new boolean[n + 1];
        for (int round = 0; round < n; round++) {
            int u = -1;
            for (int v = 1; v <= n; v++) {                // O(V) scan for the closest node
                if (!finished[v] && dist[v] != INF && (u == -1 || dist[v] < dist[u])) u = v;
            }
            if (u == -1) break;                           // the rest is unreachable
            finished[u] = true;                           // dist[u] is final now
            for (int[] e : graph.get(u)) {
                if (dist[u] + e[1] < dist[e[0]]) dist[e[0]] = dist[u] + e[1];
            }
        }
        int ans = 0;
        for (int i = 1; i <= n; i++) {
            if (dist[i] == INF) return -1;
            ans = Math.max(ans, dist[i]);
        }
        return ans;
    }
}
```
```cpp
#include <algorithm>
#include <climits>
#include <utility>
#include <vector>
using namespace std;

class Solution {
public:
    int networkDelayTime(vector<vector<int>>& times, int n, int k) {
        const int INF = INT_MAX;
        vector<vector<pair<int, int>>> graph(n + 1);      // graph[u] = list of (v, w)
        for (auto& e : times) graph[e[0]].push_back({e[1], e[2]});

        vector<int> dist(n + 1, INF);
        dist[k] = 0;
        vector<bool> finished(n + 1, false);
        for (int round = 0; round < n; ++round) {
            int u = -1;
            for (int v = 1; v <= n; ++v) {                // O(V) scan for the closest node
                if (!finished[v] && dist[v] != INF && (u == -1 || dist[v] < dist[u])) u = v;
            }
            if (u == -1) break;                           // the rest is unreachable
            finished[u] = true;                           // dist[u] is final now
            for (auto [v, w] : graph[u]) {
                if (dist[u] + w < dist[v]) dist[v] = dist[u] + w;
            }
        }
        int ans = 0;
        for (int i = 1; i <= n; ++i) {
            if (dist[i] == INF) return -1;
            ans = max(ans, dist[i]);
        }
        return ans;
    }
};
```

@@ approach optimal
@@ .title
Dijkstra with a min-heap (lazy deletion)
@@ .summary
Pop closest from heap; skip stale entries
@@ .goal
Keep Dijkstra's "closest node first" order, but find the closest node in **O(log V)** instead of scanning all `V` nodes.
@@ .insight
"Give me the smallest of a changing set" is a **min-heap**. And we don't even need to update entries in place: push a new `(dist, node)` whenever a distance improves, and when an entry pops whose distance is **larger** than the current `dist[node]`, it's an outdated leftover — skip it.
@@ .intuition
Same water-in-pipes picture as before, but now a **priority queue** tells you which node gets wet next.

1. Start with `(0, k)` in the heap.
2. Pop the smallest `(d, u)`.
   - If `d > dist[u]`, we already found a faster way to `u` earlier and processed it — this entry is **stale**, skip it.
   - Otherwise `d` is final. Relax each edge `u → v`: if `d + w < dist[v]`, update `dist[v]` and push `(dist[v], v)`.
3. Repeat until the heap is empty.

A node may sit in the heap several times with different distances; only the smallest one is ever acted on — that's **lazy deletion**.

**Why non-negative weights are essential:** the moment we pop `u`, we treat `dist[u]` as final and never revisit it. That's only safe if no later route can be cheaper. Every later route leaves through some node popped *after* `u` — so at distance `≥ dist[u]` — and then adds edges. With `w ≥ 0` it can only get longer. With a **negative** edge it could get shorter: in `A→B (1)`, `A→C (5)`, `B→C (−10)`, a careless Dijkstra may lock in `C = 5` while the real answer is `−9`. For negative weights, use Bellman-Ford.
@@ .steps
Build an adjacency list `graph[u] = [(v, w), …]`.
Set `dist[k] = 0`, all others ∞. Push `(0, k)` into a min-heap.
While the heap is not empty: pop `(d, u)`. If `d > dist[u]`, skip it (stale).
For each `(v, w)` in `graph[u]`: if `d + w < dist[v]`, set `dist[v] = d + w` and push `(dist[v], v)`.
When the heap is empty, return the max of `dist[1..n]`, or `-1` if any is ∞.
@@ .whyWorks
This is the better approach with a faster way to find the minimum, so the same invariant holds: **the first non-stale pop of a node carries its true shortest distance.**

- The heap always contains an entry `(dist[v], v)` for every node whose current tentative distance came from a relaxation, so the smallest **non-stale** entry is exactly the closest unfinished node that the linear scan would have picked.
- A popped entry `(d, u)` with `d > dist[u]` belongs to an older, worse route; `u` was already processed (or will be) with the smaller value. Skipping it changes nothing.
- The exchange argument from the better approach (any path to `u` leaves the finished region at some `y` with `dist[u] ≤ dist[y]`, and the rest of the path is non-negative) shows `dist[u]` can't be improved.

Nodes that are never pushed are unreachable and stay ∞ → `-1`.
@@ .dryRun
`times = [[1,2,4], [1,3,1], [3,2,1], [2,4,1]]`, `n = 4`, `k = 1`

| pop (d, u) | stale? | relax | dist after (nodes 1..4) | heap after (sorted) |
|---|---|---|---|---|
| — | — | start | `[0, ∞, ∞, ∞]` | `(0,1)` |
| (0, 1) | no | 2: 0+4 = 4 ✓ push; 3: 0+1 = 1 ✓ push | `[0, 4, 1, ∞]` | `(1,3) (4,2)` |
| (1, 3) | no | 2: 1+1 = 2 < 4 ✓ push | `[0, 2, 1, ∞]` | `(2,2) (4,2)` |
| (2, 2) | no | 4: 2+1 = 3 ✓ push | `[0, 2, 1, 3]` | `(3,4) (4,2)` |
| (3, 4) | no | no edges | `[0, 2, 1, 3]` | `(4,2)` |
| (4, 2) | **yes**: 4 > dist[2] = 2 | skip | `[0, 2, 1, 3]` | empty |

Max of `dist` = **3**. The entry `(4, 2)` was pushed before we found the cheaper route through node 3; lazy deletion throws it away when it surfaces.
@@ .time
O(E log V)
@@ .space
O(V + E)
@@ .complexity
- Every push happens after a successful relaxation, and each edge can succeed at most once per non-stale pop of its source → at most **E** pushes (plus the first one). So at most `E + 1` pops too.
- Each push/pop costs **O(log (heap size)) = O(log E)**. Since `E ≤ V²`, `log E ≤ 2 log V`, so that's **O(log V)**.
- Building the graph is O(V + E); the final max is O(V).
- Total: **O((V + E) log V)**, usually written **O(E log V)** (when every node is reachable, `E ≥ V − 1`).

Memory: the graph **O(V + E)**; the heap can hold up to `E` stale + live entries → **O(V + E)**.

For `V = 10⁵`, `E = 2·10⁵`: about `2·10⁵ × 17 ≈ 3.4·10⁶` heap steps, vs `10¹⁰` for the linear-scan version.
@@ .bottleneck
- **Negative edge weights break it** — use Bellman-Ford (O(V·E)).
- On a **dense** graph (`E ≈ V²`), O(E log V) = O(V² log V) is *worse* than the linear-scan version's O(V²). The heap only pays off when the graph is sparse.
- Lazy deletion lets the heap grow to O(E) entries; an indexed heap with decrease-key keeps it at O(V) but is more code (and a Fibonacci heap gives O(E + V log V) in theory, rarely faster in practice).
- If all weights are equal, plain BFS is O(V + E); if weights are only 0 or 1, a deque-based "0-1 BFS" is O(V + E).
@@ .edgeCases
**Unreachable node** (`[[1,2,1]]`, `k = 2`): node 1 stays ∞ → return `-1`.
**Single node** (`n = 1`): `dist = [0]` → answer `0`.
**Zero-weight edges** (`[[1,2,0],[2,3,0]]`): allowed (weights are non-negative), every node gets distance 0 → answer `0`.
**Indirect route is cheaper than the direct edge** (`1→2` costs 4, `1→3→2` costs 2): the stale `(4, 2)` entry is skipped.
**Edges listed in a bad order**: unlike Bellman-Ford, Dijkstra doesn't care about the input order.
**Directed edges**: an edge `u → v` doesn't let the signal go back from `v` to `u`.
**Overflow**: `dist[u] + w` is computed only for finite `dist[u]` (at most `99 × 100`), so it can't overflow.
@@ .code
```go
import "container/heap"

// item is a heap entry: a tentative distance to a node.
type item struct{ d, node int }
type minHeap []item

func (h minHeap) Len() int            { return len(h) }
func (h minHeap) Less(i, j int) bool  { return h[i].d < h[j].d }
func (h minHeap) Swap(i, j int)       { h[i], h[j] = h[j], h[i] }
func (h *minHeap) Push(x interface{}) { *h = append(*h, x.(item)) }
func (h *minHeap) Pop() interface{} {
    old := *h
    x := old[len(old)-1]
    *h = old[:len(old)-1]
    return x
}

// networkDelayTime is Dijkstra with a min-heap and lazy deletion of stale entries.
func networkDelayTime(times [][]int, n int, k int) int {
    const inf = 1 << 30
    graph := make([][][2]int, n+1) // graph[u] = list of (v, w)
    for _, e := range times {
        graph[e[0]] = append(graph[e[0]], [2]int{e[1], e[2]})
    }
    dist := make([]int, n+1)
    for i := range dist {
        dist[i] = inf
    }
    dist[k] = 0
    h := &minHeap{{0, k}}
    for h.Len() > 0 {
        cur := heap.Pop(h).(item)
        if cur.d > dist[cur.node] {
            continue // stale: a faster route to this node was already processed
        }
        for _, e := range graph[cur.node] {
            if nd := cur.d + e[1]; nd < dist[e[0]] {
                dist[e[0]] = nd
                heap.Push(h, item{nd, e[0]}) // push instead of decrease-key
            }
        }
    }
    ans := 0
    for i := 1; i <= n; i++ {
        if dist[i] == inf {
            return -1
        }
        if dist[i] > ans {
            ans = dist[i]
        }
    }
    return ans
}
```
```python
import heapq

def networkDelayTime(times, n, k):
    INF = float("inf")
    graph = [[] for _ in range(n + 1)]     # graph[u] = list of (v, w)
    for u, v, w in times:
        graph[u].append((v, w))

    dist = [INF] * (n + 1)
    dist[k] = 0
    heap = [(0, k)]
    while heap:
        d, u = heapq.heappop(heap)
        if d > dist[u]:
            continue                       # stale: a faster route was already processed
        for v, w in graph[u]:
            nd = d + w
            if nd < dist[v]:
                dist[v] = nd
                heapq.heappush(heap, (nd, v))   # push instead of decrease-key

    ans = max(dist[1:])
    return -1 if ans == INF else ans
```
```java
import java.util.*;

class Solution {
    public int networkDelayTime(int[][] times, int n, int k) {
        final int INF = Integer.MAX_VALUE;
        List<List<int[]>> graph = new ArrayList<>();      // graph[u] = list of {v, w}
        for (int i = 0; i <= n; i++) graph.add(new ArrayList<>());
        for (int[] e : times) graph.get(e[0]).add(new int[] {e[1], e[2]});

        int[] dist = new int[n + 1];
        Arrays.fill(dist, INF);
        dist[k] = 0;
        PriorityQueue<int[]> heap = new PriorityQueue<>((a, b) -> Integer.compare(a[0], b[0]));
        heap.add(new int[] {0, k});                       // {distance, node}
        while (!heap.isEmpty()) {
            int[] cur = heap.poll();
            int d = cur[0], u = cur[1];
            if (d > dist[u]) continue;                    // stale entry
            for (int[] e : graph.get(u)) {
                int nd = d + e[1];
                if (nd < dist[e[0]]) {
                    dist[e[0]] = nd;
                    heap.add(new int[] {nd, e[0]});       // push instead of decrease-key
                }
            }
        }
        int ans = 0;
        for (int i = 1; i <= n; i++) {
            if (dist[i] == INF) return -1;
            ans = Math.max(ans, dist[i]);
        }
        return ans;
    }
}
```
```cpp
#include <algorithm>
#include <climits>
#include <functional>
#include <queue>
#include <utility>
#include <vector>
using namespace std;

class Solution {
public:
    int networkDelayTime(vector<vector<int>>& times, int n, int k) {
        const int INF = INT_MAX;
        vector<vector<pair<int, int>>> graph(n + 1);      // graph[u] = list of (v, w)
        for (auto& e : times) graph[e[0]].push_back({e[1], e[2]});

        vector<int> dist(n + 1, INF);
        dist[k] = 0;
        // min-heap of (distance, node)
        priority_queue<pair<int, int>, vector<pair<int, int>>, greater<pair<int, int>>> heap;
        heap.push({0, k});
        while (!heap.empty()) {
            auto [d, u] = heap.top();
            heap.pop();
            if (d > dist[u]) continue;                    // stale entry
            for (auto [v, w] : graph[u]) {
                if (d + w < dist[v]) {
                    dist[v] = d + w;
                    heap.push({dist[v], v});              // push instead of decrease-key
                }
            }
        }
        int ans = 0;
        for (int i = 1; i <= n; ++i) {
            if (dist[i] == INF) return -1;
            ans = max(ans, dist[i]);
        }
        return ans;
    }
};
```

@@ harness
```python post
tests = [
    ([[2, 1, 1], [2, 3, 1], [3, 4, 1]], 4, 2),
    ([[1, 2, 1]], 2, 1),
    ([[1, 2, 1]], 2, 2),
    ([[1, 2, 4], [1, 3, 1], [3, 2, 1], [2, 4, 1]], 4, 1),
    ([[3, 4, 1], [2, 3, 1], [1, 2, 1]], 4, 1),
    ([[1, 2, 0], [2, 3, 0]], 3, 1),
    ([[1, 2, 1], [2, 1, 3]], 2, 2),
]
for times, n, k in tests:
    print(networkDelayTime([list(e) for e in times], n, k))
```
```go post
import "fmt"

func main() {
    tests := []struct {
        times [][]int
        n, k  int
    }{
        {[][]int{{2, 1, 1}, {2, 3, 1}, {3, 4, 1}}, 4, 2},
        {[][]int{{1, 2, 1}}, 2, 1},
        {[][]int{{1, 2, 1}}, 2, 2},
        {[][]int{{1, 2, 4}, {1, 3, 1}, {3, 2, 1}, {2, 4, 1}}, 4, 1},
        {[][]int{{3, 4, 1}, {2, 3, 1}, {1, 2, 1}}, 4, 1},
        {[][]int{{1, 2, 0}, {2, 3, 0}}, 3, 1},
        {[][]int{{1, 2, 1}, {2, 1, 3}}, 2, 2},
    }
    for _, t := range tests {
        fmt.Println(networkDelayTime(t.times, t.n, t.k))
    }
}
```
```java post
public class Main {
    public static void main(String[] args) {
        int[][][] times = {
            {{2, 1, 1}, {2, 3, 1}, {3, 4, 1}},
            {{1, 2, 1}},
            {{1, 2, 1}},
            {{1, 2, 4}, {1, 3, 1}, {3, 2, 1}, {2, 4, 1}},
            {{3, 4, 1}, {2, 3, 1}, {1, 2, 1}},
            {{1, 2, 0}, {2, 3, 0}},
            {{1, 2, 1}, {2, 1, 3}},
        };
        int[] ns = {4, 2, 2, 4, 4, 3, 2};
        int[] ks = {2, 1, 2, 1, 1, 1, 2};
        for (int t = 0; t < ns.length; t++) {
            System.out.println(new Solution().networkDelayTime(times[t], ns[t], ks[t]));
        }
    }
}
```
```cpp post
#include <iostream>

int main() {
    vector<vector<vector<int>>> times = {
        {{2, 1, 1}, {2, 3, 1}, {3, 4, 1}},
        {{1, 2, 1}},
        {{1, 2, 1}},
        {{1, 2, 4}, {1, 3, 1}, {3, 2, 1}, {2, 4, 1}},
        {{3, 4, 1}, {2, 3, 1}, {1, 2, 1}},
        {{1, 2, 0}, {2, 3, 0}},
        {{1, 2, 1}, {2, 1, 3}},
    };
    vector<int> ns = {4, 2, 2, 4, 4, 3, 2};
    vector<int> ks = {2, 1, 2, 1, 1, 1, 2};
    for (size_t t = 0; t < ns.size(); ++t) {
        vector<vector<int>> tm = times[t];
        cout << Solution().networkDelayTime(tm, ns[t], ks[t]) << "\n";
    }
}
```

@@ expected
2
1
-1
3
3
0
3
