@@ meta
id: jump-game
title: Jump Game
leetcode: 55
difficulty: Medium
pattern: 86-jump-game
related: 85-activity-selection, 87-gas-station, 42-bfs-queue

@@ statement
You are given an integer array `nums`. You start at index `0`. Each value `nums[i]` is the **maximum** jump length from index `i` — from `i` you may jump to any index from `i + 1` up to `i + nums[i]`.

Return `true` if you can reach the **last index**, otherwise `false`.

@@ examples
**Example 1**
```text
Input:  nums = [2, 3, 1, 1, 4]
Output: true
Why:    jump 1 step to index 1, then 3 steps to index 4 (the end)
```

**Example 2**
```text
Input:  nums = [3, 2, 1, 0, 4]
Output: false
Why:    every route lands on index 3, whose value is 0 — you're stuck there
```

**Example 3**
```text
Input:  nums = [0]
Output: true
Why:    you already stand on the last index
```

@@ constraints
- `1 <= nums.length <= 10^4`
- `0 <= nums[i] <= 10^5`

@@ recognition
This is the **Jump Game** greedy pattern. The key word is "**maximum** jump length": from `i` you can land on **any** index in `[i + 1, i + nums[i]]`, not just one. That means the set of reachable positions never has holes — it's always a **prefix** of the array. A prefix is described by a single number (how far it reaches), so we don't need to remember *which* jumps we took, only the **farthest index reachable so far**.

The natural first attempts — recursion over every jump, then DP over indices — both work, and they're the honest way to get there. The greedy is what you're expected to land on.

@@ signals
- Each element gives a **range** of moves ("up to `nums[i]` steps"), not a fixed move.
- Question is **yes/no reachability** (or fewest jumps) from start to end.
- Moves only go **forward**.
- `n` up to 10⁴–10⁵ with jump values up to 10⁵: O(n²) DP is borderline; O(n) is expected.

@@ recognize
Ask yourself: **"Is the set of places I can reach always one contiguous block?"** If every move lets you stop *anywhere* up to some limit, then yes — and you can track the block by its right edge alone, updating it in one sweep.

Look-alikes:
- *Jump Game II* (LC 45) — fewest jumps: the same sweep, processed in "levels" (a BFS where each level is a range).
- *Video Stitching* / *Minimum Number of Taps to Open to Water a Garden* (LC 1024, 1326) — intervals covering `[0, T]`; same "extend the farthest reach" greedy.
- *Jump Game III* (LC 1306) — jumps are **exact** (`i ± arr[i]`), so the reachable set has holes: greedy fails, use BFS/DFS.

@@ interview
**You (clarify):** "`nums[i]` is the *maximum* jump, so I can jump any length from 1 to `nums[i]`? And zeros are allowed?" — *Yes and yes.*

**You (brute force first):** "From index `i`, try every jump length and recurse. If any branch reaches the end, return true. That's exponential — positions get re-explored along many different routes."

**You (find the bottleneck):** "Whether index `j` can reach the end doesn't depend on how I got to `j`. So I can compute `good[j]` once, from right to left: `good[i]` is true if any index in `i+1 … i+nums[i]` is good. That's O(n²) in the worst case."

**You (the observation):** "But look at the shape of reachability from the start. If I can reach `i`, I can reach every index up to `i + nums[i]`, with no gaps. So the reachable set is always a prefix `[0, farthest]`. I just need one number."

**You (the idea):** "Sweep left to right with `farthest = 0`. At each `i`: if `i > farthest`, I'm standing somewhere I can't get to — return false. Otherwise `farthest = max(farthest, i + nums[i])`. If `farthest ≥ n − 1`, return true."

**Interviewer:** "Why is it safe to throw away the information about which jumps you took?"

**You:** "Because every index up to `farthest` is reachable — that's the prefix property — and from each of them I know exactly how far it extends. The specific route doesn't change what's reachable next."

**You (complexity):** "One pass, O(n) time, O(1) space."

**You (test):** "`[3, 2, 1, 0, 4]`: farthest goes 3, 3, 3, 3; at `i = 4` we have `4 > 3` → false. ✓"

