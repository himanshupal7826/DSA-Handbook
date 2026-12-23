@@ meta
id: longest-substring-without-repeating-characters
title: Longest Substring Without Repeating Characters
leetcode: 3
difficulty: Medium
pattern: 18-distinct-character-window
related: 15-longest-window, 14-variable-window, 02-hashmap-lookup

@@ statement
Given a string `s`, return the **length** of the longest **substring** in which no character appears more than once.

A substring is a **contiguous** piece of the string: in `"pwwkew"`, `"wke"` is a substring, but `"pwke"` is not (it skips a character).

@@ examples
**Example 1**
```text
Input:  s = "abcabcbb"
Output: 3
Why:    "abc" — every longer stretch repeats a letter
```

**Example 2**
```text
Input:  s = "bbbbb"
Output: 1
Why:    "b"
```

**Example 3**
```text
Input:  s = "pwwkew"
Output: 3
Why:    "wke". ("pwke" is longer but is not contiguous.)
```

@@ constraints
- `0 <= s.length <= 5 * 10^4`
- `s` consists of English letters, digits, symbols and spaces (ASCII).

@@ recognition
This is a **Distinct Character Window** problem — a *longest* variable-size sliding window whose rule is "**every character in the window is distinct**".

The key property: if a stretch has no repeats, **every smaller stretch inside it has no repeats either**. So when the window breaks the rule (a duplicate arrives on the right), we never need to restart — we just move the left edge forward past the old copy of that character. Both edges only move right, which is what makes a single pass possible.

@@ signals
- "Longest **substring** / contiguous stretch" — a window.
- "**without repeating** characters", "all **unique** / **distinct**" — the window rule is about a set of characters.
- `n` up to `5·10^4`: O(n²) is ~1.25·10⁹ worst case, so O(n) is expected.
- The rule is **monotone**: shrinking a valid window keeps it valid.

@@ recognize
Ask yourself: **"Am I looking for the longest (or shortest) contiguous stretch, and if a stretch is valid, is every stretch inside it also valid?"** If yes, it's a sliding window: grow the right edge, and when the rule breaks, move the left edge just far enough to fix it. Remembering *where* each character was last seen lets the left edge jump instead of crawl.

Disguised look-alikes:
- *Longest Substring with At Most K Distinct Characters* (LeetCode 340) — rule becomes "≤ k different characters"; keep counts instead of last positions.
- *Fruit Into Baskets* (LeetCode 904) — the same problem with k = 2, dressed up as fruit trees.
- *Maximum Erasure Value* (LeetCode 1695) — longest window of distinct **numbers**, maximising the sum instead of the length.

@@ interview
**You (clarify):** "Substring means contiguous, right? What characters can appear — ASCII? Is the empty string possible?" — *Contiguous, ASCII, and yes, empty returns 0.*

**You (brute force first):** "Check every substring `s[i..j]` for repeated characters with a set, keep the longest clean one. There are O(n²) substrings and each check is O(n) → O(n³)."

**You (first fix):** "For a fixed start, once a substring has a repeat, every longer one from that start does too. So I can grow from each start with a set and stop at the first repeat: O(n²)."

**You (find the bottleneck):** "When I restart at `i + 1`, I re-add characters I already know are distinct. The clean stretch `s[i+1 .. j−1]` is still clean — I shouldn't rebuild it."

**You (the idea):** "Keep one window `[left, right]`. Move `right` forward one character at a time. I store the last index where each character appeared. If the new character was last seen **inside** the window, jump `left` to one past that index. The window is always duplicate-free, and I record its length after every step."

**Interviewer:** "Why `max(left, last + 1)`?"

**You:** "Because the last occurrence might be **before** the window. In `"abba"`, when the second `a` arrives, `left` is already 2 (past the first `a` at 0). Jumping to `0 + 1 = 1` would move left **backward** and bring the two `b`s back into the window. The left edge must never move backward."

