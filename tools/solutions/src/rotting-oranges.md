@@ meta
id: rotting-oranges
title: Rotting Oranges
leetcode: 994
difficulty: Medium
pattern: 61-graph-bfs
related: 42-bfs-queue, 54-tree-bfs, 62-graph-dfs

@@ statement
You are given an `m × n` grid where each cell is one of:
- `0` — an empty cell,
- `1` — a fresh orange,
- `2` — a rotten orange.

Every minute, any fresh orange that is **4-directionally adjacent** (up, down, left, right) to a rotten orange becomes rotten.

Return the **minimum number of minutes** that must pass until no cell has a fresh orange. If that is impossible, return `-1`.

@@ examples
**Example 1**
```text
Input:  grid = [[2,1,1],
                [1,1,0],
                [0,1,1]]
Output: 4
Why:    the rot spreads one ring per minute; the bottom-right orange is the last to rot, at minute 4
```

**Example 2**
```text
Input:  grid = [[2,1,1],
                [0,1,1],
                [1,0,1]]
Output: -1
Why:    the orange at the bottom-left corner has no neighbours that are oranges — the rot can never reach it
```

**Example 3**
```text
Input:  grid = [[0,2]]
Output: 0
Why:    there are no fresh oranges at minute 0, so no time needs to pass
```

@@ constraints
- `m == grid.length`, `n == grid[i].length`
- `1 <= m, n <= 10`
- `grid[i][j]` is `0`, `1`, or `2`.

@@ recognition
This is a **Graph BFS** problem — specifically **multi-source BFS**. Each cell is a node, and each up/down/left/right neighbour is an edge of cost 1 (one minute). "When does each fresh orange rot?" is the same as "what is its **shortest distance** to the **nearest** rotten orange?", and the answer is the largest such distance.

Shortest distance + every step costs the same = BFS. And because the rot starts from **many** cells at once, we start the BFS from **all** rotten oranges together.

@@ signals
- A grid where something **spreads to neighbours one step at a time** (rot, fire, infection, water).
- "Minimum **minutes / steps / rounds** until…" — time = distance in an unweighted graph.
- **Several starting points** that all begin spreading at time 0.
- "Return −1 if impossible" — some targets may be unreachable (a separate connected component).

@@ recognize
Ask yourself: **"Is something spreading outward in rings, all edges costing the same, from one or more starting cells?"** If yes, it's BFS — and if there are several starting cells, push them **all** into the queue before the loop starts. The BFS levels are then the minutes.

The same trick shows up in disguise:
- *01 Matrix* (LC 542) — distance of every cell to its nearest `0`: seed the queue with every `0`.
- *Walls and Gates* (LC 286) — distance of every room to its nearest gate: seed with every gate.
- *As Far from Land as Possible* (LC 1162) — seed with every land cell; the answer is the last BFS level.

If edges had **different** costs, BFS would no longer give shortest distances — that's when you reach for Dijkstra.

@@ interview
**You (clarify):** "Do oranges rot diagonally? Can the grid have no fresh oranges at all? What if a fresh orange can never be reached?" — *Only 4 directions; zero fresh oranges means answer 0; unreachable means −1.*

**You (brute force first):** "I can just simulate. Each minute, scan the whole grid and collect every fresh orange that has a rotten neighbour. Rot them all at once, add one minute, and repeat until a minute changes nothing. Then if any fresh orange is left, return −1. Each scan is O(m·n) and there can be up to O(m·n) minutes, so it's O((m·n)²)."

**You (find the bottleneck):** "Each minute, only the oranges that rotted *last minute* can spread the rot further. But my scan re-checks every cell, including oranges that rotted long ago and fresh ones nowhere near the front."

**You (the idea):** "So I'll keep just the **frontier** — the oranges that rotted most recently — in a queue. I start with all the initially rotten oranges in the queue. Each minute I pop exactly the current frontier, rot their fresh neighbours, and push those as the next frontier. That's BFS from many sources at once."

