@@ meta
id: koko-eating-bananas
title: Koko Eating Bananas
leetcode: 875
difficulty: Medium
pattern: 25-binary-search-on-answer
related: 23-lower-bound, 28-monotonic-function-search, 20-classic-binary-search

@@ statement
Koko has `n` piles of bananas; pile `i` holds `piles[i]` bananas. The guards will be back in `h` hours.

Koko picks an integer eating speed `k` (bananas per hour). Each hour she chooses **one** pile and eats `k` bananas from it. If the pile has fewer than `k` bananas, she eats all of them and does **not** move to another pile during that hour.

Return the **minimum** integer `k` that lets her finish every pile within `h` hours.

@@ examples
**Example 1**
```text
Input:  piles = [3, 6, 7, 11], h = 8
Output: 4
Why:    at k = 4 the piles take 1 + 2 + 2 + 3 = 8 hours  (fits)
        at k = 3 they take   1 + 2 + 3 + 4 = 10 hours (too slow)
```

**Example 2**
```text
Input:  piles = [30, 11, 23, 4, 20], h = 5
Output: 30
Why:    5 piles and only 5 hours → one hour per pile → k must be at least the biggest pile.
```

**Example 3**
```text
Input:  piles = [30, 11, 23, 4, 20], h = 6
Output: 23
Why:    k = 23 → 2 + 1 + 1 + 1 + 1 = 6 hours. k = 22 → 2 + 1 + 2 + 1 + 1 = 7 hours.
```

@@ constraints
- `1 <= piles.length <= 10^4`
- `piles.length <= h <= 10^9`
- `1 <= piles[i] <= 10^9`

@@ recognition
This is **Binary Search on Answer**. There is no sorted array to search — the thing we are looking for is a **number we have to choose** (the speed `k`). Two facts make binary search possible:

1. If someone **hands** us a speed `k`, checking it is easy: add up `ceil(pile / k)` over all piles and compare with `h`. That's an O(n) yes/no question.
2. That yes/no answer is **monotone**: eating faster never makes you slower. If speed `k` finishes in time, so does every speed above `k`.

So the answers over `k = 1, 2, 3, …` look like `no no no yes yes yes …`, and "the minimum `k` that works" is just the position of the first `yes` — exactly what binary search finds.

@@ signals
- "Return the **minimum** speed / capacity / time such that something is **possible**".
- The answer is a **number in a huge range** (up to 10⁹), while the array is small (≤ 10⁴).
- Checking one candidate answer is a simple greedy simulation.
- "Bigger is always at least as good" (or "smaller is always at least as good") — a monotone condition.

@@ recognize
Ask yourself: **"If I were handed a candidate answer `x`, could I check it in one pass? And if `x` works, does every larger `x` work too?"** If both are yes, don't search for the answer by trying every value — binary search the range of answers with that check as the predicate.

The same skeleton shows up in disguise:
- *Capacity To Ship Packages Within D Days* (1011) — guess the ship capacity; feasibility is a greedy "fill each day until it overflows".
- *Split Array Largest Sum* (410) — guess the largest allowed subarray sum; count how many pieces you need.
- *Minimum Number of Days to Make m Bouquets* (1482) — guess the day; count bouquets of adjacent bloomed flowers.

Common tell: the words **"minimize the maximum"** or **"maximize the minimum"**.

@@ interview
**You (clarify):** "Speed is an integer and at least 1? Within one hour Koko only eats from one pile, even if she finishes it early? And `h` is always at least the number of piles, so an answer always exists?" — *Yes to all.*

**You (brute force first):** "The answer must be between 1 and `max(piles)` — at `max(piles)` every pile takes exactly one hour, and `h ≥ n`, so that speed always works. The simplest thing is to try `k = 1, 2, 3, …` and return the first speed that fits. Each check is O(n), so the total is O(n · max). With piles up to 10⁹ that's up to 10¹³ operations — way too slow."

**You (find the bottleneck):** "Every failed check throws away a lot of information. If `k = 3` is too slow, then `k = 2` and `k = 1` are obviously too slow too. The answers form a block of 'too slow' followed by a block of 'fits'. I'm walking that boundary one step at a time instead of jumping to it."

