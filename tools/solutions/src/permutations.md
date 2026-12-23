@@ meta
id: permutations
title: Permutations
leetcode: 46
difficulty: Medium
pattern: 71-permutations
related: 69-subsets, 70-combinations, 72-n-queens

@@ statement
Given an array `nums` of **distinct** integers, return **all** possible permutations — every way to arrange all of its elements in a row. You may return them in any order.

@@ examples
**Example 1**
```text
Input:  nums = [1, 2, 3]
Output: [[1,2,3], [1,3,2], [2,1,3], [2,3,1], [3,1,2], [3,2,1]]
Why:    3 choices for the first slot × 2 for the second × 1 for the last = 3! = 6 orderings
```

**Example 2**
```text
Input:  nums = [0, 1]
Output: [[0,1], [1,0]]
```

**Example 3**
```text
Input:  nums = [1]
Output: [[1]]
```

@@ constraints
- `1 <= nums.length <= 6`
- `-10 <= nums[i] <= 10`
- All the integers of `nums` are **unique**.

@@ recognition
This is the **Permutations** pattern from the backtracking family. The question asks for **every arrangement**, and in an arrangement **order matters** (`[1,2,3]` and `[2,1,3]` are different answers) and **every element is used exactly once**.

That describes a decision tree: for slot 0 pick any element, for slot 1 pick any element **not yet used**, and so on. Backtracking walks that tree with *choose → explore → un-choose*, and a `used[]` array makes sure each branch only ever builds valid permutations.

@@ signals
- "Return **all** possible **arrangements / orderings**."
- Every element is used **exactly once**, and **order matters**.
- Tiny input (`n ≤ 6`–`10`): the answer itself has `n!` entries, so exponential-looking time is expected.
- Words like *permute*, *arrange*, *orderings*, *all sequences*.

@@ recognize
Ask yourself: **"Am I building something slot by slot, where each choice removes an option from later slots, and I need every complete result?"** If yes, it's backtracking. If order matters and everything is used → permutations (`used[]`). If order doesn't matter → subsets/combinations (a `start` index instead of `used[]`).

The same trick shows up in disguise:
- *Permutations II* (LC 47) — duplicates in the input: sort first, and skip a value if the identical previous value is not currently used.
- *Letter Case Permutation* (LC 784) — each slot has 1–2 choices; same choose → explore → un-choose skeleton.
- *N-Queens* (LC 51) — a permutation of column positions (one queen per row), pruned by diagonal checks.
- *Next Permutation* (LC 31) — not backtracking, but the same "lexicographic order of arrangements" idea.

@@ interview
**You (clarify):** "Are the numbers distinct? Does the output order matter?" — *Distinct; any order.*

**You (count first):** "There are `n!` permutations, each of length `n`, so just writing the output is `n · n!` numbers. No algorithm can beat O(n · n!) — the question is only how much *extra* work we do."

**You (brute force first):** "The most mechanical way: generate every sequence of length `n` where each slot can be any of the `n` elements — that's `nⁿ` sequences, like an odometer counting in base `n` — and keep the ones with no repeated element. O(nⁿ · n). For `n = 6` that's 46,656 sequences to keep 720."

**You (find the bottleneck):** "Almost everything is thrown away, and we discover a repeat only at the very end. A sequence starting `[1, 1, …]` is already dead after two slots, but we still generate all its completions."

**You (the idea):** "So check as I build: fill slots one at a time, and only offer elements that aren't used yet. Choose an element, mark it used, recurse to fill the next slot, then unmark it and try the next element. Every leaf I reach is a valid permutation — nothing is wasted."

**Interviewer:** "Is there a 'better' step in between?"

**You:** "Not really — the whole gain is one idea: reject a repeat when you place it instead of after the sequence is complete. Once you do that, you have the optimal backtracking."

**You (complexity):** "The tree has `n!` leaves and fewer than `e · n!` nodes in total; each node loops over `n` elements and each leaf copies `n` values → O(n · n!) time. Extra space is O(n) for the path, `used[]` and recursion, not counting the output."