**You (complexity):** "Each index is visited once by `right`, and `left` only jumps forward → O(n) time. The last-seen table is O(1) for a fixed alphabet (128), O(min(n, alphabet)) in general."

**You (test):** "`"pwwkew"`: window grows to `"pw"` (2), second `w` jumps left to 2, then `"wke"` (3), last `w` jumps left to 3 → `"kew"` (3). Answer 3. ✓"

@@ approach brute
@@ .title
Check every substring
@@ .summary
All s[i..j]; test each for repeats
@@ .goal
Find the longest piece of the string with no repeated character. First, make sure we can get the right answer by checking every candidate.
@@ .intuition
A substring is fixed by its start `i` and end `j`. So list every `(i, j)`, and for each one ask the simple question: *"Does this piece contain any character twice?"*

To answer that, walk through the piece and drop each character into a **set**. If a character is already in the set, the piece has a repeat. If you reach the end without that happening, it's clean — compare its length to the best so far.
@@ .steps
Set `best = 0`.
Loop `i` from `0` to `n − 1` (start) and `j` from `i` to `n − 1` (end).
Check whether `s[i..j]` has all distinct characters: walk it with an empty set, failing on the first character already in the set.
If it is all distinct, set `best = max(best, j − i + 1)`.
Return `best` (0 for an empty string).
@@ .whyWorks
Every substring is some `s[i..j]`, and the two loops visit every one of them. The set-based check is exactly the definition of "no repeated characters". So the maximum we record is the maximum over all clean substrings — the answer.
@@ .dryRun
`s = "abba"`

| i | j | substring | all distinct? | best |
|---|---|---|---|---|
| 0 | 0 | `a` | ✅ | 1 |
| 0 | 1 | `ab` | ✅ | **2** |
| 0 | 2 | `abb` | ❌ (`b` twice) | 2 |
| 0 | 3 | `abba` | ❌ | 2 |
| 1 | 1 | `b` | ✅ | 2 |
| 1 | 2 | `bb` | ❌ | 2 |
| 1 | 3 | `bba` | ❌ | 2 |
| 2 | 2 | `b` | ✅ | 2 |
| 2 | 3 | `ba` | ✅ | 2 |
| 3 | 3 | `a` | ✅ | 2 |

Answer **2**. Rows `(0, 3)` and `(1, 3)` are pointless: we already knew `abb` and `bb` had a repeat, and adding characters can't remove it.
@@ .visual
{"array":["a","b","b","a"],"caption":"s = \"abba\"","steps":[
 {"hl":[0,1],"ptr":{"i":0,"j":1},"note":"\"ab\": build a set {a, b} — no repeat. Length 2.","state":"best = 2"},
 {"hl":[0,1,2],"ptr":{"i":0,"j":2},"note":"\"abb\": rebuild the set from scratch → 'b' seen twice. Not clean.","state":"best = 2"},
 {"hl":[0,1,2,3],"ptr":{"i":0,"j":3},"note":"\"abba\": rebuild again → repeat. We already knew: it contains \"abb\".","state":"best = 2"},
 {"hl":[1,2],"dim":[0],"ptr":{"i":1,"j":2},"note":"Start i = 1: \"b\" is clean, \"bb\" is not, \"bba\" is not.","state":"best = 2"},
 {"hl":[2,3],"dim":[0,1],"ptr":{"i":2,"j":3},"note":"Start i = 2: \"ba\" is clean, length 2 — ties the best.","state":"best = 2"},
 {"ok":[0,1],"note":"All 10 substrings checked, each from scratch. Answer 2.","state":"answer = 2"}
]}
@@ .time
O(n³)
@@ .space
O(min(n, m))
@@ .complexity
There are `n(n + 1) / 2` substrings → **O(n²)**. Checking one of length `L` walks up to `L` characters, and the average length is about `n / 3` → **O(n³)** in total.

The set holds at most `min(L, m)` characters, where `m` is the alphabet size (128 for ASCII) → **O(min(n, m))** space.
@@ .bottleneck
For `n = 5·10⁴`, `n³ / 6` is about **2·10¹³** character checks — hopeless.

