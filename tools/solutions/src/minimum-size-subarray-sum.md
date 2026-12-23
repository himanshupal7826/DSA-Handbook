@@ meta
id: minimum-size-subarray-sum
title: Minimum Size Subarray Sum
leetcode: 209
difficulty: Medium
pattern: 16-shortest-window
related: 14-variable-window, 03-prefix-sum, 23-lower-bound, 19-subarray-sum-window

@@ statement
Given an array of **positive** integers `nums` and a positive integer `target`, return the **minimal length** of a contiguous subarray whose sum is **greater than or equal to** `target`.

If no such subarray exists, return `0`.

@@ examples
**Example 1**
```text
Input:  target = 7, nums = [2, 3, 1, 2, 4, 3]
Output: 2
Why:    [4, 3] sums to 7 and no single element reaches 7
```

**Example 2**
```text
Input:  target = 4, nums = [1, 4, 4]
Output: 1
Why:    [4] alone is enough
```

**Example 3**
```text
Input:  target = 11, nums = [1, 1, 1, 1, 1, 1, 1, 1]
Output: 0
Why:    the whole array sums to 8 < 11
```

@@ constraints
- `1 <= target <= 10^9`
- `1 <= nums.length <= 10^5`
- `1 <= nums[i] <= 10^4` (every value is **positive**)

@@ recognition
This is the **Shortest Window** pattern. We want the *shortest* contiguous stretch that is "good enough" (sum ≥ `target`).

The word **positive** is what makes a sliding window work:
- Growing the window (moving `right`) can only **increase** the sum.
- Shrinking it (moving `left`) can only **decrease** the sum.

So once a window is good enough, we squeeze it from the left as far as it stays good — that's the shortest good window ending at `right`. Neither pointer ever needs to move backward.

@@ signals
- "**Minimum length** / **shortest** contiguous subarray" whose sum is **at least** `target`.
- All values are **positive** — sums grow monotonically with the window.
- `n` up to `10^5`: O(n²) = 5·10⁹ is too slow; O(n log n) or O(n) is expected.
- "Return 0 if none exists" — remember the not-found case.

@@ recognize
Ask yourself: **"Am I looking for the shortest contiguous stretch that meets a threshold, and does adding an element only ever make it *more* likely to qualify?"** If yes: expand `right` until the window qualifies, then shrink `left` while it still qualifies, recording the length each time.

Disguised look-alikes:
- *Minimum Window Substring* (LeetCode 76) — "good enough" means "contains every character of `t`"; same expand/shrink loop with counts.
- *Shortest subarray to cover a quota* (e.g. "fewest consecutive days to earn X") — same as this problem with a story.
- *Shortest Subarray with Sum at Least K* (LeetCode 862) — the same question but with **negative** numbers: the window breaks, and you need prefix sums + a monotonic deque.

@@ interview
**You (clarify):** "Are all numbers positive? Is it 'at least' or 'exactly' target? What if no subarray works?" — *All positive, at least, return 0.*

**You (brute force first):** "For each start, extend to the right with a running sum until it reaches the target — then stop, because longer is worse. O(n²): about 5·10⁹ steps at `n = 10⁵`. Too slow."

**You (first fix):** "Since everything is positive, prefix sums are **strictly increasing**. For each start `i`, I need the first `j` with `prefix[j] ≥ prefix[i] + target` — a binary search. O(n log n)."

**Interviewer:** "Can you do it in linear time?"

**You (the idea):** "When start `i` finds its end `j`, the next start `i + 1` can't end before `j` — its sum is smaller. So the end never moves left. That's a sliding window: add `nums[right]`; while the sum is at least target, record the length and remove `nums[left]`. Each index enters once and leaves once."

**You (complexity):** "O(n) time — `right` moves n times and `left` moves at most n times in total. O(1) space."

**You (test):** "`target = 7`, `[2, 3, 1, 2, 4, 3]`: window grows to `[2,3,1,2]` = 8 → length 4, shrink to 6. Add 4 → 10 → length 4, shrink to 7 → length 3, shrink to 6. Add 3 → 9 → length 3, shrink to 7 → length 2 (`[4, 3]`), shrink to 3. Answer 2. ✓"

