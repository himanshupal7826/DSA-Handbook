@@ meta
id: range-sum-query-mutable
title: Range Sum Query - Mutable
leetcode: 307
difficulty: Medium
pattern: 91-fenwick-tree
related: 03-prefix-sum, 90-segment-tree, 92-sparse-table

@@ statement
Design a class `NumArray` that wraps an integer array `nums` and supports two operations, mixed in any order:

- `update(index, val)` — set `nums[index] = val`.
- `sumRange(left, right)` — return `nums[left] + nums[left + 1] + … + nums[right]` (both ends **inclusive**).

The constructor `NumArray(nums)` receives the initial array. The challenge is that **both** operations can be called many times, so neither may be slow.

@@ examples
**Example 1**
```text
NumArray([1, 3, 5])
sumRange(0, 2)   → 9        (1 + 3 + 5)
update(1, 2)                 nums becomes [1, 2, 5]
sumRange(0, 2)   → 8        (1 + 2 + 5)
```

**Example 2**
```text
NumArray([2, -1, 4, 0, 5, 3, -2, 6])
sumRange(2, 5)   → 12       (4 + 0 + 5 + 3)
update(3, 10)                nums becomes [2, -1, 4, 10, 5, 3, -2, 6]
sumRange(0, 7)   → 27
sumRange(3, 3)   → 10
```

@@ constraints
- `1 <= nums.length <= 3 * 10^4`
- `-100 <= nums[i], val <= 100`
- `0 <= index < nums.length`, `0 <= left <= right < nums.length`
- At most `3 * 10^4` calls in total to `update` and `sumRange`.

@@ recognition
This is the **Fenwick Tree** (Binary Indexed Tree) pattern. The signal is the **mix** of operations: *point updates* and *range sums* on the same array, interleaved.

- A plain array makes updates O(1) but sums O(n).
- A prefix-sum array makes sums O(1) but updates O(n) (one change shifts every later prefix).

Each extreme makes one operation linear. A Fenwick tree stores **partial** prefix sums — each cell covers a block whose length is a power of two — so a prefix sum needs only O(log n) cells, and an update touches only O(log n) cells. It's a balanced compromise where **both** operations cost O(log n).

@@ signals
- "Update an element" **and** "sum of a range" — both called many times, interleaved.
- A static prefix-sum array would work **if only** the array didn't change.
- Up to ~10⁴–10⁵ operations on ~10⁴–10⁵ elements: O(n) per operation is 10⁸–10¹⁰ — too slow.
- The aggregate is **invertible** (sum, XOR, count): range = prefix(r) − prefix(l − 1).

@@ recognize
Ask yourself: **"Would a prefix-sum array solve this if the data never changed?"** If yes, and the data *does* change one element at a time, reach for a **Fenwick tree**: it's a prefix-sum array that tolerates point updates in O(log n).

The same tool in disguise:
- *Count of Smaller Numbers After Self* — walk right to left, `update(value, +1)`, and `prefix(value − 1)` counts the smaller numbers seen so far.
- *Count inversions* in an array — the same counting trick over compressed values.
- *Range Sum Query 2D - Mutable* — a 2-D Fenwick tree (a BIT of BITs).

If you need range **min/max**, or range **assignment**, a Fenwick tree doesn't fit (min isn't invertible) — use a **segment tree**.

@@ interview
**You (clarify):** "How many operations, and how are they split between updates and queries? Are values small?" — *Up to 3·10⁴ of each, interleaved in any proportion; values are in [−100, 100], so int sums are safe.*

**You (brute force first):** "Keep the plain array. `update` writes one cell in O(1). `sumRange` loops from left to right, O(n). With 3·10⁴ queries over 3·10⁴ elements, that's up to ~9·10⁸ additions — too slow."

**You (find the bottleneck):** "Prefix sums would make queries O(1), but then an update to index i changes every prefix after i — O(n) again. One of the two operations is always linear. I need each stored value to cover a range that's not too big and not too small."

**You (better):** "Square-root decomposition: split the array into blocks of size √n and store each block's sum. An update fixes one element and one block sum — O(1). A query adds at most two partial blocks element by element plus at most √n whole-block sums — O(√n), roughly 3√n ≈ 520 steps. About 3·10⁴ × 520 ≈ 1.6·10⁷ steps in total. That passes."

**Interviewer:** "Can you make both operations logarithmic?"

**You (the idea):** "A Fenwick tree. Cell `i` (1-indexed) stores the sum of the `lowbit(i) = i & −i` elements ending at `i`. To get the prefix sum up to `i`, I add `tree[i]` and jump to `i − lowbit(i)`; each jump clears one set bit, so it's at most log n jumps. To update index `i`, I add the change to `tree[i]` and jump to `i + lowbit(i)` — the next cell whose block covers `i` — again at most log n jumps."

**You (complexity):** "Update O(log n), sumRange = prefix(right + 1) − prefix(left) = O(log n). Build O(n). Space O(n)."

**You (test):** "`[1, 3, 5]`: tree = [_, 1, 4, 5]. sumRange(0, 2) = prefix(3) = tree[3] + tree[2] = 5 + 4 = 9. ✓ update(1, 2): delta −1 → tree[2] = 3, then 2 + 2 = 4 > 3 stop. sumRange(0, 2) = 5 + 3 = 8. ✓"

