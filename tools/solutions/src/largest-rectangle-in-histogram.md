@@ meta
id: largest-rectangle-in-histogram
title: Largest Rectangle in Histogram
leetcode: 84
difficulty: Hard
pattern: 38-histogram-pattern
related: 34-monotonic-increasing-stack, 37-previous-greater-element, 36-next-greater-element

@@ statement
You are given an array `heights` describing a histogram: bar `i` has width 1 and height `heights[i]`, and the bars stand side by side with no gaps.

Return the **area of the largest rectangle** that fits entirely inside the histogram. The rectangle must be axis-aligned and sit on the ground; it can span several neighbouring bars, but its height can't exceed the **shortest** bar it covers.

@@ examples
**Example 1**
```text
Input:  heights = [2, 1, 5, 6, 2, 3]
Output: 10
Why:    the bars 5 and 6 (indices 2..3) support a rectangle of height 5 and width 2 → 5 × 2 = 10.
```

**Example 2**
```text
Input:  heights = [2, 4]
Output: 4
Why:    either the bar 4 alone (4 × 1) or both bars at height 2 (2 × 2) — both give 4.
```

**Example 3**
```text
Input:  heights = [6, 2, 5, 4, 5, 1, 6]
Output: 12
Why:    indices 2..4 (5, 4, 5) at height 4 → 4 × 3 = 12.
```

@@ constraints
- `1 <= heights.length <= 10^5`
- `0 <= heights[i] <= 10^4`

@@ recognition
This is the **Histogram Pattern**. Every rectangle is limited by its **shortest** bar, so flip it around: for each bar, ask *"if this bar is the shortest one in the rectangle, how far left and right can the rectangle stretch?"* It stretches until it hits a **strictly shorter bar** on each side.

So the problem becomes "for every bar, find its **nearest shorter bar on the left and on the right**" — the classic job of a **monotonic increasing stack**. A bar gets popped exactly when its right boundary arrives, and at that moment the bar beneath it in the stack is its left boundary.

@@ signals
- "Largest / maximum **rectangle** / area" under bars, or in a grid of 0s and 1s built up row by row.
- The area of a range is **(minimum in the range) × (length of the range)**.
- For each element you need the **nearest smaller** element on both sides.
- `n` up to 10⁵ → O(n²) is too slow; an O(n) stack is expected.

@@ recognize
Ask yourself: **"Is the value of a range decided by its minimum (or maximum) times its width?"** If yes, don't enumerate ranges — enumerate the element that is the **bottleneck**, and find how far it can stretch using nearest-smaller elements from a monotonic stack.

The same idea in disguise:
- *Maximal Rectangle* (85) — for each row of a 0/1 matrix, build a histogram of consecutive 1s above it and run this exact algorithm.
- *Sum of Subarray Minimums* (907) — each element is the minimum of `(left span) × (right span)` subarrays; the spans come from the same stack.
- *Maximum Score of a Good Subarray* (1793) — min × width again, with a fixed index that must be included.

@@ interview
**You (clarify):** "Heights can be 0? Bars have width 1 and no gaps? I just return the area?" — *Yes. Up to 10⁵ bars, heights up to 10⁴.*

**You (brute force first):** "A rectangle is a range `[i, j]` of bars; its height is the minimum height in that range. I can try every pair `(i, j)` and compute the min each time: O(n³). That's hopeless for 10⁵."

**You (find the bottleneck):** "Recomputing the min is wasteful: if I fix `i` and extend `j` one step at a time, the new min is just `min(old min, heights[j])`. That's O(n²) — 5·10⁹ steps for 10⁵ bars. Still too slow."

**You (the idea):** "Flip the viewpoint. The best rectangle's height equals some bar's height — the shortest bar inside it. For each bar, if I knew the nearest shorter bar on the left `L` and on the right `R`, the widest rectangle at that height is `(R − L − 1) × height`. A monotonic increasing stack gives both boundaries: when bar `i` is shorter than the top, `i` is the top's right boundary, and the element just below it in the stack is its left boundary."

**Interviewer:** "What about bars still on the stack at the end?"

**You:** "I add a sentinel bar of height 0 at index `n`. It's shorter than everything, so it pops and measures every remaining bar with the same code."

