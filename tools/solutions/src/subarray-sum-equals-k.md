@@ meta
id: subarray-sum-equals-k
title: Subarray Sum Equals K
leetcode: 560
difficulty: Medium
pattern: 03-prefix-sum
related: 02-hashmap-lookup, 19-subarray-sum-window, 14-variable-window

@@ statement
Given an array of integers `nums` and an integer `k`, return the **number** of subarrays whose elements add up to exactly `k`.

A subarray is a **contiguous**, non-empty run of elements, e.g. `nums[2..4]`. The numbers can be **negative**, zero or positive.

@@ examples
**Example 1**
```text
Input:  nums = [1, 1, 1], k = 2
Output: 2
Why:    [1, 1] starting at index 0, and [1, 1] starting at index 1
```

**Example 2**
```text
Input:  nums = [1, 2, 3], k = 3
Output: 2
Why:    [1, 2] and [3]
```

**Example 3**
```text
Input:  nums = [1, -1, 0], k = 0
Output: 3
Why:    [1, -1], [0] and [1, -1, 0] — negatives and zeros make several answers overlap
```

@@ constraints
- `1 <= nums.length <= 2 * 10^4`
- `-1000 <= nums[i] <= 1000`
- `-10^7 <= k <= 10^7`

@@ recognition
This is a **Prefix Sum** problem (with a **hash map** on top). The sum of a subarray `nums[i..j]` is the difference of two running totals:

`sum(i..j) = prefix[j + 1] − prefix[i]`

So "how many subarrays end at `j` and sum to `k`?" turns into "how many **earlier** prefix sums are equal to `prefix[j + 1] − k`?" — an exact-value lookup, which a hash map of counts answers in O(1).

The **negative numbers** are the big hint that a sliding window will *not* work: adding an element can make the sum go down, so "too big → shrink" is no longer a safe rule.

@@ signals
- "Count the **subarrays** (contiguous) whose **sum equals** `k`".
- Values can be **negative** or zero — rules out a plain sliding window.
- `n` up to `2·10^4`: O(n²) is about 2·10⁸ operations — borderline; O(n) is clearly expected.
- The answer is a **count**, not one subarray — you need to count *every* matching start for each end.

@@ recognize
Ask yourself: **"Is the thing I'm measuring over a range the *difference* of two running totals?"** Sums, XORs and counts all are. If yes, rewrite "range `(i, j]` has property X" as "prefix at `j` and prefix at `i` are related by an exact equation" — then fix `j` and **look up** the matching `i`s in a hash map.

Disguised look-alikes:
- *Contiguous Array* (LeetCode 525) — map `0 → −1`, `1 → +1`; "equal 0s and 1s" becomes "subarray sum equals 0".
- *Subarray Sums Divisible by K* (LeetCode 974) — the lookup key is `prefix mod k` instead of `prefix − k`.
- *Count subarrays with XOR equal to K* — same code with `^` in place of `+`/`−`.

If all numbers were **positive**, a sliding window would also work — see *Minimum Size Subarray Sum*.

@@ interview
**You (clarify):** "Can values be negative or zero? Do you want the count of subarrays, or the subarrays themselves? Are empty subarrays allowed?" — *Negatives allowed, count only, non-empty.*

**You (brute force first):** "The most direct thing: try every start `i` and end `j`, add up `nums[i..j]`, and count it if the sum is `k`. That's three nested loops — O(n³). With `n = 2·10⁴` that's around 10¹² operations, way too slow."

**You (first fix):** "When I go from `j` to `j + 1` with the same start, I'm re-adding everything. I can keep a running sum instead: O(n²), about 2·10⁸ steps. Still slow."

**Interviewer:** "Can you use a sliding window?"

**You:** "Not here — values can be negative. With `[1, -1, 1]` and `k = 1`, the window `[1]` already hits `k`, but extending it to `[1, -1, 1]` hits `k` again. A window assumes that growing the window only increases the sum, so it would shrink too early and miss answers."