**You (the idea):** "Since `feasible(k)` is monotone, I can binary search on `k` in `[1, max(piles)]`. Check the middle; if it fits, the answer is `mid` or smaller; if it doesn't, the answer is bigger than `mid`. That's about 30 checks of O(n) each."

**Interviewer:** "How do you compute the hours for one pile?"

**You:** "`ceil(p / k)`, done in integers as `(p + k − 1) / k`. No floating point — doubles can round wrong. And I sum the hours in a 64-bit integer: 10⁴ piles of 10⁹ bananas at speed 1 is 10¹³ hours, which overflows a 32-bit int."

**You (complexity):** "O(n log M) time where M = max(piles) — about 10⁴ × 30 = 3·10⁵ operations. O(1) extra space."

**You (test):** "`[3, 6, 7, 11]`, h = 8: range [1, 11]. mid 6 → 6 hours, fits → [1, 6]. mid 3 → 10 hours, too slow → [4, 6]. mid 5 → 8 hours, fits → [4, 5]. mid 4 → 8 hours, fits → [4, 4]. Answer 4. ✓"

@@ approach brute
@@ .title
Try every speed from 1 upward
@@ .summary
Test k = 1, 2, 3, … until it fits
@@ .goal
Find the **slowest** speed that still lets Koko finish in `h` hours. Before being clever, can we find it at all, with the most obvious method?
@@ .intuition
The answer is a number we have to *pick*, not something sitting in an array. So let's just pick every number in order.

First, learn to **check one speed**. At speed `k`, a pile of `p` bananas takes `ceil(p / k)` hours — for example, 7 bananas at 3 per hour take 3 hours (3, 3, then the last 1). Add that up over all piles; if the total is `≤ h`, the speed works.

Now try `k = 1`. Too slow? Try `k = 2`. Then `k = 3`. The **first** speed that works is, by definition, the minimum one.

Where do we stop? At `k = max(piles)` every pile takes exactly 1 hour, so the total is `n ≤ h` — that speed always works. So the loop is guaranteed to end.
@@ .steps
Let `maxPile` be the largest pile.
For `k = 1, 2, …, maxPile`:
Compute `hours = Σ ceil(p / k)` over all piles (in integers: `(p + k − 1) / k`).
If `hours <= h`, return `k` — it's the first speed that fits.
(Unreachable: `k = maxPile` always fits because `h ≥ n`.)
@@ .whyWorks
We test speeds in increasing order and return the first one that works. Every smaller speed was tested and failed, so the returned `k` is the minimum. The loop must return by `k = maxPile`, because then each pile takes exactly one hour and `n ≤ h` is guaranteed.
@@ .dryRun
`piles = [3, 6, 7, 11]`, `h = 8`

| k | ceil(3/k) | ceil(6/k) | ceil(7/k) | ceil(11/k) | hours | ≤ 8? |
|---|---|---|---|---|---|---|
| 1 | 3 | 6 | 7 | 11 | 27 | no |
| 2 | 2 | 3 | 4 | 6 | 15 | no |
| 3 | 1 | 2 | 3 | 4 | 10 | no |
| 4 | 1 | 2 | 2 | 3 | **8** | ✅ return 4 |

Three whole passes were spent proving "too slow", and each one ruled out just **one** speed.
@@ .visual
{"array":[3,6,7,11],"caption":"piles = [3, 6, 7, 11], h = 8","steps":[
 {"hl":[0,1,2,3],"note":"k = 1: hours = 3 + 6 + 7 + 11 = 27 > 8. Too slow.","state":"k = 1 → 27 hours"},
 {"hl":[0,1,2,3],"note":"k = 2: hours = 2 + 3 + 4 + 6 = 15 > 8. Still too slow.","state":"k = 2 → 15 hours"},
 {"hl":[0,1,2,3],"note":"k = 3: hours = 1 + 2 + 3 + 4 = 10 > 8. Still too slow.","state":"k = 3 → 10 hours"},
 {"ok":[0,1,2,3],"note":"k = 4: hours = 1 + 2 + 2 + 3 = 8 ≤ 8. First speed that fits → answer 4.","state":"k = 4 → 8 hours ✓"}
]}
@@ .time
O(n · M)
@@ .space
O(1)
@@ .complexity
- Each check walks all `n` piles: **O(n)**.
- In the worst case we check every speed from 1 to `M = max(piles)`: **M** checks.
- Total: **O(n · M)**.

