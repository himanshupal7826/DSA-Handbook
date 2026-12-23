@@ meta
id: 3sum
title: 3Sum
leetcode: 15
difficulty: Medium
pattern: 10-three-sum
related: 06-opposite-two-pointers, 02-hashmap-lookup, 11-four-sum, 05-sorting-based

@@ statement
Given an integer array `nums`, return **all unique triplets** `[nums[i], nums[j], nums[k]]` such that `i`, `j`, `k` are three **different** indices and

`nums[i] + nums[j] + nums[k] == 0`

"Unique" is about **values**, not indices: `[-1, 0, 1]` must appear only once even if several index choices produce it. The triplets (and the numbers inside them) can be returned in any order.

@@ examples
**Example 1**
```text
Input:  nums = [-1, 0, 1, 2, -1, -4]
Output: [[-1, -1, 2], [-1, 0, 1]]
Why:    -1 + 0 + 1 = 0 is found twice (using either -1), but it is listed once.
```

**Example 2**
```text
Input:  nums = [0, 1, 1]
Output: []
```

**Example 3**
```text
Input:  nums = [0, 0, 0, 0]
Output: [[0, 0, 0]]
Why:    four different index triples give [0, 0, 0] — it is listed once.
```

@@ constraints
- `3 <= nums.length <= 3000`
- `-10^5 <= nums[i] <= 10^5`

@@ recognition
This is the **Three Sum Pattern**: *fix one element, then solve Two Sum on the rest*. Once `nums[i]` is fixed, we need two more numbers summing to `−nums[i]` — that's exactly Two Sum.

Two things push us toward **sorting + two pointers** instead of a hash map:
1. We return **values**, not indices, so sorting costs us nothing.
2. We need **unique** triplets. In a sorted array, equal values sit next to each other, so duplicates can be skipped with a simple "same as the previous one?" check — no set of triplets needed.

@@ signals
- "Find all **triplets** / three numbers that sum to `0` (or a target)."
- "The answer must **not contain duplicate** triplets."
- Return **values**, not indices — sorting is allowed.
- `n <= 3000`: O(n³) = 2.7·10¹⁰ is hopeless, O(n²) = 9·10⁶ is the intended bound.

@@ recognize
Ask yourself: **"If I fix one element, does the rest become a problem I already know (Two Sum)?"** If the input can be sorted and duplicates must be removed, the sorted two-pointer version is usually the cleanest.

Disguised look-alikes:
- *3Sum Closest* (LeetCode 16) — same loops, but track the sum with the smallest `|sum − target|` instead of exact hits.
- *4Sum* (LeetCode 18) — fix **two** elements, then two pointers: O(n³).
- *Valid Triangle Number* (LeetCode 611) — sort, fix the largest side, two pointers count pairs with `a + b > c`.

@@ interview
**You (clarify):** "Do you want values or indices? Must triplets be unique by value? Can I modify / sort the input?" — *Values, unique, sorting is fine.*

**You (brute force first):** "Try every triple `i < j < k`, keep those summing to 0. To remove duplicates, sort each triple and put it in a set. That's O(n³) — at `n = 3000` about 4.5·10⁹ triples. Too slow."

**You (find the bottleneck):** "The innermost loop is searching for one **exact** value: `−(nums[i] + nums[j])`. That's a lookup, not a search. With a hash set of values seen between `i` and `j`, I get O(n²) — but I still need a set of sorted triples for dedupe."

**Interviewer:** "Can you avoid the extra sets?"

**You (the idea):** "Sort the array. Fix `i`; on the part to its right, use two pointers from both ends. If the sum is too small, move the left pointer right; too big, move the right pointer left. Duplicates are adjacent after sorting, so I skip an `i` equal to the previous `i`, and after a hit I skip left values equal to the one I just used. Also, once `nums[i] > 0`, everything to its right is positive too, so I can stop."

**You (complexity):** "Sorting O(n log n), then n outer steps × O(n) two-pointer sweep → O(n²). Extra space is O(1) besides the sort and the output. Same O(n²) time as the hash-set version, but no hash sets, no triple set, and the early break."

**You (test):** "Sorted `[-4, -1, -1, 0, 1, 2]`. `i = −4`: all sums negative. `i = −1`: `−1 −1 + 2 = 0` ✓, then `−1 + 0 + 1 = 0` ✓. Next `−1` is a duplicate → skip. `i = 0`: `0 + 1 + 2 > 0`. Result `[[-1,-1,2], [-1,0,1]]`. ✓"

