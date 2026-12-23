@@ meta
id: daily-temperatures
title: Daily Temperatures
leetcode: 739
difficulty: Medium
pattern: 39-daily-temperatures
related: 36-next-greater-element, 35-monotonic-decreasing-stack, 34-monotonic-increasing-stack

@@ statement
You are given an array `temperatures`, where `temperatures[i]` is the temperature on day `i`.

Return an array `answer` where `answer[i]` is the **number of days you have to wait after day `i`** to get a **strictly warmer** temperature. If no warmer day ever comes, `answer[i] = 0`.

@@ examples
**Example 1**
```text
Input:  temperatures = [73, 74, 75, 71, 69, 72, 76, 73]
Output: [1, 1, 4, 2, 1, 1, 0, 0]
Why:    day 2 (75) waits until day 6 (76): 6 − 2 = 4 days.
        day 3 (71) waits until day 5 (72): 2 days.
        days 6 and 7 never see anything warmer → 0.
```

**Example 2**
```text
Input:  temperatures = [30, 40, 50, 60]
Output: [1, 1, 1, 0]
```

**Example 3**
```text
Input:  temperatures = [50, 50, 50]
Output: [0, 0, 0]
Why:    "warmer" means strictly greater — an equal temperature doesn't count.
```

@@ constraints
- `1 <= temperatures.length <= 10^5`
- `30 <= temperatures[i] <= 100`

@@ recognition
This is the **Daily Temperatures** pattern — a "next greater element" question that asks for a **distance** instead of a value. For every element we want *the first element to its right that is bigger*.

The trick is to flip the question. Instead of each day looking **forward** for its answer, let each new day look **back** at the days that are still waiting and answer all the ones it beats. The waiting days always form a **decreasing** sequence, so a **monotonic decreasing stack of indices** holds them, and each index is pushed and popped at most once.

@@ signals
- "For each element, find the **next** (or previous) element that is **greater** / **smaller**."
- "How many days / steps until …" — a **distance** to that next greater element.
- Answers are 0 / -1 when no such element exists.
- `n` up to 10⁵ → the O(n²) "scan forward from everyone" is too slow.

@@ recognize
Ask yourself: **"For each element, am I looking for the nearest element to one side that beats it?"** If yes, keep a stack of the elements that are **still waiting** for their answer. Each new element settles every waiting element it beats — they're always on top — and then waits itself.

The same idea in disguise:
- *Next Greater Element I / II* (496, 503) — same stack; return the value instead of the distance (II is circular: loop over the array twice).
- *Online Stock Span* (901) — "how many consecutive previous days were ≤ today?" is a *previous* greater element.
- *Car Fleet* (853) — sort by position, then a stack of arrival times merges cars that catch up.

Need the next **smaller** element instead? Flip the comparison and the stack becomes increasing.

@@ interview
**You (clarify):** "'Warmer' means strictly greater? And if no warmer day exists I return 0?" — *Yes and yes. Temperatures are between 30 and 100, and there are up to 10⁵ days.*

**You (brute force first):** "For each day, scan forward until I find a warmer one and record the distance. Worst case — temperatures that never rise — every scan goes to the end: n²/2 steps, about 5·10⁹ for n = 10⁵. Too slow."

**You (find the bottleneck):** "The forward scans repeat each other. If day 3 already scanned days 4, 5, 6 to find its answer, day 2 scans them again."

**You (an improvement using the constraints):** "Temperatures only take 71 values. If I walk from the right and keep `next[t]` = nearest index with temperature `t`, each day just checks the warmer temperatures `t+1 … 100` — at most 70 lookups. That's O(71·n), about 7·10⁶. It works, but it leans on the small value range."

**You (the idea):** "To be independent of the value range: flip the question. Walk left to right with a stack of days still waiting for a warmer day. When today is warmer than the day on top, today is that day's answer — pop it, record `i − top`, and keep popping. Then push today. The stack is always decreasing in temperature."

**Interviewer:** "Isn't the inner `while` loop O(n), making this O(n²)?"

