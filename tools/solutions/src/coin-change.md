@@ meta
id: coin-change
title: Coin Change
leetcode: 322
difficulty: Medium
pattern: 77-coin-change
related: 75-unbounded-knapsack, 74-01-knapsack, 61-graph-bfs

@@ statement
You are given an array `coins` of **distinct** coin denominations and an integer `amount`.

Return the **fewest number of coins** needed to make up exactly `amount`. You have an **unlimited supply** of every coin. If the amount cannot be made with these coins, return `-1`.

@@ examples
**Example 1**
```text
Input:  coins = [1, 2, 5], amount = 11
Output: 3
Why:    5 + 5 + 1 = 11, and no two coins add up to 11
```

**Example 2**
```text
Input:  coins = [2], amount = 3
Output: -1
Why:    with only 2s you can make even amounts, never 3
```

**Example 3**
```text
Input:  coins = [1, 3, 4], amount = 6
Output: 2
Why:    3 + 3. (Grabbing the biggest coin first gives 4 + 1 + 1 = 3 coins — wrong!)
```

@@ constraints
- `1 <= coins.length <= 12`
- `1 <= coins[i] <= 2^31 - 1`
- `0 <= amount <= 10^4`
- All coin values are distinct; each coin can be used any number of times.

@@ recognition
This is the **Coin Change** pattern — the textbook case of *unbounded knapsack* DP. We want the **minimum** of something (coin count), every coin can be **reused**, and the problem has a clean recursive shape: *any* way to pay `amount` ends with some last coin `c`, and what's left is a smaller instance of the same problem — paying `amount − c`.

The giveaway that this needs DP and not greedy: the denominations are **arbitrary**. "Always take the largest coin" only works for specially designed currency systems. With `[1, 3, 4]` and amount `6`, greedy picks `4 + 1 + 1` (3 coins) but `3 + 3` (2 coins) is better. Once greedy is off the table, we must consider *every* last coin — and the only thing that makes that affordable is remembering answers to sub-amounts.

@@ signals
- "**Fewest** / **minimum number** of items to reach an exact total."
- Items can be used **unlimited** times ("infinite supply").
- An **exact** target sum (`amount`) that is small enough to index an array (≤ 10⁴).
- Greedy looks tempting but the item values are **arbitrary**, not a nice currency.
- Variants ask "how many ways" instead of "how few" — same table, different combine step.

@@ recognize
Ask yourself: **"Can every solution be split into *one last choice* + *a smaller version of the same problem*? And is the 'smaller version' just a number I can index?"** If yes, the state is that number (here, the remaining amount) and you fill a table over it.

The same shape in disguise:
- *Perfect Squares* (LC 279) — "coins" are `1, 4, 9, 16, …`; fewest squares that sum to `n`.
- *Minimum Cost For Tickets* (LC 983) — the "coins" are 1-, 7- and 30-day passes covering days.
- *Coin Change II* (LC 518) — count the **ways** instead of minimizing; the loop order now matters (coins outer = combinations).

You can also see it as a **shortest path**: amounts are nodes, each coin is an edge of weight 1 from `a` to `a + c`. The fewest coins is the BFS distance from `0` to `amount`.

@@ interview
**You (clarify):** "Are coins reusable? Can the amount be 0? What do I return when it's impossible?" — *Unlimited reuse, amount can be 0 (answer 0), return −1 if impossible.*

**You (greedy check):** "My first instinct is greedy — take the biggest coin that fits. But with `[1, 3, 4]` and 6, greedy gives `4+1+1` = 3 coins, while `3+3` = 2. So greedy is wrong for arbitrary coins; I need to consider every option."

**You (brute force first):** "Every solution ends with some last coin `c`. So `fewest(a) = 1 + min over c of fewest(a − c)`, with `fewest(0) = 0`. Plain recursion tries every coin at every level — that's exponential, roughly `k^(amount / smallest coin)` calls."

**You (find the bottleneck):** "The recursion keeps re-solving the same sub-amounts. With `[1, 2, 5]` and 11, `fewest(9)` is reached by `11→10→9`, by `11→9`, and many other routes. But there are only `amount + 1` distinct sub-amounts. If I cache each one, the work collapses."

**You (the idea):** "Memoize `fewest(a)` — that's O(amount · k). Then, since `fewest(a)` only depends on smaller amounts, I can fill a table bottom-up from 0 to `amount`. Same time, but no recursion, so no stack-depth issue at amount 10⁴."