@@ approach brute
@@ .title
Try every triple, dedupe with a set
@@ .summary
All (i, j, k); sorted triples in a set
@@ .goal
Find every group of three different positions whose values add to 0, and report each **value** triple once. First, just get it right.
@@ .intuition
Three unknown positions → three nested loops. Pick `i`, then `j` after it, then `k` after `j`, and check the sum. Using `i < j < k` makes sure we never use one position twice and never test the same group twice.

**Duplicates by value:** in `[-1, 0, 1, 2, -1, -4]`, positions `(0, 1, 2)` give `-1, 0, 1` and positions `(1, 2, 4)` give `0, 1, -1` — the same triplet. If we **sort each triple** before storing it, both become `(-1, 0, 1)`, and a **set** keeps only one copy.
@@ .steps
Create an empty set `found` of triples.
Loop `i` from `0`, `j` from `i + 1`, `k` from `j + 1` (all up to `n − 1`).
If `nums[i] + nums[j] + nums[k] == 0`, sort the three values and add the triple to `found`.
After all loops, return the triples in `found` as a list.
@@ .whyWorks
Every valid answer comes from at least one index triple `i < j < k`, and the loops visit every such triple once — so no answer is missed. Sorting the three values gives every equal-valued triple the **same** key, so the set stores each distinct triplet exactly once.
@@ .dryRun
`nums = [-1, 0, 1, 2, -1, -4]` — there are C(6, 3) = 20 triples; only three of them sum to 0:

| i, j, k | values | sum | sorted key | set after |
|---|---|---|---|---|
| 0, 1, 2 | −1, 0, 1 | **0** | (−1, 0, 1) | {(−1,0,1)} |
| 0, 3, 4 | −1, 2, −1 | **0** | (−1, −1, 2) | {(−1,0,1), (−1,−1,2)} |
| 1, 2, 4 | 0, 1, −1 | **0** | (−1, 0, 1) | unchanged — duplicate |
| (17 others) | … | ≠ 0 | — | — |

Answer: `[[-1, -1, 2], [-1, 0, 1]]`.
@@ .visual
{"array":[-1,0,1,2,-1,-4],"caption":"nums = [-1, 0, 1, 2, -1, -4]","steps":[
 {"hl":[0,1,2],"ptr":{"i":0,"j":1,"k":2},"note":"(0, 1, 2): −1 + 0 + 1 = 0 ✓ Sort → (−1, 0, 1), add to the set.","state":"found = {(-1,0,1)}"},
 {"hl":[0,3,4],"ptr":{"i":0,"j":3,"k":4},"note":"(0, 3, 4): −1 + 2 + (−1) = 0 ✓ Sort → (−1, −1, 2), add.","state":"found = {(-1,0,1), (-1,-1,2)}"},
 {"hl":[1,2,4],"ptr":{"i":1,"j":2,"k":4},"note":"(1, 2, 4): 0 + 1 + (−1) = 0 ✓ Sort → (−1, 0, 1) — already in the set, so it's ignored.","state":"found = {(-1,0,1), (-1,-1,2)}"},
 {"ok":[0,1,2,3,4],"note":"All 20 triples checked; 17 others didn't sum to 0. Answer: two unique triplets.","state":"answer = [[-1,-1,2], [-1,0,1]]"}
]}
@@ .time
O(n³)
@@ .space
O(m)
@@ .complexity
The three loops visit `n(n − 1)(n − 2) / 6` triples → **O(n³)**. Sorting three numbers and inserting into a set is O(1)-ish per hit (O(log m) for a tree set), which doesn't change the total.

The set holds the `m` unique triplets → **O(m)** space for the answer (no other extra memory).
@@ .bottleneck
At `n = 3000`: `3000³ / 6 ≈ 4.5·10⁹` triples — far too slow.