**You (test):** "`[1, 2]`: choose 1 → choose 2 → record `[1,2]`; un-choose both; choose 2 → choose 1 → record `[2,1]`. ✓"

@@ approach brute
@@ .title
Generate all nⁿ sequences, keep the valid ones
@@ .summary
Odometer over nⁿ sequences, filter repeats
@@ .goal
List every arrangement in the most mechanical way possible: **generate every candidate, then check it**.
@@ .intuition
A permutation is a sequence of `n` slots where each slot holds one of the elements. So first, forget the "each element exactly once" rule and generate **every** sequence where each slot can be **any** element. Then throw away the sequences that use some element twice.

How do you generate "every sequence"? Think of a car's **odometer** with `n` wheels, each wheel showing an index `0 … n−1`. Start at `0 0 … 0` and keep adding 1 to the last wheel; when a wheel rolls past `n − 1`, it resets to 0 and bumps the wheel to its left. After `nⁿ` clicks you've seen every combination of wheel positions exactly once.

For each reading, check whether all the indices are **different**. If yes, it's a permutation: translate indices to values and keep it.
@@ .steps
Set up an "odometer" `idx` of length `n`, all zeros. (`idx[p]` = which element sits in slot `p`.)
Repeat `nⁿ` times:
Check whether all entries of `idx` are different (use a `seen` array). If yes, add `[nums[idx[0]], …, nums[idx[n−1]]]` to the result.
Advance the odometer: add 1 to the last wheel; while a wheel reaches `n`, reset it to 0 and add 1 to the wheel on its left.
Return the result.
@@ .whyWorks
**Every permutation is produced.** A permutation is a choice of a distinct element for each of the `n` slots — that's one particular odometer reading. The odometer counts through **all** `nⁿ` readings (it's counting from 0 to `nⁿ − 1` in base `n`), so it hits that reading exactly once, and the "all different" check accepts it.

**Nothing else is produced.** We keep a reading only if no index repeats — i.e. it uses `n` distinct elements out of `n`, which means every element exactly once. Since the readings are all different, no permutation is added twice.
@@ .dryRun
`nums = [1, 2, 3]` → `3³ = 27` odometer readings. The first nine (first wheel = 0):

| reading `idx` | all different? | kept as |
|---|---|---|
| 0 0 0 | no (0 repeats) | — |
| 0 0 1 | no | — |
| 0 0 2 | no | — |
| 0 1 0 | no | — |
| 0 1 1 | no | — |
| 0 1 2 | **yes** | `[1, 2, 3]` |
| 0 2 0 | no | — |
| 0 2 1 | **yes** | `[1, 3, 2]` |
| 0 2 2 | no | — |

The same happens for first wheel = 1 (keeps `1 0 2` → `[2,1,3]` and `1 2 0` → `[2,3,1]`) and first wheel = 2 (keeps `2 0 1` → `[3,1,2]` and `2 1 0` → `[3,2,1]`).

Total: **6 kept out of 27** — 21 sequences (78%) were built and checked only to be thrown away. Notice that `0 0 0`, `0 0 1`, `0 0 2` were all doomed the moment the second wheel showed `0`.
@@ .time
O(nⁿ · n)
@@ .space
O(n)
@@ .complexity
- The odometer produces **nⁿ** readings.
- Each reading costs **O(n)** for the "all different" check (and O(n) to copy the ones we keep). Advancing the odometer is O(1) on average (the last wheel turns every time, the one before every `n` times, …).
- Total: **O(nⁿ · n)**.

| n | nⁿ readings | n! kept | wasted |
|---|---|---|---|
| 3 | 27 | 6 | 78% |
| 6 | 46,656 | 720 | 98.5% |
| 8 | 16,777,216 | 40,320 | 99.8% |