Two kinds of waste:
1. Once `s[i..j]` has a repeat, **every longer** `s[i..j']` has it too — yet we keep checking them.
2. Each check rebuilds the set from scratch, although `s[i..j]` is just `s[i..j−1]` plus one character.
@@ .improve
For each start `i`, **grow** the substring one character at a time with one set, and **stop at the first repeat**. That fixes both kinds of waste for a fixed start.
@@ .code
```go
// lengthOfLongestSubstring checks every substring for repeated characters.
func lengthOfLongestSubstring(s string) int {
    n, best := len(s), 0
    for i := 0; i < n; i++ {
        for j := i; j < n; j++ {
            if allUnique(s, i, j) && j-i+1 > best {
                best = j - i + 1
            }
        }
    }
    return best
}

// allUnique reports whether s[i..j] has no repeated character.
func allUnique(s string, i, j int) bool {
    seen := map[byte]bool{}
    for t := i; t <= j; t++ {
        if seen[s[t]] {
            return false
        }
        seen[s[t]] = true
    }
    return true
}
```
```python
def lengthOfLongestSubstring(s):
    n, best = len(s), 0
    for i in range(n):
        for j in range(i, n):
            seen, clean = set(), True
            for t in range(i, j + 1):      # rebuild the set for every substring
                if s[t] in seen:
                    clean = False
                    break
                seen.add(s[t])
            if clean:
                best = max(best, j - i + 1)
    return best
```
```java
import java.util.*;

class Solution {
    public int lengthOfLongestSubstring(String s) {
        int n = s.length(), best = 0;
        for (int i = 0; i < n; i++) {
            for (int j = i; j < n; j++) {
                if (allUnique(s, i, j)) best = Math.max(best, j - i + 1);
            }
        }
        return best;
    }

    private boolean allUnique(String s, int i, int j) {   // is s[i..j] repeat-free?
        Set<Character> seen = new HashSet<>();
        for (int t = i; t <= j; t++) {
            if (!seen.add(s.charAt(t))) return false;      // add() is false if already there
        }
        return true;
    }
}
```
```cpp
#include <algorithm>
#include <string>
#include <unordered_set>
using namespace std;

class Solution {
public:
    int lengthOfLongestSubstring(string s) {
        int n = s.size(), best = 0;
        for (int i = 0; i < n; ++i)
            for (int j = i; j < n; ++j)
                if (allUnique(s, i, j)) best = max(best, j - i + 1);
        return best;
    }

private:
    bool allUnique(const string& s, int i, int j) {        // is s[i..j] repeat-free?
        unordered_set<char> seen;
        for (int t = i; t <= j; ++t) {
            if (!seen.insert(s[t]).second) return false;    // already present
        }
        return true;
    }
};
```

@@ approach better
@@ .title
Grow from each start, stop at the first repeat
@@ .summary
Per start: extend with a set until repeat
@@ .goal
For each start, find its longest clean substring with **one** growing set, and stop as soon as a repeat appears.
@@ .intuition
**What was wasteful?** Brute force rebuilt the set for every substring and kept checking long substrings that obviously contain a repeat.

**The fix:** fix the start `i` and grow to the right with a single set. Each new character is one set lookup:
- Not in the set → add it, the clean stretch got one longer.
- Already in the set → **stop**. Every longer substring from this start contains the same repeat, so none of them can be clean.

The longest clean stretch from start `i` is `s[i..j−1]`, where `j` is where we stopped.
@@ .steps
Set `best = 0`.
For each start `i` from `0` to `n − 1`: create an empty set `seen` and set `j = i`.
While `j < n` and `s[j]` is not in `seen`: add `s[j]` to `seen` and increase `j`.
Now `s[i..j−1]` is the longest clean substring starting at `i`: set `best = max(best, j − i)`.
Return `best`.
@@ .whyWorks
"No repeats" is **monotone**: if `s[i..j]` contains a repeat, so does every `s[i..j']` with `j' > j`, because it contains `s[i..j]`. So for a fixed start, the clean substrings are exactly `s[i..i]`, `s[i..i+1]`, …, up to the first repeat — and we measure the longest of them. Taking the maximum over every start gives the answer.
@@ .dryRun
`s = "pwwkew"`