Worst case example: one pile of 10⁹ bananas and `h = 1`. The answer is 10⁹, so we run 10⁹ checks. With `n = 10⁴` piles that could reach **10¹³** operations. Space is a few counters → **O(1)**.
@@ .bottleneck
The real waste is that each failed check rules out **only one** speed, even though it proves much more. If `k = 3` is too slow, every speed below 3 is too slow as well (eating slower can only take longer). The yes/no answers over `k` look like:

```text
k        : 1  2  3  4  5  6  7  8  9  10  11
fits?    : F  F  F  T  T  T  T  T  T  T   T
```

We are walking towards the first `T` one step at a time.
@@ .improve
Because the answers are **sorted** (all `F`s, then all `T`s), we can **binary search** for the boundary. Test the middle speed: one check eliminates half of the remaining range instead of a single value.

Is there a halfway house? Not really — see the next section.
@@ .code
```go
// minEatingSpeed tries every speed from 1 upward and returns the first that fits.
func minEatingSpeed(piles []int, h int) int {
    maxPile := 0
    for _, p := range piles {
        if p > maxPile {
            maxPile = p
        }
    }
    for k := 1; k <= maxPile; k++ {
        hours := 0 // Go int is 64-bit: no overflow
        for _, p := range piles {
            hours += (p + k - 1) / k // ceil(p / k) without floats
        }
        if hours <= h {
            return k
        }
    }
    return maxPile // unreachable: k = maxPile always fits since h >= n
}
```
```python
def minEatingSpeed(piles, h):
    for k in range(1, max(piles) + 1):
        hours = sum((p + k - 1) // k for p in piles)   # ceil(p / k) without floats
        if hours <= h:
            return k                                   # first speed that fits
    return max(piles)                                  # unreachable: h >= len(piles)
```
```java
class Solution {
    public int minEatingSpeed(int[] piles, int h) {
        int maxPile = 0;
        for (int p : piles) maxPile = Math.max(maxPile, p);
        for (int k = 1; k <= maxPile; k++) {
            long hours = 0;                           // can exceed 2^31 when k is small
            for (int p : piles) hours += (p + (long) k - 1) / k;   // ceil(p / k)
            if (hours <= h) return k;                 // first speed that fits
        }
        return maxPile;                               // unreachable: h >= n
    }
}
```
```cpp
#include <algorithm>
#include <vector>
using namespace std;

class Solution {
public:
    int minEatingSpeed(vector<int>& piles, int h) {
        int maxPile = *max_element(piles.begin(), piles.end());
        for (int k = 1; k <= maxPile; ++k) {
            long long hours = 0;                      // can exceed 2^31 when k is small
            for (int p : piles) hours += (p + (long long)k - 1) / k;   // ceil(p / k)
            if (hours <= h) return k;                 // first speed that fits
        }
        return maxPile;                               // unreachable: h >= n
    }
};
```

@@ approach better
@@ .none
There is no meaningful step between "try every speed" and "binary search the speed". The whole speed-up comes from **one** observation — *the check is monotone in `k`* — and once you have it, binary search is the direct way to use it.

Tempting halfway houses don't change the picture:
- **Tighter bounds.** The answer is at least `ceil(sum(piles) / h)` (Koko eats at most `k` per hour, so `k · h ≥ total`). Starting the linear scan there often helps in practice, but the worst case is still O(n · M) — e.g. `piles = [10⁹, 1, 1, …]` with `h = n` forces the answer up to 10⁹ while the lower bound stays tiny.
- **Sorting the piles** doesn't help: the hour count is a sum over all piles, so order never matters.

So we go straight from O(n · M) to O(n log M). The tighter lower bound is still worth knowing — it's a nice touch to mention as the starting `lo` in the optimal solution.