@@ approach brute
@@ .title
Plain array, loop to sum
@@ .summary
Write the cell; loop over the range
@@ .goal
Get both operations working correctly with the most direct representation: just keep the array.
@@ .intuition
The array itself already answers every question — it's just slow to add up.

- `update(index, val)`: overwrite one cell. Instant.
- `sumRange(left, right)`: walk from `left` to `right` and add the numbers up, like adding a column of figures by hand.

No preprocessing, no extra structures. It's obviously correct, which makes it the right thing to say first.
@@ .steps
Constructor: store a copy of `nums`.
`update(index, val)`: set `nums[index] = val`.
`sumRange(left, right)`: set `total = 0`.
Loop `i` from `left` to `right` (inclusive) and add `nums[i]` to `total`.
Return `total`.
@@ .whyWorks
The stored array always equals the current state: the constructor copies it, and each `update` applies exactly the requested change. `sumRange` adds every element from `left` to `right` exactly once, which is the definition of the range sum.
@@ .dryRun
`NumArray([2, -1, 4, 0, 5, 3, -2, 6])`

| operation | work done | nums after | result |
|---|---|---|---|
| `sumRange(2, 5)` | 4 + 0 + 5 + 3 (4 additions) | unchanged | **12** |
| `update(3, 10)` | write `nums[3] = 10` (1 step) | `[2, -1, 4, 10, 5, 3, -2, 6]` | – |
| `sumRange(0, 7)` | 2 − 1 + 4 + 10 + 5 + 3 − 2 + 6 (8 additions) | unchanged | **27** |
| `sumRange(3, 3)` | 10 (1 addition) | unchanged | **10** |

A full-range query touched all `n` elements.
@@ .time
update O(1) · sumRange O(n)
@@ .space
O(n)
@@ .complexity
- `update` writes one cell → **O(1)**.
- `sumRange(left, right)` adds `right − left + 1` numbers → **O(n)** in the worst case (the whole array).
- Over `q` operations, the worst case is **O(q · n)**: with `q = n = 3·10⁴` that's about **9·10⁸** additions.

Space: the stored copy of the array → **O(n)**.
@@ .bottleneck
Every `sumRange` re-adds numbers it has added before. Ask for `sumRange(0, 29999)` ten thousand times and the same 30,000 additions are repeated ten thousand times.

The obvious fix — a **prefix-sum array** — just moves the problem:

```text
                  update     sumRange
plain array   :   O(1)       O(n)       ← sums re-add everything
prefix sums   :   O(n)       O(1)       ← one change shifts every later prefix
                  we want BOTH to be cheap
```

With prefix sums, `update(0, …)` changes `prefix[1], prefix[2], …, prefix[n]` — all of them. Each stored value covers either **one** element (plain array → too many to add) or a **whole prefix** (prefix sums → too many to fix).
@@ .improve
Pick a middle ground: store sums of **medium-sized blocks**. If each block has about `√n` elements, a query adds at most `√n` block sums plus at most `2√n` loose elements, and an update fixes just one element and one block sum. That's **square-root decomposition**.
@@ .code
```go
// NumArray keeps the raw array: O(1) update, O(n) sumRange.
type NumArray struct {
    nums []int
}

func Constructor(nums []int) NumArray {
    return NumArray{nums: append([]int(nil), nums...)}
}

func (this *NumArray) Update(index int, val int) {
    this.nums[index] = val
}

func (this *NumArray) SumRange(left int, right int) int {
    total := 0
    for i := left; i <= right; i++ { // re-adds the whole range every time
        total += this.nums[i]
    }
    return total
}
```
```python
class NumArray:
    """Keeps the raw array: O(1) update, O(n) sumRange."""

    def __init__(self, nums):
        self.nums = list(nums)

    def update(self, index, val):
        self.nums[index] = val

    def sumRange(self, left, right):
        total = 0
        for i in range(left, right + 1):   # re-adds the whole range every time
            total += self.nums[i]
        return total
```
```java
// Keeps the raw array: O(1) update, O(n) sumRange.
class NumArray {
    private final int[] nums;

    public NumArray(int[] nums) {
        this.nums = nums.clone();
    }

    public void update(int index, int val) {
        nums[index] = val;
    }

    public int sumRange(int left, int right) {
        int total = 0;
        for (int i = left; i <= right; i++) total += nums[i];   // re-adds the whole range every time
        return total;
    }
}
```
```cpp
#include <vector>
using namespace std;

// Keeps the raw array: O(1) update, O(n) sumRange.
class NumArray {
public:
    NumArray(vector<int>& nums) : nums(nums) {}

    void update(int index, int val) {
        nums[index] = val;
    }

    int sumRange(int left, int right) {
        int total = 0;
        for (int i = left; i <= right; ++i) total += nums[i];   // re-adds the whole range every time
        return total;
    }

private:
    vector<int> nums;
};
```

@@ approach better
@@ .title
Square-root decomposition
@@ .summary
Blocks of size √n with cached sums
@@ .goal
Make **neither** operation linear. Store sums over blocks that are big enough to skip lots of elements in a query, yet small enough that an update only disturbs one of them.
@@ .intuition
**What was wasteful?** The brute force re-adds every element in the range, and prefix sums make updates touch every later prefix. Both extremes are bad.