@@ approach brute
@@ .title
Every start, extend until the sum is enough
@@ .summary
Each start: running sum until ≥ target
@@ .goal
Find the shortest stretch with sum ≥ `target`. First, get a correct answer by trying every start.
@@ .intuition
Pick a start `i`. Walk to the right, adding numbers to a running sum. The moment the sum reaches `target`, you've found the shortest good subarray **starting at `i`** — going further only makes it longer, so stop there.

Do this for every start and keep the smallest length you see. If no start ever reaches `target`, the answer is 0.

(We already use a running sum instead of re-adding each subarray — re-adding would be O(n³) for no reason.)
@@ .steps
Set `best = ∞`.
For each start `i` from `0` to `n − 1`: set `sum = 0`.
For `j` from `i` to `n − 1`: `sum += nums[j]`.
If `sum >= target`: set `best = min(best, j − i + 1)` and **break** (longer is never better).
Return `best`, or `0` if it is still `∞`.
@@ .whyWorks
Every valid subarray `nums[i..j]` has some start `i`. For that start, the loop reaches the **first** `j` where the running sum hits `target` — and since all values are positive, any later `j` gives a longer subarray. So for every start we measure its shortest valid subarray, and the minimum over all starts is the answer.
@@ .dryRun
`target = 7`, `nums = [2, 3, 1, 2, 4, 3]`

| i | running sums (j = i, i+1, …) | first ≥ 7 at j | length | best |
|---|---|---|---|---|
| 0 | 2, 5, 6, **8** | 3 | 4 | 4 |
| 1 | 3, 4, 6, **10** | 4 | 4 | 4 |
| 2 | 1, 3, **7** | 4 | 3 | 3 |
| 3 | 2, 6, **9** | 5 | 3 | 3 |
| 4 | 4, **7** | 5 | **2** | **2** |
| 5 | 3 | never | — | 2 |