| i | grows through | stops at j | why it stops | length j − i | best |
|---|---|---|---|---|---|
| 0 | `p`, `w` | 2 | `w` already in {p, w} | 2 | 2 |
| 1 | `w` | 2 | `w` already in {w} | 1 | 2 |
| 2 | `w`, `k`, `e` | 5 | `w` already in {w, k, e} | **3** | **3** |
| 3 | `k`, `e`, `w` | 6 | end of string | 3 | 3 |
| 4 | `e`, `w` | 6 | end of string | 2 | 3 |
| 5 | `w` | 6 | end of string | 1 | 3 |

Answer **3**. But look at `i = 3`: it re-added `k` and `e`, which `i = 2` had already shown to be clean.
@@ .visual
{"array":["p","w","w","k","e","w"],"caption":"s = \"pwwkew\"","steps":[
 {"hl":[0,1],"ptr":{"i":0,"j":2},"note":"Start 0: add p, w. s[2] = 'w' is already in the set → stop. Clean length 2.","state":"seen = {p, w}, best = 2"},
 {"hl":[1],"dim":[0],"ptr":{"i":1,"j":2},"note":"Start 1: add w. s[2] = 'w' again → stop. Length 1.","state":"seen = {w}, best = 2"},
 {"hl":[2,3,4],"dim":[0,1],"ptr":{"i":2,"j":5},"note":"Start 2: add w, k, e. s[5] = 'w' is in the set → stop. Length 3 — new best.","state":"seen = {w, k, e}, best = 3"},
 {"hl":[3,4,5],"dim":[0,1,2],"ptr":{"i":3},"note":"Start 3: rebuild from scratch: k, e, w → end of string. Length 3. (k and e were already known to be clean!)","state":"seen = {k, e, w}, best = 3"},
 {"ok":[2,3,4],"dim":[0,1],"note":"Starts 4 and 5 give 2 and 1. Answer 3.","state":"answer = 3"}
]}
@@ .time
O(n²)
@@ .space
O(min(n, m))
@@ .complexity
For each of the `n` starts, the inner loop runs until the first repeat — at most `n − i` steps → **O(n²)** in the worst case (a string with all distinct characters).

A finer bound: a clean stretch can't be longer than the alphabet size `m`, so the inner loop stops within `m + 1` steps → **O(n · min(n, m))**. For ASCII (`m = 128`) and `n = 5·10⁴` that's still up to ~6.4·10⁶ steps, and for a large alphabet (Unicode) it's truly quadratic.

