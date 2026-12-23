@@ meta
id: sliding-window-maximum
title: Sliding Window Maximum
leetcode: 239
difficulty: Hard
pattern: 41-sliding-window-maximum
related: 40-monotonic-queue, 13-fixed-window, 43-top-k-elements, 35-monotonic-decreasing-stack

@@ statement
You are given an integer array `nums` and a window size `k`. A window of size `k` starts at the left end of the array and slides one position to the right at a time until it reaches the right end.

Return an array containing the **maximum of each window**, in order. There are `n − k + 1` windows.

@@ examples
**Example 1**
```text
Input:  nums = [1, 3, -1, -3, 5, 3, 6, 7], k = 3
Output: [3, 3, 5, 5, 6, 7]
Why:    [1 3 -1] → 3, [3 -1 -3] → 3, [-1 -3 5] → 5,
        [-3 5 3] → 5, [5 3 6] → 6, [3 6 7] → 7
```

**Example 2**
```text
Input:  nums = [1], k = 1
Output: [1]
```

**Example 3**
```text
Input:  nums = [1, 3, 1, 2, 0, 5], k = 3
Output: [3, 3, 2, 5]
Why:    once the 3 slides out, the window [1 2 0] has maximum 2 — the old maximum must be forgotten.
```

@@ constraints
- `1 <= nums.length <= 10^5`
- `-10^4 <= nums[i] <= 10^4`
- `1 <= k <= nums.length`

@@ recognition
This is the **Sliding Window Maximum** pattern (a **monotonic queue**). A plain fixed window works when you can *undo* an element leaving — like subtracting it from a sum. A **maximum can't be undone**: when the current max slides out, you need to know the next best value in the window.

The fix is to keep only the elements that **could still become the maximum** of some future window. An element is hopeless as soon as a **bigger (or equal) element arrives after it** — the newcomer stays in the window longer and beats it. Throwing hopeless elements away leaves a **deque of indices with decreasing values**: the front is the current max, new elements enter at the back, and expired indices leave from the front.

@@ signals
- "**Maximum / minimum** of every window / subarray of size `k`".
- A **fixed-size** window sliding one step at a time, and a statistic that **can't be updated by subtraction** (max, min).
- `n` up to 10⁵ and `k` up to `n` → O(n·k) is too slow.
- Follow-ups like "max − min ≤ limit" or "DP where `dp[i]` uses the max of the previous `k` values".

@@ recognize
Ask yourself: **"Do I need the max (or min) of a window that moves forward, and do older elements become useless once a better, newer element arrives?"** If yes, keep a deque of indices in monotonic order: pop the back while it's no better than the newcomer, pop the front when it falls out of the window, and read the answer at the front.

The same idea in disguise:
- *Jump Game VI* (1696) — `dp[i] = nums[i] + max(dp[i−k … i−1])`: a sliding window max over the DP array.
- *Longest Continuous Subarray With Absolute Diff ≤ Limit* (1438) — two deques (one max, one min) on a variable window.
- *Shortest Subarray with Sum at Least K* (862) — a monotonic deque over prefix sums.

@@ interview
**You (clarify):** "Window size is between 1 and n? Negative numbers allowed? Return one max per window, left to right?" — *Yes to all. n up to 10⁵.*

**You (brute force first):** "For each of the `n − k + 1` windows, scan its `k` elements for the max. O(n·k). With `n = 10⁵` and `k = 5·10⁴` that's about 2.5·10⁹ steps — too slow."

**You (find the bottleneck):** "Neighbouring windows share `k − 1` elements, but I rescan all of them. With a sum I'd just add the new one and subtract the old one, but you can't 'subtract' from a max — if the max leaves, I need the runner-up."

**You (an improvement):** "A max-heap of `(value, index)` keeps the runner-up ready. I push each element, and before reading the top I discard it if its index has left the window — lazy deletion. That's O(n log n)."

