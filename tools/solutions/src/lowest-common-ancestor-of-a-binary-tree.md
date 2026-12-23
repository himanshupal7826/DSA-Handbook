@@ meta
id: lowest-common-ancestor-of-a-binary-tree
title: Lowest Common Ancestor of a Binary Tree
leetcode: 236
difficulty: Medium
pattern: 59-lowest-common-ancestor
related: 53-tree-dfs, 60-tree-dp, 95-euler-tour

@@ statement
Given the `root` of a binary tree and two nodes `p` and `q` that are **both in the tree**, return their **lowest common ancestor** (LCA).

The LCA is the **deepest** node that has both `p` and `q` in its subtree. A node counts as a descendant of **itself**, so if `p` is an ancestor of `q`, the answer is `p`.

This is a general binary tree — **not** a binary search tree, so values tell you nothing about left/right.

@@ examples
All three examples use this tree:

```text
            3
          /   \
         5     1
        / \   / \
       6   2 0   8
          / \
         7   4
```

**Example 1**
```text
Input:  p = 5, q = 1
Output: 3
Why:    5 and 1 hang off different sides of 3
```

**Example 2**
```text
Input:  p = 5, q = 4
Output: 5
Why:    4 is inside 5's subtree, and a node is its own descendant
```

**Example 3**
```text
Input:  p = 6, q = 4
Output: 5
Why:    6 is in 5's left subtree, 4 is in 5's right subtree
```

@@ constraints
- The number of nodes is in `[2, 10^5]`.
- `-10^9 <= Node.val <= 10^9`, and all values are **unique**.
- `p != q`, and both `p` and `q` exist in the tree.

@@ recognition
This is the **Lowest Common Ancestor** pattern — a **post-order** tree DFS where each subtree reports a small summary up to its parent. The answer node is defined by what lies **below** it ("both targets are in my subtree"), so it can only be recognized after visiting the children — that's post-order.

The key trick is what each call returns: not a yes/no, but **a node** — "the LCA if I've already found it, otherwise whichever of `p`/`q` I contain, otherwise nothing". The first node that gets a non-empty report from **both** children is where the two targets' paths meet.

@@ signals
- "**Lowest / deepest common** ancestor", "where do two paths **meet**", "first shared manager".
- A **tree** (no cycles), with two (or more) **target nodes** given.
- The answer depends on what's in **both subtrees** of a node → post-order.
- General binary tree (not a BST) → you can't steer by comparing values.

@@ recognize
Ask yourself: **"Is the answer the first node where information from two different subtrees comes together?"** If yes, write a post-order DFS whose return value carries *what this subtree found*, and decide at each node by combining the left and right reports.

Look-alikes:
- *LCA of a BST* (LC 235) — values tell you the direction: go left if both are smaller, right if both are bigger, else stop. O(h), no full search.
- *LCA of a Binary Tree III* (LC 1650) — nodes have **parent pointers**: walk up from `p` and `q` (like intersecting two linked lists).
- *Distance between two nodes* — `depth(p) + depth(q) − 2·depth(LCA)`.
- *Smallest Subtree with all the Deepest Nodes* (LC 865) — LCA of the deepest leaves, same post-order report-up idea.

@@ interview
**You (clarify):** "Is it a BST or a general binary tree? Are both nodes guaranteed to exist? Can a node be its own ancestor?" — *General tree, both exist, and yes — if `p` is above `q`, the answer is `p`.*

**You (brute force first):** "The LCA is the last node shared by the root-to-`p` path and the root-to-`q` path. I can find each path with a DFS, then compare them from the root until they differ. That's O(n) time, but two full searches and two stored paths."

**You (alternative):** "Another classic: one traversal records every node's **parent**, then I collect all ancestors of `p` in a set and walk up from `q` until I hit one. Also O(n) — one traversal and iterative, but O(n) extra memory for the map."

**You (the idea):** "I can do it in a single post-order DFS with no extra structures. Each call returns: `null` if its subtree has neither target, the target itself if it *is* `p` or `q`, or the LCA if it already found it. At a node, if **both** children return something, `p` and `q` are on different sides — so this node is the LCA."

**Interviewer:** "What if `p` is an ancestor of `q`?"

**You:** "When the DFS reaches `p`, it returns `p` immediately without searching below. That's correct: `q` is below `p`, so `p` contains both, and nothing deeper can contain `p` itself. The report travels up unchanged to the root."

