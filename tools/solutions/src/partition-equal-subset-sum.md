@@ meta
id: partition-equal-subset-sum
title: Partition Equal Subset Sum
leetcode: 416
difficulty: Medium
pattern: 76-subset-sum
related: 74-01-knapsack, 75-unbounded-knapsack, 69-subsets

@@ statement
Given an array `nums` of **positive** integers, return `true` if you can split it into **two groups with equal sums**, otherwise `false`.

Every element must go into exactly one of the two groups.

@@ examples
**Example 1**
```text
Input:  nums = [1, 5, 11, 5]
Output: true
Why:    [1, 5, 5] and [11] both sum to 11
```

**Example 2**
```text
Input:  nums = [1, 2, 3, 5]
Output: false
Why:    the total is 11 — odd — so two equal halves are impossible
```

**Example 3**
```text
Input:  nums = [1, 2, 5]
Output: false
Why:    total 8, half is 4, but no subset of {1, 2, 5} sums to 4
```

@@ constraints
- `1 <= nums.length <= 200`
- `1 <= nums[i] <= 100`
- So the total is at most `20,000` and half of it at most `10,000`.

@@ recognition
This is the **Subset Sum** pattern in disguise. If the two groups have equal sums, each one sums to exactly **half the total**. So the question becomes: *"Is there a subset of `nums` that sums to `S = total / 2`?"* — the other group is automatically everything else and also sums to `S`.

Each number is used **at most once** (it goes into one group), which makes this a **0/1 knapsack** feasibility question. The values are small (`S ≤ 10⁴`), so a DP over "which sums are reachable" is affordable — and that DP is what the problem is really testing.

@@ signals
- "Split / partition into **two** groups with equal (or closest) sums."
- Each item is used **exactly once** — a take-it-or-leave-it choice per element.
- Values are **small positive integers** (≤ 100) and `n` ≤ 200: the **sum** is a small number you can index.
- `2ⁿ` subsets is far too many, but the number of distinct **sums** is small.

@@ recognize
Ask yourself: **"Can I rephrase the question as 'can some subset hit an exact total?'"** If yes, and the total is small, keep a boolean table `dp[s]` = "some subset of the numbers seen so far sums to `s`".

Look-alikes:
- *Target Sum* (LC 494) — assigning `+`/`−` signs is the same as choosing a subset `P` with `sum(P) = (total + target) / 2`; count the ways.
- *Last Stone Weight II* (LC 1049) — split into two piles as **close** as possible: find the largest reachable sum ≤ `total / 2`.
- *Partition to K Equal Sum Subsets* (LC 698) — the K-group generalization; needs backtracking or bitmask DP.