**You (the idea):** "Even better: an element is useless the moment a bigger-or-equal element arrives after it, because the newcomer outlives it in every future window. So I keep a deque of indices with decreasing values: pop the back while it's ≤ the new value, push the new index, drop the front if it fell out of the window. The front is always the max."

**Interviewer:** "The inner while loop can pop many elements — why is that O(n)?"

**You:** "Each index is pushed once and popped at most once — from the back or from the front. So there are at most 2n deque operations in total: amortized O(1) per element."

**You (complexity):** "O(n) time, O(k) space for the deque, plus the output."

**You (test):** "`[1, 3, -1, -3, 5, 3, 6, 7]`, k = 3: 3 removes 1; push −1 → max 3; push −3 → max 3; at index 4, index 1 expires, then 5 removes −3 and −1 → max 5; 3 waits behind 5 → max 5; 6 removes 3 and 5 → 6; 7 removes 6 → 7. `[3, 3, 5, 5, 6, 7]` ✓"

@@ approach brute
@@ .title
Scan every window for its max
@@ .summary
Recompute max of each k-window
@@ .goal
For each window position, find the largest value inside it — the most direct way possible.
@@ .intuition
Put your hand over `k` numbers, read off the biggest, slide one step right, repeat.

Window `i` covers `nums[i … i + k − 1]`. To find its max, look at all `k` numbers in it. There are `n − k + 1` windows, so just do this for each of them.
@@ .steps
For each window start `i` from `0` to `n − k`:
Set `best = nums[i]`.
Scan `j` from `i` to `i + k − 1` and keep `best = max(best, nums[j])`.
Append `best` to the result.
Return the result.
@@ .whyWorks
Each window's maximum is found by looking at every element in that window — nothing is skipped, so it's the true maximum. We do it for every window start from `0` to `n − k`, so every window gets its answer, in order.
@@ .dryRun
`nums = [1, 3, -1, -3, 5, 3, 6, 7]`, `k = 3`

| i | window | max |
|---|---|---|
| 0 | [1, 3, -1] | 3 |
| 1 | [3, -1, -3] | 3 |
| 2 | [-1, -3, 5] | 5 |
| 3 | [-3, 5, 3] | 5 |
| 4 | [5, 3, 6] | 6 |
| 5 | [3, 6, 7] | 7 |

Result: `[3, 3, 5, 5, 6, 7]`. Each window shares 2 of its 3 numbers with the previous one — and we re-read them anyway.
@@ .visual
{"array":[1,3,-1,-3,5,3,6,7],"caption":"nums = [1, 3, -1, -3, 5, 3, 6, 7], k = 3","steps":[
 {"hl":[0,1,2],"ptr":{"i":0},"note":"Window [1, 3, -1]: scan all 3 → max 3.","state":"result = [3]"},
 {"hl":[1,2,3],"ptr":{"i":1},"note":"Window [3, -1, -3]: scan all 3 again — 3 and -1 were just read → max 3.","state":"result = [3, 3]"},
 {"hl":[2,3,4],"ptr":{"i":2},"note":"Window [-1, -3, 5] → max 5.","state":"result = [3, 3, 5]"},
 {"hl":[3,4,5],"ptr":{"i":3},"note":"Window [-3, 5, 3] → max 5.","state":"result = [3, 3, 5, 5]"},
 {"hl":[5,6,7],"ptr":{"i":5},"note":"…and so on to the last window [3, 6, 7] → 7. Every window costs k reads.","state":"result = [3, 3, 5, 5, 6, 7]"}
]}
@@ .time
O(n · k)
@@ .space
O(1)
@@ .complexity
- `n − k + 1` windows, each scanned in `k` steps → `(n − k + 1) · k` → **O(n · k)**.
- The worst case is around `k = n/2`: `(n/2 + 1) · n/2 ≈ n²/4`. For `n = 10⁵` that's about **2.5·10⁹** steps.

