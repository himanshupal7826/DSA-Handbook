@@ meta
id: longest-increasing-subsequence
title: Longest Increasing Subsequence
leetcode: 300
difficulty: Medium
pattern: 78-longest-increasing-subsequence
related: 23-lower-bound, 79-longest-common-subsequence, 25-binary-search-on-answer

@@ statement
Given an integer array `nums`, return the **length** of the longest **strictly increasing subsequence**.

A *subsequence* is what you get by deleting some (or no) elements **without changing the order** of the rest. The kept elements do **not** need to be next to each other. For example, `[3, 6, 2, 7]` is a subsequence of `[0, 3, 1, 6, 2, 2, 7]`.

@@ examples
**Example 1**
```text
Input:  nums = [10, 9, 2, 5, 3, 7, 101, 18]
Output: 4
Why:    [2, 3, 7, 101] (or [2, 5, 7, 18], …) — no increasing subsequence has 5 elements
```

**Example 2**
```text
Input:  nums = [0, 1, 0, 3, 2, 3]
Output: 4
Why:    [0, 1, 2, 3]
```

**Example 3**
```text
Input:  nums = [7, 7, 7, 7, 7, 7, 7]
Output: 1
Why:    "strictly" increasing — equal values can't follow each other
```

@@ constraints
- `1 <= nums.length <= 2500`
- `-10^4 <= nums[i] <= 10^4`
- Follow-up: can you do it in `O(n log n)`?

@@ recognition
This is the **Longest Increasing Subsequence** pattern — a DP over positions where each element *chooses which earlier element to extend*. The word **subsequence** (not subarray) is the tell: elements may be skipped, so a sliding window can't work. The best chain ending at an element depends only on the best chains ending at **earlier, smaller** elements — classic optimal substructure.

The follow-up — "can you do O(n log n)?" — points to the famous refinement: keep, for each length, the **smallest possible ending value**. That list is always sorted, so each new number finds its place with **binary search** (a lower bound).

@@ signals
- "Longest / maximum **subsequence**" with an **ordering** condition (increasing, divisible, nested…).
- Order must be preserved but elements can be **skipped**.
- `n` up to a few thousand → O(n²) DP is accepted; up to 10⁵ → O(n log n) needed.
- Disguised as "stack / chain / nest as many items as possible" after **sorting** by one dimension.

@@ recognize
Ask yourself: **"Am I picking items in order, where each picked item must be 'bigger' than the previous picked one, and I want as many as possible?"** That's LIS. Often the order is hidden: you sort first by one key and run LIS on the other.

Look-alikes:
- *Russian Doll Envelopes* (LC 354) — sort by width ascending (height descending on ties), then LIS on heights.
- *Number of Longest Increasing Subsequence* (LC 673) — the O(n²) DP plus a count array.
- *Largest Divisible Subset* (LC 368) — same O(n²) DP, but "smaller" becomes "divides".
- *Minimum deletions to make an array sorted* — `n − LIS`.

@@ interview
**You (clarify):** "Strictly increasing, right? So equal numbers don't count. And I just return the length, not the subsequence itself?" — *Yes, strictly; length only.*

**You (brute force first):** "Every element is either in or out, so there are `2ⁿ` subsequences. I could check each for being increasing — O(2ⁿ · n). Fine for n = 15, hopeless for 2500."

**You (find the bottleneck):** "The brute force keeps re-deriving the same fact: *how long is the best increasing run that ends at index i?* That number never changes. Let me store it: `dp[i]` = length of the LIS that ends exactly at `nums[i]`."

**You (the DP):** "`dp[i] = 1 + max(dp[j])` over earlier `j` with `nums[j] < nums[i]`, or 1 if there's none. The answer is the max over all `dp[i]`. That's O(n²) — 6 million steps for n = 2500, which passes."

**Interviewer:** "Can you do O(n log n)?"