**Idea: chop the array into blocks of size `b ≈ √n`** and remember each block's sum.

- **Query:** a range is made of a partial block on the left, some **whole** blocks in the middle, and a partial block on the right. Add the loose elements one by one (at most `b − 1` on each side) and the whole blocks by their cached sums (at most `n / b` of them).
- **Update:** change one element, and adjust that one block's sum by the difference `val − old`.

Why `√n`? A query costs about `2b + n/b`. That's smallest when `b = √n`, giving about `3√n`. For `n = 3·10⁴`, `√n ≈ 174`: roughly 500 steps per query instead of 30,000.

We pick `b` as the smallest integer with `b · b ≥ n` (integer math, no floating-point `sqrt`).
@@ .steps
Constructor: copy `nums`; set `b` = smallest integer with `b · b ≥ n` (at least 1).
Create `blocks` of size `⌈n / b⌉`; for every `i`, add `nums[i]` to `blocks[i / b]`.
`update(index, val)`: add `val − nums[index]` to `blocks[index / b]`, then set `nums[index] = val`.
`sumRange(l, r)`: while `l ≤ r` and `l` is not at a block start, add `nums[l]` and `l += 1`.
While a whole block `[l, l + b − 1]` fits inside `[l, r]`, add `blocks[l / b]` and `l += b`.
While `l ≤ r`, add `nums[l]` and `l += 1`. Return the total.
@@ .whyWorks
**Invariant:** `blocks[k]` always equals the sum of `nums[k·b … k·b + b − 1]` (the last block may be shorter). The constructor builds it that way, and `update` changes one element and that element's block by exactly the same amount, so the invariant survives every update.

**Query:** the three loops cover `[l, r]` left to right without gaps or overlaps. The middle loop only runs when `l` is at a block start and the entire block lies inside the range, so using the cached block sum adds exactly those `b` elements. The loose elements before and after are added individually. So every index in `[l, r]` contributes exactly once.
@@ .dryRun
`NumArray([2, -1, 4, 0, 5, 3, -2, 6])` → `n = 8`, `b = 3` (since `3 · 3 = 9 ≥ 8`)

```text
index :  0   1   2 | 3   4   5 | 6   7
nums  :  2  -1   4 | 0   5   3 |-2   6
block :    0       |    1      |  2
blocks = [5, 8, 4]
```

**`sumRange(2, 5)`:**

| phase | l | action | total |
|---|---|---|---|
| left loose | 2 | 2 % 3 ≠ 0 → add `nums[2] = 4` | 4 |
| whole blocks | 3 | block `[3, 5]` fits in `[3, 5]` → add `blocks[1] = 8` | 12 |
| whole blocks | 6 | `6 + 2 = 8 > 5` → stop | 12 |
| right loose | 6 | `6 > 5` → nothing | **12** |

**`update(3, 10)`:** `blocks[3 / 3] = blocks[1] += 10 − 0` → `blocks = [5, 18, 4]`; `nums[3] = 10`.

**`sumRange(0, 7)`:**

| phase | l | action | total |
|---|---|---|---|
| left loose | 0 | at a block start → skip | 0 |
| whole blocks | 0 → 3 | add `blocks[0] = 5` | 5 |
| whole blocks | 3 → 6 | add `blocks[1] = 18` | 23 |
| whole blocks | 6 | `6 + 2 = 8 > 7` → stop | 23 |
| right loose | 6, 7 | add `−2`, then `6` | **27** |
@@ .visual
{"array":[2,-1,4,0,5,3,-2,6],"caption":"nums, block size b = 3 → blocks [0..2] [3..5] [6..7]","steps":[
 {"hl":[],"note":"Precompute one sum per block of 3: 2 − 1 + 4 = 5, 0 + 5 + 3 = 8, −2 + 6 = 4.","state":"blocks = [5, 8, 4]"},
 {"hl":[2],"ptr":{"l":2,"r":5},"note":"sumRange(2, 5). Index 2 is not a block start → add it on its own.","state":"total = 4"},
 {"hl":[3,4,5],"ok":[2],"ptr":{"l":3,"r":5},"note":"Block [3..5] fits entirely inside the range → add its cached sum 8 in one step.","state":"total = 4 + 8 = 12"},
 {"ok":[2,3,4,5],"note":"l = 6 is past r = 5 → done. 2 steps instead of 4; on big arrays it's ~3√n instead of n.","state":"sumRange(2, 5) = 12"},
 {"array":[2,-1,4,10,5,3,-2,6],"hl":[3],"note":"update(3, 10): change one cell and fix one block sum by the difference 10 − 0.","state":"blocks = [5, 18, 4]"}
]}
@@ .time
update O(1) · sumRange O(√n)
@@ .space
O(n)
@@ .complexity
- Constructor: one pass to fill the block sums → **O(n)**.
- `update`: one subtraction, two writes → **O(1)**.
- `sumRange`: at most `b − 1` loose elements on the left, at most `⌈n / b⌉` whole blocks, at most `b − 1` loose elements on the right → about `3√n` steps → **O(√n)**.

