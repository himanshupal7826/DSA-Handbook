@@ meta
id: two-sum
title: Two Sum
leetcode: 1
difficulty: Easy
pattern: 02-hashmap-lookup
related: 01-frequency-counter, 06-opposite-two-pointers, 03-prefix-sum

@@ statement
Given an array of integers `nums` and an integer `target`, return the **indices** of the two numbers that add up to `target`.

You may assume that each input has **exactly one** solution, and you may **not** use the same element twice. You can return the answer in any order.

@@ examples
**Example 1**
```text
Input:  nums = [2, 7, 11, 15], target = 9
Output: [0, 1]
Why:    nums[0] + nums[1] = 2 + 7 = 9
```

**Example 2**
```text
Input:  nums = [3, 2, 4], target = 6
Output: [1, 2]
Why:    nums[1] + nums[2] = 2 + 4 = 6   (NOT [0, 0] — we can't use 3 twice)
```

**Example 3**
```text
Input:  nums = [3, 3], target = 6
Output: [0, 1]
```

@@ constraints
- `2 <= nums.length <= 10^4`
- `-10^9 <= nums[i] <= 10^9`
- `-10^9 <= target <= 10^9`
- Exactly one valid answer exists.

@@ recognition
This is a **Hash Map Lookup** problem. The moment you fix one number `x`, its partner is not "some number that fits" — it is **exactly** `target − x`. A question of the form *"does this exact value exist, and where?"* is what a hash map answers in O(1).

The array is **not sorted** and we must return **original indices**, which nudges us away from sorting (sorting scrambles positions) and toward remembering what we've already seen.

@@ signals
- "Find **two** elements that satisfy a relation" (sum, difference, XOR equals something).
- Once you fix one element, the other is **fully determined** (`need = target − x`).
- You must return **indices**, and the input is **unsorted**.
- `n` up to `10^4`–`10^5`: O(n²) is borderline or too slow, so the interviewer expects better.

@@ recognize
Ask yourself: **"If I fix one element, do I know exactly what its partner must be?"** If yes, you don't need to *search* for the partner — you need to *look it up*. Keep a map of what you've already passed and check it before moving on.

The same trick shows up in disguise:
- *Subarray Sum Equals K* — the "partner" is an earlier prefix sum equal to `prefix − k`.
- *Contains Duplicate* — the "partner" is the same value seen before.
- *Longest Consecutive Sequence* — "does `x − 1` exist?" decides where a run starts.

If the input is **sorted** (Two Sum II), the same question is answered by **two pointers** with O(1) space instead.

@@ interview
**You (clarify):** "Can the array have negatives or duplicates? Is there always exactly one answer? Should I return indices or values?" — *Indices, exactly one answer, negatives and duplicates allowed.*

**You (brute force first):** "The simplest correct thing is to try every pair `i < j` and check if they sum to the target. That's O(n²) time and O(1) space. With `n = 10⁴` that's about 50 million pair checks — it works, but let me see if I can do better."

**You (find the bottleneck):** "The inner loop is really asking one question: *does `target − nums[i]` exist somewhere?* I'm answering that by scanning, which is O(n) per question. If I could answer it in O(1), the whole thing becomes O(n)."

**You (the idea):** "A hash map gives O(1) average lookups. I'll walk the array once, and for each number compute `need = target − x`. If `need` is already in my map, I've found the pair. Otherwise I store `x → index` and continue."

**Interviewer:** "Why check before inserting?"

**You:** "So I never pair an element with itself. With `[3, 2, 4]` and target 6, if I inserted 3 first I'd find `need = 3` immediately and return `[0, 0]`. Checking first guarantees the match is at an earlier index."

**You (complexity):** "One pass, O(1) average per lookup → O(n) time. The map can hold up to n entries → O(n) space. I'm trading memory for speed."

**You (test):** "Let me trace `[2, 7, 11, 15]`, target 9: at i=0, need 7, map empty, store 2→0. At i=1, need 2, found at index 0 → return `[0, 1]`. ✓"

**Interviewer:** "What if the array were sorted?" — **You:** "Then two pointers from both ends gives O(n) time with O(1) extra space."