Look at the innermost loop. With `i` and `j` fixed, we need **one exact value**: `nums[k] = −(nums[i] + nums[j])`. The `k`-loop walks the rest of the array to answer *"does that value exist?"* — a **lookup** done as a linear scan.
@@ .improve
Answer the lookup in O(1) with a **hash set**. Fix `i`; walk `j` to the right while remembering the values between `i` and `j` in a set. At each `j`, check whether `−(nums[i] + nums[j])` is in the set. That removes the third loop.
@@ .code
```go
// threeSum checks every triple and dedupes with a set of sorted triples.
func threeSum(nums []int) [][]int {
    n := len(nums)
    found := map[[3]int]bool{}
    res := [][]int{}
    for i := 0; i < n; i++ {
        for j := i + 1; j < n; j++ {
            for k := j + 1; k < n; k++ {
                if nums[i]+nums[j]+nums[k] != 0 {
                    continue
                }
                a, b, c := nums[i], nums[j], nums[k]
                if a > b { // sort the three values so equal triplets share one key
                    a, b = b, a
                }
                if b > c {
                    b, c = c, b
                }
                if a > b {
                    a, b = b, a
                }
                key := [3]int{a, b, c}
                if !found[key] {
                    found[key] = true
                    res = append(res, []int{a, b, c})
                }
            }
        }
    }
    return res
}
```
```python
def threeSum(nums):
    n = len(nums)
    found = set()
    for i in range(n):
        for j in range(i + 1, n):
            for k in range(j + 1, n):
                if nums[i] + nums[j] + nums[k] == 0:
                    found.add(tuple(sorted((nums[i], nums[j], nums[k]))))   # same values -> same key
    return [list(t) for t in found]
```
```java
import java.util.*;

class Solution {
    public List<List<Integer>> threeSum(int[] nums) {
        int n = nums.length;
        Set<List<Integer>> found = new HashSet<>();
        for (int i = 0; i < n; i++) {
            for (int j = i + 1; j < n; j++) {
                for (int k = j + 1; k < n; k++) {
                    if (nums[i] + nums[j] + nums[k] == 0) {
                        int[] t = {nums[i], nums[j], nums[k]};
                        Arrays.sort(t);                      // same values -> same key
                        found.add(Arrays.asList(t[0], t[1], t[2]));
                    }
                }
            }
        }
        return new ArrayList<>(found);
    }
}
```
```cpp
#include <algorithm>
#include <set>
#include <vector>
using namespace std;

class Solution {
public:
    vector<vector<int>> threeSum(vector<int>& nums) {
        int n = nums.size();
        set<vector<int>> found;
        for (int i = 0; i < n; ++i)
            for (int j = i + 1; j < n; ++j)
                for (int k = j + 1; k < n; ++k)
                    if (nums[i] + nums[j] + nums[k] == 0) {
                        vector<int> t = {nums[i], nums[j], nums[k]};
                        sort(t.begin(), t.end());            // same values -> same key
                        found.insert(t);
                    }
        return vector<vector<int>>(found.begin(), found.end());
    }
};
```

@@ approach better
@@ .title
Fix one, hash set for the third
@@ .summary
Fix i; Two Sum with a hash set
@@ .goal
Remove the innermost loop. With two numbers fixed, the third is an **exact value** — look it up instead of scanning for it.
@@ .intuition
**What was wasteful?** For fixed `i` and `j`, the `k`-loop scanned the array for one specific number: `−(nums[i] + nums[j])`.

**The fix:** this is just **Two Sum** with target `−nums[i]`. Fix `i`. Walk `j` from `i + 1` to the end, and keep a hash set `seen` of the values you've walked past (strictly between `i` and `j`). At each `j`, ask: *"Is `need = −(nums[i] + nums[j])` in `seen`?"* If yes, `nums[i]`, `need`, `nums[j]` is a triplet. Then add `nums[j]` to `seen`.

Checking **before** adding `nums[j]` means the third number always comes from a **different** position. Duplicates by value still happen (the same triplet can be found from different `i`s), so we keep the **set of sorted triples** from brute force.
@@ .steps
Create an empty set `found` of triples.
For each `i` from `0` to `n − 1`: create an empty hash set `seen`.
For each `j` from `i + 1` to `n − 1`: compute `need = −(nums[i] + nums[j])`.
If `need` is in `seen`, sort `(nums[i], need, nums[j])` and add it to `found`.
Add `nums[j]` to `seen`.
Return the triples in `found`.
@@ .whyWorks
Take any valid index triple `a < b < c`. When the outer loop is at `i = a` and the inner loop reaches `j = c`, the set `seen` contains every value at positions `a + 1 … c − 1` — including `nums[b]`. And `need = −(nums[a] + nums[c]) = nums[b]`, so the lookup succeeds. Every answer is found; the sorted-triple set removes value duplicates exactly as in brute force.
@@ .dryRun
`nums = [-1, 0, 1, 2, -1, -4]`, outer `i = 0` (`nums[i] = −1`):