Answer **2**. Notice `i = 1` re-added `3, 1, 2`, which `i = 0` had just added.
@@ .visual
{"array":[2,3,1,2,4,3],"caption":"target = 7, nums = [2, 3, 1, 2, 4, 3]","steps":[
 {"hl":[0,1,2,3],"ptr":{"i":0,"j":3},"note":"Start 0: sums 2, 5, 6, 8. 8 ≥ 7 at j = 3 → length 4. Stop.","state":"best = 4"},
 {"hl":[1,2,3,4],"dim":[0],"ptr":{"i":1,"j":4},"note":"Start 1: re-add 3, 1, 2, then 4 → 10 ≥ 7 → length 4.","state":"best = 4"},
 {"hl":[2,3,4],"dim":[0,1],"ptr":{"i":2,"j":4},"note":"Start 2: 1, 3, 7 → length 3.","state":"best = 3"},
 {"hl":[3,4,5],"dim":[0,1,2],"ptr":{"i":3,"j":5},"note":"Start 3: 2, 6, 9 → length 3.","state":"best = 3"},
 {"hl":[4,5],"dim":[0,1,2,3],"ptr":{"i":4,"j":5},"note":"Start 4: 4, 7 → length 2 — new best. Start 5 (just 3) never reaches 7.","state":"best = 2"},
 {"ok":[4,5],"dim":[0,1,2,3],"note":"Answer 2: [4, 3].","state":"answer = 2"}
]}
@@ .time
O(n²)
@@ .space
O(1)
@@ .complexity
For each of the `n` starts, the inner loop can run up to `n − i` steps (e.g. when `target` is larger than the whole array's sum, nothing ever breaks early) → `n(n + 1) / 2` steps → **O(n²)**. A few variables → **O(1)** space.
@@ .bottleneck
At `n = 10⁵` that's up to **5·10⁹** additions.

The waste: for each start we **search linearly** for the first end where the sum reaches `target`. But sums of positive numbers only grow as `j` moves right — so "find the first `j` where the sum crosses a threshold" is a search over a **sorted** sequence, and we're doing it one step at a time.
@@ .improve
Precompute **prefix sums**: `prefix[0] = 0`, `prefix[j] = nums[0] + … + nums[j − 1]`. Then `sum(i..j−1) = prefix[j] − prefix[i]`. Because all numbers are positive, `prefix` is **strictly increasing** — so "first `j` with `prefix[j] ≥ prefix[i] + target`" is a **binary search**, O(log n) instead of O(n).
@@ .code
```go
// minSubArrayLen extends each start with a running sum until it reaches target.
func minSubArrayLen(target int, nums []int) int {
    n := len(nums)
    best := n + 1 // "infinity": no subarray is longer than n
    for i := 0; i < n; i++ {
        sum := 0
        for j := i; j < n; j++ {
            sum += nums[j]
            if sum >= target {
                if j-i+1 < best {
                    best = j - i + 1
                }
                break // longer subarrays from this start can't be shorter
            }
        }
    }
    if best == n+1 {
        return 0
    }
    return best
}
```
```python
def minSubArrayLen(target, nums):
    n = len(nums)
    best = n + 1                           # "infinity"
    for i in range(n):
        total = 0
        for j in range(i, n):
            total += nums[j]
            if total >= target:
                best = min(best, j - i + 1)
                break                      # longer can't be shorter
    return 0 if best == n + 1 else best
```
```java
class Solution {
    public int minSubArrayLen(int target, int[] nums) {
        int n = nums.length, best = n + 1;          // n + 1 = "infinity"
        for (int i = 0; i < n; i++) {
            int sum = 0;                             // at most 1e9 + 1e4: fits in int
            for (int j = i; j < n; j++) {
                sum += nums[j];
                if (sum >= target) {
                    best = Math.min(best, j - i + 1);
                    break;                           // longer can't be shorter
                }
            }
        }
        return best == n + 1 ? 0 : best;
    }
}
```
```cpp
#include <algorithm>
#include <vector>
using namespace std;

class Solution {
public:
    int minSubArrayLen(int target, vector<int>& nums) {
        int n = nums.size(), best = n + 1;           // n + 1 = "infinity"
        for (int i = 0; i < n; ++i) {
            int sum = 0;                             // at most 1e9 + 1e4: fits in int
            for (int j = i; j < n; ++j) {
                sum += nums[j];
                if (sum >= target) {
                    best = min(best, j - i + 1);
                    break;                           // longer can't be shorter
                }
            }
        }
        return best == n + 1 ? 0 : best;
    }
};
```

@@ approach better
@@ .title
Prefix sums + binary search
@@ .summary
Prefix increasing; binary-search each end
@@ .goal
For each start, find its first good end in **O(log n)** instead of walking to it.
@@ .intuition
**What was wasteful?** For each start `i`, we walked right one step at a time until the sum crossed `target`.

**The fix:** build `prefix` once. The sum of `nums[i..j−1]` is `prefix[j] − prefix[i]`, so the condition "sum ≥ target" becomes:

`prefix[j] ≥ prefix[i] + target`

Because every number is **positive**, `prefix` only goes up: `0, 2, 5, 6, 8, 12, 15`. Finding the first entry that is at least some value in an increasing list is exactly **lower bound** — a binary search. The length of that subarray is `j − i`.
@@ .steps
Build `prefix` of size `n + 1`: `prefix[0] = 0`, `prefix[k + 1] = prefix[k] + nums[k]`.
Set `best = ∞`.
For each start `i` from `0` to `n − 1`: binary-search the smallest `j` with `prefix[j] >= prefix[i] + target`.
If such a `j` exists (`j <= n`), set `best = min(best, j − i)`.
Return `best`, or `0` if it is still `∞`.
@@ .whyWorks
`prefix[j] − prefix[i]` is exactly the sum of `nums[i..j−1]`. Since all values are positive, `prefix` is strictly increasing, so the set of `j` with `prefix[j] ≥ prefix[i] + target` is a suffix of the array — lower bound finds its first element, which gives the **shortest** valid subarray starting at `i`. (It is automatically `> i`, because `prefix[i] + target > prefix[i]`.) Minimising over all starts gives the answer — the same values brute force found, just located faster.
@@ .dryRun
`target = 7`, `nums = [2, 3, 1, 2, 4, 3]`

`prefix = [0, 2, 5, 6, 8, 12, 15]` (indices 0–6)

| i | prefix[i] | need ≥ prefix[i] + 7 | first j (lower bound) | prefix[j] | length j − i | best |
|---|---|---|---|---|---|---|
| 0 | 0 | 7 | 4 | 8 | 4 | 4 |
| 1 | 2 | 9 | 5 | 12 | 4 | 4 |
| 2 | 5 | 12 | 5 | 12 | 3 | 3 |
| 3 | 6 | 13 | 6 | 15 | 3 | 3 |
| 4 | 8 | 15 | 6 | 15 | **2** | **2** |
| 5 | 12 | 19 | none (7 > n) | — | — | 2 |

Answer **2** — the same lengths as brute force, each found with ~log₂ 7 ≈ 3 comparisons.
@@ .visual
{"array":[0,2,5,6,8,12,15],"caption":"prefix = [0, 2, 5, 6, 8, 12, 15], target = 7","steps":[
 {"hl":[0,4],"ptr":{"i":0,"j":4},"note":"Start i = 0: need prefix ≥ 0 + 7. Binary search → first is 8 at j = 4. Length 4 − 0 = 4.","state":"best = 4"},
 {"hl":[2,5],"dim":[0,1],"ptr":{"i":2,"j":5},"note":"i = 1 gives length 4. i = 2: need ≥ 5 + 7 = 12 → j = 5. Length 3.","state":"best = 3"},
 {"hl":[3,6],"dim":[0,1,2],"ptr":{"i":3,"j":6},"note":"i = 3: need ≥ 13 → 15 at j = 6. Length 3.","state":"best = 3"},
 {"hl":[4,6],"dim":[0,1,2,3],"ptr":{"i":4,"j":6},"note":"i = 4: need ≥ 15 → 15 at j = 6. Length 2 — new best (that's nums[4..5] = [4, 3]).","state":"best = 2"},
 {"hl":[5],"dim":[0,1,2,3,4],"ptr":{"i":5},"note":"i = 5: need ≥ 19 → nothing that big. No subarray starting at 5 works.","state":"best = 2"},
 {"ok":[4,6],"dim":[0,1,2,3,5],"note":"n binary searches of O(log n) each. Answer 2.","state":"answer = 2"}
]}
@@ .time
O(n log n)
@@ .space
O(n)
@@ .complexity
- Building `prefix`: **O(n)**.
- `n` binary searches over `n + 1` entries: **O(n log n)**.

Total **O(n log n)**: for `n = 10⁵` about 1.7·10⁶ steps instead of up to 5·10⁹. The `prefix` array costs **O(n)** extra space.
@@ .tradeoffs
- Huge speed-up, but needs **O(n)** extra memory for `prefix`.
- Relies on **positive** numbers — with negatives, `prefix` isn't sorted and binary search breaks.
- Each start still does its own independent search, ignoring what the previous start learned: the end for start `i + 1` is never **before** the end for start `i`.
- Prefix sums can get large: here at most `10⁵ · 10⁴ = 10⁹`, and `prefix[i] + target` up to `2·10⁹` — close to the 32-bit limit, so use 64-bit to be safe.
@@ .bottleneck
The `log n` factor and the extra array. The binary search searches **all** of `prefix` every time, but the answers move in one direction: if start `i` first becomes good at end `j`, start `i + 1` (a smaller sum, since we dropped a positive number) can't become good before `j`. We're re-searching ground we've already ruled out.
@@ .improve
Let the end pointer **carry over** from one start to the next instead of searching from scratch. Two pointers that only move forward — `right` grows the window, `left` shrinks it — is the **sliding window**. Each element is added once and removed once: O(n) time, O(1) space.
@@ .code
```go
import "sort"

// minSubArrayLen binary-searches, for each start, the first prefix big enough.
func minSubArrayLen(target int, nums []int) int {
    n := len(nums)
    prefix := make([]int, n+1) // strictly increasing because nums are positive
    for k, x := range nums {
        prefix[k+1] = prefix[k] + x
    }
    best := n + 1
    for i := 0; i < n; i++ {
        j := sort.SearchInts(prefix, prefix[i]+target) // first j with prefix[j] >= need
        if j <= n && j-i < best {
            best = j - i
        }
    }
    if best == n+1 {
        return 0
    }
    return best
}
```
```python
from bisect import bisect_left

def minSubArrayLen(target, nums):
    n = len(nums)
    prefix = [0] * (n + 1)                 # strictly increasing: nums are positive
    for k, x in enumerate(nums):
        prefix[k + 1] = prefix[k] + x
    best = n + 1
    for i in range(n):
        j = bisect_left(prefix, prefix[i] + target)   # first j with prefix[j] >= need
        if j <= n:
            best = min(best, j - i)
    return 0 if best == n + 1 else best
```
```java
class Solution {
    public int minSubArrayLen(int target, int[] nums) {
        int n = nums.length;
        long[] prefix = new long[n + 1];             // strictly increasing: nums > 0
        for (int k = 0; k < n; k++) prefix[k + 1] = prefix[k] + nums[k];
        int best = n + 1;
        for (int i = 0; i < n; i++) {
            long need = prefix[i] + target;
            int lo = i + 1, hi = n + 1;              // lower bound in prefix[i+1..n]
            while (lo < hi) {
                int mid = (lo + hi) >>> 1;
                if (prefix[mid] >= need) hi = mid;
                else lo = mid + 1;
            }
            if (lo <= n) best = Math.min(best, lo - i);
        }
        return best == n + 1 ? 0 : best;
    }
}
```
```cpp
#include <algorithm>
#include <vector>
using namespace std;

class Solution {
public:
    int minSubArrayLen(int target, vector<int>& nums) {
        int n = nums.size();
        vector<long long> prefix(n + 1, 0);          // strictly increasing: nums > 0
        for (int k = 0; k < n; ++k) prefix[k + 1] = prefix[k] + nums[k];
        int best = n + 1;
        for (int i = 0; i < n; ++i) {
            // first j with prefix[j] >= prefix[i] + target
            int j = lower_bound(prefix.begin(), prefix.end(), prefix[i] + target) - prefix.begin();
            if (j <= n) best = min(best, j - i);
        }
        return best == n + 1 ? 0 : best;
    }
};
```

@@ approach optimal
@@ .title
Shrinkable sliding window
@@ .summary
Grow right; shrink left while sum ≥ target
@@ .goal
Use the fact that both ends of the best window only move **forward**, so every element is added once and removed once.
@@ .insight
With positive numbers, if `nums[i..j]` is the first good window for start `i`, then start `i + 1` can't be good at any end before `j` (it's missing a positive number). So the **end never moves left** as the start moves right — one forward sweep of two pointers covers every candidate.
@@ .intuition
Think of a stretchy window sliding along the array.