Apart from the output, just a couple of variables → **O(1)** extra space.
@@ .bottleneck
Consecutive windows overlap in `k − 1` elements, but we throw away everything we learned and rescan.

The obvious fix for sums — add the entering element, subtract the leaving one — **doesn't work for max**. If the leaving element *was* the max, we have no idea what the new max is without looking again. We need a structure that remembers the **runner-up** values.
@@ .improve
Keep the window's values in a **max-heap**, so the largest is always on top. When an element leaves the window, don't search for it in the heap — store `(value, index)` pairs and simply **ignore the top if its index is outside the window** (lazy deletion).
@@ .code
```go
// maxSlidingWindow scans every window of size k for its maximum.
func maxSlidingWindow(nums []int, k int) []int {
    res := []int{}
    for i := 0; i+k <= len(nums); i++ {
        best := nums[i]
        for j := i; j < i+k; j++ { // read the whole window again
            best = max(best, nums[j])
        }
        res = append(res, best)
    }
    return res
}
```
```python
def maxSlidingWindow(nums, k):
    res = []
    for i in range(len(nums) - k + 1):
        res.append(max(nums[i:i + k]))     # read the whole window again
    return res
```
```java
class Solution {
    public int[] maxSlidingWindow(int[] nums, int k) {
        int n = nums.length;
        int[] res = new int[n - k + 1];
        for (int i = 0; i + k <= n; i++) {
            int best = nums[i];
            for (int j = i; j < i + k; j++) best = Math.max(best, nums[j]);   // rescan the window
            res[i] = best;
        }
        return res;
    }
}
```
```cpp
#include <algorithm>
#include <vector>
using namespace std;

class Solution {
public:
    vector<int> maxSlidingWindow(vector<int>& nums, int k) {
        vector<int> res;
        for (int i = 0; i + k <= (int)nums.size(); ++i) {
            int best = nums[i];
            for (int j = i; j < i + k; ++j) best = max(best, nums[j]);   // rescan the window
            res.push_back(best);
        }
        return res;
    }
};
```

@@ approach better
@@ .title
Max-heap with lazy deletion
@@ .summary
Heap of (value, index); discard stale tops
@@ .goal
Stop rescanning each window: keep every value in a structure that always knows the current maximum — including the **runner-up** when the max leaves.
@@ .intuition
**What was wasteful?** Each window was rescanned in full. What we need is a structure that hands us the largest value instantly and keeps the others ranked behind it. That's a **max-heap**.

**The problem:** heaps can't cheaply delete an arbitrary element, and the element leaving the window could be anywhere inside the heap.

**The trick — lazy deletion:** don't delete it now. Store `(value, index)` pairs. When we need the max, look at the top: if its index is **outside** the window (`index ≤ i − k`), it's stale — pop it and look again. Stale elements buried deep in the heap don't matter until they reach the top, so we only remove them when they'd actually cause a wrong answer.
@@ .steps
Create an empty max-heap of `(value, index)` pairs.
For each index `i`: push `(nums[i], i)`.
Once the first window is complete (`i ≥ k − 1`):
While the top's index is `≤ i − k` (it slid out of the window), pop it.
The top is now inside the window — append its value to the result.
@@ .whyWorks
At step `i`, the heap contains every element with index `≤ i` that hasn't been popped. Everything we ever popped was outside the window, so **every element of the current window `[i − k + 1, i]` is in the heap**. After discarding stale tops, the top is inside the window, and it is the largest value left in the heap. Every window element is in the heap, so none of them is bigger than the top. So the top is the window maximum.

Popping stale entries is always safe: once an index leaves the window it can never come back, because the window only moves right.
@@ .dryRun
`nums = [1, 3, 1, 2, 0, 5]`, `k = 3` — heap listed largest first as `(value, index)`:

