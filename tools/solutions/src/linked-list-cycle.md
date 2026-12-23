@@ meta
id: linked-list-cycle
title: Linked List Cycle
leetcode: 141
difficulty: Easy
pattern: 49-cycle-detection
related: 08-fast-slow-pointer, 01-frequency-counter, 48-reverse-linked-list

@@ statement
Given `head`, the head of a singly linked list, return `true` if the list contains a **cycle**, and `false` otherwise.

A cycle exists if, by following `next` pointers, you can reach some node **again**. In that case the list never ends: there is no `null` at the end — the last node points back to an earlier node.

(Internally, test cases describe the cycle with `pos`: the index of the node the tail links back to, or `-1` for no cycle. `pos` is **not** passed to your function.)

@@ examples
**Example 1**
```text
Input:  3 → 2 → 0 → -4
            ↑         │
            └─────────┘          (pos = 1: the tail links back to node index 1)
Output: true
```

**Example 2**
```text
Input:  1 → 2
        ↑   │
        └───┘                    (pos = 0)
Output: true
```

**Example 3**
```text
Input:  1 → ∅                    (pos = -1)
Output: false
```

@@ constraints
- The number of nodes is in the range `[0, 10^4]`.
- `-10^5 <= Node.val <= 10^5`
- `pos` is `-1` or a valid index in the list.
- Follow-up: can you solve it using **O(1)** memory?

@@ recognition
This is the **Cycle Detection** pattern. The question is literally *"does walking this list ever bring me back somewhere I've been?"*

Without a memory budget, "have I been here before?" is a set-membership question — a hash set of **node addresses** answers it. The follow-up (O(1) memory) is what pushes us to **Floyd's tortoise and hare**: two pointers moving at different speeds. On a straight list the fast one falls off the end; inside a loop the fast one must eventually **lap** the slow one.

