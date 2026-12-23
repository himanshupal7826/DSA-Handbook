/* =====================================================================
 * pattern-relations.js — "Related Patterns": pairs of patterns that are easy
 * to confuse, with how to tell them apart and when to choose which.
 * Pure data; references pattern slugs from patterns-data.js.
 *
 *   a, b      : pattern slugs
 *   title     : short name for the pair
 *   shared    : what they have in common (why people confuse them)
 *   chooseA   : pick A when…        chooseB : pick B when…
 *   test      : the single question that decides it
 *   trap      : the classic mistake
 *   examples  : { a: [LeetCode problems], b: [...] }
 * ===================================================================== */
window.DSA_PATTERN_RELATIONS = [
  {
    a: "14-variable-window", b: "06-opposite-two-pointers",
    title: "Sliding Window vs Two Pointers",
    shared: "Both move two indices through an array in O(n) and never step backwards. A sliding window IS a same-direction two-pointer technique.",
    chooseA: "You care about a contiguous subarray/substring and a property of everything inside it (sum, distinct count, character counts). Both pointers move left → right; the window grows on the right and shrinks on the left.",
    chooseB: "You care about a pair of elements (usually at the two ends) in sorted or symmetric data — pair sums, palindromes, container area. Pointers start at opposite ends and converge.",
    test: "Does the answer depend on every element between the pointers (window) or only on the two elements at the pointers (opposite two pointers)?",
    trap: "Using converging pointers on unsorted data for a pair-sum — the 'move the smaller side' logic is only valid when the data is sorted.",
    examples: { a: ["3 Longest Substring Without Repeating", "209 Minimum Size Subarray Sum", "76 Minimum Window Substring"], b: ["167 Two Sum II", "125 Valid Palindrome", "11 Container With Most Water"] }
  },
  {
    a: "19-subarray-sum-window", b: "03-prefix-sum",
    title: "Sliding Window vs Prefix Sum (+ Hash Map)",
    shared: "Both answer 'subarray with sum …' questions in linear time.",
    chooseA: "All numbers are non-negative, so extending the window never decreases the sum and shrinking never increases it — the window's validity is monotonic.",
    chooseB: "Numbers can be negative or zero matters, or you must COUNT subarrays with an exact sum. Use prefix[j] − prefix[i] = k and a hash map of earlier prefix sums.",
    test: "Can adding an element make the sum smaller? If yes, the window can't know when to shrink — switch to prefix sums.",
    trap: "Applying a shrinking window to LeetCode 560 (Subarray Sum Equals K) — negatives break it.",
    examples: { a: ["209 Minimum Size Subarray Sum", "713 Subarray Product Less Than K"], b: ["560 Subarray Sum Equals K", "974 Subarray Sums Divisible by K", "525 Contiguous Array"] }
  },
  {
    a: "03-prefix-sum", b: "02-hashmap-lookup",
    title: "Prefix Sum vs Hashing",
    shared: "Prefix-sum problems with an exact target are really 'have I seen value X before?' lookups — the hash map is what makes them O(n).",
    chooseA: "You need range sums over a static array (many queries) — a prefix array alone gives O(1) per query, no hashing needed.",
    chooseB: "You need to find a matching earlier value (a complement, a repeated prefix, a duplicate). Store what you've seen; look up what you need.",
    test: "Is the question 'what is the sum of range [l, r]?' (prefix array) or 'does an earlier position exist with value X?' (hash map — possibly of prefix sums)?",
    trap: "Forgetting to seed the map with {0: 1} (or {0: -1} for lengths) when combining them — you miss subarrays that start at index 0.",
    examples: { a: ["303 Range Sum Query", "238 Product Except Self", "724 Pivot Index"], b: ["1 Two Sum", "217 Contains Duplicate", "560 Subarray Sum Equals K (both)"] }
  },
  {
    a: "20-classic-binary-search", b: "25-binary-search-on-answer",
    title: "Binary Search vs Binary Search on Answer",
    shared: "Both halve a search space using a monotonic yes/no decision, in O(log range) steps.",
    chooseA: "You search for a position in a sorted array (an index, an insertion point, a boundary).",
    chooseB: "The array isn't what you search — the ANSWER is a number in a range (speed, capacity, days, max sum) and you can write feasible(x) that is false…false, true…true.",
    test: "Am I searching an index in given sorted data, or guessing an answer value and checking whether it works?",
    trap: "On-answer: getting the search bounds wrong (lo must be a possible answer, hi must be feasible) or using float division in the feasibility check.",
    examples: { a: ["704 Binary Search", "35 Search Insert Position", "34 First and Last Position"], b: ["875 Koko Eating Bananas", "1011 Ship Within Days", "410 Split Array Largest Sum"] }
  },
  {
    a: "62-graph-dfs", b: "69-subsets",
    title: "DFS vs Backtracking",
    shared: "Backtracking IS a DFS — over a tree of choices instead of a given graph. Both recurse deep before going wide.",
    chooseA: "You explore an existing structure (grid, graph, tree) and each node is visited once — mark visited and never unmark. O(V + E).",
    chooseB: "You build candidates (subsets, permutations, placements) and must try alternatives — choose → explore → UN-choose so the same state can be reused by other branches. Exponential by nature.",
    test: "After returning from a branch, do I need to undo my change so another branch can use that element/cell again? If yes → backtracking.",
    trap: "In grid word search (79), forgetting to restore the cell after exploring — it's backtracking, not plain DFS, because paths may reuse cells across branches.",
    examples: { a: ["200 Number of Islands", "547 Number of Provinces", "695 Max Area of Island"], b: ["78 Subsets", "46 Permutations", "79 Word Search", "51 N-Queens"] }
  },
  {
    a: "61-graph-bfs", b: "65-dijkstra",
    title: "BFS vs Shortest Path (Dijkstra)",
    shared: "Both find shortest paths by expanding the closest frontier first.",
    chooseA: "Every edge costs the same (unweighted grid, word ladder, minimum moves). A plain queue already pops nodes in distance order. O(V + E).",
    chooseB: "Edges have different non-negative weights. A FIFO queue no longer pops the closest node — a min-heap does. O(E log V).",
    test: "Are all edge weights equal? Equal → BFS. Non-negative but different → Dijkstra. Only 0/1 → 0-1 BFS with a deque. Negative → Bellman-Ford.",
    trap: "Running BFS on a weighted graph (it finds fewest edges, not cheapest path), or Dijkstra with negative edges.",
    examples: { a: ["994 Rotting Oranges", "127 Word Ladder", "1091 Shortest Path in Binary Matrix"], b: ["743 Network Delay Time", "1631 Path With Minimum Effort", "787 Cheapest Flights (bounded)"] }
  },
  {
    a: "65-dijkstra", b: "66-bellman-ford",
    title: "Dijkstra vs Bellman-Ford",
    shared: "Both are single-source shortest path algorithms built on edge relaxation.",
    chooseA: "All weights are non-negative and the graph is large — O(E log V) with a heap.",
    chooseB: "Negative weights exist, you must detect a negative cycle, or the path is limited to at most k edges (run k rounds). O(V · E).",
    test: "Any negative edge, or an 'at most k stops' limit? → Bellman-Ford. Otherwise Dijkstra.",
    trap: "Assuming a node popped from Dijkstra's heap is final when negative edges exist — it isn't.",
    examples: { a: ["743 Network Delay Time", "1514 Path with Maximum Probability"], b: ["787 Cheapest Flights Within K Stops", "Negative-cycle detection"] }
  },
  {
    a: "43-top-k-elements", b: "45-two-heaps",
    title: "Heap: Top K vs Two Heaps",
    shared: "Both keep a heap so the 'best' element is always O(1) away and updates cost O(log n).",
    chooseA: "You need the k largest/smallest/most frequent. Keep a size-k heap of the OPPOSITE kind (min-heap for k largest) so the weakest member is on top and easy to evict. O(n log k).",
    chooseB: "You need the middle of a changing collection (running median, balance two halves). A max-heap holds the lower half, a min-heap the upper half; rebalance so sizes differ by ≤ 1.",
    test: "Do I need the extremes (top k) or the boundary between two halves (median)?",
    trap: "For top-k largest, using a max-heap of all n elements (O(n log n), O(n) memory) instead of a min-heap capped at k.",
    examples: { a: ["347 Top K Frequent", "215 Kth Largest", "973 K Closest Points"], b: ["295 Find Median from Data Stream", "480 Sliding Window Median", "502 IPO"] }
  },
  {
    a: "35-monotonic-decreasing-stack", b: "36-next-greater-element",
    title: "Monotonic Stack vs Next Greater Element",
    shared: "Next Greater Element is the canonical APPLICATION of a monotonic stack: every NGE-style question is solved by one.",
    chooseA: "Think 'monotonic stack' as the tool: keep indices in decreasing (or increasing) order; popping happens exactly when the current element resolves someone's answer.",
    chooseB: "The question literally asks 'for each element, the first element to its right/left that is bigger/smaller' — that's NGE/PGE, solved with a decreasing/increasing stack.",
    test: "Which direction (next = scan left→right and resolve on pop; previous = the stack top after popping) and which comparison (greater → decreasing stack; smaller → increasing stack)?",
    trap: "Storing values instead of indices — you then can't compute distances (Daily Temperatures) or widths (Histogram).",
    examples: { a: ["84 Largest Rectangle in Histogram", "42 Trapping Rain Water", "907 Sum of Subarray Minimums"], b: ["496 Next Greater Element I", "503 Next Greater Element II", "739 Daily Temperatures"] }
  },
  {
    a: "40-monotonic-queue", b: "43-top-k-elements",
    title: "Monotonic Deque vs Heap for window extremes",
    shared: "Both can report the max/min of a sliding window.",
    chooseA: "The window slides by one in index order — a monotonic deque gives O(1) amortized per step, O(n) total.",
    chooseB: "Elements leave in arbitrary order, or you need the k best (not just the single best) — a heap with lazy deletion, O(n log n).",
    test: "Do elements expire strictly in the order they arrived? Yes → deque. No → heap.",
    trap: "Popping from the deque front by value instead of checking whether the front INDEX has left the window.",
    examples: { a: ["239 Sliding Window Maximum", "1438 Longest Subarray Abs Diff ≤ Limit", "862 Shortest Subarray Sum ≥ K"], b: ["480 Sliding Window Median", "347 Top K Frequent"] }
  },
  {
    a: "85-activity-selection", b: "33-interval-scheduling",
    title: "Greedy vs Interval Scheduling",
    shared: "Interval scheduling is the textbook greedy: sort by END time and take every interval that starts after the last one you kept.",
    chooseA: "General greedy: a locally best choice can be proven never worse (exchange argument) — jump game, gas station, assign cookies.",
    chooseB: "The input is intervals and you maximize non-overlapping ones / minimize removals / count arrows: sort by end, greedy pick.",
    test: "Can I prove an exchange argument ('swapping the optimal's first choice for mine never makes it worse')? If not, it's probably DP (e.g. weighted intervals → LeetCode 1235).",
    trap: "Sorting by start time for max-non-overlapping (that's for MERGING), or applying greedy to WEIGHTED interval scheduling.",
    examples: { a: ["55 Jump Game", "134 Gas Station", "455 Assign Cookies"], b: ["435 Non-overlapping Intervals", "452 Minimum Arrows", "646 Maximum Length of Pair Chain"] }
  },
  {
    a: "29-merge-intervals", b: "31-meeting-rooms",
    title: "Merge Intervals vs Meeting Rooms (overlap counting)",
    shared: "Both sort intervals by start and reason about overlaps.",
    chooseA: "You need the UNION — collapse overlapping intervals into one. Track only the last merged end.",
    chooseB: "You need the maximum number of SIMULTANEOUS intervals (rooms, platforms, CPUs). Use a min-heap of end times or a sweep over start/end events.",
    test: "Do overlapping intervals combine into one (merge) or each still need their own resource (count)?",
    trap: "Answering Meeting Rooms II by merging — merged blocks hide how many meetings overlapped at once.",
    examples: { a: ["56 Merge Intervals", "57 Insert Interval", "986 Interval List Intersections"], b: ["253 Meeting Rooms II", "1094 Car Pooling", "2402 Meeting Rooms III"] }
  },
  {
    a: "08-fast-slow-pointer", b: "49-cycle-detection",
    title: "Fast & Slow Pointers vs Cycle Detection",
    shared: "Floyd's cycle detection is fast/slow pointers; the same two speeds also find a list's middle.",
    chooseA: "Any 'two speeds' trick: middle of a list (fast hits the end when slow is halfway), k-th from end with a gap, palindrome list.",
    chooseB: "You must decide whether a sequence loops (linked list, f(x) iteration like Happy Number, index-as-pointer in 287) — and where the loop starts (reset one pointer to head after they meet).",
    test: "Is the question about a loop (cycle) or about a position (middle / k-th)?",
    trap: "Checking fast.next without first checking fast — null dereference on even-length lists.",
    examples: { a: ["876 Middle of the Linked List", "234 Palindrome Linked List", "143 Reorder List"], b: ["141 Linked List Cycle", "142 Linked List Cycle II", "287 Find the Duplicate Number"] }
  },
  {
    a: "62-graph-dfs", b: "64-union-find",
    title: "Graph DFS/BFS vs Union-Find",
    shared: "Both answer connectivity: which nodes are in the same component, how many components.",
    chooseA: "The graph is given up front and you also need paths, distances, or cycle details — traverse it. O(V + E).",
    chooseB: "Edges arrive one at a time (dynamic connectivity), or you repeatedly ask 'are x and y connected?' / 'does this edge close a cycle?' (Kruskal, redundant connection). Near O(1) per operation with path compression + union by rank.",
    test: "Is the graph static and do I need traversal info (DFS/BFS), or am I merging sets incrementally and only asking 'same set?' (Union-Find)?",
    trap: "Union-Find on DIRECTED cycle detection — it only works for undirected graphs; use DFS colors or Kahn's for directed.",
    examples: { a: ["200 Number of Islands", "133 Clone Graph", "417 Pacific Atlantic"], b: ["684 Redundant Connection", "547 Number of Provinces", "721 Accounts Merge"] }
  },
  {
    a: "63-topological-sort", b: "62-graph-dfs",
    title: "Topological Sort vs plain DFS",
    shared: "Topological order can be produced by DFS (reverse post-order) or by Kahn's BFS on in-degrees.",
    chooseA: "There are dependencies/prerequisites in a DIRECTED graph and you need a valid order — or to know if one exists (cycle ⇒ impossible).",
    chooseB: "You just need to reach/count/mark nodes and order doesn't matter.",
    test: "Does the statement say 'before', 'depends on', 'prerequisite', 'order of tasks'? → topological sort.",
    trap: "Using a single 'visited' set for directed cycle detection — you need three states (unvisited / on current path / done).",
    examples: { a: ["207 Course Schedule", "210 Course Schedule II", "269 Alien Dictionary"], b: ["200 Number of Islands", "797 All Paths From Source to Target"] }
  },
  {
    a: "74-01-knapsack", b: "75-unbounded-knapsack",
    title: "0/1 Knapsack vs Unbounded Knapsack",
    shared: "Same table: dp[capacity] = best value / ways / feasibility using items so far.",
    chooseA: "Each item can be used at most ONCE (subset sum, partition, target sum). In the 1-D version iterate capacity from HIGH to LOW so an item isn't reused in the same round.",
    chooseB: "Items can be reused any number of times (coin change, rod cutting). Iterate capacity from LOW to HIGH so dp[c − w] may already include this item.",
    test: "Can I pick the same item twice? No → 0/1 (backwards loop). Yes → unbounded (forwards loop).",
    trap: "Writing the forward loop for 0/1 problems — it silently lets items repeat and gives wrong answers.",
    examples: { a: ["416 Partition Equal Subset Sum", "494 Target Sum", "474 Ones and Zeroes"], b: ["322 Coin Change", "518 Coin Change II", "279 Perfect Squares"] }
  },
  {
    a: "90-segment-tree", b: "91-fenwick-tree",
    title: "Segment Tree vs Fenwick Tree",
    shared: "Both support point updates and range queries in O(log n).",
    chooseA: "You need queries that aren't invertible (range min/max/gcd), range updates with lazy propagation, or custom merges.",
    chooseB: "The operation is invertible (sum, xor, count) — a Fenwick tree is ~10 lines, half the memory, and faster in practice.",
    test: "Can I get range(l, r) as prefix(r) − prefix(l − 1)? Yes → Fenwick. No (min/max) → segment tree.",
    trap: "Trying to do range-minimum with a Fenwick tree via prefix subtraction — min isn't subtractable.",
    examples: { a: ["307 Range Sum Query Mutable (either)", "715 Range Module", "699 Falling Squares"], b: ["307 Range Sum Query Mutable", "315 Count of Smaller Numbers After Self", "493 Reverse Pairs"] }
  },
  {
    a: "78-longest-increasing-subsequence", b: "23-lower-bound",
    title: "LIS DP vs Binary Search (lower bound)",
    shared: "The O(n log n) LIS is a lower_bound on the 'tails' array — binary search powering a DP.",
    chooseA: "You need the LIS length or an O(n²) DP you can extend (count of LIS, chains with extra conditions).",
    chooseB: "n is up to 10⁵ so O(n²) is too slow: keep tails[len] = smallest tail of an increasing subsequence of that length and lower_bound each new value.",
    test: "Is n ≤ ~2500 (O(n²) fine, simpler to extend) or larger (patience sorting)?",
    trap: "Believing tails[] is an actual subsequence — only its LENGTH is meaningful.",
    examples: { a: ["300 Longest Increasing Subsequence", "673 Number of LIS"], b: ["354 Russian Doll Envelopes", "1964 Longest Valid Obstacle Course"] }
  }
];
