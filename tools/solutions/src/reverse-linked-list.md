@@ meta
id: reverse-linked-list
title: Reverse Linked List
leetcode: 206
difficulty: Easy
pattern: 48-reverse-linked-list
related: 51-dummy-node, 52-k-group-reversal, 08-fast-slow-pointer

@@ statement
You are given the `head` of a singly linked list. Reverse the list and return the **new head**.

"Singly linked" means each node only knows the node **after** it (`next`). There is no `prev` pointer and no index — the only way to reach the 5th node is to start at the head and follow `next` four times.

@@ examples
**Example 1**
```text
Input:  1 → 2 → 3 → 4 → 5 → ∅
Output: 5 → 4 → 3 → 2 → 1 → ∅
```

**Example 2**
```text
Input:  1 → 2 → ∅
Output: 2 → 1 → ∅
```

**Example 3**
```text
Input:  ∅          (empty list, head = null)
Output: ∅
```

@@ constraints
- The number of nodes is in the range `[0, 5000]`.
- `-5000 <= Node.val <= 5000`
- Follow-up: can you reverse the list both iteratively and recursively?

@@ recognition
This is the **Reverse Linked List** pattern in its purest form. Reversing a list is not about moving values around — it's about **turning every `next` arrow around** so it points to the node that used to come *before* it.

The difficulty is that a singly linked list can only be walked forward. The moment you flip a node's arrow backward, you lose your only way to reach the rest of the list — unless you saved it first. The `prev / curr / next` three-pointer dance is exactly the bookkeeping that makes the flip safe, and it's a building block for many harder problems.

@@ signals
- "Reverse the list" / "reverse a portion of the list" / "reverse every k nodes".
- "In place", "O(1) extra memory", "without allocating a new list".
- A **palindrome** check or a "fold/reorder the list" task (they reverse the second half).
- Anything that needs to walk a singly linked list **backwards**.

@@ recognize
Ask yourself: **"Would this be easy if the arrows pointed the other way?"** If yes, you probably need to reverse all or part of the list — with `prev`, `curr` and a saved `next`, in O(1) extra space.

The same move appears in disguise:
- *Reverse Linked List II* — reverse only positions `left…right`; same dance, plus a dummy node to reconnect the ends.
- *Palindrome Linked List* — find the middle with fast/slow pointers, reverse the second half, compare.
- *Reverse Nodes in k-Group* — run the same loop on chunks of `k` nodes and stitch the chunks together.
- *Reorder List* — split, reverse the second half, then interleave.

@@ interview
**You (clarify):** "Can the list be empty? Should I reverse the actual node links, or is swapping values acceptable?" — *It can be empty. Reverse the links; assume nodes may carry other data we shouldn't shuffle.*

**You (brute force first):** "The easiest correct thing: walk the list and copy every value into an array, then walk it again writing the values back from the end of the array. That's O(n) time and O(n) extra space — and it swaps values, not links, which you just said isn't ideal."

**You (find the bottleneck):** "The array exists only because I can't walk backwards. But I don't need to walk backwards — I only need each node's arrow to point at the node *before* it. When I'm standing on a node, I just came from that node. So I can remember it in one variable."

**You (the idea):** "I keep `prev` (the reversed part so far) and `curr` (the node I'm on). For each node: save `next = curr.next`, flip `curr.next = prev`, then step forward: `prev = curr`, `curr = next`. When `curr` is null, `prev` is the new head."

**Interviewer:** "Why save `next` first?"

**You:** "Because flipping `curr.next` overwrites my only link to the rest of the list. If I flip first, the tail is unreachable."

**Interviewer:** "Can you do it recursively?" — **You:** "Yes: reverse everything after head, then set `head.next.next = head` and `head.next = null`. It's elegant, but it uses O(n) call-stack space — the same space as my array — and can overflow on very long lists. The iterative version is O(1) space."

**You (complexity):** "One pass, constant work per node → O(n) time. Three pointer variables → O(1) extra space."