**You (the idea):** "Let `prefix` be the running total. A subarray ending here sums to `k` exactly when some earlier prefix equals `prefix − k`. If I keep a hash map counting how many times each prefix value has appeared, I can add all those matches in O(1). I seed the map with `{0: 1}` — the empty prefix — so subarrays that start at index 0 are counted."

**You (complexity):** "One pass, O(1) average per step → O(n) time. The map holds at most n + 1 distinct prefixes → O(n) space."

**You (test):** "`[1, 2, 3]`, `k = 3`: prefix 1, need −2 → 0. Prefix 3, need 0 → 1 (that's `[1, 2]`). Prefix 6, need 3 → 1 more (that's `[3]`). Total 2. ✓"

@@ approach brute
@@ .title
Try every subarray, add it up
@@ .summary
Every (i, j), re-sum nums[i..j]
@@ .goal
Count every contiguous run `nums[i..j]` whose sum is exactly `k`. First, let's just make sure we can count them correctly, without worrying about speed.
@@ .intuition
A subarray is fully described by two numbers: where it **starts** (`i`) and where it **ends** (`j`). So list every possible `(i, j)` with `i <= j`, add up the numbers in between, and count the ones that hit `k`.

That's how you'd do it on paper: start at the first number, look at `[1]`, then `[1, 2]`, then `[1, 2, 3]`… then start at the second number, and so on. Nothing clever — every subarray gets checked, so nothing can be missed.
@@ .steps
Set `count = 0`.
Loop `i` from `0` to `n − 1` — the start of the subarray.
Loop `j` from `i` to `n − 1` — the end of the subarray.
Add up `nums[i] + … + nums[j]` with a third loop.
If that sum equals `k`, increase `count`.
After all loops, return `count`.
@@ .whyWorks
Every non-empty subarray has exactly one start `i` and one end `j >= i`. The two outer loops enumerate **every** such pair exactly once, and the inner loop computes that subarray's true sum. So each subarray is tested once and counted if and only if its sum is `k`. Negative numbers don't matter — we never skip anything.
@@ .dryRun
`nums = [1, 2, 3]`, `k = 3`

| i | j | subarray | sum (inner loop) | equals 3? | count |
|---|---|---|---|---|---|
| 0 | 0 | `[1]` | 1 | no | 0 |
| 0 | 1 | `[1, 2]` | 1 + 2 = **3** | ✅ | 1 |
| 0 | 2 | `[1, 2, 3]` | 1 + 2 + 3 = 6 | no | 1 |
| 1 | 1 | `[2]` | 2 | no | 1 |
| 1 | 2 | `[2, 3]` | 2 + 3 = 5 | no | 1 |
| 2 | 2 | `[3]` | **3** | ✅ | 2 |

Answer: **2**. Notice row `(0, 2)` re-added `1 + 2`, which row `(0, 1)` had just computed.
@@ .visual
{"array":[1,2,3],"caption":"nums = [1, 2, 3], k = 3","steps":[
 {"hl":[0],"ptr":{"i":0,"j":0},"note":"Subarray [1]: add it up → 1. Not 3.","state":"count = 0"},
 {"hl":[0,1],"ptr":{"i":0,"j":1},"note":"Subarray [1, 2]: re-add from i → 1 + 2 = 3 ✓","state":"count = 1"},
 {"hl":[0,1,2],"ptr":{"i":0,"j":2},"note":"Subarray [1, 2, 3]: re-add from scratch → 6. Not 3. (We just added 1 + 2 a moment ago!)","state":"count = 1"},
 {"hl":[1],"dim":[0],"ptr":{"i":1,"j":1},"note":"New start i = 1. [2] → 2, then [2, 3] → 5. Neither is 3.","state":"count = 1"},
 {"hl":[2],"dim":[0,1],"ptr":{"i":2,"j":2},"note":"Start i = 2: [3] → 3 ✓","state":"count = 2"},
 {"ok":[2],"dim":[0,1],"note":"All n(n+1)/2 = 6 subarrays checked, each summed from scratch. Answer 2.","state":"answer = 2"}
]}
@@ .time
O(n³)
@@ .space
O(1)
@@ .complexity
There are `n(n + 1) / 2` choices of `(i, j)` — that's **O(n²)** subarrays. For each one, the inner loop adds up to `n` numbers, so on average about `n / 3` additions.