**Interviewer:** "Why initialize the table with `amount + 1`?"

**You:** "It's my 'infinity'. No real answer can use more than `amount` coins (the smallest coin is at least 1), so `amount + 1` means 'unreachable'. It's also safe to add 1 to without overflowing, unlike `INT_MAX`. At the end, if `dp[amount]` is still `amount + 1`, I return −1."

**You (complexity):** "`amount` cells, each tries `k` coins → O(amount · k) time, O(amount) space. For amount 10⁴ and 12 coins that's 120 thousand steps."

**You (test):** "`[1, 3, 4]`, 6: `dp = [0, 1, 2, 1, 1, 2, 2]` → 2. ✓ And `[2]`, 3: `dp[3]` stays at the sentinel → −1. ✓"

@@ approach brute
@@ .title
Recursion: try every last coin
@@ .summary
Recurse on every coin choice
@@ .goal
Find the fewest coins that sum **exactly** to `amount`. Before worrying about speed, let's write down a rule that is *obviously* correct and turn it straight into code.
@@ .intuition
**Why not just grab the biggest coin?** It's the natural first idea, and it works for real money. But try `coins = [1, 3, 4]`, `amount = 6`:

- Greedy: take 4 (left 2), take 1 (left 1), take 1 → `4 + 1 + 1` = **3 coins**.
- Better: `3 + 3` = **2 coins**.

Grabbing 4 looked good locally but forced us into two 1s. So we can't commit to any single coin early — we have to **try them all**.

**The recursive idea.** Think about the *last* coin you put down. It must be one of the `k` coins. If it's `c`, then the coins before it must pay exactly `amount − c` — and they should do that as cheaply as possible. So:

`fewest(a) = 1 + min over every coin c ≤ a of fewest(a − c)`

with `fewest(0) = 0` (paying nothing needs no coins). If no coin leads anywhere, `a` is impossible (`−1`).

That's the whole algorithm: at every amount, try every coin, recurse, keep the best.
@@ .steps
Define `fewest(rem)` = fewest coins to pay exactly `rem`, or `−1` if impossible.
Base case: `fewest(0) = 0`.
For every coin `c` with `c ≤ rem`, compute `sub = fewest(rem − c)`.
If `sub` is not `−1`, the candidate answer is `sub + 1`; keep the smallest candidate.
If no coin gave a valid candidate, return `−1`.
The answer is `fewest(amount)`.
@@ .whyWorks
Take any optimal way to pay `rem`. It has some last coin `c`. The other coins pay `rem − c`, and they must do so with the fewest possible coins — if they didn't, swapping in a cheaper way to pay `rem − c` would give a cheaper way to pay `rem`, contradicting optimality. (This is **optimal substructure**.)

Our recursion tries **every** possible last coin and, for each one, gets the true optimum for the rest. So the true answer is one of the candidates we compare, and we return the minimum. Base case `rem = 0` is correct, and each call works on a strictly smaller amount (coins are ≥ 1), so the recursion always ends.
@@ .dryRun
`coins = [1, 3, 4]`, `amount = 6`. Part of the recursion tree (each node is a call `fewest(rem)`, each edge is "use this coin"):

```text
                        fewest(6)
            ┌──────────────┼───────────────┐
         −1 │           −3 │            −4 │
        fewest(5)       fewest(3)       fewest(2)
       ┌───┼────┐        ┌───┐             │ −1
      −1  −3   −4       −1  −3          fewest(1)
       │   │    │        │   │              │ −1
   f(4) f(2) f(1)      f(2) f(0)=0        f(0)=0
     ⋮    ⋮    ⋮         ⋮
```

`fewest(2)` alone is computed **three** times in just this picture (under 6→2, 6→5→2 and 6→3→2), and each time it re-explores its own subtree.

Results bubble up:

| call | candidates (coin → 1 + fewest(rem − coin)) | result |
|---|---|---|
| `fewest(1)` | 1 → 1 + f(0) = 1 | **1** |
| `fewest(2)` | 1 → 1 + f(1) = 2 | **2** |
| `fewest(3)` | 1 → 1 + f(2) = 3, 3 → 1 + f(0) = 1 | **1** |
| `fewest(4)` | 1 → 1 + f(3) = 2, 3 → 1 + f(1) = 2, 4 → 1 + f(0) = 1 | **1** |
| `fewest(5)` | 1 → 1 + f(4) = 2, 3 → 1 + f(2) = 3, 4 → 1 + f(1) = 2 | **2** |
| `fewest(6)` | 1 → 1 + f(5) = 3, 3 → 1 + f(3) = **2**, 4 → 1 + f(2) = 3 | **2** |