**You (complexity):** "Each index is pushed once and popped once → O(n) time, O(n) stack space."

**You (test):** "`[2,1,5,6,2,3]`: at index 4 (height 2), pop 6 → width 1, area 6; pop 5 → left boundary is index 1, width 4 − 1 − 1 = 2, area 10. The sentinel then measures 3, 2 (width 4 → 8) and 1 (width 6 → 6). Max is 10. ✓"

@@ approach brute
@@ .title
Every pair of bars, recompute the minimum
@@ .summary
Try every range; rescan for its min
@@ .goal
List every possible rectangle and keep the largest one. A rectangle covers a contiguous range of bars `[i, j]`, and its height is the shortest bar in that range.
@@ .intuition
Pick a left edge `i` and a right edge `j`. The tallest rectangle that covers bars `i..j` can only be as tall as the **shortest** bar between them — any taller and it would poke outside that bar. So:

`area(i, j) = min(heights[i..j]) × (j − i + 1)`

Try every pair `(i, j)`, compute the minimum by looking at every bar in between, and remember the biggest area. Slow, but obviously correct — every rectangle is checked.
@@ .steps
Set `best = 0`.
For every left edge `i` from `0` to `n − 1`:
For every right edge `j` from `i` to `n − 1`:
Scan `k` from `i` to `j` to find `m = min(heights[i..j])`.
Update `best = max(best, m × (j − i + 1))`.
Return `best`.
@@ .whyWorks
Any rectangle that fits under the histogram covers some contiguous range `[i, j]`, and its height is at most the minimum bar in that range. For each range, the **tallest** rectangle has exactly that minimum height. We try every range, so we're guaranteed to see the best rectangle.
@@ .dryRun
`heights = [2, 4]`

| i | j | bars | min | width | area | best |
|---|---|---|---|---|---|---|
| 0 | 0 | 2 | 2 | 1 | 2 | 2 |
| 0 | 1 | 2, 4 | 2 | 2 | 4 | 4 |
| 1 | 1 | 4 | 4 | 1 | 4 | 4 |

`heights = [2, 1, 5, 6, 2, 3]` — a few of the 21 ranges:

| i | j | min (rescanned) | width | area |
|---|---|---|---|---|
| 0 | 5 | 1 | 6 | 6 |
| 2 | 2 | 5 | 1 | 5 |
| 2 | 3 | min(5, 6) = 5 | 2 | **10** |
| 2 | 4 | min(5, 6, 2) = 2 | 3 | 6 |
| 2 | 5 | min(5, 6, 2, 3) = 2 | 4 | 8 |

Notice that for `(2, 4)` we rescan 5 and 6 even though we just found `min(5, 6)` for `(2, 3)`.
@@ .visual
{"array":[2,1,5,6,2,3],"caption":"heights = [2, 1, 5, 6, 2, 3]","steps":[
 {"hl":[2],"ptr":{"i":2,"j":2},"note":"Range [2, 2]: min = 5, width 1 → area 5.","state":"best = 6 (from earlier ranges)"},
 {"hl":[2,3],"ptr":{"i":2,"j":3},"note":"Range [2, 3]: rescan 5, 6 → min 5, width 2 → area 10.","state":"best = 10"},
 {"hl":[2,3,4],"ptr":{"i":2,"j":4},"note":"Range [2, 4]: rescan 5, 6, 2 → min 2, width 3 → area 6. We re-read 5 and 6 again.","state":"best = 10"},
 {"hl":[2,3,4,5],"ptr":{"i":2,"j":5},"note":"Range [2, 5]: rescan 4 bars → min 2, width 4 → area 8.","state":"best = 10"},
 {"ok":[2,3],"note":"After all 21 ranges, the best is bars 2..3 at height 5: area 10.","state":"answer = 10"}
]}
@@ .time
O(n³)
@@ .space
O(1)
@@ .complexity
- There are `n(n + 1)/2` ranges `(i, j)`.
- For each one we scan `j − i + 1` bars to find the minimum. Summed over all ranges that's about `n³/6` reads.
- Total: **O(n³)**. For `n = 10⁵`, about **1.7·10¹⁴** operations — hopeless. Even `n = 2000` is over 10⁹.