| i | push | window | stale tops popped | heap after | output |
|---|---|---|---|---|---|
| 0 | (1, 0) | — | — | (1,0) | — |
| 1 | (3, 1) | — | — | (3,1) (1,0) | — |
| 2 | (1, 2) | [0..2] | — | (3,1) (1,2) (1,0) | 3 |
| 3 | (2, 3) | [1..3] | — (index 1 ≥ 1, still inside) | (3,1) (2,3) (1,2) (1,0) | 3 |
| 4 | (0, 4) | [2..4] | **(3,1)** — index 1 ≤ 4 − 3 | (2,3) (1,2) (1,0) (0,4) | 2 |
| 5 | (5, 5) | [3..5] | — | (5,5) (2,3) (1,2) (1,0) (0,4) | 5 |

Result: `[3, 3, 2, 5]`. Notice `(1, 0)` left the window at `i = 3` but is still in the heap at the end — it never reached the top, so it never mattered. That's lazy deletion: correct, but the heap can hold up to `n` entries.
@@ .visual
{"array":[1,3,1,2,0,5],"caption":"nums = [1, 3, 1, 2, 0, 5], k = 3 — heap shown largest first as (value, index)","steps":[
 {"hl":[0,1,2],"ptr":{"i":2},"note":"Push (1,0), (3,1), (1,2). First window complete. Top (3,1) is inside → max 3.","state":"heap = (3,1) (1,2) (1,0)   out = [3]"},
 {"hl":[1,2,3],"dim":[0],"ptr":{"i":3},"note":"Push (2,3). Top (3,1): index 1 is still inside [1..3] → max 3. (1,0) is stale but buried — ignore it.","state":"heap = (3,1) (2,3) (1,2) (1,0)   out = [3, 3]"},
 {"hl":[2,3,4],"dim":[0,1],"ptr":{"i":4},"note":"Push (0,4). Top (3,1): index 1 ≤ 4 − 3 → stale, pop it. New top (2,3) is inside → max 2.","state":"heap = (2,3) (1,2) (1,0) (0,4)   out = [3, 3, 2]"},
 {"hl":[3,4,5],"dim":[0,1,2],"ptr":{"i":5},"note":"Push (5,5). Top (5,5) is inside → max 5. Stale (1,0) is still sitting in the heap — harmless, but it takes memory.","state":"heap = (5,5) (2,3) (1,2) (1,0) (0,4)   out = [3, 3, 2, 5]"}
]}
@@ .time
O(n log n)
@@ .space
O(n)
@@ .complexity
- Each element is **pushed once** — O(log n) each → O(n log n).
- Each element is **popped at most once** (as a stale top) — O(log n) each → O(n log n) in total, even though one step may pop several.
- Reading the top is O(1).
- Total: **O(n log n)**. For `n = 10⁵`, about 1.7·10⁶ heap steps versus 2.5·10⁹ for brute force.