**You:** "Yes — I keep `tails[k]` = the smallest value that can end an increasing subsequence of length `k + 1`. It's always sorted. For each `x`, I binary-search the first tail `≥ x`: if there's none, `x` extends the longest run, so I append; otherwise I replace that tail with `x` — same length, smaller ending, strictly better for the future. The answer is `len(tails)`."

**Interviewer:** "Is `tails` the actual subsequence?"

**You:** "No, and that's a common trap. For `[3, 5, 1]` the final `tails` is `[1, 5]`, which isn't even a subsequence — 1 comes after 5. Only its **length** is meaningful. To recover the actual LIS I'd track parent indices."

**You (complexity):** "n binary searches over a list of size ≤ n → O(n log n) time, O(n) space."

@@ approach brute
@@ .title
Try every subsequence
@@ .summary
Enumerate all 2ⁿ subsets, check each
@@ .goal
Find the longest subsequence whose values go strictly up. First, make sure we can solve it at all by looking at **every** possible subsequence.
@@ .intuition
Picture each element with a switch: **ON** (keep it) or **OFF** (skip it). Every combination of switches is one subsequence — and since we read the ON elements left to right, the original order is kept automatically.

With `n` elements there are `2ⁿ` combinations. For each one, walk the ON elements and check each is bigger than the one before. If yes, it's a candidate — remember its length if it's the longest so far.

A neat way to list all switch combinations is to count from `1` to `2ⁿ − 1` in binary: bit `i` of the number says whether element `i` is ON.
@@ .steps
For every bitmask `mask` from `1` to `2ⁿ − 1` (each one is a subsequence):
Walk `i` from `0` to `n − 1`; if bit `i` is set, element `i` is kept.
Each kept element must be strictly greater than the previously kept one; if not, this subsequence is invalid — stop early.
If the subsequence is valid, update `best = max(best, number of kept elements)`.
Return `best`.
@@ .whyWorks
Every subsequence corresponds to exactly one set of kept positions, and every set of positions is exactly one bitmask between `1` and `2ⁿ − 1`. So the loop examines **every** non-empty subsequence. The longest increasing one is among them, and we keep the maximum length we see — we can't miss it.
@@ .dryRun
`nums = [3, 1, 2]` → `2³ − 1 = 7` non-empty subsequences (bit 0 = index 0):

| mask (binary) | kept values | strictly increasing? | length |
|---|---|---|---|
| 001 | `[3]` | yes | 1 |
| 010 | `[1]` | yes | 1 |
| 011 | `[3, 1]` | no (1 ≤ 3) | — |
| 100 | `[2]` | yes | 1 |
| 101 | `[3, 2]` | no (2 ≤ 3) | — |
| 110 | `[1, 2]` | **yes** | **2** |
| 111 | `[3, 1, 2]` | no (1 ≤ 3) | — |

Best = **2** (`[1, 2]`).
@@ .visual
{"array":[3,1,2],"caption":"nums = [3, 1, 2] — each step is one subsequence (bitmask)","steps":[
 {"hl":[0],"dim":[1,2],"note":"mask 001 → [3]. A single element is always increasing (so are masks 010 → [1] and 100 → [2]).","state":"best = 1"},
 {"hl":[0,1],"dim":[2],"note":"mask 011 → [3, 1]. 1 is not bigger than 3 → invalid.","state":"best = 1"},
 {"hl":[0,2],"dim":[1],"note":"mask 101 → [3, 2]. 2 is not bigger than 3 → invalid.","state":"best = 1"},
 {"ok":[1,2],"dim":[0],"note":"mask 110 → [1, 2]. 1 < 2 → valid, length 2.","state":"best = 2"},
 {"hl":[0,1,2],"note":"mask 111 → [3, 1, 2]. Fails at 1 ≤ 3. All 7 masks done.","state":"answer = 2 (but we checked 2ⁿ − 1 masks)"}
]}
@@ .time
O(2ⁿ · n)
@@ .space
O(1)
@@ .complexity
- There are `2ⁿ − 1` non-empty subsequences.
- Checking one walks up to `n` positions → O(n) each.
- Total **O(2ⁿ · n)**.