**You:** "No — each index is pushed exactly once and popped at most once, so across the whole run there are at most n pops. Total work is O(n), amortized O(1) per day."

**You (complexity):** "O(n) time, O(n) space for the stack in the worst case — a strictly decreasing input never pops."

**You (test):** "`[73, 74, 75, 71, 69, 72, 76, 73]`: 74 pops 73 (ans 1); 75 pops 74 (1); push 71, 69; 72 pops 69 (1) and 71 (2); 76 pops 72 (1) and 75 (4); 73 waits. Leftovers stay 0 → `[1,1,4,2,1,1,0,0]`. ✓"

@@ approach brute
@@ .title
Scan forward from every day
@@ .summary
For each day, look ahead until warmer
@@ .goal
For each day, find the first later day that is strictly warmer, and report how far away it is.
@@ .intuition
Do exactly what the question says. Stand on day `i`. Walk forward one day at a time: day `i+1`, day `i+2`, … The first day that is **warmer** than day `i` is the answer, and the distance is `j − i`. If you fall off the end of the array, the answer stays 0.

Do that for every day. That's it.
@@ .steps
Create `answer` filled with 0s.
For each day `i` from `0` to `n − 1`:
Walk `j` from `i + 1` to `n − 1`.
At the first `j` with `temperatures[j] > temperatures[i]`, set `answer[i] = j − i` and stop walking.
If no such `j` exists, `answer[i]` stays 0.
@@ .whyWorks
For day `i`, `j` visits the later days in order, nearest first, and stops at the **first** warmer one. So `j − i` is exactly the wait to the nearest warmer day. If the walk ends without a hit, there is no warmer day and 0 is correct.
@@ .dryRun
`temperatures = [73, 74, 75, 71, 69, 72, 76, 73]`

| i | temp | days checked (j: temp) | first warmer | answer[i] |
|---|---|---|---|---|
| 0 | 73 | 1: 74 | day 1 | 1 |
| 1 | 74 | 2: 75 | day 2 | 1 |
| 2 | 75 | 3: 71, 4: 69, 5: 72, 6: 76 | day 6 | 4 |
| 3 | 71 | 4: 69, 5: 72 | day 5 | 2 |
| 4 | 69 | 5: 72 | day 5 | 1 |
| 5 | 72 | 6: 76 | day 6 | 1 |
| 6 | 76 | 7: 73 | none | 0 |
| 7 | 73 | — | none | 0 |

Notice day 2 checks days 3, 4, 5 — and then days 3 and 4 scan days 4 and 5 **again**.
@@ .visual
{"array":[73,74,75,71,69,72,76,73],"caption":"temperatures = [73, 74, 75, 71, 69, 72, 76, 73]","steps":[
 {"hl":[0,1],"ptr":{"i":0,"j":1},"note":"Day 0 (73): the very next day is 74 > 73 → wait 1 day.","state":"answer = [1, _, _, _, _, _, _, _]"},
 {"hl":[2,3],"ptr":{"i":2,"j":3},"note":"Day 2 (75): day 3 is 71 — not warmer, keep walking.","state":"answer = [1, 1, _, _, _, _, _, _]"},
 {"hl":[2,5],"dim":[3,4],"ptr":{"i":2,"j":5},"note":"Days 4 (69) and 5 (72) aren't warmer than 75 either…","state":"answer = [1, 1, _, _, _, _, _, _]"},
 {"hl":[2,6],"dim":[3,4,5],"ptr":{"i":2,"j":6},"note":"Day 6 is 76 > 75 → answer[2] = 6 − 2 = 4. Four comparisons for one day.","state":"answer = [1, 1, 4, _, _, _, _, _]"},
 {"hl":[3,5],"dim":[4],"ptr":{"i":3,"j":5},"note":"Day 3 (71) now re-scans day 4 and day 5 — work day 2 already did. Answer 2.","state":"answer = [1, 1, 4, 2, _, _, _, _]"},
 {"ok":[0,1,2,3,4,5,6,7],"note":"Continue for every day. On a non-increasing input every scan runs to the end: n(n−1)/2 comparisons.","state":"answer = [1, 1, 4, 2, 1, 1, 0, 0]"}
]}
@@ .time
O(n²)
@@ .space
O(1)
@@ .complexity
- Day `i` may scan up to `n − 1 − i` later days.
- Worst case: temperatures that **never rise** (e.g. all equal, or decreasing). Then every scan runs to the end: `(n − 1) + (n − 2) + … + 0 = n(n − 1)/2` → **O(n²)**.
- For `n = 10⁵` that's about **5·10⁹** comparisons — far too slow.