- **Grow**: move `right` forward and add `nums[right]` to `sum`.
- **Shrink while it's still good**: as long as `sum ≥ target`, this window works — record its length, then try a smaller one by removing `nums[left]` and moving `left` forward.

When the window stops being good, go back to growing. Because adding a positive number only increases the sum and removing one only decreases it, the rules "grow until good, shrink while good" never need to look back.

After the shrinking loop, the window `[left, right]` is the shortest one **ending at `right`** we could ever want — and we recorded it on the way.
@@ .steps
Set `left = 0`, `sum = 0`, `best = ∞`.
For `right` from `0` to `n − 1`: `sum += nums[right]`.
While `sum >= target`: set `best = min(best, right − left + 1)`, then `sum −= nums[left]` and `left++`.
Return `best`, or `0` if it is still `∞`.
@@ .whyWorks
**Invariant:** after processing `right`, `sum = nums[left..right]` and `sum < target`; and for every start `i < left` we have already recorded the shortest good window starting at `i`.

Why: `left` only advances out of a window `[left, right]` that is good (`sum ≥ target`), and we record it right before advancing. Is that the shortest good window starting at `left`? Yes: when the previous end `right − 1` finished, its window `[left', right − 1]` was **not** good (the inner loop only stops when `sum < target`), with `left' ≤ left`. `nums[left..right−1]` is a part of that window, and dropping positive elements only lowers a sum, so it is not good either. So the first good end for start `left` is exactly `right`.

