@@ meta
id: diameter-of-binary-tree
title: Diameter of Binary Tree
leetcode: 543
difficulty: Easy
pattern: 56-diameter-of-tree
related: 55-tree-height, 53-tree-dfs, 60-tree-dp

@@ statement
Given the `root` of a binary tree, return the length of its **diameter**.

The diameter is the length of the **longest path between any two nodes** in the tree. The length of a path is the number of **edges** on it (not the number of nodes). The path does **not** have to pass through the root, and it may go up from one node and back down to another.

@@ examples
**Example 1**
```text
        1
       / \
      2   3
     / \
    4   5

Input:  root = [1, 2, 3, 4, 5]
Output: 3
Why:    The path 4 → 2 → 1 → 3 (or 5 → 2 → 1 → 3) has 3 edges.
```

**Example 2**
```text
    1
   /
  2

Input:  root = [1, 2]
Output: 1
```

**Example 3**
```text
             1
            / \
           2   3
          / \
         4   5
        /     \
       6       7
      /         \
     8           9

Input:  root = [1,2,3,4,5,null,null,6,null,null,7,8,null,null,9]
Output: 6
Why:    8 → 6 → 4 → 2 → 5 → 7 → 9 has 6 edges. It bends at node 2, NOT at the root.
```

@@ constraints
- The number of nodes is in the range `[1, 10^4]`.
- `-100 <= Node.val <= 100`

@@ recognition
This is the **Diameter of Tree** pattern. Every path in a tree has exactly one **highest node** — the place where it "bends". At that node, the path goes down into the left subtree as far as it can and down into the right subtree as far as it can. So:

> longest path bending at `v` = (height of `v`'s left subtree) + (height of `v`'s right subtree)

The diameter is the best value of that over all nodes. The pattern's trick is to compute every node's heights **bottom-up in one post-order DFS**, and keep a running "best answer" on the side — because the value each node returns to its parent (its height) is **not** the same as the value we're maximizing (a bent path).

@@ signals
- "Longest path between **any two nodes**" in a tree.
- "The path **may or may not pass through the root**."
- The answer at a node combines **both** children (left + right), but the parent can only use **one** side.
- Tree-height questions with a twist: "max path sum", "longest same-value path".

@@ recognize
Ask yourself: **"Does the best answer *bend* at some node, using both children — while the parent can only extend a *straight* path from one child?"** If yes, write one post-order DFS that **returns** the straight-line value (height, best one-sided sum…) and **updates a global best** with the bent value (left + right).

The same shape in disguise:
- *Binary Tree Maximum Path Sum* — return the best one-sided sum (ignore negative sides), update best with `left + node + right`.
- *Longest Univalue Path* — return the longest same-value arm, update best with both arms when values match.
- *Diameter of N-ary Tree* — combine the **two tallest** children instead of left + right.

@@ interview
**You (clarify):** "Is the length counted in edges or nodes? Must the path go through the root?" — *Edges. It doesn't have to go through the root.*

**You (brute force first):** "Every path bends at one topmost node, and the longest path bending at a node is its left height plus its right height. So for every node I'll compute both heights from scratch and take the max. Each height computation walks a whole subtree, so on a skewed tree — basically a linked list — that's O(n²)."

**You (find the bottleneck):** "I'm recomputing the same heights over and over. The height of a node's subtree is computed once for its parent, once for its grandparent, and so on up the tree."

**You (better):** "I could compute every height once in a post-order pass and store it in a hash map, then do a second pass reading `map[left] + map[right]` at each node. That's O(n) time, but O(n) extra memory and two traversals."

**Interviewer:** "Can you do it in one pass without the map?"

**You (the idea):** "Yes. The post-order DFS already *has* both children's heights in hand at the moment it computes a node's height. So right there I update `best = max(best, left + right)` and return `1 + max(left, right)` to the parent. One traversal, no map."