Answer: **2** (`3 + 3`).
@@ .time
O(k^(amount/minCoin))
@@ .space
O(amount/minCoin)
@@ .complexity
Every call loops over all `k` coins and can make up to `k` recursive calls. The deepest chain of calls uses the smallest coin every time, so the tree is up to `amount / minCoin` levels deep. A tree with branching factor `k` and depth `d` has up to `k^d` nodes:

**O(k^(amount / minCoin))** time.

To feel it: with `coins = [1, 2]` the number of calls grows like the Fibonacci numbers (`f(a)` calls `f(a−1)` and `f(a−2)`). For `amount = 50` that's already over **20 billion** calls. With `amount = 10⁴` it would never finish.

Space is the recursion stack: at most `amount / minCoin` frames → **O(amount / minCoin)**.
@@ .bottleneck
The tree is exponential, but look at what's *inside* it: every node is `fewest(rem)` for some `rem` between `0` and `amount`. There are only **`amount + 1` different questions**, yet we ask them billions of times.

`fewest(2)` always has the same answer no matter which path led to it — the coins used *before* reaching 2 don't change how to pay the remaining 2. We're throwing that answer away and recomputing it from scratch every time.
@@ .improve
Remember answers. The first time we compute `fewest(rem)`, store it in a `memo` array indexed by `rem`. Every later call with the same `rem` returns instantly. That turns billions of calls into at most `amount + 1` real computations — **memoization**.
@@ .code
```go
// coinChange tries every coin as the "last coin" at every amount.
func coinChange(coins []int, amount int) int {
    var fewest func(rem int) int
    fewest = func(rem int) int {
        if rem == 0 {
            return 0 // paying nothing needs no coins
        }
        best := -1
        for _, c := range coins {
            if c <= rem {
                sub := fewest(rem - c) // solve what is left after using c
                if sub != -1 && (best == -1 || sub+1 < best) {
                    best = sub + 1
                }
            }
        }
        return best // -1 if no coin worked
    }
    return fewest(amount)
}
```
```python
def coinChange(coins, amount):
    def fewest(rem):
        if rem == 0:
            return 0                       # paying nothing needs no coins
        best = -1
        for c in coins:
            if c <= rem:
                sub = fewest(rem - c)      # solve what is left after using c
                if sub != -1 and (best == -1 or sub + 1 < best):
                    best = sub + 1
        return best                        # -1 if no coin worked

    return fewest(amount)
```
```java
class Solution {
    public int coinChange(int[] coins, int amount) {
        return fewest(coins, amount);
    }

    private int fewest(int[] coins, int rem) {
        if (rem == 0) return 0;                       // paying nothing needs no coins
        int best = -1;
        for (int c : coins) {
            if (c <= rem) {
                int sub = fewest(coins, rem - c);     // solve what is left after using c
                if (sub != -1 && (best == -1 || sub + 1 < best)) best = sub + 1;
            }
        }
        return best;                                  // -1 if no coin worked
    }
}
```
```cpp
#include <vector>
using namespace std;

class Solution {
public:
    int coinChange(vector<int>& coins, int amount) {
        return fewest(coins, amount);
    }

private:
    int fewest(const vector<int>& coins, int rem) {
        if (rem == 0) return 0;                       // paying nothing needs no coins
        int best = -1;
        for (int c : coins) {
            if (c <= rem) {
                int sub = fewest(coins, rem - c);     // solve what is left after using c
                if (sub != -1 && (best == -1 || sub + 1 < best)) best = sub + 1;
            }
        }
        return best;                                  // -1 if no coin worked
    }
};
```

@@ approach better
@@ .title
Top-down memoization
@@ .summary
Same recursion, cache each sub-amount
@@ .goal
Keep the exact same recursive rule — it's correct — but make sure each sub-amount `rem` is solved **only once**.
@@ .intuition
**What was wasteful?** The answer to `fewest(rem)` depends **only on `rem`**, not on the path that led there. Yet brute force recomputed `fewest(2)` again and again from different branches.