Total ≈ `n³ / 6` additions → **O(n³)**. Only a few counters are used → **O(1)** extra space.
@@ .bottleneck
For `n = 2·10⁴`, `n³ / 6` is about **1.3·10¹²** additions — hours of work.

The waste is easy to see: the sum of `nums[i..j+1]` is just the sum of `nums[i..j]` **plus one number**. Yet the innermost loop throws the old sum away and adds everything again from `i`.
@@ .improve
Keep a **running sum** for each start `i`. When `j` moves one step right, add `nums[j]` to it — one addition instead of a whole loop. That deletes the innermost loop and gives the *better* approach.
@@ .code
```go
// subarraySum tries every subarray and adds it up from scratch.
func subarraySum(nums []int, k int) int {
    n, count := len(nums), 0
    for i := 0; i < n; i++ { // start
        for j := i; j < n; j++ { // end
            sum := 0
            for t := i; t <= j; t++ { // re-add nums[i..j] every time
                sum += nums[t]
            }
            if sum == k {
                count++
            }
        }
    }
    return count
}
```
```python
def subarraySum(nums, k):
    n, count = len(nums), 0
    for i in range(n):                     # start
        for j in range(i, n):              # end
            total = 0
            for t in range(i, j + 1):      # re-add nums[i..j] every time
                total += nums[t]
            if total == k:
                count += 1
    return count
```
```java
class Solution {
    public int subarraySum(int[] nums, int k) {
        int n = nums.length, count = 0;
        for (int i = 0; i < n; i++) {             // start
            for (int j = i; j < n; j++) {         // end
                int sum = 0;
                for (int t = i; t <= j; t++) {    // re-add nums[i..j] every time
                    sum += nums[t];
                }
                if (sum == k) count++;
            }
        }
        return count;
    }
}
```
```cpp
#include <vector>
using namespace std;

class Solution {
public:
    int subarraySum(vector<int>& nums, int k) {
        int n = nums.size(), count = 0;
        for (int i = 0; i < n; ++i) {             // start
            for (int j = i; j < n; ++j) {         // end
                int sum = 0;
                for (int t = i; t <= j; ++t) sum += nums[t];   // re-add every time
                if (sum == k) ++count;
            }
        }
        return count;
    }
};
```

@@ approach better
@@ .title
Fix the start, keep a running sum
@@ .summary
For each start, extend with a running sum
@@ .goal
Stop re-adding the same numbers. For a fixed start `i`, each longer subarray should cost **one** addition, not a whole loop.
@@ .intuition
**What was wasteful?** Going from `[1, 2]` to `[1, 2, 3]`, brute force recomputed `1 + 2` before adding `3`.

**The fix:** fix the start `i`, set `sum = 0`, and walk `j` to the right. At every step do `sum += nums[j]` — now `sum` is exactly the sum of `nums[i..j]`. Check it against `k` and keep walking.

**Why we can't stop early:** it's tempting to stop extending once `sum` passes `k`. But numbers can be **negative**: in `[1, -1, 0]` with `k = 0`, the sum goes `1 → 0 → 0`, and both `[1, -1]` and `[1, -1, 0]` count. So for every start we must walk all the way to the end.
@@ .steps
Set `count = 0`.
Loop `i` from `0` to `n − 1` — the start.
Set `sum = 0`.
Loop `j` from `i` to `n − 1`: do `sum += nums[j]` (now `sum` = sum of `nums[i..j]`).
If `sum == k`, increase `count`. Never break early — a later negative can bring the sum back to `k`.
Return `count`.
@@ .whyWorks
**Invariant:** right after `sum += nums[j]`, `sum` equals `nums[i] + … + nums[j]`. It's true for `j = i` (sum was 0, we added `nums[i]`), and each step adds exactly the one new element. So we test the true sum of every subarray `(i, j)` — the same set brute force tested — just without recomputing it.
@@ .dryRun
`nums = [1, -1, 0]`, `k = 0`