Every start that has any good window gets to be `left` at some point and is recorded with its shortest good window; starts that never get recorded (the tail) have no good window at all. So `best` is the minimum over all starts — the answer.
@@ .dryRun
`target = 7`, `nums = [2, 3, 1, 2, 4, 3]`

| right | add | sum after add | shrink loop (record → remove) | left after | best |
|---|---|---|---|---|---|
| 0 | 2 | 2 | — (2 < 7) | 0 | ∞ |
| 1 | 3 | 5 | — | 0 | ∞ |
| 2 | 1 | 6 | — | 0 | ∞ |
| 3 | 2 | 8 | `[0..3]` len **4** → −2 → sum 6 | 1 | 4 |
| 4 | 4 | 10 | `[1..4]` len 4 → −3 → sum 7; `[2..4]` len **3** → −1 → sum 6 | 3 | 3 |
| 5 | 3 | 9 | `[3..5]` len 3 → −2 → sum 7; `[4..5]` len **2** → −4 → sum 3 | 5 | **2** |

Answer **2**. `right` moved 6 times, `left` moved 5 times — 11 pointer moves in total.
@@ .visual
{"array":[2,3,1,2,4,3],"caption":"target = 7, nums = [2, 3, 1, 2, 4, 3]","steps":[
 {"hl":[0,1,2],"ptr":{"L":0,"R":2},"note":"Grow: 2, 5, 6. Still below 7, keep growing.","state":"sum = 6, best = ∞"},
 {"hl":[0,1,2,3],"ptr":{"L":0,"R":3},"note":"Add 2 → 8 ≥ 7. Record length 4, then remove nums[0] = 2 → 6. Not good any more.","state":"sum = 6, left = 1, best = 4"},
 {"hl":[1,2,3,4],"dim":[0],"ptr":{"L":1,"R":4},"note":"Add 4 → 10 ≥ 7. Record 4, remove 3 → 7, still good: record 3, remove 1 → 6.","state":"sum = 6, left = 3, best = 3"},
 {"hl":[3,4,5],"dim":[0,1,2],"ptr":{"L":3,"R":5},"note":"Add 3 → 9 ≥ 7. Record 3, remove 2 → 7, still good.","state":"sum = 7, left = 4, best = 3"},
 {"hl":[4,5],"dim":[0,1,2,3],"ptr":{"L":4,"R":5},"note":"Window [4, 3] = 7 ≥ 7 → record length 2. Remove 4 → sum 3.","state":"sum = 3, left = 5, best = 2"},
 {"ok":[4,5],"dim":[0,1,2,3],"note":"right reached the end. Every index entered once and left at most once. Answer 2.","state":"answer = 2"}
]}
@@ .time
O(n)
@@ .space
O(1)
@@ .complexity
The inner `while` loop looks scary inside the `for` loop, but count the pointer moves instead of the loops:

- `right` moves forward exactly **n** times (each index **enters** the window once).
- `left` only moves forward and never passes `right + 1`, so across the **whole run** it moves at most **n** times (each index **leaves** the window at most once).

Every unit of work is tied to one of these moves, so the total is at most `2n` → **O(n)** (amortized O(1) per element). Only `left`, `sum`, `best` → **O(1)** space.
@@ .bottleneck
- Optimal for this problem: every element must be read at least once.
- **Depends on positive values.** With negatives (LeetCode 862), shrinking a good window could make it *better*, and growing could make it worse — the window rules break. You need prefix sums + a monotonic deque there.
- If the follow-up asks for O(n log n) (e.g. many queries with different targets on the same array), the prefix + binary search version reuses one prefix array.
@@ .edgeCases
**No valid subarray** (`target = 11`, `[1, 1, 1, 1, 1, 1, 1, 1]` → 0): the shrink loop never runs; return 0 instead of ∞.
**One element is enough** (`target = 4`, `[1, 4, 4]` → 1): the shrink loop shrinks the window down to that single element.
**Whole array needed** (`target = 15`, `[1, 2, 3, 4, 5]` → 5): the first good window is the whole array.
**Sum exactly equal to target**: the condition is `>=`, so an exact hit counts (`[4, 3]` = 7).
**Shrink more than once per step** (`target = 11`, `[1, 2, 3, 4, 5]` → 3): adding 5 lets `left` move twice in one iteration.
**Overflow**: `sum` never exceeds `target + 10⁴ ≤ 1.00001·10⁹`, which fits in a 32-bit `int`.
@@ .code
```go
// minSubArrayLen grows the window on the right and shrinks it while it's still good.
func minSubArrayLen(target int, nums []int) int {
    n := len(nums)
    best, left, sum := n+1, 0, 0
    for right := 0; right < n; right++ {
        sum += nums[right] // each index enters once
        for sum >= target {
            if right-left+1 < best {
                best = right - left + 1
            }
            sum -= nums[left] // ...and leaves at most once
            left++
        }
    }
    if best == n+1 {
        return 0
    }
    return best
}
```
```python
def minSubArrayLen(target, nums):
    n = len(nums)
    best, left, total = n + 1, 0, 0
    for right in range(n):
        total += nums[right]               # each index enters once
        while total >= target:
            best = min(best, right - left + 1)
            total -= nums[left]            # ...and leaves at most once
            left += 1
    return 0 if best == n + 1 else best
```
```java
class Solution {
    public int minSubArrayLen(int target, int[] nums) {
        int n = nums.length, best = n + 1, left = 0, sum = 0;
        for (int right = 0; right < n; right++) {
            sum += nums[right];                      // each index enters once
            while (sum >= target) {
                best = Math.min(best, right - left + 1);
                sum -= nums[left++];                 // ...and leaves at most once
            }
        }
        return best == n + 1 ? 0 : best;
    }
}
```
```cpp
#include <algorithm>
#include <vector>
using namespace std;

class Solution {
public:
    int minSubArrayLen(int target, vector<int>& nums) {
        int n = nums.size(), best = n + 1, left = 0, sum = 0;
        for (int right = 0; right < n; ++right) {
            sum += nums[right];                      // each index enters once
            while (sum >= target) {
                best = min(best, right - left + 1);
                sum -= nums[left++];                 // ...and leaves at most once
            }
        }
        return best == n + 1 ? 0 : best;
    }
};
```