For `n = 20` that's already about **20 million** steps; for `n = 40` about **44 trillion**. The real constraint is `n = 2500`, where `2ⁿ` has over 750 digits.

We only keep a few counters (the mask itself is the subsequence) → **O(1)** extra space.
@@ .bottleneck
Most of the work is repeated. Consider every subsequence that **ends at** some element `nums[i]`. Whatever came before, the best you can do ending at `i` is a fixed number — yet brute force rebuilds and rechecks those prefixes inside every mask that happens to pass through `i`.

Also, subsequences that are already broken (`[3, 1, …]`) are still generated in all their `2^(remaining)` extensions.
@@ .improve
Ask a smaller question per position: **"What is the longest increasing subsequence that ends exactly at index `i`?"** Call it `dp[i]`. An increasing subsequence ending at `i` is just one ending at some earlier, smaller `nums[j]` with `nums[i]` stuck on. So `dp[i]` can be built from earlier `dp[j]` values — compute each once and reuse it.
@@ .code
```go
// lengthOfLIS checks every subsequence (one per bitmask).
func lengthOfLIS(nums []int) int {
    n, best := len(nums), 0
    for mask := 1; mask < 1<<n; mask++ {
        length, prev, ok := 0, 0, true
        for i := 0; i < n && ok; i++ {
            if mask>>i&1 == 1 { // element i is kept
                if length > 0 && nums[i] <= prev {
                    ok = false // not strictly increasing
                }
                prev = nums[i]
                length++
            }
        }
        if ok && length > best {
            best = length
        }
    }
    return best
}
```
```python
def lengthOfLIS(nums):
    n, best = len(nums), 0
    for mask in range(1, 1 << n):
        length, prev, ok = 0, None, True
        for i in range(n):
            if mask >> i & 1:              # element i is kept
                if length > 0 and nums[i] <= prev:
                    ok = False             # not strictly increasing
                    break
                prev = nums[i]
                length += 1
        if ok and length > best:
            best = length
    return best
```
```java
class Solution {
    public int lengthOfLIS(int[] nums) {
        int n = nums.length, best = 0;
        for (int mask = 1; mask < (1 << n); mask++) {
            int length = 0, prev = 0;
            boolean ok = true;
            for (int i = 0; i < n && ok; i++) {
                if (((mask >> i) & 1) == 1) {            // element i is kept
                    if (length > 0 && nums[i] <= prev) ok = false;
                    prev = nums[i];
                    length++;
                }
            }
            if (ok && length > best) best = length;
        }
        return best;
    }
}
```
```cpp
#include <vector>
using namespace std;

class Solution {
public:
    int lengthOfLIS(vector<int>& nums) {
        int n = nums.size(), best = 0;
        for (int mask = 1; mask < (1 << n); ++mask) {
            int length = 0, prev = 0;
            bool ok = true;
            for (int i = 0; i < n && ok; ++i) {
                if ((mask >> i) & 1) {                   // element i is kept
                    if (length > 0 && nums[i] <= prev) ok = false;
                    prev = nums[i];
                    ++length;
                }
            }
            if (ok && length > best) best = length;
        }
        return best;
    }
};
```

@@ approach better
@@ .title
DP: longest run ending at i
@@ .summary
dp[i] = 1 + best smaller earlier dp[j]
@@ .goal
Stop rebuilding the same prefixes. For every index, compute **once** the length of the best increasing subsequence that ends there.
@@ .intuition
**What was wasteful?** Brute force rechecks the same prefixes in millions of masks. But "the longest increasing run that ends at `nums[i]`" is just **one number** per index.

**Define `dp[i]`** = length of the longest strictly increasing subsequence that **ends exactly at** index `i`.

