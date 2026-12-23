@@ meta
id: top-k-frequent-elements
title: Top K Frequent Elements
leetcode: 347
difficulty: Medium
pattern: 43-top-k-elements
related: 01-frequency-counter, 05-sorting-based, 44-k-closest-elements

@@ statement
Given an integer array `nums` and an integer `k`, return the `k` **most frequent** values in `nums`.

The answer is guaranteed to be **unique** (there is never a tie at the k-th place), and you may return the values in **any order**.

Follow-up: can you beat `O(n log n)`, where `n` is the length of the array?

@@ examples
**Example 1**
```text
Input:  nums = [1, 1, 1, 2, 2, 3], k = 2
Output: [1, 2]
Why:    1 appears 3 times, 2 appears 2 times, 3 appears once. The top two are 1 and 2.
```

**Example 2**
```text
Input:  nums = [1], k = 1
Output: [1]
```

**Example 3**
```text
Input:  nums = [4, 4, 4, -1, -1, 7, 7, 7, 7, 2], k = 2
Output: [7, 4]      (or [4, 7] — order doesn't matter)
Why:    7 → 4 times, 4 → 3 times, -1 → 2 times, 2 → 1 time.
```

@@ constraints
- `1 <= nums.length <= 10^5`
- `-10^4 <= nums[i] <= 10^4`
- `k` is in the range `[1, number of distinct values]`.
- The answer is unique.

@@ recognition
This is a **Top K Elements** problem. The words *"the k most …"* are the giveaway: we don't need a full ranking of every value, only the best `k` of them.

There are really two sub-problems glued together:
1. **How often does each value appear?** That's a plain frequency count (a hash map), O(n).
2. **Which `k` values have the biggest counts?** That's the top-k part — and that's where the choice of technique (full sort vs. size-k heap vs. bucket by count) decides the complexity.

@@ signals
- "Return the **k most frequent** / **k largest** / **k closest** …"
- "Return the answer in **any order**" — you only need the *set* of winners, not a sorted ranking.
- A follow-up asking for **better than O(n log n)**.
- `k` can be much smaller than `n`.

@@ recognize
Ask yourself: **"Do I need the whole list in order, or only the best k?"** If only the best k, a full sort is overkill. Keep a **min-heap of size k** (the weakest winner sits on top, ready to be kicked out), or — when the "score" is a small bounded integer like a count — drop items into **buckets indexed by score**.

The same idea in disguise:
- *Kth Largest Element in an Array* — top-k by value; a size-k min-heap's top is the answer.
- *Sort Characters By Frequency* — the same count + bucket trick, but you output everything.
- *K Closest Points to Origin* — top-k by distance; keep a size-k **max**-heap of the closest points.

@@ interview
**You (clarify):** "Can there be ties for the k-th place? Does the output order matter? Can values be negative?" — *The answer is unique, any order is fine, negatives are allowed.*

**You (brute force first):** "First I count how often each value occurs with a hash map. Then I sort the distinct values by count, highest first, and take the first k. Counting is O(n), sorting up to n distinct values is O(n log n)."

**You (find the bottleneck):** "The sort ranks *every* value, but I only care about the top k. If k is 10 and there are 100,000 distinct values, I'm putting 99,990 values in perfect order for nothing."

**You (better):** "I can keep only k candidates in a min-heap keyed by count. For each distinct value, push it; if the heap grows past k, pop the smallest count. The heap never holds more than k + 1 items, so each operation is O(log k) and the total is O(n log k)."

**Interviewer:** "The follow-up says *better than O(n log n)*. Can you avoid the log entirely?"

**You (the idea):** "Yes. A count can only be between 1 and n. So instead of comparing counts, I can use the count as an **array index**: bucket `f` holds every value that appears exactly `f` times. Then I walk the buckets from `n` down to `1` and collect values until I have k. That's O(n) time and O(n) space."

**You (complexity):** "Counting O(n), filling buckets O(number of distinct values) ≤ O(n), scanning n + 1 buckets O(n). Total O(n). Space O(n) for the map and buckets."