The set holds at most `min(n, m)` characters → **O(min(n, m))** space.
@@ .tradeoffs
- Big jump from O(n³), with the same memory.
- Still **restarts from scratch** at every `i`: the work done for start `i` is thrown away, even though most of it is still valid for start `i + 1`.
- Its speed depends on the alphabet size; with large alphabets it degrades to O(n²).
@@ .bottleneck
When start `i` stops at a repeat at `j`, the stretch `s[i+1 .. j−1]` is **still clean** — we just proved it. Yet start `i + 1` rebuilds it character by character. Worse, every start from `i + 1` up to the **old copy** of `s[j]` will hit the same repeat at `j` again — those starts can't do better than what we've seen.
@@ .improve
Keep **one** window `[left, right]` and never restart. Move `right` forward. When `s[right]` is already inside the window, move `left` to **one past its previous position** — skipping all the starts that would hit the same repeat. To do that jump in O(1), remember the **last index** where each character was seen.
@@ .code
```go
// lengthOfLongestSubstring grows from each start until the first repeat.
func lengthOfLongestSubstring(s string) int {
    n, best := len(s), 0
    for i := 0; i < n; i++ {
        seen := map[byte]bool{}
        j := i
        for j < n && !seen[s[j]] { // stop at the first repeat
            seen[s[j]] = true
            j++
        }
        if j-i > best { // s[i..j-1] is the longest clean stretch from i
            best = j - i
        }
    }
    return best
}
```
```python
def lengthOfLongestSubstring(s):
    n, best = len(s), 0
    for i in range(n):
        seen, j = set(), i
        while j < n and s[j] not in seen:  # stop at the first repeat
            seen.add(s[j])
            j += 1
        best = max(best, j - i)            # s[i..j-1] is clean
    return best
```
```java
import java.util.*;

class Solution {
    public int lengthOfLongestSubstring(String s) {
        int n = s.length(), best = 0;
        for (int i = 0; i < n; i++) {
            Set<Character> seen = new HashSet<>();
            int j = i;
            while (j < n && seen.add(s.charAt(j))) j++;   // add() is false at the first repeat
            best = Math.max(best, j - i);                  // s[i..j-1] is clean
        }
        return best;
    }
}
```
```cpp
#include <algorithm>
#include <string>
#include <unordered_set>
using namespace std;

class Solution {
public:
    int lengthOfLongestSubstring(string s) {
        int n = s.size(), best = 0;
        for (int i = 0; i < n; ++i) {
            unordered_set<char> seen;
            int j = i;
            while (j < n && seen.insert(s[j]).second) ++j;   // stops at the first repeat
            best = max(best, j - i);                          // s[i..j-1] is clean
        }
        return best;
    }
};
```

@@ approach optimal
@@ .title
Sliding window with last-seen index
@@ .summary
One window; left jumps past the old copy
@@ .goal
Use **one** window that only ever moves forward. Each character should enter the window once, and the left edge should **jump** straight to the right place when a repeat appears.
@@ .insight
When `s[right]` repeats a character inside the window, **no** window that still contains the old copy can be clean. So the left edge can jump directly to `lastSeen[s[right]] + 1` — but never backward: `left = max(left, lastSeen[c] + 1)`.
@@ .intuition
Picture a caterpillar crawling along the string. Its **head** (`right`) moves forward one letter at a time. Its body (`left .. right`) must never contain the same letter twice.

When the head lands on a letter that's already in the body, the tail must move past the **old copy** of that letter — anything that still includes the old copy is broken. Instead of shuffling the tail forward one letter at a time, we remember the **last position** of every letter, so the tail can jump there in one step.

**One trap:** the remembered position might be **behind** the tail already (that letter left the body earlier). Then it's not a problem at all, and jumping there would move the tail backward. In `"abba"`: when the second `a` arrives, the tail is at index 2 and the old `a` is at 0 — outside the body. Jumping to 1 would re-include `"bb"`. So the tail moves to `max(left, last + 1)`: forward or not at all.

After every step, the body is clean; its length `right − left + 1` is a candidate answer.
@@ .steps
Create a table `last` mapping each character to the index where it was last seen (initially "never", `−1`).
Set `left = 0`, `best = 0`.
For `right` from `0` to `n − 1`, let `c = s[right]`.
If `last[c] >= left` (the old copy is inside the window), set `left = last[c] + 1`.
Set `last[c] = right`.
Set `best = max(best, right − left + 1)`.
Return `best`.
@@ .whyWorks
**Invariant:** after processing `right`, the window `s[left..right]` has no repeated characters, and **no** clean substring ending at `right` starts before `left`.