Only a few counters → **O(1)** extra space.
@@ .bottleneck
The minimum of `[i, j]` and the minimum of `[i, j + 1]` differ by **one bar**, yet we recompute the second one from scratch. The innermost loop repeats work the previous iteration just did.
@@ .improve
Fix the left edge `i` and grow `j` one step at a time, carrying a **running minimum**: `min(i..j+1) = min(min(i..j), heights[j+1])`. That removes the innermost loop and drops a whole factor of `n`.
@@ .code
```go
// largestRectangleArea tries every range [i, j] and rescans it for the minimum.
func largestRectangleArea(heights []int) int {
    n, best := len(heights), 0
    for i := 0; i < n; i++ {
        for j := i; j < n; j++ {
            m := heights[i]
            for k := i; k <= j; k++ { // recompute min(heights[i..j]) from scratch
                m = min(m, heights[k])
            }
            best = max(best, m*(j-i+1))
        }
    }
    return best
}
```
```python
def largestRectangleArea(heights):
    n, best = len(heights), 0
    for i in range(n):
        for j in range(i, n):
            m = min(heights[i:j + 1])          # recompute the minimum from scratch
            best = max(best, m * (j - i + 1))
    return best
```
```java
class Solution {
    public int largestRectangleArea(int[] heights) {
        int n = heights.length, best = 0;
        for (int i = 0; i < n; i++) {
            for (int j = i; j < n; j++) {
                int m = heights[i];
                for (int k = i; k <= j; k++) m = Math.min(m, heights[k]);   // rescan the range
                best = Math.max(best, m * (j - i + 1));
            }
        }
        return best;
    }
}
```
```cpp
#include <algorithm>
#include <vector>
using namespace std;

class Solution {
public:
    int largestRectangleArea(vector<int>& heights) {
        int n = heights.size(), best = 0;
        for (int i = 0; i < n; ++i) {
            for (int j = i; j < n; ++j) {
                int m = heights[i];
                for (int k = i; k <= j; ++k) m = min(m, heights[k]);   // rescan the range
                best = max(best, m * (j - i + 1));
            }
        }
        return best;
    }
};
```

@@ approach better
@@ .title
Fix the left bar, extend right with a running min
@@ .summary
Grow each range keeping a running minimum
@@ .goal
Stop recomputing the minimum of every range from scratch.
@@ .intuition
**What was wasteful?** For a fixed left edge `i`, the ranges `[i, i]`, `[i, i+1]`, `[i, i+2]`, … each add just **one** bar to the previous range. The minimum can only stay the same or drop to that new bar:

`min(i..j) = min( min(i..j−1), heights[j] )`

So fix `i`, walk `j` to the right, and keep a single variable `m` with the running minimum. Each new `j` costs O(1) instead of O(j − i).

Bonus early exit (optional): once `m` hits 0, every further range from this `i` has area 0, so you can stop — but it doesn't change the worst case.
@@ .steps
Set `best = 0`.
For every left edge `i`: set `m = heights[i]`.
Walk `j` from `i` to `n − 1`: update `m = min(m, heights[j])`.
Update `best = max(best, m × (j − i + 1))`.
Return `best`.
@@ .whyWorks
It checks exactly the same ranges as brute force. The only change is how the minimum is computed, and the identity `min(i..j) = min(min(i..j−1), heights[j])` is always true — the minimum of a set with one extra element is the smaller of the old minimum and the new element. So every area is computed correctly, and the largest one is found.
@@ .dryRun
`heights = [2, 1, 5, 6, 2, 3]`, left edge fixed at `i = 2`:

| j | heights[j] | running min m | width | area | best so far |
|---|---|---|---|---|---|
| 2 | 5 | 5 | 1 | 5 | 6 |
| 3 | 6 | 5 | 2 | **10** | 10 |
| 4 | 2 | 2 | 3 | 6 | 10 |
| 5 | 3 | 2 | 4 | 8 | 10 |

Best area for each left edge:

| i | areas for j = i … 5 | best from this i |
|---|---|---|
| 0 | 2, 2, 3, 4, 5, 6 | 6 |
| 1 | 1, 2, 3, 4, 5 | 5 |
| 2 | 5, 10, 6, 8 | **10** |
| 3 | 6, 4, 6 | 6 |
| 4 | 2, 4 | 4 |
| 5 | 3 | 3 |