**The fix:** keep a notebook `memo[rem]`. Before doing any work for `rem`, look in the notebook. If the answer is there, return it immediately. If not, compute it with the same rule as before, **write it down**, then return it.

The code is the brute force plus two lines: one "check the notebook" and one "write in the notebook". That's why memoization is usually the fastest way to turn a correct recursion into an efficient one.

We need a way to say "not computed yet" that's different from both a real answer (≥ 0) and "impossible" (`−1`). We use `−2`.
@@ .steps
Create `memo` of size `amount + 1`, every entry `−2` ("not computed yet").
Define `fewest(rem)`: if `rem == 0` return `0`.
If `memo[rem] != −2`, return `memo[rem]` — already solved.
Otherwise try every coin `c ≤ rem` exactly as in brute force, keeping the smallest valid `fewest(rem − c) + 1`.
Store the result (or `−1`) in `memo[rem]` and return it.
The answer is `fewest(amount)`.
@@ .whyWorks
Memoization doesn't change *what* we compute — only *how often*. `fewest(rem)` is a pure function of `rem`: same input, same output, every time. So returning a stored value gives exactly the answer the brute-force recursion would have recomputed. Correctness is inherited from the brute force; the memo just skips repeated work.
@@ .dryRun
`coins = [1, 3, 4]`, `amount = 6`. The calls dive down using coin 1 first (`f(6) → f(5) → … → f(0)`), then fill the memo on the way back up. So in each row, the coin-1 call is the one that *just* returned from the dive; **hit** means the answer came straight from the memo with no recursion at all.

| order | call | coin 1 | coin 3 | coin 4 | stored |
|---|---|---|---|---|---|
| 1 | `f(1)` | 1 + f(0) = 1 | — | — | `memo[1] = 1` |
| 2 | `f(2)` | 1 + f(1) = 2 | — | — | `memo[2] = 2` |
| 3 | `f(3)` | 1 + f(2) = 3 | 1 + f(0) = 1 | — | `memo[3] = 1` |
| 4 | `f(4)` | 1 + f(3) = 2 | 1 + f(1) **hit** = 2 | 1 + f(0) = 1 | `memo[4] = 1` |
| 5 | `f(5)` | 1 + f(4) = 2 | 1 + f(2) **hit** = 3 | 1 + f(1) **hit** = 2 | `memo[5] = 2` |
| 6 | `f(6)` | 1 + f(5) = 3 | 1 + f(3) **hit** = **2** | 1 + f(2) **hit** = 3 | `memo[6] = 2` |

Final memo: `[_, 1, 2, 1, 1, 2, 2]` → answer **2**. Each amount was really computed once; the 5 **hits** were single array reads instead of whole subtrees.
@@ .visual
{"array":[0,"–","–","–","–","–","–"],"caption":"memo[0..6] for coins = [1, 3, 4], amount = 6 (– = not computed yet; f(0) = 0 is the base case)","steps":[
 {"hl":[6],"ptr":{"call":6},"note":"f(6) is not in the memo. Try coin 1 first → call f(5), which calls f(4) … all the way down to f(0) = 0.","state":"call stack: f(6) → f(5) → f(4) → f(3) → f(2) → f(1) → f(0)"},
 {"array":[0,1,2,"–","–","–","–"],"ok":[1,2],"ptr":{"rem":2},"note":"Unwinding: f(1) = 1 + f(0) = 1. f(2) = 1 + f(1) = 2 (coins 3 and 4 are too big). Both stored.","state":"memo[1] = 1, memo[2] = 2"},
 {"array":[0,1,2,1,"–","–","–"],"ok":[3],"ptr":{"rem":3},"note":"f(3): coin 1 → 1 + memo[2] = 3; coin 3 → 1 + f(0) = 1. Best is 1.","state":"memo[3] = 1"},
 {"array":[0,1,2,1,1,"–","–"],"ok":[4],"ptr":{"rem":4},"note":"f(4): coin 1 → 2, coin 3 → 1 + memo[1] = 2, coin 4 → 1 + f(0) = 1. Best is 1.","state":"memo[4] = 1"},
 {"array":[0,1,2,1,1,2,"–"],"ok":[5],"hl":[4,2,1],"ptr":{"rem":5},"note":"f(5): coin 1 uses f(4) = 1 (just returned); coins 3 and 4 read memo[2] and memo[1] — instant hits. Best is 1 + 1 = 2.","state":"memo[5] = 2"},
 {"array":[0,1,2,1,1,2,2],"ok":[6],"hl":[3],"ptr":{"rem":6},"note":"Back in f(6): coin 1 → 1 + 2 = 3; coin 3 → 1 + memo[3] = 2; coin 4 → 1 + memo[2] = 3. Answer 2.","state":"answer = 2 (3 + 3)"}
]}
@@ .time
O(amount · k)
@@ .space
O(amount)
@@ .complexity
- There are `amount + 1` distinct states (`rem = 0 … amount`).
- Each state is **computed once**; the computation loops over `k` coins doing O(1) work per coin (any recursive call either computes a new state — counted on its own — or is a memo hit).
- Total: `(amount + 1) × k` = **O(amount · k)**. For amount 10⁴ and 12 coins: about **120 thousand** steps, instead of an astronomical number.