| j | nums[j] | need = −(−1 + nums[j]) | `seen` before | hit? | add to `found` |
|---|---|---|---|---|---|
| 1 | 0 | 1 | {} | no | — |
| 2 | 1 | 0 | {0} | **yes** | (−1, 0, 1) |
| 3 | 2 | −1 | {0, 1} | no | — |
| 4 | −1 | 2 | {0, 1, 2} | **yes** | (−1, −1, 2) |
| 5 | −4 | 5 | {0, 1, 2, −1} | no | — |

`i = 1` (value 0) then finds `0, 1, −1` at `j = 4` (need 1, seen = {1, 2}) → sorted (−1, 0, 1), already in `found`. `i = 2 … 4` find nothing new.

Answer: `[[-1, -1, 2], [-1, 0, 1]]`.
@@ .visual
{"array":[-1,0,1,2,-1,-4],"caption":"nums = [-1, 0, 1, 2, -1, -4], fixed i = 0","steps":[
 {"hl":[1],"ptr":{"i":0,"j":1},"note":"nums[i] = −1. j = 1: need = −(−1 + 0) = 1. seen is empty → no. Add 0.","state":"seen = {0}"},
 {"hl":[2],"ok":[],"ptr":{"i":0,"j":2},"note":"j = 2: need = −(−1 + 1) = 0. 0 is in seen ✓ → triplet (−1, 0, 1). Add 1.","state":"seen = {0, 1}, found = {(-1,0,1)}"},
 {"hl":[3],"ptr":{"i":0,"j":3},"note":"j = 3: need = −(−1 + 2) = −1. Not in seen (the other −1 is later). Add 2.","state":"seen = {0, 1, 2}"},
 {"hl":[4],"ptr":{"i":0,"j":4},"note":"j = 4: need = −(−1 + (−1)) = 2. 2 is in seen ✓ → triplet (−1, −1, 2). Add −1.","state":"seen = {0, 1, 2, -1}, found = {(-1,0,1), (-1,-1,2)}"},
 {"hl":[5],"ptr":{"i":0,"j":5},"note":"j = 5: need = 5. No. The outer loop then moves to i = 1 and finds (−1, 0, 1) again — the triple set discards it.","state":"found = {(-1,0,1), (-1,-1,2)}"}
]}
@@ .time
O(n²)
@@ .space
O(n + m)
@@ .complexity
Two loops visit every pair `(i, j)` once: `n(n − 1) / 2` pairs, each with one O(1)-average hash lookup and insert → **O(n²)**.

Space: the `seen` set holds up to `n` values (rebuilt for every `i`) → **O(n)**, plus the `found` set of `m` unique triplets → **O(n + m)** in total.
@@ .tradeoffs
- From O(n³) to O(n²): at `n = 3000` that's ~4.5·10⁶ pair checks instead of ~4.5·10⁹ triples.
- **Costs memory:** a hash set per `i`, plus a set of triples just to throw away duplicates.
- **Dedupe is still bolted on:** we generate the same triplet many times (once per index combination) and filter afterwards. With many repeated values (e.g. lots of zeros) that's a lot of wasted inserts.
- Hashing has a real constant factor: building a fresh hash set `n` times is noticeably slower than walking an array.
@@ .bottleneck
The time class O(n²) is already what the optimal solution achieves — enumerating the fixed element plus a linear search for the pair is the standard bound. What's left to fix is the *overhead*: two kinds of hash sets, and duplicates that are generated and then thrown away.
@@ .improve
**Sort the array first.** Then:
- Two Sum on the sorted suffix can be done with **two pointers** — no hash set.
- Equal values become **neighbours**, so duplicates can be skipped *as we go* (`nums[i] == nums[i − 1]` → skip) — no set of triples.
- Once `nums[i] > 0`, every remaining number is positive, so we can **stop early**.