**You (complexity):** "Each node visited once: O(n) time. Recursion depth is the height: O(h) — O(log n) if balanced, O(n) for a skewed tree."

**You (test):** "`p = 6, q = 4`: node 6 returns itself; under 2, node 4 returns itself, so 2 passes 4 up; node 5 gets 6 from the left and 4 from the right → returns 5; node 3 only hears from the left → returns 5. ✓"

@@ approach brute
@@ .title
Find both root paths, compare
@@ .summary
Store root→p and root→q paths; last match
@@ .goal
Turn "lowest common ancestor" into something concrete we can compute: the **last node shared** by the path from the root to `p` and the path from the root to `q`.
@@ .intuition
Every node has exactly one path down from the root. The ancestors of `p` are exactly the nodes on the root→`p` path, and the same for `q`.

So write both paths down:

```text
root → p :  3 → 5 → 6
root → q :  3 → 5 → 2 → 4
```

They start together (both begin at the root) and at some point split apart. Common ancestors are the shared start; the **lowest** one is the **last node before they split** — here `5`.

How do we get a path? A DFS that pushes each node onto a list as it goes down, and pops it back off if the target wasn't found below it (backtracking). When the target is found, the list *is* the path.
@@ .steps
`findPath(node, target, path)`: if `node` is null, return `false`.
Push `node` onto `path`. If `node` is the target, return `true`.
If `findPath` succeeds in the left **or** right child, return `true`.
Otherwise pop `node` off `path` (it isn't on the way to the target) and return `false`.
Build `pathP` and `pathQ` with two separate calls from the root.
Walk both paths from index 0 while the nodes are the same; the last equal node is the answer.
@@ .whyWorks
In a tree, the ancestors of a node (itself included) are exactly the nodes on its root path. So the **common** ancestors of `p` and `q` are the nodes appearing on both paths. Two root paths agree on a prefix and then never meet again (a node has only one parent, so once the paths go to different children they're in disjoint subtrees). The common ancestors are therefore exactly the shared prefix, and the deepest of them is its last node.

If `p` is an ancestor of `q`, `pathP` is a prefix of `pathQ`, and the comparison ends at `p` — correctly returning `p`.

The backtracking DFS is correct because a node stays on `path` only if the target was found inside its subtree, i.e. it's an ancestor of the target.
@@ .dryRun
Tree and targets `p = 6`, `q = 4`:

```text
            3
          /   \
        [5]    1
        / \   / \
      (6)  2 0   8
          / \
         7  (4)
```

**Search for 6:** push 3 → push 5 → push 6 = target ✓ → `pathP = [3, 5, 6]`.

**Search for 4:** push 3 → push 5 → push 6 (not 4, no children → pop) → push 2 → push 7 (no → pop) → push 4 ✓ → `pathQ = [3, 5, 2, 4]`.

| index | pathP | pathQ | same? | lca so far |
|---|---|---|---|---|
| 0 | 3 | 3 | yes | 3 |
| 1 | 5 | 5 | yes | **5** |
| 2 | 6 | 2 | **no → stop** | 5 |

Answer: **5**.

Ancestor case `p = 5`, `q = 4`: `pathP = [3, 5]`, `pathQ = [3, 5, 2, 4]`. Index 0 and 1 match, then `pathP` runs out → answer **5**.
@@ .time
O(n)
@@ .space
O(h)
@@ .complexity
- Each `findPath` call is a DFS that may visit every node before finding its target → **O(n)** each, two of them → O(2n).
- Comparing the paths takes at most `h + 1` steps (a path has at most `h + 1` nodes, where `h` is the tree height).
- Total: **O(n)**.

Space: the two path lists and the recursion stack each hold at most `h + 1` nodes → **O(h)**. That's O(log n) for a balanced tree but **O(n)** for a skewed one (a "linked list" tree of 10⁵ nodes).
@@ .bottleneck
Big-O is already linear, so the costs are in the constants and the shape of the work:
- **Two separate full searches.** The search for `q` re-walks the same upper part of the tree the search for `p` already walked (in the example, nodes 3, 5, 6 are visited twice).
- **Two stored path lists** plus backtracking bookkeeping, and then a third pass to compare them.
- **Recursion depth up to `h`** — with a skewed 10⁵-node tree, Python hits its recursion limit and Java/C++ use a lot of stack.
- If you needed many LCA queries, every query would redo full searches.
@@ .improve
Instead of searching from the top twice, make **one** traversal that records each node's **parent**. Then "the ancestors of `p`" is just a walk upward through the parent map — no backtracking, and it can be done with an explicit stack instead of recursion.
@@ .code
```go
// TreeNode: type TreeNode struct { Val int; Left, Right *TreeNode }

// lowestCommonAncestor finds the root->p and root->q paths, then compares them.
func lowestCommonAncestor(root, p, q *TreeNode) *TreeNode {
    var findPath func(node, target *TreeNode, path *[]*TreeNode) bool
    findPath = func(node, target *TreeNode, path *[]*TreeNode) bool {
        if node == nil {
            return false
        }
        *path = append(*path, node)
        if node == target || findPath(node.Left, target, path) || findPath(node.Right, target, path) {
            return true
        }
        *path = (*path)[:len(*path)-1] // not on the way to target: backtrack
        return false
    }
    var pathP, pathQ []*TreeNode
    findPath(root, p, &pathP)
    findPath(root, q, &pathQ)

    var lca *TreeNode
    for i := 0; i < len(pathP) && i < len(pathQ) && pathP[i] == pathQ[i]; i++ {
        lca = pathP[i] // last node the two paths share
    }
    return lca
}
```
```python
# TreeNode has .val, .left, .right

def lowestCommonAncestor(root, p, q):
    def find_path(node, target, path):
        if node is None:
            return False
        path.append(node)
        if node is target or find_path(node.left, target, path) or find_path(node.right, target, path):
            return True
        path.pop()                         # not on the way to target: backtrack
        return False

    path_p, path_q = [], []
    find_path(root, p, path_p)
    find_path(root, q, path_q)

    lca = None
    for a, b in zip(path_p, path_q):       # walk while the paths agree
        if a is not b:
            break
        lca = a                            # last node the two paths share
    return lca
```
```java
import java.util.*;

// TreeNode: int val; TreeNode left, right;
class Solution {
    public TreeNode lowestCommonAncestor(TreeNode root, TreeNode p, TreeNode q) {
        List<TreeNode> pathP = new ArrayList<>(), pathQ = new ArrayList<>();
        findPath(root, p, pathP);
        findPath(root, q, pathQ);
        TreeNode lca = null;
        for (int i = 0; i < pathP.size() && i < pathQ.size() && pathP.get(i) == pathQ.get(i); i++) {
            lca = pathP.get(i);                       // last node the two paths share
        }
        return lca;
    }

    private boolean findPath(TreeNode node, TreeNode target, List<TreeNode> path) {
        if (node == null) return false;
        path.add(node);
        if (node == target || findPath(node.left, target, path) || findPath(node.right, target, path)) return true;
        path.remove(path.size() - 1);                 // not on the way: backtrack
        return false;
    }
}
```
```cpp
#include <vector>
using namespace std;

// TreeNode: int val; TreeNode *left, *right;
class Solution {
public:
    TreeNode* lowestCommonAncestor(TreeNode* root, TreeNode* p, TreeNode* q) {
        vector<TreeNode*> pathP, pathQ;
        findPath(root, p, pathP);
        findPath(root, q, pathQ);
        TreeNode* lca = nullptr;
        for (size_t i = 0; i < pathP.size() && i < pathQ.size() && pathP[i] == pathQ[i]; ++i) {
            lca = pathP[i];                           // last node the two paths share
        }
        return lca;
    }

private:
    bool findPath(TreeNode* node, TreeNode* target, vector<TreeNode*>& path) {
        if (!node) return false;
        path.push_back(node);
        if (node == target || findPath(node->left, target, path) || findPath(node->right, target, path)) return true;
        path.pop_back();                              // not on the way: backtrack
        return false;
    }
};
```

@@ approach better
@@ .title
Parent map + ancestor set
@@ .summary
Record parents; walk up from p, then q
@@ .goal
Replace the two top-down searches with **one** traversal that remembers every node's parent, so ancestors can be found by **walking up** — iteratively, with no recursion.
@@ .intuition
**What was clumsy?** The brute force searched downward from the root twice, with backtracking, just to learn "who are the ancestors of `p` and of `q`?". But ancestors are simply **parent, parent's parent, …** — if each node knew its parent, we could walk straight up.

Binary tree nodes don't store parents, so we **record them**: one traversal with an explicit stack, writing `parent[child] = node` as we go. We can stop as soon as both `p` and `q` have been seen.

Then:
1. Walk up from `p` to the root, putting every node into a set — that's all of `p`'s ancestors (including `p`).
2. Walk up from `q`. The **first** node already in the set is the deepest common ancestor — we meet it before any higher one because we're climbing from the bottom.

**Honest note:** this is **not** faster in Big-O — it's still O(n) time — and it uses **more** memory (O(n) for the map) than the brute force's O(h). It's here because it's a genuinely different, commonly taught technique with real benefits: **one** traversal instead of two, **no recursion** (safe on a 10⁵-deep skewed tree), and once the parent map exists, each further LCA query only costs O(h). It's also exactly how you solve LC 1650, where nodes already have parent pointers.
@@ .steps
Create `parent` with `parent[root] = null`, and a stack containing `root`.
While `p` or `q` is not yet in `parent`: pop a node; for each non-null child, set `parent[child] = node` and push the child.
Create an empty set `ancestors`. Walk `x = p, parent[p], …` up to the root, adding each `x`.
Walk `y = q, parent[q], …` upward; return the first `y` that is in `ancestors`.
@@ .whyWorks
After the traversal, following `parent` from any recorded node climbs its exact root path in reverse, so `ancestors` is precisely the set of ancestors of `p` (including `p`). Walking up from `q` visits `q`'s ancestors from **deepest to shallowest**. The common ancestors are those in both sets, and the first one met on the way up is the deepest — the LCA. The walk always stops: the root is an ancestor of both.

Stopping the traversal once both targets have parents is safe: walking up from `p` or `q` only ever touches nodes on their root paths, and every node on those paths was discovered (a node is discovered only after its parent).
@@ .dryRun
`p = 6`, `q = 4`. Traversal with a stack (push left child, then right, so the right child pops first):

| pop | parents recorded | p, q both recorded? |
|---|---|---|
| 3 | 5 → 3, 1 → 3 | no |
| 1 | 0 → 1, 8 → 1 | no |
| 8 | — | no |
| 0 | — | no |
| 5 | 6 → 5, 2 → 5 | 6 yes, 4 no |
| 2 | 7 → 2, 4 → 2 | **yes → stop** |

Walk up from `p = 6`: `6 → 5 → 3` → `ancestors = {6, 5, 3}`.

Walk up from `q = 4`:

| y | in ancestors? |
|---|---|
| 4 | no |
| 2 | no |
| 5 | **yes → return 5** |

```text
            3   ← also common, but higher
          /
        [5]  ← first hit climbing from 4
        / \
       6   2
            \
             4
```
@@ .time
O(n)
@@ .space
O(n)
@@ .complexity
- The traversal visits each node at most once → **O(n)** (it may stop early, but in the worst case the targets are found last).
- Each upward walk is at most `h + 1` steps, with O(1) average set/map operations → O(h).
- Total: **O(n)** — the same as the brute force.

Space: the `parent` map can hold up to `n` entries, the stack up to O(n), and the ancestor set O(h) → **O(n)**. That's **more** than the brute force's O(h) on a balanced tree.
@@ .tradeoffs
- **Same O(n) time** as the path method, but only **one** traversal and no backtracking.
- **Iterative** — no recursion-depth problems on deep, skewed trees.
- **More memory**: O(n) for the parent map versus O(h) for the paths.
- **Reusable**: once the parent map is built, extra LCA queries cost only O(h) each.
- Hash maps keyed by node add constant-factor overhead.
@@ .bottleneck
We build an O(n) side structure (the parent map) only to use the part of it that lies on two root paths. And we answer the question in two phases — collect, then climb — when the tree's own recursive structure could tell us the meeting point directly as the search unwinds.
@@ .improve
Let the search itself carry the answer upward. In one post-order DFS, each subtree returns **which target it found** (or the LCA, if it already found both). A node that receives a report from **both** children is where the paths meet. No paths, no maps, no sets — just the recursion's return values.
@@ .code
```go
// TreeNode: type TreeNode struct { Val int; Left, Right *TreeNode }

// lowestCommonAncestor records parents with one iterative DFS, then climbs.
func lowestCommonAncestor(root, p, q *TreeNode) *TreeNode {
    parent := map[*TreeNode]*TreeNode{root: nil}
    stack := []*TreeNode{root}
    for {
        _, hasP := parent[p]
        _, hasQ := parent[q]
        if hasP && hasQ {
            break // both targets know their parent: stop early
        }
        node := stack[len(stack)-1]
        stack = stack[:len(stack)-1]
        for _, child := range []*TreeNode{node.Left, node.Right} {
            if child != nil {
                parent[child] = node
                stack = append(stack, child)
            }
        }
    }
    ancestors := map[*TreeNode]bool{}
    for x := p; x != nil; x = parent[x] {
        ancestors[x] = true // p and every node above it
    }
    for y := q; ; y = parent[y] {
        if ancestors[y] {
            return y // first common node while climbing = deepest
        }
    }
}
```
```python
# TreeNode has .val, .left, .right

def lowestCommonAncestor(root, p, q):
    parent = {root: None}
    stack = [root]
    while p not in parent or q not in parent:
        node = stack.pop()
        for child in (node.left, node.right):
            if child:
                parent[child] = node
                stack.append(child)

    ancestors = set()
    x = p
    while x:                               # p and every node above it
        ancestors.add(x)
        x = parent[x]

    y = q
    while y not in ancestors:              # climb from q until we hit p's line
        y = parent[y]
    return y
```
```java
import java.util.*;

// TreeNode: int val; TreeNode left, right;
class Solution {
    public TreeNode lowestCommonAncestor(TreeNode root, TreeNode p, TreeNode q) {
        Map<TreeNode, TreeNode> parent = new HashMap<>();
        parent.put(root, null);
        Deque<TreeNode> stack = new ArrayDeque<>();
        stack.push(root);
        while (!parent.containsKey(p) || !parent.containsKey(q)) {
            TreeNode node = stack.pop();
            if (node.left != null) { parent.put(node.left, node); stack.push(node.left); }
            if (node.right != null) { parent.put(node.right, node); stack.push(node.right); }
        }
        Set<TreeNode> ancestors = new HashSet<>();
        for (TreeNode x = p; x != null; x = parent.get(x)) ancestors.add(x);   // p and above
        TreeNode y = q;
        while (!ancestors.contains(y)) y = parent.get(y);   // first hit = deepest
        return y;
    }
}
```
```cpp
#include <unordered_map>
#include <unordered_set>
#include <vector>
using namespace std;

// TreeNode: int val; TreeNode *left, *right;
class Solution {
public:
    TreeNode* lowestCommonAncestor(TreeNode* root, TreeNode* p, TreeNode* q) {
        unordered_map<TreeNode*, TreeNode*> parent{{root, nullptr}};
        vector<TreeNode*> stack{root};
        while (!parent.count(p) || !parent.count(q)) {
            TreeNode* node = stack.back();
            stack.pop_back();
            for (TreeNode* child : {node->left, node->right}) {
                if (child) { parent[child] = node; stack.push_back(child); }
            }
        }
        unordered_set<TreeNode*> ancestors;
        for (TreeNode* x = p; x; x = parent[x]) ancestors.insert(x);    // p and above
        TreeNode* y = q;
        while (!ancestors.count(y)) y = parent[y];                      // first hit = deepest
        return y;
    }
};
```

@@ approach optimal
@@ .title
One post-order DFS, report upward
@@ .summary
Return p/q/LCA up; split point wins
@@ .goal
Find the LCA in a **single** traversal with **no** extra data structures, by letting each subtree tell its parent what it found.
@@ .insight
A search that returns a **node** instead of true/false costs the same — but it carries more information. If a node's left subtree reports "I found a target" and its right subtree also reports "I found a target", those two targets must be `p` and `q` on **different sides** — so this node is where their paths meet: the LCA.
@@ .intuition
Imagine every node is a manager who asks both of their direct reports: *"Did you find `p` or `q` in your team?"* Each manager then answers their own boss with one of:

1. **"Nothing here"** (`null`) — if I'm empty.
2. **"Found one — it's me"** — if I **am** `p` or `q`. (I don't even need to look below me; see the ancestor case.)
3. **"I'm the meeting point"** — if **both** my reports found something. I return **myself**.
4. **"Passing it up"** — if exactly one report found something, I forward that node unchanged.

The return value is deliberately overloaded: *the LCA if it's been found; otherwise whichever target is in my subtree; otherwise null*. Once a node is identified as the LCA (rule 3), every manager above it gets a report from only one side, so rule 4 forwards it untouched to the root.

**The ancestor case:** if `p` is above `q`, the search stops at `p` and returns it (rule 2) without looking for `q`. That's still right: `q` is somewhere below `p`, so `p` contains both, and no deeper node can contain `p` itself.
@@ .steps
`dfs(node)`: if `node` is null, return null.
If `node` is `p` or `q`, return `node`.
`left = dfs(node.left)`, `right = dfs(node.right)`.
If both `left` and `right` are non-null, return `node` — `p` and `q` are split across my two sides.
Otherwise return whichever of `left` / `right` is non-null (or null if both are).
The answer is `dfs(root)`.
@@ .whyWorks
**Claim:** `dfs(node)` returns the LCA if both `p` and `q` are in `node`'s subtree; the one target present if exactly one is; null if neither is.

By induction on subtree size (post-order: children are correct before the parent decides).
- **Null node:** contains neither → null. ✓
- **Node is `p` (or `q`):** if the other target is below, `node` is the LCA (it contains both, and nothing deeper contains `node`); if not, `node` is the one target present. Returning `node` is right either way. ✓
- **Both children non-null:** by the claim, each child's subtree contains at least one target. The subtrees are disjoint and there are only two targets, so one side holds `p` and the other `q`. Every deeper node lies in only one side, so it can't contain both → `node` is the deepest → the LCA. ✓
- **Exactly one child non-null:** both targets in this subtree (if any) are on that side, so that child's answer — the LCA or the lone target — is also this node's correct answer. ✓
- **Both null:** neither target here → null. ✓

Since both `p` and `q` exist, `dfs(root)` returns the LCA.
@@ .dryRun
`p = 6`, `q = 4`. Post-order: each node decides **after** hearing from its children.

```text
                3            ← left = 5, right = null → pass 5 up
              /   \
   LCA →    [5]     1        ← 1: left = null, right = null → null
            / \    / \
          (6)  2  0   8
               / \
              7  (4)
```

| node | left report | right report | rule | returns |
|---|---|---|---|---|
| 6 | — | — | is `p` → return self (don't look below) | **6** |
| 7 | null | null | nothing found | null |
| 4 | — | — | is `q` → return self | **4** |
| 2 | null (7) | 4 | one side → pass up | **4** |
| 5 | 6 | 4 | **both sides → I'm the LCA** | **5** |
| 0 | null | null | nothing | null |
| 8 | null | null | nothing | null |
| 1 | null | null | nothing | null |
| 3 | 5 | null | one side → pass up | **5** |

Answer: **5**.

**Ancestor case** `p = 5`, `q = 4`: at node 5 the DFS returns 5 immediately (rule 2) — it never visits 6, 2, 7 or 4. Node 1's subtree returns null, so node 3 passes 5 up → answer **5**.
@@ .time
O(n)
@@ .space
O(h)
@@ .complexity
- Each node is visited at most once, doing O(1) work after its children return → **O(n)**. It can finish early: subtrees below a target are skipped.
- The only memory is the recursion stack, as deep as the tree → **O(h)**: about 17 frames for a balanced 10⁵-node tree, but up to 10⁵ for a skewed one.

**Being honest about the improvement:** all three approaches are O(n) time. Compared with the path method, this does **one** traversal instead of two (plus a comparison pass), builds **no** path lists, and skips subtrees below a found target — a constant-factor win, not a Big-O one. Compared with the parent map, it needs **O(h)** memory instead of O(n), but it **is** recursive, so on a pathologically skewed tree the iterative parent-map version is the safer choice.
@@ .bottleneck
- **Recursion depth O(h)** — on a 10⁵-node chain, Python needs a raised recursion limit (or an iterative rewrite); Java/C++ can overflow the default stack.
- **Assumes both nodes exist.** If `q` might be missing, returning `p` early would wrongly report `p`. Fix: don't short-circuit — count how many targets were actually found and return null if fewer than two (LC 1644).
- For **many** LCA queries on the same tree, O(n) per query is wasteful: use binary lifting or an Euler tour + sparse table (O(log n) or O(1) per query after preprocessing).
@@ .edgeCases
**One node is the ancestor of the other** (`p = 5, q = 4`): rule 2 returns `p` without searching below — correct, because a node is its own descendant.
**Targets on opposite sides of the root** (`p = 5, q = 1`): the root receives two reports → returns the root.
**Root is one of the targets** (`[1, 2]`, `p = 1, q = 2`): returns the root immediately.
**Skewed (linked-list-shaped) tree**: correct, but recursion depth equals `n` — watch the stack.
**Duplicate values**: the problem guarantees unique values; the code compares **node identity**, not values, so it would still be correct for the given node objects.
@@ .code
```go
// TreeNode: type TreeNode struct { Val int; Left, Right *TreeNode }

// lowestCommonAncestor: each call returns the LCA, the one target it found, or nil.
func lowestCommonAncestor(root, p, q *TreeNode) *TreeNode {
    if root == nil || root == p || root == q {
        return root // empty subtree, or "found one — it's me"
    }
    left := lowestCommonAncestor(root.Left, p, q)
    right := lowestCommonAncestor(root.Right, p, q)
    if left != nil && right != nil {
        return root // p and q are on different sides: I am the LCA
    }
    if left != nil {
        return left // pass the report up
    }
    return right
}
```
```python
# TreeNode has .val, .left, .right

def lowestCommonAncestor(root, p, q):
    if root is None or root is p or root is q:
        return root                        # empty subtree, or "found one — it's me"
    left = lowestCommonAncestor(root.left, p, q)
    right = lowestCommonAncestor(root.right, p, q)
    if left and right:
        return root                        # p and q on different sides: I am the LCA
    return left or right                   # pass the report up (or None)
```
```java
// TreeNode: int val; TreeNode left, right;
class Solution {
    public TreeNode lowestCommonAncestor(TreeNode root, TreeNode p, TreeNode q) {
        if (root == null || root == p || root == q) return root;   // empty, or found one
        TreeNode left = lowestCommonAncestor(root.left, p, q);
        TreeNode right = lowestCommonAncestor(root.right, p, q);
        if (left != null && right != null) return root;            // split: I am the LCA
        return left != null ? left : right;                        // pass the report up
    }
}
```
```cpp
// TreeNode: int val; TreeNode *left, *right;
class Solution {
public:
    TreeNode* lowestCommonAncestor(TreeNode* root, TreeNode* p, TreeNode* q) {
        if (!root || root == p || root == q) return root;          // empty, or found one
        TreeNode* left = lowestCommonAncestor(root->left, p, q);
        TreeNode* right = lowestCommonAncestor(root->right, p, q);
        if (left && right) return root;                            // split: I am the LCA
        return left ? left : right;                                // pass the report up
    }
};
```

@@ harness
```python pre
class TreeNode:
    def __init__(self, x):
        self.val = x
        self.left = None
        self.right = None
```
```python post
def build_tree(vals):
    root = TreeNode(vals[0])
    queue, head, i = [root], 0, 1
    while i < len(vals):
        node = queue[head]
        head += 1
        if vals[i] is not None:
            node.left = TreeNode(vals[i])
            queue.append(node.left)
        i += 1
        if i < len(vals) and vals[i] is not None:
            node.right = TreeNode(vals[i])
            queue.append(node.right)
        i += 1
    return root


def find_node(node, v):
    if node is None or node.val == v:
        return node
    return find_node(node.left, v) or find_node(node.right, v)


A = [3, 5, 1, 6, 2, 0, 8, None, None, 7, 4]
tests = [(A, 5, 1), (A, 5, 4), (A, 6, 4), (A, 7, 8), (A, 0, 8), ([1, 2], 1, 2), ([1, 2, 3, None, 4], 4, 3)]
for vals, pv, qv in tests:
    root = build_tree(vals)
    print(lowestCommonAncestor(root, find_node(root, pv), find_node(root, qv)).val)
```
```go pre
type TreeNode struct {
    Val   int
    Left  *TreeNode
    Right *TreeNode
}
```
```go post
import "fmt"

const null = -1 << 31

func buildTree(vals []int) *TreeNode {
    root := &TreeNode{Val: vals[0]}
    queue := []*TreeNode{root}
    head := 0
    for i := 1; i < len(vals); i += 2 {
        node := queue[head]
        head++
        if vals[i] != null {
            node.Left = &TreeNode{Val: vals[i]}
            queue = append(queue, node.Left)
        }
        if i+1 < len(vals) && vals[i+1] != null {
            node.Right = &TreeNode{Val: vals[i+1]}
            queue = append(queue, node.Right)
        }
    }
    return root
}

func findNode(node *TreeNode, v int) *TreeNode {
    if node == nil || node.Val == v {
        return node
    }
    if l := findNode(node.Left, v); l != nil {
        return l
    }
    return findNode(node.Right, v)
}

func main() {
    a := []int{3, 5, 1, 6, 2, 0, 8, null, null, 7, 4}
    tests := []struct {
        vals   []int
        pv, qv int
    }{{a, 5, 1}, {a, 5, 4}, {a, 6, 4}, {a, 7, 8}, {a, 0, 8}, {[]int{1, 2}, 1, 2}, {[]int{1, 2, 3, null, 4}, 4, 3}}
    for _, t := range tests {
        root := buildTree(t.vals)
        fmt.Println(lowestCommonAncestor(root, findNode(root, t.pv), findNode(root, t.qv)).Val)
    }
}
```
```java pre
class TreeNode {
    int val;
    TreeNode left, right;
    TreeNode(int x) { val = x; }
}
```
```java post
public class Main {
    static TreeNode buildTree(Integer[] vals) {
        TreeNode root = new TreeNode(vals[0]);
        java.util.List<TreeNode> queue = new java.util.ArrayList<>();
        queue.add(root);
        int head = 0;
        for (int i = 1; i < vals.length; i += 2) {
            TreeNode node = queue.get(head++);
            if (vals[i] != null) { node.left = new TreeNode(vals[i]); queue.add(node.left); }
            if (i + 1 < vals.length && vals[i + 1] != null) { node.right = new TreeNode(vals[i + 1]); queue.add(node.right); }
        }
        return root;
    }

    static TreeNode findNode(TreeNode node, int v) {
        if (node == null || node.val == v) return node;
        TreeNode l = findNode(node.left, v);
        return l != null ? l : findNode(node.right, v);
    }

    public static void main(String[] args) {
        Integer[] a = {3, 5, 1, 6, 2, 0, 8, null, null, 7, 4};
        Integer[][] trees = {a, a, a, a, a, {1, 2}, {1, 2, 3, null, 4}};
        int[][] pq = {{5, 1}, {5, 4}, {6, 4}, {7, 8}, {0, 8}, {1, 2}, {4, 3}};
        for (int t = 0; t < trees.length; t++) {
            TreeNode root = buildTree(trees[t]);
            System.out.println(new Solution().lowestCommonAncestor(root, findNode(root, pq[t][0]), findNode(root, pq[t][1])).val);
        }
    }
}
```
```cpp pre
#include <climits>
#include <vector>
using namespace std;

struct TreeNode {
    int val;
    TreeNode *left, *right;
    TreeNode(int x) : val(x), left(nullptr), right(nullptr) {}
};
```
```cpp post
#include <iostream>

const int NUL = INT_MIN;

TreeNode* buildTree(const vector<int>& vals) {
    TreeNode* root = new TreeNode(vals[0]);
    vector<TreeNode*> queue{root};
    size_t head = 0;
    for (size_t i = 1; i < vals.size(); i += 2) {
        TreeNode* node = queue[head++];
        if (vals[i] != NUL) { node->left = new TreeNode(vals[i]); queue.push_back(node->left); }
        if (i + 1 < vals.size() && vals[i + 1] != NUL) { node->right = new TreeNode(vals[i + 1]); queue.push_back(node->right); }
    }
    return root;
}

TreeNode* findNode(TreeNode* node, int v) {
    if (!node || node->val == v) return node;
    TreeNode* l = findNode(node->left, v);
    return l ? l : findNode(node->right, v);
}

int main() {
    vector<int> a = {3, 5, 1, 6, 2, 0, 8, NUL, NUL, 7, 4};
    vector<vector<int>> trees = {a, a, a, a, a, {1, 2}, {1, 2, 3, NUL, 4}};
    vector<pair<int, int>> pq = {{5, 1}, {5, 4}, {6, 4}, {7, 8}, {0, 8}, {1, 2}, {4, 3}};
    for (size_t t = 0; t < trees.size(); ++t) {
        TreeNode* root = buildTree(trees[t]);
        cout << Solution().lowestCommonAncestor(root, findNode(root, pq[t].first), findNode(root, pq[t].second))->val << "\n";
    }
}
```

@@ expected
3
5
5
3
1
1
1