Apart from the output array, we use only two loop variables → **O(1)** extra space.
@@ .bottleneck
The forward scans **overlap**. Day 2 walks past days 3, 4, 5; then day 3 walks past days 4, 5 again; then day 4 walks past day 5 again. Information found by one scan is thrown away before the next one starts.

On a long cold spell followed by one hot day, every day in the spell scans the whole spell.
@@ .improve
Stop scanning blindly — **remember what lies ahead**. If we walk from right to left, then by the time we reach day `i` we've already seen every later day. With temperatures limited to 30…100, we can remember, for each possible temperature, the **nearest day** it occurs. Then "first warmer day" is a lookup over at most 70 temperatures instead of a scan over up to `n` days.
@@ .code
```go
// dailyTemperatures scans forward from every day to its first warmer day.
func dailyTemperatures(temperatures []int) []int {
    n := len(temperatures)
    answer := make([]int, n) // 0 = no warmer day
    for i := 0; i < n; i++ {
        for j := i + 1; j < n; j++ {
            if temperatures[j] > temperatures[i] { // strictly warmer
                answer[i] = j - i
                break // first warmer day found: stop
            }
        }
    }
    return answer
}
```
```python
def dailyTemperatures(temperatures):
    n = len(temperatures)
    answer = [0] * n                       # 0 = no warmer day
    for i in range(n):
        for j in range(i + 1, n):
            if temperatures[j] > temperatures[i]:   # strictly warmer
                answer[i] = j - i
                break                      # first warmer day found: stop
    return answer
```
```java
class Solution {
    public int[] dailyTemperatures(int[] temperatures) {
        int n = temperatures.length;
        int[] answer = new int[n];                  // 0 = no warmer day
        for (int i = 0; i < n; i++) {
            for (int j = i + 1; j < n; j++) {
                if (temperatures[j] > temperatures[i]) {   // strictly warmer
                    answer[i] = j - i;
                    break;                          // first warmer day found: stop
                }
            }
        }
        return answer;
    }
}
```
```cpp
#include <vector>
using namespace std;

class Solution {
public:
    vector<int> dailyTemperatures(vector<int>& temperatures) {
        int n = temperatures.size();
        vector<int> answer(n, 0);                   // 0 = no warmer day
        for (int i = 0; i < n; ++i) {
            for (int j = i + 1; j < n; ++j) {
                if (temperatures[j] > temperatures[i]) {   // strictly warmer
                    answer[i] = j - i;
                    break;                          // first warmer day found: stop
                }
            }
        }
        return answer;
    }
};
```

@@ approach better
@@ .title
Right-to-left with a "next occurrence" table
@@ .summary
Remember nearest index of each temperature
@@ .goal
Answer "where is the first warmer day after `i`?" **without rescanning the days after `i`**, by exploiting the fact that temperatures only take 71 different values (30…100).
@@ .intuition
**What was wasteful?** Each day re-walked days that earlier scans had already looked at.

**Walk backwards instead.** If we process days from right to left, then when we stand on day `i`, every later day has already been processed. Keep a small table:

> `next[t]` = the **nearest** day (smallest index so far) whose temperature is exactly `t`.