@@ harness
```python post
tests = [(7, [2, 3, 1, 2, 4, 3]), (4, [1, 4, 4]), (11, [1, 1, 1, 1, 1, 1, 1, 1]), (15, [1, 2, 3, 4, 5]), (11, [1, 2, 3, 4, 5]), (3, [1, 1])]
for target, nums in tests:
    print(minSubArrayLen(target, list(nums)))
```
```go post
import "fmt"

func main() {
    tests := []struct {
        target int
        nums   []int
    }{{7, []int{2, 3, 1, 2, 4, 3}}, {4, []int{1, 4, 4}}, {11, []int{1, 1, 1, 1, 1, 1, 1, 1}}, {15, []int{1, 2, 3, 4, 5}}, {11, []int{1, 2, 3, 4, 5}}, {3, []int{1, 1}}}
    for _, t := range tests {
        fmt.Println(minSubArrayLen(t.target, append([]int(nil), t.nums...)))
    }
}
```
```java post
public class Main {
    public static void main(String[] args) {
        int[] targets = {7, 4, 11, 15, 11, 3};
        int[][] nums = {{2, 3, 1, 2, 4, 3}, {1, 4, 4}, {1, 1, 1, 1, 1, 1, 1, 1}, {1, 2, 3, 4, 5}, {1, 2, 3, 4, 5}, {1, 1}};
        for (int t = 0; t < nums.length; t++) {
            System.out.println(new Solution().minSubArrayLen(targets[t], nums[t].clone()));
        }
    }
}
```
```cpp post
#include <iostream>

int main() {
    vector<int> targets = {7, 4, 11, 15, 11, 3};
    vector<vector<int>> nums = {{2, 3, 1, 2, 4, 3}, {1, 4, 4}, {1, 1, 1, 1, 1, 1, 1, 1}, {1, 2, 3, 4, 5}, {1, 2, 3, 4, 5}, {1, 1}};
    for (size_t t = 0; t < nums.size(); ++t) {
        vector<int> copy = nums[t];
        cout << Solution().minSubArrayLen(targets[t], copy) << "\n";
    }
}
```

@@ expected
2
1
0
5
3
0