Space: stale entries are only removed when they reach the top, so the heap can grow to **O(n)** — e.g. on an increasing array the newest element is always on top and nothing below it is ever popped.
@@ .tradeoffs
- **Massively faster** than O(n · k) and easy to reason about.
- **Memory grows to O(n)**, not O(k), because stale entries linger.
- Pays a `log n` factor per element for keeping *all* elements ordered, even ones that can never be the maximum again.
@@ .bottleneck
The heap keeps elements that are **already hopeless**. In `[.., 3, 5]`, the 3 can never be a window max again: the 5 came later, so it stays in the window at least as long as 3 does, and it's bigger. Yet the heap keeps 3 around and pays `log n` to keep it ordered.
@@ .improve
Throw hopeless elements away **immediately**. When a new value arrives, every older value that is `≤` it is dead forever — remove them. What's left is a **decreasing** sequence of indices: the front is the window max, and both ends can be trimmed in O(1) with a **deque**.
@@ .code
```go
import "container/heap"

// item is a (value, index) pair; maxHeap orders by value (largest first).
type item struct{ val, idx int }
type maxHeap []item

func (h maxHeap) Len() int            { return len(h) }
func (h maxHeap) Less(a, b int) bool  { return h[a].val > h[b].val }
func (h maxHeap) Swap(a, b int)       { h[a], h[b] = h[b], h[a] }
func (h *maxHeap) Push(x interface{}) { *h = append(*h, x.(item)) }
func (h *maxHeap) Pop() interface{} {
    old := *h
    x := old[len(old)-1]
    *h = old[:len(old)-1]
    return x
}

// maxSlidingWindow keeps all values in a max-heap and lazily discards stale tops.
func maxSlidingWindow(nums []int, k int) []int {
    h := &maxHeap{}
    res := []int{}
    for i, v := range nums {
        heap.Push(h, item{v, i})
        if i >= k-1 {
            for (*h)[0].idx <= i-k { // top slid out of the window: discard it now
                heap.Pop(h)
            }
            res = append(res, (*h)[0].val)
        }
    }
    return res
}
```
```python
import heapq

def maxSlidingWindow(nums, k):
    heap = []                              # (-value, index): heapq is a min-heap
    res = []
    for i, v in enumerate(nums):
        heapq.heappush(heap, (-v, i))
        if i >= k - 1:
            while heap[0][1] <= i - k:     # top slid out of the window: discard it now
                heapq.heappop(heap)
            res.append(-heap[0][0])
    return res
```
```java
import java.util.*;

class Solution {
    public int[] maxSlidingWindow(int[] nums, int k) {
        int n = nums.length;
        int[] res = new int[n - k + 1];
        // (value, index) pairs, largest value first
        PriorityQueue<int[]> heap = new PriorityQueue<>((a, b) -> Integer.compare(b[0], a[0]));
        for (int i = 0; i < n; i++) {
            heap.offer(new int[] {nums[i], i});
            if (i >= k - 1) {
                while (heap.peek()[1] <= i - k) heap.poll();   // stale top: discard it now
                res[i - k + 1] = heap.peek()[0];
            }
        }
        return res;
    }
}
```
```cpp
#include <queue>
#include <vector>
using namespace std;

class Solution {
public:
    vector<int> maxSlidingWindow(vector<int>& nums, int k) {
        priority_queue<pair<int, int>> heap;              // (value, index), largest value on top
        vector<int> res;
        for (int i = 0; i < (int)nums.size(); ++i) {
            heap.push({nums[i], i});
            if (i >= k - 1) {
                while (heap.top().second <= i - k) heap.pop();   // stale top: discard it now
                res.push_back(heap.top().first);
            }
        }
        return res;
    }
};
```

@@ approach optimal
@@ .title
Monotonic deque of indices
@@ .summary
Decreasing deque; front is the window max
@@ .goal
Get every window's max in **O(1) amortized** per step by keeping only the elements that could still become a maximum.
@@ .insight
**A newer, bigger element makes older, smaller ones useless forever.** If `j < i` and `nums[j] ≤ nums[i]`, then every future window that contains `j` also contains `i` (the window moves right, and `i` is to the right of `j`), and `i` is at least as big. So `j` can never be the answer again — delete it. After these deletions, the survivors have **decreasing values from front to back**, which makes the front the maximum.
@@ .intuition
Think of a line of candidates for "tallest in the room", where people enter at the back and leave from the front when their time is up.

When a new person walks in, everyone at the back of the line who is **no taller** than them gives up and leaves — they'll leave the room earlier than the newcomer and can never be the tallest while the newcomer is present. Then the newcomer joins the back.

So the line is always **tallest at the front, shortest at the back**. The tallest person in the room is simply the one at the front — unless their time is up, in which case they leave from the front.