- Clean: before adding `c`, the window was clean. If `c`'s last copy is inside it (at `p = last[c] >= left`), moving `left` to `p + 1` removes exactly that copy, and every other character still appears once. If the last copy is before `left`, `c` is new to the window.
- Can't start earlier: any substring ending at `right` that starts at or before `p` contains both copies of `c`. And any start before the old `left` was already ruled out for an earlier `right'`, and adding characters can't fix a repeat.

So for every `right`, `right − left + 1` is the **longest** clean substring ending at `right`. The answer ends somewhere, so taking the max over all `right` finds it.

**Never backward:** `left` only changes when `last[c] >= left`, and then it becomes `last[c] + 1 > left`. So `left` never decreases.
@@ .dryRun
`s = "pwwkew"`

| right | c | last[c] before | inside window? | left | window | length | best |
|---|---|---|---|---|---|---|---|
| 0 | p | −1 | no | 0 | `p` | 1 | 1 |
| 1 | w | −1 | no | 0 | `pw` | 2 | 2 |
| 2 | w | 1 | **yes** (1 ≥ 0) | **2** | `w` | 1 | 2 |
| 3 | k | −1 | no | 2 | `wk` | 2 | 2 |
| 4 | e | −1 | no | 2 | `wke` | **3** | **3** |
| 5 | w | 2 | **yes** (2 ≥ 2) | **3** | `kew` | 3 | 3 |

Answer **3**.

`s = "abba"` — the "never move backward" case:

| right | c | last[c] before | inside window? | left | window | length | best |
|---|---|---|---|---|---|---|---|
| 0 | a | −1 | no | 0 | `a` | 1 | 1 |
| 1 | b | −1 | no | 0 | `ab` | 2 | 2 |
| 2 | b | 1 | yes (1 ≥ 0) | 2 | `b` | 1 | 2 |
| 3 | a | 0 | **no** (0 < 2) | **2** (stays) | `ba` | 2 | 2 |

Answer **2**. A naive `left = last[c] + 1` would set `left = 1` at the last step, giving the window `"bba"` — wrong.
@@ .visual
{"array":["p","w","w","k","e","w"],"caption":"s = \"pwwkew\"","steps":[
 {"hl":[0,1],"ptr":{"L":0,"R":1},"note":"Grow: 'p' then 'w' are new. Window \"pw\", length 2.","state":"last = {p:0, w:1}, best = 2"},
 {"hl":[2],"dim":[0,1],"ptr":{"L":2,"R":2},"note":"'w' again — last seen at 1, inside the window. Jump left to 1 + 1 = 2. Window \"w\".","state":"last = {p:0, w:2}, best = 2"},
 {"hl":[2,3],"dim":[0,1],"ptr":{"L":2,"R":3},"note":"'k' is new. Window \"wk\", length 2.","state":"last = {p:0, w:2, k:3}, best = 2"},
 {"hl":[2,3,4],"dim":[0,1],"ptr":{"L":2,"R":4},"note":"'e' is new. Window \"wke\", length 3 — new best.","state":"last = {p:0, w:2, k:3, e:4}, best = 3"},
 {"hl":[3,4,5],"dim":[0,1,2],"ptr":{"L":3,"R":5},"note":"'w' again — last seen at 2, inside the window (2 ≥ 2). Jump left to 3. Window \"kew\", length 3.","state":"last = {p:0, w:5, k:3, e:4}, best = 3"},
 {"ok":[2,3,4],"dim":[0,1],"note":"right visited each index once; left only jumped forward. Answer 3.","state":"answer = 3"}
]}
@@ .time
O(n)
@@ .space
O(min(n, m))
@@ .complexity
- `right` moves from `0` to `n − 1`: **n** iterations.
- Each iteration does O(1) work: one table read, at most one jump of `left`, one table write, one max.
- `left` never moves backward and never needs a loop — it jumps directly.

Total **O(n)** time. The `last` table has one entry per distinct character: **O(min(n, m))**, which is a fixed 128 entries for ASCII — effectively O(1).

For `n = 5·10⁴`: 5·10⁴ steps, regardless of the alphabet.
@@ .bottleneck
- Already optimal: every character must be read at least once.
- The fixed-size array relies on a small, known alphabet (ASCII). For arbitrary Unicode, use a hash map instead — same O(n) average time.
- This "jump" trick works because the rule is about **one** repeated character. For rules like "at most `k` distinct", you can't jump directly; keep counts and shrink `left` step by step (still O(n) amortized).
@@ .edgeCases
**Empty string** (`""` → 0): the loop never runs; `best` stays 0.
**Single space** (`" "` → 1): spaces are ordinary characters.
**All the same** (`"bbbbb"` → 1): every step jumps `left` to `right`.
**Old copy outside the window** (`"abba"` → 2): the `last[c] >= left` check stops `left` from moving backward.
**Repeat that isn't adjacent** (`"dvdf"` → 3): at the second `d`, left jumps from 0 to 1, keeping `"vd"`, then `"vdf"`.
**Answer at the very end** (`"tmmzuxt"` → 5, `"mzuxt"`): `best` is updated after every step, not only when a repeat is found.
@@ .code
```go
// lengthOfLongestSubstring keeps a repeat-free window; left jumps past old copies.
func lengthOfLongestSubstring(s string) int {
    var last [128]int // ASCII: last index of each character, -1 = never seen
    for i := range last {
        last[i] = -1
    }
    left, best := 0, 0
    for right := 0; right < len(s); right++ {
        c := s[right]
        if last[c] >= left { // old copy is inside the window
            left = last[c] + 1 // jump past it (never backward)
        }
        last[c] = right
        if right-left+1 > best {
            best = right - left + 1
        }
    }
    return best
}
```
```python
def lengthOfLongestSubstring(s):
    last = {}                              # char -> last index seen
    left = best = 0
    for right, c in enumerate(s):
        if last.get(c, -1) >= left:        # old copy is inside the window
            left = last[c] + 1             # jump past it (never backward)
        last[c] = right
        best = max(best, right - left + 1)
    return best