**You (complexity):** "Each node is visited once with O(1) work → O(n) time. The only extra memory is the recursion stack, O(h) — O(log n) for a balanced tree, O(n) for a skewed one."

**You (test):** "For `[1,2,3,4,5]`: leaves 4, 5, 3 return height 1 with best 0. Node 2 sees left 1 + right 1 → best 2, returns 2. Node 1 sees left 2 + right 1 → best 3. Answer 3. ✓"

@@ approach brute
@@ .title
Heights from scratch at every node
@@ .summary
At each node, recompute both heights
@@ .goal
Turn "longest path anywhere in the tree" into something we can compute, and get a correct answer before caring about speed.
@@ .intuition
Pick any path in a tree and look at its **highest** node. The path comes up from one side, touches that node, and goes down the other side (or stops there). So every path "bends" at exactly one node.

If the path bends at node `v`, the longest it can be is: go as deep as possible on the left + go as deep as possible on the right. "As deep as possible" is just the **height** of that subtree.

So the simplest plan is: **try every node as the bend point**. For each node, compute the height of its left subtree and its right subtree (each with a fresh recursive walk) and add them. The biggest sum anywhere is the diameter.

We measure height in **nodes**: `height(null) = 0`, a leaf has height 1. Then `height(left) + height(right)` is exactly the number of **edges** in the longest path bending at `v` (each node below `v` on the path adds one edge).
@@ .steps
Write `height(node)`: return 0 for null, else `1 + max(height(left), height(right))`.
Write `diameter(node)`: return 0 for null.
At `node`, compute `through = height(node.left) + height(node.right)` — the best path bending here.
Recursively compute `diameter(node.left)` and `diameter(node.right)` — the best paths bending lower down.
Return the maximum of those three numbers.
@@ .whyWorks
Every path has exactly one highest node `v`, and its length is at most `height(v.left) + height(v.right)` (each half can't go deeper than the subtree's height). That bound is reached by walking down the deepest branch on each side. So the diameter equals the maximum of `height(v.left) + height(v.right)` over all nodes `v`.

The recursion `diameter(node)` considers `node` itself and then recurses into both children, so every node in the tree is considered as the bend point exactly once. The maximum over all of them is returned.
@@ .dryRun
```text
        1
       / \
      2   3
     / \
    4   5
```

| node (bend point) | height(left) | height(right) | through = left + right | nodes walked by these two height calls |
|---|---|---|---|---|
| 1 | height(2) = 2 | height(3) = 1 | **3** | 3 + 1 = 4 |
| 2 | height(4) = 1 | height(5) = 1 | 2 | 1 + 1 = 2 |
| 4 | 0 | 0 | 0 | 0 |
| 5 | 0 | 0 | 0 | 0 |
| 3 | 0 | 0 | 0 | 0 |

Maximum over all rows = **3**.

Notice the waste: nodes 4 and 5 are walked once for `height(2)` (from node 1) and again for `height(4)` / `height(5)` (from node 2). Now picture a skewed tree (a chain) with `n` nodes:

```text
1
 \
  2
   \
    3        height calls walk (n−1) + (n−2) + … + 1 + 0 nodes
     \       ≈ n²/2 in total
      4
```
@@ .time
O(n²)
@@ .space
O(h)
@@ .complexity
- `height(v)` visits every node in `v`'s subtree once → O(size of subtree).
- `diameter` calls `height` on both children of **every** node. So a node at depth `d` is walked once for each of its `d` ancestors.
- Total work = sum of depths of all nodes. In a **balanced** tree that's O(n log n). In a **skewed** tree (a chain), depths are `0, 1, 2, …, n−1`, so the total is `n(n−1)/2` → **O(n²)** worst case.

For `n = 10⁴` in a chain that's about **50 million** node visits.