Overall answer: **10**.
@@ .visual
{"array":[2,1,5,6,2,3],"caption":"heights = [2, 1, 5, 6, 2, 3], left edge i = 2","steps":[
 {"hl":[2],"ptr":{"i":2,"j":2},"note":"Fix i = 2. j = 2: running min = 5, area 5 × 1 = 5.","state":"m = 5   best = 6"},
 {"hl":[2,3],"ptr":{"i":2,"j":3},"note":"j = 3: m = min(5, 6) = 5 — one comparison, no rescan. Area 5 × 2 = 10.","state":"m = 5   best = 10"},
 {"hl":[2,3,4],"ptr":{"i":2,"j":4},"note":"j = 4: m = min(5, 2) = 2. Area 2 × 3 = 6.","state":"m = 2   best = 10"},
 {"hl":[2,3,4,5],"ptr":{"i":2,"j":5},"note":"j = 5: m = min(2, 3) = 2. Area 2 × 4 = 8.","state":"m = 2   best = 10"},
 {"ok":[2,3],"note":"After every left edge, the best is still 10. Each (i, j) cost O(1) — but there are still n²/2 of them.","state":"answer = 10"}
]}
@@ .time
O(n²)
@@ .space
O(1)
@@ .complexity
- `n(n + 1)/2` ranges, each now handled in **O(1)** → **O(n²)**.
- For `n = 10⁵` that's about **5·10⁹** steps — a big improvement over 1.7·10¹⁴, but still too slow for the limits.

Space: two counters → **O(1)**.
@@ .tradeoffs
- **A full factor of `n` faster** than brute force with no extra memory.
- Still visits every range, even though most ranges can't possibly be the answer — e.g. a range whose minimum bar could clearly be stretched further.
- Fine for `n` up to a few thousand; not for 10⁵.
@@ .bottleneck
We enumerate **ranges** (`n²` of them), but the answer only depends on **bars**. For any range, its area is `min × width`; for a fixed minimum bar, the widest range is the only one worth checking. So only `n` candidate rectangles matter — one per bar.
@@ .improve
Enumerate the **bottleneck bar** instead of the range. For each bar `k`, the best rectangle with height `heights[k]` stretches left and right until it hits a **strictly shorter** bar. If we know those two boundaries `L` and `R`, its area is `heights[k] × (R − L − 1)`. A **monotonic increasing stack** finds both boundaries for every bar in one O(n) pass.
@@ .code
```go
// largestRectangleArea fixes the left edge and extends right with a running minimum.
func largestRectangleArea(heights []int) int {
    n, best := len(heights), 0
    for i := 0; i < n; i++ {
        m := heights[i]
        for j := i; j < n; j++ {
            m = min(m, heights[j]) // min(i..j) from min(i..j-1) in O(1)
            best = max(best, m*(j-i+1))
        }
    }
    return best
}
```
```python
def largestRectangleArea(heights):
    n, best = len(heights), 0
    for i in range(n):
        m = heights[i]
        for j in range(i, n):
            m = min(m, heights[j])             # min(i..j) from min(i..j-1) in O(1)
            best = max(best, m * (j - i + 1))
    return best
```
```java
class Solution {
    public int largestRectangleArea(int[] heights) {
        int n = heights.length, best = 0;
        for (int i = 0; i < n; i++) {
            int m = heights[i];
            for (int j = i; j < n; j++) {
                m = Math.min(m, heights[j]);       // min(i..j) from min(i..j-1) in O(1)
                best = Math.max(best, m * (j - i + 1));
            }
        }
        return best;
    }
}
```
```cpp
#include <algorithm>
#include <vector>
using namespace std;

class Solution {
public:
    int largestRectangleArea(vector<int>& heights) {
        int n = heights.size(), best = 0;
        for (int i = 0; i < n; ++i) {
            int m = heights[i];
            for (int j = i; j < n; ++j) {
                m = min(m, heights[j]);            // min(i..j) from min(i..j-1) in O(1)
                best = max(best, m * (j - i + 1));
            }
        }
        return best;
    }
};
```