**You (test):** "`1 → 2 → 3`: flip 1 → ∅ (prev = 1), flip 2 → 1 (prev = 2), flip 3 → 2 (prev = 3), curr is null → return 3: `3 → 2 → 1 → ∅`. ✓ Empty list: the loop never runs, return prev = null. ✓"

@@ approach brute
@@ .title
Copy values out, write them back reversed
@@ .summary
Copy values to array; write back reversed
@@ .goal
Get the list reversed correctly before worrying about memory. The only real obstacle is that a singly linked list can't be walked **backwards** — so let's move the data somewhere that can.
@@ .intuition
An array lets you read from either end. A linked list doesn't. So:

1. Walk the list once and write every value into an array: `[1, 2, 3]`.
2. Walk the list a second time from the head, and fill each node with values read from the **end** of the array (the array is used like a stack: last in, first out).

The nodes never move. Only the numbers inside them change. Node 1 ends up holding `3`, node 3 ends up holding `1`, and the list *reads* as reversed.
@@ .steps
Create an empty array `vals`.
Walk the list from `head`; append each node's value to `vals`.
Set `i = len(vals) − 1` (the last value).
Walk the list from `head` again; for each node, set `node.val = vals[i]` and do `i −= 1`.
Return the original `head` — it now holds the last value.
@@ .whyWorks
The first pass stores the values in order: `vals[j]` is the value of the `j`-th node. The second pass visits node `j` at the same moment `i = n − 1 − j`, so node `j` receives `vals[n − 1 − j]` — the value of the node mirrored around the middle. That is exactly what a reversed list contains at position `j`.
@@ .dryRun
List: `1 → 2 → 3 → ∅`

**Pass 1 — copy out:**

| node | vals after |
|---|---|
| 1 | `[1]` |
| 2 | `[1, 2]` |
| 3 | `[1, 2, 3]` |

**Pass 2 — write back from the end:**

| node position j | i | write `vals[i]` | list after |
|---|---|---|---|
| 0 | 2 | 3 | `3 → 2 → 3` |
| 1 | 1 | 2 | `3 → 2 → 3` |
| 2 | 0 | 1 | `3 → 2 → 1` |

Return the same `head` node, which now reads `3 → 2 → 1 → ∅`.
@@ .visual
{"array":[1,2,3],"caption":"list 1 → 2 → 3 (cells = nodes, left to right)","steps":[
 {"hl":[0,1,2],"note":"Pass 1: walk the list and copy every value into an array.","state":"vals = [1, 2, 3]"},
 {"array":[3,2,3],"hl":[0],"ptr":{"node":0},"note":"Pass 2: node 0 gets vals[2] = 3 (read the array from the end, like a stack).","state":"i = 2 → 1"},
 {"array":[3,2,3],"hl":[1],"ptr":{"node":1},"note":"Node 1 gets vals[1] = 2 — it was already 2.","state":"i = 1 → 0"},
 {"array":[3,2,1],"hl":[2],"ptr":{"node":2},"note":"Node 2 gets vals[0] = 1.","state":"i = 0 → −1"},
 {"array":[3,2,1],"ok":[0,1,2],"note":"The list reads 3 → 2 → 1. But no arrow was flipped — we needed an n-sized array to do it.","state":"extra memory: n values"}
]}
@@ .time
O(n)
@@ .space
O(n)
@@ .complexity
- Pass 1 visits each of the `n` nodes once → **O(n)**.
- Pass 2 visits each node once more → **O(n)**.
- Total `2n` steps → **O(n)** time.