| i | j | add | running sum | equals 0? | count |
|---|---|---|---|---|---|
| 0 | 0 | +1 | 1 | no | 0 |
| 0 | 1 | −1 | **0** | ✅ `[1, -1]` | 1 |
| 0 | 2 | +0 | **0** | ✅ `[1, -1, 0]` | 2 |
| 1 | 1 | −1 | −1 | no | 2 |
| 1 | 2 | +0 | −1 | no | 2 |
| 2 | 2 | +0 | **0** | ✅ `[0]` | 3 |

Answer: **3**. Note that at `(0, 1)` we had already hit `k`, yet `(0, 2)` was another answer — breaking early would have missed it.
@@ .visual
{"array":[1,-1,0],"caption":"nums = [1, -1, 0], k = 0","steps":[
 {"hl":[0],"ptr":{"i":0,"j":0},"note":"Start i = 0. sum = 0 + 1 = 1. Not 0.","state":"sum = 1, count = 0"},
 {"hl":[0,1],"ptr":{"i":0,"j":1},"note":"One addition: sum = 1 + (−1) = 0 ✓","state":"sum = 0, count = 1"},
 {"hl":[0,1,2],"ptr":{"i":0,"j":2},"note":"Keep going — sum = 0 + 0 = 0 ✓ again. A window that stopped at the first hit would miss this.","state":"sum = 0, count = 2"},
 {"hl":[1,2],"dim":[0],"ptr":{"i":1,"j":2},"note":"Start i = 1: sums −1, then −1. No hits.","state":"sum = -1, count = 2"},
 {"hl":[2],"dim":[0,1],"ptr":{"i":2,"j":2},"note":"Start i = 2: sum = 0 ✓","state":"sum = 0, count = 3"},
 {"ok":[0,1,2],"note":"Each subarray cost one addition, but there are still n(n+1)/2 of them. Answer 3.","state":"answer = 3"}
]}
@@ .time
O(n²)
@@ .space
O(1)
@@ .complexity
The two loops visit every `(i, j)` with `i <= j` once: `n + (n − 1) + … + 1 = n(n + 1) / 2` steps, each doing one addition and one comparison → **O(n²)**. Still only a few variables → **O(1)** space.
@@ .tradeoffs
- From O(n³) to O(n²) for free — no extra memory, and the code is *shorter*.
- But for `n = 2·10⁴` it's still about **2·10⁸** steps — likely too slow in an interview's time budget, and painfully slow in Python.
- We still look at **every** subarray one by one. Any approach that enumerates subarrays is stuck at O(n²), because there are O(n²) of them.
@@ .bottleneck
To count, we're *visiting* each of the O(n²) subarrays. To go faster we must count many subarrays **at once** without looking at them individually.

Look at what the inner loop computes for a fixed end `j`: the sums of `nums[0..j]`, `nums[1..j]`, …, `nums[j..j]`. Each of these is `prefix[j + 1] − prefix[i]`. We're really asking: *"how many earlier prefix values equal `prefix[j + 1] − k`?"* — and answering it by walking through them all.
@@ .improve
Flip the loops around: walk the **end** `j` once from left to right, keeping a running prefix sum, and remember **how many times each prefix value has appeared** in a hash map. Then "how many starts work for this end?" is a single O(1) lookup of `prefix − k`.
@@ .code
```go
// subarraySum fixes each start and extends it with a running sum.
func subarraySum(nums []int, k int) int {
    n, count := len(nums), 0
    for i := 0; i < n; i++ {
        sum := 0
        for j := i; j < n; j++ {
            sum += nums[j] // sum is now nums[i..j]
            if sum == k {
                count++ // don't break: a later negative can bring it back to k
            }
        }
    }
    return count
}
```
```python
def subarraySum(nums, k):
    n, count = len(nums), 0
    for i in range(n):
        total = 0
        for j in range(i, n):
            total += nums[j]               # total is now sum(nums[i..j])
            if total == k:
                count += 1                 # don't break: negatives can return to k
    return count
```
```java
class Solution {
    public int subarraySum(int[] nums, int k) {
        int n = nums.length, count = 0;
        for (int i = 0; i < n; i++) {
            int sum = 0;
            for (int j = i; j < n; j++) {
                sum += nums[j];                   // sum is now nums[i..j]
                if (sum == k) count++;            // don't break: negatives exist
            }
        }
        return count;
    }
}
```
```cpp
#include <vector>
using namespace std;

class Solution {
public:
    int subarraySum(vector<int>& nums, int k) {
        int n = nums.size(), count = 0;
        for (int i = 0; i < n; ++i) {
            int sum = 0;
            for (int j = i; j < n; ++j) {
                sum += nums[j];                   // sum is now nums[i..j]
                if (sum == k) ++count;            // don't break: negatives exist
            }
        }
        return count;
    }
};
```