Space: no extra data structures, but the recursion goes as deep as the tree height `h` → **O(h)** (up to O(n) for a chain).
@@ .bottleneck
The same heights are computed again and again. `height(4)` is computed when node 2 asks for it, when node 1 asks for `height(2)`, and would be again for every further ancestor. The height of a subtree **never changes**, yet we recompute it once per ancestor.

That's classic overlapping work: the answer for a subtree is a fixed fact, but we treat it as a fresh question each time.
@@ .improve
Compute each node's height **once** and remember it. A post-order traversal (children before parent) computes every height bottom-up in one pass; store them in a hash map `node → height`. Then a second pass can read `map[left] + map[right]` at every node in O(1).
@@ .code
```go
// Definition for a binary tree node (provided by the judge):
// type TreeNode struct { Val int; Left *TreeNode; Right *TreeNode }

// height counts nodes on the longest downward path (null = 0, leaf = 1).
func height(node *TreeNode) int {
    if node == nil {
        return 0
    }
    return 1 + max(height(node.Left), height(node.Right))
}

// diameterOfBinaryTree tries every node as the bend point, recomputing heights each time.
func diameterOfBinaryTree(root *TreeNode) int {
    if root == nil {
        return 0
    }
    through := height(root.Left) + height(root.Right) // longest path bending HERE
    return max(through, max(diameterOfBinaryTree(root.Left), diameterOfBinaryTree(root.Right)))
}
```
```python
# Definition for a binary tree node (provided by the judge):
# class TreeNode:
#     def __init__(self, val=0, left=None, right=None): ...

def height(node):
    # Nodes on the longest downward path (None = 0, leaf = 1).
    if not node:
        return 0
    return 1 + max(height(node.left), height(node.right))

def diameterOfBinaryTree(root):
    if not root:
        return 0
    through = height(root.left) + height(root.right)   # longest path bending HERE
    return max(through, diameterOfBinaryTree(root.left), diameterOfBinaryTree(root.right))
```
```java
// Definition for a binary tree node (provided by the judge):
// class TreeNode { int val; TreeNode left, right; }

class Solution {
    public int diameterOfBinaryTree(TreeNode root) {
        if (root == null) return 0;
        int through = height(root.left) + height(root.right);   // longest path bending HERE
        return Math.max(through, Math.max(diameterOfBinaryTree(root.left), diameterOfBinaryTree(root.right)));
    }

    // Nodes on the longest downward path (null = 0, leaf = 1).
    private int height(TreeNode node) {
        if (node == null) return 0;
        return 1 + Math.max(height(node.left), height(node.right));
    }
}
```
```cpp
// Definition for a binary tree node (provided by the judge):
// struct TreeNode { int val; TreeNode *left, *right; };
#include <algorithm>
using namespace std;

class Solution {
public:
    int diameterOfBinaryTree(TreeNode* root) {
        if (!root) return 0;
        int through = height(root->left) + height(root->right);  // longest path bending HERE
        return max({through, diameterOfBinaryTree(root->left), diameterOfBinaryTree(root->right)});
    }

private:
    // Nodes on the longest downward path (null = 0, leaf = 1).
    int height(TreeNode* node) {
        if (!node) return 0;
        return 1 + max(height(node->left), height(node->right));
    }
};
```

@@ approach better
@@ .title
Memoize heights, then scan every node
@@ .summary
Store heights in a map; second pass
@@ .goal
Never compute the same height twice. Pay for each subtree's height exactly once, then answer every "bend here" question by lookup.
@@ .intuition
**What was wasteful?** A subtree's height is a fixed fact, but the brute force recomputed it for every ancestor.

**The fix: memoization.** Do one **post-order** traversal (left child, right child, then the node itself). When we reach a node, both children's heights are already known, so its own height is `1 + max(leftHeight, rightHeight)` — O(1) work. Store it in a hash map `node → height`.

Then do a **second traversal** over all nodes. At each node read `heights[left] + heights[right]` from the map (a missing child counts as 0) and keep the maximum.