**You (test):** "`[1,1,1,2,2,3]`, k = 2: counts {1:3, 2:2, 3:1}. Buckets: 3 → [1], 2 → [2], 1 → [3]. Scan from 6 down: buckets 6, 5, 4 are empty, bucket 3 gives 1, bucket 2 gives 2 — I have k = 2 values, return [1, 2]. ✓"

@@ approach brute
@@ .title
Count, then sort by frequency
@@ .summary
Count values; sort all by count
@@ .goal
Get a correct answer first. We need to know **how often** each value appears, and then pick the values with the **largest** counts.
@@ .intuition
If someone handed you a bag of numbered balls and asked "which 2 numbers show up most?", you would:

1. Make a tally: how many 1s, how many 2s, how many 3s…
2. Line the numbers up from most common to least common.
3. Point at the first two.

That's exactly the brute force. Step 1 is a **hash map** `value → count`. Step 2 is a **sort** of the distinct values by their count, largest first. Step 3 is "take the first k". Nothing clever — and it's obviously correct.
@@ .steps
Create an empty hash map `count`.
For each `x` in `nums`, do `count[x] += 1`.
Put all distinct values (the map's keys) into a list.
Sort that list by `count[value]`, **largest count first**.
Return the first `k` values of the sorted list.
@@ .whyWorks
After counting, `count[v]` is exactly how many times `v` appears — each element was added once. Sorting by count in descending order places every value before every value with a smaller count. The answer is unique, so the `k` most frequent values are exactly the first `k` positions of that order — no value outside the first `k` can have a larger count than one inside it.
@@ .dryRun
`nums = [1, 1, 1, 2, 2, 3]`, `k = 2`

**Counting:**

| x | count after this step |
|---|---|
| 1 | `{1: 1}` |
| 1 | `{1: 2}` |
| 1 | `{1: 3}` |
| 2 | `{1: 3, 2: 1}` |
| 2 | `{1: 3, 2: 2}` |
| 3 | `{1: 3, 2: 2, 3: 1}` |

**Sorting the distinct values by count (descending):**

| position | value | count |
|---|---|---|
| 0 | 1 | 3 |
| 1 | 2 | 2 |
| 2 | 3 | 1 |

Take the first `k = 2` → **`[1, 2]`**. Note that we also carefully placed `3` in position 2 — work we never needed.
@@ .time
O(n log n)
@@ .space
O(n)
@@ .complexity
- Counting: one pass over `n` elements, O(1) average per map update → **O(n)**.
- Let `m` be the number of distinct values (`m ≤ n`). Sorting them is **O(m log m)**, which is **O(n log n)** in the worst case (all values different).
- Taking `k` values: O(k).

Total: **O(n log n)**. The map and the list of distinct values hold up to `n` entries → **O(n)** space.
@@ .bottleneck
The sort produces a **complete ranking** of all `m` distinct values, but we only read the first `k`.

With `n = 10⁵` distinct values and `k = 10`, the sort does about `10⁵ × log₂(10⁵) ≈ 1.7 million` comparisons to order 100,000 values — and then we throw away 99,990 of them. The order *among the losers* (and even among the winners) is pure waste: the problem says any order is fine.
@@ .improve
We only need to remember the **k best values seen so far**. Keep them in a **min-heap** of size `k`: the weakest winner sits on top, so when a stronger value comes along we can kick the weakest out in O(log k). The heap never grows beyond `k + 1`, so the `log n` becomes `log k`.
@@ .code
```go
import "sort"

// topKFrequent counts every value, then sorts the distinct values by count.
func topKFrequent(nums []int, k int) []int {
    count := make(map[int]int)
    for _, x := range nums {
        count[x]++
    }

    values := make([]int, 0, len(count))
    for v := range count {
        values = append(values, v)
    }
    // Most frequent first.
    sort.Slice(values, func(a, b int) bool { return count[values[a]] > count[values[b]] })

    return values[:k]
}
```
```python
def topKFrequent(nums, k):
    count = {}
    for x in nums:
        count[x] = count.get(x, 0) + 1

    # Sort the distinct values by their count, most frequent first.
    values = sorted(count, key=lambda v: count[v], reverse=True)
    return values[:k]
```
```java
import java.util.*;

class Solution {
    public int[] topKFrequent(int[] nums, int k) {
        Map<Integer, Integer> count = new HashMap<>();
        for (int x : nums) count.merge(x, 1, Integer::sum);

        List<Integer> values = new ArrayList<>(count.keySet());
        values.sort((a, b) -> count.get(b) - count.get(a));   // most frequent first

        int[] result = new int[k];
        for (int i = 0; i < k; i++) result[i] = values.get(i);
        return result;
    }
}
```
```cpp
#include <algorithm>
#include <unordered_map>
#include <vector>
using namespace std;

class Solution {
public:
    vector<int> topKFrequent(vector<int>& nums, int k) {
        unordered_map<int, int> count;
        for (int x : nums) count[x]++;

        vector<int> values;
        for (auto& [v, c] : count) values.push_back(v);
        // Most frequent first.
        sort(values.begin(), values.end(), [&](int a, int b) { return count[a] > count[b]; });

        return vector<int>(values.begin(), values.begin() + k);
    }
};
```

@@ approach better
@@ .title
Min-heap of size k
@@ .summary
Keep only k best in a min-heap
@@ .goal
Stop ranking values we'll never return. Keep a small "leaderboard" of only the `k` best candidates as we go.
@@ .intuition
**What was wasteful?** The sort ordered all `m` distinct values. We need just `k`.

**Idea: a leaderboard with k seats.** Walk through the distinct values one by one. Each value tries to take a seat:
- If there's a free seat, it sits down.
- If all seats are taken, compare it to the **weakest** person currently seated. If the newcomer is stronger, the weakest leaves.

To find "the weakest seated person" instantly, store the seats in a **min-heap ordered by count**: its top is always the smallest count. A simple way to code the rule above is: *push the newcomer, and if the heap now has `k + 1` items, pop the top* — the popped one is the weakest of the `k + 1`, so it can't be in the final top k.

At the end, the heap holds exactly the `k` most frequent values.
@@ .steps
Count every value with a hash map, exactly like the brute force.
Create an empty min-heap of `(count, value)` pairs, ordered by `count`.
For each distinct value `v`: push `(count[v], v)`.
If the heap now holds more than `k` items, pop the top (the smallest count).
When all values are processed, the `k` values left in the heap are the answer.
@@ .whyWorks
**Invariant:** after processing some set of distinct values, the heap holds the `k` values with the largest counts *among those processed* (or all of them, if fewer than `k`).

It holds when we start (empty heap). When we push a new value, the heap holds the top `k` of the old set plus the newcomer — the true top `k` of the new set must be among these `k + 1` values. Popping the smallest of them removes the one value that cannot be in the top `k`. So after the last value, the heap holds the top `k` of **all** values. Because the answer is unique, there are no ties at the boundary to worry about.
@@ .dryRun
`nums = [1, 1, 1, 2, 2, 3]`, `k = 2` → `count = {1: 3, 2: 2, 3: 1}`

| distinct value | push | heap after push (min on the left) | size > k? | heap after |
|---|---|---|---|---|
| 1 | (3, 1) | `[(3,1)]` | no | `[(3,1)]` |
| 2 | (2, 2) | `[(2,2), (3,1)]` | no | `[(2,2), (3,1)]` |
| 3 | (1, 3) | `[(1,3), (2,2), (3,1)]` | **yes** → pop `(1,3)` | `[(2,2), (3,1)]` |

Values left in the heap: **`{2, 1}`** → return `[2, 1]` (any order is fine).
@@ .visual
{"array":[1,2,3],"caption":"distinct values of [1,1,1,2,2,3]; counts = {1: 3, 2: 2, 3: 1}, k = 2","steps":[
 {"hl":[0],"ptr":{"v":0},"note":"Push value 1 (count 3). Heap has 1 item ≤ k, keep it.","state":"min-heap = [(3,1)]"},
 {"hl":[1],"ptr":{"v":1},"note":"Push value 2 (count 2). Heap has 2 items ≤ k. The weaker one, (2,2), is now on top.","state":"min-heap = [(2,2), (3,1)]"},
 {"hl":[2],"ptr":{"v":2},"note":"Push value 3 (count 1). Heap has 3 items > k, so pop the smallest count: (1,3) leaves.","state":"min-heap = [(2,2), (3,1)]   popped (1,3)"},
 {"ok":[0,1],"dim":[2],"note":"Done. The heap never held more than k + 1 = 3 items, so each push/pop cost O(log k).","state":"answer = {1, 2}"}
]}
@@ .time
O(n log k)
@@ .space
O(n)
@@ .complexity
- Counting: **O(n)**.
- There are `m ≤ n` distinct values. Each one is pushed once and popped at most once, on a heap of size at most `k + 1` → **O(log k)** each → **O(m log k)**, which is **O(n log k)** in the worst case.

Total: **O(n + n log k) = O(n log k)**. For `n = 10⁵` and `k = 10` that's roughly `10⁵ × 3.3 ≈ 330 thousand` heap steps instead of ~1.7 million comparisons for the full sort.

Space: the heap is only **O(k)**, but the frequency map still holds up to `n` entries, so total extra space stays **O(n)**.
@@ .tradeoffs
- **Faster** when `k` is small. When `k` is close to `m`, `log k ≈ log n` and it's no better than sorting.
- **Same O(n) space** as the brute force — the count map dominates; the heap itself is just O(k).
- A heap is more code than a one-line sort and has a bigger constant factor.
- The big win of this approach is for **streams**: if values arrive one at a time and you can't store them all, a size-k heap is often the only option.
@@ .bottleneck
Every push/pop still costs `O(log k)` because the heap **compares** counts to keep them in order. But counts are special: they're small integers between `1` and `n`. We're using a general-purpose comparison structure for data that can be placed directly by its value.
@@ .improve
Use the count itself as an **array index**. Make `n + 1` buckets where bucket `f` holds every value that appears exactly `f` times. Then walk the buckets from the highest frequency down and collect values until you have `k`. No comparisons at all — this is **bucket sort**, and it's O(n).
@@ .code
```go
import "container/heap"

// minHeap orders [count, value] pairs by count (smallest on top).
type minHeap [][2]int

func (h minHeap) Len() int            { return len(h) }
func (h minHeap) Less(i, j int) bool  { return h[i][0] < h[j][0] }
func (h minHeap) Swap(i, j int)       { h[i], h[j] = h[j], h[i] }
func (h *minHeap) Push(x interface{}) { *h = append(*h, x.([2]int)) }
func (h *minHeap) Pop() interface{} {
    old := *h
    top := old[len(old)-1]
    *h = old[:len(old)-1]
    return top
}

// topKFrequent keeps only the k most frequent values in a size-k min-heap.
func topKFrequent(nums []int, k int) []int {
    count := make(map[int]int)
    for _, x := range nums {
        count[x]++
    }

    h := &minHeap{}
    for v, c := range count {
        heap.Push(h, [2]int{c, v})
        if h.Len() > k {
            heap.Pop(h) // evict the weakest of the k + 1
        }
    }

    result := make([]int, 0, k)
    for _, p := range *h {
        result = append(result, p[1])
    }
    return result
}
```
```python
import heapq

def topKFrequent(nums, k):
    count = {}
    for x in nums:
        count[x] = count.get(x, 0) + 1

    heap = []                              # min-heap of (count, value)
    for v, c in count.items():
        heapq.heappush(heap, (c, v))
        if len(heap) > k:
            heapq.heappop(heap)            # evict the weakest of the k + 1
    return [v for c, v in heap]
```
```java
import java.util.*;

class Solution {
    public int[] topKFrequent(int[] nums, int k) {
        Map<Integer, Integer> count = new HashMap<>();
        for (int x : nums) count.merge(x, 1, Integer::sum);

        // Min-heap of {count, value}, smallest count on top.
        PriorityQueue<int[]> heap = new PriorityQueue<>((a, b) -> Integer.compare(a[0], b[0]));
        for (Map.Entry<Integer, Integer> e : count.entrySet()) {
            heap.offer(new int[] {e.getValue(), e.getKey()});
            if (heap.size() > k) heap.poll();      // evict the weakest of the k + 1
        }

        int[] result = new int[k];
        for (int i = 0; i < k; i++) result[i] = heap.poll()[1];
        return result;
    }
}
```
```cpp
#include <functional>
#include <queue>
#include <unordered_map>
#include <vector>
using namespace std;

class Solution {
public:
    vector<int> topKFrequent(vector<int>& nums, int k) {
        unordered_map<int, int> count;
        for (int x : nums) count[x]++;

        // Min-heap of (count, value), smallest count on top.
        priority_queue<pair<int, int>, vector<pair<int, int>>, greater<pair<int, int>>> heap;
        for (auto& [v, c] : count) {
            heap.push({c, v});
            if ((int)heap.size() > k) heap.pop();  // evict the weakest of the k + 1
        }

        vector<int> result;
        while (!heap.empty()) {
            result.push_back(heap.top().second);
            heap.pop();
        }
        return result;
    }
};
```

@@ approach optimal
@@ .title
Bucket sort by frequency
@@ .summary
Bucket index = count; scan high to low
@@ .goal
Pick the `k` most frequent values **without comparing counts at all**, so the whole thing is linear: **O(n)**.
@@ .insight
A frequency is an integer between `1` and `n` — a value can't appear more often than the array is long. When the thing you sort by is a **small bounded integer**, you don't need comparisons: you can use it directly as an **index** into an array of buckets.
@@ .intuition
Picture `n` shelves numbered `1` to `n`. Shelf `f` is for values that appear exactly `f` times. After counting, put every value on its shelf — one move each, no comparing.

Now stand at the **top shelf** (`n`) and walk down. Grab every value you find and drop it in your basket. Stop the moment your basket has `k` values. The shelves are already in frequency order just because of how they're numbered, so the first `k` values you grab are the most frequent ones.

Most shelves will be empty — that's fine. There are only `n + 1` of them, so walking past all of them is still O(n).
@@ .steps
Count every value with a hash map: `count[x]`.
Create `n + 1` empty buckets (lists), indexed `0 … n`.
For each distinct value `v`, append `v` to `buckets[count[v]]`.
Walk `f` from `n` down to `1`. Add every value in `buckets[f]` to `result`.
As soon as `result` has `k` values, return it.
@@ .whyWorks
Every distinct value lands in exactly one bucket — the one matching its count — and the count is always between `1` and `n`, so `n + 1` buckets are always enough.

Walking from `f = n` down to `1`, we visit values in **non-increasing order of count**: every value we take has a count at least as large as every value we haven't reached yet. So the first `k` values collected are `k` values whose counts are ≥ the count of every value left behind — that's exactly the top `k`. Because the answer is unique, the k-th place never splits a bucket ambiguously: if we stop in the middle of a bucket, it means the problem's guarantee was violated.
@@ .dryRun
`nums = [1, 1, 1, 2, 2, 3]`, `k = 2`, `n = 6` → `count = {1: 3, 2: 2, 3: 1}`

**Filling the buckets** (index = frequency):

| bucket f | 0 | 1 | 2 | 3 | 4 | 5 | 6 |
|---|---|---|---|---|---|---|---|
| values | – | `[3]` | `[2]` | `[1]` | – | – | – |

**Scanning from f = 6 down:**

| f | buckets[f] | result after | len == k? |
|---|---|---|---|
| 6 | `[]` | `[]` | no |
| 5 | `[]` | `[]` | no |
| 4 | `[]` | `[]` | no |
| 3 | `[1]` | `[1]` | no |
| 2 | `[2]` | `[1, 2]` | **yes** → return `[1, 2]` |

Bucket 1 (value `3`) is never even touched.
@@ .visual
{"array":["–","–","–","–","–","–","–"],"caption":"buckets 0…6 for nums = [1,1,1,2,2,3], k = 2 (cell index = frequency)","steps":[
 {"note":"Count first: {1: 3, 2: 2, 3: 1}. Create n + 1 = 7 empty buckets, one per possible frequency 0…6.","state":"count = {1: 3, 2: 2, 3: 1}"},
 {"array":["–","3","2","1","–","–","–"],"hl":[1,2,3],"note":"Drop each value into the bucket matching its count: 1 → bucket 3, 2 → bucket 2, 3 → bucket 1. No comparisons.","state":"buckets filled"},
 {"array":["–","3","2","1","–","–","–"],"ptr":{"f":6},"dim":[4,5,6],"note":"Scan from the top: buckets 6, 5, 4 are empty. Nothing to collect.","state":"result = []"},
 {"array":["–","3","2","1","–","–","–"],"ptr":{"f":3},"ok":[3],"dim":[4,5,6],"note":"Bucket 3 holds value 1 → take it.","state":"result = [1]"},
 {"array":["–","3","2","1","–","–","–"],"ptr":{"f":2},"ok":[2,3],"dim":[4,5,6],"note":"Bucket 2 holds value 2 → take it. We now have k = 2 values → stop.","state":"result = [1, 2]"}
]}
@@ .time
O(n)
@@ .space
O(n)
@@ .complexity
- Counting: one pass → **O(n)**.
- Filling buckets: one append per distinct value → **O(m) ≤ O(n)**.
- Scanning: at most `n + 1` buckets, and across all of them we collect at most `k` values → **O(n)**.

Total: **O(n)** — no `log` factor anywhere. Space: the count map (≤ `n` entries) plus `n + 1` buckets holding `m` values in total → **O(n)**.
@@ .bottleneck
- Allocates `n + 1` buckets even when there are only a handful of distinct values. In practice, for `n = 10⁵`, that's a cheap array of 100,001 small lists.
- It works only because the "score" (a count) is a small bounded integer. For top-k by an arbitrary real-valued score (distances, prices), use the **size-k heap** or **quickselect** (average O(n)).
- It needs the whole array up front. For a **stream** of values, the heap approach is the one that adapts.
@@ .edgeCases
**k equals the number of distinct values**: we simply collect every value; the scan still ends by bucket 1.
**All elements equal** (`[2, 2, 2, 2]`, k = 1): one value in bucket `n` — found on the very first bucket checked.
**Every element distinct**: all values land in bucket 1; we take any `k` of them (the uniqueness guarantee means `k` = all of them in that case).
**Negative numbers**: values are only map keys and bucket contents, never indices, so negatives are fine.
**Single element** (`[1]`, k = 1): buckets `0…1`; bucket 1 holds `[1]`.
@@ .code
```go
// topKFrequent drops each value into the bucket indexed by its frequency,
// then collects from the highest bucket down.
func topKFrequent(nums []int, k int) []int {
    count := make(map[int]int)
    for _, x := range nums {
        count[x]++
    }

    // buckets[f] = values that appear exactly f times (f is at most len(nums)).
    buckets := make([][]int, len(nums)+1)
    for v, c := range count {
        buckets[c] = append(buckets[c], v)
    }

    result := make([]int, 0, k)
    for f := len(buckets) - 1; f >= 1 && len(result) < k; f-- {
        for _, v := range buckets[f] {
            result = append(result, v)
            if len(result) == k {
                break
            }
        }
    }
    return result
}
```
```python
def topKFrequent(nums, k):
    count = {}
    for x in nums:
        count[x] = count.get(x, 0) + 1

    # buckets[f] = values that appear exactly f times (f is at most len(nums)).
    buckets = [[] for _ in range(len(nums) + 1)]
    for v, c in count.items():
        buckets[c].append(v)

    result = []
    for f in range(len(nums), 0, -1):      # highest frequency first
        for v in buckets[f]:
            result.append(v)
            if len(result) == k:
                return result
    return result
```
```java
import java.util.*;

class Solution {
    public int[] topKFrequent(int[] nums, int k) {
        Map<Integer, Integer> count = new HashMap<>();
        for (int x : nums) count.merge(x, 1, Integer::sum);

        // buckets[f] = values that appear exactly f times (f is at most nums.length).
        List<List<Integer>> buckets = new ArrayList<>();
        for (int f = 0; f <= nums.length; f++) buckets.add(new ArrayList<>());
        for (Map.Entry<Integer, Integer> e : count.entrySet()) {
            buckets.get(e.getValue()).add(e.getKey());
        }

        int[] result = new int[k];
        int filled = 0;
        for (int f = nums.length; f >= 1 && filled < k; f--) {   // highest frequency first
            for (int v : buckets.get(f)) {
                result[filled++] = v;
                if (filled == k) break;
            }
        }
        return result;
    }
}
```
```cpp
#include <unordered_map>
#include <vector>
using namespace std;

class Solution {
public:
    vector<int> topKFrequent(vector<int>& nums, int k) {
        unordered_map<int, int> count;
        for (int x : nums) count[x]++;

        // buckets[f] = values that appear exactly f times (f is at most nums.size()).
        int n = nums.size();
        vector<vector<int>> buckets(n + 1);
        for (auto& [v, c] : count) buckets[c].push_back(v);

        vector<int> result;
        for (int f = n; f >= 1 && (int)result.size() < k; --f) {   // highest frequency first
            for (int v : buckets[f]) {
                result.push_back(v);
                if ((int)result.size() == k) break;
            }
        }
        return result;
    }
};
```

@@ harness
```python post
tests = [([1, 1, 1, 2, 2, 3], 2), ([1], 1), ([4, 4, 4, -1, -1, 7, 7, 7, 7, 2], 2),
         ([5, 3, 3, 5, 5, 9, 9, 9, 9, 1], 3), ([2, 2, 2, 2], 1), ([6, 0, 0, -3, 6, 0], 2)]
for nums, k in tests:
    print(*sorted(topKFrequent(list(nums), k)))
```
```go post
import (
    "fmt"
    "sort"
    "strings"
)

func main() {
    tests := []struct {
        nums []int
        k    int
    }{
        {[]int{1, 1, 1, 2, 2, 3}, 2}, {[]int{1}, 1}, {[]int{4, 4, 4, -1, -1, 7, 7, 7, 7, 2}, 2},
        {[]int{5, 3, 3, 5, 5, 9, 9, 9, 9, 1}, 3}, {[]int{2, 2, 2, 2}, 1}, {[]int{6, 0, 0, -3, 6, 0}, 2},
    }
    for _, t := range tests {
        r := topKFrequent(append([]int(nil), t.nums...), t.k)
        sort.Ints(r)
        parts := make([]string, len(r))
        for i, v := range r {
            parts[i] = fmt.Sprint(v)
        }
        fmt.Println(strings.Join(parts, " "))
    }
}
```
```java post
public class Main {
    public static void main(String[] args) {
        int[][] nums = {{1, 1, 1, 2, 2, 3}, {1}, {4, 4, 4, -1, -1, 7, 7, 7, 7, 2},
                        {5, 3, 3, 5, 5, 9, 9, 9, 9, 1}, {2, 2, 2, 2}, {6, 0, 0, -3, 6, 0}};
        int[] ks = {2, 1, 2, 3, 1, 2};
        for (int t = 0; t < nums.length; t++) {
            int[] r = new Solution().topKFrequent(nums[t].clone(), ks[t]);
            java.util.Arrays.sort(r);
            StringBuilder sb = new StringBuilder();
            for (int i = 0; i < r.length; i++) sb.append(i > 0 ? " " : "").append(r[i]);
            System.out.println(sb);
        }
    }
}
```
```cpp post
#include <algorithm>
#include <iostream>

int main() {
    vector<vector<int>> nums = {{1, 1, 1, 2, 2, 3}, {1}, {4, 4, 4, -1, -1, 7, 7, 7, 7, 2},
                                {5, 3, 3, 5, 5, 9, 9, 9, 9, 1}, {2, 2, 2, 2}, {6, 0, 0, -3, 6, 0}};
    vector<int> ks = {2, 1, 2, 3, 1, 2};
    for (size_t t = 0; t < nums.size(); ++t) {
        vector<int> copy = nums[t];
        vector<int> r = Solution().topKFrequent(copy, ks[t]);
        sort(r.begin(), r.end());
        for (size_t i = 0; i < r.size(); ++i) cout << (i ? " " : "") << r[i];
        cout << "\n";
    }
}
```

@@ expected
1 2
1
4 7
3 5 9
2
0 6