@@ approach optimal
@@ .title
Monotonic increasing stack with a sentinel
@@ .summary
Pop bars; stack gives left/right boundaries
@@ .goal
For **every bar**, find how far a rectangle of exactly that bar's height can stretch — its nearest strictly shorter bar on each side — in one O(n) pass.
@@ .insight
The largest rectangle always has the height of **some bar** (the shortest bar it covers), and it stretches as far as possible at that height — until a shorter bar blocks it on each side. So the answer is

`max over bars k of heights[k] × (R[k] − L[k] − 1)`

where `L[k]` / `R[k]` are the nearest shorter bars to the left / right. Keep a stack of indices with **increasing** heights: when a shorter bar `i` arrives, it is the **right boundary** of every taller bar it pops, and the bar left underneath each popped bar is its **left boundary**.
@@ .intuition
Walk left to right and keep a stack of bars that are still "open" — bars whose rectangle might still extend further right. The stack's heights always **increase** from bottom to top.

When the next bar `i` is **shorter than or equal to** the top bar:
- The top bar **can't extend past `i`** — so its right boundary is `i`.
- The bar now **under it** in the stack is the nearest shorter bar to its left — its left boundary `L` (or there is none, `L = −1`).
- So the top bar's best rectangle is `height × (i − L − 1)`. Pop it, record the area, and repeat with the new top.

Then push `i`. 

**The sentinel.** Some bars are never followed by a shorter bar (e.g. the last one), so they'd stay on the stack. Pretend there's one extra bar of **height 0** at index `n`. It's shorter than everything, so it pops and measures every remaining bar with the same code — no separate clean-up loop.

**Why `>=` when popping?** With equal heights, the earlier bar gets popped with a slightly-too-small width. That's harmless: the later equal bar stays on the stack and is measured later with the **full** width, which is the same rectangle. And `>=` keeps the stack *strictly* increasing, so "the bar below me is strictly shorter" stays exact.
@@ .steps
Create an empty stack of indices and set `best = 0`.
For `i = 0 … n` (one step past the end): let `h = heights[i]`, or `0` when `i == n` (the sentinel).
While the stack isn't empty and `heights[top] >= h`: pop `top`.
Its left boundary `L` is the new top of the stack, or `−1` if the stack is empty. Its right boundary is `i`.
Update `best = max(best, heights[top] × (i − L − 1))`.
After popping, push `i`.
Return `best`.
@@ .whyWorks
**Stack facts.** Heights on the stack are strictly increasing (we pop everything `>=` before pushing). When `top` is popped at index `i`:
- **Right:** `heights[i] ≤ heights[top]`, and every bar between `top` and `i` is taller than `heights[top]` (anything `≤` it would already have popped it).
- **Left:** the bar `L` beneath `top` has `heights[L] < heights[top]`. Every bar between `L` and `top` was popped earlier by a bar no taller than it, and that chain ends at `top` — so all of them are `≥ heights[top]`.

So bars `L+1 … i−1` are all at least `heights[top]` tall, and the rectangle of height `heights[top]` and width `i − L − 1` fits.

**The best rectangle is always measured.** Take an optimal rectangle; its height equals its shortest bar. Among the shortest bars in it, take the **rightmost** one, `k`. Bars right of `k` inside the rectangle are strictly taller, and the rectangle is maximal, so the first bar right of it is strictly shorter (or the sentinel) — `k` is popped exactly there. Bars left of `k` are all `≥ heights[k]` and the bar before the rectangle is strictly shorter, so `L` is exactly that bar. Hence `k` is measured with the full width. ✓
@@ .dryRun
`heights = [2, 1, 5, 6, 2, 3]` — stack shown as `index(height)`, bottom → top. Index 6 is the sentinel of height 0.

| i | h | pops: top(height) → L, width = i − L − 1, area | best | stack after push |
|---|---|---|---|---|
| 0 | 2 | — | 0 | `0(2)` |
| 1 | 1 | 0(2): L = −1, width 1, area **2** | 2 | `1(1)` |
| 2 | 5 | — (1 < 5) | 2 | `1(1) 2(5)` |
| 3 | 6 | — (5 < 6) | 2 | `1(1) 2(5) 3(6)` |
| 4 | 2 | 3(6): L = 2, width 1, area 6 · 2(5): L = 1, width 2, area **10** | 10 | `1(1) 4(2)` |
| 5 | 3 | — (2 < 3) | 10 | `1(1) 4(2) 5(3)` |
| 6 | 0 | 5(3): L = 4, width 1, area 3 · 4(2): L = 1, width 4, area 8 · 1(1): L = −1, width 6, area 6 | 10 | `6(0)` |