Extra space (not counting the output): `idx` and `seen`, both length `n` → **O(n)**.
@@ .bottleneck
Two problems, really one:
1. **Most of the work is thrown away.** `n!` grows much more slowly than `nⁿ` (`n!/nⁿ ≈ e⁻ⁿ·√(2πn)`), so the fraction kept shrinks fast — at `n = 8`, 99.8% of sequences are discarded.
2. **Mistakes are discovered too late.** A reading that starts `0 0 …` is already invalid after two slots, but we still generate all `n^(n−2)` of its completions and check each one at the end.
@@ .improve
Check the rule **while building**, not after. Fill the slots one at a time, and for each slot only offer elements that **aren't used yet**. A prefix like `[1, 1]` is never even created, so every sequence that reaches full length is automatically a valid permutation. That's **backtracking** with a `used[]` array.
@@ .code
```go
// permute counts through all n^n index sequences like an odometer and keeps those with no repeats.
func permute(nums []int) [][]int {
    n := len(nums)
    total := 1
    for i := 0; i < n; i++ {
        total *= n // n^n readings
    }
    var result [][]int
    idx := make([]int, n) // idx[p] = which element sits in slot p
    for c := 0; c < total; c++ {
        seen := make([]bool, n)
        valid := true
        for _, i := range idx {
            if seen[i] {
                valid = false // some element is used twice
                break
            }
            seen[i] = true
        }
        if valid {
            perm := make([]int, n)
            for p, i := range idx {
                perm[p] = nums[i]
            }
            result = append(result, perm)
        }
        for p := n - 1; p >= 0; p-- { // advance the odometer
            idx[p]++
            if idx[p] < n {
                break
            }
            idx[p] = 0 // this wheel rolls over; carry to the left
        }
    }
    return result
}
```
```python
def permute(nums):
    n = len(nums)
    result = []
    idx = [0] * n                          # idx[p] = which element sits in slot p
    for _ in range(n ** n):                # every odometer reading
        if len(set(idx)) == n:             # no index repeats -> a real permutation
            result.append([nums[i] for i in idx])
        p = n - 1                          # advance the odometer
        while p >= 0:
            idx[p] += 1
            if idx[p] < n:
                break
            idx[p] = 0                     # this wheel rolls over; carry left
            p -= 1
    return result
```
```java
import java.util.*;

class Solution {
    public List<List<Integer>> permute(int[] nums) {
        int n = nums.length;
        int total = 1;
        for (int i = 0; i < n; i++) total *= n;            // n^n readings
        List<List<Integer>> result = new ArrayList<>();
        int[] idx = new int[n];                             // idx[p] = element in slot p
        for (int c = 0; c < total; c++) {
            boolean[] seen = new boolean[n];
            boolean valid = true;
            for (int i : idx) {
                if (seen[i]) { valid = false; break; }      // an element is used twice
                seen[i] = true;
            }
            if (valid) {
                List<Integer> perm = new ArrayList<>();
                for (int i : idx) perm.add(nums[i]);
                result.add(perm);
            }
            for (int p = n - 1; p >= 0; p--) {              // advance the odometer
                if (++idx[p] < n) break;
                idx[p] = 0;                                 // roll over, carry left
            }
        }
        return result;
    }
}
```
```cpp
#include <vector>
using namespace std;

class Solution {
public:
    vector<vector<int>> permute(vector<int>& nums) {
        int n = nums.size();
        int total = 1;
        for (int i = 0; i < n; ++i) total *= n;             // n^n readings
        vector<vector<int>> result;
        vector<int> idx(n, 0);                              // idx[p] = element in slot p
        for (int c = 0; c < total; ++c) {
            vector<bool> seen(n, false);
            bool valid = true;
            for (int i : idx) {
                if (seen[i]) { valid = false; break; }      // an element is used twice
                seen[i] = true;
            }
            if (valid) {
                vector<int> perm;
                for (int i : idx) perm.push_back(nums[i]);
                result.push_back(perm);
            }
            for (int p = n - 1; p >= 0; --p) {              // advance the odometer
                if (++idx[p] < n) break;
                idx[p] = 0;                                 // roll over, carry left
            }
        }
        return result;
    }
};
```