Space: the memo array is **O(amount)**, and the recursion stack can be `amount / minCoin` deep — up to `amount` frames with a coin of 1 — so **O(amount)** overall.
@@ .tradeoffs
- **Huge speed-up**: exponential → O(amount · k).
- **Costs O(amount) memory** for the memo (the brute force needed none besides the stack).
- **Deep recursion**: with `coins = [1]` and `amount = 10⁴`, the call chain is 10⁴ frames deep. Python's default recursion limit is 1000, so it **crashes** without `sys.setrecursionlimit`; Java and C++ use a lot of stack and can overflow on larger variants.
- Every state still pays for a function call and a "have I seen this?" check.
@@ .bottleneck
The work is now optimal in Big-O terms — but it's done **through recursion**. The order in which states get solved is decided by the call stack, which can get as deep as `amount`. That depth is the risk (stack overflow, recursion limits), and the call overhead is pure bookkeeping.
@@ .improve
Notice that `fewest(rem)` only ever asks about **smaller** amounts. So if we simply compute the answers in order `0, 1, 2, …, amount`, every value we need is already final when we need it. No recursion, no "is it computed yet?" check — just a loop filling an array. That's **bottom-up tabulation**.
@@ .code
```go
// coinChange is the brute-force recursion plus a memo per remaining amount.
func coinChange(coins []int, amount int) int {
    memo := make([]int, amount+1)
    for i := range memo {
        memo[i] = -2 // -2 = not computed yet (-1 already means "impossible")
    }
    var fewest func(rem int) int
    fewest = func(rem int) int {
        if rem == 0 {
            return 0
        }
        if memo[rem] != -2 {
            return memo[rem] // solved before: answer in O(1)
        }
        best := -1
        for _, c := range coins {
            if c <= rem {
                sub := fewest(rem - c)
                if sub != -1 && (best == -1 || sub+1 < best) {
                    best = sub + 1
                }
            }
        }
        memo[rem] = best // write it down before returning
        return best
    }
    return fewest(amount)
}
```
```python
def coinChange(coins, amount):
    memo = [-2] * (amount + 1)            # -2 = not computed yet (-1 means "impossible")

    def fewest(rem):
        if rem == 0:
            return 0
        if memo[rem] != -2:
            return memo[rem]               # solved before: answer in O(1)
        best = -1
        for c in coins:
            if c <= rem:
                sub = fewest(rem - c)
                if sub != -1 and (best == -1 or sub + 1 < best):
                    best = sub + 1
        memo[rem] = best                   # write it down before returning
        return best

    return fewest(amount)
```
```java
import java.util.*;

class Solution {
    private int[] memo;

    public int coinChange(int[] coins, int amount) {
        memo = new int[amount + 1];
        Arrays.fill(memo, -2);                        // -2 = not computed yet
        return fewest(coins, amount);
    }

    private int fewest(int[] coins, int rem) {
        if (rem == 0) return 0;
        if (memo[rem] != -2) return memo[rem];        // solved before: O(1)
        int best = -1;
        for (int c : coins) {
            if (c <= rem) {
                int sub = fewest(coins, rem - c);
                if (sub != -1 && (best == -1 || sub + 1 < best)) best = sub + 1;
            }
        }
        memo[rem] = best;                             // write it down before returning
        return best;
    }
}
```
```cpp
#include <vector>
using namespace std;

class Solution {
public:
    int coinChange(vector<int>& coins, int amount) {
        memo.assign(amount + 1, -2);                  // -2 = not computed yet
        return fewest(coins, amount);
    }

private:
    vector<int> memo;

    int fewest(const vector<int>& coins, int rem) {
        if (rem == 0) return 0;
        if (memo[rem] != -2) return memo[rem];        // solved before: O(1)
        int best = -1;
        for (int c : coins) {
            if (c <= rem) {
                int sub = fewest(coins, rem - c);
                if (sub != -1 && (best == -1 || sub + 1 < best)) best = sub + 1;
            }
        }
        memo[rem] = best;                             // write it down before returning
        return best;
    }
};
```