How do we build `dp[i]`? Any such subsequence is either just `[nums[i]]` (length 1), or it's an increasing subsequence ending at some earlier index `j` with `nums[j] < nums[i]`, plus `nums[i]` on the end. To make it as long as possible, pick the `j` with the biggest `dp[j]`:

`dp[i] = 1 + max(dp[j] for j < i with nums[j] < nums[i])` — or `1` if no such `j`.

The LIS of the whole array ends *somewhere*, so the answer is `max(dp)`.
@@ .steps
Create `dp` of length `n`, all `1` (every element alone is a run of length 1).
For each `i` from `0` to `n − 1`:
For each `j` from `0` to `i − 1`: if `nums[j] < nums[i]`, set `dp[i] = max(dp[i], dp[j] + 1)`.
Return the maximum value in `dp`.
@@ .whyWorks
By induction on `i`. Suppose every `dp[j]` with `j < i` is correct. Take the longest increasing subsequence ending at `i`. If it has length 1, `dp[i] = 1` covers it. Otherwise its second-to-last element is some `nums[j]` with `j < i` and `nums[j] < nums[i]`, and the part ending at `j` must itself be a longest one ending at `j` (otherwise we could swap in a longer one). So its length is `dp[j] + 1` — one of the candidates we compare. And every candidate we compare is a real increasing subsequence, so we never overshoot. Hence `dp[i]` is correct.

The overall LIS ends at some index, so `max(dp)` is the answer.
@@ .dryRun
`nums = [10, 9, 2, 5, 3, 7, 101, 18]`

| i | nums[i] | earlier smaller values (their dp) | dp[i] |
|---|---|---|---|
| 0 | 10 | none | **1** |
| 1 | 9 | none | **1** |
| 2 | 2 | none | **1** |
| 3 | 5 | 2 (1) | **2** |
| 4 | 3 | 2 (1) | **2** |
| 5 | 7 | 2 (1), 5 (2), 3 (2) | **3** |
| 6 | 101 | 10 (1), 9 (1), 2 (1), 5 (2), 3 (2), 7 (3) | **4** |
| 7 | 18 | 10 (1), 9 (1), 2 (1), 5 (2), 3 (2), 7 (3) | **4** |

`dp = [1, 1, 1, 2, 2, 3, 4, 4]` → answer **4** (e.g. `2, 5, 7, 101`).
@@ .visual
{"array":[10,9,2,5,3,7,101,18],"caption":"nums — dp[i] shown in the state line","steps":[
 {"hl":[0,1,2],"note":"10, 9, 2: nothing smaller comes before any of them → each starts a new run of length 1.","state":"dp = [1, 1, 1, _, _, _, _, _]"},
 {"hl":[3],"ok":[2],"ptr":{"i":3},"note":"i = 3 (5): only 2 is smaller and earlier. dp[3] = dp[2] + 1 = 2.","state":"dp = [1, 1, 1, 2, _, _, _, _]"},
 {"hl":[4],"ok":[2],"ptr":{"i":4},"note":"i = 4 (3): only 2 is smaller. dp[4] = 2.","state":"dp = [1, 1, 1, 2, 2, _, _, _]"},
 {"hl":[5],"ok":[2,3,4],"dim":[0,1],"ptr":{"i":5},"note":"i = 5 (7): smaller earlier values 2, 5, 3 with dp 1, 2, 2. Best is 2 → dp[5] = 3.","state":"dp = [1, 1, 1, 2, 2, 3, _, _]"},
 {"hl":[6],"ok":[5],"ptr":{"i":6},"note":"i = 6 (101): everything before is smaller. Best earlier dp is dp[5] = 3 → dp[6] = 4.","state":"dp = [1, 1, 1, 2, 2, 3, 4, _]"},
 {"hl":[7],"ok":[5],"dim":[6],"ptr":{"i":7},"note":"i = 7 (18): 101 is bigger so it's skipped; best smaller is 7 with dp 3 → dp[7] = 4.","state":"dp = [1, 1, 1, 2, 2, 3, 4, 4]"},
 {"ok":[2,3,5,6],"note":"max(dp) = 4. One LIS: 2 → 5 → 7 → 101. Each i looked back at all j < i: about n²/2 comparisons.","state":"answer = 4"}
]}
@@ .time
O(n²)
@@ .space
O(n)
@@ .complexity
For index `i`, the inner loop runs `i` times. Summing over all `i`: `0 + 1 + … + (n − 1) = n(n − 1)/2` → **O(n²)**. For `n = 2500` that's about **3 million** comparisons — fast enough for this problem.