@@ approach optimal
@@ .title
Binary search on the speed
@@ .summary
Binary search k with an O(n) feasibility check
@@ .goal
Find the boundary between "too slow" and "fits" in about `log₂(M)` checks instead of `M` checks.
@@ .insight
**Feasibility is monotone.** If Koko finishes in time at speed `k`, she also finishes at speed `k + 1`, because no pile can take *more* hours when she eats faster (`ceil(p / (k+1)) ≤ ceil(p / k)`). So over the range `[1, M]` the answers are `F F … F T T … T`, and the minimum speed is the first `T` — a textbook binary search for a boundary.
@@ .intuition
Think of a volume knob from 1 to `M`. You want the quietest setting at which you can still hear. You don't click through every notch — you jump to the middle and ask: *"Can I hear?"*
- **Yes** → the answer is this setting or a quieter one. Throw away everything louder.
- **No** → the answer is definitely louder. Throw away this setting and everything quieter.

Each question halves the knob. For `M = 10⁹` that's about **30** questions.

Here each "question" is `feasible(k)`: sum `ceil(p / k)` over the piles and compare with `h`. We keep a range `[lo, hi]` that always contains the answer:
- start with `lo = 1` (slowest legal speed) and `hi = M` (always fits);
- if `mid` fits, the answer is `≤ mid` → `hi = mid` (keep `mid` — it might be the answer);
- else the answer is `> mid` → `lo = mid + 1`;
- stop when `lo == hi`; that single value is the answer.