@@ approach better
@@ .none
There is no meaningful halfway step. The jump from `nⁿ` candidates to exactly `n!` comes from **one** idea: *reject a repeated element at the moment you place it, instead of after the sequence is complete.* As soon as you apply that idea at every slot, you have the optimal backtracking. Applying it at only *some* slots (say, checking the first half early and the rest at the end) isn't a real technique anyone teaches — it's the same algorithm with a bug-shaped gap in it.

Other well-known methods — **inserting** each new element into every gap of the previous permutations, **swapping** elements into place, **Heap's algorithm**, or repeatedly calling **next permutation** — are not intermediate steps either. They all produce exactly the `n!` permutations in O(n · n!) total, the same as the backtracking below; they're alternative *optimal* solutions, not better-than-brute-but-worse-than-optimal ones.

So we go straight from generate-and-filter to backtracking.

@@ approach optimal
@@ .title
Backtracking with a used[] array
@@ .summary
Choose unused, explore, un-choose
@@ .goal
Build each permutation slot by slot, **only ever making valid choices**, so that every complete sequence we reach is an answer and no work is thrown away.
@@ .insight
At each slot, choose **only from the elements not used yet**. Then every path down the decision tree is a valid permutation by construction — the tree has exactly `n!` leaves, one per answer. And since the output alone is `n · n!` numbers, O(n · n!) is the best any algorithm can do.
@@ .intuition
Imagine filling `n` empty chairs with `n` people, left to right.

- **Choose:** for the current chair, pick someone who isn't seated yet. Mark them as seated (`used[i] = true`) and add them to the `path`.
- **Explore:** move on to the next chair and do the same thing (recursion).
- **Un-choose:** when you come back, stand that person up again (`used[i] = false`, remove from `path`) and try the next unseated person in this chair.

When all `n` chairs are full, you've got one complete arrangement — **copy** it into the result (the `path` keeps changing afterwards, so we must store a snapshot).

The `used[]` array is what makes this efficient: a prefix like `[1, 1]` is never even started, so we never waste time on dead sequences.
@@ .steps
Create an empty `path`, a boolean array `used` of length `n` (all false), and an empty `result`.
`backtrack()`: if `path` has `n` elements, append a **copy** of `path` to `result` and return.
Otherwise, for each index `i` from `0` to `n − 1` with `used[i] == false`:
Choose — set `used[i] = true` and append `nums[i]` to `path`.
Explore — call `backtrack()`.
Un-choose — remove the last element of `path` and set `used[i] = false`.
Call `backtrack()` once and return `result`.
@@ .whyWorks
**Invariant:** whenever `backtrack()` is called, `path` holds distinct elements, and `used[i]` is true exactly for the elements in `path`. Choose adds one unused element (keeping it distinct and in sync), and un-choose undoes exactly that, so the invariant is restored before the next option is tried.