The `dp` array has `n` entries → **O(n)** space.
@@ .tradeoffs
- From exponential to **O(n²)** — the difference between "never finishes" and "instant" at n = 2500.
- Costs **O(n)** memory for `dp`.
- Bonus: `dp` carries real information. You can **reconstruct** the actual subsequence (store the best `j` for each `i`), or **count** how many LIS exist (LC 673) — things the faster method can't do easily.
@@ .bottleneck
For each `i` we scan **all** earlier elements to find the best smaller one. At `n = 10⁵` that's 5·10⁹ comparisons — too slow. We're doing a linear search for "the longest run I can extend", and the `dp` values aren't organized in any way that would let us search faster.
@@ .improve
Flip the bookkeeping around. Instead of "best length for each ending index", store "**best (smallest) ending value for each length**". That list turns out to be **sorted**, so finding where a new number fits is a **binary search** — O(log n) instead of O(n).
@@ .code
```go
// lengthOfLIS: dp[i] = length of the longest increasing run ending at i.
func lengthOfLIS(nums []int) int {
    n := len(nums)
    dp := make([]int, n)
    best := 0
    for i := 0; i < n; i++ {
        dp[i] = 1 // nums[i] alone
        for j := 0; j < i; j++ {
            if nums[j] < nums[i] && dp[j]+1 > dp[i] {
                dp[i] = dp[j] + 1 // extend the run that ends at j
            }
        }
        if dp[i] > best {
            best = dp[i]
        }
    }
    return best
}
```
```python
def lengthOfLIS(nums):
    n = len(nums)
    dp = [1] * n                           # nums[i] alone is a run of length 1
    for i in range(n):
        for j in range(i):
            if nums[j] < nums[i] and dp[j] + 1 > dp[i]:
                dp[i] = dp[j] + 1          # extend the run that ends at j
    return max(dp)
```
```java
class Solution {
    public int lengthOfLIS(int[] nums) {
        int n = nums.length, best = 0;
        int[] dp = new int[n];
        for (int i = 0; i < n; i++) {
            dp[i] = 1;                                   // nums[i] alone
            for (int j = 0; j < i; j++) {
                if (nums[j] < nums[i] && dp[j] + 1 > dp[i]) dp[i] = dp[j] + 1;
            }
            best = Math.max(best, dp[i]);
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
    int lengthOfLIS(vector<int>& nums) {
        int n = nums.size();
        vector<int> dp(n, 1);                            // nums[i] alone
        for (int i = 0; i < n; ++i) {
            for (int j = 0; j < i; ++j) {
                if (nums[j] < nums[i]) dp[i] = max(dp[i], dp[j] + 1);
            }
        }
        return *max_element(dp.begin(), dp.end());
    }
};
```