@@ approach optimal
@@ .title
Bottom-up tabulation
@@ .summary
Fill dp[0..amount] left to right
@@ .goal
Compute exactly the same `amount + 1` answers as memoization, but with a **plain loop** in an order that guarantees every dependency is ready — no recursion at all.
@@ .insight
`dp[i]` only depends on `dp[i − c]`, which is always a **smaller** index. So filling the table from `0` up to `amount` means every value we read is already final. The recursion was only ever a roundabout way of discovering this order.
@@ .intuition
Make a row of boxes labelled `0, 1, 2, …, amount`. Box `i` will hold *the fewest coins that make exactly `i`*.

- Box `0` is easy: **0 coins**.
- Every other box starts at "∞" (we use `amount + 1`, a number no real answer can reach).
- Now walk left to right. At box `i`, try every coin `c`: "if the last coin is `c`, I need `dp[i − c]` coins for the rest, plus this one." Keep the smallest.

Because we walk left to right, box `i − c` was filled in an earlier step — we never need to recurse, we just **look left**.

At the end, if box `amount` still holds "∞", nothing could make it → return `−1`.

**Honest note:** the Big-O time is the **same** as memoization — both solve `amount + 1` states with `k` coins each. What improves is everything around it: no recursion depth (no stack overflow at amount 10⁴), no function-call overhead, no "already computed?" check, and every state is filled in a simple predictable order.
@@ .steps
Create `dp` of size `amount + 1`; set `dp[0] = 0` and every other entry to `amount + 1` (our "infinity").
For `i` from `1` to `amount`:
For every coin `c` with `c ≤ i`: set `dp[i] = min(dp[i], dp[i − c] + 1)`.
After the loops, if `dp[amount] > amount` return `−1`; otherwise return `dp[amount]`.
@@ .whyWorks
**Invariant:** when the loop finishes index `i`, `dp[i]` equals the true fewest number of coins for `i` (or stays `amount + 1` if `i` is impossible).

- `i = 0`: 0 coins — true.
- For `i > 0`: any optimal way to pay `i` has some last coin `c`; the rest pays `i − c` optimally (optimal substructure). Since `i − c < i`, `dp[i − c]` is already correct by the invariant. We try every `c`, so the true optimum `dp[i − c] + 1` is among our candidates, and we keep the minimum.

**Why `amount + 1` is a safe infinity:** every coin is ≥ 1, so a real answer uses at most `amount` coins. A value of `amount + 1` can never be confused with a real answer, and `dp[i − c] + 1` on an unreachable cell gives `amount + 2`, which loses every `min` against a real value — and can't overflow, unlike `INT_MAX + 1`.

**Why greedy fails but this doesn't:** greedy commits to the largest coin; DP compares *all* last coins with *exact* answers for the remainders.
@@ .dryRun
`coins = [1, 3, 4]`, `amount = 6`. "∞" means `7` (`amount + 1`).

| i | coin 1: dp[i−1]+1 | coin 3: dp[i−3]+1 | coin 4: dp[i−4]+1 | dp[i] |
|---|---|---|---|---|
| 0 | — | — | — | **0** (base) |
| 1 | 0 + 1 = 1 | — | — | **1** |
| 2 | 1 + 1 = 2 | — | — | **2** |
| 3 | 2 + 1 = 3 | 0 + 1 = 1 | — | **1** |
| 4 | 1 + 1 = 2 | 1 + 1 = 2 | 0 + 1 = 1 | **1** |
| 5 | 1 + 1 = 2 | 2 + 1 = 3 | 1 + 1 = 2 | **2** |
| 6 | 2 + 1 = 3 | 1 + 1 = **2** | 2 + 1 = 3 | **2** |

`dp = [0, 1, 2, 1, 1, 2, 2]` → answer **2** (`3 + 3`). Greedy would have said 3 (`4 + 1 + 1`).