The array holds all `n` values → **O(n)** extra space. For the maximum `n = 5000` that's 5000 extra integers — harmless here, but it scales with the input.
@@ .bottleneck
- **O(n) extra memory** just to reverse a structure we already own. In real systems (kernel lists, caches) the list might be huge.
- It **swaps values, not nodes**. If nodes carry other data (a cache entry's key, a pointer someone else holds), shuffling values corrupts that data. Most interviewers will ask you to reverse the **links**.
- It needs **two passes**.

Why did we need the array at all? Only because we "can't walk backwards". But reversing doesn't require walking backwards — it requires each node to point at the node that was **before** it. And when we're standing on a node, we *just came from* that previous node.
@@ .improve
Keep the previous node in a variable instead of keeping all nodes in an array. Walk forward once; at each node, flip its `next` arrow to point at `prev` — after first saving the old `next` so the rest of the list isn't lost. That needs only three pointers: **O(1) space**.
@@ .code
```go
// Definition for singly-linked list (provided by the judge):
// type ListNode struct { Val int; Next *ListNode }

// reverseList copies the values out, then writes them back in reverse order.
func reverseList(head *ListNode) *ListNode {
    vals := []int{}
    for node := head; node != nil; node = node.Next {
        vals = append(vals, node.Val)
    }
    i := len(vals) - 1 // read the array from the end, like a stack
    for node := head; node != nil; node = node.Next {
        node.Val = vals[i]
        i--
    }
    return head // same first node, now holding the last value
}
```
```python
# Definition for singly-linked list (provided by the judge):
# class ListNode:
#     def __init__(self, val=0, next=None): self.val = val; self.next = next

def reverseList(head):
    vals = []
    node = head
    while node:
        vals.append(node.val)
        node = node.next

    i = len(vals) - 1                      # read the array from the end, like a stack
    node = head
    while node:
        node.val = vals[i]
        i -= 1
        node = node.next
    return head                            # same first node, now holding the last value
```
```java
// Definition for singly-linked list (provided by the judge):
// class ListNode { int val; ListNode next; }
import java.util.*;

class Solution {
    public ListNode reverseList(ListNode head) {
        List<Integer> vals = new ArrayList<>();
        for (ListNode node = head; node != null; node = node.next) vals.add(node.val);

        int i = vals.size() - 1;                  // read the list from the end, like a stack
        for (ListNode node = head; node != null; node = node.next) node.val = vals.get(i--);
        return head;                              // same first node, now holding the last value
    }
}
```
```cpp
// Definition for singly-linked list (provided by the judge):
// struct ListNode { int val; ListNode *next; };
#include <vector>
using namespace std;

class Solution {
public:
    ListNode* reverseList(ListNode* head) {
        vector<int> vals;
        for (ListNode* node = head; node; node = node->next) vals.push_back(node->val);

        int i = (int)vals.size() - 1;             // read the array from the end, like a stack
        for (ListNode* node = head; node; node = node->next) node->val = vals[i--];
        return head;                              // same first node, now holding the last value
    }
};
```

@@ approach better
@@ .none
There is **no meaningful step between** "copy into an array" and "flip the arrows in place". The whole improvement comes from one observation — *the node I need to point back to is the one I just left* — and that observation takes you straight from O(n) to O(1) extra space.

The usual candidate for a middle step is the **recursive reversal** (`reverse(head.next)`, then `head.next.next = head; head.next = null`). It's worth knowing — interviewers ask for it as a follow-up, and it does flip real links instead of swapping values. But it is **not** an improvement in cost: the recursion goes `n` calls deep, so it uses **O(n) call-stack space** — the same space class as the array, with a real risk of stack overflow on long lists (Python's default limit is ~1000 frames). Calling it "better" would be dishonest, so it's covered as a variant inside the optimal approach instead.

Another tempting variant — collecting the **nodes** (not values) into an array and relinking them backwards — fixes the "values vs. links" issue but is still O(n) space and two passes. It's the brute force with a different payload, not a new idea.
@@ approach optimal
@@ .title
Iterative prev / curr / next
@@ .summary
Flip each arrow; save next first
@@ .goal
Reverse the **links** in a single forward pass using only a constant number of pointer variables: **O(n) time, O(1) extra space**.
@@ .insight
To reverse a node you only need to know **the node before it** — and that's the node you were standing on one step ago. Keep it in `prev`. The only danger is that flipping `curr.next` destroys your path to the rest of the list, so you **save `next` before you flip**.
@@ .intuition
Imagine a line of people, each pointing at the person in front of them. You walk down the line and tell each person: *"turn around and point at the person behind you."*