**Every permutation is produced exactly once.** Take any permutation `p`. At depth 0, the loop tries `p[0]` (it's unused); at depth 1 it tries `p[1]` (unused, since `p` has no repeats); … at depth `n` it records `p`. Different permutations differ at some first slot, where the loop chose a different `i` — so they come from different branches, and no permutation is recorded twice.

**Nothing invalid is produced:** a path reaches length `n` only through choices of unused elements, so it contains every element exactly once.
@@ .dryRun
`nums = [1, 2, 3]` — the decision tree (each level fills one slot; only unused elements are offered):

```text
                         [ ]
           ┌──────────────┼──────────────┐
          [1]            [2]            [3]
        ┌──┴──┐        ┌──┴──┐        ┌──┴──┐
     [1,2]  [1,3]   [2,1]  [2,3]   [3,1]  [3,2]
       │      │       │      │       │      │
   [1,2,3][1,3,2] [2,1,3][2,3,1] [3,1,2][3,2,1]
```

Trace of the first branch:

| step | action | path | used (indices) | result size |
|---|---|---|---|---|
| 1 | choose 1 | `[1]` | {0} | 0 |
| 2 | choose 2 (1 is used, skipped) | `[1, 2]` | {0, 1} | 0 |
| 3 | choose 3 → path full, **record** | `[1, 2, 3]` | {0, 1, 2} | 1 |
| 4 | un-choose 3, un-choose 2 | `[1]` | {0} | 1 |
| 5 | choose 3 | `[1, 3]` | {0, 2} | 1 |
| 6 | choose 2 → path full, **record** | `[1, 3, 2]` | {0, 1, 2} | 2 |
| 7 | un-choose 2, 3, 1 | `[]` | {} | 2 |
| 8 | choose 2 … (same pattern) | `[2]` | {1} | 2 |

The tree has 1 + 3 + 6 + 6 = **16** nodes and exactly **6** leaves — every leaf is an answer. The brute force examined 27 full sequences to find the same 6.
@@ .visual
{"array":[1,2,3],"caption":"nums = [1, 2, 3] — highlighted cells are currently used","steps":[
 {"hl":[0],"ptr":{"i":0},"note":"Slot 0: choose 1. Mark index 0 as used.","state":"path = [1]"},
 {"hl":[0,1],"ptr":{"i":1},"note":"Slot 1: index 0 is used, skip it. Choose 2.","state":"path = [1, 2]"},
 {"ok":[0,1,2],"ptr":{"i":2},"note":"Slot 2: only 3 is unused. Choose it — the path is full, so record a copy.","state":"path = [1, 2, 3]  → result has 1"},
 {"hl":[0,2],"ptr":{"i":2},"note":"Un-choose 3, un-choose 2. Back in slot 1, try the next unused element: 3.","state":"path = [1, 3]"},
 {"ok":[0,1,2],"ptr":{"i":1},"note":"Slot 2: only 2 is unused. Path full → record.","state":"path = [1, 3, 2]  → result has 2"},
 {"hl":[1],"ptr":{"i":1},"note":"Un-choose all the way back to slot 0 and try 2 first. The same pattern repeats for 2 and 3.","state":"path = [2]"},
 {"ok":[0,1,2],"note":"Done: 6 permutations, and no dead sequence was ever built.","state":"result = 6 permutations"}
]}
@@ .time
O(n · n!)
@@ .space
O(n)
@@ .complexity
**Counting the nodes of the decision tree.** At depth `d` there are `n · (n−1) · … · (n−d+1) = n!/(n−d)!` partial paths. Summing over all depths:

`n!/n! + n!/(n−1)! + … + n!/0! = n! · (1/0! + 1/1! + … + 1/n!) < e · n!`

So the tree has fewer than `e · n! ≈ 2.72 · n!` nodes.

- Each node runs a loop over `n` indices → **O(n · n!)** for all loops.
- Each of the `n!` leaves copies a path of length `n` → **O(n · n!)**.
- Total: **O(n · n!)**. For `n = 6`: about 6 · 720 · 2.72 ≈ 12k steps vs 6 · 46,656 ≈ 280k for the brute force.

**Why this can't be beaten:** the answer contains `n!` lists of `n` numbers each — just *writing* it takes `n · n!` steps. Any algorithm, however clever, is at least O(n · n!).

**Space:** `path`, `used`, and the recursion stack are each at most `n` deep → **O(n)** extra, not counting the `O(n · n!)` output.
@@ .bottleneck
- The cost is dominated by the **output size**; nothing can be done about `n!` growth — at `n = 12` there are 479 million permutations. That's why the constraint is `n ≤ 6`.
- If you only need to **iterate** permutations (not store them all), generate them one at a time (a callback or *next permutation*) to keep memory at O(n).
- With **duplicate** values, this produces repeated permutations; sort the input and skip a value equal to its unused left neighbour (LC 47).
@@ .edgeCases
**Single element** (`[1]`): one choose, path full → `[[1]]`.
**Two elements** (`[0, 1]`): `[[0,1], [1,0]]`.
**Negative numbers** (`[-1, 0, 2]`): values don't matter — we choose by **index**, so any distinct values work.
**Forgetting to copy the path**: appending `path` itself would store the same list 6 times, which ends up empty after all the un-choosing. Always append a snapshot.
**Forgetting to un-choose**: `used[i]` would stay true and later branches would miss elements — you'd get far fewer than `n!` results.
**Maximum size** (`n = 6`): 720 permutations; recursion depth is only 6.
@@ .code
```go
// permute builds permutations slot by slot, only choosing unused elements (choose → explore → un-choose).
func permute(nums []int) [][]int {
    n := len(nums)
    var result [][]int
    path := make([]int, 0, n)
    used := make([]bool, n)
    var backtrack func()
    backtrack = func() {
        if len(path) == n {
            result = append(result, append([]int(nil), path...)) // store a COPY
            return
        }
        for i := 0; i < n; i++ {
            if used[i] {
                continue // already placed in an earlier slot
            }
            used[i] = true // choose
            path = append(path, nums[i])
            backtrack()                // explore
            path = path[:len(path)-1] // un-choose
            used[i] = false
        }
    }
    backtrack()
    return result
}
```
```python
def permute(nums):
    n = len(nums)
    result, path = [], []
    used = [False] * n

    def backtrack():
        if len(path) == n:
            result.append(path[:])         # store a COPY
            return
        for i in range(n):
            if used[i]:
                continue                   # already placed in an earlier slot
            used[i] = True                 # choose
            path.append(nums[i])
            backtrack()                    # explore
            path.pop()                     # un-choose
            used[i] = False

    backtrack()
    return result
```
```java
import java.util.*;

class Solution {
    public List<List<Integer>> permute(int[] nums) {
        List<List<Integer>> result = new ArrayList<>();
        backtrack(nums, new boolean[nums.length], new ArrayList<>(), result);
        return result;
    }

    private void backtrack(int[] nums, boolean[] used, List<Integer> path, List<List<Integer>> result) {
        if (path.size() == nums.length) {
            result.add(new ArrayList<>(path));            // store a COPY
            return;
        }
        for (int i = 0; i < nums.length; i++) {
            if (used[i]) continue;                        // already placed earlier
            used[i] = true;                               // choose
            path.add(nums[i]);
            backtrack(nums, used, path, result);          // explore
            path.remove(path.size() - 1);                 // un-choose
            used[i] = false;
        }
    }
}
```
```cpp
#include <vector>
using namespace std;

class Solution {
    void backtrack(const vector<int>& nums, vector<bool>& used, vector<int>& path, vector<vector<int>>& result) {
        if (path.size() == nums.size()) {
            result.push_back(path);                       // store a COPY
            return;
        }
        for (size_t i = 0; i < nums.size(); ++i) {
            if (used[i]) continue;                        // already placed earlier
            used[i] = true;                               // choose
            path.push_back(nums[i]);
            backtrack(nums, used, path, result);          // explore
            path.pop_back();                              // un-choose
            used[i] = false;
        }
    }

public:
    vector<vector<int>> permute(vector<int>& nums) {
        vector<vector<int>> result;
        vector<bool> used(nums.size(), false);
        vector<int> path;
        backtrack(nums, used, path, result);
        return result;
    }
};
```

@@ harness
```python post
def show(perms):
    return ",".join("[" + ",".join(map(str, p)) + "]" for p in perms)

for nums in ([1, 2, 3], [0, 1], [1], [-1, 0, 2]):
    print(show(sorted(permute(list(nums)))))
big = sorted(permute([1, 2, 3, 4, 5, 6]))
print(len(big), len(set(map(tuple, big))), show([big[0]]), show([big[-1]]))
```
```go post
import (
    "fmt"
    "sort"
    "strings"
)

func show(perms [][]int) string {
    parts := make([]string, len(perms))
    for i, p := range perms {
        s := make([]string, len(p))
        for j, v := range p {
            s[j] = fmt.Sprint(v)
        }
        parts[i] = "[" + strings.Join(s, ",") + "]"
    }
    return strings.Join(parts, ",")
}

func sorted(perms [][]int) [][]int {
    sort.Slice(perms, func(a, b int) bool {
        for i := range perms[a] {
            if perms[a][i] != perms[b][i] {
                return perms[a][i] < perms[b][i]
            }
        }
        return false
    })
    return perms
}

func main() {
    for _, nums := range [][]int{{1, 2, 3}, {0, 1}, {1}, {-1, 0, 2}} {
        fmt.Println(show(sorted(permute(append([]int(nil), nums...)))))
    }
    big := sorted(permute([]int{1, 2, 3, 4, 5, 6}))
    distinct := map[string]bool{}
    for _, p := range big {
        distinct[fmt.Sprint(p)] = true
    }
    fmt.Println(len(big), len(distinct), show(big[:1]), show(big[len(big)-1:]))
}
```
```java post
import java.util.*;

public class Main {
    static String show(List<List<Integer>> perms) {
        StringBuilder sb = new StringBuilder();
        for (List<Integer> p : perms) {
            if (sb.length() > 0) sb.append(",");
            sb.append("[");
            for (int j = 0; j < p.size(); j++) sb.append(j > 0 ? "," : "").append(p.get(j));
            sb.append("]");
        }
        return sb.toString();
    }

    static List<List<Integer>> sorted(List<List<Integer>> perms) {
        perms.sort((a, b) -> {
            for (int i = 0; i < a.size(); i++) {
                int c = Integer.compare(a.get(i), b.get(i));
                if (c != 0) return c;
            }
            return 0;
        });
        return perms;
    }

    public static void main(String[] args) {
        int[][] tests = {{1, 2, 3}, {0, 1}, {1}, {-1, 0, 2}};
        for (int[] t : tests) System.out.println(show(sorted(new Solution().permute(t.clone()))));
        List<List<Integer>> big = sorted(new Solution().permute(new int[] {1, 2, 3, 4, 5, 6}));
        Set<List<Integer>> distinct = new HashSet<>(big);
        System.out.println(big.size() + " " + distinct.size() + " " + show(big.subList(0, 1)) + " " + show(big.subList(big.size() - 1, big.size())));
    }
}
```
```cpp post
#include <algorithm>
#include <iostream>
#include <set>
#include <string>

string show(const vector<vector<int>>& perms) {
    string out;
    for (size_t i = 0; i < perms.size(); ++i) {
        if (i) out += ",";
        out += "[";
        for (size_t j = 0; j < perms[i].size(); ++j) {
            if (j) out += ",";
            out += to_string(perms[i][j]);
        }
        out += "]";
    }
    return out;
}

int main() {
    vector<vector<int>> tests = {{1, 2, 3}, {0, 1}, {1}, {-1, 0, 2}};
    for (auto t : tests) {
        auto r = Solution().permute(t);
        sort(r.begin(), r.end());
        cout << show(r) << "\n";
    }
    vector<int> six = {1, 2, 3, 4, 5, 6};
    auto big = Solution().permute(six);
    sort(big.begin(), big.end());
    set<vector<int>> distinct(big.begin(), big.end());
    cout << big.size() << " " << distinct.size() << " " << show({big.front()}) << " " << show({big.back()}) << "\n";
}
```

@@ expected
[1,2,3],[1,3,2],[2,1,3],[2,3,1],[3,1,2],[3,2,1]
[0,1],[1,0]
[1]
[-1,0,2],[-1,2,0],[0,-1,2],[0,2,-1],[2,-1,0],[2,0,-1]
720 720 [1,2,3,4,5,6] [6,5,4,3,2,1]