```
```java
import java.util.*;

class Solution {
    public int lengthOfLongestSubstring(String s) {
        int[] last = new int[128];                 // ASCII: last index of each char
        Arrays.fill(last, -1);                     // -1 = never seen
        int left = 0, best = 0;
        for (int right = 0; right < s.length(); right++) {
            char c = s.charAt(right);
            if (last[c] >= left) left = last[c] + 1;   // old copy inside: jump past it
            last[c] = right;
            best = Math.max(best, right - left + 1);
        }
        return best;
    }
}
```
```cpp
#include <algorithm>
#include <string>
#include <vector>
using namespace std;

class Solution {
public:
    int lengthOfLongestSubstring(string s) {
        vector<int> last(128, -1);                 // ASCII: last index, -1 = never seen
        int left = 0, best = 0;
        for (int right = 0; right < (int)s.size(); ++right) {
            unsigned char c = s[right];
            if (last[c] >= left) left = last[c] + 1;   // old copy inside: jump past it
            last[c] = right;
            best = max(best, right - left + 1);
        }
        return best;
    }
};
```

@@ harness
```python post
tests = ["abcabcbb", "bbbbb", "pwwkew", "", " ", "abba", "dvdf", "tmmzuxt"]
for s in tests:
    print(lengthOfLongestSubstring(s))
```
```go post
import "fmt"

func main() {
    tests := []string{"abcabcbb", "bbbbb", "pwwkew", "", " ", "abba", "dvdf", "tmmzuxt"}
    for _, s := range tests {
        fmt.Println(lengthOfLongestSubstring(s))
    }
}
```
```java post
public class Main {
    public static void main(String[] args) {
        String[] tests = {"abcabcbb", "bbbbb", "pwwkew", "", " ", "abba", "dvdf", "tmmzuxt"};
        for (String s : tests) {
            System.out.println(new Solution().lengthOfLongestSubstring(s));
        }
    }
}
```
```cpp post
#include <iostream>
#include <vector>

int main() {
    vector<string> tests = {"abcabcbb", "bbbbb", "pwwkew", "", " ", "abba", "dvdf", "tmmzuxt"};
    for (auto& s : tests) {
        cout << Solution().lengthOfLongestSubstring(s) << "\n";
    }
}
```

@@ expected
3
1
3
0
1
2
3
5