@@ approach brute
@@ .title
Check every pair
@@ .summary
Try all pairs (i, j)
@@ .goal
We need **two different positions** whose values add up to `target`. Before thinking about speed, let's make sure we can solve it *at all*. What's the most obvious thing a human would do with a short list on paper?
@@ .intuition
Pick the first number. Add it to every number after it and see if any sum hits the target. If none does, pick the second number and repeat. Keep going until you find a hit.

That's it. No tricks — just **try every possible pair**. Since we only pair index `i` with indices `j > i`, we never use the same element twice and never check the same pair twice (`(0,1)` and `(1,0)` are the same pair).
@@ .steps
Loop `i` from `0` to `n − 1` — this is the "first number".
For each `i`, loop `j` from `i + 1` to `n − 1` — every number after it.
If `nums[i] + nums[j] == target`, return `[i, j]`.
If both loops finish without a hit, no pair exists (the problem promises this won't happen).
@@ .whyWorks
Every valid answer is some pair `(i, j)` with `i < j`. The two loops visit **every** such pair exactly once. So if an answer exists, we are guaranteed to reach it — we simply can't miss it. That's what makes brute force a great first step: it's obviously correct.
@@ .dryRun
`nums = [2, 7, 11, 15]`, `target = 9`

| i | j | nums[i] + nums[j] | equals 9? |
|---|---|---|---|
| 0 | 1 | 2 + 7 = **9** | ✅ return `[0, 1]` |

We got lucky — the answer was the very first pair. Now try `nums = [3, 2, 4]`, `target = 6`:

| i | j | sum | equals 6? |
|---|---|---|---|
| 0 | 1 | 3 + 2 = 5 | no |
| 0 | 2 | 3 + 4 = 7 | no |
| 1 | 2 | 2 + 4 = **6** | ✅ return `[1, 2]` |
@@ .visual
{"array":[3,2,4],"caption":"nums = [3, 2, 4], target = 6","steps":[
 {"hl":[0,1],"ptr":{"i":0,"j":1},"note":"Fix i = 0 (value 3). Try j = 1: 3 + 2 = 5 ≠ 6.","state":"pairs checked: 1"},
 {"hl":[0,2],"ptr":{"i":0,"j":2},"note":"Still i = 0. Try j = 2: 3 + 4 = 7 ≠ 6. No partner for 3.","state":"pairs checked: 2"},
 {"hl":[1,2],"ptr":{"i":1,"j":2},"dim":[0],"note":"Move to i = 1 (value 2). Try j = 2: 2 + 4 = 6 ✓","state":"pairs checked: 3"},
 {"ok":[1,2],"dim":[0],"note":"Found it → return [1, 2]. In the worst case we'd check every one of the n(n−1)/2 pairs.","state":"answer = [1, 2]"}
]}
@@ .time
O(n²)
@@ .space
O(1)
@@ .complexity
For `i = 0` the inner loop runs `n − 1` times, for `i = 1` it runs `n − 2` times, and so on down to 0. That adds up to

`(n − 1) + (n − 2) + … + 1 = n(n − 1) / 2`

which grows like **n²**. We only use a couple of loop variables, so extra space is **O(1)**.
@@ .bottleneck
With `n = 10,000` that's about **50 million** pair checks; with `n = 100,000` it's about **5 billion** — far too slow.

Look closely at what the inner loop is *doing*. For a fixed `nums[i]`, it walks the rest of the array asking a single yes/no question:

> *"Is the value `target − nums[i]` somewhere after me?"*

We're answering a **lookup** question with a **linear scan**. And we re-scan the same elements again and again for every `i`. That repeated scanning is the waste.
@@ .improve
Two ways to stop scanning blindly:
1. **Put the numbers in order** (sort them). In sorted data you can find a partner without checking everything — two pointers can close in on the target.
2. **Remember what you've seen** in a structure that answers "does X exist?" instantly — a hash map.

The first gives us the *better* approach; the second gives us the *optimal* one.
@@ .code
```go
// twoSum checks every pair (i, j) with i < j.
func twoSum(nums []int, target int) []int {
    n := len(nums)
    for i := 0; i < n; i++ {
        for j := i + 1; j < n; j++ { // only look AFTER i: no reuse, no repeats
            if nums[i]+nums[j] == target {
                return []int{i, j}
            }
        }
    }
    return nil // unreachable: the problem guarantees one answer
}
```
```python
def twoSum(nums, target):
    n = len(nums)
    for i in range(n):
        for j in range(i + 1, n):          # only look AFTER i: no reuse, no repeats
            if nums[i] + nums[j] == target:
                return [i, j]
    return []                              # unreachable: one answer is guaranteed
```
```java
class Solution {
    public int[] twoSum(int[] nums, int target) {
        int n = nums.length;
        for (int i = 0; i < n; i++) {
            for (int j = i + 1; j < n; j++) {     // only look AFTER i
                if (nums[i] + nums[j] == target) {
                    return new int[] {i, j};
                }
            }
        }
        return new int[0];                        // unreachable: one answer is guaranteed
    }
}
```
```cpp
#include <vector>
using namespace std;

class Solution {
public:
    vector<int> twoSum(vector<int>& nums, int target) {
        int n = nums.size();
        for (int i = 0; i < n; ++i) {
            for (int j = i + 1; j < n; ++j) {     // only look AFTER i
                if (nums[i] + nums[j] == target) return {i, j};
            }
        }
        return {};                                // unreachable: one answer is guaranteed
    }
};
```

@@ approach better
@@ .title
Sort, then two pointers
@@ .summary
Sort (value, index) pairs; move two pointers inward
@@ .goal
Stop re-scanning the whole array for every element. If the numbers were **in order**, could we find the partner without trying every pair?
@@ .intuition
**What was wasteful?** Brute force throws away everything it learned. After checking `3 + 2` and `3 + 4`, it starts over from scratch for the next element.

**Idea: sort first.** Put one finger on the smallest number (`left`) and one on the largest (`right`) and look at their sum:
- Sum **too small**? The only way to grow it is to move `left` to a bigger number.
- Sum **too big**? Move `right` to a smaller number.
- Sum **equal**? Done.

Each step permanently rules out one number, so we finish in a single sweep.

**The catch:** sorting scrambles positions, and we must return the **original indices**. So we sort *pairs* of `(value, originalIndex)` instead of bare values.
@@ .steps
Build a list of pairs `(nums[i], i)` for every index `i`.
Sort the pairs by value.
Set `left = 0` and `right = n − 1`.
While `left < right`: compute `sum = value[left] + value[right]`.
If `sum == target`, return the two original indices.
If `sum < target`, move `left` one step right (we need a bigger number).
If `sum > target`, move `right` one step left (we need a smaller number).
@@ .whyWorks
When `sum < target` with the pair `(left, right)`, the left value can't be part of the answer with *any* remaining partner: `right` is already the largest value still in play, and even that wasn't enough. So discarding `left` is safe. The mirror argument holds when `sum > target`: the right value is too big even with the smallest remaining partner, so we discard it.

We only ever discard numbers that **provably** can't be in the answer, so the real pair is never skipped.
@@ .dryRun
`nums = [3, 2, 4]`, `target = 6`

Sorted pairs: `[(2, 1), (3, 0), (4, 2)]`

| left | right | values | sum | action |
|---|---|---|---|---|
| 0 | 2 | 2 + 4 | **6** | ✅ found → original indices `[1, 2]` |

`nums = [2, 7, 11, 15]`, `target = 9` → sorted pairs are already in order:

| left | right | values | sum | action |
|---|---|---|---|---|
| 0 | 3 | 2 + 15 | 17 | too big → `right--` |
| 0 | 2 | 2 + 11 | 13 | too big → `right--` |
| 0 | 1 | 2 + 7 | **9** | ✅ return `[0, 1]` |
@@ .visual
{"array":[2,7,11,15],"caption":"sorted values (already sorted here), target = 9","steps":[
 {"hl":[0,3],"ptr":{"L":0,"R":3},"note":"2 + 15 = 17 > 9. Too big — 15 is too large even with the smallest number. Drop it: R--.","state":"sum = 17"},
 {"hl":[0,2],"ptr":{"L":0,"R":2},"dim":[3],"note":"2 + 11 = 13 > 9. Still too big. R--.","state":"sum = 13"},
 {"hl":[0,1],"ptr":{"L":0,"R":1},"dim":[2,3],"note":"2 + 7 = 9 ✓ Found — map back to original indices.","state":"sum = 9"},
 {"ok":[0,1],"dim":[2,3],"note":"Return [0, 1]. Each step discarded one number for good: at most n − 1 steps after sorting.","state":"answer = [0, 1]"}
]}
@@ .time
O(n log n)
@@ .space
O(n)
@@ .complexity
- Building the pairs: **O(n)**.
- Sorting: **O(n log n)** — this dominates.
- The two-pointer sweep: each step moves one pointer inward, so at most **n − 1** steps → **O(n)**.

Total: `O(n) + O(n log n) + O(n) = `**O(n log n)**. We store `n` pairs, so space is **O(n)**.
@@ .tradeoffs
- **Faster than brute force** (`n log n` vs `n²` — for `n = 10⁴`, roughly 130 thousand vs 50 million operations).
- **But it costs O(n) memory** for the pairs — the same memory the optimal solution uses, while still being slower.
- The sort is wasted work: we impose a full order on the array just to answer "does my partner exist?".

This approach is the **right answer when the input is already sorted** (LeetCode 167, *Two Sum II*): skip the sort and it becomes O(n) time with O(1) space.
@@ .bottleneck
The `O(n log n)` sort. We don't actually need the numbers in order — we only need to know, for each number, **whether its exact partner exists**. Sorting answers a much bigger question than we asked.
@@ .improve
Skip ordering altogether. Keep a **hash map** of `value → index` for the numbers we've already walked past. Then "does `target − x` exist?" becomes a single O(1) lookup, and one pass is enough.
@@ .code
```go
import "sort"

// twoSum sorts (value, index) pairs, then closes in with two pointers.
func twoSum(nums []int, target int) []int {
    type pair struct{ val, idx int }
    pairs := make([]pair, len(nums))
    for i, v := range nums {
        pairs[i] = pair{v, i} // remember the ORIGINAL index before sorting
    }
    sort.Slice(pairs, func(a, b int) bool { return pairs[a].val < pairs[b].val })

    left, right := 0, len(pairs)-1
    for left < right {
        sum := pairs[left].val + pairs[right].val
        switch {
        case sum == target:
            return []int{pairs[left].idx, pairs[right].idx}
        case sum < target:
            left++ // need a bigger number
        default:
            right-- // need a smaller number
        }
    }
    return nil
}
```
```python
def twoSum(nums, target):
    # Pair every value with its ORIGINAL index, then sort by value.
    pairs = sorted((v, i) for i, v in enumerate(nums))

    left, right = 0, len(pairs) - 1
    while left < right:
        s = pairs[left][0] + pairs[right][0]
        if s == target:
            return [pairs[left][1], pairs[right][1]]
        if s < target:
            left += 1                      # need a bigger number
        else:
            right -= 1                     # need a smaller number
    return []
```
```java
import java.util.*;

class Solution {
    public int[] twoSum(int[] nums, int target) {
        int n = nums.length;
        Integer[] idx = new Integer[n];            // sort indices by their value
        for (int i = 0; i < n; i++) idx[i] = i;
        Arrays.sort(idx, (a, b) -> Integer.compare(nums[a], nums[b]));

        int left = 0, right = n - 1;
        while (left < right) {
            int sum = nums[idx[left]] + nums[idx[right]];
            if (sum == target) return new int[] {idx[left], idx[right]};
            if (sum < target) left++;              // need a bigger number
            else right--;                          // need a smaller number
        }
        return new int[0];
    }
}
```
```cpp
#include <algorithm>
#include <vector>
using namespace std;

class Solution {
public:
    vector<int> twoSum(vector<int>& nums, int target) {
        int n = nums.size();
        vector<pair<int, int>> pairs;              // (value, original index)
        pairs.reserve(n);
        for (int i = 0; i < n; ++i) pairs.push_back({nums[i], i});
        sort(pairs.begin(), pairs.end());

        int left = 0, right = n - 1;
        while (left < right) {
            int sum = pairs[left].first + pairs[right].first;
            if (sum == target) return {pairs[left].second, pairs[right].second};
            if (sum < target) ++left;              // need a bigger number
            else --right;                          // need a smaller number
        }
        return {};
    }
};
```

@@ approach optimal
@@ .title
One pass with a hash map
@@ .summary
Store value → index; look up target − x
@@ .goal
Answer *"have I already seen the partner of this number?"* in **O(1)**, so the whole problem needs just **one walk** through the array.
@@ .insight
For a fixed `x`, the partner isn't vague — it is **exactly** `need = target − x`. We don't need to *search* for something that fits; we need to *look up* one specific value. Lookups by value are what hash maps are built for.
@@ .intuition
Imagine walking down a line of people, each holding a number. You carry a notebook. At each person you ask: *"Is the number I need already in my notebook?"*
- If **yes** → you've found the pair: the person in the notebook and the person in front of you.
- If **no** → write down this person's number and position, and keep walking.

The notebook is a hash map `value → index`. Checking it takes O(1) on average, no matter how many entries it has — so the whole walk is O(n).

**Why check *before* writing down?** So a number can never pair with itself. In `[3, 2, 4]` with target 6, the first person holds 3 and needs 3. If we'd written 3 down first, we'd "find" ourselves and wrongly return `[0, 0]`.
@@ .steps
Create an empty hash map `seen` that stores `value → index`.
Walk the array with index `i` and value `x = nums[i]`.
Compute the partner we need: `need = target − x`.
If `need` is in `seen`, return `[seen[need], i]` — the earlier index first.
Otherwise store `seen[x] = i` and continue.
@@ .whyWorks
Take the real answer `(a, b)` with `a < b`. When the loop reaches index `a`, it stores `nums[a]` in the map. Later, when it reaches index `b`, it computes `need = target − nums[b] = nums[a]` — which **is** in the map. So the pair is always found at the moment we reach its second element.

Every pair `(a, b)` gets exactly one chance to be discovered — at `b` — and that chance never fails. Checking before inserting guarantees `a < b`, so an element is never paired with itself.

**Duplicates are fine:** for `[3, 3]`, target 6, index 0 stores `3 → 0`; at index 1 we need 3, find it at 0, and return `[0, 1]`.
@@ .dryRun
`nums = [2, 7, 11, 15]`, `target = 9`

| i | x = nums[i] | need = 9 − x | `need` in map? | map before this step | action |
|---|---|---|---|---|---|
| 0 | 2 | 7 | no | `{}` | store `2 → 0` |
| 1 | 7 | 2 | **yes → 0** | `{2: 0}` | return `[0, 1]` |

`nums = [3, 2, 4]`, `target = 6`

| i | x | need | in map? | map before | action |
|---|---|---|---|---|---|
| 0 | 3 | 3 | no (map is empty — we never match ourselves) | `{}` | store `3 → 0` |
| 1 | 2 | 4 | no | `{3: 0}` | store `2 → 1` |
| 2 | 4 | 2 | **yes → 1** | `{3: 0, 2: 1}` | return `[1, 2]` |
@@ .visual
{"array":[3,2,4],"caption":"nums = [3, 2, 4], target = 6","steps":[
 {"hl":[0],"ptr":{"i":0},"note":"x = 3, need = 6 − 3 = 3. Map is empty → not found. (Checking first stops 3 from pairing with itself.) Store 3 → 0.","state":"seen = {3: 0}"},
 {"hl":[1],"ptr":{"i":1},"note":"x = 2, need = 4. Not in the map. Store 2 → 1.","state":"seen = {3: 0, 2: 1}"},
 {"hl":[2],"ptr":{"i":2},"note":"x = 4, need = 2. 2 IS in the map at index 1 → found in O(1).","state":"seen = {3: 0, 2: 1}  →  hit 2 → 1"},
 {"ok":[1,2],"note":"Return [1, 2]. One pass, each lookup O(1).","state":"answer = [1, 2]"}
]}
@@ .time
O(n)
@@ .space
O(n)
@@ .complexity
- We visit each element **once** → `n` iterations.
- Each iteration does one map lookup and at most one insert, each **O(1) on average** (hashing jumps straight to a bucket instead of comparing against every key).
- So time is `n × O(1) = `**O(n)**.

In the worst case (answer at the very end) the map holds `n − 1` entries → **O(n)** extra space.

**The trade:** brute force used O(1) memory and O(n²) time. We spend O(n) memory to buy O(n) time. For `n = 10⁴` that's ~10 thousand steps instead of ~50 million.
@@ .bottleneck
- Uses **O(n) extra memory**. If memory is tight *and* the input is sorted, two pointers (the better approach without the sort) is O(1) space.
- Hash map operations are O(1) **on average**; adversarial inputs can cause collisions, which is why some languages randomize hash seeds.
- To return **all** pairs (not just one), you'd store lists of indices per value.
@@ .edgeCases
**Same value twice** (`[3, 3]`, target 6): check-before-insert handles it and returns `[0, 1]`.
**Element equal to half the target** (`[3, 2, 4]`, target 6): must not return `[0, 0]` — check before insert.
**Negative numbers and zero** (`[-3, 4, 3, 90]`, target 0): the arithmetic `target − x` works for any sign.
**Answer at the very end of the array**: the map grows to n − 1 entries — still O(n).
**Large values** (up to ±10⁹): `target − x` stays within ±2·10⁹, which still fits in a 32-bit `int` (max ≈ 2.147·10⁹) — but in a variant with wider ranges, compute it in 64 bits.
@@ .code
```go
// twoSum remembers every value it has passed, so finding a partner is O(1).
func twoSum(nums []int, target int) []int {
    seen := make(map[int]int, len(nums)) // value -> index
    for i, x := range nums {
        if j, ok := seen[target-x]; ok { // check BEFORE inserting: never pair with self
            return []int{j, i}
        }
        seen[x] = i
    }
    return nil
}
```
```python
def twoSum(nums, target):
    seen = {}                              # value -> index
    for i, x in enumerate(nums):
        need = target - x
        if need in seen:                   # check BEFORE inserting: never pair with self
            return [seen[need], i]
        seen[x] = i
    return []
```
```java
import java.util.*;

class Solution {
    public int[] twoSum(int[] nums, int target) {
        Map<Integer, Integer> seen = new HashMap<>();   // value -> index
        for (int i = 0; i < nums.length; i++) {
            int need = target - nums[i];
            Integer j = seen.get(need);
            if (j != null) return new int[] {j, i};     // check BEFORE inserting
            seen.put(nums[i], i);
        }
        return new int[0];
    }
}
```
```cpp
#include <unordered_map>
#include <vector>
using namespace std;

class Solution {
public:
    vector<int> twoSum(vector<int>& nums, int target) {
        unordered_map<int, int> seen;              // value -> index
        seen.reserve(nums.size());
        for (int i = 0; i < (int)nums.size(); ++i) {
            int need = target - nums[i];           // |need| <= 2e9 fits in int
            auto it = seen.find(need);
            if (it != seen.end()) return {it->second, i};   // check BEFORE inserting
            seen[nums[i]] = i;
        }
        return {};
    }
};
```

@@ harness
```python post
tests = [([2, 7, 11, 15], 9), ([3, 2, 4], 6), ([3, 3], 6), ([-3, 4, 3, 90], 0), ([1, 5, 9, -2, 7], 6)]
for nums, target in tests:
    print(*sorted(twoSum(list(nums), target)))
```
```go post
import "fmt"

func main() {
    tests := []struct {
        nums   []int
        target int
    }{{[]int{2, 7, 11, 15}, 9}, {[]int{3, 2, 4}, 6}, {[]int{3, 3}, 6}, {[]int{-3, 4, 3, 90}, 0}, {[]int{1, 5, 9, -2, 7}, 6}}
    for _, t := range tests {
        r := twoSum(append([]int(nil), t.nums...), t.target)
        if r[0] > r[1] {
            r[0], r[1] = r[1], r[0]
        }
        fmt.Println(r[0], r[1])
    }
}
```
```java post
public class Main {
    public static void main(String[] args) {
        int[][] nums = {{2, 7, 11, 15}, {3, 2, 4}, {3, 3}, {-3, 4, 3, 90}, {1, 5, 9, -2, 7}};
        int[] targets = {9, 6, 6, 0, 6};
        for (int t = 0; t < nums.length; t++) {
            int[] r = new Solution().twoSum(nums[t].clone(), targets[t]);
            System.out.println(Math.min(r[0], r[1]) + " " + Math.max(r[0], r[1]));
        }
    }
}
```
```cpp post
#include <iostream>

int main() {
    vector<vector<int>> nums = {{2, 7, 11, 15}, {3, 2, 4}, {3, 3}, {-3, 4, 3, 90}, {1, 5, 9, -2, 7}};
    vector<int> targets = {9, 6, 6, 0, 6};
    for (size_t t = 0; t < nums.size(); ++t) {
        vector<int> copy = nums[t];
        vector<int> r = Solution().twoSum(copy, targets[t]);
        cout << min(r[0], r[1]) << " " << max(r[0], r[1]) << "\n";
    }
}
```

@@ expected
0 1
1 2
0 1
0 2
0 1