Answer: **10**. Six real bars, six pops — each bar measured exactly once.
@@ .visual
{"array":[2,1,5,6,2,3],"caption":"heights = [2, 1, 5, 6, 2, 3] — stack shows index(height), bottom → top","steps":[
 {"hl":[0],"ptr":{"i":0},"note":"i = 0 (2): stack empty → push 0.","state":"stack = [0(2)]   best = 0"},
 {"hl":[1],"ptr":{"i":1},"note":"i = 1 (1): 2 ≥ 1 → pop 0. Nothing below → L = −1, width = 1 − (−1) − 1 = 1, area 2. Push 1.","state":"stack = [1(1)]   best = 2"},
 {"hl":[2,3],"ptr":{"i":3},"note":"i = 2 (5) and i = 3 (6) are taller than the top → just push. Heights on the stack increase.","state":"stack = [1(1), 2(5), 3(6)]   best = 2"},
 {"hl":[4],"ok":[2,3],"ptr":{"i":4},"note":"i = 4 (2): pop 3(6): L = 2, width 1, area 6. Pop 2(5): L = 1, width 4 − 1 − 1 = 2, area 10. Top 1(1) < 2 → stop, push 4.","state":"stack = [1(1), 4(2)]   best = 10"},
 {"hl":[5],"ptr":{"i":5},"note":"i = 5 (3): 2 < 3 → push.","state":"stack = [1(1), 4(2), 5(3)]   best = 10"},
 {"hl":[1,2,3,4,5],"note":"Sentinel i = 6 (height 0) pops everything: 5(3) width 1 → 3; 4(2) width 6 − 1 − 1 = 4 → 8; 1(1) width 6 → 6.","state":"stack = [6(0)]   best = 10"},
 {"ok":[2,3],"note":"Every bar was pushed once and popped once. Largest rectangle: bars 2..3 at height 5 → 10.","state":"answer = 10"}
]}
@@ .time
O(n)
@@ .space
O(n)
@@ .complexity
- The `for` loop runs `n + 1` times (including the sentinel).
- The inner `while` can pop several bars at once, but every index is **pushed exactly once** and **popped at most once**. Across the whole run that's at most `n + 1` pushes and `n + 1` pops → **O(n)** total, amortized O(1) per bar.
- For `n = 10⁵`: about 2·10⁵ stack operations, versus 5·10⁹ for the running-min approach.

Space: a strictly increasing input never pops until the sentinel, so the stack can hold all `n` indices → **O(n)**.

