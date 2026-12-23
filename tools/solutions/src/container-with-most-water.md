@@ meta
id: container-with-most-water
title: Container With Most Water
leetcode: 11
difficulty: Medium
pattern: 12-container-pattern
related: 06-opposite-two-pointers, 85-activity-selection, 38-histogram-pattern

@@ statement
You are given an array `height` of length `n`. Picture `n` vertical walls standing on the x-axis: wall `i` is at position `i` and is `height[i]` tall.

Choose **two** walls. Together with the x-axis they form a container. Return the **maximum amount of water** such a container can hold.

The water level can't rise above the **shorter** of the two walls, and the container's width is the distance between them, so:

`water(i, j) = (j − i) × min(height[i], height[j])`

You may not tilt the container, and walls in between don't matter (they don't block anything).

@@ examples
**Example 1**
```text
Input:  height = [1, 8, 6, 2, 5, 4, 8, 3, 7]
Output: 49
Why:    walls at index 1 (height 8) and index 8 (height 7):
        width 8 − 1 = 7, level min(8, 7) = 7  →  7 × 7 = 49
```

**Example 2**
```text
Input:  height = [1, 1]
Output: 1
```

**Example 3**
```text
Input:  height = [4, 3, 2, 1, 4]
Output: 16
Why:    the two outer walls: width 4, level 4. The short walls in between don't matter.
```

@@ constraints
- `n == height.length`
- `2 <= n <= 10^5`
- `0 <= height[i] <= 10^4`

@@ recognition
This is the **Container Pattern** — a greedy flavour of **opposite-direction two pointers**. The score of a pair depends on two things pulling in opposite directions: **width** (wants the walls far apart) and **level** (capped by the *shorter* wall).

Start with the widest possible container (both ends). Every move inward loses width, so the only move that can possibly pay off is one that might raise the level — and the level is limited by the **shorter** wall. So we always move the shorter wall. One pass, and each step permanently rules out one wall.

@@ signals
- "Choose **two** boundaries / lines / positions" and maximise something.
- The score is **distance × min(two values)** — the weaker side caps the result.
- `n` up to `10^5`: the O(n²) pairs (5·10⁹) are far too many.
- Elements in between **don't affect** the score of a pair (unlike *Trapping Rain Water*).

@@ recognize
Ask yourself: **"Is the score of a pair limited by its weaker end, and does moving the ends closer only ever shrink the other factor?"** If yes, start at the extremes and move the weaker end inward — every other pair involving the weaker end is provably no better than the one you just measured.

Disguised look-alikes:
- *Maximum width ramp / two people boarding with min(strength) × distance* — same "distance × min" shape.
- *Boats to Save People* (LeetCode 881) — sorted two pointers where the heavier person decides which end moves.
- *Trapping Rain Water* (LeetCode 42) — also two pointers that move the shorter side, but it sums water over **every** index, so the walls in between matter.

@@ interview
**You (clarify):** "Do walls between the two chosen ones affect the water? Can heights be zero? I return the amount, not the indices?" — *They don't affect it; zero is allowed; return the amount.*

**You (brute force first):** "Try every pair `i < j`, compute `(j − i) × min(h[i], h[j])`, keep the max. That's O(n²) — about 5·10⁹ pairs at `n = 10⁵`. Too slow."

**You (find the bottleneck):** "When I measure one pair, I learn something about a whole family of other pairs, and brute force ignores it. Say I'm at the two ends, `L` and `R`, and `h[L]` is the shorter wall. Any other container using wall `L` has its partner strictly closer, so it's narrower, and its level is still at most `h[L]`. So none of them can beat what I just measured. Wall `L` is finished — I can drop it."

**You (the idea):** "Two pointers at both ends. Measure, record the max, then move the **shorter** wall inward. Each step eliminates one wall, so it's n − 1 steps."

**Interviewer:** "Why not move the taller wall?"

**You:** "Moving the taller one makes the container narrower, and the level is still capped by the shorter wall we kept — so the area can only go down. It can never help."

**Interviewer:** "What if they're equal?" — **You:** "Then both walls are finished — neither can do better with a closer partner — so moving either is safe."

**You (complexity):** "O(n) time, O(1) space."