Before asking someone to turn, you must **note who they were pointing at** — otherwise, once they turn, you have no idea where the rest of the line is.

So at every node you do four tiny things, always in this order:
1. **Save** where we're going next: `next = curr.next`.
2. **Flip** the arrow: `curr.next = prev`.
3. **Advance** `prev` to this node: `prev = curr`.
4. **Advance** `curr` to the saved node: `curr = next`.

At any moment the list is split into two healthy pieces: a **reversed part** starting at `prev`, and an **untouched part** starting at `curr`. Each step moves one node from the second piece to the front of the first. When the untouched part is empty (`curr` is null), `prev` is the head of the fully reversed list.

**Recursive variant (for the follow-up):** `reverseList(head)`: if `head` or `head.next` is null, return `head`; otherwise `newHead = reverseList(head.next)`, then `head.next.next = head`, `head.next = null`, return `newHead`. Same O(n) time, but O(n) call-stack space.
@@ .steps
Set `prev = null` and `curr = head`.
While `curr` is not null:
Save `next = curr.next`.
Flip the arrow: `curr.next = prev`.
Move forward: `prev = curr`, then `curr = next`.
When the loop ends, return `prev` — the new head.
@@ .whyWorks
**Invariant** (true at the top of every loop iteration): `prev` is the head of the **already-reversed** first part of the original list, ending in `null`; `curr` is the head of the **untouched** remaining part; and the two parts together contain every node exactly once.

- **Start:** `prev = null` (an empty reversed part) and `curr = head` (everything untouched). ✓
- **Step:** we save `curr.next` (so the untouched part is still reachable), point `curr` at `prev` (so `curr` becomes the new front of the reversed part), and then move both pointers. The reversed part grows by exactly one node, the untouched part shrinks by one, nothing is lost. ✓
- **End:** the loop stops when `curr` is null, i.e. the untouched part is empty. So the reversed part — starting at `prev` — is the whole list, reversed.

Each iteration removes one node from the untouched part, so the loop runs exactly `n` times and always terminates.
@@ .dryRun
List: `1 → 2 → 3 → ∅`

| iteration | curr | save `next` | flip `curr.next` to | prev after | curr after | reversed part | untouched part |
|---|---|---|---|---|---|---|---|
| start | 1 | – | – | ∅ | 1 | `∅` | `1 → 2 → 3 → ∅` |
| 1 | 1 | 2 | ∅ | 1 | 2 | `1 → ∅` | `2 → 3 → ∅` |
| 2 | 2 | 3 | 1 | 2 | 3 | `2 → 1 → ∅` | `3 → ∅` |
| 3 | 3 | ∅ | 2 | 3 | ∅ | `3 → 2 → 1 → ∅` | `∅` |

`curr` is null → return `prev` = node 3: **`3 → 2 → 1 → ∅`**.