Same O(n²) time, but O(1) extra memory and no duplicate generation.
@@ .code
```go
// threeSum fixes i and solves Two Sum on the rest with a hash set.
func threeSum(nums []int) [][]int {
    n := len(nums)
    found := map[[3]int]bool{}
    res := [][]int{}
    for i := 0; i < n; i++ {
        seen := map[int]bool{} // values strictly between i and j
        for j := i + 1; j < n; j++ {
            need := -(nums[i] + nums[j])
            if seen[need] {
                a, b, c := nums[i], need, nums[j]
                if a > b { // sort the triple so duplicates share one key
                    a, b = b, a
                }
                if b > c {
                    b, c = c, b
                }
                if a > b {
                    a, b = b, a
                }
                key := [3]int{a, b, c}
                if !found[key] {
                    found[key] = true
                    res = append(res, []int{a, b, c})
                }
            }
            seen[nums[j]] = true // add AFTER checking: the third number is a different index
        }
    }
    return res
}
```
```python
def threeSum(nums):
    n = len(nums)
    found = set()
    for i in range(n):
        seen = set()                       # values strictly between i and j
        for j in range(i + 1, n):
            need = -(nums[i] + nums[j])
            if need in seen:
                found.add(tuple(sorted((nums[i], need, nums[j]))))
            seen.add(nums[j])              # add AFTER checking
    return [list(t) for t in found]
```
```java
import java.util.*;

class Solution {
    public List<List<Integer>> threeSum(int[] nums) {
        int n = nums.length;
        Set<List<Integer>> found = new HashSet<>();
        for (int i = 0; i < n; i++) {
            Set<Integer> seen = new HashSet<>();            // values strictly between i and j
            for (int j = i + 1; j < n; j++) {
                int need = -(nums[i] + nums[j]);
                if (seen.contains(need)) {
                    int[] t = {nums[i], need, nums[j]};
                    Arrays.sort(t);
                    found.add(Arrays.asList(t[0], t[1], t[2]));
                }
                seen.add(nums[j]);                          // add AFTER checking
            }
        }
        return new ArrayList<>(found);
    }
}
```
```cpp
#include <algorithm>
#include <set>
#include <unordered_set>
#include <vector>
using namespace std;

class Solution {
public:
    vector<vector<int>> threeSum(vector<int>& nums) {
        int n = nums.size();
        set<vector<int>> found;
        for (int i = 0; i < n; ++i) {
            unordered_set<int> seen;                        // values strictly between i and j
            for (int j = i + 1; j < n; ++j) {
                int need = -(nums[i] + nums[j]);
                if (seen.count(need)) {
                    vector<int> t = {nums[i], need, nums[j]};
                    sort(t.begin(), t.end());
                    found.insert(t);
                }
                seen.insert(nums[j]);                       // add AFTER checking
            }
        }
        return vector<vector<int>>(found.begin(), found.end());
    }
};
```

@@ approach optimal
@@ .title
Sort + fix one + two pointers
@@ .summary
Sort; fix i; two pointers; skip duplicates
@@ .goal
Keep the O(n²) time, but drop the hash sets entirely: find pairs with two pointers on a **sorted** array, and skip duplicates **in place** instead of filtering them afterwards.
@@ .insight
After sorting, two facts do all the work: (1) on a sorted range, **Two Sum is two pointers** — too small → move left up, too big → move right down; (2) **equal values are adjacent**, so "is this a duplicate?" is just "is it equal to its neighbour?".
@@ .intuition
Sort the numbers. Now walk `i` from left to right; `nums[i]` is the **smallest** number of the triplet. We need two numbers to its right that sum to `−nums[i]`.