**You (test):** "`[1, 8, 6, 2, 5, 4, 8, 3, 7]`: ends give 8 × 1 = 8, move the 1. Then `(1, 8)`: 7 × 7 = 49, move the 7… the max stays 49. ✓"

@@ approach brute
@@ .title
Try every pair of walls
@@ .summary
Measure all (i, j), keep the max
@@ .goal
Find the pair of walls that holds the most water. First make sure we get the right answer — measure every possible container.
@@ .intuition
A container is just a choice of **two walls**. For any two walls we know exactly how much they hold: the width between them times the shorter wall's height.

So the most honest first attempt: for every wall `i`, pair it with every wall `j` to its right, compute the water, and remember the biggest number seen. No cleverness, no way to miss the best pair.
@@ .steps
Set `best = 0`.
Loop `i` from `0` to `n − 1` — the left wall.
Loop `j` from `i + 1` to `n − 1` — the right wall.
Compute `water = (j − i) × min(height[i], height[j])`.
If `water > best`, set `best = water`.
Return `best`.
@@ .whyWorks
The answer is the maximum of `water(i, j)` over **all** pairs `i < j`. The two loops visit every such pair exactly once, compute its exact water, and keep the running maximum. So the result is exactly that maximum.
@@ .dryRun
`height = [1, 2, 4, 3]`

| i | j | width | min height | water | best |
|---|---|---|---|---|---|
| 0 | 1 | 1 | min(1, 2) = 1 | 1 | 1 |
| 0 | 2 | 2 | min(1, 4) = 1 | 2 | 2 |
| 0 | 3 | 3 | min(1, 3) = 1 | 3 | 3 |
| 1 | 2 | 1 | min(2, 4) = 2 | 2 | 3 |
| 1 | 3 | 2 | min(2, 3) = 2 | **4** | **4** |
| 2 | 3 | 1 | min(4, 3) = 3 | 3 | 4 |

Answer **4** (walls at indices 1 and 3). Look at rows `(0, 1)` and `(0, 2)`: after `(0, 3)` we could already know they're worse — same level 1, smaller width.
@@ .visual
{"array":[1,2,4,3],"caption":"height = [1, 2, 4, 3]","steps":[
 {"hl":[0,1],"ptr":{"i":0,"j":1},"note":"Walls 0 and 1: width 1 × level min(1, 2) = 1.","state":"best = 1"},
 {"hl":[0,3],"ptr":{"i":0,"j":3},"note":"After (0, 2) → 2, we try (0, 3): width 3 × level 1 = 3. Wall 0 is so short that every pair with it is capped at level 1.","state":"best = 3"},
 {"hl":[1,2],"dim":[0],"ptr":{"i":1,"j":2},"note":"Walls 1 and 2: width 1 × level 2 = 2.","state":"best = 3"},
 {"hl":[1,3],"dim":[0],"ptr":{"i":1,"j":3},"note":"Walls 1 and 3: width 2 × level min(2, 3) = 4 — new best.","state":"best = 4"},
 {"hl":[2,3],"dim":[0,1],"ptr":{"i":2,"j":3},"note":"Walls 2 and 3: width 1 × level 3 = 3.","state":"best = 4"},
 {"ok":[1,3],"dim":[0,2],"note":"All n(n−1)/2 = 6 pairs measured. Answer 4.","state":"answer = 4"}
]}
@@ .time
O(n²)
@@ .space
O(1)
@@ .complexity
For `i = 0` the inner loop runs `n − 1` times, for `i = 1` it runs `n − 2` times, … → `n(n − 1) / 2` pairs, each measured in O(1). That's **O(n²)** time and **O(1)** extra space.
@@ .bottleneck
At `n = 10⁵` that's about **5·10⁹** pairs — far beyond a time limit.