Empty list: `curr = null` from the start, the loop never runs, and we return `prev = null`. ✓
@@ .visual
{"array":["1 →","2 →","3 → ∅"],"caption":"list 1 → 2 → 3 (cells = nodes; arrow shows where next points)","steps":[
 {"ptr":{"curr":0},"hl":[0],"note":"Start: prev = ∅ (empty reversed part), curr = node 1 (everything untouched).","state":"prev = ∅   curr = 1"},
 {"array":["∅ ← 1","2 →","3 → ∅"],"ptr":{"prev":0,"curr":1},"ok":[0],"hl":[1],"note":"Save next = 2, flip 1.next to ∅, then prev = 1, curr = 2. Reversed part: 1 → ∅.","state":"saved next = 2   reversed: 1 → ∅"},
 {"array":["∅ ← 1","← 2","3 → ∅"],"ptr":{"prev":1,"curr":2},"ok":[0,1],"hl":[2],"note":"Save next = 3, flip 2.next to 1, then prev = 2, curr = 3. Reversed part: 2 → 1 → ∅.","state":"saved next = 3   reversed: 2 → 1 → ∅"},
 {"array":["∅ ← 1","← 2","← 3"],"ptr":{"prev":2},"ok":[0,1,2],"note":"Save next = ∅, flip 3.next to 2, then prev = 3, curr = ∅. The untouched part is empty → stop.","state":"curr = ∅   reversed: 3 → 2 → 1 → ∅"},
 {"array":["∅ ← 1","← 2","← 3"],"ptr":{"head":2},"ok":[0,1,2],"note":"Return prev (node 3) as the new head. One pass, three pointer variables, no extra array.","state":"answer: 3 → 2 → 1 → ∅"}
]}
@@ .time
O(n)
@@ .space
O(1)
@@ .complexity
- The loop runs once per node → `n` iterations.
- Each iteration does four pointer assignments → **O(1)** work.
- Total: **O(n)** time, in a **single** pass (the brute force needed two).

Extra memory: just `prev`, `curr` and `next` — three pointers no matter how long the list is → **O(1)** space.

The recursive variant also takes O(n) time, but each of the `n` nested calls keeps a stack frame alive until the deepest call returns → **O(n)** space.
@@ .bottleneck
- O(n) time is optimal: every node's arrow must change, so every node must be visited.
- The reversal is **destructive** — the original list is gone. If the caller still needs it, reverse a copy, or reverse back afterwards (the same loop again).
- The recursive variant is shorter to write but uses O(n) stack; on 10⁵+ nodes it can overflow in most languages.
@@ .edgeCases
**Empty list** (`head = null`): the loop never runs; return `prev = null`.
**Single node**: one iteration flips its `next` to null (it already was); return that node.
**Two nodes** (`1 → 2`): the smallest case where the arrow really changes; result `2 → 1 → ∅`.
**Forgetting to save `next`**: flipping `curr.next` first loses the rest of the list — the most common bug.
**Returning `head` instead of `prev`**: the old head is now the **tail**; returning it gives a one-node list.
**Duplicate values** (`3 → -1 → 3 → 0`): we move links, not values, so duplicates don't matter.
@@ .code
```go
// Definition for singly-linked list (provided by the judge):
// type ListNode struct { Val int; Next *ListNode }

// reverseList flips every next pointer in one pass with prev/curr/next.
func reverseList(head *ListNode) *ListNode {
    var prev *ListNode // head of the reversed part (starts empty)
    curr := head       // head of the untouched part
    for curr != nil {
        next := curr.Next // 1. save the rest of the list
        curr.Next = prev  // 2. flip the arrow
        prev = curr       // 3. reversed part grows by one
        curr = next       // 4. move into the untouched part
    }
    return prev
}
```
```python
# Definition for singly-linked list (provided by the judge):
# class ListNode:
#     def __init__(self, val=0, next=None): self.val = val; self.next = next

def reverseList(head):
    prev = None                            # head of the reversed part (starts empty)
    curr = head                            # head of the untouched part
    while curr:
        nxt = curr.next                    # 1. save the rest of the list
        curr.next = prev                   # 2. flip the arrow
        prev = curr                        # 3. reversed part grows by one
        curr = nxt                         # 4. move into the untouched part
    return prev
```
```java
// Definition for singly-linked list (provided by the judge):
// class ListNode { int val; ListNode next; }

class Solution {
    public ListNode reverseList(ListNode head) {
        ListNode prev = null;                     // head of the reversed part (starts empty)
        ListNode curr = head;                     // head of the untouched part
        while (curr != null) {
            ListNode next = curr.next;            // 1. save the rest of the list
            curr.next = prev;                     // 2. flip the arrow
            prev = curr;                          // 3. reversed part grows by one
            curr = next;                          // 4. move into the untouched part
        }
        return prev;
    }
}
```
```cpp
// Definition for singly-linked list (provided by the judge):
// struct ListNode { int val; ListNode *next; };

class Solution {
public:
    ListNode* reverseList(ListNode* head) {
        ListNode* prev = nullptr;                 // head of the reversed part (starts empty)
        ListNode* curr = head;                    // head of the untouched part
        while (curr) {
            ListNode* next = curr->next;          // 1. save the rest of the list
            curr->next = prev;                    // 2. flip the arrow
            prev = curr;                          // 3. reversed part grows by one
            curr = next;                          // 4. move into the untouched part
        }
        return prev;
    }
};
```