@@ approach brute
@@ .title
Recursion: try every jump
@@ .summary
From each index, recurse on every jump
@@ .goal
Decide whether **any** sequence of jumps from index 0 lands on the last index. Start with the most literal approach: actually try the jumps.
@@ .intuition
Stand at index `i`. You're allowed to jump 1, 2, …, up to `nums[i]` steps. You don't know which is right, so **try them all**: jump, and ask the same question from the new spot.

- If you're already at (or past) the last index → **success**.
- If **any** jump leads to success → success.
- If you can't jump at all (`nums[i] = 0`) or every jump fails → **failure** from here.

This is a search through a tree of choices. It's slow, but it's obviously correct, and it shows us the structure of the problem.
@@ .steps
Define `canReach(i)`: can the last index be reached starting from `i`?
If `i ≥ n − 1`, return `true`.
For each jump length `step` from `1` to `nums[i]`: if `canReach(i + step)` is true, return `true`.
If no jump worked, return `false`.
The answer is `canReach(0)`.
@@ .whyWorks
Any successful route from `i` starts with some first jump of length between 1 and `nums[i]`, followed by a successful route from where it lands. The recursion tries **every** possible first jump, and recursively every possible continuation, so if any route exists it will be found. If it returns false, every first jump was tried and failed, so no route exists. Every call moves strictly to the right, so the recursion always ends.
@@ .dryRun
`nums = [3, 2, 1, 0, 4]` — the full recursion tree:

```text
canReach(0)  nums[0] = 3 → try 1, 2, 3
├── canReach(1)  nums[1] = 2 → try 1, 2
│   ├── canReach(2)  nums[2] = 1 → try 1
│   │   └── canReach(3)  nums[3] = 0 → no jumps → false
│   └── canReach(3) → false
├── canReach(2)
│   └── canReach(3) → false
└── canReach(3) → false
```

Result: **false**. 8 calls in total, and `canReach(3)` was evaluated **4 times** — once for every route into index 3. Every route funnels into the 0 at index 3; index 4 is never reached.

`nums = [2, 3, 1, 1, 4]`: `canReach(0)` tries step 1 → `canReach(1)` tries step 1 → `canReach(2)` → `canReach(3)` → `canReach(4)`: `4 ≥ 4` → **true**, which bubbles up immediately.
@@ .time
O(2ⁿ)
@@ .space
O(n)
@@ .complexity
Count the calls when everything fails, e.g. `[5, 4, 3, 2, 1, 0, 0]`: from each index you can reach every later index up to the trap, so `calls(i) = 1 + calls(i+1) + calls(i+2) + …`. That doubles with every extra index: `1, 2, 4, 8, 16, 32` → **O(2ⁿ)**. In general, the number of routes from 0 to an index is up to `2^(index − 1)`, and the recursion walks each route separately.

For `n = 30` that's a billion calls; the real limit is `n = 10⁴`.

The recursion goes at most `n` levels deep (each call moves right by at least 1) → **O(n)** stack space.
@@ .bottleneck
The answer to `canReach(j)` depends **only on `j`** — not on the route that brought us there. Yet in the tree above, `canReach(3)` is solved four times, and in bigger arrays the same index is solved once for **every** route into it — exponentially many.
@@ .improve
Compute `canReach(j)` **once per index** and remember it. Since `canReach(i)` only depends on indices to its **right**, we can fill the answers from right to left in a table `good[]` — no recursion needed.
@@ .code
```go
// canJump tries every jump length from every index (exponential).
func canJump(nums []int) bool {
    n := len(nums)
    var canReach func(i int) bool
    canReach = func(i int) bool {
        if i >= n-1 {
            return true // standing on (or past) the last index
        }
        for step := 1; step <= nums[i]; step++ {
            if canReach(i + step) {
                return true
            }
        }
        return false // no jump from i works
    }
    return canReach(0)
}
```
```python
def canJump(nums):
    n = len(nums)

    def canReach(i):
        if i >= n - 1:
            return True                    # standing on (or past) the last index
        for step in range(1, nums[i] + 1):
            if canReach(i + step):
                return True
        return False                       # no jump from i works

    return canReach(0)
```
```java
class Solution {
    public boolean canJump(int[] nums) {
        return canReach(nums, 0);
    }

    private boolean canReach(int[] nums, int i) {
        if (i >= nums.length - 1) return true;        // on (or past) the last index
        for (int step = 1; step <= nums[i]; step++) {
            if (canReach(nums, i + step)) return true;
        }
        return false;                                 // no jump from i works
    }
}
```
```cpp
#include <vector>
using namespace std;

class Solution {
public:
    bool canJump(vector<int>& nums) {
        return canReach(nums, 0);
    }

private:
    bool canReach(const vector<int>& nums, int i) {
        if (i >= (int)nums.size() - 1) return true;   // on (or past) the last index
        for (int step = 1; step <= nums[i]; ++step) {
            if (canReach(nums, i + step)) return true;
        }
        return false;                                 // no jump from i works
    }
};
```