Overflow check: the largest area is at most `10⁴ × 10⁵ = 10⁹`, which fits in a 32-bit `int`.
@@ .bottleneck
- O(n) extra memory for the stack (the O(n²) approach used O(1)).
- The width formula and the sentinel are easy to get off by one — trace a 2–3 bar example before trusting it.
- If heights could reach 10⁹ with `n = 10⁵`, areas reach 10¹⁴ — use 64-bit arithmetic.
@@ .edgeCases
**Single bar** (`[1]`): the sentinel pops it with width 1 → area 1.
**Zero-height bars** (`[0]` or zeros in the middle): area 0 for them; a 0 bar splits the histogram, and the code handles it naturally.
**All equal** (`[2, 2, 2, 2]`): with `>=`, each bar pops the previous one with a short width, but the last one is popped by the sentinel with `L = −1`, width 4 → area 8.
**Strictly increasing** (`[1, 2, 3, 4, 5]`): nothing pops until the sentinel; best is 3 × 3 = 9.
**Strictly decreasing** (`[5, 4, 3, 2, 1]`): every bar pops the previous one immediately; best is 3 × 3 = 9.
**Empty stack after popping**: no shorter bar on the left, so `L = −1` and the width is simply `i`.
@@ .code
```go
// largestRectangleArea uses an increasing stack; a height-0 sentinel at i = n flushes it.
func largestRectangleArea(heights []int) int {
    n, best := len(heights), 0
    stack := []int{} // indices with strictly increasing heights
    for i := 0; i <= n; i++ {
        h := 0 // sentinel bar after the end
        if i < n {
            h = heights[i]
        }
        for len(stack) > 0 && heights[stack[len(stack)-1]] >= h {
            top := stack[len(stack)-1]
            stack = stack[:len(stack)-1]
            left := -1 // no shorter bar on the left
            if len(stack) > 0 {
                left = stack[len(stack)-1]
            }
            best = max(best, heights[top]*(i-left-1)) // i is the right boundary
        }
        stack = append(stack, i)
    }
    return best
}
```
```python
def largestRectangleArea(heights):
    n, best = len(heights), 0
    stack = []                                 # indices with strictly increasing heights
    for i in range(n + 1):
        h = heights[i] if i < n else 0         # sentinel bar of height 0 after the end
        while stack and heights[stack[-1]] >= h:
            top = stack.pop()
            left = stack[-1] if stack else -1  # nearest shorter bar on the left
            best = max(best, heights[top] * (i - left - 1))   # i is the right boundary
        stack.append(i)
    return best
```
```java
import java.util.*;

class Solution {
    public int largestRectangleArea(int[] heights) {
        int n = heights.length, best = 0;
        Deque<Integer> stack = new ArrayDeque<>();      // indices with strictly increasing heights
        for (int i = 0; i <= n; i++) {
            int h = (i < n) ? heights[i] : 0;           // sentinel bar of height 0 after the end
            while (!stack.isEmpty() && heights[stack.peek()] >= h) {
                int top = stack.pop();
                int left = stack.isEmpty() ? -1 : stack.peek();   // nearest shorter bar on the left
                best = Math.max(best, heights[top] * (i - left - 1));   // i is the right boundary
            }
            stack.push(i);
        }
        return best;
    }
}
```
```cpp
#include <algorithm>
#include <vector>
using namespace std;

class Solution {
public:
    int largestRectangleArea(vector<int>& heights) {
        int n = heights.size(), best = 0;
        vector<int> stack;                              // indices with strictly increasing heights
        for (int i = 0; i <= n; ++i) {
            int h = (i < n) ? heights[i] : 0;           // sentinel bar of height 0 after the end
            while (!stack.empty() && heights[stack.back()] >= h) {
                int top = stack.back();
                stack.pop_back();
                int left = stack.empty() ? -1 : stack.back();   // nearest shorter bar on the left
                best = max(best, heights[top] * (i - left - 1)); // i is the right boundary
            }
            stack.push_back(i);
        }
        return best;
    }
};
```

@@ harness
```python post
tests = [[2, 1, 5, 6, 2, 3], [2, 4], [1], [0], [2, 2, 2, 2], [6, 2, 5, 4, 5, 1, 6], [1, 2, 3, 4, 5], [5, 4, 3, 2, 1]]
for t in tests:
    print(largestRectangleArea(list(t)))
```
```go post
import "fmt"

func main() {
    tests := [][]int{{2, 1, 5, 6, 2, 3}, {2, 4}, {1}, {0}, {2, 2, 2, 2}, {6, 2, 5, 4, 5, 1, 6}, {1, 2, 3, 4, 5}, {5, 4, 3, 2, 1}}
    for _, t := range tests {
        fmt.Println(largestRectangleArea(append([]int(nil), t...)))
    }
}
```
```java post
public class Main {
    public static void main(String[] args) {
        int[][] tests = {{2, 1, 5, 6, 2, 3}, {2, 4}, {1}, {0}, {2, 2, 2, 2}, {6, 2, 5, 4, 5, 1, 6}, {1, 2, 3, 4, 5}, {5, 4, 3, 2, 1}};
        for (int[] t : tests) System.out.println(new Solution().largestRectangleArea(t.clone()));
    }
}
```
```cpp post
#include <iostream>

int main() {
    vector<vector<int>> tests = {{2, 1, 5, 6, 2, 3}, {2, 4}, {1}, {0}, {2, 2, 2, 2}, {6, 2, 5, 4, 5, 1, 6}, {1, 2, 3, 4, 5}, {5, 4, 3, 2, 1}};
    for (auto& t : tests) {
        vector<int> copy = t;
        cout << Solution().largestRectangleArea(copy) << "\n";
    }
}
```

@@ expected
10
4
1
0
8
12
9
9
