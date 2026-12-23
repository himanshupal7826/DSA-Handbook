@@ meta
id: search-in-rotated-sorted-array
title: Search in Rotated Sorted Array
leetcode: 33
difficulty: Medium
pattern: 26-search-rotated-array
related: 20-classic-binary-search, 27-peak-element, 23-lower-bound

@@ statement
You are given an array `nums` of **distinct** integers that was sorted in ascending order and then **rotated** at some unknown index. For example `[0, 1, 2, 4, 5, 6, 7]` might become `[4, 5, 6, 7, 0, 1, 2]` (cut after the `2`, and the two pieces swapped).

Given an integer `target`, return its **index** in `nums`, or `-1` if it is not there.

You must write an algorithm that runs in **O(log n)** time.

@@ examples
**Example 1**
```text
Input:  nums = [4, 5, 6, 7, 0, 1, 2], target = 0
Output: 4
Why:    nums[4] = 0
```

**Example 2**
```text
Input:  nums = [4, 5, 6, 7, 0, 1, 2], target = 3
Output: -1
Why:    3 is not in the array
```

**Example 3**
```text
Input:  nums = [1], target = 0
Output: -1
```

@@ constraints
- `1 <= nums.length <= 5000`
- `-10^4 <= nums[i] <= 10^4`
- All values of `nums` are **unique**.
- `nums` is an ascending array that is possibly rotated (rotation by 0 is allowed — then it's just sorted).
- `-10^4 <= target <= 10^4`

@@ recognition
This is the **Search in Rotated Array** pattern from the binary-search family. The array is *almost* sorted: it climbs, drops **exactly once** (the "cliff", e.g. `7 → 0`), then climbs again. The statement also demands **O(log n)** — that phrase alone tells you the interviewer wants binary search.

Plain binary search breaks because the array isn't globally sorted. The fix is the pattern's one observation: wherever you put `mid`, the single cliff can be in only **one** of the two halves, so the **other half is perfectly sorted**, and in a sorted half you can tell in O(1) whether the target is there.

@@ signals
- "Sorted array **rotated** at an unknown pivot."
- "Must run in **O(log n)**" — a linear scan is explicitly ruled out.
- Values are **distinct** (this is what makes each comparison informative).
- The data ascends, drops once, then ascends again.

@@ recognize
Ask yourself: **"Is this data sorted except for one known kind of break?"** If yes, don't abandon binary search — find a comparison that still tells you which side to throw away.

The same trick shows up in disguise:
- *Find Minimum in Rotated Sorted Array* (LC 153) — compare `nums[mid]` with `nums[hi]` to decide which side holds the cliff. (This is exactly pass 1 of the better approach below.)
- *Search in Rotated Sorted Array II* (LC 81) — same idea with duplicates; when `nums[lo] == nums[mid] == nums[hi]` you can't tell which half is sorted and must shrink by one, so the worst case becomes O(n).
- *Find Peak Element* (LC 162) — not sorted at all, but comparing `nums[mid]` with `nums[mid + 1]` still tells you which half surely contains an answer.

@@ interview
**You (clarify):** "Are the values distinct? Could the array be not rotated at all? What should I return if the target is missing?" — *Distinct, rotation by 0 is allowed, return −1.*

**You (brute force first):** "The simplest correct thing is to scan every element and compare with the target. That's O(n) time, O(1) space. It's correct, but the problem asks for O(log n), so it doesn't meet the requirement."

**You (find the bottleneck):** "The scan ignores that the array is sorted almost everywhere — there is exactly one drop. Binary search fails only because of that one drop. If I know *where* it is, I'm back to two sorted pieces."

**You (better):** "I can find the drop with a binary search: compare `nums[mid]` to `nums[hi]`. If `nums[mid] > nums[hi]`, the drop is to the right of `mid`; otherwise it's at `mid` or to the left. That gives me the index of the minimum. Then the target can only live in one of the two sorted pieces, so I do a normal binary search there. Two O(log n) passes."

**Interviewer:** "Can you do it in one pass?"

**You (the idea):** "Yes. At any `mid`, one of the halves `[lo..mid]` or `[mid..hi]` must be sorted, because the single drop can't be on both sides. If `nums[lo] <= nums[mid]`, the left half is sorted, and I check `nums[lo] <= target < nums[mid]` to decide whether to go left. Otherwise the right half is sorted and I check `nums[mid] < target <= nums[hi]`. Either way I discard half."

**You (complexity):** "Each step halves the window: O(log n) time, O(1) space."

**You (test):** "Trace `[4,5,6,7,0,1,2]`, target 0: mid=3 (7), left `[4..7]` sorted, 0 not in it → lo=4. mid=5 (1), left `[0..1]` sorted, 0 in `[0, 1)` → hi=4. mid=4 (0) → found 4. ✓"

**Interviewer:** "What if values can repeat?" — **You:** "Then `nums[lo] == nums[mid]` might not tell me which half is sorted, e.g. `[1,0,1,1,1]`. I'd shrink `lo++` in that case; worst case becomes O(n)."

@@ approach brute
@@ .title
Scan every element
@@ .summary
Compare each element with target
@@ .goal
Find the position of `target`, ignoring the speed requirement for a moment. Can we solve it at all, in the most obvious way?
@@ .intuition
Forget that the array was ever sorted. It's just a list of numbers. If you were handed this list on paper and asked "where is the 0?", you'd read it left to right until you see a 0.

That's the whole idea: **look at every position** and stop when the value equals the target. If you reach the end without a match, the target isn't there.

This throws away a lot of information (the array is sorted almost everywhere), but it is obviously correct — a great starting point.
@@ .steps
Loop `i` from `0` to `n − 1`.
If `nums[i] == target`, return `i`.
If the loop finishes without a match, return `-1`.
@@ .whyWorks
If the target is in the array, it sits at some index `k`. The loop visits indices `0, 1, 2, …` in order, so it reaches `k` and returns it. If the loop finishes, it has compared the target against **every** element and none matched, so `-1` is the right answer. Since values are distinct, the first match is the only match.
@@ .dryRun
`nums = [4, 5, 6, 7, 0, 1, 2]`, `target = 0`

| i | nums[i] | equals 0? |
|---|---|---|
| 0 | 4 | no |
| 1 | 5 | no |
| 2 | 6 | no |
| 3 | 7 | no |
| 4 | **0** | ✅ return `4` |

With `target = 3`, all seven comparisons say "no", and we return `-1`.
@@ .visual
{"array":[4,5,6,7,0,1,2],"caption":"nums = [4, 5, 6, 7, 0, 1, 2], target = 0","steps":[
 {"hl":[0],"ptr":{"i":0},"note":"4 ≠ 0. Move on.","state":"comparisons: 1"},
 {"hl":[1],"ptr":{"i":1},"dim":[0],"note":"5 ≠ 0. Move on.","state":"comparisons: 2"},
 {"hl":[3],"ptr":{"i":3},"dim":[0,1,2],"note":"6 and 7 don't match either. We are walking through a sorted run one cell at a time.","state":"comparisons: 4"},
 {"ok":[4],"ptr":{"i":4},"dim":[0,1,2,3],"note":"nums[4] = 0 ✓ return 4. Worst case (target missing) we'd read all n cells.","state":"comparisons: 5"}
]}
@@ .time
O(n)
@@ .space
O(1)
@@ .complexity
In the worst case — the target is at the very end, or missing — the loop compares against all `n` elements, so it does **n** comparisons → **O(n)**.

We only keep the loop variable `i` → **O(1)** extra space.
@@ .bottleneck
The problem **requires O(log n)**, so this doesn't pass. For `n = 5000` the scan does up to 5000 comparisons; binary search would need about **13** (`log₂ 5000 ≈ 12.3`).

The waste is clear: the array is still sorted almost everywhere. Between `4` and `7` the values climb, between `0` and `2` they climb. There is exactly **one** place where they drop (`7 → 0`). The scan pays no attention to any of this order — one broken link shouldn't cost us the whole logarithm.
@@ .improve
The array is really **two sorted pieces** glued together: `[4, 5, 6, 7]` and `[0, 1, 2]`. If we knew where the second piece starts (the **rotation point** — the index of the smallest value), we could pick the right piece and run an ordinary binary search inside it.

And the rotation point itself can be found by binary search, because "is this index before or after the drop?" is a yes/no question that flips exactly once.
@@ .code
```go
// search scans every index until it finds target.
func search(nums []int, target int) int {
    for i, v := range nums {
        if v == target {
            return i
        }
    }
    return -1 // checked everything: target is not in the array
}
```
```python
def search(nums, target):
    for i, v in enumerate(nums):
        if v == target:
            return i
    return -1                              # checked everything: not present
```
```java
class Solution {
    public int search(int[] nums, int target) {
        for (int i = 0; i < nums.length; i++) {
            if (nums[i] == target) return i;
        }
        return -1;                                // checked everything: not present
    }
}
```
```cpp
#include <vector>
using namespace std;

class Solution {
public:
    int search(vector<int>& nums, int target) {
        for (int i = 0; i < (int)nums.size(); ++i) {
            if (nums[i] == target) return i;
        }
        return -1;                                // checked everything: not present
    }
};
```

@@ approach better
@@ .title
Find the rotation point, then binary search
@@ .summary
Binary-search the pivot, then the right piece
@@ .goal
Use the order that survived the rotation. Split the problem into two easy questions: *where does the second sorted piece start?* and *which piece could hold the target?* Each is answered by a binary search.
@@ .intuition
**What was wasteful?** The scan treated a nearly sorted array like random data.

**Step 1 — find the cliff.** The smallest value sits right after the drop; call its index `pivot`. To find it, compare the middle element with the **last** element of the window:
- `nums[mid] > nums[hi]` → the values go *down* somewhere between `mid` and `hi`, so the cliff (and the minimum) is **to the right** of `mid`: `lo = mid + 1`.
- `nums[mid] < nums[hi]` → `mid..hi` climbs smoothly, so the minimum is at `mid` or to its left: `hi = mid`.

**Step 2 — pick the piece.** Now we have two sorted pieces: `nums[0..pivot−1]` (the big values) and `nums[pivot..n−1]` (the small values). If `nums[pivot] <= target <= nums[n − 1]`, the target can only be in the right piece. Otherwise it can only be in the left piece.

**Step 3 — ordinary binary search** in that one piece.

Two binary searches, each O(log n).
@@ .steps
Set `lo = 0`, `hi = n − 1`. While `lo < hi`: `mid = lo + (hi − lo) / 2`.
If `nums[mid] > nums[hi]`, set `lo = mid + 1`; else set `hi = mid`.
When the loop ends, `pivot = lo` is the index of the smallest value.
If `nums[pivot] <= target <= nums[n − 1]`, binary-search the range `[pivot, n − 1]`.
Otherwise binary-search the range `[0, pivot − 1]` (empty if the array was never rotated).
Return the index found, or `-1`.
@@ .whyWorks
**Finding the pivot.** Every value in the left piece is bigger than every value in the right piece (the array was sorted before the cut). So `nums[mid] > nums[hi]` can only happen when `mid` is in the left piece and `hi` is in the right piece — the minimum is strictly after `mid`. If `nums[mid] < nums[hi]`, then `mid` and `hi` are in the same sorted piece, the values from `mid` to `hi` climb, and nothing to the right of `mid` can be smaller than `nums[mid]`. Each step keeps the minimum inside `[lo, hi]` and shrinks the window, so the loop ends at the minimum.

**Picking the piece.** The right piece holds exactly the values from `nums[pivot]` (the global minimum) up to `nums[n − 1]`. The left piece holds values all **greater** than `nums[n − 1]`. So a target in `[nums[pivot], nums[n − 1]]` can't be on the left, and any other target can't be on the right. Inside a sorted piece, ordinary binary search is correct.
@@ .dryRun
`nums = [4, 5, 6, 7, 0, 1, 2]`, `target = 0`

**Pass 1 — find the pivot**

| lo | hi | mid | nums[mid] | nums[hi] | nums[mid] > nums[hi]? | action |
|---|---|---|---|---|---|---|
| 0 | 6 | 3 | 7 | 2 | yes | `lo = 4` |
| 4 | 6 | 5 | 1 | 2 | no | `hi = 5` |
| 4 | 5 | 4 | 0 | 1 | no | `hi = 4` |
| 4 | 4 | — | — | — | loop ends | `pivot = 4` |

**Pick the piece:** `nums[4] = 0 <= 0 <= nums[6] = 2` → search `[4, 6]`.

**Pass 2 — binary search in `[4, 6]`**

| lo | hi | mid | nums[mid] | action |
|---|---|---|---|---|
| 4 | 6 | 5 | 1 | 1 > 0 → `hi = 4` |
| 4 | 4 | 4 | **0** | ✅ return `4` |

With `target = 3`: `3 > nums[6] = 2`, so we search `[0, 3]` = `[4, 5, 6, 7]`: mid=1 (5 > 3 → hi=0), mid=0 (4 > 3 → hi=−1) → return `-1`.
@@ .visual
{"array":[4,5,6,7,0,1,2],"caption":"nums = [4, 5, 6, 7, 0, 1, 2], target = 0","steps":[
 {"hl":[3,6],"ptr":{"lo":0,"mid":3,"hi":6},"note":"Pass 1. nums[mid] = 7 > nums[hi] = 2 → the drop is to the right of mid. lo = mid + 1.","state":"finding pivot"},
 {"hl":[5,6],"ptr":{"lo":4,"mid":5,"hi":6},"dim":[0,1,2,3],"note":"nums[mid] = 1 < nums[hi] = 2 → mid..hi climbs; the minimum is at mid or left. hi = mid.","state":"finding pivot"},
 {"hl":[4,5],"ptr":{"lo":4,"mid":4,"hi":5},"dim":[0,1,2,3,6],"note":"nums[mid] = 0 < nums[hi] = 1 → hi = mid = 4. Now lo == hi: pivot = 4.","state":"pivot = 4"},
 {"hl":[4,5,6],"ptr":{"lo":4,"hi":6},"dim":[0,1,2,3],"note":"0 lies in [nums[4], nums[6]] = [0, 2], so only the right piece can hold it.","state":"search range [4, 6]"},
 {"hl":[5],"ptr":{"lo":4,"mid":5,"hi":6},"dim":[0,1,2,3],"note":"Pass 2. nums[5] = 1 > 0 → hi = 4.","state":"search range [4, 6]"},
 {"ok":[4],"ptr":{"mid":4},"dim":[0,1,2,3,5,6],"note":"nums[4] = 0 ✓ return 4. Two binary searches of about log₂ n steps each.","state":"answer = 4"}
]}
@@ .time
O(log n)
@@ .space
O(1)
@@ .complexity
- **Pass 1:** every iteration shrinks `[lo, hi]` to about half its size (`lo = mid + 1` or `hi = mid`), so it runs about `log₂ n` times.
- **Pass 2:** an ordinary binary search on at most `n` elements → at most about `log₂ n + 1` iterations.

Total: about `2 · log₂ n` steps → **O(log n)**. For `n = 5000` that's roughly 26 comparisons instead of 5000. Only a handful of index variables → **O(1)** space.
@@ .tradeoffs
- This already meets the **O(log n)** requirement — the same Big-O as the optimal approach. Be honest about that in an interview.
- What it costs is **two passes** (about `2 log₂ n` steps instead of `log₂ n`), **two loops with different shapes** (`lo < hi` with `hi = mid`, then `lo <= hi` with `hi = mid − 1`) — twice the chances for an off-by-one — and an extra helper.
- What it gives you is a **reusable piece**: pass 1 on its own solves *Find Minimum in Rotated Sorted Array* (LC 153) and "how many times was the array rotated?".
@@ .bottleneck
Nothing asymptotic — it's already logarithmic. The waste is that pass 1 finds the exact cliff **even though we never needed it**. We only needed to know, at each step, *which side to throw away*. Locating the pivot precisely is a bigger question than we asked.
@@ .improve
Skip the pivot search. At any `mid`, the single cliff is either in `[lo..mid]` or in `[mid..hi]` — never both — so **one half is always fully sorted**. Find out which one with one comparison (`nums[lo] <= nums[mid]`), range-check the target against that sorted half, and discard half the window immediately. One loop, one pass.
@@ .code
```go
// search finds the rotation point, then binary-searches the one sorted piece that can hold target.
func search(nums []int, target int) int {
    n := len(nums)

    // Pass 1: index of the smallest value (where the second sorted piece starts).
    lo, hi := 0, n-1
    for lo < hi {
        mid := lo + (hi-lo)/2
        if nums[mid] > nums[hi] {
            lo = mid + 1 // the drop is somewhere to the right of mid
        } else {
            hi = mid // mid..hi climbs: the minimum is at mid or to its left
        }
    }
    pivot := lo

    // Pass 2: only one piece can contain target.
    if nums[pivot] <= target && target <= nums[n-1] {
        return binarySearch(nums, pivot, n-1, target)
    }
    return binarySearch(nums, 0, pivot-1, target)
}

// binarySearch is a classic search on the sorted range nums[lo..hi].
func binarySearch(nums []int, lo, hi, target int) int {
    for lo <= hi {
        mid := lo + (hi-lo)/2
        if nums[mid] == target {
            return mid
        } else if nums[mid] < target {
            lo = mid + 1
        } else {
            hi = mid - 1
        }
    }
    return -1
}
```
```python
def search(nums, target):
    n = len(nums)

    # Pass 1: index of the smallest value (where the second sorted piece starts).
    lo, hi = 0, n - 1
    while lo < hi:
        mid = (lo + hi) // 2
        if nums[mid] > nums[hi]:
            lo = mid + 1                   # the drop is to the right of mid
        else:
            hi = mid                       # minimum is at mid or to its left
    pivot = lo

    # Pass 2: only one piece can contain target.
    if nums[pivot] <= target <= nums[n - 1]:
        lo, hi = pivot, n - 1
    else:
        lo, hi = 0, pivot - 1              # empty when the array was never rotated
    while lo <= hi:                        # classic binary search
        mid = (lo + hi) // 2
        if nums[mid] == target:
            return mid
        if nums[mid] < target:
            lo = mid + 1
        else:
            hi = mid - 1
    return -1
```
```java
class Solution {
    public int search(int[] nums, int target) {
        int n = nums.length;

        // Pass 1: index of the smallest value (where the second sorted piece starts).
        int lo = 0, hi = n - 1;
        while (lo < hi) {
            int mid = lo + (hi - lo) / 2;
            if (nums[mid] > nums[hi]) lo = mid + 1;   // the drop is right of mid
            else hi = mid;                            // minimum is at mid or left
        }
        int pivot = lo;

        // Pass 2: only one piece can contain target.
        if (nums[pivot] <= target && target <= nums[n - 1]) {
            return binarySearch(nums, pivot, n - 1, target);
        }
        return binarySearch(nums, 0, pivot - 1, target);
    }

    private int binarySearch(int[] nums, int lo, int hi, int target) {
        while (lo <= hi) {
            int mid = lo + (hi - lo) / 2;
            if (nums[mid] == target) return mid;
            if (nums[mid] < target) lo = mid + 1;
            else hi = mid - 1;
        }
        return -1;
    }
}
```
```cpp
#include <vector>
using namespace std;

class Solution {
public:
    int search(vector<int>& nums, int target) {
        int n = nums.size();

        // Pass 1: index of the smallest value (where the second sorted piece starts).
        int lo = 0, hi = n - 1;
        while (lo < hi) {
            int mid = lo + (hi - lo) / 2;
            if (nums[mid] > nums[hi]) lo = mid + 1;   // the drop is right of mid
            else hi = mid;                            // minimum is at mid or left
        }
        int pivot = lo;

        // Pass 2: only one piece can contain target.
        if (nums[pivot] <= target && target <= nums[n - 1]) {
            return binarySearch(nums, pivot, n - 1, target);
        }
        return binarySearch(nums, 0, pivot - 1, target);
    }

private:
    int binarySearch(const vector<int>& nums, int lo, int hi, int target) {
        while (lo <= hi) {
            int mid = lo + (hi - lo) / 2;
            if (nums[mid] == target) return mid;
            if (nums[mid] < target) lo = mid + 1;
            else hi = mid - 1;
        }
        return -1;
    }
};
```

@@ approach optimal
@@ .title
One-pass binary search on the sorted half
@@ .summary
Find the sorted half; range-check target there
@@ .goal
Decide **at every step** which half to discard, without first locating the cliff — one binary search, one loop.
@@ .insight
The rotation creates exactly **one** cliff. Wherever `mid` lands, that cliff is in the left half or the right half, **never both** — so at least one half is a clean, sorted slice. Inside a sorted slice, a single range check (`is target between its two ends?`) tells you for sure whether the target can be there.
@@ .intuition
Think of the array as a staircase with one place where it falls back to the ground. Stand at `mid` and look both ways. One side is guaranteed to be a smooth staircase.

**Which side is smooth?** Compare `nums[lo]` with `nums[mid]`:
- `nums[lo] <= nums[mid]` → values never went down between `lo` and `mid` → the **left half is sorted**.
- `nums[lo] > nums[mid]` → the fall happened on the left → the **right half is sorted**.

**Is the target on the smooth side?** For a sorted left half, the target is there exactly when `nums[lo] <= target < nums[mid]`. If yes, go left; if no, it can only be on the right. Mirror this when the right half is sorted.

Every step throws away half the window, just like normal binary search.

**Why `<=` and not `<`?** When only two elements are left, `mid == lo`, so `nums[lo] == nums[mid]`. A one-element left half *is* sorted; `<=` says so correctly.
@@ .steps
Set `lo = 0`, `hi = n − 1`. Loop while `lo <= hi`.
Compute `mid = lo + (hi − lo) / 2`. If `nums[mid] == target`, return `mid`.
If `nums[lo] <= nums[mid]` (left half sorted): if `nums[lo] <= target < nums[mid]`, set `hi = mid − 1`; otherwise set `lo = mid + 1`.
Otherwise (right half sorted): if `nums[mid] < target <= nums[hi]`, set `lo = mid + 1`; otherwise set `hi = mid − 1`.
If the loop ends, return `-1`.
@@ .whyWorks
**Invariant:** if the target is in the array, it is inside `[lo, hi]`.

At each step, `mid` itself is checked directly. For the rest, look at the sorted half — say the left one, `nums[lo..mid]`, which is ascending. Every value in it lies between `nums[lo]` and `nums[mid]`. So if `target` is **not** in `[nums[lo], nums[mid])`, it cannot be at any index `lo..mid−1`, and discarding the left half is safe. If it **is** in that range, it can't be in the right half: every value to the right of `mid` is either still on the same climb (so **bigger** than `nums[mid]`) or comes after the cliff (so it belongs to the small piece and is **smaller** than `nums[lo]`). Either way it lies outside `[nums[lo], nums[mid])`. The mirror argument covers a sorted right half.

So every discard is provably safe, the window strictly shrinks, and the invariant holds until the target is found or the window is empty.
@@ .dryRun
`nums = [4, 5, 6, 7, 0, 1, 2]`, `target = 0`

| lo | hi | mid | nums[mid] | sorted half | target in it? | action |
|---|---|---|---|---|---|---|
| 0 | 6 | 3 | 7 | left `[4..7]` (4 ≤ 7) | 4 ≤ 0 < 7? no | `lo = 4` |
| 4 | 6 | 5 | 1 | left `[0..1]` (0 ≤ 1) | 0 ≤ 0 < 1? **yes** | `hi = 4` |
| 4 | 4 | 4 | **0** | — | — | ✅ return `4` |

`nums = [4, 5, 6, 7, 0, 1, 2]`, `target = 3`

| lo | hi | mid | nums[mid] | sorted half | target in it? | action |
|---|---|---|---|---|---|---|
| 0 | 6 | 3 | 7 | left `[4..7]` | 4 ≤ 3? no | `lo = 4` |
| 4 | 6 | 5 | 1 | left `[0..1]` | 0 ≤ 3 < 1? no | `lo = 6` |
| 6 | 6 | 6 | 2 | left `[2]` (2 ≤ 2) | 2 ≤ 3 < 2? no | `lo = 7` |
| 7 | 6 | — | — | — | window empty | return `-1` |

`nums = [6, 7, 1, 2, 3, 4, 5]`, `target = 7` (the right half is the sorted one)

| lo | hi | mid | nums[mid] | sorted half | target in it? | action |
|---|---|---|---|---|---|---|
| 0 | 6 | 3 | 2 | 6 ≤ 2? no → right `[2..5]` | 2 < 7 ≤ 5? no | `hi = 2` |
| 0 | 2 | 1 | **7** | — | — | ✅ return `1` |
@@ .visual
{"array":[4,5,6,7,0,1,2],"caption":"nums = [4, 5, 6, 7, 0, 1, 2], target = 0","steps":[
 {"hl":[0,1,2,3],"ptr":{"lo":0,"mid":3,"hi":6},"note":"nums[lo] = 4 ≤ nums[mid] = 7 → the left half [4, 5, 6, 7] is sorted.","state":"sorted half = left"},
 {"hl":[4,5,6],"ptr":{"lo":4,"hi":6},"dim":[0,1,2,3],"note":"Is 0 in [4, 7)? No → it can't be on the left. Throw the left half away: lo = 4.","state":"window [4, 6]"},
 {"hl":[4,5],"ptr":{"lo":4,"mid":5,"hi":6},"dim":[0,1,2,3],"note":"mid = 5. nums[lo] = 0 ≤ nums[mid] = 1 → left half [0, 1] is sorted. Is 0 in [0, 1)? Yes → hi = mid − 1 = 4.","state":"window [4, 4]"},
 {"ok":[4],"ptr":{"lo":4,"mid":4,"hi":4},"dim":[0,1,2,3,5,6],"note":"mid = 4, nums[4] = 0 ✓ return 4. Three probes, one pass — no pivot search needed.","state":"answer = 4"}
]}
@@ .time
O(log n)
@@ .space
O(1)
@@ .complexity
Each iteration either returns or discards about half of `[lo, hi]` (`hi = mid − 1` or `lo = mid + 1`). Starting from `n` elements, after `k` iterations at most `n / 2^k` remain, so the loop runs at most about `log₂ n + 1` times → **O(log n)**. For `n = 5000`, that's at most 13 probes.

Only `lo`, `mid`, `hi` are stored → **O(1)** extra space.

Compared with the better approach, it's the same Big-O but **one pass instead of two** (≈ `log₂ n` probes instead of ≈ `2 log₂ n`) and one loop shape instead of two.
@@ .bottleneck
- Relies on **distinct values**. With duplicates (LC 81), `nums[lo] == nums[mid] == nums[hi]` (e.g. `[1, 0, 1, 1, 1]`) gives no information about which half is sorted; the safe fix is `lo++` (and `hi--`), which makes the worst case **O(n)**.
- If you need the rotation point itself (e.g. "how many times was it rotated?"), the better approach's pass 1 is the right tool.
@@ .edgeCases
**Single element** (`[1]`, target 0 or 1): `lo = mid = hi = 0`; we check `nums[0]` and either return 0 or end with `-1`.
**Not rotated** (`[1, 3, 5, 7, 9]`, target 7): `nums[lo] <= nums[mid]` is always true, so this is plain binary search.
**Two elements, rotated** (`[3, 1]`, target 1): `mid == lo`, `nums[lo] <= nums[mid]` via `<=` → left half `[3]` is sorted; 1 is not in `[3, 3)` → `lo = 1` → found. With `<` this case would go the wrong way.
**Target at the cliff edges** (largest value `7` or smallest value `0`): range checks use `<=` at the outer end and `<` at `mid`, so neither end is skipped.
**Target missing**: the window shrinks to empty and we return `-1`.
**Overflow**: `mid = lo + (hi − lo) / 2` never overflows (habit from larger arrays; here `n ≤ 5000`).
@@ .code
```go
// search does one binary search, each step finding which half is sorted.
func search(nums []int, target int) int {
    lo, hi := 0, len(nums)-1
    for lo <= hi {
        mid := lo + (hi-lo)/2
        if nums[mid] == target {
            return mid
        }
        if nums[lo] <= nums[mid] { // left half nums[lo..mid] is sorted (<= matters when lo == mid)
            if nums[lo] <= target && target < nums[mid] {
                hi = mid - 1 // target is inside the sorted left half
            } else {
                lo = mid + 1
            }
        } else { // right half nums[mid..hi] is sorted
            if nums[mid] < target && target <= nums[hi] {
                lo = mid + 1 // target is inside the sorted right half
            } else {
                hi = mid - 1
            }
        }
    }
    return -1
}
```
```python
def search(nums, target):
    lo, hi = 0, len(nums) - 1
    while lo <= hi:
        mid = (lo + hi) // 2
        if nums[mid] == target:
            return mid
        if nums[lo] <= nums[mid]:          # left half is sorted (<= matters when lo == mid)
            if nums[lo] <= target < nums[mid]:
                hi = mid - 1               # target is inside the sorted left half
            else:
                lo = mid + 1
        else:                              # right half is sorted
            if nums[mid] < target <= nums[hi]:
                lo = mid + 1               # target is inside the sorted right half
            else:
                hi = mid - 1
    return -1
```
```java
class Solution {
    public int search(int[] nums, int target) {
        int lo = 0, hi = nums.length - 1;
        while (lo <= hi) {
            int mid = lo + (hi - lo) / 2;
            if (nums[mid] == target) return mid;
            if (nums[lo] <= nums[mid]) {                  // left half is sorted
                if (nums[lo] <= target && target < nums[mid]) hi = mid - 1;
                else lo = mid + 1;
            } else {                                      // right half is sorted
                if (nums[mid] < target && target <= nums[hi]) lo = mid + 1;
                else hi = mid - 1;
            }
        }
        return -1;
    }
}
```
```cpp
#include <vector>
using namespace std;

class Solution {
public:
    int search(vector<int>& nums, int target) {
        int lo = 0, hi = (int)nums.size() - 1;
        while (lo <= hi) {
            int mid = lo + (hi - lo) / 2;
            if (nums[mid] == target) return mid;
            if (nums[lo] <= nums[mid]) {                  // left half is sorted
                if (nums[lo] <= target && target < nums[mid]) hi = mid - 1;
                else lo = mid + 1;
            } else {                                      // right half is sorted
                if (nums[mid] < target && target <= nums[hi]) lo = mid + 1;
                else hi = mid - 1;
            }
        }
        return -1;
    }
};
```

@@ harness
```python post
tests = [([4, 5, 6, 7, 0, 1, 2], 0), ([4, 5, 6, 7, 0, 1, 2], 3), ([1], 0), ([5, 1, 3], 5),
         ([1, 3, 5, 7, 9], 7), ([6, 7, 1, 2, 3, 4, 5], 7), ([3, 1], 1)]
for nums, target in tests:
    print(search(list(nums), target))
```
```go post
import "fmt"

func main() {
    tests := []struct {
        nums   []int
        target int
    }{{[]int{4, 5, 6, 7, 0, 1, 2}, 0}, {[]int{4, 5, 6, 7, 0, 1, 2}, 3}, {[]int{1}, 0}, {[]int{5, 1, 3}, 5},
        {[]int{1, 3, 5, 7, 9}, 7}, {[]int{6, 7, 1, 2, 3, 4, 5}, 7}, {[]int{3, 1}, 1}}
    for _, t := range tests {
        fmt.Println(search(append([]int(nil), t.nums...), t.target))
    }
}
```
```java post
public class Main {
    public static void main(String[] args) {
        int[][] nums = {{4, 5, 6, 7, 0, 1, 2}, {4, 5, 6, 7, 0, 1, 2}, {1}, {5, 1, 3}, {1, 3, 5, 7, 9}, {6, 7, 1, 2, 3, 4, 5}, {3, 1}};
        int[] targets = {0, 3, 0, 5, 7, 7, 1};
        for (int t = 0; t < nums.length; t++) {
            System.out.println(new Solution().search(nums[t].clone(), targets[t]));
        }
    }
}
```
```cpp post
#include <iostream>

int main() {
    vector<vector<int>> nums = {{4, 5, 6, 7, 0, 1, 2}, {4, 5, 6, 7, 0, 1, 2}, {1}, {5, 1, 3}, {1, 3, 5, 7, 9}, {6, 7, 1, 2, 3, 4, 5}, {3, 1}};
    vector<int> targets = {0, 3, 0, 5, 7, 7, 1};
    for (size_t t = 0; t < nums.size(); ++t) {
        vector<int> copy = nums[t];
        cout << Solution().search(copy, targets[t]) << "\n";
    }
}
```

@@ expected
4
-1
-1
0
3
1
1