The waste has a clear shape. When we measure a pair `(i, j)`, the **shorter** wall decides the level. Every *narrower* container that keeps that shorter wall has a smaller width and a level that is still at most that same short wall. So one measurement already tells us a whole family of other pairs is worse — and brute force measures them anyway.
@@ .improve
Start with the **widest** container (both ends) and use each measurement to throw away a whole family of pairs at once: whichever wall is shorter can never do better with a closer partner, so discard it and move that pointer inward. That is the *optimal* approach — there is no meaningful step in between (see below).
@@ .code
```go
// maxArea measures every pair of walls.
func maxArea(height []int) int {
    n, best := len(height), 0
    for i := 0; i < n; i++ {
        for j := i + 1; j < n; j++ {
            h := height[i]
            if height[j] < h {
                h = height[j] // the shorter wall sets the water level
            }
            if w := (j - i) * h; w > best {
                best = w
            }
        }
    }
    return best
}
```
```python
def maxArea(height):
    n, best = len(height), 0
    for i in range(n):
        for j in range(i + 1, n):
            water = (j - i) * min(height[i], height[j])   # shorter wall sets the level
            best = max(best, water)
    return best
```
```java
class Solution {
    public int maxArea(int[] height) {
        int n = height.length, best = 0;
        for (int i = 0; i < n; i++) {
            for (int j = i + 1; j < n; j++) {
                int water = (j - i) * Math.min(height[i], height[j]);   // shorter wall = level
                best = Math.max(best, water);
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
    int maxArea(vector<int>& height) {
        int n = height.size(), best = 0;
        for (int i = 0; i < n; ++i) {
            for (int j = i + 1; j < n; ++j) {
                int water = (j - i) * min(height[i], height[j]);   // shorter wall = level
                best = max(best, water);
            }
        }
        return best;
    }
};
```

@@ approach better
@@ .none
**There is no natural halfway step here — and inventing one would teach the wrong lesson.**

In many problems the "better" approach removes *part* of the waste with a standard tool: a hash map, sorting, prefix sums or binary search. None of those fits this problem:

- **Hashing** helps when, after fixing one element, the partner is an **exact value** to look up. Here the best partner for a wall isn't a specific value — it's a trade-off between distance and height.
- **Sorting by height** throws away positions, and the width `j − i` depends on positions. (There *is* a niche O(n log n) trick: process walls from tallest to shortest while tracking the leftmost and rightmost index seen so far. But it's more complex than the optimal solution and is not a stepping stone toward it, so we don't present it as one.)
- **Prefix sums / binary search** need something additive or monotonic along the array; `min(height[i], height[j])` is neither.

The jump from O(n²) to O(n) comes from **one observation**: *the shorter wall of the current pair can never be part of a better container with a closer partner*. Once you see that, you go straight to two pointers. So we move directly from brute force to the optimal approach.

@@ approach optimal
@@ .title
Two pointers, move the shorter wall
@@ .summary
Start wide; always move the shorter wall inward
@@ .goal
Find the best pair in **one** sweep, by proving at each step that one wall can be discarded forever.
@@ .insight
For the current pair `(L, R)`, suppose `height[L] <= height[R]`. Every other container that uses wall `L` has its partner **strictly closer** (narrower), and its level is **at most `height[L]`**. So none of them can beat the container we just measured — wall `L` is done. Move `L` inward. (Symmetric when `R` is shorter.)
@@ .intuition
Start with the **widest** container: the first and last wall. Now we want to try narrower containers — but which wall do we give up?

Think of it like a team whose strength is "weakest member × team size". Swapping out the **strongest** member and shrinking the team can't help — the weakest member still caps you, and the team is now smaller. The only hope is to replace the **weakest** member.

Same here. The water level is set by the **shorter** wall. If we move the **taller** wall inward, the width drops and the level still can't rise above the shorter wall we kept → the water can only go down. If we move the **shorter** wall inward, the width drops too, but we *might* find a much taller wall that raises the level enough to win.

So: measure, record the best, move the shorter wall. Repeat until the pointers meet.
@@ .steps
Set `L = 0`, `R = n − 1`, `best = 0`.
While `L < R`: compute `water = (R − L) × min(height[L], height[R])` and update `best`.
If `height[L] < height[R]`, move `L` one step right (wall `L` is finished).
Otherwise move `R` one step left (wall `R` is finished; on a tie both are finished, so either move is safe).
Return `best`.
@@ .whyWorks
**Claim:** when `height[L] <= height[R]`, no pair `(L, j)` with `L < j < R` holds more than the pair `(L, R)` we just measured.