Each node's height is computed exactly once, so the whole thing is linear.
@@ .steps
Create an empty hash map `heights` from node to height.
Pass 1 (post-order): for each node, after visiting both children, store `heights[node] = 1 + max(heights[left], heights[right])` (null children count as 0).
Pass 2: visit every node again; compute `heights[left] + heights[right]` (null → 0).
Keep the maximum of those sums in `best`.
Return `best`.
@@ .whyWorks
Post-order guarantees that when we compute a node's height, both children's heights are already stored — so every stored value is the true height (by induction from the leaves up). Pass 2 then evaluates exactly the same quantity as the brute force, `height(left) + height(right)`, at every node, just reading it from the map instead of recomputing it. Same values, same maximum → same correct answer.
@@ .dryRun
```text
        1
       / \
      2   3
     / \
    4   5
```

**Pass 1 — post-order fills the map** (children before parents):

| visit order | node | left height | right height | heights[node] |
|---|---|---|---|---|
| 1 | 4 | 0 | 0 | 1 |
| 2 | 5 | 0 | 0 | 1 |
| 3 | 2 | 1 | 1 | 2 |
| 4 | 3 | 0 | 0 | 1 |
| 5 | 1 | 2 | 1 | 3 |

**Pass 2 — read the map at every node:**

| node | heights[left] + heights[right] | best |
|---|---|---|
| 1 | 2 + 1 = 3 | 3 |
| 2 | 1 + 1 = 2 | 3 |
| 4 | 0 + 0 = 0 | 3 |
| 5 | 0 + 0 = 0 | 3 |
| 3 | 0 + 0 = 0 | 3 |

Answer: **3**. Every node was processed exactly once per pass.
@@ .time
O(n)
@@ .space
O(n)
@@ .complexity
- Pass 1 visits each node once, doing O(1) work plus O(1) average map operations → **O(n)**.
- Pass 2 visits each node once with two O(1) lookups → **O(n)**.
- Total: **O(n)** — for a 10⁴-node chain that's ~2·10⁴ steps instead of ~5·10⁷.