**Two integer details matter:**
- **Ceil without floats:** `ceil(p / k) = (p + k − 1) / k` in integer division. Floating point (`math.ceil(p / k)`) can round wrongly for large values and is slower.
- **64-bit hour sums:** at small `k`, the total hours can reach 10⁴ × 10⁹ = 10¹³, which overflows a 32-bit `int` (max ≈ 2.1·10⁹). An overflowed (negative) total would look "≤ h" and wrongly say *fits*. Use `long` / `long long` (Go's `int` is already 64-bit; Python ints never overflow).
@@ .steps
Set `lo = 1` and `hi = max(piles)` — `hi` always fits because `h ≥ n`.
While `lo < hi`: let `mid = lo + (hi − lo) / 2`.
Compute `hours = Σ (p + mid − 1) / mid` in a 64-bit integer.
If `hours <= h`, `mid` fits → the answer is `mid` or smaller → `hi = mid`.
Otherwise `mid` is too slow → the answer is bigger → `lo = mid + 1`.
When the loop ends, `lo == hi` is the minimum speed — return it.
@@ .whyWorks
**Invariant:** the answer always lies in `[lo, hi]`, and `hi` always fits.

- At the start, `hi = M` fits and the answer is at least 1 = `lo`. ✓
- If `mid` fits, the answer (the *first* fitting speed) is `≤ mid`, so setting `hi = mid` keeps it in range, and `hi` still fits. ✓
- If `mid` doesn't fit, then by monotonicity **no speed `≤ mid` fits**, so the answer is `≥ mid + 1` and setting `lo = mid + 1` keeps it in range. ✓

Each iteration strictly shrinks the range (`mid < hi` because `mid` rounds down), so the loop ends with `lo == hi`. The range then holds exactly one value, and the invariant says it is the answer.
@@ .dryRun
`piles = [3, 6, 7, 11]`, `h = 8`

| lo | hi | mid | hours at mid | fits? | update |
|---|---|---|---|---|---|
| 1 | 11 | 6 | 1 + 1 + 2 + 2 = 6 | ✅ | `hi = 6` |
| 1 | 6 | 3 | 1 + 2 + 3 + 4 = 10 | ❌ | `lo = 4` |
| 4 | 6 | 5 | 1 + 2 + 2 + 3 = 8 | ✅ | `hi = 5` |
| 4 | 5 | 4 | 1 + 2 + 2 + 3 = 8 | ✅ | `hi = 4` |
| 4 | 4 | — | — | — | `lo == hi` → return **4** |

On this tiny example brute force also needed 4 checks — the difference shows at scale: for `M = 10⁹`, binary search needs ~30 checks while brute force may need up to a billion.

`piles = [30, 11, 23, 4, 20]`, `h = 6` (answer 23):

| lo | hi | mid | hours at mid | fits? | update |
|---|---|---|---|---|---|
| 1 | 30 | 15 | 2 + 1 + 2 + 1 + 2 = 8 | ❌ | `lo = 16` |
| 16 | 30 | 23 | 2 + 1 + 1 + 1 + 1 = 6 | ✅ | `hi = 23` |
| 16 | 23 | 19 | 2 + 1 + 2 + 1 + 2 = 8 | ❌ | `lo = 20` |
| 20 | 23 | 21 | 2 + 1 + 2 + 1 + 1 = 7 | ❌ | `lo = 22` |
| 22 | 23 | 22 | 2 + 1 + 2 + 1 + 1 = 7 | ❌ | `lo = 23` |
| 23 | 23 | — | — | — | return **23** |
@@ .visual
{"array":[1,2,3,4,5,6,7,8,9,10,11],"caption":"candidate speeds k = 1 … 11 for piles = [3, 6, 7, 11], h = 8","steps":[
 {"hl":[5],"ptr":{"lo":0,"mid":5,"hi":10},"note":"Range [1, 11], mid = 6. Hours = 1 + 1 + 2 + 2 = 6 ≤ 8 → fits. The answer is 6 or smaller: hi = 6.","state":"feasible(6): 6 hours ✓"},
 {"hl":[2],"dim":[6,7,8,9,10],"ptr":{"lo":0,"mid":2,"hi":5},"note":"Range [1, 6], mid = 3. Hours = 1 + 2 + 3 + 4 = 10 > 8 → too slow. So 1, 2, 3 are all too slow: lo = 4.","state":"feasible(3): 10 hours ✗"},
 {"hl":[4],"dim":[0,1,2,6,7,8,9,10],"ptr":{"lo":3,"mid":4,"hi":5},"note":"Range [4, 6], mid = 5. Hours = 1 + 2 + 2 + 3 = 8 ≤ 8 → fits: hi = 5.","state":"feasible(5): 8 hours ✓"},
 {"hl":[3],"dim":[0,1,2,5,6,7,8,9,10],"ptr":{"lo":3,"mid":3,"hi":4},"note":"Range [4, 5], mid = 4. Hours = 1 + 2 + 2 + 3 = 8 ≤ 8 → fits: hi = 4.","state":"feasible(4): 8 hours ✓"},
 {"ok":[3],"dim":[0,1,2,4,5,6,7,8,9,10],"ptr":{"lo":3,"hi":3},"note":"lo == hi = 4. Every smaller speed was proven too slow → answer 4.","state":"answer = 4 (4 checks; ~30 for M = 10⁹)"}
]}
@@ .time
O(n log M)
@@ .space
O(1)
@@ .complexity
- The search range starts with `M = max(piles)` values and **halves** every iteration → at most `⌈log₂ M⌉` iterations. For `M = 10⁹`, that's **30**.
- Each iteration runs the O(n) feasibility check.
- Total: **O(n log M)** — for `n = 10⁴`, about 3·10⁵ operations, versus up to 10¹³ for brute force.

Only a few integer variables → **O(1)** extra space.
@@ .bottleneck
- The `log M` factor depends on the **value range**, not the array size. That's fine here (30 steps), but it's worth noticing.
- Finding `max(piles)` costs one extra O(n) pass — negligible.
- Optional tightening: start at `lo = max(1, ceil(sum / h))`. It never changes the Big-O but can save a few iterations.
@@ .edgeCases
**`h == n`** (as many hours as piles): every pile must be finished in one hour → answer is `max(piles)`; the search converges to `hi`.
**`h` much larger than the total**: speed 1 already fits → the search walks all the way down to `lo = 1`.
**Single pile**: answer is `ceil(p / h)`; the same code handles it.
**Integer overflow**: with many huge piles and small `k`, total hours exceed 2³¹ − 1. Sum in 64 bits, or an overflowed negative sum will falsely report "fits".
**Ceil via floats**: `ceil(p / k)` in floating point can be off for big numbers — use `(p + k − 1) / k`.
**Midpoint overflow**: here `lo + hi ≤ 2·10⁹` still squeezes under 2³¹ − 1 ≈ 2.147·10⁹, but only just — write `lo + (hi − lo) / 2` out of habit so a slightly wider range can't break it.
@@ .code
```go
// minEatingSpeed binary searches the smallest speed whose total hours fit in h.
func minEatingSpeed(piles []int, h int) int {
    lo, hi := 1, 0
    for _, p := range piles {
        if p > hi {
            hi = p // max(piles) always fits because h >= len(piles)
        }
    }
    for lo < hi {
        mid := lo + (hi-lo)/2
        hours := 0 // Go int is 64-bit: up to 10^13 is fine
        for _, p := range piles {
            hours += (p + mid - 1) / mid // ceil(p / mid) without floats
        }
        if hours <= h {
            hi = mid // mid fits: the answer is mid or smaller
        } else {
            lo = mid + 1 // mid is too slow: so is everything below it
        }
    }
    return lo
}
```
```python
def minEatingSpeed(piles, h):
    lo, hi = 1, max(piles)                 # hi always fits because h >= len(piles)
    while lo < hi:
        mid = (lo + hi) // 2
        hours = sum((p + mid - 1) // mid for p in piles)   # ceil(p / mid), no floats
        if hours <= h:
            hi = mid                       # mid fits: the answer is mid or smaller
        else:
            lo = mid + 1                   # too slow: so is every speed below mid
    return lo
```
```java
class Solution {
    public int minEatingSpeed(int[] piles, int h) {
        int lo = 1, hi = 0;
        for (int p : piles) hi = Math.max(hi, p);   // max(piles) always fits
        while (lo < hi) {
            int mid = lo + (hi - lo) / 2;            // (lo + hi) could overflow int
            long hours = 0;                          // can reach 10^13: needs 64 bits
            for (int p : piles) hours += (p + (long) mid - 1) / mid;   // ceil(p / mid)
            if (hours <= h) hi = mid;                // fits: answer is mid or smaller
            else lo = mid + 1;                       // too slow: answer is bigger
        }
        return lo;
    }
}
```
```cpp
#include <algorithm>
#include <vector>
using namespace std;

class Solution {
public:
    int minEatingSpeed(vector<int>& piles, int h) {
        int lo = 1, hi = *max_element(piles.begin(), piles.end());   // hi always fits
        while (lo < hi) {
            int mid = lo + (hi - lo) / 2;            // (lo + hi) could overflow int
            long long hours = 0;                     // can reach 10^13: needs 64 bits
            for (int p : piles) hours += (p + (long long)mid - 1) / mid;   // ceil(p / mid)
            if (hours <= h) hi = mid;                // fits: answer is mid or smaller
            else lo = mid + 1;                       // too slow: answer is bigger
        }
        return lo;
    }
};
```

@@ harness
```python post
tests = [([3, 6, 7, 11], 8), ([30, 11, 23, 4, 20], 5), ([30, 11, 23, 4, 20], 6), ([1], 1), ([5], 10),
         ([1000000000, 1000000000, 1000000000], 1000000000), ([312884470], 968709470)]
for piles, h in tests:
    print(minEatingSpeed(list(piles), h))
```
```go post
import "fmt"

func main() {
    tests := []struct {
        piles []int
        h     int
    }{
        {[]int{3, 6, 7, 11}, 8}, {[]int{30, 11, 23, 4, 20}, 5}, {[]int{30, 11, 23, 4, 20}, 6},
        {[]int{1}, 1}, {[]int{5}, 10},
        {[]int{1000000000, 1000000000, 1000000000}, 1000000000}, {[]int{312884470}, 968709470},
    }
    for _, t := range tests {
        fmt.Println(minEatingSpeed(append([]int(nil), t.piles...), t.h))
    }
}
```
```java post
public class Main {
    public static void main(String[] args) {
        int[][] piles = {{3, 6, 7, 11}, {30, 11, 23, 4, 20}, {30, 11, 23, 4, 20}, {1}, {5},
                         {1000000000, 1000000000, 1000000000}, {312884470}};
        int[] hs = {8, 5, 6, 1, 10, 1000000000, 968709470};
        for (int t = 0; t < piles.length; t++) {
            System.out.println(new Solution().minEatingSpeed(piles[t].clone(), hs[t]));
        }
    }
}
```
```cpp post
#include <iostream>

int main() {
    vector<vector<int>> piles = {{3, 6, 7, 11}, {30, 11, 23, 4, 20}, {30, 11, 23, 4, 20}, {1}, {5},
                                 {1000000000, 1000000000, 1000000000}, {312884470}};
    vector<int> hs = {8, 5, 6, 1, 10, 1000000000, 968709470};
    for (size_t t = 0; t < piles.size(); ++t) {
        vector<int> copy = piles[t];
        cout << Solution().minEatingSpeed(copy, hs[t]) << "\n";
    }
}
```

@@ expected
4
30
23
1
1
4
1