The loop direction is the trap: **right-to-left** means each number is used once (0/1); **left-to-right** means unlimited reuse (that's Coin Change territory).

@@ interview
**You (clarify):** "All numbers are positive? Every number must be used?" — *Yes, positive, and every number goes into one of the two groups.*

**You (reframe):** "If both groups have equal sum, each is `total / 2`. So if the total is **odd**, I can return false immediately. Otherwise the question is: does some subset sum to `S = total / 2`?"

**You (brute force first):** "For each number I either take it or not — that's `2ⁿ` subsets. With n = 200 that's way too many."

**You (find the bottleneck):** "The recursion `can(i, remaining)` only depends on two numbers: the index and the remaining sum. `i` has 200 values, `remaining` has at most 10⁴. So there are only about 2 million distinct states — memoize them."

**You (optimize):** "Bottom-up, I only need one row: `dp[s]` = some subset of the numbers so far sums to `s`. For each number `x`, I set `dp[s] |= dp[s − x]` for `s` from `S` **down to** `x`."

**Interviewer:** "Why downwards?"

**You:** "So that `dp[s − x]` still describes subsets **without** `x`. If I went upward, `dp[s − x]` might already include `x` from this same pass, and I'd be using `x` twice. With `[1, 2, 5]` and target 4, going upward with `x = 1` would mark 2, 3 and 4 as reachable using 1 + 1 + 1 + 1 — wrong."

**You (complexity):** "O(n · S) time — at most 200 × 10⁴ = 2 million updates — and O(S) space."

@@ approach brute
@@ .title
Take it or leave it (recursion)
@@ .summary
Include/exclude each number recursively
@@ .goal
After the reframe (find a subset summing to `S = total / 2`), check **every** subset by deciding, for each number, whether it goes into our group or not.
@@ .intuition
**Step 1 — the reframe.** Two groups with equal sums each sum to `total / 2`. If the total is odd, stop: impossible. Otherwise we only need to build **one** group that sums to `S = total / 2`; the leftovers form the other group and automatically sum to `S` too.

**Step 2 — the choice.** Walk the numbers one by one. For each number you have exactly two options:
- **Take it** — it goes into our group, so the amount still needed drops by that number.
- **Leave it** — it goes to the other group; the amount needed stays the same.

If the amount still needed ever hits exactly **0**, we've built our group. If we run out of numbers first, this path failed. Try both options at every number and see if any path works.
@@ .steps
Compute `total`. If it's odd, return `false`. Let `S = total / 2`.
Define `can(i, rem)`: can some subset of `nums[i:]` sum to exactly `rem`?
If `rem == 0`, return `true`. If `i == n`, return `false`.
**Take** `nums[i]` (only if `nums[i] ≤ rem`): if `can(i + 1, rem − nums[i])` is true, return `true`.
**Leave** it: return `can(i + 1, rem)`.
Answer: `can(0, S)`.
@@ .whyWorks
Every subset is described by a sequence of `n` take/leave decisions, and the recursion explores both branches at every index, so **every subset** is considered. A branch returns `true` exactly when its chosen numbers sum to `S` (we subtract each taken number from `rem` and succeed at `rem == 0`). Skipping "take" when `nums[i] > rem` is safe because all numbers are positive — overshooting can never come back down.

The odd-total shortcut is exact: two equal integer halves always add up to an even number.
@@ .dryRun
`nums = [1, 2, 5]`, total = 8 (even), `S = 4`. The whole decision tree (`can(i, rem)`):

```text
can(0, 4)
├── take 1  → can(1, 3)
│   ├── take 2  → can(2, 1)
│   │   └── 5 > 1, leave → can(3, 1): out of numbers → false
│   └── leave 2 → can(2, 3)
│       └── 5 > 3, leave → can(3, 3): out of numbers → false
└── leave 1 → can(1, 4)
    ├── take 2  → can(2, 2)
    │   └── 5 > 2, leave → can(3, 2) → false
    └── leave 2 → can(2, 4)
        └── 5 > 4, leave → can(3, 4) → false
```

Every leaf fails → **false**. The subsets tried were `{1,2}`, `{1}`, `{2}`, `{}` — sums 3, 1, 2, 0 — none is 4.

`nums = [1, 5, 11, 5]`, `S = 11`: take 1 → take 5 (rem 5) → 11 is too big, leave → take 5 → rem 0 → **true** (`{1, 5, 5}`).
@@ .time
O(2ⁿ)
@@ .space
O(n)
@@ .complexity
Each number creates up to two branches, and the tree is `n` levels deep → up to `2ⁿ` leaves, each reached by O(1) work per level along the way → **O(2ⁿ)** (the tree has fewer than `2ⁿ⁺¹` nodes in total).

For `n = 30` that's a billion paths; for the real limit `n = 200`, `2²⁰⁰` ≈ 1.6·10⁶⁰.

The recursion stack is at most `n` deep → **O(n)** space.
@@ .bottleneck
Different paths lead to the **same question**. In `[2, 2, 3, 5]` with `S = 6`, "take the first 2, leave the second" and "leave the first 2, take the second" both arrive at `can(2, 4)` — and the whole subtree below it is solved twice. In general many different subsets of the first `i` numbers have the same sum, and each one re-solves `can(i, rem)` from scratch.

But `can` only depends on **two small numbers**: `i` (≤ 200) and `rem` (≤ 10⁴). There are at most `n · (S + 1)` different questions — about 2 million — yet `2ⁿ` paths ask them.
@@ .improve
Cache `can(i, rem)` in a table the first time it's computed. Every repeated question becomes an O(1) lookup, and the total work is bounded by the number of distinct states, `n · S`. That's **memoization**.
@@ .code
```go
// canPartition tries "take" and "leave" for every number.
func canPartition(nums []int) bool {
    total := 0
    for _, x := range nums {
        total += x
    }
    if total%2 == 1 {
        return false // two equal halves need an even total
    }
    n := len(nums)
    var can func(i, rem int) bool
    can = func(i, rem int) bool {
        if rem == 0 {
            return true // our group is complete
        }
        if i == n {
            return false // out of numbers
        }
        if nums[i] <= rem && can(i+1, rem-nums[i]) { // take nums[i]
            return true
        }
        return can(i+1, rem) // leave nums[i]
    }
    return can(0, total/2)
}
```
```python
def canPartition(nums):
    total = sum(nums)
    if total % 2 == 1:
        return False                       # two equal halves need an even total
    n = len(nums)

    def can(i, rem):
        if rem == 0:
            return True                    # our group is complete
        if i == n:
            return False                   # out of numbers
        if nums[i] <= rem and can(i + 1, rem - nums[i]):   # take nums[i]
            return True
        return can(i + 1, rem)             # leave nums[i]

    return can(0, total // 2)
```
```java
class Solution {
    public boolean canPartition(int[] nums) {
        int total = 0;
        for (int x : nums) total += x;
        if (total % 2 == 1) return false;             // two equal halves need an even total
        return can(nums, 0, total / 2);
    }

    private boolean can(int[] nums, int i, int rem) {
        if (rem == 0) return true;                    // our group is complete
        if (i == nums.length) return false;           // out of numbers
        if (nums[i] <= rem && can(nums, i + 1, rem - nums[i])) return true;   // take
        return can(nums, i + 1, rem);                 // leave
    }
}
```
```cpp
#include <vector>
using namespace std;

class Solution {
public:
    bool canPartition(vector<int>& nums) {
        int total = 0;
        for (int x : nums) total += x;
        if (total % 2 == 1) return false;             // two equal halves need an even total
        return can(nums, 0, total / 2);
    }

private:
    bool can(const vector<int>& nums, int i, int rem) {
        if (rem == 0) return true;                    // our group is complete
        if (i == (int)nums.size()) return false;      // out of numbers
        if (nums[i] <= rem && can(nums, i + 1, rem - nums[i])) return true;   // take
        return can(nums, i + 1, rem);                 // leave
    }
};
```

@@ approach better
@@ .title
Memoize (index, remaining)
@@ .summary
Cache can(i, rem) in an n × S table
@@ .goal
Keep the same take/leave recursion, but answer each distinct question `can(i, rem)` **only once**.
@@ .intuition
**What was wasteful?** `can(i, rem)` asks: *"using only the numbers from index `i` onward, can I make exactly `rem`?"* The answer doesn't care **which** earlier numbers were taken — only how much is still needed. Yet brute force re-solves it for every path that arrives with the same `(i, rem)`.

**The fix:** a table `memo[i][rem]` with three possible values: *unknown*, *true*, *false*. Before working on `(i, rem)`, check the table. After working it out, write the answer in.

The number of different `(i, rem)` pairs is at most `n × (S + 1)`. However many paths there are, that's the most real work we can ever do.
@@ .steps
If the total is odd, return `false`; let `S = total / 2`.
Create `memo` with `n` rows and `S + 1` columns, all *unknown*.
`can(i, rem)`: if `rem == 0` → `true`; if `i == n` → `false`.
If `memo[i][rem]` is known, return it.
Otherwise compute `take` (if `nums[i] ≤ rem`) **or** `leave`, exactly as in brute force.
Store the result in `memo[i][rem]` and return it. Answer: `can(0, S)`.
@@ .whyWorks
`can(i, rem)` is a pure function of `(i, rem)`: same arguments, same answer, regardless of the path. So storing and reusing the answer returns exactly what the brute-force recursion would have recomputed. Correctness carries over unchanged from the brute force; the memo only removes repeated work.
@@ .dryRun
`nums = [2, 2, 3, 5]`, total 12, `S = 6`. States in the order they **finish** (base cases `rem == 0` / `i == 4` aren't stored):

| # | state `can(i, rem)` | take nums[i]? | leave → | result |
|---|---|---|---|---|
| 1 | `can(3, 2)` | 5 > 2, no | `can(4, 2)` = F | **F** |
| 2 | `can(2, 2)` | 3 > 2, no | `can(3, 2)` = F (#1) | **F** |
| 3 | `can(3, 1)` | 5 > 1, no | `can(4, 1)` = F | **F** |
| 4 | `can(3, 4)` | 5 > 4, no | `can(4, 4)` = F | **F** |
| 5 | `can(2, 4)` | take 3 → `can(3, 1)` = F (#3) | `can(3, 4)` = F (#4) | **F** |
| 6 | `can(1, 4)` | take 2 → `can(2, 2)` = F (#2) | `can(2, 4)` = F (#5) | **F** |
| 7 | `can(3, 3)` | 5 > 3, no | `can(4, 3)` = F | **F** |
| 8 | `can(3, 6)` | take 5 → `can(4, 1)` = F | `can(4, 6)` = F | **F** |
| 9 | `can(2, 6)` | take 3 → `can(3, 3)` = F (#7) | `can(3, 6)` = F (#8) | **F** |
| 10 | `can(1, 6)` | take 2 → `can(2, 4)` **memo hit: F** | `can(2, 6)` = F (#9) | **F** |
| 11 | `can(0, 6)` | take 2 → `can(1, 4)` = F (#6) | `can(1, 6)` = F (#10) | **F** |

Answer: **false**. Row 10 is the payoff: "take first 2, leave second" and "leave first 2, take second" both reach `can(2, 4)`, and the second time it's a single table read instead of a whole subtree.
@@ .time
O(n · S)
@@ .space
O(n · S)
@@ .complexity
- Distinct states: `i ∈ [0, n)` and `rem ∈ [0, S]` → at most `n · (S + 1)`.
- Each state does O(1) work besides its (at most two) recursive calls, which are either new states (counted separately) or memo hits.
- Time **O(n · S)**: for `n = 200`, `S = 10⁴`, about **2 million** states.

Space: the `n × (S + 1)` memo table → **O(n · S)** (2 million cells), plus the recursion stack of depth up to `n`.
@@ .tradeoffs
- **Exponential → O(n · S)**. Note this is *pseudo-polynomial*: it depends on the **values** (through `S`), not only on `n`. With values up to 10⁹ it would be useless.
- **Memory: O(n · S)** — 2 million entries at the limits. Fine here, but it's much more than needed.
- **Recursion depth `n`** (200 here — fine, but it grows with `n`).
@@ .bottleneck
Look at what `can(i, …)` actually reads: only row `i + 1`. Every row only ever needs the row right after it, yet we keep all `n` rows alive. And the recursion adds call overhead and stack depth on top.
@@ .improve
Flip it to bottom-up and keep a **single row**: `dp[s]` = "some subset of the numbers processed so far sums to `s`". Process one number at a time and update the row **in place** — iterating `s` from right to left so each number is used at most once. Space drops from `n · S` to `S`.
@@ .code
```go
// canPartition memoizes can(i, rem): 0 = unknown, 1 = true, 2 = false.
func canPartition(nums []int) bool {
    total := 0
    for _, x := range nums {
        total += x
    }
    if total%2 == 1 {
        return false
    }
    n, S := len(nums), total/2
    memo := make([][]int8, n)
    for i := range memo {
        memo[i] = make([]int8, S+1)
    }
    var can func(i, rem int) bool
    can = func(i, rem int) bool {
        if rem == 0 {
            return true
        }
        if i == n {
            return false
        }
        if memo[i][rem] != 0 {
            return memo[i][rem] == 1 // solved before
        }
        ok := (nums[i] <= rem && can(i+1, rem-nums[i])) || can(i+1, rem)
        if ok {
            memo[i][rem] = 1
        } else {
            memo[i][rem] = 2
        }
        return ok
    }
    return can(0, S)
}
```
```python
def canPartition(nums):
    total = sum(nums)
    if total % 2 == 1:
        return False
    n, S = len(nums), total // 2
    memo = [[None] * (S + 1) for _ in range(n)]   # None = unknown

    def can(i, rem):
        if rem == 0:
            return True
        if i == n:
            return False
        if memo[i][rem] is not None:
            return memo[i][rem]                # solved before
        ok = (nums[i] <= rem and can(i + 1, rem - nums[i])) or can(i + 1, rem)
        memo[i][rem] = ok
        return ok

    return can(0, S)
```
```java
class Solution {
    private int[] nums;
    private byte[][] memo;                            // 0 = unknown, 1 = true, 2 = false

    public boolean canPartition(int[] nums) {
        int total = 0;
        for (int x : nums) total += x;
        if (total % 2 == 1) return false;
        this.nums = nums;
        memo = new byte[nums.length][total / 2 + 1];
        return can(0, total / 2);
    }

    private boolean can(int i, int rem) {
        if (rem == 0) return true;
        if (i == nums.length) return false;
        if (memo[i][rem] != 0) return memo[i][rem] == 1;   // solved before
        boolean ok = (nums[i] <= rem && can(i + 1, rem - nums[i])) || can(i + 1, rem);
        memo[i][rem] = (byte) (ok ? 1 : 2);
        return ok;
    }
}
```
```cpp
#include <vector>
using namespace std;

class Solution {
public:
    bool canPartition(vector<int>& nums) {
        int total = 0;
        for (int x : nums) total += x;
        if (total % 2 == 1) return false;
        memo.assign(nums.size(), vector<signed char>(total / 2 + 1, 0));  // 0 = unknown
        return can(nums, 0, total / 2);
    }

private:
    vector<vector<signed char>> memo;                 // 1 = true, 2 = false

    bool can(const vector<int>& nums, int i, int rem) {
        if (rem == 0) return true;
        if (i == (int)nums.size()) return false;
        if (memo[i][rem] != 0) return memo[i][rem] == 1;   // solved before
        bool ok = (nums[i] <= rem && can(nums, i + 1, rem - nums[i])) || can(nums, i + 1, rem);
        memo[i][rem] = ok ? 1 : 2;
        return ok;
    }
};
```

@@ approach optimal
@@ .title
1-D reachable-sums DP (right to left)
@@ .summary
dp[s] |= dp[s − x], s descending
@@ .goal
Track the set of **sums that some subset can make**, one number at a time, in a single boolean array of size `S + 1` — no recursion, no 2-D table.
@@ .insight
We don't care *which* subset makes a sum — only *whether* some subset does. So the whole state after processing some numbers is just the set of reachable sums, a boolean row `dp[0..S]`. Adding number `x` makes every old reachable sum `s` also reachable as `s + x`. Updating the row **from right to left** guarantees each `x` is added at most once.
@@ .intuition
Keep a row of light bulbs numbered `0 … S`. Bulb `s` is **on** if some subset of the numbers seen so far sums to `s`.

- Start: only bulb `0` is on (the empty subset).
- For each number `x`: for every bulb `s` that was on **before** this number, turn on bulb `s + x` too ("that subset, plus `x`").
- At the end, check bulb `S`.

**Why go right to left?** We update the row in place. When we set `dp[s] |= dp[s − x]`, we need `dp[s − x]` to mean "reachable **without** `x`". Going downward, `s − x < s` hasn't been touched yet in this pass, so it still has its old meaning. Going upward, `dp[s − x]` may have **just** been turned on by `x` itself — and we'd be using `x` twice.

Example: `[1, 2, 5]`, `S = 4`. Upward with `x = 1`: `dp[1]` on, then `dp[2]` from `dp[1]`, `dp[3]`, `dp[4]`… → "true" using `1 + 1 + 1 + 1`. Wrong! Downward, `x = 1` lights only `dp[1]`.

(Upward iteration is exactly the right thing when items **can** be reused — that's the unbounded knapsack / Coin Change loop.)
@@ .steps
Compute `total`; if it's odd, return `false`. Let `S = total / 2`.
Create `dp[0..S]`, all `false`, and set `dp[0] = true`.
For each number `x` in `nums`:
For `s` from `S` **down to** `x`: `dp[s] = dp[s] or dp[s − x]`.
Return `dp[S]`.
@@ .whyWorks
**Invariant:** after processing the first `k` numbers, `dp[s]` is true **iff** some subset of those `k` numbers sums to `s` (for `0 ≤ s ≤ S`).

- `k = 0`: only the empty subset exists, sum 0. ✓
- Adding `x`: a subset of the first `k + 1` numbers either **leaves** `x` (sum reachable before → `dp[s]` already true) or **takes** `x` (the rest sums to `s − x` using the first `k` numbers → old `dp[s − x]`). So new `dp[s] = old dp[s] or old dp[s − x]`.
- In the descending loop, when we write `dp[s]` we read `dp[s − x]` with `s − x < s`, which this pass hasn't written yet — so it is still the **old** value. Exactly the recurrence. (For `s < x`, taking `x` is impossible, so those cells are correctly left alone.)

Sums above `S` are never needed (all numbers positive), so capping the row at `S` loses nothing. At the end `dp[S]` answers "is there a subset summing to half?"
@@ .dryRun
`nums = [1, 5, 11, 5]`, total 22, `S = 11`. Showing the reachable sums (the indices where `dp` is true):

| number x | writes in this pass (s from 11 down to x) | reachable sums after |
|---|---|---|
| start | — | `{0}` |
| 1 | `dp[1] ← dp[0]` | `{0, 1}` |
| 5 | `dp[6] ← dp[1]`, `dp[5] ← dp[0]` | `{0, 1, 5, 6}` |
| 11 | `dp[11] ← dp[0]` | `{0, 1, 5, 6, 11}` |
| 5 | `dp[11] ← dp[6]` (already on), `dp[10] ← dp[5]`, `dp[6] ← dp[1]` (already), `dp[5] ← dp[0]` (already) | `{0, 1, 5, 6, 10, 11}` |

`dp[11]` is true → **true** (`{11}` vs `{1, 5, 5}`).

**Why not upward?** `nums = [1, 2, 5]`, `S = 4`:

| pass | direction | after `x = 1` | after `x = 2` | after `x = 5` | `dp[4]` |
|---|---|---|---|---|---|
| ✗ | upward | `{0,1,2,3,4}` (1 reused!) | same | same | **true — wrong** |
| ✓ | downward | `{0, 1}` | `{0, 1, 2, 3}` | `{0, 1, 2, 3}` (5 > 4) | **false — correct** |
@@ .visual
{"array":["T","F","F","F","F","F","F","F","F","F","F","F"],"caption":"dp[0..11] for nums = [1, 5, 11, 5], S = 11 (T = some subset makes this sum)","steps":[
 {"ok":[0],"note":"Start: only the empty subset exists, so only sum 0 is reachable.","state":"reachable = {0}"},
 {"array":["T","T","F","F","F","F","F","F","F","F","F","F"],"ok":[0,1],"hl":[1],"ptr":{"s":1},"note":"x = 1: s runs 11 → 1. Only dp[1 − 1] = dp[0] is on, so dp[1] turns on.","state":"reachable = {0, 1}"},
 {"array":["T","T","F","F","F","T","T","F","F","F","F","F"],"ok":[0,1,5,6],"hl":[5,6],"ptr":{"s":5},"note":"x = 5: going DOWN, dp[6] ← dp[1] and dp[5] ← dp[0]. When we write dp[6], dp[1] still means 'without this 5'.","state":"reachable = {0, 1, 5, 6}"},
 {"array":["T","T","F","F","F","T","T","F","F","F","F","T"],"ok":[0,1,5,6,11],"hl":[11],"ptr":{"s":11},"note":"x = 11: only s = 11 is in range; dp[11] ← dp[0]. Sum 11 is reachable ({11}).","state":"reachable = {0, 1, 5, 6, 11}"},
 {"array":["T","T","F","F","F","T","T","F","F","F","T","T"],"ok":[0,1,5,6,10,11],"hl":[10],"ptr":{"s":10},"note":"x = 5 (second one): dp[10] ← dp[5] turns on (5 + 5). Others were already on.","state":"reachable = {0, 1, 5, 6, 10, 11}"},
 {"array":["T","T","F","F","F","T","T","F","F","F","T","T"],"ok":[11],"ptr":{"S":11},"note":"dp[11] is on → a subset sums to half the total → true. The rest of the numbers form the other half.","state":"answer = true"}
]}
@@ .time
O(n · S)
@@ .space
O(S)
@@ .complexity
- For each of the `n` numbers, the inner loop runs at most `S` times with O(1) work → **O(n · S)**: at most `200 × 10⁴ = 2·10⁶` updates. This is the **same** Big-O time as memoization.
- One boolean row of `S + 1` cells → **O(S)** space (10⁴ booleans instead of 2 million memo cells), and **no recursion**.

What improves over memoization is memory (`n · S` → `S`), the absence of recursion and function-call overhead, and a tight cache-friendly loop. Like memoization, it's **pseudo-polynomial**: fast because the values are small.
@@ .bottleneck
- Still depends on `S`. If values were up to 10⁹, the row would be impossibly large; you'd need meet-in-the-middle (for small `n`) instead.
- Answers yes/no only. To output the actual groups, keep a 2-D table (or the step at which each sum first became reachable) and walk back.
- Possible speed-ups: return early once `dp[S]` turns on; or use a **bitset** (`bits |= bits << x`) to process 64 sums per machine word — same Big-O, ~64× faster in practice.
@@ .edgeCases
**Odd total** (`[1, 2, 3, 5]`, total 11): return false before building anything.
**Single element** (`[100]`): total 100, `S = 50`, but no subset sums to 50 → false. (One element can never be split.)
**Two equal numbers** (`[1, 1]`): `S = 1`, `dp[1]` turns on → true.
**A number bigger than S** (`[1, 5, 11, 5]` has 11 = S; with `[1, 2, 5]`, 5 > S = 4): the inner loop `S..x` is empty, so it's skipped — correct, since it can't fit in a half.
**Even total but impossible** (`[1, 2, 5]`): the DP is needed; the parity check alone isn't enough.
**Wrong loop direction**: iterating `s` upward silently reuses numbers and returns true for `[1, 2, 5]`.
@@ .code
```go
// canPartition keeps dp[s] = "some subset of the numbers so far sums to s".
func canPartition(nums []int) bool {
    total := 0
    for _, x := range nums {
        total += x
    }
    if total%2 == 1 {
        return false // two equal halves need an even total
    }
    S := total / 2
    dp := make([]bool, S+1)
    dp[0] = true // the empty subset
    for _, x := range nums {
        for s := S; s >= x; s-- { // RIGHT to LEFT: each number used at most once
            if dp[s-x] {
                dp[s] = true
            }
        }
    }
    return dp[S]
}
```
```python
def canPartition(nums):
    total = sum(nums)
    if total % 2 == 1:
        return False                       # two equal halves need an even total
    S = total // 2
    dp = [False] * (S + 1)
    dp[0] = True                           # the empty subset
    for x in nums:
        for s in range(S, x - 1, -1):      # RIGHT to LEFT: each number used at most once
            if dp[s - x]:
                dp[s] = True
    return dp[S]
```
```java
class Solution {
    public boolean canPartition(int[] nums) {
        int total = 0;
        for (int x : nums) total += x;
        if (total % 2 == 1) return false;             // two equal halves need an even total
        int S = total / 2;
        boolean[] dp = new boolean[S + 1];
        dp[0] = true;                                 // the empty subset
        for (int x : nums) {
            for (int s = S; s >= x; s--) {            // RIGHT to LEFT: use x at most once
                if (dp[s - x]) dp[s] = true;
            }
        }
        return dp[S];
    }
}
```
```cpp
#include <vector>
using namespace std;

class Solution {
public:
    bool canPartition(vector<int>& nums) {
        int total = 0;
        for (int x : nums) total += x;
        if (total % 2 == 1) return false;             // two equal halves need an even total
        int S = total / 2;
        vector<bool> dp(S + 1, false);
        dp[0] = true;                                 // the empty subset
        for (int x : nums) {
            for (int s = S; s >= x; --s) {            // RIGHT to LEFT: use x at most once
                if (dp[s - x]) dp[s] = true;
            }
        }
        return dp[S];
    }
};
```

@@ harness
```python post
tests = [[1, 5, 11, 5], [1, 2, 3, 5], [1, 1], [2, 2, 3, 5], [1, 2, 5], [3, 3, 3, 4, 5], [100]]
for nums in tests:
    print("true" if canPartition(list(nums)) else "false")
```
```go post
import "fmt"

func main() {
    tests := [][]int{{1, 5, 11, 5}, {1, 2, 3, 5}, {1, 1}, {2, 2, 3, 5}, {1, 2, 5}, {3, 3, 3, 4, 5}, {100}}
    for _, t := range tests {
        fmt.Println(canPartition(append([]int(nil), t...)))
    }
}
```
```java post
public class Main {
    public static void main(String[] args) {
        int[][] tests = {{1, 5, 11, 5}, {1, 2, 3, 5}, {1, 1}, {2, 2, 3, 5}, {1, 2, 5}, {3, 3, 3, 4, 5}, {100}};
        for (int[] t : tests) {
            System.out.println(new Solution().canPartition(t.clone()));
        }
    }
}
```
```cpp post
#include <iostream>

int main() {
    vector<vector<int>> tests = {{1, 5, 11, 5}, {1, 2, 3, 5}, {1, 1}, {2, 2, 3, 5}, {1, 2, 5}, {3, 3, 3, 4, 5}, {100}};
    for (auto& t : tests) {
        vector<int> copy = t;
        cout << (Solution().canPartition(copy) ? "true" : "false") << "\n";
    }
}
```

@@ expected
true
false
true
false
false
true
false