Space: the map stores one entry per node → **O(n)**, plus the recursion stack **O(h)**. Overall **O(n)**.
@@ .tradeoffs
- **Time drops from O(n²) to O(n)** — the big win.
- **Costs O(n) extra memory** for the map, even for a perfectly balanced tree where the brute force only needed O(log n) stack.
- **Two traversals** and hashing overhead on every node — slower in practice than a single plain DFS.
- The time complexity is already the same class as the optimal solution; what's left to improve is memory and the number of passes.
@@ .bottleneck
Look at pass 1 at the moment it computes `heights[node]`: it **already has** the left and right heights in hand. That's exactly what pass 2 needs to compute `left + right` at this node. We store the numbers in a map only to read them back later — the map and the second pass exist for no reason.
@@ .improve
Merge the two passes. In the single post-order DFS, right after getting the left and right heights, update `best = max(best, left + right)` — then return `1 + max(left, right)` to the parent. The parent gets its height from the return value, so no map is needed at all.
@@ .code
```go
// Definition for a binary tree node (provided by the judge):
// type TreeNode struct { Val int; Left *TreeNode; Right *TreeNode }

// diameterOfBinaryTree stores every height once (pass 1), then reads them (pass 2).
func diameterOfBinaryTree(root *TreeNode) int {
    heights := make(map[*TreeNode]int) // a nil key is never stored, so it reads as 0

    var fill func(node *TreeNode)
    fill = func(node *TreeNode) { // post-order: children first
        if node == nil {
            return
        }
        fill(node.Left)
        fill(node.Right)
        heights[node] = 1 + max(heights[node.Left], heights[node.Right])
    }
    fill(root)

    best := 0
    var scan func(node *TreeNode)
    scan = func(node *TreeNode) {
        if node == nil {
            return
        }
        best = max(best, heights[node.Left]+heights[node.Right])
        scan(node.Left)
        scan(node.Right)
    }
    scan(root)
    return best
}
```
```python
# Definition for a binary tree node (provided by the judge):
# class TreeNode:
#     def __init__(self, val=0, left=None, right=None): ...

def diameterOfBinaryTree(root):
    heights = {}                           # node -> height; missing (None) reads as 0

    def fill(node):                        # post-order: children first
        if not node:
            return
        fill(node.left)
        fill(node.right)
        heights[node] = 1 + max(heights.get(node.left, 0), heights.get(node.right, 0))

    fill(root)

    best = 0
    stack = [root]                         # pass 2: visit every node, read the map
    while stack:
        node = stack.pop()
        if not node:
            continue
        best = max(best, heights.get(node.left, 0) + heights.get(node.right, 0))
        stack.append(node.left)
        stack.append(node.right)
    return best
```
```java
// Definition for a binary tree node (provided by the judge):
// class TreeNode { int val; TreeNode left, right; }
import java.util.*;

class Solution {
    private final Map<TreeNode, Integer> heights = new HashMap<>();
    private int best = 0;

    public int diameterOfBinaryTree(TreeNode root) {
        fill(root);    // pass 1: every height, once
        scan(root);    // pass 2: left + right at every node
        return best;
    }

    private int h(TreeNode node) {                        // null reads as 0
        return node == null ? 0 : heights.get(node);
    }

    private void fill(TreeNode node) {                    // post-order: children first
        if (node == null) return;
        fill(node.left);
        fill(node.right);
        heights.put(node, 1 + Math.max(h(node.left), h(node.right)));
    }

    private void scan(TreeNode node) {
        if (node == null) return;
        best = Math.max(best, h(node.left) + h(node.right));
        scan(node.left);
        scan(node.right);
    }
}
```
```cpp
// Definition for a binary tree node (provided by the judge):
// struct TreeNode { int val; TreeNode *left, *right; };
#include <algorithm>
#include <unordered_map>
using namespace std;

class Solution {
public:
    int diameterOfBinaryTree(TreeNode* root) {
        fill(root);    // pass 1: every height, once
        scan(root);    // pass 2: left + right at every node
        return best;
    }

private:
    unordered_map<TreeNode*, int> heights;
    int best = 0;

    int h(TreeNode* node) { return node ? heights[node] : 0; }   // null reads as 0

    void fill(TreeNode* node) {                           // post-order: children first
        if (!node) return;
        fill(node->left);
        fill(node->right);
        heights[node] = 1 + max(h(node->left), h(node->right));
    }

    void scan(TreeNode* node) {
        if (!node) return;
        best = max(best, h(node->left) + h(node->right));
        scan(node->left);
        scan(node->right);
    }
};
```