@@ approach optimal
@@ .title
Prefix sums + hash map of counts
@@ .summary
Count earlier prefixes equal to prefix − k
@@ .goal
Count, for each end position, **all** matching starts at once — in O(1) — so the whole array needs a single pass.
@@ .insight
`sum(i..j) = prefix[j + 1] − prefix[i]`. So a subarray ending at `j` sums to `k` **exactly when** an earlier prefix equals `prefix[j + 1] − k`. The number of subarrays ending at `j` is just *how many times that value has appeared as a prefix before*. Store prefix values with their counts in a hash map.
@@ .intuition
Think of walking along the array with a **running total** — like a bank balance after each transaction. A stretch of transactions adds up to `k` exactly when *the balance now* minus *the balance at some earlier moment* is `k`.

So at each step you ask: *"How many times in the past was my balance exactly `current − k`?"* Each of those past moments is the start of one valid subarray ending right here. A hash map `balance → how many times seen` answers that instantly.

**The `{0: 1}` seed:** before reading any number, the balance is 0. That "empty prefix" is a real starting point — it's how subarrays that begin at index 0 get counted. Without it, `[1, 2]` in `[1, 2, 3]` (k = 3) would be missed: at prefix 3 we need an earlier prefix of 0, and the only 0 is the one before the array starts.

**Why counts, not just "seen"?** Zeros and negatives make the same prefix value repeat. In `[1, -1, 0]`, prefix 0 appears three times, and each earlier occurrence is a different valid start.

**Why not a sliding window?** A window relies on "add an element → sum goes up, remove one → sum goes down". With negatives that's false, so there's no safe rule for when to shrink. Prefix sums don't care about signs.
@@ .steps
Create a hash map `seen` with `seen[0] = 1` (the empty prefix).
Set `prefix = 0` and `count = 0`.
For each number `x` in `nums`: `prefix += x`.
Add `seen[prefix − k]` (0 if missing) to `count` — that's how many subarrays end here with sum `k`.
Then increase `seen[prefix]` by 1 (look up **before** inserting, so the empty-length subarray is never counted).
Return `count`.
@@ .whyWorks
Let `P[0] = 0` and `P[t] = nums[0] + … + nums[t − 1]`. Every non-empty subarray `nums[i..j]` corresponds to exactly one pair `(i, j + 1)` with `i < j + 1`, and its sum is `P[j + 1] − P[i]`.

When the loop has just processed `nums[j]`, `prefix = P[j + 1]` and the map holds the counts of `P[0], P[1], …, P[j]` — exactly the possible starts `i <= j`. So `seen[prefix − k]` is precisely the number of `i` with `P[j + 1] − P[i] = k`, i.e. the number of valid subarrays **ending at `j`**. Summing over all `j` counts every valid subarray exactly once (by its end). Inserting `P[j + 1]` *after* the lookup ensures we never pair a prefix with itself (an empty subarray).
@@ .dryRun
`nums = [1, 2, 3]`, `k = 3`