In code the line is a **deque of indices**:
1. **Expire the front:** if the front index is `≤ i − k`, it's outside the window → pop it from the front.
2. **Remove the hopeless:** while the back's value is `≤ nums[i]` → pop it from the back.
3. **Join:** push `i` at the back.
4. **Answer:** once the first window is full (`i ≥ k − 1`), the max is `nums[front]`.

**Why indices, not values?** We need the index to know when an element has left the window.
@@ .steps
Create an empty deque of indices.
For each index `i` with value `v = nums[i]`:
If the front index is `≤ i − k`, pop it from the front (it left the window).
While the deque isn't empty and `nums[back] ≤ v`, pop from the back (it can never win again).
Push `i` at the back.
If `i ≥ k − 1`, append `nums[front]` to the result.
@@ .whyWorks
**Invariant:** after step `i`, the deque holds indices inside the window `[i − k + 1, i]`, in increasing index order, with **strictly decreasing values** — and it contains every index of the window that is **not** beaten by a later index with a bigger-or-equal value.

- **The window maximum is never removed by rule 2.** Rule 2 only removes `j` when a later `i` with `nums[i] ≥ nums[j]` arrives; `i` stays in the window at least as long as `j`, so the max (or an equal, later copy) is still present.
- **Expiry is handled.** Indices enter in increasing order, so the oldest is at the front. Each step the window moves by one, so at most one index expires — and it can only be the front.
- **The front is the max.** Values decrease from front to back, and the true window max is in the deque, so it must be at the front.
@@ .dryRun
`nums = [1, 3, -1, -3, 5, 3, 6, 7]`, `k = 3` — deque shown as `index(value)`, front → back:

| i | v | expire front? | popped from back (≤ v) | deque after push | output |
|---|---|---|---|---|---|
| 0 | 1 | — | — | `0(1)` | — |
| 1 | 3 | — | 0(1) | `1(3)` | — |
| 2 | -1 | — | — | `1(3) 2(-1)` | **3** |
| 3 | -3 | front 1 > 0, keep | — | `1(3) 2(-1) 3(-3)` | **3** |
| 4 | 5 | front 1 ≤ 1 → **pop 1(3)** | 3(-3), 2(-1) | `4(5)` | **5** |
| 5 | 3 | front 4 > 2, keep | — | `4(5) 5(3)` | **5** |
| 6 | 6 | front 4 > 3, keep | 5(3), 4(5) | `6(6)` | **6** |
| 7 | 7 | front 6 > 4, keep | 6(6) | `7(7)` | **7** |

Result: `[3, 3, 5, 5, 6, 7]`. 8 pushes and 7 pops in total — never more than 2 operations per element on average.
@@ .visual
{"array":[1,3,-1,-3,5,3,6,7],"caption":"nums = [1, 3, -1, -3, 5, 3, 6, 7], k = 3 — deque shows index(value), front → back","steps":[
 {"hl":[0],"ptr":{"i":0},"note":"i = 0 (1): deque empty → push 0.","state":"deque = [0(1)]"},
 {"hl":[1],"dim":[0],"ptr":{"i":1},"note":"i = 1 (3): back 1 ≤ 3 → 1 can never win again, pop it. Push 1.","state":"deque = [1(3)]"},
 {"hl":[1,2],"ptr":{"i":2},"note":"i = 2 (-1): -1 < 3, just push. First window [0..2] is full → max = nums[front] = 3.","state":"deque = [1(3), 2(-1)]   out = [3]"},
 {"hl":[1,2,3],"ptr":{"i":3},"note":"i = 3 (-3): front 1 still inside [1..3]. Push 3. Max = 3.","state":"deque = [1(3), 2(-1), 3(-3)]   out = [3, 3]"},
 {"hl":[4],"dim":[1,2,3],"ptr":{"i":4},"note":"i = 4 (5): front 1 ≤ 4 − 3 → expired, pop front. Then -3 and -1 ≤ 5 → pop from back. Push 4. Max = 5.","state":"deque = [4(5)]   out = [3, 3, 5]"},
 {"hl":[4,5],"ptr":{"i":5},"note":"i = 5 (3): 3 < 5 → push; it could win once 5 leaves. Max = 5.","state":"deque = [4(5), 5(3)]   out = [3, 3, 5, 5]"},
 {"hl":[6],"dim":[4,5],"ptr":{"i":6},"note":"i = 6 (6): pop 3 and 5 from the back (both ≤ 6). Push 6. Max = 6.","state":"deque = [6(6)]   out = [3, 3, 5, 5, 6]"},
 {"ok":[7],"dim":[6],"ptr":{"i":7},"note":"i = 7 (7): pop 6 (≤ 7), push 7. Max = 7. Done.","state":"deque = [7(7)]   out = [3, 3, 5, 5, 6, 7]"}
]}
@@ .time
O(n)
@@ .space
O(k)
@@ .complexity
The `while` loop can pop several indices in one step (at `i = 4` it popped two from the back), so it *looks* like O(n · k). Count per **index** instead:
- Every index is **pushed exactly once**.
- Every index is **popped at most once** — either from the back (beaten) or from the front (expired), never both.