With `q = n = 3·10⁴`: about `3·10⁴ × 520 ≈ 1.6·10⁷` steps worst case, versus `9·10⁸` for the brute force.

Space: the copy of `nums` (O(n)) plus `√n` block sums → **O(n)**.
@@ .tradeoffs
- **Queries drop from O(n) to O(√n)**, updates stay O(1). Easily fast enough for these constraints.
- It's lopsided: updates are nearly free, queries are still `√n`. If queries dominate and `n` grows to 10⁶, `√n = 1000` per query starts to hurt.
- Three loops with boundary conditions are easy to get off-by-one wrong.
- The upside: the idea is very general (it works for min, max, and many aggregates that a Fenwick tree can't handle) and it's the basis of Mo's algorithm.
@@ .bottleneck
All blocks have the **same** size. A query must cross up to `√n` blocks because there's only one "zoom level". If we had blocks of **several** sizes — 1, 2, 4, 8, … — any prefix could be covered by just a few blocks, one per size.
@@ .improve
Store blocks whose sizes are **powers of two**, arranged so that any prefix `[1 … i]` splits into at most `log₂ n` of them — one per set bit of `i`. That's exactly a **Fenwick tree**: cell `i` covers the `lowbit(i) = i & −i` elements ending at `i`. Prefix sums and updates both become `O(log n)`.
@@ .code
```go
// NumArray splits nums into blocks of size ~√n and caches each block's sum.
type NumArray struct {
    nums   []int
    blocks []int
    b      int
}

func Constructor(nums []int) NumArray {
    n := len(nums)
    b := 1
    for b*b < n { // smallest b with b*b >= n, i.e. ceil(sqrt(n))
        b++
    }
    blocks := make([]int, (n+b-1)/b)
    for i, x := range nums {
        blocks[i/b] += x
    }
    return NumArray{nums: append([]int(nil), nums...), blocks: blocks, b: b}
}

func (this *NumArray) Update(index int, val int) {
    this.blocks[index/this.b] += val - this.nums[index] // fix the block by the difference
    this.nums[index] = val
}

func (this *NumArray) SumRange(left int, right int) int {
    b, total, l := this.b, 0, left
    for l <= right && l%b != 0 { // loose elements before the first full block
        total += this.nums[l]
        l++
    }
    for l+b-1 <= right { // whole blocks
        total += this.blocks[l/b]
        l += b
    }
    for l <= right { // loose elements after the last full block
        total += this.nums[l]
        l++
    }
    return total
}
```
```python
class NumArray:
    """Blocks of size ~sqrt(n) with cached sums: O(1) update, O(sqrt n) sumRange."""

    def __init__(self, nums):
        self.nums = list(nums)
        n = len(nums)
        b = 1
        while b * b < n:                   # smallest b with b*b >= n, i.e. ceil(sqrt(n))
            b += 1
        self.b = b
        self.blocks = [0] * ((n + b - 1) // b)
        for i, x in enumerate(nums):
            self.blocks[i // b] += x

    def update(self, index, val):
        self.blocks[index // self.b] += val - self.nums[index]   # fix the block by the difference
        self.nums[index] = val

    def sumRange(self, left, right):
        b, total, l = self.b, 0, left
        while l <= right and l % b != 0:   # loose elements before the first full block
            total += self.nums[l]
            l += 1
        while l + b - 1 <= right:          # whole blocks
            total += self.blocks[l // b]
            l += b
        while l <= right:                  # loose elements after the last full block
            total += self.nums[l]
            l += 1
        return total
```
```java
// Blocks of size ~sqrt(n) with cached sums: O(1) update, O(sqrt n) sumRange.
class NumArray {
    private final int[] nums;
    private final int[] blocks;
    private final int b;

    public NumArray(int[] nums) {
        this.nums = nums.clone();
        int n = nums.length;
        int size = 1;
        while (size * size < n) size++;           // smallest b with b*b >= n
        b = size;
        blocks = new int[(n + b - 1) / b];
        for (int i = 0; i < n; i++) blocks[i / b] += nums[i];
    }

    public void update(int index, int val) {
        blocks[index / b] += val - nums[index];   // fix the block by the difference
        nums[index] = val;
    }

    public int sumRange(int left, int right) {
        int total = 0, l = left;
        while (l <= right && l % b != 0) total += nums[l++];   // loose elements on the left
        while (l + b - 1 <= right) { total += blocks[l / b]; l += b; }   // whole blocks
        while (l <= right) total += nums[l++];                  // loose elements on the right
        return total;
    }
}
```
```cpp
#include <vector>
using namespace std;

// Blocks of size ~sqrt(n) with cached sums: O(1) update, O(sqrt n) sumRange.
class NumArray {
public:
    NumArray(vector<int>& nums) : nums(nums) {
        int n = nums.size();
        b = 1;
        while (b * b < n) ++b;                    // smallest b with b*b >= n
        blocks.assign((n + b - 1) / b, 0);
        for (int i = 0; i < n; ++i) blocks[i / b] += nums[i];
    }

    void update(int index, int val) {
        blocks[index / b] += val - nums[index];   // fix the block by the difference
        nums[index] = val;
    }

    int sumRange(int left, int right) {
        int total = 0, l = left;
        while (l <= right && l % b != 0) total += nums[l++];    // loose elements on the left
        while (l + b - 1 <= right) { total += blocks[l / b]; l += b; }   // whole blocks
        while (l <= right) total += nums[l++];                   // loose elements on the right
        return total;
    }

private:
    vector<int> nums, blocks;
    int b;
};
```

@@ approach optimal
@@ .title
Fenwick tree (Binary Indexed Tree)
@@ .summary
Power-of-two blocks via i & −i
@@ .goal
Make **both** operations `O(log n)` with a single array of partial sums, using nothing but simple loops and one bit trick.
@@ .insight
Any number `i` is a sum of distinct powers of two (its set bits). So any prefix `[1 … i]` can be cut into at most `log₂ n` blocks whose lengths are those powers of two. If cell `i` stores the sum of the block of length **`lowbit(i) = i & −i`** that ends at `i`, then a prefix sum is just "add `tree[i]`, strip the lowest bit from `i`, repeat".
@@ .intuition
**The layout (1-indexed).** Cell `i` of `tree` covers the last `lowbit(i)` elements up to and including `i`, where `lowbit(i)` is the value of `i`'s lowest set bit:

```text
i          :    1     2     3     4     5     6     7     8
binary     : 0001  0010  0011  0100  0101  0110  0111  1000
i & -i     :    1     2     1     4     1     2     1     8
tree[i] =  :  a1   a1+a2   a3  a1..a4   a5   a5+a6   a7  a1..a8
```

Which positions each cell covers:

```text
position :  1   2   3   4   5   6   7   8
tree[1]  :  ■
tree[2]  :  ■   ■
tree[3]  :          ■
tree[4]  :  ■   ■   ■   ■
tree[5]  :                  ■
tree[6]  :                  ■   ■
tree[7]  :                          ■
tree[8]  :  ■   ■   ■   ■   ■   ■   ■   ■
```

**Why `i & -i` works:** in two's complement, `-i` is `~i + 1`. Flipping every bit and adding 1 turns the trailing `…1000` of `i` back into `…1000` and every higher bit into its opposite. ANDing keeps only that lowest `1`. Example: `6 = 0110`, `-6 = …1010`, `6 & -6 = 0010 = 2`.

**Prefix sum up to `i`:** take `tree[i]` (covers `(i − lowbit(i), i]`), then jump to `i − lowbit(i)` and continue until 0. Example: `prefix(7) = tree[7] + tree[6] + tree[4]` — blocks `[7]`, `[5..6]`, `[1..4]`. Each jump clears one set bit, so at most `log₂ n` jumps.

**Update at `i`:** which cells contain `i`? `tree[i]` itself, then the next cell whose block is big enough to reach back over `i`: `i + lowbit(i)`, and so on. Example: updating position 3 touches `tree[3]`, `tree[4]`, `tree[8]`. Each jump makes the lowest set bit at least twice as big, so again at most `log₂ n` jumps.

**Range sum:** `sumRange(l, r) = prefix(r + 1) − prefix(l)` (shifting the 0-indexed input to 1-indexed).
@@ .steps
Constructor: `tree = [0] + nums` (1-indexed). For `i = 1 … n`: let `j = i + (i & −i)`; if `j ≤ n`, do `tree[j] += tree[i]`. Keep a copy of `nums`.
`prefix(i)` (sum of the first `i` elements): `s = 0`; while `i > 0`: `s += tree[i]`, `i −= i & −i`.
`update(index, val)`: `delta = val − nums[index]`; set `nums[index] = val`.
Then for `i = index + 1`, while `i ≤ n`: `tree[i] += delta`, `i += i & −i`.
`sumRange(left, right)`: return `prefix(right + 1) − prefix(left)`.
@@ .whyWorks
**Invariant:** `tree[i] = nums[i − lowbit(i) + 1] + … + nums[i]` (1-indexed).

- **Build:** cell `i`'s block is exactly its own element plus the blocks of the cells `k < i` with `k + lowbit(k) = i` (its "children"), which tile `(i − lowbit(i), i − 1]`. Processing `i` in increasing order, each cell is complete before it is pushed into its parent `i + lowbit(i)`, so every cell ends up correct in a single O(n) pass.
- **Prefix:** the blocks `(i − lowbit(i), i]`, then `(i' − lowbit(i'), i']` with `i' = i − lowbit(i)`, and so on, are adjacent and non-overlapping, and they end at 0. So they tile `[1, i]` exactly.
- **Update:** the cells whose block contains position `p` are exactly `p, p + lowbit(p), …` (each step jumps to the smallest larger index whose block reaches back past `p`). Adding `delta` to precisely those cells restores the invariant for every cell.
- **Range:** `prefix(r + 1) − prefix(l)` is the sum of 1-indexed positions `l + 1 … r + 1`, i.e. 0-indexed `l … r`.
@@ .dryRun
`NumArray([2, -1, 4, 0, 5, 3, -2, 6])` (`n = 8`, positions shown 1-indexed)

**Build** — start with `tree = [_, 2, -1, 4, 0, 5, 3, -2, 6]`, push each cell into `i + lowbit(i)`:

| i | lowbit | parent j | action | tree after (1…8) |
|---|---|---|---|---|
| 1 | 1 | 2 | tree[2] += 2 | `2, 1, 4, 0, 5, 3, -2, 6` |
| 2 | 2 | 4 | tree[4] += 1 | `2, 1, 4, 1, 5, 3, -2, 6` |
| 3 | 1 | 4 | tree[4] += 4 | `2, 1, 4, 5, 5, 3, -2, 6` |
| 4 | 4 | 8 | tree[8] += 5 | `2, 1, 4, 5, 5, 3, -2, 11` |
| 5 | 1 | 6 | tree[6] += 5 | `2, 1, 4, 5, 5, 8, -2, 11` |
| 6 | 2 | 8 | tree[8] += 8 | `2, 1, 4, 5, 5, 8, -2, 19` |
| 7 | 1 | 8 | tree[8] += −2 | `2, 1, 4, 5, 5, 8, -2, 17` |
| 8 | 8 | 16 | 16 > 8 → nothing | `2, 1, 4, 5, 5, 8, -2, 17` |

Check: `tree[4] = 2 − 1 + 4 + 0 = 5` ✓, `tree[6] = 5 + 3 = 8` ✓, `tree[8] =` whole array `= 17` ✓.

**`sumRange(2, 5)` = `prefix(6) − prefix(2)`:**

| call | i | add tree[i] | next i = i − lowbit(i) | running sum |
|---|---|---|---|---|
| prefix(6) | 6 (`0110`) | 8 | 6 − 2 = 4 | 8 |
| prefix(6) | 4 (`0100`) | 5 | 4 − 4 = 0 → stop | **13** |
| prefix(2) | 2 (`0010`) | 1 | 2 − 2 = 0 → stop | **1** |

Result: `13 − 1 = `**12** ✓ (= 4 + 0 + 5 + 3).

**`update(3, 10)`:** `delta = 10 − 0 = 10`, start at `i = 4`:

| i | tree[i] before → after | next i = i + lowbit(i) |
|---|---|---|
| 4 (`0100`) | 5 → 15 | 4 + 4 = 8 |
| 8 (`1000`) | 17 → 27 | 8 + 8 = 16 > 8 → stop |

**`sumRange(0, 7)` = `prefix(8) − prefix(0)`** = `tree[8]` − 0 = **27** ✓ (one cell read).
@@ .visual
{"array":[2,1,4,5,5,8,-2,17],"caption":"tree[1..8] for nums = [2, -1, 4, 0, 5, 3, -2, 6] (cell k shows tree[k+1])","steps":[
 {"hl":[5],"ptr":{"i=6":5},"note":"sumRange(2, 5) = prefix(6) − prefix(2). Start prefix(6): add tree[6] = 8 (covers positions 5..6).","state":"s = 8   next i = 6 − (6 & −6) = 4"},
 {"hl":[3],"ok":[5],"ptr":{"i=4":3},"note":"Add tree[4] = 5 (covers positions 1..4). Next i = 4 − 4 = 0 → stop. Only 2 cells for a 6-element prefix.","state":"prefix(6) = 13"},
 {"hl":[1],"ptr":{"i=2":1},"note":"prefix(2): add tree[2] = 1 (covers positions 1..2), then 2 − 2 = 0 → stop.","state":"prefix(2) = 1   →   sumRange(2, 5) = 13 − 1 = 12"},
 {"array":[2,1,4,15,5,8,-2,17],"hl":[3],"ptr":{"i=4":3},"note":"update(3, 10): delta = 10 − 0 = 10. Position 4 (1-indexed). tree[4] covers it: 5 → 15. Next i = 4 + 4 = 8.","state":"delta = +10"},
 {"array":[2,1,4,15,5,8,-2,27],"hl":[7],"ok":[3],"ptr":{"i=8":7},"note":"tree[8] covers it too: 17 → 27. Next i = 16 > 8 → stop. Only 2 cells changed, not the whole suffix.","state":"sumRange(0, 7) = prefix(8) = tree[8] = 27"}
]}
@@ .time
O(log n) per operation
@@ .space
O(n)
@@ .complexity
- **Build:** each `i` pushes into one parent → **O(n)** (calling `update` n times would be O(n log n)).
- **`prefix(i)`:** each step clears the lowest set bit of `i`, and `i` has at most `⌊log₂ n⌋ + 1` set bits → **O(log n)**.
- **`update`:** each step at least doubles `lowbit(i)`, which can happen at most `log₂ n + 1` times before `i > n` → **O(log n)**.
- **`sumRange`:** two prefix calls → **O(log n)**.

For `n = 3·10⁴`, `log₂ n ≈ 15`: 3·10⁴ operations cost about **10⁶** steps, versus `1.6·10⁷` for √-decomposition and `9·10⁸` for the brute force.

Space: `tree` has `n + 1` cells (plus the `nums` copy to compute `delta`) → **O(n)**.
@@ .bottleneck
- Works for **invertible** operations (sum, XOR, counts) because a range is `prefix(r) − prefix(l − 1)`. Range **min/max** can't be "subtracted", so use a **segment tree** there.
- **Range updates** (add `v` to every element in `[l, r]`) need a variation: two Fenwick trees, or one over a difference array.
- Easy off-by-one bugs: the tree is **1-indexed** (index 0 has `lowbit = 0` and would loop forever), so shift the 0-indexed input by one.
@@ .edgeCases
**Single element** (`n = 1`): `tree = [_, x]`; `prefix(1) = tree[1]`; update touches only `tree[1]`.
**Range of length 1** (`sumRange(3, 3)`): `prefix(4) − prefix(3)` returns exactly `nums[3]`.
**Full range** (`sumRange(0, n − 1)`): `prefix(n) − prefix(0)`, and `prefix(0)` is 0 (the loop doesn't run).
**Update to the same value**: `delta = 0`; the loop still runs but changes nothing.
**Negative values**: the sums are plain integers; the bit trick acts on **indices**, never on values.
**Index 0 in the tree**: never used — `0 & −0 = 0` would loop forever, which is exactly why the tree is 1-indexed.
@@ .code
```go
// NumArray is a Fenwick tree (BIT): tree[i] holds the sum of the lowbit(i)
// elements ending at position i (1-indexed).
type NumArray struct {
    nums []int // current values, to compute update deltas
    tree []int // 1-indexed partial sums
}

func Constructor(nums []int) NumArray {
    n := len(nums)
    tree := make([]int, n+1)
    copy(tree[1:], nums)
    for i := 1; i <= n; i++ { // O(n) build: push each cell into its parent
        if j := i + (i & -i); j <= n {
            tree[j] += tree[i]
        }
    }
    return NumArray{nums: append([]int(nil), nums...), tree: tree}
}

// prefix returns the sum of the first i elements.
func (this *NumArray) prefix(i int) int {
    s := 0
    for ; i > 0; i -= i & -i { // strip the lowest set bit
        s += this.tree[i]
    }
    return s
}

func (this *NumArray) Update(index int, val int) {
    delta := val - this.nums[index]
    this.nums[index] = val
    for i := index + 1; i < len(this.tree); i += i & -i { // every cell that covers index
        this.tree[i] += delta
    }
}

func (this *NumArray) SumRange(left int, right int) int {
    return this.prefix(right+1) - this.prefix(left)
}
```
```python
class NumArray:
    """Fenwick tree: tree[i] = sum of the (i & -i) elements ending at position i (1-indexed)."""

    def __init__(self, nums):
        self.n = len(nums)
        self.nums = list(nums)             # current values, to compute update deltas
        self.tree = [0] + list(nums)
        for i in range(1, self.n + 1):     # O(n) build: push each cell into its parent
            j = i + (i & -i)
            if j <= self.n:
                self.tree[j] += self.tree[i]

    def _prefix(self, i):
        # Sum of the first i elements.
        s = 0
        while i > 0:
            s += self.tree[i]
            i -= i & -i                    # strip the lowest set bit
        return s

    def update(self, index, val):
        delta = val - self.nums[index]
        self.nums[index] = val
        i = index + 1
        while i <= self.n:                 # every cell that covers index
            self.tree[i] += delta
            i += i & -i

    def sumRange(self, left, right):
        return self._prefix(right + 1) - self._prefix(left)
```
```java
// Fenwick tree: tree[i] = sum of the (i & -i) elements ending at position i (1-indexed).
class NumArray {
    private final int n;
    private final int[] nums;   // current values, to compute update deltas
    private final int[] tree;   // 1-indexed partial sums

    public NumArray(int[] nums) {
        n = nums.length;
        this.nums = nums.clone();
        tree = new int[n + 1];
        for (int i = 1; i <= n; i++) tree[i] = nums[i - 1];
        for (int i = 1; i <= n; i++) {            // O(n) build: push each cell into its parent
            int j = i + (i & -i);
            if (j <= n) tree[j] += tree[i];
        }
    }

    private int prefix(int i) {                   // sum of the first i elements
        int s = 0;
        for (; i > 0; i -= i & -i) s += tree[i];  // strip the lowest set bit
        return s;
    }

    public void update(int index, int val) {
        int delta = val - nums[index];
        nums[index] = val;
        for (int i = index + 1; i <= n; i += i & -i) tree[i] += delta;   // every cell that covers index
    }

    public int sumRange(int left, int right) {
        return prefix(right + 1) - prefix(left);
    }
}
```
```cpp
#include <vector>
using namespace std;

// Fenwick tree: tree[i] = sum of the (i & -i) elements ending at position i (1-indexed).
class NumArray {
public:
    NumArray(vector<int>& nums) : n(nums.size()), nums(nums), tree(nums.size() + 1, 0) {
        for (int i = 1; i <= n; ++i) tree[i] = nums[i - 1];
        for (int i = 1; i <= n; ++i) {            // O(n) build: push each cell into its parent
            int j = i + (i & -i);
            if (j <= n) tree[j] += tree[i];
        }
    }

    void update(int index, int val) {
        int delta = val - nums[index];
        nums[index] = val;
        for (int i = index + 1; i <= n; i += i & -i) tree[i] += delta;   // every cell that covers index
    }

    int sumRange(int left, int right) {
        return prefix(right + 1) - prefix(left);
    }

private:
    int n;
    vector<int> nums;   // current values, to compute update deltas
    vector<int> tree;   // 1-indexed partial sums

    int prefix(int i) {                           // sum of the first i elements
        int s = 0;
        for (; i > 0; i -= i & -i) s += tree[i];  // strip the lowest set bit
        return s;
    }
};
```

@@ harness
```python post
# Each op: ("s", left, right) -> print sumRange; ("u", index, val) -> update.
tests = [
    ([1, 3, 5], [("s", 0, 2), ("u", 1, 2), ("s", 0, 2)]),
    ([7], [("s", 0, 0), ("u", 0, -3), ("s", 0, 0)]),
    ([2, -1, 4, 0, 5, 3, -2, 6], [("s", 2, 5), ("u", 3, 10), ("s", 0, 7), ("s", 3, 3), ("u", 7, -6), ("s", 4, 7), ("s", 0, 0)]),
    ([1, 2, 3, 4, 5, 6, 7, 8, 9, 10], [("s", 0, 9), ("u", 4, 0), ("s", 3, 6), ("u", 9, 100), ("s", 5, 9)]),
]
for nums, ops in tests:
    obj = NumArray(list(nums))
    out = []
    for op, a, b in ops:
        if op == "s":
            out.append(obj.sumRange(a, b))
        else:
            obj.update(a, b)
    print(*out)
```
```go post
import (
    "fmt"
    "strings"
)

// Each op: {0, left, right} -> print SumRange; {1, index, val} -> Update.
func main() {
    tests := []struct {
        nums []int
        ops  [][3]int
    }{
        {[]int{1, 3, 5}, [][3]int{{0, 0, 2}, {1, 1, 2}, {0, 0, 2}}},
        {[]int{7}, [][3]int{{0, 0, 0}, {1, 0, -3}, {0, 0, 0}}},
        {[]int{2, -1, 4, 0, 5, 3, -2, 6}, [][3]int{{0, 2, 5}, {1, 3, 10}, {0, 0, 7}, {0, 3, 3}, {1, 7, -6}, {0, 4, 7}, {0, 0, 0}}},
        {[]int{1, 2, 3, 4, 5, 6, 7, 8, 9, 10}, [][3]int{{0, 0, 9}, {1, 4, 0}, {0, 3, 6}, {1, 9, 100}, {0, 5, 9}}},
    }
    for _, t := range tests {
        obj := Constructor(append([]int(nil), t.nums...))
        out := []string{}
        for _, op := range t.ops {
            if op[0] == 0 {
                out = append(out, fmt.Sprint(obj.SumRange(op[1], op[2])))
            } else {
                obj.Update(op[1], op[2])
            }
        }
        fmt.Println(strings.Join(out, " "))
    }
}
```
```java post
public class Main {
    // Each op: {0, left, right} -> print sumRange; {1, index, val} -> update.
    public static void main(String[] args) {
        int[][] nums = {{1, 3, 5}, {7}, {2, -1, 4, 0, 5, 3, -2, 6}, {1, 2, 3, 4, 5, 6, 7, 8, 9, 10}};
        int[][][] ops = {
            {{0, 0, 2}, {1, 1, 2}, {0, 0, 2}},
            {{0, 0, 0}, {1, 0, -3}, {0, 0, 0}},
            {{0, 2, 5}, {1, 3, 10}, {0, 0, 7}, {0, 3, 3}, {1, 7, -6}, {0, 4, 7}, {0, 0, 0}},
            {{0, 0, 9}, {1, 4, 0}, {0, 3, 6}, {1, 9, 100}, {0, 5, 9}},
        };
        for (int t = 0; t < nums.length; t++) {
            NumArray obj = new NumArray(nums[t].clone());
            StringBuilder sb = new StringBuilder();
            for (int[] op : ops[t]) {
                if (op[0] == 0) sb.append(sb.length() > 0 ? " " : "").append(obj.sumRange(op[1], op[2]));
                else obj.update(op[1], op[2]);
            }
            System.out.println(sb);
        }
    }
}
```
```cpp post
#include <iostream>

// Each op: {0, left, right} -> print sumRange; {1, index, val} -> update.
int main() {
    vector<vector<int>> nums = {{1, 3, 5}, {7}, {2, -1, 4, 0, 5, 3, -2, 6}, {1, 2, 3, 4, 5, 6, 7, 8, 9, 10}};
    vector<vector<vector<int>>> ops = {
        {{0, 0, 2}, {1, 1, 2}, {0, 0, 2}},
        {{0, 0, 0}, {1, 0, -3}, {0, 0, 0}},
        {{0, 2, 5}, {1, 3, 10}, {0, 0, 7}, {0, 3, 3}, {1, 7, -6}, {0, 4, 7}, {0, 0, 0}},
        {{0, 0, 9}, {1, 4, 0}, {0, 3, 6}, {1, 9, 100}, {0, 5, 9}},
    };
    for (size_t t = 0; t < nums.size(); ++t) {
        vector<int> copy = nums[t];
        NumArray obj(copy);
        bool first = true;
        for (auto& op : ops[t]) {
            if (op[0] == 0) {
                cout << (first ? "" : " ") << obj.sumRange(op[1], op[2]);
                first = false;
            } else {
                obj.update(op[1], op[2]);
            }
        }
        cout << "\n";
    }
}
```

@@ expected
9 8
7 -3
12 27 10 0 2
55 17 130