The first warmer day after `i` must have *some* temperature `w > temperatures[i]`. For each possible `w` (only up to 100), the nearest day with that temperature is `next[w]`. The answer is the **smallest** of those indices. Then record day `i` itself: `next[temperatures[i]] = i` (it's now the nearest day with that temperature).

**The catch — and it's important:** this only works because the temperatures live in a **tiny, known range**. The table has 101 slots and each day checks at most 70 of them. If values could be anything up to 10⁹, the table and the per-day loop would explode. That's why this is a stepping stone, not the final answer.
@@ .steps
Create `next[0..100]`, all set to "none" (∞).
Walk `i` from `n − 1` down to `0`. Let `t = temperatures[i]`.
Look at every warmer temperature `w = t + 1 … 100` and take `best = min(next[w])`.
If `best` is not ∞, set `answer[i] = best − i`; otherwise leave it 0.
Record this day: `next[t] = i`.
@@ .whyWorks
**Invariant:** when we reach day `i`, `next[w]` is the smallest index `> i` whose temperature is `w` (or ∞ if none). It holds because we process indices in decreasing order and overwrite `next[t]` each time — so the latest write is always the nearest (smallest) index seen so far.

The first warmer day after `i` has some temperature `w > t`, and it is the nearest day with that `w`, so its index appears as `next[w]`. Every `next[w]` with `w > t` is a warmer day after `i`, so none can be earlier than the true first warmer day. Therefore `min(next[w] for w > t)` is exactly the first warmer day.
@@ .dryRun
`temperatures = [73, 74, 75, 71, 69, 72, 76, 73]` — showing only the non-empty `next` entries **before** processing each day:

| i | t | next[] before (temp → day) | warmer candidates | best | answer[i] |
|---|---|---|---|---|---|
| 7 | 73 | — | none | ∞ | 0 |
| 6 | 76 | 73→7 | none | ∞ | 0 |
| 5 | 72 | 73→7, 76→6 | 73→7, 76→6 | 6 | 1 |
| 4 | 69 | 72→5, 73→7, 76→6 | 72→5, 73→7, 76→6 | 5 | 1 |
| 3 | 71 | 69→4, 72→5, 73→7, 76→6 | 72→5, 73→7, 76→6 | 5 | 2 |
| 2 | 75 | 69→4, 71→3, 72→5, 73→7, 76→6 | 76→6 | 6 | 4 |
| 1 | 74 | 69→4, 71→3, 72→5, 73→7, 75→2, 76→6 | 75→2, 76→6 | 2 | 1 |
| 0 | 73 | 69→4, 71→3, 72→5, 73→7, 74→1, 75→2, 76→6 | 74→1, 75→2, 76→6 | 1 | 1 |

Result: `[1, 1, 4, 2, 1, 1, 0, 0]`. Notice `next[73]` was overwritten from 7 to 0 at the end — the nearest 73 is always the latest one recorded.
@@ .visual
{"array":[73,74,75,71,69,72,76,73],"caption":"walk right → left; next[t] = nearest day with temperature t","steps":[
 {"hl":[7],"ptr":{"i":7},"note":"Day 7 (73): no warmer temperature recorded yet → 0. Record next[73] = 7.","state":"next: 73→7"},
 {"hl":[6],"ptr":{"i":6},"note":"Day 6 (76): check temps 77…100 — all empty → 0. Record next[76] = 6.","state":"next: 73→7, 76→6"},
 {"hl":[5],"ptr":{"i":5},"note":"Day 5 (72): warmer entries 73→7 and 76→6. Nearest is day 6 → answer 1.","state":"next: 72→5, 73→7, 76→6"},
 {"hl":[3],"dim":[4],"ptr":{"i":3},"note":"(Day 4 got 1.) Day 3 (71): warmer entries 72→5, 73→7, 76→6. Nearest is day 5 → answer 2. No re-scan of days 4–5.","state":"next: 69→4, 71→3, 72→5, 73→7, 76→6"},
 {"hl":[2],"ptr":{"i":2},"note":"Day 2 (75): only 76→6 is warmer → answer 4. At most 70 table checks per day, no matter how far away the answer is.","state":"next: 69→4, 71→3, 72→5, 73→7, 75→2, 76→6"},
 {"ok":[0,1,2,3,4,5,6,7],"note":"Days 1 and 0 finish the same way. Cost: n × (≤ 70) table checks.","state":"answer = [1, 1, 4, 2, 1, 1, 0, 0]"}
]}
@@ .time
O(n · W)
@@ .space
O(W)
@@ .complexity
Let `W` be the number of possible temperature values — here `W = 100 − 30 + 1 = 71`.
- Each day checks at most `W − 1 = 70` warmer temperatures → **O(W)** per day.
- `n` days → **O(n · W)**. For `n = 10⁵`, that's at most **7·10⁶** checks, versus 5·10⁹ for brute force.
- The table has a fixed 101 slots → **O(W)** extra space (constant for this problem, but it grows with the value range).

Because `W` is a fixed constant here, you could even call this O(n) — but that hides a factor of 70 and only holds because of the constraint.
@@ .tradeoffs
- **Huge practical win** over brute force for this problem's constraints.
- **Depends entirely on the small value range.** With temperatures up to 10⁹ (or real numbers), the table is impossible and the per-day loop is O(W) with a gigantic `W`. You'd need coordinate compression plus a range-minimum structure — much more machinery.
- Still does up to 70 checks per day even when the answer is the very next day.
@@ .bottleneck
The `O(W)` loop over every warmer temperature for every day. The work depends on the **range of values**, not on the actual structure of the data.
@@ .improve
Flip the question. Instead of each day *searching* for its warmer day, let each new day **settle the earlier days that are still waiting**. Walking left to right, the days still waiting form a **decreasing** run — so they fit on a stack, and a warm day pops exactly the ones it beats. Each day is pushed once and popped once: O(n), with no dependence on the value range.
@@ .code
```go
// dailyTemperatures walks right-to-left, remembering the nearest day of each temperature.
func dailyTemperatures(temperatures []int) []int {
    n := len(temperatures)
    answer := make([]int, n)
    const none = 1 << 30
    var next [101]int // next[t] = nearest index (so far) with temperature t
    for t := range next {
        next[t] = none
    }
    for i := n - 1; i >= 0; i-- {
        t := temperatures[i]
        best := none
        for w := t + 1; w <= 100; w++ { // only warmer temperatures: at most 70 checks
            if next[w] < best {
                best = next[w]
            }
        }
        if best != none {
            answer[i] = best - i
        }
        next[t] = i // day i is now the nearest day with temperature t
    }
    return answer
}
```
```python
def dailyTemperatures(temperatures):
    n = len(temperatures)
    answer = [0] * n
    NONE = float("inf")
    nxt = [NONE] * 101                     # nxt[t] = nearest index (so far) with temperature t
    for i in range(n - 1, -1, -1):
        t = temperatures[i]
        best = min(nxt[t + 1:101], default=NONE)   # only warmer temps: at most 70 checks
        if best != NONE:
            answer[i] = best - i
        nxt[t] = i                         # day i is now the nearest day with temperature t
    return answer
```
```java
import java.util.*;

class Solution {
    public int[] dailyTemperatures(int[] temperatures) {
        int n = temperatures.length;
        int[] answer = new int[n];
        final int NONE = Integer.MAX_VALUE;
        int[] next = new int[101];                  // next[t] = nearest index (so far) with temp t
        Arrays.fill(next, NONE);
        for (int i = n - 1; i >= 0; i--) {
            int t = temperatures[i], best = NONE;
            for (int w = t + 1; w <= 100; w++) {    // only warmer temperatures: at most 70 checks
                best = Math.min(best, next[w]);
            }
            if (best != NONE) answer[i] = best - i;
            next[t] = i;                            // day i is now the nearest day with temp t
        }
        return answer;
    }
}
```
```cpp
#include <climits>
#include <vector>
using namespace std;

class Solution {
public:
    vector<int> dailyTemperatures(vector<int>& temperatures) {
        int n = temperatures.size();
        vector<int> answer(n, 0);
        const int NONE = INT_MAX;
        vector<int> next(101, NONE);                // next[t] = nearest index (so far) with temp t
        for (int i = n - 1; i >= 0; --i) {
            int t = temperatures[i], best = NONE;
            for (int w = t + 1; w <= 100; ++w) {    // only warmer temperatures: at most 70 checks
                best = min(best, next[w]);
            }
            if (best != NONE) answer[i] = best - i;
            next[t] = i;                            // day i is now the nearest day with temp t
        }
        return answer;
    }
};
```

@@ approach optimal
@@ .title
Monotonic decreasing stack of waiting days
@@ .summary
Stack of unresolved days; warm day pops them
@@ .goal
Give every day its answer in **O(n) total**, without depending on the range of temperatures.
@@ .insight
**Flip the question.** Don't ask "which future day answers day `i`?" — ask "**which past days does today answer?**" Today answers every earlier day that is (a) still waiting and (b) colder than today. And the days still waiting are always in **decreasing** order of temperature: if an earlier waiting day were colder than a later waiting day, the later one would already have answered it. So the colder waiting days are always on **top** of a stack — exactly where we can pop them.
@@ .intuition
Picture a queue of people at a bus stop, each waiting for someone **taller** than them to arrive. A new person walks up. Everyone at the back of the line who is shorter than the newcomer has their wait end right now — the newcomer is their answer, and they leave. As soon as the person at the back is at least as tall as the newcomer, nobody further forward can be shorter (the line is always tallest at the front), so we stop. The newcomer then joins the back and starts waiting too.

In code, "the line" is a **stack of indices**:
- For each day `i`: **while** today is warmer than the day on top of the stack, pop that day `j` and set `answer[j] = i − j`.
- Then push `i`.
- Days still on the stack at the end never got a warmer day → their answer stays 0.

**Why store indices, not temperatures?** We need the index to compute the distance `i − j`, and we can always read the temperature back as `temperatures[j]`.
@@ .steps
Create `answer` filled with 0s and an empty stack of indices.
For each day `i` from left to right:
While the stack isn't empty and `temperatures[i] > temperatures[top]`: pop `j = top` and set `answer[j] = i − j`.
Push `i` — it now waits for its own warmer day.
When the loop ends, indices left on the stack keep `answer = 0`.
@@ .whyWorks
**Invariant:** the stack holds, from bottom to top, the days that haven't found a warmer day yet, in increasing index order and **non-increasing** temperature.

- **Answers are correct.** When day `i` pops day `j`, `temperatures[i] > temperatures[j]`. Could there be a warmer day between `j` and `i`? Any day `m` between them was processed earlier; if it were warmer than `j`, it would have popped `j` then. So `i` is the **first** warmer day after `j`, and `i − j` is right.
- **Nobody is missed.** We stop popping when the top is `≥` today. Everyone below the top is at least as warm as the top (non-increasing), so they're `≥` today too — today answers none of them.
- **Leftovers are correct.** A day still on the stack at the end was never beaten by any later day, so 0 is the right answer.
@@ .dryRun
`temperatures = [73, 74, 75, 71, 69, 72, 76, 73]` — stack shown as `index(temp)`, bottom → top:

| i | temp | pops (answer set) | stack after push |
|---|---|---|---|
| 0 | 73 | — | `0(73)` |
| 1 | 74 | 0 → answer[0] = 1 | `1(74)` |
| 2 | 75 | 1 → answer[1] = 1 | `2(75)` |
| 3 | 71 | — (71 < 75) | `2(75) 3(71)` |
| 4 | 69 | — (69 < 71) | `2(75) 3(71) 4(69)` |
| 5 | 72 | 4 → answer[4] = 1, 3 → answer[3] = 2; stop at 75 | `2(75) 5(72)` |
| 6 | 76 | 5 → answer[5] = 1, 2 → answer[2] = 4 | `6(76)` |
| 7 | 73 | — (73 < 76) | `6(76) 7(73)` |
| end | | 6 and 7 never popped → 0 | |

Result: `[1, 1, 4, 2, 1, 1, 0, 0]`. Total pushes: 8. Total pops: 6. Each index moved at most twice.
@@ .visual
{"array":[73,74,75,71,69,72,76,73],"caption":"temperatures = [73, 74, 75, 71, 69, 72, 76, 73] — stack shows index(temp), bottom → top","steps":[
 {"hl":[0],"ptr":{"i":0},"note":"Day 0 (73): nothing is waiting. Push 0.","state":"stack = [0(73)]"},
 {"hl":[1],"ok":[0],"ptr":{"i":1},"note":"Day 1 (74) > 73 on top → pop 0, answer[0] = 1 − 0 = 1. Push 1.","state":"stack = [1(74)]   answer[0]=1"},
 {"hl":[2],"ok":[0,1],"ptr":{"i":2},"note":"Day 2 (75) > 74 → pop 1, answer[1] = 1. Push 2.","state":"stack = [2(75)]   answer[1]=1"},
 {"hl":[3,4],"ok":[0,1],"ptr":{"i":4},"note":"Days 3 (71) and 4 (69) are colder than the top → nobody is answered; both just wait. The stack is decreasing.","state":"stack = [2(75), 3(71), 4(69)]"},
 {"hl":[5],"ok":[0,1,3,4],"ptr":{"i":5},"note":"Day 5 (72): beats 69 → answer[4] = 1; beats 71 → answer[3] = 2; 75 is warmer → stop. Push 5.","state":"stack = [2(75), 5(72)]"},
 {"hl":[6],"ok":[0,1,2,3,4,5],"ptr":{"i":6},"note":"Day 6 (76): beats 72 → answer[5] = 1; beats 75 → answer[2] = 6 − 2 = 4. Push 6.","state":"stack = [6(76)]"},
 {"hl":[7],"ok":[0,1,2,3,4,5],"dim":[6,7],"ptr":{"i":7},"note":"Day 7 (73) < 76 → push. The loop ends; days 6 and 7 are still waiting → answer 0.","state":"stack = [6(76), 7(73)]   answer = [1,1,4,2,1,1,0,0]"}
]}
@@ .time
O(n)
@@ .space
O(n)
@@ .complexity
The inner `while` can pop many indices on one day (day 6 popped two), so it *looks* like O(n²). Count differently — **per index, not per day**:
- Every index is **pushed exactly once** (when we reach it).
- Every index is **popped at most once** (once answered, it's gone for good).

So over the whole run there are at most `n` pushes and `n` pops: **≤ 2n** stack operations in total → **O(n)**, i.e. **amortized O(1)** per day. For `n = 10⁵` that's at most 2·10⁵ operations — and it doesn't care whether temperatures range over 71 values or 10⁹.

Space: in the worst case (a strictly decreasing input) nobody is ever popped and the stack holds all `n` indices → **O(n)**.
@@ .bottleneck
- Uses **O(n)** extra memory in the worst case, whereas the table approach used a fixed 101 slots. For this problem's constraints the table version is also fast; the stack wins on generality.
- A right-to-left variant also exists (keep a stack of "candidate warmer days" ahead of you) — same O(n), same idea mirrored.
@@ .edgeCases
**Equal temperatures** (`[50, 50, 50]`): use strict `>` when popping — an equal day is not warmer, so all answers stay 0.
**Strictly decreasing input** (`[100, 99, 98, 30]`): nothing is ever popped; the stack grows to `n` and every answer is 0.
**Strictly increasing input** (`[30, 40, 50, 60]`): each day pops the previous one → `[1, 1, 1, 0]`.
**Single day** (`[100]`): answer `[0]`.
**Last day**: never has a warmer day after it → always 0.
**Storing temperatures instead of indices**: you lose the position and can't compute `i − j` — push indices.
@@ .code
```go
// dailyTemperatures keeps a decreasing stack of days still waiting for a warmer day.
func dailyTemperatures(temperatures []int) []int {
    answer := make([]int, len(temperatures)) // days never popped keep 0
    stack := []int{}                          // indices; temperatures decrease bottom -> top
    for i, t := range temperatures {
        for len(stack) > 0 && t > temperatures[stack[len(stack)-1]] { // today settles colder days
            j := stack[len(stack)-1]
            stack = stack[:len(stack)-1]
            answer[j] = i - j
        }
        stack = append(stack, i) // today waits for its own warmer day
    }
    return answer
}
```
```python
def dailyTemperatures(temperatures):
    answer = [0] * len(temperatures)       # days never popped keep 0
    stack = []                             # indices; temperatures decrease bottom -> top
    for i, t in enumerate(temperatures):
        while stack and t > temperatures[stack[-1]]:   # today settles every colder waiting day
            j = stack.pop()
            answer[j] = i - j
        stack.append(i)                    # today waits for its own warmer day
    return answer
```
```java
import java.util.*;

class Solution {
    public int[] dailyTemperatures(int[] temperatures) {
        int n = temperatures.length;
        int[] answer = new int[n];                  // days never popped keep 0
        Deque<Integer> stack = new ArrayDeque<>();  // indices; temperatures decrease bottom -> top
        for (int i = 0; i < n; i++) {
            while (!stack.isEmpty() && temperatures[i] > temperatures[stack.peek()]) {
                int j = stack.pop();                // today settles a colder waiting day
                answer[j] = i - j;
            }
            stack.push(i);                          // today waits for its own warmer day
        }
        return answer;
    }
}
```
```cpp
#include <vector>
using namespace std;

class Solution {
public:
    vector<int> dailyTemperatures(vector<int>& temperatures) {
        int n = temperatures.size();
        vector<int> answer(n, 0);                   // days never popped keep 0
        vector<int> stack;                          // indices; temperatures decrease bottom -> top
        for (int i = 0; i < n; ++i) {
            while (!stack.empty() && temperatures[i] > temperatures[stack.back()]) {
                int j = stack.back();               // today settles a colder waiting day
                stack.pop_back();
                answer[j] = i - j;
            }
            stack.push_back(i);                     // today waits for its own warmer day
        }
        return answer;
    }
};
```

@@ harness
```python post
tests = [[73, 74, 75, 71, 69, 72, 76, 73], [30, 40, 50, 60], [30, 60, 90], [100], [50, 50, 50],
         [89, 62, 70, 58, 47, 47, 46, 76, 100, 70], [100, 99, 98, 30]]
for t in tests:
    print(*dailyTemperatures(list(t)))
```
```go post
import (
    "fmt"
    "strings"
)

func main() {
    tests := [][]int{
        {73, 74, 75, 71, 69, 72, 76, 73}, {30, 40, 50, 60}, {30, 60, 90}, {100}, {50, 50, 50},
        {89, 62, 70, 58, 47, 47, 46, 76, 100, 70}, {100, 99, 98, 30},
    }
    for _, t := range tests {
        r := dailyTemperatures(append([]int(nil), t...))
        fmt.Println(strings.Trim(fmt.Sprint(r), "[]"))
    }
}
```
```java post
public class Main {
    public static void main(String[] args) {
        int[][] tests = {
            {73, 74, 75, 71, 69, 72, 76, 73}, {30, 40, 50, 60}, {30, 60, 90}, {100}, {50, 50, 50},
            {89, 62, 70, 58, 47, 47, 46, 76, 100, 70}, {100, 99, 98, 30}
        };
        for (int[] t : tests) {
            int[] r = new Solution().dailyTemperatures(t.clone());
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
    vector<vector<int>> tests = {
        {73, 74, 75, 71, 69, 72, 76, 73}, {30, 40, 50, 60}, {30, 60, 90}, {100}, {50, 50, 50},
        {89, 62, 70, 58, 47, 47, 46, 76, 100, 70}, {100, 99, 98, 30}
    };
    for (auto& t : tests) {
        vector<int> copy = t;
        vector<int> r = Solution().dailyTemperatures(copy);
        for (size_t i = 0; i < r.size(); ++i) cout << (i ? " " : "") << r[i];
        cout << "\n";
    }
}
```

@@ expected
1 1 4 2 1 1 0 0
1 1 1 0
1 1 0
0
0 0 0
8 1 5 4 3 2 1 1 0 0
0 0 0 0