@@ harness
```python pre
class ListNode:
    def __init__(self, val=0, next=None):
        self.val = val
        self.next = next
```
```python post
def build(vals):
    head = None
    for v in reversed(vals):
        head = ListNode(v, head)
    return head

def show(head):
    out = []
    while head:
        out.append(str(head.val))
        head = head.next
    return " ".join(out) if out else "(empty)"

tests = [[1, 2, 3, 4, 5], [1, 2], [], [7], [3, -1, 3, 0]]
for vals in tests:
    print(show(reverseList(build(vals))))
```
```go pre
type ListNode struct {
    Val  int
    Next *ListNode
}
```
```go post
import (
    "fmt"
    "strings"
)

func build(vals []int) *ListNode {
    var head *ListNode
    for i := len(vals) - 1; i >= 0; i-- {
        head = &ListNode{Val: vals[i], Next: head}
    }
    return head
}

func show(head *ListNode) string {
    parts := []string{}
    for ; head != nil; head = head.Next {
        parts = append(parts, fmt.Sprint(head.Val))
    }
    if len(parts) == 0 {
        return "(empty)"
    }
    return strings.Join(parts, " ")
}

func main() {
    tests := [][]int{{1, 2, 3, 4, 5}, {1, 2}, {}, {7}, {3, -1, 3, 0}}
    for _, t := range tests {
        fmt.Println(show(reverseList(build(t))))
    }
}
```
```java pre
class ListNode {
    int val;
    ListNode next;
    ListNode(int val, ListNode next) { this.val = val; this.next = next; }
}
```
```java post
public class Main {
    static ListNode build(int[] vals) {
        ListNode head = null;
        for (int i = vals.length - 1; i >= 0; i--) head = new ListNode(vals[i], head);
        return head;
    }

    static String show(ListNode head) {
        StringBuilder sb = new StringBuilder();
        for (; head != null; head = head.next) sb.append(sb.length() > 0 ? " " : "").append(head.val);
        return sb.length() > 0 ? sb.toString() : "(empty)";
    }

    public static void main(String[] args) {
        int[][] tests = {{1, 2, 3, 4, 5}, {1, 2}, {}, {7}, {3, -1, 3, 0}};
        for (int[] t : tests) System.out.println(show(new Solution().reverseList(build(t))));
    }
}
```
```cpp pre
#include <iostream>
#include <string>
#include <vector>
using namespace std;

struct ListNode {
    int val;
    ListNode *next;
    ListNode(int x, ListNode *n) : val(x), next(n) {}
};
```
```cpp post
ListNode* build(const vector<int>& vals) {
    ListNode* head = nullptr;
    for (int i = (int)vals.size() - 1; i >= 0; --i) head = new ListNode(vals[i], head);
    return head;
}

string show(ListNode* head) {
    string s;
    for (; head; head = head->next) s += (s.empty() ? "" : " ") + to_string(head->val);
    return s.empty() ? "(empty)" : s;
}

int main() {
    vector<vector<int>> tests = {{1, 2, 3, 4, 5}, {1, 2}, {}, {7}, {3, -1, 3, 0}};
    for (auto& t : tests) cout << show(Solution().reverseList(build(t))) << "\n";
}
```

@@ expected
5 4 3 2 1
2 1
(empty)
7
0 3 -1 3