@@ approach optimal
@@ .title
Patience sorting: tails + binary search
@@ .summary
Smallest tail per length; lower-bound replace
@@ .goal
Process each number in **O(log n)** by keeping a small, **sorted** summary of everything seen so far — just enough to know how long a run each new number can extend.
@@ .insight
For a given length, **only the smallest possible ending value matters**. If one increasing run of length 3 ends at 7 and another ends at 5, the one ending at 5 can be extended by everything the 7-run can (and more). So keep `tails[k]` = smallest ending value of any increasing subsequence of length `k + 1`. This list is always **strictly increasing**, so a new number's place in it is found by **binary search**.
@@ .intuition
Think of dealing cards into piles (that's why it's called *patience sorting*). Each pile `k` remembers only its **top card** = `tails[k]`. A new number `x` goes on the **leftmost pile whose top is ≥ x**; if no pile qualifies, it starts a new pile on the right. The number of piles at the end is the LIS length.

In array terms, for each `x`:
- Find the first position `j` with `tails[j] ≥ x` (a **lower bound**).
- If `j == len(tails)`: `x` is bigger than every tail, so it **extends the longest run** → append.
- Otherwise: **replace** `tails[j]` with `x`. We found a run of length `j + 1` that ends at a smaller (or equal) value — better for the future.

**⚠ `tails` is NOT the LIS itself.** It mixes endings from different runs. Example: `[3, 5, 1]` ends with `tails = [1, 5]` — but `1, 5` isn't a subsequence at all (1 comes after 5). Its **length** (2) is correct: `[3, 5]`. Each entry is a *record* ("some run of this length can end this low"), not part of one single run.

**Why replacing never breaks anything:** replacing `tails[j]` doesn't erase the old run — that run still exists in the array, and the length of `tails` never shrinks. We're just updating our record of the *cheapest* way to reach length `j + 1`, so future numbers have the easiest possible bar to clear.
@@ .steps
Start with an empty list `tails`.
For each `x` in `nums`:
Binary-search the first index `j` with `tails[j] ≥ x` (lower bound).
If `j == len(tails)`, append `x` — the longest run just got longer.
Otherwise set `tails[j] = x` — same length, smaller ending.
Return `len(tails)`.
@@ .whyWorks
**Invariant:** after processing some prefix of `nums`, `tails[k]` is the smallest value that ends an increasing subsequence of length `k + 1` within that prefix, and `len(tails)` is the LIS length of the prefix.

**tails is strictly increasing:** a run of length `k + 2` ending at `v` contains a run of length `k + 1` ending at something `< v`, so `tails[k] < tails[k + 1]`. That's what makes binary search valid.

**Processing `x` keeps the invariant.** Let `j` be the lower bound (first `tails[j] ≥ x`):
- `tails[j − 1] < x`, so `x` can extend that length-`j` run into a length-`j + 1` run ending at `x ≤ tails[j]` → `x` is the new smallest tail for length `j + 1`. Writing it is exactly right.
- For lengths **longer** than `j + 1`: `x` would need a run of length `≥ j + 1` ending below `x`, but those all end at `≥ tails[j] ≥ x`. So `x` can't improve them.
- For lengths **shorter**: `x > tails[k]` for `k < j`, so `x` would be a worse tail. No change.
- If `j == len(tails)`, `x` extends the longest run, so the LIS grows by exactly one.

**Strictness:** using lower bound (`≥ x`) means an equal value **replaces** instead of appending, so `[7, 7]` stays length 1. Upper bound (`> x`) would solve the *non-decreasing* version.
@@ .dryRun
`nums = [10, 9, 2, 5, 3, 7, 101, 18]`

| x | lower bound j (first tail ≥ x) | action | tails after |
|---|---|---|---|
| 10 | 0 (empty list) | append | `[10]` |
| 9 | 0 (10 ≥ 9) | replace 10 → 9 | `[9]` |
| 2 | 0 (9 ≥ 2) | replace 9 → 2 | `[2]` |
| 5 | 1 (past end) | append | `[2, 5]` |
| 3 | 1 (5 ≥ 3) | replace 5 → 3 | `[2, 3]` |
| 7 | 2 (past end) | append | `[2, 3, 7]` |
| 101 | 3 (past end) | append | `[2, 3, 7, 101]` |
| 18 | 3 (101 ≥ 18) | replace 101 → 18 | `[2, 3, 7, 18]` |