**Interviewer:** "How do you know when to stop and whether it's impossible?"

**You:** "I count fresh oranges up front and decrement each time one rots. I loop while the queue is non-empty **and** fresh > 0. At the end, fresh > 0 means some orange was unreachable → −1; otherwise the number of minutes."

**You (complexity):** "Every cell enters the queue at most once and looks at 4 neighbours → O(m·n) time; the queue holds at most m·n cells → O(m·n) space."

**You (test):** "`[[0,2]]`: fresh = 0 from the start, the loop never runs, answer 0 ✓. `[[1]]`: fresh = 1, queue empty, loop never runs, fresh > 0 → −1 ✓."

@@ approach brute
@@ .title
Simulate minute by minute
@@ .summary
Rescan whole grid every minute
@@ .goal
Get the right answer by doing **exactly what the statement describes**: advance the clock one minute at a time and watch the rot spread.
@@ .intuition
The statement literally tells you a process: *"every minute, fresh oranges next to rotten ones become rotten"*. So just **play the movie**.

At each minute, look at every fresh orange and ask: *"Does it touch a rotten orange right now?"* If yes, it will rot this minute.

One trap: **don't rot oranges while you're still scanning**. If you rot `(0,1)` and then, later in the same scan, `(0,2)` sees `(0,1)` as rotten, you'd make the rot travel two cells in one minute. So first **collect** all oranges that rot this minute, then rot them all together.

Stop when a minute passes with no change. If any fresh orange is still there, it can never rot → `-1`.
@@ .steps
Set `minutes = 0`.
Scan every cell. For each fresh orange (`1`), check its 4 neighbours; if any is rotten (`2`), add it to a list `toRot`.
If `toRot` is empty, nothing changed this minute → stop the simulation.
Otherwise set every cell in `toRot` to `2` and do `minutes += 1`. Go back to the scan.
After the simulation, if any cell is still `1`, return `-1`; otherwise return `minutes`.
@@ .whyWorks
Each round of the loop is **exactly one minute** of the real process: the oranges that rot in that minute are precisely the fresh ones with a neighbour that was rotten at the **start** of the minute — and that's what we collect, because we only change the grid after the scan.

If a round rots nothing, the grid is identical to the previous minute, so every future minute will also change nothing — the process has stopped for good. At that point, any orange still fresh will never rot (→ `-1`), and otherwise `minutes` counts exactly the minutes in which something rotted, which is the time until no fresh orange remains.
@@ .dryRun
`grid = [[2,1,1],[1,1,0],[0,1,1]]`. Each picture is the grid **after** that minute; `*` marks oranges that rotted in that minute.

```text
minute 0       minute 1       minute 2       minute 3       minute 4
2  1  1        2  2* 1        2  2  2*       2  2  2        2  2  2
1  1  0        2* 1  0        2  2* 0        2  2  0        2  2  0
0  1  1        0  1  1        0  1  1        0  2* 1        0  2  2*
```

| minute | full scan finds (row, col) | cells scanned | fresh left |
|---|---|---|---|
| 1 | (0,1), (1,0) — both touch (0,0) | 9 | 4 |
| 2 | (0,2) touches (0,1); (1,1) touches (0,1) and (1,0) | 9 | 2 |
| 3 | (2,1) touches (1,1) | 9 | 1 |
| 4 | (2,2) touches (2,1) | 9 | 0 |
| 5 | nothing → stop | 9 | 0 |

No `1` left → return `minutes = 4`. Notice that we scanned all 9 cells **five** times, even though each minute only 1–2 cells actually changed.
@@ .time
O((m·n)²)
@@ .space
O(m·n)
@@ .complexity
- **One minute** = one full scan: `m·n` cells × 4 neighbour checks → **O(m·n)**.
- **How many minutes?** Every minute except the last rots at least one orange, and there are at most `m·n` oranges, so there are at most `m·n + 1` minutes.
- Total: `O(m·n) × O(m·n) = `**O((m·n)²)**.