@@ approach optimal
@@ .title
One post-order DFS: return height, track best
@@ .summary
DFS returns height; update best = L + R
@@ .goal
Compute every node's "bend here" value **at the same moment** we compute its height — one traversal, no map: **O(n) time, O(h) space**.
@@ .insight
A node needs two **different** things from its children: the parent wants a **straight** path (only one side can be extended upward — that's the height), while the answer wants a **bent** path (both sides — `left + right`). One DFS can serve both: **return** the height to the parent, and **record** `left + right` in an outside variable `best`.
@@ .intuition
Imagine every node in the tree asking its two children one question: *"How far down can you go?"* Each child answers with a number (its height).

With both answers in hand, the node does two things:
1. **For the global record:** "If the longest path bent right here, it would be `left + right` edges long." Compare with `best` and keep the larger.
2. **For its parent:** "The farthest *I* can go down is `1 + max(left, right)`." Only one side, because a path coming from the parent can't go down both sides.

Because children must answer before the parent can, this is a **post-order** traversal: left, right, then the node. Every node does O(1) work, once.
@@ .steps
Set `best = 0` (a variable outside the recursion).
Define `depth(node)`: if `node` is null, return 0.
Compute `left = depth(node.left)` and `right = depth(node.right)`.
Update `best = max(best, left + right)` — the longest path bending at this node.
Return `1 + max(left, right)` — the height of this subtree, for the parent.
Call `depth(root)` and return `best`.
@@ .whyWorks
**What `depth` returns:** by induction from the leaves up, `depth(node)` returns the height of `node`'s subtree in nodes: null returns 0, and a node returns `1 + max` of its children's (correct, by induction) heights.

**What `best` holds:** at each node, before returning, we compare `best` with `depth(left) + depth(right)` — exactly the length (in edges) of the longest path whose highest point is this node. Every node is visited once, so every possible bend point is checked. Every path has exactly one highest node, so the longest path in the tree is among the values checked, and `best` ends up equal to it.

This is the brute force's formula, `max over v of height(v.left) + height(v.right)`, evaluated with each height computed only once.
@@ .dryRun
```text
        1
       / \
      2   3
     / \
    4   5
```

Post-order trace (a node finishes only after both children):

| finishes | left | right | left + right | best after | returns 1 + max(left, right) |
|---|---|---|---|---|---|
| 4 | 0 | 0 | 0 | 0 | 1 |
| 5 | 0 | 0 | 0 | 0 | 1 |
| 2 | 1 | 1 | 2 | 2 | 2 |
| 3 | 0 | 0 | 0 | 2 | 1 |
| 1 | 2 | 1 | **3** | **3** | 3 |

Answer: **3**.

**When the best path does NOT pass through the root:**

```text
             1                 returns: 8→1, 6→2, 4→3, 9→1, 7→2, 5→3
            / \
           2   3               at node 2: left = 3 (via 4,6,8), right = 3 (via 5,7,9)
          / \                             best = 3 + 3 = 6, returns 4
         4   5                 at node 3: best stays 6, returns 1
        /     \                at node 1: left = 4, right = 1 → 4 + 1 = 5 < 6
       6       7
      /         \              answer = 6  (path 8-6-4-2-5-7-9, bending at 2)
     8           9
```

This is why `best` is a separate variable: the root's own `left + right` (5) is **not** the answer.
@@ .time
O(n)
@@ .space
O(h)
@@ .complexity
- `depth` is called once per node (and once per null child — at most `n + 1` of those).
- Each call does O(1) work besides its recursive calls.
- Total: **O(n)** time, in a **single** traversal with no hashing.

Space: no map. The only memory is the recursion stack, as deep as the tree's height `h` → **O(h)**: about `log₂ n ≈ 14` frames for a balanced 10⁴-node tree, and up to `n` frames for a chain.
@@ .bottleneck
- O(n) time is optimal: an unseen node might be the end of the longest path, so every node must be visited.
- **Recursion depth** is O(h). For a 10⁴-node chain that's 10⁴ frames — fine in Java/C++/Go, but past Python's default limit of 1000 (raise it with `sys.setrecursionlimit`, or convert to an iterative post-order with an explicit stack; the space stays O(h)).
- `best` is shared state outside the recursion. In a functional style you can return a pair `(height, bestInSubtree)` instead.
@@ .edgeCases
**Single node**: `depth` returns 1, `left + right = 0` → diameter 0 (zero edges).
**Two nodes** (`[1, 2]`): at node 1, left = 1, right = 0 → diameter 1.
**Skewed tree (a chain)**: the path is the chain itself, bending at the top: `left + right = (n − 1) + 0`. Recursion depth is n.
**Best path avoids the root**: handled because `best` is updated at **every** node, not just the root.
**Counting nodes instead of edges**: a path with `k` nodes has `k − 1` edges. With height-in-nodes (`null = 0`), `left + right` is already in edges — don't add 1.
**Negative node values**: the values are irrelevant; only the shape matters.
@@ .code
```go
// Definition for a binary tree node (provided by the judge):
// type TreeNode struct { Val int; Left *TreeNode; Right *TreeNode }

// diameterOfBinaryTree: one post-order DFS that returns heights and records the best bend.
func diameterOfBinaryTree(root *TreeNode) int {
    best := 0
    var depth func(node *TreeNode) int
    depth = func(node *TreeNode) int {
        if node == nil {
            return 0
        }
        left := depth(node.Left)
        right := depth(node.Right)
        best = max(best, left+right) // longest path bending HERE (in edges)
        return 1 + max(left, right)  // the parent can only extend one side
    }
    depth(root)
    return best
}
```
```python
# Definition for a binary tree node (provided by the judge):
# class TreeNode:
#     def __init__(self, val=0, left=None, right=None): ...

def diameterOfBinaryTree(root):
    best = 0

    def depth(node):
        nonlocal best
        if not node:
            return 0
        left = depth(node.left)
        right = depth(node.right)
        best = max(best, left + right)     # longest path bending HERE (in edges)
        return 1 + max(left, right)        # the parent can only extend one side

    depth(root)
    return best
```
```java
// Definition for a binary tree node (provided by the judge):
// class TreeNode { int val; TreeNode left, right; }

class Solution {
    private int best = 0;

    public int diameterOfBinaryTree(TreeNode root) {
        depth(root);
        return best;
    }

    private int depth(TreeNode node) {
        if (node == null) return 0;
        int left = depth(node.left);
        int right = depth(node.right);
        best = Math.max(best, left + right);      // longest path bending HERE (in edges)
        return 1 + Math.max(left, right);         // the parent can only extend one side
    }
}
```
```cpp
// Definition for a binary tree node (provided by the judge):
// struct TreeNode { int val; TreeNode *left, *right; };
#include <algorithm>
using namespace std;

class Solution {
public:
    int diameterOfBinaryTree(TreeNode* root) {
        depth(root);
        return best;
    }

private:
    int best = 0;

    int depth(TreeNode* node) {
        if (!node) return 0;
        int left = depth(node->left);
        int right = depth(node->right);
        best = max(best, left + right);           // longest path bending HERE (in edges)
        return 1 + max(left, right);              // the parent can only extend one side
    }
};
```

@@ harness
```python pre
class TreeNode:
    def __init__(self, val=0, left=None, right=None):
        self.val = val
        self.left = left
        self.right = right
```
```python post
def build(vals):
    # Level-order with None markers, like LeetCode's [1,2,null,3].
    if not vals or vals[0] is None:
        return None
    root = TreeNode(vals[0])
    queue, i = [root], 1
    for node in queue:
        if i >= len(vals):
            break
        if vals[i] is not None:
            node.left = TreeNode(vals[i])
            queue.append(node.left)
        i += 1
        if i < len(vals) and vals[i] is not None:
            node.right = TreeNode(vals[i])
            queue.append(node.right)
        i += 1
    return root

N = None
tests = [
    [1, 2, 3, 4, 5],
    [1, 2],
    [1],
    [1, 2, N, 3, N, 4],
    [1, 2, 3, 4, 5, N, N, 6, N, N, 7, 8, N, N, 9],
    [4, -7, -3, N, N, -9, -3, 9, -7, -4, N, 6, N, -6, -6, N, N, 0, 6, 5, N, 9, N, N, -1, -4, N, N, N, -2],
]
for vals in tests:
    print(diameterOfBinaryTree(build(vals)))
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

const N = -1 << 31 // "null" marker in level-order input

func build(vals []int) *TreeNode {
    if len(vals) == 0 || vals[0] == N {
        return nil
    }
    root := &TreeNode{Val: vals[0]}
    queue := []*TreeNode{root}
    i := 1
    for len(queue) > 0 && i < len(vals) {
        node := queue[0]
        queue = queue[1:]
        if vals[i] != N {
            node.Left = &TreeNode{Val: vals[i]}
            queue = append(queue, node.Left)
        }
        i++
        if i < len(vals) && vals[i] != N {
            node.Right = &TreeNode{Val: vals[i]}
            queue = append(queue, node.Right)
        }
        i++
    }
    return root
}

func main() {
    tests := [][]int{
        {1, 2, 3, 4, 5},
        {1, 2},
        {1},
        {1, 2, N, 3, N, 4},
        {1, 2, 3, 4, 5, N, N, 6, N, N, 7, 8, N, N, 9},
        {4, -7, -3, N, N, -9, -3, 9, -7, -4, N, 6, N, -6, -6, N, N, 0, 6, 5, N, 9, N, N, -1, -4, N, N, N, -2},
    }
    for _, t := range tests {
        fmt.Println(diameterOfBinaryTree(build(t)))
    }
}
```
```java pre
class TreeNode {
    int val;
    TreeNode left, right;
    TreeNode(int val) { this.val = val; }
}
```
```java post
public class Main {
    static TreeNode build(Integer[] vals) {
        if (vals.length == 0 || vals[0] == null) return null;
        TreeNode root = new TreeNode(vals[0]);
        java.util.ArrayDeque<TreeNode> queue = new java.util.ArrayDeque<>();
        queue.add(root);
        int i = 1;
        while (!queue.isEmpty() && i < vals.length) {
            TreeNode node = queue.poll();
            if (vals[i] != null) { node.left = new TreeNode(vals[i]); queue.add(node.left); }
            i++;
            if (i < vals.length && vals[i] != null) { node.right = new TreeNode(vals[i]); queue.add(node.right); }
            i++;
        }
        return root;
    }

    public static void main(String[] args) {
        Integer N = null;
        Integer[][] tests = {
            {1, 2, 3, 4, 5},
            {1, 2},
            {1},
            {1, 2, N, 3, N, 4},
            {1, 2, 3, 4, 5, N, N, 6, N, N, 7, 8, N, N, 9},
            {4, -7, -3, N, N, -9, -3, 9, -7, -4, N, 6, N, -6, -6, N, N, 0, 6, 5, N, 9, N, N, -1, -4, N, N, N, -2},
        };
        for (Integer[] t : tests) System.out.println(new Solution().diameterOfBinaryTree(build(t)));
    }
}
```
```cpp pre
#include <climits>
#include <iostream>
#include <queue>
#include <vector>
using namespace std;

struct TreeNode {
    int val;
    TreeNode *left, *right;
    TreeNode(int x) : val(x), left(nullptr), right(nullptr) {}
};
```
```cpp post
const int N = INT_MIN;   // "null" marker in level-order input

TreeNode* build(const vector<int>& vals) {
    if (vals.empty() || vals[0] == N) return nullptr;
    TreeNode* root = new TreeNode(vals[0]);
    queue<TreeNode*> q;
    q.push(root);
    size_t i = 1;
    while (!q.empty() && i < vals.size()) {
        TreeNode* node = q.front();
        q.pop();
        if (vals[i] != N) { node->left = new TreeNode(vals[i]); q.push(node->left); }
        ++i;
        if (i < vals.size() && vals[i] != N) { node->right = new TreeNode(vals[i]); q.push(node->right); }
        ++i;
    }
    return root;
}

int main() {
    vector<vector<int>> tests = {
        {1, 2, 3, 4, 5},
        {1, 2},
        {1},
        {1, 2, N, 3, N, 4},
        {1, 2, 3, 4, 5, N, N, 6, N, N, 7, 8, N, N, 9},
        {4, -7, -3, N, N, -9, -3, 9, -7, -4, N, 6, N, -6, -6, N, N, 0, 6, 5, N, 9, N, N, -1, -4, N, N, N, -2},
    };
    for (auto& t : tests) cout << Solution().diameterOfBinaryTree(build(t)) << "\n";
}
```

@@ expected
3
1
0
3
6
8