| j | x | prefix | need = prefix − 3 | seen[need] | count | map after insert |
|---|---|---|---|---|---|---|
| — | — | 0 | — | — | 0 | `{0:1}` |
| 0 | 1 | 1 | −2 | 0 | 0 | `{0:1, 1:1}` |
| 1 | 2 | 3 | **0** | **1** → `[1, 2]` | 1 | `{0:1, 1:1, 3:1}` |
| 2 | 3 | 6 | **3** | **1** → `[3]` | 2 | `{0:1, 1:1, 3:1, 6:1}` |

Answer **2**. At `j = 1` the match was the seed `0` — that's the subarray starting at index 0.

`nums = [1, -1, 0]`, `k = 0` (repeated prefixes):

| j | x | prefix | need | seen[need] | count | map after insert |
|---|---|---|---|---|---|---|
| — | — | 0 | — | — | 0 | `{0:1}` |
| 0 | 1 | 1 | 1 | 0 | 0 | `{0:1, 1:1}` |
| 1 | −1 | 0 | 0 | **1** → `[1, -1]` | 1 | `{0:2, 1:1}` |
| 2 | 0 | 0 | 0 | **2** → `[1, -1, 0]`, `[0]` | 3 | `{0:3, 1:1}` |

Answer **3**. The last step added **2** at once — two different starts in one lookup.
@@ .visual
{"array":[1,-1,0],"caption":"nums = [1, -1, 0], k = 0","steps":[
 {"note":"Before reading anything the running total is 0. Seed the map with it: that empty prefix is the 'start' for subarrays beginning at index 0.","state":"prefix = 0, seen = {0:1}, count = 0"},
 {"hl":[0],"ptr":{"j":0},"note":"prefix = 1. Need an earlier prefix of 1 − 0 = 1 → none. Record prefix 1.","state":"prefix = 1, seen = {0:1, 1:1}, count = 0"},
 {"hl":[0,1],"ptr":{"j":1},"note":"prefix = 0. Need 0 → seen once (the seed) → subarray [1, -1]. count += 1. Record prefix 0 again.","state":"prefix = 0, seen = {0:2, 1:1}, count = 1"},
 {"hl":[2],"ptr":{"j":2},"note":"prefix = 0. Need 0 → seen TWICE → two subarrays end here: [1, -1, 0] and [0]. count += 2 in one O(1) lookup.","state":"prefix = 0, seen = {0:3, 1:1}, count = 3"},
 {"ok":[0,1,2],"note":"One pass, one lookup per element. Answer 3.","state":"answer = 3"}
]}
@@ .time
O(n)
@@ .space
O(n)
@@ .complexity
- One pass over `n` elements.
- Each step: one addition, one hash lookup, one hash update — **O(1) on average**.
- Total **O(n)** time.

The map can hold up to `n + 1` different prefix values (all prefixes distinct) → **O(n)** space.