Answer: `len(tails)` = **4**. (Here `[2, 3, 7, 18]` happens to be a real LIS, but that's luck — see `[3, 5, 1]` → `tails = [1, 5]`.)

`nums = [7, 7, 7]`: first 7 → `[7]`; second 7 → lower bound finds the 7 at index 0 → replace (no growth); same for the third → answer **1**. Strictly increasing is respected.
@@ .visual
{"array":[10],"caption":"tails (smallest ending value per length) for nums = [10, 9, 2, 5, 3, 7, 101, 18]","steps":[
 {"array":[10],"ok":[0],"ptr":{"j":0},"note":"x = 10: tails is empty → append. A run of length 1 can end at 10.","state":"x = 10 → append"},
 {"array":[9],"hl":[0],"ptr":{"j":0},"note":"x = 9: first tail ≥ 9 is 10 at j = 0 → replace. A length-1 run can now end lower, at 9.","state":"x = 9 → replace tails[0]"},
 {"array":[2],"hl":[0],"ptr":{"j":0},"note":"x = 2: replaces 9. Still one pile, but its top is now as small as possible.","state":"x = 2 → replace tails[0]"},
 {"array":[2,5],"ok":[1],"ptr":{"j":1},"note":"x = 5: bigger than every tail → append. We now have a run of length 2 ending at 5 (2, 5).","state":"x = 5 → append, length 2"},
 {"array":[2,3],"hl":[1],"ptr":{"j":1},"note":"x = 3: first tail ≥ 3 is 5 → replace. A length-2 run can end at 3 (2, 3) — easier to extend than one ending at 5.","state":"x = 3 → replace tails[1]"},
 {"array":[2,3,7],"ok":[2],"ptr":{"j":2},"note":"x = 7: bigger than all tails → append. Length 3.","state":"x = 7 → append, length 3"},
 {"array":[2,3,7,101],"ok":[3],"ptr":{"j":3},"note":"x = 101: append. Length 4.","state":"x = 101 → append, length 4"},
 {"array":[2,3,7,18],"hl":[3],"ptr":{"j":3},"note":"x = 18: first tail ≥ 18 is 101 → replace. Length stays 4; a length-4 run can now end at 18. Answer = len(tails) = 4.","state":"answer = 4 (tails is a record, not necessarily the LIS)"}
]}
@@ .time
O(n log n)
@@ .space
O(n)
@@ .complexity
- We process each of the `n` numbers once.
- For each, a binary search over `tails`, which has at most `n` entries → **O(log n)**.
- Append / replace is O(1).

Total **O(n log n)**. For `n = 10⁵` that's about **1.7 million** steps versus 5 billion for the O(n²) DP.

`tails` holds at most `n` values (exactly the LIS length, `L ≤ n`) → **O(n)** space, more precisely **O(L)**.
@@ .bottleneck
- Only the **length** comes out directly. To print the actual subsequence you must also store, for every element, the index of its predecessor (the element at `tails[j − 1]` when it was placed).
- It **can't count** the number of LIS (LC 673) — that needs the O(n²) DP or a Fenwick tree.
- The `tails` invariant is subtle to explain under pressure; many interviewers are happy with the O(n²) DP plus a clear description of this refinement.
@@ .edgeCases
**Single element** (`[5]`): one append → length 1.
**All equal** (`[7, 7, 7, 7]`): lower bound makes each 7 replace the existing 7 → length 1 (strict).
**Strictly decreasing** (`[5, 4, 3, 2, 1]`): every number replaces `tails[0]` → length 1.
**Already increasing**: every number appends → length n.
**tails is not the answer sequence** (`[3, 5, 1]` → `tails = [1, 5]`): only report its length.
**Negative numbers**: comparisons only, so signs don't matter.
@@ .code
```go
import "sort"

// lengthOfLIS keeps tails[k] = smallest ending value of a run of length k+1.
func lengthOfLIS(nums []int) int {
    tails := []int{}
    for _, x := range nums {
        j := sort.SearchInts(tails, x) // first index with tails[j] >= x (lower bound)
        if j == len(tails) {
            tails = append(tails, x) // x extends the longest run
        } else {
            tails[j] = x // same length, smaller ending
        }
    }
    return len(tails)
}
```
```python
from bisect import bisect_left

def lengthOfLIS(nums):
    tails = []                             # tails[k] = smallest end of a run of length k + 1
    for x in nums:
        j = bisect_left(tails, x)          # first index with tails[j] >= x (lower bound)
        if j == len(tails):
            tails.append(x)                # x extends the longest run
        else:
            tails[j] = x                   # same length, smaller ending
    return len(tails)
```
```java
class Solution {
    public int lengthOfLIS(int[] nums) {
        int[] tails = new int[nums.length];          // tails[0..size) is sorted
        int size = 0;
        for (int x : nums) {
            int lo = 0, hi = size;                   // lower bound: first tails[j] >= x
            while (lo < hi) {
                int mid = (lo + hi) >>> 1;
                if (tails[mid] < x) lo = mid + 1;
                else hi = mid;
            }
            tails[lo] = x;                           // replace, or append when lo == size
            if (lo == size) size++;
        }
        return size;
    }
}
```
```cpp
#include <algorithm>
#include <vector>
using namespace std;

class Solution {
public:
    int lengthOfLIS(vector<int>& nums) {
        vector<int> tails;                           // tails[k] = smallest end of length k+1
        for (int x : nums) {
            auto it = lower_bound(tails.begin(), tails.end(), x);   // first tail >= x
            if (it == tails.end()) tails.push_back(x);              // extend the longest run
            else *it = x;                                           // smaller ending
        }
        return tails.size();
    }
};
```

@@ harness
```python post
tests = [[10, 9, 2, 5, 3, 7, 101, 18], [0, 1, 0, 3, 2, 3], [7, 7, 7, 7, 7, 7, 7], [5], [4, 10, 4, 3, 8, 9], [1, 3, 6, 7, 9, 4, 10, 5, 6], [3, 5, 1]]
for nums in tests:
    print(lengthOfLIS(list(nums)))
```
```go post
import "fmt"

func main() {
    tests := [][]int{{10, 9, 2, 5, 3, 7, 101, 18}, {0, 1, 0, 3, 2, 3}, {7, 7, 7, 7, 7, 7, 7}, {5}, {4, 10, 4, 3, 8, 9}, {1, 3, 6, 7, 9, 4, 10, 5, 6}, {3, 5, 1}}
    for _, t := range tests {
        fmt.Println(lengthOfLIS(append([]int(nil), t...)))
    }
}
```
```java post
public class Main {
    public static void main(String[] args) {
        int[][] tests = {{10, 9, 2, 5, 3, 7, 101, 18}, {0, 1, 0, 3, 2, 3}, {7, 7, 7, 7, 7, 7, 7}, {5}, {4, 10, 4, 3, 8, 9}, {1, 3, 6, 7, 9, 4, 10, 5, 6}, {3, 5, 1}};
        for (int[] t : tests) {
            System.out.println(new Solution().lengthOfLIS(t.clone()));
        }
    }
}
```
```cpp post
#include <iostream>

int main() {
    vector<vector<int>> tests = {{10, 9, 2, 5, 3, 7, 101, 18}, {0, 1, 0, 3, 2, 3}, {7, 7, 7, 7, 7, 7, 7}, {5}, {4, 10, 4, 3, 8, 9}, {1, 3, 6, 7, 9, 4, 10, 5, 6}, {3, 5, 1}};
    for (auto& t : tests) {
        vector<int> copy = t;
        cout << Solution().lengthOfLIS(copy) << "\n";
    }
}
```

@@ expected
4
4
1
1
3
6
2