The worst case is real: a single long snake-shaped corridor of fresh oranges rots **one** orange per minute. The `toRot` list can hold up to `O(m·n)` cells → **O(m·n)** extra space.
@@ .bottleneck
For the LeetCode limits (`10 × 10`) this passes, but it doesn't scale: a `1000 × 1000` grid with a snake-shaped corridor would need about `10⁶` minutes × `10⁶` cells = **10¹²** cell checks.

Look at what each scan actually discovers. A fresh orange can only rot this minute if it touches an orange that rotted **last minute** (older rotten oranges already infected all their neighbours). Yet every scan re-examines:
- oranges that rotted many minutes ago (they can't do anything new), and
- fresh oranges far from the rot (they can't change yet).

We keep **re-discovering** the front of the rot by searching the entire grid for it.
@@ .improve
Stop searching for the front — **remember it**. Keep a queue of the oranges that rotted most recently. Each minute, only those oranges spread the rot, and the oranges they infect become the next front. Start with every initially rotten orange in the queue. That's **multi-source BFS**, and it touches each cell only once.
@@ .code
```go
// orangesRotting replays the process: each minute, rescan the whole grid.
func orangesRotting(grid [][]int) int {
    m, n := len(grid), len(grid[0])
    dirs := [][2]int{{1, 0}, {-1, 0}, {0, 1}, {0, -1}}
    minutes := 0
    for {
        var toRot [][2]int // collect first, so the rot moves only one cell per minute
        for r := 0; r < m; r++ {
            for c := 0; c < n; c++ {
                if grid[r][c] != 1 {
                    continue
                }
                for _, d := range dirs {
                    nr, nc := r+d[0], c+d[1]
                    if nr >= 0 && nr < m && nc >= 0 && nc < n && grid[nr][nc] == 2 {
                        toRot = append(toRot, [2]int{r, c})
                        break
                    }
                }
            }
        }
        if len(toRot) == 0 {
            break // a quiet minute: nothing will ever change again
        }
        for _, p := range toRot {
            grid[p[0]][p[1]] = 2
        }
        minutes++
    }
    for r := 0; r < m; r++ {
        for c := 0; c < n; c++ {
            if grid[r][c] == 1 {
                return -1 // this orange can never be reached
            }
        }
    }
    return minutes
}
```
```python
def orangesRotting(grid):
    m, n = len(grid), len(grid[0])
    minutes = 0
    while True:
        to_rot = []                        # collect first: the rot moves one cell per minute
        for r in range(m):
            for c in range(n):
                if grid[r][c] != 1:
                    continue
                for dr, dc in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                    nr, nc = r + dr, c + dc
                    if 0 <= nr < m and 0 <= nc < n and grid[nr][nc] == 2:
                        to_rot.append((r, c))
                        break
        if not to_rot:
            break                          # a quiet minute: nothing will ever change again
        for r, c in to_rot:
            grid[r][c] = 2
        minutes += 1
    if any(1 in row for row in grid):
        return -1                          # some orange can never be reached
    return minutes
```
```java
import java.util.*;

class Solution {
    public int orangesRotting(int[][] grid) {
        int m = grid.length, n = grid[0].length;
        int[][] dirs = {{1, 0}, {-1, 0}, {0, 1}, {0, -1}};
        int minutes = 0;
        while (true) {
            List<int[]> toRot = new ArrayList<>();    // collect first: one cell per minute
            for (int r = 0; r < m; r++) {
                for (int c = 0; c < n; c++) {
                    if (grid[r][c] != 1) continue;
                    for (int[] d : dirs) {
                        int nr = r + d[0], nc = c + d[1];
                        if (nr >= 0 && nr < m && nc >= 0 && nc < n && grid[nr][nc] == 2) {
                            toRot.add(new int[] {r, c});
                            break;
                        }
                    }
                }
            }
            if (toRot.isEmpty()) break;              // a quiet minute: nothing will change again
            for (int[] p : toRot) grid[p[0]][p[1]] = 2;
            minutes++;
        }
        for (int[] row : grid)
            for (int cell : row)
                if (cell == 1) return -1;            // this orange can never be reached
        return minutes;
    }
}
```
```cpp
#include <utility>
#include <vector>
using namespace std;

class Solution {
public:
    int orangesRotting(vector<vector<int>>& grid) {
        int m = grid.size(), n = grid[0].size();
        int dirs[4][2] = {{1, 0}, {-1, 0}, {0, 1}, {0, -1}};
        int minutes = 0;
        while (true) {
            vector<pair<int, int>> toRot;             // collect first: one cell per minute
            for (int r = 0; r < m; ++r) {
                for (int c = 0; c < n; ++c) {
                    if (grid[r][c] != 1) continue;
                    for (auto& d : dirs) {
                        int nr = r + d[0], nc = c + d[1];
                        if (nr >= 0 && nr < m && nc >= 0 && nc < n && grid[nr][nc] == 2) {
                            toRot.push_back({r, c});
                            break;
                        }
                    }
                }
            }
            if (toRot.empty()) break;                 // a quiet minute: nothing will change again
            for (auto& p : toRot) grid[p.first][p.second] = 2;
            ++minutes;
        }
        for (auto& row : grid)
            for (int cell : row)
                if (cell == 1) return -1;             // this orange can never be reached
        return minutes;
    }
};
```

@@ approach better
@@ .none
There is no honest halfway house here. The whole speed-up comes from **one** observation — *only the oranges that rotted last minute can spread the rot* — and as soon as you act on it by keeping those oranges in a queue, you **are** doing multi-source BFS at O(m·n).

The one intermediate you'll sometimes see is **"run a separate BFS from each rotten orange, and for every fresh orange keep the smallest distance it got"**. It's correct, and it does teach BFS — but it costs O(R · m·n) for `R` rotten oranges, and since `R` can be about `m·n`, its worst case is **O((m·n)²)**, the same as the simulation. It also re-explores the same cells once per source, which is exactly the waste we're trying to remove. Seeding **all** sources into one queue fixes that for free: each cell is reached first by its nearest rotten orange and never processed again.

So we go straight from the simulation to multi-source BFS.

@@ approach optimal
@@ .title
Multi-source BFS from all rotten oranges
@@ .summary
Queue all rotten; spread one level per minute
@@ .goal
Process each cell **once**, at the exact minute it rots, instead of rescanning the grid every minute.
@@ .insight
A fresh orange rots at minute `t` exactly when its **shortest grid distance to the nearest rotten orange** is `t`. "Shortest distance, every step costs 1" is what BFS computes — and if you put **all** the rotten oranges in the queue at the start (distance 0), BFS computes the distance to the *nearest* of them automatically. One BFS level = one minute.
@@ .intuition
Picture dropping several stones into a pond at the same instant. Ripples spread from every stone at the same speed; each spot of water is reached first by the ripple of its closest stone.

The queue holds the **current ripple** — the oranges that rotted most recently:
1. Put every rotten orange in the queue. Count the fresh ones.
2. Each minute, take **exactly** the oranges that are in the queue right now (the current ring). For each, rot its fresh neighbours and push them — they form the next ring.
3. When a ring is finished, one minute has passed.

We stop when there's nothing left to spread (empty queue) or nothing left to rot (`fresh == 0`). If fresh oranges remain, they were in a part of the grid the rot can't reach → `-1`.

**Why mark rotten when pushing, not when popping?** So no orange is pushed twice: the moment a fresh orange is discovered, it becomes `2` and nobody else can claim it.
@@ .steps
Scan the grid once: push every rotten cell `(r, c)` into a queue and count the fresh oranges as `fresh`.
Set `minutes = 0`.
While the queue is not empty **and** `fresh > 0`: let `size` = current queue length (one ring).
Pop `size` cells. For each, look at its 4 neighbours; for every fresh neighbour, set it to `2`, do `fresh -= 1`, and push it.
After the ring, `minutes += 1`.
Return `minutes` if `fresh == 0`, otherwise `-1`.
@@ .whyWorks
**BFS invariant:** after processing ring `t`, the queue holds exactly the oranges whose distance to the nearest initial rotten orange is `t + 1`, and every orange at distance `≤ t + 1` is already marked rotten.

- Ring 0 is all initially rotten oranges (distance 0).
- A fresh orange at distance `d` has a neighbour at distance `d − 1`, so it is discovered while that neighbour's ring is processed — not earlier (it has no neighbour at a smaller distance), and not later (it's marked the first time).

So each fresh orange gets marked in ring `dist − 1`, i.e. during minute `dist`, which is exactly when the real process rots it. The answer is the largest distance, which is the number of rings it took to make `fresh` zero. If the queue empties while `fresh > 0`, the remaining oranges have no path to any rotten orange → `-1`.

The `fresh > 0` condition in the loop matters: without it, the last ring (which rots nothing new) would add one extra minute.
@@ .dryRun
`grid = [[2,1,1],[1,1,0],[0,1,1]]`, initial `fresh = 6`, `queue = [(0,0)]`.

```text
start (minute 0)   after minute 1     after minute 2     after minute 3     after minute 4
2 1 1              2 2 1              2 2 2              2 2 2              2 2 2
1 1 0              2 1 0              2 2 0              2 2 0              2 2 0
0 1 1              0 1 1              0 1 1              0 2 1              0 2 2
```

| minute | ring popped | newly rotten (pushed) | fresh after | queue after |
|---|---|---|---|---|
| 1 | (0,0) | (1,0), (0,1) | 4 | `[(1,0), (0,1)]` |
| 2 | (1,0), (0,1) | (1,1) via (1,0); (0,2) via (0,1) | 2 | `[(1,1), (0,2)]` |
| 3 | (1,1), (0,2) | (2,1) via (1,1) | 1 | `[(2,1)]` |
| 4 | (2,1) | (2,2) | 0 | `[(2,2)]` |

`fresh == 0` → the loop stops → return `4`. Each cell entered the queue once.

**Two rotten oranges** — `grid = [[2,1,1],[1,1,1],[0,1,2]]`, `queue = [(0,0), (2,2)]`, `fresh = 6`:

```text
start              after minute 1     after minute 2
2 1 1              2 2 1              2 2 2
1 1 1              2 1 2              2 2 2
0 1 2              0 2 2              0 2 2
```

| minute | ring popped | newly rotten | fresh after |
|---|---|---|---|
| 1 | (0,0), (2,2) | (1,0), (0,1) from (0,0); (1,2), (2,1) from (2,2) | 2 |
| 2 | (1,0), (0,1), (1,2), (2,1) | (1,1) via (1,0); (0,2) via (0,1) | 0 |

Answer `2` — both ripples spread at the same time, which a single-source BFS would get wrong.
@@ .time
O(m·n)
@@ .space
O(m·n)
@@ .complexity
- The initial scan visits `m·n` cells → **O(m·n)**.
- Each cell is pushed **at most once** (it becomes `2` the moment it's pushed, and only `1`s get pushed). When popped, it checks 4 neighbours → `4·m·n` checks in total → **O(m·n)**.
- Total time: **O(m·n)**.

The queue can hold up to all cells (e.g. a grid that's entirely rotten) → **O(m·n)** space.

Compared with the simulation: for a `1000 × 1000` snake-shaped grid, that's about `4·10⁶` neighbour checks instead of `10¹²`.
@@ .bottleneck
- It **mutates the input grid** (fresh → rotten). If the caller needs the grid unchanged, copy it first or keep a separate `visited`/`time` array — still O(m·n).
- Works because every step costs the same (1 minute). If different cells took different times to rot, BFS levels would no longer equal time and you'd need Dijkstra.
@@ .edgeCases
**No fresh oranges at all** (`[[0,2]]` or `[[0]]`): `fresh = 0`, the loop never runs → return `0`, even if there is no rotten orange.
**Fresh orange but no rotten orange** (`[[1]]`): the queue starts empty, the loop never runs, `fresh = 1` → `-1`.
**Unreachable fresh orange** (Example 2): the queue empties while `fresh > 0` → `-1`.
**Several rotten oranges**: all start in the queue at minute 0 — starting BFS from just one of them would give a wrong (too large) answer.
**Off-by-one on minutes**: loop only while `fresh > 0`, so the final ring, which rots nothing, doesn't add an extra minute.
@@ .code
```go
// orangesRotting runs BFS from every rotten orange at once; each ring is one minute.
func orangesRotting(grid [][]int) int {
    m, n := len(grid), len(grid[0])
    var queue [][2]int
    fresh := 0
    for r := 0; r < m; r++ {
        for c := 0; c < n; c++ {
            if grid[r][c] == 2 {
                queue = append(queue, [2]int{r, c}) // every rotten orange is a source
            } else if grid[r][c] == 1 {
                fresh++
            }
        }
    }
    dirs := [][2]int{{1, 0}, {-1, 0}, {0, 1}, {0, -1}}
    minutes := 0
    for len(queue) > 0 && fresh > 0 {
        size := len(queue) // exactly the current ring
        for i := 0; i < size; i++ {
            cell := queue[i]
            for _, d := range dirs {
                nr, nc := cell[0]+d[0], cell[1]+d[1]
                if nr >= 0 && nr < m && nc >= 0 && nc < n && grid[nr][nc] == 1 {
                    grid[nr][nc] = 2 // mark when pushing: never pushed twice
                    fresh--
                    queue = append(queue, [2]int{nr, nc})
                }
            }
        }
        queue = queue[size:]
        minutes++
    }
    if fresh > 0 {
        return -1
    }
    return minutes
}
```
```python
from collections import deque

def orangesRotting(grid):
    m, n = len(grid), len(grid[0])
    queue = deque()
    fresh = 0
    for r in range(m):
        for c in range(n):
            if grid[r][c] == 2:
                queue.append((r, c))       # every rotten orange is a source
            elif grid[r][c] == 1:
                fresh += 1

    minutes = 0
    while queue and fresh > 0:
        for _ in range(len(queue)):        # exactly the current ring
            r, c = queue.popleft()
            for dr, dc in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                nr, nc = r + dr, c + dc
                if 0 <= nr < m and 0 <= nc < n and grid[nr][nc] == 1:
                    grid[nr][nc] = 2       # mark when pushing: never pushed twice
                    fresh -= 1
                    queue.append((nr, nc))
        minutes += 1
    return minutes if fresh == 0 else -1
```
```java
import java.util.*;

class Solution {
    public int orangesRotting(int[][] grid) {
        int m = grid.length, n = grid[0].length;
        Deque<int[]> queue = new ArrayDeque<>();
        int fresh = 0;
        for (int r = 0; r < m; r++) {
            for (int c = 0; c < n; c++) {
                if (grid[r][c] == 2) queue.add(new int[] {r, c});   // every rotten orange is a source
                else if (grid[r][c] == 1) fresh++;
            }
        }
        int[][] dirs = {{1, 0}, {-1, 0}, {0, 1}, {0, -1}};
        int minutes = 0;
        while (!queue.isEmpty() && fresh > 0) {
            for (int size = queue.size(); size > 0; size--) {       // exactly the current ring
                int[] cell = queue.poll();
                for (int[] d : dirs) {
                    int nr = cell[0] + d[0], nc = cell[1] + d[1];
                    if (nr >= 0 && nr < m && nc >= 0 && nc < n && grid[nr][nc] == 1) {
                        grid[nr][nc] = 2;                            // mark when pushing
                        fresh--;
                        queue.add(new int[] {nr, nc});
                    }
                }
            }
            minutes++;
        }
        return fresh == 0 ? minutes : -1;
    }
}
```
```cpp
#include <queue>
#include <utility>
#include <vector>
using namespace std;

class Solution {
public:
    int orangesRotting(vector<vector<int>>& grid) {
        int m = grid.size(), n = grid[0].size();
        queue<pair<int, int>> q;
        int fresh = 0;
        for (int r = 0; r < m; ++r) {
            for (int c = 0; c < n; ++c) {
                if (grid[r][c] == 2) q.push({r, c});            // every rotten orange is a source
                else if (grid[r][c] == 1) ++fresh;
            }
        }
        int dirs[4][2] = {{1, 0}, {-1, 0}, {0, 1}, {0, -1}};
        int minutes = 0;
        while (!q.empty() && fresh > 0) {
            for (int size = q.size(); size > 0; --size) {      // exactly the current ring
                auto [r, c] = q.front();
                q.pop();
                for (auto& d : dirs) {
                    int nr = r + d[0], nc = c + d[1];
                    if (nr >= 0 && nr < m && nc >= 0 && nc < n && grid[nr][nc] == 1) {
                        grid[nr][nc] = 2;                       // mark when pushing
                        --fresh;
                        q.push({nr, nc});
                    }
                }
            }
            ++minutes;
        }
        return fresh == 0 ? minutes : -1;
    }
};
```

@@ harness
```python post
import copy

tests = [
    [[2, 1, 1], [1, 1, 0], [0, 1, 1]],
    [[2, 1, 1], [0, 1, 1], [1, 0, 1]],
    [[0, 2]],
    [[0]],
    [[1]],
    [[2, 1, 1], [1, 1, 1], [0, 1, 2]],
]
for g in tests:
    print(orangesRotting(copy.deepcopy(g)))
```
```go post
import "fmt"

func main() {
    tests := [][][]int{
        {{2, 1, 1}, {1, 1, 0}, {0, 1, 1}},
        {{2, 1, 1}, {0, 1, 1}, {1, 0, 1}},
        {{0, 2}},
        {{0}},
        {{1}},
        {{2, 1, 1}, {1, 1, 1}, {0, 1, 2}},
    }
    for _, g := range tests {
        cp := make([][]int, len(g))
        for i := range g {
            cp[i] = append([]int(nil), g[i]...)
        }
        fmt.Println(orangesRotting(cp))
    }
}
```
```java post
public class Main {
    public static void main(String[] args) {
        int[][][] tests = {
            {{2, 1, 1}, {1, 1, 0}, {0, 1, 1}},
            {{2, 1, 1}, {0, 1, 1}, {1, 0, 1}},
            {{0, 2}},
            {{0}},
            {{1}},
            {{2, 1, 1}, {1, 1, 1}, {0, 1, 2}},
        };
        for (int[][] g : tests) {
            int[][] cp = new int[g.length][];
            for (int i = 0; i < g.length; i++) cp[i] = g[i].clone();
            System.out.println(new Solution().orangesRotting(cp));
        }
    }
}
```
```cpp post
#include <iostream>

int main() {
    vector<vector<vector<int>>> tests = {
        {{2, 1, 1}, {1, 1, 0}, {0, 1, 1}},
        {{2, 1, 1}, {0, 1, 1}, {1, 0, 1}},
        {{0, 2}},
        {{0}},
        {{1}},
        {{2, 1, 1}, {1, 1, 1}, {0, 1, 2}},
    };
    for (auto& g : tests) {
        vector<vector<int>> cp = g;
        cout << Solution().orangesRotting(cp) << "\n";
    }
}
```

@@ expected
4
-1
0
0
-1
2