**Proof:** `water(L, j) = (j − L) × min(height[L], height[j])`. Here `j − L < R − L` (narrower), and `min(height[L], height[j]) <= height[L] = min(height[L], height[R])` (the level can't exceed wall `L`). Both factors are no bigger, and the width is strictly smaller, so `water(L, j) <= water(L, R)`. Also every pair `(i, L)` with `i < L` was already discarded earlier. So wall `L` has no untried pair that could win, and dropping it loses nothing.

**Why moving the taller wall can never help:** if we dropped `R` instead and paired `L` with some `j < R`, that's exactly the family above — all no better than what we already have. So the only move that might find a bigger answer is moving the shorter wall.

**Putting it together (invariant):** before every step, the best container is either already recorded in `best` or lies **entirely inside** `[L, R]`. Each step discards one wall that provably has no better partner left, so the invariant holds. When `L == R` nothing is left inside, so `best` is the answer.
@@ .dryRun
`height = [1, 8, 6, 2, 5, 4, 8, 3, 7]`

| L | R | h[L] | h[R] | width | water | best | move |
|---|---|---|---|---|---|---|---|
| 0 | 8 | 1 | 7 | 8 | 8 × 1 = 8 | 8 | h[L] shorter → `L++` |
| 1 | 8 | 8 | 7 | 7 | 7 × 7 = **49** | **49** | h[R] shorter → `R--` |
| 1 | 7 | 8 | 3 | 6 | 6 × 3 = 18 | 49 | `R--` |
| 1 | 6 | 8 | 8 | 5 | 5 × 8 = 40 | 49 | tie → `R--` |
| 1 | 5 | 8 | 4 | 4 | 4 × 4 = 16 | 49 | `R--` |
| 1 | 4 | 8 | 5 | 3 | 3 × 5 = 15 | 49 | `R--` |
| 1 | 3 | 8 | 2 | 2 | 2 × 2 = 4 | 49 | `R--` |
| 1 | 2 | 8 | 6 | 1 | 1 × 6 = 6 | 49 | `R--` → `L == R`, stop |

Answer **49** after `n − 1 = 8` measurements instead of 36.
@@ .visual
{"array":[1,8,6,2,5,4,8,3,7],"caption":"height = [1, 8, 6, 2, 5, 4, 8, 3, 7]","steps":[
 {"hl":[0,8],"ptr":{"L":0,"R":8},"note":"Widest container: 8 × min(1, 7) = 8. Wall 0 (height 1) is shorter — every narrower container with it is worse. Drop it: L++.","state":"best = 8"},
 {"hl":[1,8],"dim":[0],"ptr":{"L":1,"R":8},"note":"7 × min(8, 7) = 49. Now wall 8 (height 7) is shorter → R--.","state":"best = 49"},
 {"hl":[1,7],"dim":[0,8],"ptr":{"L":1,"R":7},"note":"6 × min(8, 3) = 18. Wall 7 is shorter → R--.","state":"best = 49"},
 {"hl":[1,6],"dim":[0,7,8],"ptr":{"L":1,"R":6},"note":"5 × min(8, 8) = 40. A tie: both walls are finished, so moving either is safe → R--.","state":"best = 49"},
 {"hl":[1,5],"dim":[0,6,7,8],"ptr":{"L":1,"R":5},"note":"4 × min(8, 4) = 16 → R--. The next ones (15, 4, 6) are all smaller too.","state":"best = 49"},
 {"hl":[1,2],"dim":[0,3,4,5,6,7,8],"ptr":{"L":1,"R":2},"note":"Last pair: 1 × min(8, 6) = 6 → R--, pointers meet.","state":"best = 49"},
 {"ok":[1,8],"dim":[0,2,3,4,5,6,7],"note":"Done: 8 measurements, each one discarded a wall for good. Answer 49 (walls 1 and 8).","state":"answer = 49"}
]}
@@ .time
O(n)
@@ .space
O(1)
@@ .complexity
Every loop iteration moves exactly one pointer one step inward, so `R − L` drops by 1 each time. It starts at `n − 1`, so there are exactly **n − 1** iterations, each O(1) → **O(n)** time. Only `L`, `R` and `best` are stored → **O(1)** space.

For `n = 10⁵`: about 10⁵ steps instead of 5·10⁹.
@@ .bottleneck
- This is already optimal: any correct algorithm must look at every height at least once (an unseen wall could be huge), so Ω(n) is a lower bound.
- The greedy proof depends on the score being **width × min(heights)** with nothing in between mattering. Change the scoring (e.g. *Trapping Rain Water*, where every index holds its own water) and you need a different argument.
@@ .edgeCases
**Two walls** (`[1, 1]` → 1): one iteration, then the pointers meet.
**Equal heights** (`[8, …, 8]`): on a tie both walls are finished, so moving either pointer is correct.
**Zero-height walls** (`[0, 2]` → 0): the level is 0, so the water is 0 — no special case needed.
**Short walls between tall ends** (`[4, 3, 2, 1, 4]` → 16): the inner walls don't block anything; the outer pair wins immediately.
**Best pair is not the widest** (`[1, 2, 4, 3]` → 4 from indices 1 and 3): the first measurement (3) is beaten later, which is why we keep a running `best`.
**Overflow**: max is `(10⁵ − 1) × 10⁴ ≈ 10⁹`, which fits in a 32-bit `int`.
@@ .code
```go
// maxArea starts with the widest container and always moves the shorter wall.
func maxArea(height []int) int {
    left, right, best := 0, len(height)-1, 0
    for left < right {
        h := height[left]
        if height[right] < h {
            h = height[right]
        }
        if w := (right - left) * h; w > best {
            best = w
        }
        if height[left] < height[right] {
            left++ // the shorter wall can't do better with a closer partner
        } else {
            right--
        }
    }
    return best
}
```
```python
def maxArea(height):
    left, right, best = 0, len(height) - 1, 0
    while left < right:
        water = (right - left) * min(height[left], height[right])
        best = max(best, water)
        if height[left] < height[right]:
            left += 1                      # the shorter wall is finished
        else:
            right -= 1
    return best
```
```java
class Solution {
    public int maxArea(int[] height) {
        int left = 0, right = height.length - 1, best = 0;
        while (left < right) {
            int water = (right - left) * Math.min(height[left], height[right]);
            best = Math.max(best, water);
            if (height[left] < height[right]) left++;   // the shorter wall is finished
            else right--;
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
    int maxArea(vector<int>& height) {
        int left = 0, right = (int)height.size() - 1, best = 0;
        while (left < right) {
            int water = (right - left) * min(height[left], height[right]);
            best = max(best, water);
            if (height[left] < height[right]) ++left;   // the shorter wall is finished
            else --right;
        }
        return best;
    }
};
```

@@ harness
```python post
tests = [[1, 8, 6, 2, 5, 4, 8, 3, 7], [1, 1], [4, 3, 2, 1, 4], [1, 2, 1], [2, 3, 4, 5, 18, 17, 6], [1, 2, 4, 3]]
for h in tests:
    print(maxArea(list(h)))
```
```go post
import "fmt"

func main() {
    tests := [][]int{{1, 8, 6, 2, 5, 4, 8, 3, 7}, {1, 1}, {4, 3, 2, 1, 4}, {1, 2, 1}, {2, 3, 4, 5, 18, 17, 6}, {1, 2, 4, 3}}
    for _, h := range tests {
        fmt.Println(maxArea(append([]int(nil), h...)))
    }
}
```
```java post
public class Main {
    public static void main(String[] args) {
        int[][] tests = {{1, 8, 6, 2, 5, 4, 8, 3, 7}, {1, 1}, {4, 3, 2, 1, 4}, {1, 2, 1}, {2, 3, 4, 5, 18, 17, 6}, {1, 2, 4, 3}};
        for (int[] h : tests) {
            System.out.println(new Solution().maxArea(h.clone()));
        }
    }
}
```
```cpp post
#include <iostream>

int main() {
    vector<vector<int>> tests = {{1, 8, 6, 2, 5, 4, 8, 3, 7}, {1, 1}, {4, 3, 2, 1, 4}, {1, 2, 1}, {2, 3, 4, 5, 18, 17, 6}, {1, 2, 4, 3}};
    for (auto& h : tests) {
        vector<int> copy = h;
        cout << Solution().maxArea(copy) << "\n";
    }
}
```

@@ expected
49
1
16
2
17
4