@@ approach better
@@ .title
DP from the right: good indices
@@ .summary
good[i] = some jump lands on good
@@ .goal
Answer "can the end be reached **from index `i`**?" exactly **once** per index, reusing answers instead of re-exploring routes.
@@ .intuition
**What was wasteful?** `canReach(3)` was recomputed for every route into index 3. Its answer never changes.

**Fix:** call an index **good** if the last index can be reached from it. Then:
- The last index is good (you're already there).
- Index `i` is good if **at least one** of the indices it can jump to — `i + 1 … i + nums[i]` — is good.

Every index only depends on indices to its **right**, so fill `good[]` from right to left. By the time we look at `i`, everything it can jump to is already decided. The answer is `good[0]`.

This is exactly the brute-force recursion with memoization, written as a loop.
@@ .steps
Create `good` of length `n`, all `false`; set `good[n − 1] = true`.
For `i` from `n − 2` down to `0`:
Let `furthest = min(i + nums[i], n − 1)`.
If any `j` in `i + 1 … furthest` has `good[j]`, set `good[i] = true`.
Return `good[0]`.
@@ .whyWorks
By induction from the right. `good[n − 1]` is correct. Assume every `good[j]` for `j > i` is correct. From `i`, a route to the end exists **if and only if** some first jump lands on an index `j ∈ [i + 1, i + nums[i]]` from which a route exists — i.e. some `good[j]` is true. We check exactly those `j`, so `good[i]` is correct. Hence `good[0]` answers the question.
@@ .dryRun
`nums = [3, 2, 1, 0, 4]` (n = 5)

| i | nums[i] | can land on | any of them good? | good[i] |
|---|---|---|---|---|
| 4 | 4 | — (last index) | — | **T** |
| 3 | 0 | nothing | no | **F** |
| 2 | 1 | 3 | good[3] = F | **F** |
| 1 | 2 | 2, 3 | F, F | **F** |
| 0 | 3 | 1, 2, 3 | F, F, F | **F** |

`good[0] = F` → **false**. Index 4 is good, but no index left of it can reach it.

`nums = [2, 3, 1, 1, 4]`

| i | nums[i] | can land on | good[i] |
|---|---|---|---|
| 4 | 4 | — | **T** |
| 3 | 1 | 4 (T) | **T** |
| 2 | 1 | 3 (T) | **T** |
| 1 | 3 | 2 (T) — stop at first good | **T** |
| 0 | 2 | 1 (T) | **T** |

→ **true**.
@@ .visual
{"array":[3,2,1,0,4],"caption":"nums = [3, 2, 1, 0, 4] — fill good[] from the right","steps":[
 {"ok":[4],"ptr":{"i":4},"note":"The last index is good: we're already there.","state":"good = [?, ?, ?, ?, T]"},
 {"hl":[3],"dim":[3],"ok":[4],"ptr":{"i":3},"note":"i = 3: nums[3] = 0 — can't jump anywhere. Not good.","state":"good = [?, ?, ?, F, T]"},
 {"hl":[2],"dim":[3],"ok":[4],"ptr":{"i":2},"note":"i = 2: can land on 3 only. good[3] = F → not good.","state":"good = [?, ?, F, F, T]"},
 {"hl":[1],"dim":[2,3],"ok":[4],"ptr":{"i":1},"note":"i = 1: can land on 2 or 3. Both are bad → not good.","state":"good = [?, F, F, F, T]"},
 {"hl":[0],"dim":[0,1,2,3],"ok":[4],"ptr":{"i":0},"note":"i = 0: can land on 1, 2, 3 — all bad. good[0] = F → answer false.","state":"good = [F, F, F, F, T] → false"}
]}
@@ .time
O(n²)
@@ .space
O(n)
@@ .complexity
Each index `i` checks up to `min(nums[i], n − 1 − i)` later indices. In the worst case (big jump values, and good indices only near the end or none at all) that's `(n − 1) + (n − 2) + … + 1 = n(n − 1)/2` → **O(n²)**. For `n = 10⁴` that's about **50 million** checks.

The `good` array uses **O(n)** space.
@@ .tradeoffs
- **Exponential → O(n²)**: each index is decided once.
- Costs an **O(n)** table (the recursion used O(n) stack instead, so memory is similar).
- Still does a lot of redundant scanning: neighbouring indices check heavily overlapping ranges.
@@ .bottleneck
For every `i` we scan a whole window `i + 1 … i + nums[i]` looking for **any** good index. But we never need *all* the good indices — only whether one sits within reach. And the good indices themselves have a simple shape we're ignoring.
@@ .improve
Look at reachability **from the start** instead. If index `i` is reachable, then **every** index from `i` up to `i + nums[i]` is reachable — jumps can be any length up to the max. So the reachable set has **no gaps**: it's always `[0, farthest]`. One number, `farthest`, replaces the whole table, and updating it is O(1) per index.
@@ .code
```go
// canJump fills good[i] = "the end is reachable from i", right to left.
func canJump(nums []int) bool {
    n := len(nums)
    good := make([]bool, n)
    good[n-1] = true
    for i := n - 2; i >= 0; i-- {
        furthest := i + nums[i]
        if furthest > n-1 {
            furthest = n - 1
        }
        for j := i + 1; j <= furthest; j++ {
            if good[j] { // one good landing spot is enough
                good[i] = true
                break
            }
        }
    }
    return good[0]
}
```
```python
def canJump(nums):
    n = len(nums)
    good = [False] * n
    good[n - 1] = True                     # the last index reaches itself
    for i in range(n - 2, -1, -1):
        furthest = min(i + nums[i], n - 1)
        for j in range(i + 1, furthest + 1):
            if good[j]:                    # one good landing spot is enough
                good[i] = True
                break
    return good[0]
```
```java
class Solution {
    public boolean canJump(int[] nums) {
        int n = nums.length;
        boolean[] good = new boolean[n];
        good[n - 1] = true;                              // the last index reaches itself
        for (int i = n - 2; i >= 0; i--) {
            int furthest = Math.min(i + nums[i], n - 1);
            for (int j = i + 1; j <= furthest; j++) {
                if (good[j]) { good[i] = true; break; }  // one good landing spot is enough
            }
        }
        return good[0];
    }
}
```
```cpp
#include <algorithm>
#include <vector>
using namespace std;

class Solution {
public:
    bool canJump(vector<int>& nums) {
        int n = nums.size();
        vector<bool> good(n, false);
        good[n - 1] = true;                              // the last index reaches itself
        for (int i = n - 2; i >= 0; --i) {
            int furthest = min(i + nums[i], n - 1);
            for (int j = i + 1; j <= furthest; ++j) {
                if (good[j]) { good[i] = true; break; }  // one good landing spot is enough
            }
        }
        return good[0];
    }
};
```

@@ approach optimal
@@ .title
Greedy: track the farthest reach
@@ .summary
One sweep keeping farthest reachable index
@@ .goal
Decide reachability in **one left-to-right pass** with **O(1)** memory, by summarizing "everything reachable so far" in a single number.
@@ .insight
The set of indices reachable from 0 is always a **contiguous prefix** `[0, farthest]`. Jumps can be *any* length up to `nums[i]`, so whenever you can reach `i`, you can reach every index between `i` and `i + nums[i]` — no gaps can ever appear. A gap-free set is fully described by its right end.
@@ .intuition
Imagine walking along the array holding a rope that marks **the farthest point you know you can get to**. Initially that's index 0.

At each index `i`:
- If `i` is **beyond** the rope's end, you could never have gotten here — and since the reachable area is one solid block, nothing further right is reachable either. Answer: **false**.
- Otherwise you're standing on a reachable index, so you can push the rope out to `i + nums[i]` if that's farther.
- The moment the rope reaches the last index → **true**.

We never decide *which* jumps to take. We only track *how far* the best combination could get. That's why the greedy is safe: it isn't committing to a choice, it's summarizing all choices at once.
@@ .steps
Set `farthest = 0`.
For each index `i` from `0` to `n − 1`:
If `i > farthest`, return `false` — index `i` is unreachable, and so is everything after it.
Update `farthest = max(farthest, i + nums[i])`.
If `farthest ≥ n − 1`, return `true`.
Return `true` (only reached if the loop ends without stopping — it can't for valid input, since the last iteration hits one of the checks).
@@ .whyWorks
**Claim (invariant):** at the start of iteration `i` (when `i ≤ farthest`), the indices reachable using only jumps from positions `< i` are exactly `[0, farthest]`.

- Initially, before any jump, only index 0 is reachable: `[0, 0]`. ✓
- Suppose it holds at `i` and `i ≤ farthest`. Then `i` is reachable. A jump from `i` can land anywhere in `[i + 1, i + nums[i]]`. The union of `[0, farthest]` and `[i, i + nums[i]]` overlaps (because `i ≤ farthest`), so it's the single interval `[0, max(farthest, i + nums[i])]`. ✓ No gaps.
- If `i > farthest`, no jump from any earlier index lands on `i` (all those jumps end at or before `farthest`), and every later index is even farther. Since the only way to move is from an earlier reachable index, **nothing from `i` onward is reachable** → `false` is correct.
- If `farthest ≥ n − 1`, the last index lies inside the reachable prefix → `true` is correct.

The prefix property is what makes the greedy *exact*, not a heuristic.
@@ .dryRun
`nums = [3, 2, 1, 0, 4]` (last index 4)

| i | nums[i] | i > farthest? | i + nums[i] | farthest after | reached 4? |
|---|---|---|---|---|---|
| 0 | 3 | 0 > 0? no | 3 | 3 | no |
| 1 | 2 | 1 > 3? no | 3 | 3 | no |
| 2 | 1 | 2 > 3? no | 3 | 3 | no |
| 3 | 0 | 3 > 3? no | 3 | 3 | no |
| 4 | 4 | **4 > 3? yes** | — | — | return **false** |

`nums = [2, 3, 1, 1, 4]`

| i | nums[i] | i > farthest? | i + nums[i] | farthest after | reached 4? |
|---|---|---|---|---|---|
| 0 | 2 | no | 2 | 2 | no |
| 1 | 3 | no | 4 | **4** | **yes → true** |

We stop at index 1 — we never even look at the rest.
@@ .visual
{"array":[3,2,1,0,4],"caption":"nums = [3, 2, 1, 0, 4] — reachable prefix is [0, farthest]","steps":[
 {"hl":[0],"ok":[0,1,2,3],"ptr":{"i":0,"far":3},"note":"i = 0 is reachable. Jumps of 1–3 make indices 0..3 reachable: farthest = 3.","state":"farthest = max(0, 0 + 3) = 3"},
 {"hl":[1],"ok":[0,1,2,3],"ptr":{"i":1,"far":3},"note":"i = 1 ≤ 3, reachable. 1 + 2 = 3 — no further than we already knew.","state":"farthest = max(3, 3) = 3"},
 {"hl":[2],"ok":[0,1,2,3],"ptr":{"i":2,"far":3},"note":"i = 2: 2 + 1 = 3. Still 3.","state":"farthest = 3"},
 {"hl":[3],"ok":[0,1,2,3],"ptr":{"i":3,"far":3},"note":"i = 3: nums[3] = 0 — this is the trap. 3 + 0 = 3. The reachable block can't grow.","state":"farthest = 3"},
 {"hl":[4],"ok":[0,1,2,3],"dim":[4],"ptr":{"i":4,"far":3},"note":"i = 4 > farthest = 3: nothing can reach index 4. Return false.","state":"answer = false"}
]}
@@ .time
O(n)
@@ .space
O(1)
@@ .complexity
One loop over at most `n` indices, each doing a comparison and a `max` → **O(n)**. For `n = 10⁴`, 10 thousand steps versus ~50 million for the DP.

Only `farthest` and the loop index are stored → **O(1)** space.
@@ .bottleneck
- Nothing left to improve asymptotically: every element might matter (a single 0 in the right place changes the answer), so any correct algorithm must read all of them — Ω(n).
- The greedy relies on "jump **up to** `nums[i]`". If jumps are **exact** (Jump Game III) or **backward** moves are allowed, the reachable set can have gaps and you need BFS/DFS instead.
- It answers yes/no only; for the **fewest** jumps, extend the same idea into level-by-level ranges (Jump Game II).
@@ .edgeCases
**Single element** (`[0]`): at `i = 0`, `farthest = 0 ≥ n − 1 = 0` → true. You start on the end.
**Zero at the start** (`[0, 1]`): `farthest = 0`, then `i = 1 > 0` → false.
**Zero you can jump over** (`[2, 0, 0]`): `farthest = 2` at `i = 0` → true immediately.
**Trap that funnels every route** (`[3, 2, 1, 0, 4]`): all reaches stop at 3 → false.
**Huge jump values** (up to 10⁵): `i + nums[i]` ≤ ~1.1·10⁵ fits easily in an int.
@@ .code
```go
// canJump tracks the right end of the reachable prefix [0, farthest].
func canJump(nums []int) bool {
    farthest := 0
    for i, x := range nums {
        if i > farthest {
            return false // i (and everything after it) is unreachable
        }
        if i+x > farthest {
            farthest = i + x
        }
        if farthest >= len(nums)-1 {
            return true // the last index is inside the reachable prefix
        }
    }
    return true
}
```
```python
def canJump(nums):
    farthest = 0                           # reachable prefix is [0, farthest]
    for i, x in enumerate(nums):
        if i > farthest:
            return False                   # i (and everything after it) is unreachable
        farthest = max(farthest, i + x)
        if farthest >= len(nums) - 1:
            return True                    # the last index is inside the prefix
    return True
```
```java
class Solution {
    public boolean canJump(int[] nums) {
        int farthest = 0;                                // reachable prefix is [0, farthest]
        for (int i = 0; i < nums.length; i++) {
            if (i > farthest) return false;              // i and beyond are unreachable
            farthest = Math.max(farthest, i + nums[i]);
            if (farthest >= nums.length - 1) return true;
        }
        return true;
    }
}
```
```cpp
#include <algorithm>
#include <vector>
using namespace std;

class Solution {
public:
    bool canJump(vector<int>& nums) {
        int n = nums.size(), farthest = 0;               // reachable prefix is [0, farthest]
        for (int i = 0; i < n; ++i) {
            if (i > farthest) return false;              // i and beyond are unreachable
            farthest = max(farthest, i + nums[i]);
            if (farthest >= n - 1) return true;
        }
        return true;
    }
};
```

@@ harness
```python post
tests = [[2, 3, 1, 1, 4], [3, 2, 1, 0, 4], [0], [2, 0, 0], [1, 0, 1, 0], [5, 4, 3, 2, 1, 0, 0], [0, 1]]
for nums in tests:
    print("true" if canJump(list(nums)) else "false")
```
```go post
import "fmt"

func main() {
    tests := [][]int{{2, 3, 1, 1, 4}, {3, 2, 1, 0, 4}, {0}, {2, 0, 0}, {1, 0, 1, 0}, {5, 4, 3, 2, 1, 0, 0}, {0, 1}}
    for _, t := range tests {
        fmt.Println(canJump(append([]int(nil), t...)))
    }
}
```
```java post
public class Main {
    public static void main(String[] args) {
        int[][] tests = {{2, 3, 1, 1, 4}, {3, 2, 1, 0, 4}, {0}, {2, 0, 0}, {1, 0, 1, 0}, {5, 4, 3, 2, 1, 0, 0}, {0, 1}};
        for (int[] t : tests) {
            System.out.println(new Solution().canJump(t.clone()));
        }
    }
}
```
```cpp post
#include <iostream>

int main() {
    vector<vector<int>> tests = {{2, 3, 1, 1, 4}, {3, 2, 1, 0, 4}, {0}, {2, 0, 0}, {1, 0, 1, 0}, {5, 4, 3, 2, 1, 0, 0}, {0, 1}};
    for (auto& t : tests) {
        vector<int> copy = t;
        cout << (Solution().canJump(copy) ? "true" : "false") << "\n";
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
false