For `n = 2·10⁴`: about 2·10⁴ steps instead of ~2·10⁸ (better) or ~1.3·10¹² (brute).
@@ .bottleneck
- **O(n) extra memory** for the map. The better approach used O(1), so we trade memory for time.
- Hash operations are O(1) on **average**; adversarial inputs can degrade them.
- If all values were **positive**, a sliding window could find *a* subarray with O(1) space — but for **counting** with negatives, prefix + hash map is the standard answer.
@@ .edgeCases
**Subarray starting at index 0** (`[1, 2, 3]`, k = 3 → `[1, 2]`): only counted thanks to the `{0: 1}` seed.
**Zeros** (`[0, 0, 0]`, k = 0 → 6): every one of the 6 subarrays counts; the map count for prefix 0 grows 1 → 2 → 3 → 4 and the lookups add 1 + 2 + 3.
**Negative numbers** (`[1, -1, 0]`, k = 0 → 3): prefixes repeat, so we must store **counts**, not booleans.
**No answer** (`[1]`, k = 0 → 0): need = 1, not in `{0:1}`; return 0.
**Order of lookup and insert**: look up `prefix − k` **before** inserting `prefix`; otherwise with `k = 0` every prefix would match itself (an empty subarray).
**Overflow**: `|prefix| <= 2·10⁴ · 1000 = 2·10⁷`, so 32-bit ints are safe here.
@@ .code
```go
// subarraySum counts earlier prefix sums equal to prefix-k with a hash map.
func subarraySum(nums []int, k int) int {
    seen := map[int]int{0: 1} // prefix value -> how many times seen; 0 = empty prefix
    prefix, count := 0, 0
    for _, x := range nums {
        prefix += x
        count += seen[prefix-k] // every earlier prefix == prefix-k starts a valid subarray
        seen[prefix]++          // insert AFTER the lookup
    }
    return count
}
```
```python
def subarraySum(nums, k):
    seen = {0: 1}                          # prefix value -> count; 0 = empty prefix
    prefix = count = 0
    for x in nums:
        prefix += x
        count += seen.get(prefix - k, 0)   # earlier prefixes that start a valid subarray
        seen[prefix] = seen.get(prefix, 0) + 1   # insert AFTER the lookup
    return count
```
```java
import java.util.*;

class Solution {
    public int subarraySum(int[] nums, int k) {
        Map<Integer, Integer> seen = new HashMap<>();   // prefix value -> count
        seen.put(0, 1);                                 // the empty prefix
        int prefix = 0, count = 0;
        for (int x : nums) {
            prefix += x;
            count += seen.getOrDefault(prefix - k, 0);  // matching earlier prefixes
            seen.merge(prefix, 1, Integer::sum);        // insert AFTER the lookup
        }
        return count;
    }
}
```
```cpp
#include <unordered_map>
#include <vector>
using namespace std;

class Solution {
public:
    int subarraySum(vector<int>& nums, int k) {
        unordered_map<int, int> seen;              // prefix value -> count
        seen[0] = 1;                               // the empty prefix
        int prefix = 0, count = 0;
        for (int x : nums) {
            prefix += x;
            auto it = seen.find(prefix - k);       // matching earlier prefixes
            if (it != seen.end()) count += it->second;
            ++seen[prefix];                        // insert AFTER the lookup
        }
        return count;
    }
};
```

@@ harness
```python post
tests = [([1, 1, 1], 2), ([1, 2, 3], 3), ([1, -1, 0], 0), ([3, 4, 7, 2, -3, 1, 4, 2], 7), ([0, 0, 0], 0), ([1], 0)]
for nums, k in tests:
    print(subarraySum(list(nums), k))
```
```go post
import "fmt"

func main() {
    tests := []struct {
        nums []int
        k    int
    }{{[]int{1, 1, 1}, 2}, {[]int{1, 2, 3}, 3}, {[]int{1, -1, 0}, 0}, {[]int{3, 4, 7, 2, -3, 1, 4, 2}, 7}, {[]int{0, 0, 0}, 0}, {[]int{1}, 0}}
    for _, t := range tests {
        fmt.Println(subarraySum(append([]int(nil), t.nums...), t.k))
    }
}
```
```java post
public class Main {
    public static void main(String[] args) {
        int[][] nums = {{1, 1, 1}, {1, 2, 3}, {1, -1, 0}, {3, 4, 7, 2, -3, 1, 4, 2}, {0, 0, 0}, {1}};
        int[] ks = {2, 3, 0, 7, 0, 0};
        for (int t = 0; t < nums.length; t++) {
            System.out.println(new Solution().subarraySum(nums[t].clone(), ks[t]));
        }
    }
}
```
```cpp post
#include <iostream>

int main() {
    vector<vector<int>> nums = {{1, 1, 1}, {1, 2, 3}, {1, -1, 0}, {3, 4, 7, 2, -3, 1, 4, 2}, {0, 0, 0}, {1}};
    vector<int> ks = {2, 3, 0, 7, 0, 0};
    for (size_t t = 0; t < nums.size(); ++t) {
        vector<int> copy = nums[t];
        cout << Solution().subarraySum(copy, ks[t]) << "\n";
    }
}
```

@@ expected
2
2
3
4
6
0