`coins = [2]`, `amount = 3`:

| i | coin 2 | dp[i] |
|---|---|---|
| 0 | — | 0 |
| 1 | too big | ∞ |
| 2 | dp[0] + 1 = 1 | 1 |
| 3 | dp[1] + 1 = ∞ + 1 | ∞ |

`dp[3]` is still "∞" (> amount) → return **−1**.
@@ .visual
{"array":[0,"∞","∞","∞","∞","∞","∞"],"caption":"dp[0..6] for coins = [1, 3, 4], amount = 6 (∞ = amount + 1 = 7)","steps":[
 {"ok":[0],"note":"Base case: dp[0] = 0. Every other box starts at ∞ — 'not reachable yet'.","state":"dp = [0, ∞, ∞, ∞, ∞, ∞, ∞]"},
 {"array":[0,1,2,"∞","∞","∞","∞"],"hl":[1,2],"ptr":{"i":2},"note":"i = 1, 2: only coin 1 fits. dp[1] = dp[0] + 1 = 1, dp[2] = dp[1] + 1 = 2.","state":"dp = [0, 1, 2, ∞, ∞, ∞, ∞]"},
 {"array":[0,1,2,1,"∞","∞","∞"],"hl":[3],"ok":[0],"ptr":{"i":3},"note":"i = 3: coin 1 → dp[2] + 1 = 3; coin 3 → dp[0] + 1 = 1. Keep 1.","state":"dp[3] = min(3, 1) = 1"},
 {"array":[0,1,2,1,1,"∞","∞"],"hl":[4],"ok":[0],"ptr":{"i":4},"note":"i = 4: coin 1 → 2, coin 3 → dp[1] + 1 = 2, coin 4 → dp[0] + 1 = 1. Keep 1.","state":"dp[4] = min(2, 2, 1) = 1"},
 {"array":[0,1,2,1,1,2,"∞"],"hl":[5],"ok":[4],"ptr":{"i":5},"note":"i = 5: coin 1 → dp[4] + 1 = 2, coin 3 → dp[2] + 1 = 3, coin 4 → dp[1] + 1 = 2. Keep 2.","state":"dp[5] = min(2, 3, 2) = 2"},
 {"array":[0,1,2,1,1,2,2],"hl":[6],"ok":[3],"ptr":{"i":6},"note":"i = 6: coin 1 → dp[5] + 1 = 3, coin 3 → dp[3] + 1 = 2, coin 4 → dp[2] + 1 = 3. Keep 2.","state":"dp[6] = min(3, 2, 3) = 2"},
 {"array":[0,1,2,1,1,2,2],"ok":[6],"note":"dp[6] = 2 ≤ amount, so the answer is 2 (coins 3 + 3). Every box was filled once by looking LEFT — no recursion.","state":"answer = 2"}
]}
@@ .time
O(amount · k)
@@ .space
O(amount)
@@ .complexity
- The outer loop runs `amount` times, the inner loop `k` times, each step O(1) → **O(amount · k)**. This is the **same** as memoization; for amount 10⁴ and 12 coins, about 120 thousand steps.
- The table has `amount + 1` entries → **O(amount)** space, with **O(1)** stack (no recursion).