So there are at most `2n` deque operations in total → **O(n)**, amortized O(1) per element. For `n = 10⁵`, at most 2·10⁵ operations — and it doesn't depend on `k` at all.

Space: the deque only holds indices inside the current window → at most **k** entries → **O(k)** (plus the `n − k + 1` outputs).
@@ .bottleneck
- Nothing asymptotic is left: every element has to be read at least once, so O(n) is optimal.
- The deque is specific to **max/min** over a window. For other window statistics (median, k-th largest) you need heaps or ordered sets.
- Getting `≤` vs `<` wrong in the back-pop only changes how many equal values are kept; but forgetting to **expire the front** gives wrong answers.
@@ .edgeCases
**k = 1**: every window is a single element → the output equals the input (`[1, -1]` → `[1, -1]`).
**k = n**: one window → a single number, the overall max.
**Duplicates** (`[7, 7, 7]`): popping on `≤` keeps only the newest 7; the answer is unaffected.
**Decreasing input** (`[7, 2, 4]` with k = 2 → `[7, 4]`): nothing is beaten, so the front must expire — the expiry check is essential here.
**Negative numbers**: comparisons work for any sign; don't initialise a max with 0.
**Storing values instead of indices**: you can't tell when the front left the window — store indices.
@@ .code
```go
// maxSlidingWindow keeps a deque of indices whose values decrease front -> back.
func maxSlidingWindow(nums []int, k int) []int {
    dq := []int{} // indices; front = dq[0]
    res := []int{}
    for i, v := range nums {
        if len(dq) > 0 && dq[0] <= i-k { // front slid out of the window
            dq = dq[1:]
        }
        for len(dq) > 0 && nums[dq[len(dq)-1]] <= v { // beaten by a newer, bigger value
            dq = dq[:len(dq)-1]
        }
        dq = append(dq, i)
        if i >= k-1 {
            res = append(res, nums[dq[0]]) // front is the window maximum
        }
    }
    return res
}
```
```python
from collections import deque

def maxSlidingWindow(nums, k):
    dq = deque()                           # indices; values decrease front -> back
    res = []
    for i, v in enumerate(nums):
        if dq and dq[0] <= i - k:          # front slid out of the window
            dq.popleft()
        while dq and nums[dq[-1]] <= v:    # beaten by a newer, bigger value: useless forever
            dq.pop()
        dq.append(i)
        if i >= k - 1:
            res.append(nums[dq[0]])        # front is the window maximum
    return res
```
```java
import java.util.*;

class Solution {
    public int[] maxSlidingWindow(int[] nums, int k) {
        int n = nums.length;
        int[] res = new int[n - k + 1];
        Deque<Integer> dq = new ArrayDeque<>();      // indices; values decrease front -> back
        for (int i = 0; i < n; i++) {
            if (!dq.isEmpty() && dq.peekFirst() <= i - k) dq.pollFirst();       // expired front
            while (!dq.isEmpty() && nums[dq.peekLast()] <= nums[i]) dq.pollLast();   // beaten
            dq.offerLast(i);
            if (i >= k - 1) res[i - k + 1] = nums[dq.peekFirst()];             // front = max
        }
        return res;
    }
}
```
```cpp
#include <deque>
#include <vector>
using namespace std;

class Solution {
public:
    vector<int> maxSlidingWindow(vector<int>& nums, int k) {
        deque<int> dq;                               // indices; values decrease front -> back
        vector<int> res;
        for (int i = 0; i < (int)nums.size(); ++i) {
            if (!dq.empty() && dq.front() <= i - k) dq.pop_front();           // expired front
            while (!dq.empty() && nums[dq.back()] <= nums[i]) dq.pop_back();   // beaten
            dq.push_back(i);
            if (i >= k - 1) res.push_back(nums[dq.front()]);                  // front = max
        }
        return res;
    }
};
```