@@ signals
- "Linked list" + "cycle" / "loop" / "does it end?".
- "Detect whether a sequence repeats", where each state has exactly one successor (`x → f(x)`).
- Follow-up: "**O(1) memory**" or "**without modifying the list**".
- A related ask: "return the node where the cycle **begins**" (Floyd's phase 2).

@@ recognize
Ask yourself: **"Does every state have exactly one 'next' state, and am I asked whether the sequence ever repeats?"** If yes, it's a functional graph, and the walk is a "rho" shape (a tail into a loop). Two pointers at speeds 1 and 2 detect the loop in O(1) space.

The same idea in disguise:
- *Happy Number* — the "list" is `n → sum of squares of digits`; detect whether it loops instead of reaching 1.
- *Find the Duplicate Number* — treat `i → nums[i]` as `next`; the duplicate is the cycle's entrance.
- *Linked List Cycle II* — same detection, plus a second phase to find where the loop starts.

@@ interview
**You (clarify):** "Do I need to find where the cycle starts, or just whether one exists? Can I modify the list?" — *Just whether one exists. Don't modify the list.*

**You (brute force first):** "I'll walk the list and store every node I visit in a hash set — the node references themselves, not values, since values can repeat. If I ever reach a node that's already in the set, there's a cycle. If I hit null, there isn't. O(n) time, O(n) space."

**You (find the bottleneck):** "The set stores up to n nodes. The follow-up wants O(1) memory, so I can't remember where I've been. I need a different signal that a loop exists."

**You (the idea):** "Two pointers: `slow` moves one step, `fast` moves two. If there's no cycle, `fast` reaches null. If there is a cycle, both pointers end up going round the loop, and `fast` gains exactly one node on `slow` per step — so it can't jump over it. They must land on the same node."

**Interviewer:** "Why can't fast skip past slow?"

**You:** "Measure how far fast is *behind* slow along the loop — call it `d`. Each step slow moves 1 and fast moves 2, so `d` shrinks by exactly 1. A number that drops by exactly 1 each step can't jump from 1 to −1; it must hit 0. And `d` starts below the loop length L, so they meet within L steps."

**You (complexity):** "Slow enters the loop after at most n steps of tail, then they meet within L ≤ n more. So O(n) time, and only two pointers: O(1) space."

**You (test):** "`3 → 2 → 0 → -4 → (back to 2)`: (slow, fast) = (3, 3) → (2, 0) → (0, 2) → (-4, -4): same node → true. ✓ Empty list: fast is null immediately → false. ✓"

@@ approach brute
@@ .title
Remember every visited node
@@ .summary
Hash set of visited node references
@@ .goal
Answer the question exactly as it's asked: *"do I ever reach a node I've already visited?"* Get a correct answer before worrying about memory.
@@ .intuition
Walk the list like you'd walk through a maze, dropping a breadcrumb at every node. If you ever step on a node that already has a breadcrumb, you've gone in a circle. If you reach the end (`null`), there was no circle.

The "breadcrumbs" are a **hash set of node references** (memory addresses). We store the **nodes**, not their values: values may legitimately repeat (`1 → 1 → 1 → ∅` has no cycle), but two different nodes are never the same object.
@@ .steps
Create an empty hash set `visited` of node references.
Set `node = head`.
While `node` is not null:
If `node` is already in `visited`, return `true` — we came back.
Otherwise add `node` to `visited` and move `node = node.next`.
The loop ended at `null` → return `false`.
@@ .whyWorks
- **If there is no cycle**, the walk visits each node once and then reaches `null`. No node is seen twice, so we correctly return `false`.
- **If there is a cycle**, the walk never reaches `null`. There are only `n` distinct nodes, so by the pigeonhole principle, within `n + 1` steps some node must appear a second time — and the first repeat is caught by the set check. So we correctly return `true`, and the loop always terminates.
@@ .dryRun
`3 → 2 → 0 → -4`, tail links back to index 1 (node `2`). Nodes are written as `value@index` to show they are distinct objects.

| step | node | in visited? | visited after |
|---|---|---|---|
| 1 | 3@0 | no | `{3@0}` |
| 2 | 2@1 | no | `{3@0, 2@1}` |
| 3 | 0@2 | no | `{3@0, 2@1, 0@2}` |
| 4 | -4@3 | no | `{3@0, 2@1, 0@2, -4@3}` |
| 5 | 2@1 | **yes** | → return `true` |

No cycle, `1 → 2 → ∅`: visit `1@0`, visit `2@1`, then `node = null` → return `false`.
@@ .visual
{"array":[3,2,0,-4],"caption":"3 → 2 → 0 → -4, and -4.next points back to index 1","steps":[
 {"hl":[0],"ptr":{"node":0},"note":"Node 3@0 is new. Add it to the set and move on.","state":"visited = {3@0}"},
 {"hl":[1],"ptr":{"node":1},"note":"Node 2@1 is new. Add it.","state":"visited = {3@0, 2@1}"},
 {"hl":[2],"ptr":{"node":2},"note":"Node 0@2 is new. Add it.","state":"visited = {3@0, 2@1, 0@2}"},
 {"hl":[3],"ptr":{"node":3},"note":"Node -4@3 is new. Add it. Its next pointer leads back to index 1.","state":"visited = {3@0, 2@1, 0@2, -4@3}"},
 {"ok":[1],"ptr":{"node":1},"note":"Node 2@1 is already in the set → we've walked in a circle. Return true. Cost: the set grew to n entries.","state":"hit 2@1 → true"}
]}
@@ .time
O(n)
@@ .space
O(n)
@@ .complexity
- Each node is visited at most once before either `null` or the first repeat → at most `n + 1` steps.
- Each step does one set lookup and one insert, **O(1)** on average.
- Total: **O(n)** time.

The set can hold all `n` nodes → **O(n)** extra space. For `n = 10⁴` that's 10,000 stored references (plus hash-table overhead — often 30–50 bytes per entry).
@@ .bottleneck
Time is already optimal — you have to look at the nodes to know whether they loop. The problem is **memory**: we store every node we pass. The follow-up explicitly asks for **O(1)** memory, which rules out remembering where we've been.

So we need a way to **detect** a loop **without recording** the path. What behaves differently on a loop than on a straight line, using only a few pointers?
@@ .improve
Use **two pointers at different speeds**. On a straight list, the faster one simply hits `null`. On a loop, nothing ever hits `null`, and the faster one keeps going round until it **catches up** with the slower one from behind — like a faster runner lapping a slower one on a circular track. Meeting proves a loop, using O(1) space.
@@ .code
```go
// Definition for singly-linked list (provided by the judge):
// type ListNode struct { Val int; Next *ListNode }

// hasCycle remembers every node it has visited; a repeat means a loop.
func hasCycle(head *ListNode) bool {
    visited := make(map[*ListNode]bool) // keyed by pointer, not value
    for node := head; node != nil; node = node.Next {
        if visited[node] {
            return true
        }
        visited[node] = true
    }
    return false // reached the end: no loop
}
```
```python
# Definition for singly-linked list (provided by the judge):
# class ListNode:
#     def __init__(self, val=0, next=None): self.val = val; self.next = next

def hasCycle(head):
    visited = set()                        # node objects (identity), not values
    node = head
    while node:
        if node in visited:
            return True
        visited.add(node)
        node = node.next
    return False                           # reached the end: no loop
```
```java
// Definition for singly-linked list (provided by the judge):
// class ListNode { int val; ListNode next; }
import java.util.*;

class Solution {
    public boolean hasCycle(ListNode head) {
        Set<ListNode> visited = new HashSet<>();  // node references (identity), not values
        for (ListNode node = head; node != null; node = node.next) {
            if (!visited.add(node)) return true;  // add() returns false if already present
        }
        return false;                             // reached the end: no loop
    }
}
```
```cpp
// Definition for singly-linked list (provided by the judge):
// struct ListNode { int val; ListNode *next; };
#include <unordered_set>
using namespace std;

class Solution {
public:
    bool hasCycle(ListNode *head) {
        unordered_set<ListNode*> visited;         // node addresses, not values
        for (ListNode* node = head; node; node = node->next) {
            if (visited.count(node)) return true;
            visited.insert(node);
        }
        return false;                             // reached the end: no loop
    }
};
```

@@ approach better
@@ .none
There is **no honest intermediate approach** here. The brute force is already O(n) time — optimal — so the only thing left to improve is memory, from O(n) to O(1). That jump comes from a single idea (two pointers at different speeds); there is no well-known technique that sits in between, say at O(√n) or O(log n) space.

Two tricks are sometimes offered as a middle step, and both are worse than they look:

- **Mark the nodes you visit** (overwrite each value with a sentinel, or redirect each `next` to a dummy node). It is O(1) extra space, but it **destroys the input** — the caller's list is corrupted — and value-marking breaks as soon as the sentinel can be a real value. Interviewers usually forbid it explicitly.
- **Count steps up to the limit**: "if I take more than 10⁴ steps without hitting null, there must be a loop." It's O(1) space, but it only works because the judge leaks the maximum length. A real list has no known bound, so it isn't an algorithm, it's a loophole.

So we go straight from the hash set to Floyd's tortoise and hare.
@@ approach optimal
@@ .title
Floyd's tortoise and hare
@@ .summary
Slow +1, fast +2; meeting means loop
@@ .goal
Detect the loop using only **two pointers** — O(n) time and **O(1)** extra space — and without modifying the list.
@@ .insight
On a list without a loop, a pointer that moves **twice as fast** simply reaches `null` first. On a list with a loop, nobody ever reaches `null`, and once both pointers are inside the loop, the fast one closes the gap to the slow one by **exactly one node per step** — so it can never jump over it. They are guaranteed to land on the same node.
@@ .intuition
Think of two runners on a track. The tortoise (`slow`) takes 1 step at a time; the hare (`fast`) takes 2.

- If the track is a **straight road** with an end, the hare reaches the end first and we stop: no loop.
- If the track ends in a **circular lap**, both runners eventually end up running around the lap forever. The hare is faster, so it keeps gaining on the tortoise — and since it gains exactly 1 node per step, it can't leap over the tortoise. At some step they stand on the **same node**. That meeting is our proof of a loop.

We never store any visited nodes. All the "memory" we need is in where the two pointers are.
@@ .steps
Set `slow = head` and `fast = head`.
While `fast` is not null **and** `fast.next` is not null:
Move `slow = slow.next` (one step).
Move `fast = fast.next.next` (two steps).
If `slow == fast` (the same node object), return `true`.
The loop ended because `fast` hit the end → return `false`.
@@ .whyWorks
**No cycle → false.** `fast` is always ahead of `slow`, so if the list ends, `fast` (or `fast.next`) reaches `null` first. And `slow` and `fast` can never be equal on a straight list after the start, because `fast` is strictly further along: after `t` steps, `slow` is at position `t` and `fast` at `2t > t`. So we return `false`.

**Cycle → they must meet.** Let the tail (nodes before the loop) have length `μ`, and the loop have length `L`.
- After `μ` steps, `slow` enters the loop. `fast` entered earlier, so both are now inside the loop.
- Let `d` be how many steps **forward along the loop** `fast` would need to reach `slow`. Since both are on a loop of length `L`, `0 ≤ d < L`.
- In each step `slow` moves 1 forward and `fast` moves 2 forward, so `d` changes by `−2 + 1 = `**exactly −1**.
- A whole number that decreases by exactly 1 each step **cannot skip 0**: it goes `d, d−1, …, 1, 0`. When `d = 0`, `fast` and `slow` are on the same node.

That takes `d < L` more steps, so the pointers meet after at most `μ + L ≤ n` steps. That's both the correctness argument and the O(n) bound. (A speed of 3 would close the gap by 2 per step and *could* skip over — speed 2 is the safe, simple choice.)
@@ .dryRun
`3 → 2 → 0 → -4`, tail links back to index 1. Tail length `μ = 1`, loop `2 → 0 → -4 → 2` has length `L = 3`.

| step | slow (index: value) | fast (index: value) | same node? |
|---|---|---|---|
| start | 0: 3 | 0: 3 | (not checked) |
| 1 | 1: 2 | 2: 0 | no |
| 2 | 2: 0 | 1: 2 *(2 → 3 → back to 1)* | no |
| 3 | 3: -4 | 3: -4 *(1 → 2 → 3)* | **yes** → return `true` |

Check the gap argument: after step 1, `slow` is at the loop entrance (index 1). Going forward from `fast` (index 2) to `slow` takes `2 → 3 → 1` = **2** steps, so `d = 2`. It shrinks to `d = 1` after step 2 and `d = 0` after step 3 — exactly when they meet.

No cycle, `1 → 2 → 3 → ∅`:

| step | slow | fast | loop condition next time |
|---|---|---|---|
| start | 1 | 1 | `fast.next = 2` → continue |
| 1 | 2 | 3 | `fast.next = null` → stop, return `false` |
@@ .visual
{"array":[3,2,0,-4],"caption":"3 → 2 → 0 → -4, and -4.next points back to index 1 (loop of length 3)","steps":[
 {"ptr":{"slow":0,"fast":0},"hl":[0],"note":"Both pointers start at the head. No set, no marks — just two pointers.","state":"slow = 0, fast = 0"},
 {"ptr":{"slow":1,"fast":2},"hl":[1,2],"dim":[0],"note":"slow moves 1 → index 1 (the loop entrance). fast moves 2 → index 2. Both are now inside the loop.","state":"gap d (fast → slow, forward) = 2"},
 {"ptr":{"slow":2,"fast":1},"hl":[1,2],"dim":[0],"note":"slow → index 2. fast → index 3 → wraps back to index 1. The gap shrank by exactly 1.","state":"gap d = 1"},
 {"ptr":{"slow":3,"fast":3},"ok":[3],"dim":[0],"note":"slow → index 3. fast → 2 → 3. Same node: d hit 0 — it can't skip over 0 because it only drops by 1 per step.","state":"gap d = 0 → return true"}
]}
@@ .time
O(n)
@@ .space
O(1)
@@ .complexity
- **No cycle:** `fast` moves 2 nodes per step, so it reaches the end after about `n / 2` steps → **O(n)**.
- **Cycle:** `slow` needs `μ` steps to enter the loop, then the gap `d < L` closes in at most `L − 1` more steps. Total ≤ `μ + L ≤ n` steps → **O(n)**.
- Each step is a few pointer moves → **O(1)** work.

Only two pointer variables, regardless of `n` → **O(1)** extra space. Compared with the hash set, we went from storing up to 10⁴ references (hundreds of KB with overhead) to storing two.
@@ .bottleneck
- O(n) time is optimal — you must at least reach the loop to know it's there.
- The meeting point is **not** necessarily where the cycle starts. To find the entrance (*Linked List Cycle II*), reset one pointer to `head` and move both one step at a time — they meet at the entrance. That needs the same O(1) space.
- To get the loop **length**, keep one pointer fixed at the meeting point and walk the other once around, counting.
@@ .edgeCases
**Empty list** (`head = null`): the loop condition fails immediately → `false`.
**Single node, no loop**: `fast.next` is null → `false`.
**Single node pointing to itself** (`pos = 0`): step 1 moves both pointers back to the same node → `true`.
**Two nodes in a loop** (`1 → 2 → 1`): step 1 puts slow on 2 and fast on 1; step 2 puts both on 1 → `true`.
**Duplicate values**: we compare node **identity** (`slow == fast`), never values, so `1 → 1 → 1 → ∅` is correctly `false`.
**Null checks**: test `fast` *and* `fast.next` before `fast.next.next`, or a list of even length crashes at the end.
@@ .code
```go
// Definition for singly-linked list (provided by the judge):
// type ListNode struct { Val int; Next *ListNode }

// hasCycle runs a slow (1 step) and a fast (2 steps) pointer; meeting means a loop.
func hasCycle(head *ListNode) bool {
    slow, fast := head, head
    for fast != nil && fast.Next != nil {
        slow = slow.Next
        fast = fast.Next.Next
        if slow == fast { // same node (pointer equality), not same value
            return true
        }
    }
    return false // fast fell off the end: the list terminates
}
```
```python
# Definition for singly-linked list (provided by the judge):
# class ListNode:
#     def __init__(self, val=0, next=None): self.val = val; self.next = next

def hasCycle(head):
    slow = fast = head
    while fast and fast.next:
        slow = slow.next                   # tortoise: 1 step
        fast = fast.next.next              # hare: 2 steps
        if slow is fast:                   # same node object, not same value
            return True
    return False                           # fast fell off the end: the list terminates
```
```java
// Definition for singly-linked list (provided by the judge):
// class ListNode { int val; ListNode next; }

class Solution {
    public boolean hasCycle(ListNode head) {
        ListNode slow = head, fast = head;
        while (fast != null && fast.next != null) {
            slow = slow.next;                     // tortoise: 1 step
            fast = fast.next.next;                // hare: 2 steps
            if (slow == fast) return true;        // same node reference
        }
        return false;                             // fast fell off the end
    }
}
```
```cpp
// Definition for singly-linked list (provided by the judge):
// struct ListNode { int val; ListNode *next; };

class Solution {
public:
    bool hasCycle(ListNode *head) {
        ListNode *slow = head, *fast = head;
        while (fast && fast->next) {
            slow = slow->next;                    // tortoise: 1 step
            fast = fast->next->next;              // hare: 2 steps
            if (slow == fast) return true;        // same node address
        }
        return false;                             // fast fell off the end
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
def build(vals, pos):
    nodes = [ListNode(v) for v in vals]
    for i in range(len(nodes) - 1):
        nodes[i].next = nodes[i + 1]
    if pos >= 0:
        nodes[-1].next = nodes[pos]        # tail links back to index pos
    return nodes[0] if nodes else None

tests = [([3, 2, 0, -4], 1), ([1, 2], 0), ([1], -1), ([], -1),
         ([1, 2, 3, 4, 5, 6], -1), ([1], 0), ([1, 2, 3, 4, 5, 6, 7], 3), ([1, 1, 1], -1)]
for vals, pos in tests:
    print("true" if hasCycle(build(vals, pos)) else "false")
```
```go pre
type ListNode struct {
    Val  int
    Next *ListNode
}
```
```go post
import "fmt"

func build(vals []int, pos int) *ListNode {
    nodes := make([]*ListNode, len(vals))
    for i, v := range vals {
        nodes[i] = &ListNode{Val: v}
    }
    for i := 0; i+1 < len(nodes); i++ {
        nodes[i].Next = nodes[i+1]
    }
    if len(nodes) == 0 {
        return nil
    }
    if pos >= 0 {
        nodes[len(nodes)-1].Next = nodes[pos] // tail links back to index pos
    }
    return nodes[0]
}

func main() {
    tests := []struct {
        vals []int
        pos  int
    }{
        {[]int{3, 2, 0, -4}, 1}, {[]int{1, 2}, 0}, {[]int{1}, -1}, {[]int{}, -1},
        {[]int{1, 2, 3, 4, 5, 6}, -1}, {[]int{1}, 0}, {[]int{1, 2, 3, 4, 5, 6, 7}, 3}, {[]int{1, 1, 1}, -1},
    }
    for _, t := range tests {
        fmt.Println(hasCycle(build(t.vals, t.pos)))
    }
}
```
```java pre
class ListNode {
    int val;
    ListNode next;
    ListNode(int val) { this.val = val; }
}
```
```java post
public class Main {
    static ListNode build(int[] vals, int pos) {
        if (vals.length == 0) return null;
        ListNode[] nodes = new ListNode[vals.length];
        for (int i = 0; i < vals.length; i++) nodes[i] = new ListNode(vals[i]);
        for (int i = 0; i + 1 < vals.length; i++) nodes[i].next = nodes[i + 1];
        if (pos >= 0) nodes[vals.length - 1].next = nodes[pos];   // tail links back to index pos
        return nodes[0];
    }

    public static void main(String[] args) {
        int[][] vals = {{3, 2, 0, -4}, {1, 2}, {1}, {}, {1, 2, 3, 4, 5, 6}, {1}, {1, 2, 3, 4, 5, 6, 7}, {1, 1, 1}};
        int[] pos = {1, 0, -1, -1, -1, 0, 3, -1};
        for (int t = 0; t < vals.length; t++) System.out.println(new Solution().hasCycle(build(vals[t], pos[t])));
    }
}
```
```cpp pre
#include <iostream>
#include <vector>
using namespace std;

struct ListNode {
    int val;
    ListNode *next;
    ListNode(int x) : val(x), next(nullptr) {}
};
```
```cpp post
ListNode* build(const vector<int>& vals, int pos) {
    if (vals.empty()) return nullptr;
    vector<ListNode*> nodes;
    for (int v : vals) nodes.push_back(new ListNode(v));
    for (size_t i = 0; i + 1 < nodes.size(); ++i) nodes[i]->next = nodes[i + 1];
    if (pos >= 0) nodes.back()->next = nodes[pos];   // tail links back to index pos
    return nodes[0];
}

int main() {
    vector<vector<int>> vals = {{3, 2, 0, -4}, {1, 2}, {1}, {}, {1, 2, 3, 4, 5, 6}, {1}, {1, 2, 3, 4, 5, 6, 7}, {1, 1, 1}};
    vector<int> pos = {1, 0, -1, -1, -1, 0, 3, -1};
    cout << boolalpha;
    for (size_t t = 0; t < vals.size(); ++t) cout << Solution().hasCycle(build(vals[t], pos[t])) << "\n";
}
```

@@ expected
true
true
false
false
false
true
true
false