Put `L` just after `i` and `R` at the end:
- Sum **too small** → the only way up is a bigger left number: `L++`.
- Sum **too big** → need a smaller right number: `R--`.
- Sum **is 0** → record it, move both pointers, and **skip any left values equal to the one we just used** (they'd give the same triplet).

**Duplicate control, with no set:**
- If `nums[i]` equals `nums[i − 1]`, every triplet it could start was already found by `i − 1` → skip it.
- After a hit, skip repeats of `nums[L]` (once the left value and the target are fixed, the right value is forced, so this also avoids repeats on the right).

**Early stop:** if `nums[i] > 0`, all numbers to its right are ≥ it, so no three can sum to 0 — break.
@@ .steps
Sort `nums`.
For `i` from `0` to `n − 3`: if `nums[i] > 0`, stop. If `i > 0` and `nums[i] == nums[i − 1]`, skip this `i`.
Set `L = i + 1`, `R = n − 1`.
While `L < R`: compute `sum = nums[i] + nums[L] + nums[R]`.
If `sum < 0`, `L++`. If `sum > 0`, `R--`.
If `sum == 0`: record `[nums[i], nums[L], nums[R]]`, then `L++`, `R--`, and keep doing `L++` while `L < R` and `nums[L] == nums[L − 1]`.
Return the recorded triplets.
@@ .whyWorks
**Finding every triplet.** Fix `i`. On the sorted range `(i, n − 1]`, when `sum < 0`, `nums[L]` can't work with any remaining partner: `nums[R]` is the largest one left and it wasn't enough. When `sum > 0`, `nums[R]` is too big even with the smallest partner `nums[L]`. So each move discards only a value that provably can't complete a triplet with `nums[i]` — no valid pair is skipped. (This is the sorted Two Sum argument.)

**After a hit** at `(L, R)`: with `nums[i]` and `nums[L]` fixed, the third value is forced to be `nums[R]`. So any other pair using the same left value gives the **same** triplet — skipping equal `nums[L]` loses nothing new. Moving `R--` too is safe by the same logic: with `nums[i]` and `nums[R]` fixed, the left value is forced to be `nums[L]` — and repeats of that value are exactly what we skip.

**No duplicates.** Each triplet is found with its smallest element at the **first** occurrence of that value among `i`s (later equal `i`s are skipped), and for that `i`, each distinct left value is used once. So every distinct triplet is produced exactly once.

**Early break.** If `nums[i] > 0`, then `nums[i] + nums[L] + nums[R] >= 3·nums[i] > 0` for every remaining choice.
@@ .dryRun
`nums = [-1, 0, 1, 2, -1, -4]` → sorted `[-4, -1, -1, 0, 1, 2]` (indices 0–5)

| i | nums[i] | L | R | sum | action | result |
|---|---|---|---|---|---|---|
| 0 | −4 | 1 | 5 | −4 −1 + 2 = −3 | `L++` | |
| 0 | −4 | 2 | 5 | −4 −1 + 2 = −3 | `L++` | |
| 0 | −4 | 3 | 5 | −4 + 0 + 2 = −2 | `L++` | |
| 0 | −4 | 4 | 5 | −4 + 1 + 2 = −1 | `L++` → L = R, stop | |
| 1 | −1 | 2 | 5 | −1 −1 + 2 = **0** | record; `L = 3`, `R = 4`; nums[3] = 0 ≠ −1, no skip | `[-1,-1,2]` |
| 1 | −1 | 3 | 4 | −1 + 0 + 1 = **0** | record; `L = 4`, `R = 3` → stop | `[-1,0,1]` |
| 2 | −1 | — | — | — | same as `nums[1]` → **skip** | |
| 3 | 0 | 4 | 5 | 0 + 1 + 2 = 3 | `R--` → L = R, stop | |

`i` stops at `n − 3 = 3`. Answer: `[[-1, -1, 2], [-1, 0, 1]]` — produced once each, with no set.
@@ .visual
{"array":[-4,-1,-1,0,1,2],"caption":"sorted nums = [-4, -1, -1, 0, 1, 2]","steps":[
 {"hl":[0,1,5],"ptr":{"i":0,"L":1,"R":5},"note":"i = −4. Sum = −4 − 1 + 2 = −3 < 0 → L++. The next three sums are −3, −2, −1: all too small, L walks up to R. Nothing for −4.","state":"result = []"},
 {"hl":[1,2,5],"dim":[0],"ptr":{"i":1,"L":2,"R":5},"note":"i = −1. Sum = −1 − 1 + 2 = 0 ✓ Record. Move L→3, R→4. nums[3] = 0 differs from −1, so no skip.","state":"result = [[-1,-1,2]]"},
 {"hl":[1,3,4],"dim":[0],"ptr":{"i":1,"L":3,"R":4},"note":"Sum = −1 + 0 + 1 = 0 ✓ Record. L→4, R→3: pointers crossed.","state":"result = [[-1,-1,2], [-1,0,1]]"},
 {"hl":[2],"dim":[0,1],"ptr":{"i":2},"note":"i = 2 holds −1 again — the same as nums[1]. Every triplet it could start is already found → skip. No set needed.","state":"result = [[-1,-1,2], [-1,0,1]]"},
 {"hl":[3,4,5],"dim":[0,1,2],"ptr":{"i":3,"L":4,"R":5},"note":"i = 0. Sum = 0 + 1 + 2 = 3 > 0 → R--, pointers meet. i has reached n − 3: done.","state":"result = [[-1,-1,2], [-1,0,1]]"},
 {"ok":[1,2,3,4,5],"dim":[0],"note":"Two unique triplets, each produced exactly once.","state":"answer = [[-1,-1,2], [-1,0,1]]"}
]}
@@ .time
O(n²)
@@ .space
O(1)
@@ .complexity
- Sorting: **O(n log n)**.
- For each of at most `n` values of `i`, the two pointers only move toward each other, so the inner loop does at most `n` steps (the duplicate-skipping moves `L` too, so it's included) → **O(n²)**.
- Total: `O(n log n + n²) = `**O(n²)**.

Extra space: just `i`, `L`, `R` → **O(1)** beyond the output list and the sort itself (O(log n) stack for introsort/quicksort-style sorts; Python's Timsort may use up to O(n)).

**Honest comparison with the better approach:** both are **O(n²)** time. What improves is everything else: no hash sets (O(n) → O(1) extra), no set of triples, no generating the same triplet many times, cache-friendly array scans, and the early `nums[i] > 0` break. In practice this is several times faster.
@@ .bottleneck
- **O(n²) is the expected bound** for 3Sum; no known approach is substantially faster in general (it's a classic "3SUM-hard" problem).
- It **sorts the input in place**. If the caller needs the original order, copy first (O(n) memory).
- It returns **values**, not indices — sorting loses positions. If indices were required, use the hash-set approach.
@@ .edgeCases
**All zeros** (`[0, 0, 0, 0]` → `[[0, 0, 0]]`): the skip of equal `L` values after the hit prevents repeating it.
**No triplet** (`[0, 1, 1]` → `[]`): `i = 0`: 0 + 1 + 1 > 0 → `R--`, done.
**Repeated fixed value** (two `−1`s): skipped with `nums[i] == nums[i − 1]`, so `[-1, 0, 1]` isn't produced twice.
**Several triplets for one `i`** (`[-2, 0, 1, 1, 2]` → `[-2, 0, 2]`, `[-2, 1, 1]`): after a hit we move **both** pointers and keep searching.
**All positive / all negative**: the `nums[i] > 0` break (or all sums < 0) ends quickly.
**Overflow**: `|sum| <= 3·10⁵`, safe in 32-bit ints.
@@ .code
```go
import "sort"

// threeSum sorts, fixes the smallest element, and two-pointers the rest.
func threeSum(nums []int) [][]int {
    sort.Ints(nums)
    n := len(nums)
    res := [][]int{}
    for i := 0; i < n-2; i++ {
        if nums[i] > 0 {
            break // smallest of the three is positive: no sum can be 0
        }
        if i > 0 && nums[i] == nums[i-1] {
            continue // same fixed value as before: its triplets are already found
        }
        left, right := i+1, n-1
        for left < right {
            sum := nums[i] + nums[left] + nums[right]
            if sum < 0 {
                left++
            } else if sum > 0 {
                right--
            } else {
                res = append(res, []int{nums[i], nums[left], nums[right]})
                left++
                right--
                for left < right && nums[left] == nums[left-1] {
                    left++ // skip repeats of the value we just used
                }
            }
        }
    }
    return res
}
```
```python
def threeSum(nums):
    nums.sort()
    n, res = len(nums), []
    for i in range(n - 2):
        if nums[i] > 0:
            break                          # smallest of the three is positive
        if i > 0 and nums[i] == nums[i - 1]:
            continue                       # same fixed value: already handled
        left, right = i + 1, n - 1
        while left < right:
            s = nums[i] + nums[left] + nums[right]
            if s < 0:
                left += 1
            elif s > 0:
                right -= 1
            else:
                res.append([nums[i], nums[left], nums[right]])
                left += 1
                right -= 1
                while left < right and nums[left] == nums[left - 1]:
                    left += 1              # skip repeats of the value we just used
    return res
```
```java
import java.util.*;

class Solution {
    public List<List<Integer>> threeSum(int[] nums) {
        Arrays.sort(nums);
        int n = nums.length;
        List<List<Integer>> res = new ArrayList<>();
        for (int i = 0; i < n - 2; i++) {
            if (nums[i] > 0) break;                          // smallest is positive
            if (i > 0 && nums[i] == nums[i - 1]) continue;   // same fixed value
            int left = i + 1, right = n - 1;
            while (left < right) {
                int sum = nums[i] + nums[left] + nums[right];
                if (sum < 0) left++;
                else if (sum > 0) right--;
                else {
                    res.add(Arrays.asList(nums[i], nums[left], nums[right]));
                    left++;
                    right--;
                    while (left < right && nums[left] == nums[left - 1]) left++;   // skip repeats
                }
            }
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
    vector<vector<int>> threeSum(vector<int>& nums) {
        sort(nums.begin(), nums.end());
        int n = nums.size();
        vector<vector<int>> res;
        for (int i = 0; i < n - 2; ++i) {
            if (nums[i] > 0) break;                          // smallest is positive
            if (i > 0 && nums[i] == nums[i - 1]) continue;   // same fixed value
            int left = i + 1, right = n - 1;
            while (left < right) {
                int sum = nums[i] + nums[left] + nums[right];
                if (sum < 0) ++left;
                else if (sum > 0) --right;
                else {
                    res.push_back({nums[i], nums[left], nums[right]});
                    ++left;
                    --right;
                    while (left < right && nums[left] == nums[left - 1]) ++left;   // skip repeats
                }
            }
        }
        return res;
    }
};
```

@@ harness
```python post
def show(res):
    res = sorted(sorted(t) for t in res)   # canonical order: each triplet sorted, then the list
    return ",".join("[" + ",".join(map(str, t)) + "]" for t in res) or "[]"

tests = [[-1, 0, 1, 2, -1, -4], [0, 1, 1], [0, 0, 0], [0, 0, 0, 0], [-2, 0, 1, 1, 2], [3, -2, 1, 0, -1, -1, 2, -4]]
for nums in tests:
    print(show(threeSum(list(nums))))
```
```go post
import (
    "fmt"
    "sort"
    "strings"
)

func show(res [][]int) string {
    for _, t := range res {
        sort.Ints(t)
    }
    sort.Slice(res, func(a, b int) bool {
        for x := 0; x < 3; x++ {
            if res[a][x] != res[b][x] {
                return res[a][x] < res[b][x]
            }
        }
        return false
    })
    parts := []string{}
    for _, t := range res {
        parts = append(parts, fmt.Sprintf("[%d,%d,%d]", t[0], t[1], t[2]))
    }
    if len(parts) == 0 {
        return "[]"
    }
    return strings.Join(parts, ",")
}

func main() {
    tests := [][]int{{-1, 0, 1, 2, -1, -4}, {0, 1, 1}, {0, 0, 0}, {0, 0, 0, 0}, {-2, 0, 1, 1, 2}, {3, -2, 1, 0, -1, -1, 2, -4}}
    for _, nums := range tests {
        fmt.Println(show(threeSum(append([]int(nil), nums...))))
    }
}
```
```java post
public class Main {
    static String show(List<List<Integer>> res) {
        List<List<Integer>> rows = new ArrayList<>();
        for (List<Integer> t : res) {
            List<Integer> c = new ArrayList<>(t);
            Collections.sort(c);
            rows.add(c);
        }
        rows.sort((a, b) -> {
            for (int x = 0; x < 3; x++) {
                int cmp = Integer.compare(a.get(x), b.get(x));
                if (cmp != 0) return cmp;
            }
            return 0;
        });
        StringBuilder sb = new StringBuilder();
        for (List<Integer> t : rows) {
            if (sb.length() > 0) sb.append(",");
            sb.append("[").append(t.get(0)).append(",").append(t.get(1)).append(",").append(t.get(2)).append("]");
        }
        return sb.length() == 0 ? "[]" : sb.toString();
    }

    public static void main(String[] args) {
        int[][] tests = {{-1, 0, 1, 2, -1, -4}, {0, 1, 1}, {0, 0, 0}, {0, 0, 0, 0}, {-2, 0, 1, 1, 2}, {3, -2, 1, 0, -1, -1, 2, -4}};
        for (int[] nums : tests) {
            System.out.println(show(new Solution().threeSum(nums.clone())));
        }
    }
}
```
```cpp post
#include <iostream>
#include <string>

string show(vector<vector<int>> res) {
    for (auto& t : res) sort(t.begin(), t.end());
    sort(res.begin(), res.end());
    string out;
    for (auto& t : res) {
        if (!out.empty()) out += ",";
        out += "[" + to_string(t[0]) + "," + to_string(t[1]) + "," + to_string(t[2]) + "]";
    }
    return out.empty() ? "[]" : out;
}

int main() {
    vector<vector<int>> tests = {{-1, 0, 1, 2, -1, -4}, {0, 1, 1}, {0, 0, 0}, {0, 0, 0, 0}, {-2, 0, 1, 1, 2}, {3, -2, 1, 0, -1, -1, 2, -4}};
    for (auto& nums : tests) {
        vector<int> copy = nums;
        cout << show(Solution().threeSum(copy)) << "\n";
    }
}
```

@@ expected
[-1,-1,2],[-1,0,1]
[]
[0,0,0]
[0,0,0]
[-2,0,2],[-2,1,1]
[-4,1,3],[-2,-1,3],[-2,0,2],[-1,-1,2],[-1,0,1]