@@ harness
```python post
tests = [([1, 3, -1, -3, 5, 3, 6, 7], 3), ([1], 1), ([1, -1], 1), ([9, 11], 2), ([4, -2], 2),
         ([7, 2, 4], 2), ([1, 3, 1, 2, 0, 5], 3), ([7, 7, 7], 2)]
for nums, k in tests:
    print(*maxSlidingWindow(list(nums), k))
```
```go post
import (
    "fmt"
    "strings"
)

func main() {
    tests := []struct {
        nums []int
        k    int
    }{
        {[]int{1, 3, -1, -3, 5, 3, 6, 7}, 3}, {[]int{1}, 1}, {[]int{1, -1}, 1}, {[]int{9, 11}, 2},
        {[]int{4, -2}, 2}, {[]int{7, 2, 4}, 2}, {[]int{1, 3, 1, 2, 0, 5}, 3}, {[]int{7, 7, 7}, 2},
    }
    for _, t := range tests {
        r := maxSlidingWindow(append([]int(nil), t.nums...), t.k)
        fmt.Println(strings.Trim(fmt.Sprint(r), "[]"))
    }
}
```
```java post
public class Main {
    public static void main(String[] args) {
        int[][] nums = {{1, 3, -1, -3, 5, 3, 6, 7}, {1}, {1, -1}, {9, 11}, {4, -2}, {7, 2, 4}, {1, 3, 1, 2, 0, 5}, {7, 7, 7}};
        int[] ks = {3, 1, 1, 2, 2, 2, 3, 2};
        for (int t = 0; t < nums.length; t++) {
            int[] r = new Solution().maxSlidingWindow(nums[t].clone(), ks[t]);
            StringBuilder sb = new StringBuilder();
            for (int i = 0; i < r.length; i++) {
                if (i > 0) sb.append(" ");
                sb.append(r[i]);
            }
            System.out.println(sb);
        }
    }
}
```
```cpp post
#include <iostream>

int main() {
    vector<vector<int>> nums = {{1, 3, -1, -3, 5, 3, 6, 7}, {1}, {1, -1}, {9, 11}, {4, -2}, {7, 2, 4}, {1, 3, 1, 2, 0, 5}, {7, 7, 7}};
    vector<int> ks = {3, 1, 1, 2, 2, 2, 3, 2};
    for (size_t t = 0; t < nums.size(); ++t) {
        vector<int> copy = nums[t];
        vector<int> r = Solution().maxSlidingWindow(copy, ks[t]);
        for (size_t i = 0; i < r.size(); ++i) cout << (i ? " " : "") << r[i];
        cout << "\n";
    }
}
```

@@ expected
3 3 5 5 6 7
1
1 -1
11
4
7 4
3 3 2 5
7 7