Compared with memoization, the improvement is in the constant factors and robustness: no call stack up to `amount` deep, no function calls per state, no sentinel check per state, and a cache-friendly left-to-right sweep.
@@ .bottleneck
- O(amount) memory is needed — every `dp[i − c]` for every coin may be read later, so we can't keep just a few cells.
- If `amount` were huge (say 10⁹) the table itself would be too big. Then you'd need number theory or a BFS that only visits reachable amounts — this DP is tied to `amount` being small enough to index.
- Bottom-up fills **every** amount, even ones memoization would never visit (e.g. with coins `[5, 10]`, amounts like 3 are irrelevant). For this problem that doesn't change the Big-O.
@@ .edgeCases
**amount = 0**: the loop never runs; `dp[0] = 0` → return 0 (no coins needed).
**Impossible amount** (`[2]`, 3): `dp[3]` stays at the sentinel `amount + 1` → return −1.
**Coin larger than amount** (`[7]`, 3): `c ≤ i` is never true, so it's simply ignored.
**Greedy trap** (`[1, 3, 4]`, 6): DP returns 2 (`3 + 3`), not greedy's 3 (`4 + 1 + 1`).
**Huge coin values** (up to 2³¹ − 1): we only index `dp[i − c]` when `c ≤ i`, so there's no overflow or out-of-range index.
**Sentinel overflow**: using `INT_MAX` as infinity breaks on `INT_MAX + 1`; `amount + 1` avoids it.
@@ .code
```go
// coinChange fills dp[i] = fewest coins for amount i, from 0 upward.
func coinChange(coins []int, amount int) int {
    dp := make([]int, amount+1)
    for i := 1; i <= amount; i++ {
        dp[i] = amount + 1 // "infinity": no real answer can be this big
    }
    for i := 1; i <= amount; i++ {
        for _, c := range coins {
            if c <= i && dp[i-c]+1 < dp[i] {
                dp[i] = dp[i-c] + 1 // last coin is c; dp[i-c] is already final
            }
        }
    }
    if dp[amount] > amount {
        return -1
    }
    return dp[amount]
}
```
```python
def coinChange(coins, amount):
    INF = amount + 1                       # "infinity": no real answer can be this big
    dp = [0] + [INF] * amount
    for i in range(1, amount + 1):
        for c in coins:
            if c <= i and dp[i - c] + 1 < dp[i]:
                dp[i] = dp[i - c] + 1      # last coin is c; dp[i - c] is already final
    return -1 if dp[amount] > amount else dp[amount]
```
```java
import java.util.*;

class Solution {
    public int coinChange(int[] coins, int amount) {
        int[] dp = new int[amount + 1];
        Arrays.fill(dp, amount + 1);              // "infinity": no real answer is this big
        dp[0] = 0;
        for (int i = 1; i <= amount; i++) {
            for (int c : coins) {
                if (c <= i && dp[i - c] + 1 < dp[i]) {
                    dp[i] = dp[i - c] + 1;        // last coin is c; dp[i - c] is final
                }
            }
        }
        return dp[amount] > amount ? -1 : dp[amount];
    }
}
```
```cpp
#include <vector>
using namespace std;

class Solution {
public:
    int coinChange(vector<int>& coins, int amount) {
        vector<int> dp(amount + 1, amount + 1);   // "infinity": no real answer is this big
        dp[0] = 0;
        for (int i = 1; i <= amount; ++i) {
            for (int c : coins) {
                if (c <= i && dp[i - c] + 1 < dp[i]) {
                    dp[i] = dp[i - c] + 1;        // last coin is c; dp[i - c] is final
                }
            }
        }
        return dp[amount] > amount ? -1 : dp[amount];
    }
};
```

@@ harness
```python post
tests = [([1, 2, 5], 11), ([2], 3), ([1], 0), ([1, 3, 4], 6), ([3, 7], 14), ([5, 3], 7), ([1, 2, 5], 13)]
for coins, amount in tests:
    print(coinChange(list(coins), amount))
```
```go post
import "fmt"

func main() {
    tests := []struct {
        coins  []int
        amount int
    }{{[]int{1, 2, 5}, 11}, {[]int{2}, 3}, {[]int{1}, 0}, {[]int{1, 3, 4}, 6}, {[]int{3, 7}, 14}, {[]int{5, 3}, 7}, {[]int{1, 2, 5}, 13}}
    for _, t := range tests {
        fmt.Println(coinChange(append([]int(nil), t.coins...), t.amount))
    }
}
```
```java post
public class Main {
    public static void main(String[] args) {
        int[][] coins = {{1, 2, 5}, {2}, {1}, {1, 3, 4}, {3, 7}, {5, 3}, {1, 2, 5}};
        int[] amounts = {11, 3, 0, 6, 14, 7, 13};
        for (int t = 0; t < coins.length; t++) {
            System.out.println(new Solution().coinChange(coins[t].clone(), amounts[t]));
        }
    }
}
```
```cpp post
#include <iostream>

int main() {
    vector<vector<int>> coins = {{1, 2, 5}, {2}, {1}, {1, 3, 4}, {3, 7}, {5, 3}, {1, 2, 5}};
    vector<int> amounts = {11, 3, 0, 6, 14, 7, 13};
    for (size_t t = 0; t < coins.size(); ++t) {
        vector<int> copy = coins[t];
        cout << Solution().coinChange(copy, amounts[t]) << "\n";
    }
}
```

@@ expected
3
-1
0
2
2
-1
4
