# 18 · Reading EXPLAIN (ANALYZE, BUFFERS)

> **In one line:** Read a plan from the inside out, compare estimated rows with actual rows, and follow the buffers to find where the work really happens.

---

## 1. Overview

`EXPLAIN` shows how PostgreSQL plans to run a query. `EXPLAIN ANALYZE` runs it and shows what happened. The skill isn't memorizing node types. It's knowing which three or four numbers to look at first.

The [SQL Handbook](../sql/topic.html?p=22-execution-plans) introduces scans and joins in general. Here you will read real PostgreSQL output line by line.

## 2. Core Concepts

- **Node.** One step of the plan, such as a scan, join or sort. Children are indented below their parent and run first.
- **`cost=0.42..8.44`.** Estimated effort for the first row and for all rows, in arbitrary units. It isn't milliseconds.
- **`rows`.** In the first brackets, the estimate. In `actual`, the truth.
- **`loops`.** How many times the node ran. `actual rows` and `time` are **averages per loop**.
- **`Buffers`.** 8 kB pages touched: `hit` was in shared memory, `read` was not.
- **`Rows Removed by Filter`.** Rows that were read and thrown away. This is wasted work.
- **`Heap Fetches`.** How often an index-only scan had to visit the table anyway.

## 3. Hands-On

```sql
CREATE TABLE customer (id int PRIMARY KEY, country text NOT NULL);
INSERT INTO customer SELECT n, (ARRAY['DE','FR','IN','US'])[1 + n % 4] FROM generate_series(1, 20000) n;
CREATE TABLE orders (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  customer_id int NOT NULL, status text NOT NULL, total numeric(10,2) NOT NULL, created_at timestamptz NOT NULL
);
INSERT INTO orders (customer_id, status, total, created_at)
SELECT 1 + (n * 7919::bigint) % 20000, CASE WHEN n % 100 = 0 THEN 'open' ELSE 'closed' END, n % 500,
       '2026-01-01'::timestamptz + n * interval '1 minute'
FROM generate_series(1, 500000) n;
VACUUM ANALYZE customer, orders;
SET max_parallel_workers_per_gather = 0;  -- simpler plans for learning
```

### A missing index

```sql
EXPLAIN (ANALYZE, BUFFERS) SELECT * FROM orders WHERE customer_id = 42;
```

Result:

```text
                                              QUERY PLAN
------------------------------------------------------------------------------------------------------
 Seq Scan on orders  (cost=0.00..9927.00 rows=25 width=30) (actual time=0.112..9.013 rows=25 loops=1)
   Filter: (customer_id = 42)
   Rows Removed by Filter: 499975
   Buffers: shared hit=3677
 Planning:
   Buffers: shared hit=29
 Planning Time: 0.057 ms
 Execution Time: 9.022 ms
(8 rows)
```

Read it like this:

1. **Estimated rows against actual rows** are close, so the planner understands the data.
2. **`Rows Removed by Filter`** is nearly half a million, to return 25 rows. That is the problem.
3. **`Buffers`** shows that the whole table was read.

Add the index and compare the buffers, not just the time. Time changes with caching, and buffers hardly do.

```sql
CREATE INDEX orders_customer_idx ON orders (customer_id);
EXPLAIN (ANALYZE, BUFFERS) SELECT * FROM orders WHERE customer_id = 42;
```

Result:

```text
                                                          QUERY PLAN
------------------------------------------------------------------------------------------------------------------------------
 Bitmap Heap Scan on orders  (cost=4.62..98.74 rows=25 width=30) (actual time=0.012..0.032 rows=25 loops=1)
   Recheck Cond: (customer_id = 42)
   Heap Blocks: exact=25
   Buffers: shared hit=25 read=3
   ->  Bitmap Index Scan on orders_customer_idx  (cost=0.00..4.61 rows=25 width=0) (actual time=0.008..0.008 rows=25 loops=1)
         Index Cond: (customer_id = 42)
         Buffers: shared read=3
 Planning:
   Buffers: shared hit=16 read=1
 Planning Time: 0.048 ms
 Execution Time: 0.039 ms
(11 rows)
```

A **bitmap** scan appears because the 25 rows sit on different pages. PostgreSQL collects the locations, sorts them by page and then reads each page once.

### Loops multiply

```sql
EXPLAIN (ANALYZE, BUFFERS, COSTS OFF)
SELECT c.id, sum(o.total) FROM customer c JOIN orders o ON o.customer_id = c.id
WHERE c.id BETWEEN 100 AND 150 GROUP BY c.id;
```

Result:

```text
                                                QUERY PLAN
----------------------------------------------------------------------------------------------------------
 GroupAggregate (actual time=0.043..0.877 rows=51 loops=1)
   Group Key: c.id
   Buffers: shared hit=1429 read=2
   ->  Nested Loop (actual time=0.011..0.796 rows=1275 loops=1)
         Buffers: shared hit=1429 read=2
         ->  Index Only Scan using customer_pkey on customer c (actual time=0.002..0.004 rows=51 loops=1)
               Index Cond: ((id >= 100) AND (id <= 150))
               Heap Fetches: 0
               Buffers: shared hit=3
         ->  Bitmap Heap Scan on orders o (actual time=0.002..0.014 rows=25 loops=51)
               Recheck Cond: (c.id = customer_id)
               Heap Blocks: exact=1275
               Buffers: shared hit=1426 read=2
               ->  Bitmap Index Scan on orders_customer_idx (actual time=0.001..0.001 rows=25 loops=51)
                     Index Cond: (customer_id = c.id)
                     Buffers: shared hit=151 read=2
 Planning:
   Buffers: shared hit=57 read=2
 Planning Time: 0.111 ms
 Execution Time: 0.886 ms
(20 rows)
```

Look for a node with `loops` above 1. Here the bitmap scan ran 51 times with 25 rows each, so it returned 1,275 rows. The total is always `actual rows × loops` and `time × loops`. A step that takes 0.05 ms looks harmless, but with 100,000 loops it is 5 seconds.

### A sort that spills to disk

```sql
SET work_mem = '1MB';
EXPLAIN (ANALYZE, COSTS OFF, TIMING OFF) SELECT * FROM orders ORDER BY total;
```

Result:

```text
                      QUERY PLAN
-------------------------------------------------------
 Sort (actual rows=500000 loops=1)
   Sort Key: total
   Sort Method: external merge  Disk: 20576kB
   ->  Seq Scan on orders (actual rows=500000 loops=1)
 Planning Time: 0.021 ms
 Execution Time: 136.752 ms
(6 rows)
```

`external merge  Disk` means the sort didn't fit in `work_mem`. With more memory it stays in RAM:

```sql
SET work_mem = '128MB';
EXPLAIN (ANALYZE, COSTS OFF, TIMING OFF) SELECT * FROM orders ORDER BY total;
RESET work_mem;
```

Result:

```text
                      QUERY PLAN
-------------------------------------------------------
 Sort (actual rows=500000 loops=1)
   Sort Key: total
   Sort Method: quicksort  Memory: 35726kB
   ->  Seq Scan on orders (actual rows=500000 loops=1)
 Planning Time: 0.027 ms
 Execution Time: 60.367 ms
(6 rows)
```

Better still, avoid the sort. With `LIMIT 10` and an index on `total`, PostgreSQL would read ten entries and stop.

### Inspect a write without keeping it

`EXPLAIN ANALYZE` really executes the statement. Wrap writes in a transaction and roll back:

```sql
BEGIN;
EXPLAIN (ANALYZE, COSTS OFF, TIMING OFF) UPDATE orders SET status = 'void' WHERE customer_id = 42;
ROLLBACK;
```

Result:

```text
                                  QUERY PLAN
-------------------------------------------------------------------------------
 Update on orders (actual rows=0 loops=1)
   ->  Bitmap Heap Scan on orders (actual rows=25 loops=1)
         Recheck Cond: (customer_id = 42)
         Heap Blocks: exact=25
         ->  Bitmap Index Scan on orders_customer_idx (actual rows=25 loops=1)
               Index Cond: (customer_id = 42)
 Planning Time: 0.040 ms
 Execution Time: 0.150 ms
(8 rows)
```

### The plan your application gets

Prepared statements with parameters may use a different plan from your test with a literal value. `GENERIC_PLAN` (version 16 and later) shows the plan for unknown parameters:

```sql
EXPLAIN (GENERIC_PLAN, COSTS OFF) SELECT * FROM orders WHERE customer_id = $1 AND status = $2;
```

Result:

```text
                   QUERY PLAN
------------------------------------------------
 Bitmap Heap Scan on orders
   Recheck Cond: (customer_id = $1)
   Filter: (status = $2)
   ->  Bitmap Index Scan on orders_customer_idx
         Index Cond: (customer_id = $1)
(5 rows)
```

## 4. How It Works

```svg
<svg viewBox="0 0 760 286" width="100%" font-family="ui-sans-serif,system-ui,sans-serif" font-size="12.5" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Read from the innermost node outwards">
<defs><marker id="p18_8" markerWidth="9" markerHeight="9" refX="7" refY="3" orient="auto"><path d="M0,0 L7,3 L0,6 Z" fill="#64748b"/></marker><marker id="p18_8b" markerWidth="9" markerHeight="9" refX="0" refY="3" orient="auto"><path d="M7,0 L0,3 L7,6 Z" fill="#64748b"/></marker></defs>
<text x="380" y="20" text-anchor="middle" fill="#64748b" font-size="13">Read from the innermost node outwards</text>
<rect x="10" y="34" width="740" height="50" rx="8" fill="#ecfdf5" stroke="#059669"/>
<text x="380" y="54" text-anchor="middle" fill="#1e293b" font-weight="600">Returns rows to you</text>
<text x="380" y="72" text-anchor="middle" fill="#475569" font-size="11">top line: total time and rows</text>
<line x1="380" y1="98" x2="380" y2="122" stroke="#64748b" marker-end="url(#p18_8)"/>
<text x="390" y="114" fill="#64748b">fed by</text>
<rect x="10" y="128" width="740" height="50" rx="8" fill="#eff6ff" stroke="#2563eb"/>
<text x="380" y="148" text-anchor="middle" fill="#1e293b" font-weight="600">Join</text>
<text x="380" y="166" text-anchor="middle" fill="#475569" font-size="11">compare estimate and actual here</text>
<line x1="380" y1="192" x2="380" y2="216" stroke="#64748b" marker-end="url(#p18_8)"/>
<text x="390" y="208" fill="#64748b">fed by</text>
<rect x="10" y="222" width="363" height="50" rx="8" fill="#f8fafc" stroke="#64748b"/>
<text x="192" y="242" text-anchor="middle" fill="#1e293b" font-weight="600">Scan on table A</text>
<text x="192" y="260" text-anchor="middle" fill="#475569" font-size="11">rows removed? buffers?</text>
<rect x="387" y="222" width="363" height="50" rx="8" fill="#f8fafc" stroke="#64748b"/>
<text x="568" y="242" text-anchor="middle" fill="#1e293b" font-weight="600">Scan on table B</text>
<text x="568" y="260" text-anchor="middle" fill="#475569" font-size="11">how many loops?</text>
</svg>
```

### Join methods

| Join | How it runs | Good when | Warning sign |
|---|---|---|---|
| Nested Loop | For each outer row, look up the inner side | Few outer rows and an index | Estimated 1 row, got 100,000 |
| Hash Join | Builds a hash table from the smaller side | Large sets joined by equality | `Batches` above 1: spilled to disk |
| Merge Join | Walks two sorted inputs together | Both are already sorted | A big sort feeding it |

### What to check, in order

1. Find the node where time **grows most** compared with its children. That is where the work is.
2. On that node, compare **estimated and actual rows**. If they differ by 10 times or more, fix the statistics first ([chapter 19](topic.html?p=19-planner-and-statistics)).
3. Many **rows removed by filter**? Create or improve an index.
4. High **`loops`**? The join method or the estimate below it is wrong.
5. **Disk** in a sort or hash? Raise `work_mem` for that query, or reduce the rows.
6. Mostly **`read`** instead of `hit`? The data isn't cached. Reduce the pages touched.

### Other node types you will meet

- **Index Only Scan**: answered from the index. Check `Heap Fetches`.
- **Gather**: collects rows from parallel workers. Times and rows below it are per worker.
- **Memoize**: caches inner results of a nested loop for repeated keys.
- **Incremental Sort**: the input is already sorted by the first columns, so only small groups need sorting.
- **SubPlan**: a subquery that may run once per row. Often worth rewriting as a join.

## 5. In Production

- **Capture slow plans automatically** with `auto_explain`. You then see the plan of the real query with its real parameters:

```text
session_preload_libraries = 'auto_explain'
auto_explain.log_min_duration = '1s'
auto_explain.log_analyze = on
auto_explain.log_timing = off
auto_explain.log_buffers = on
```

`log_timing = off` avoids most of the measuring overhead.

- **Test on production-sized data.** Plans change with table size. A copy with 1,000 rows proves nothing.
- **Run it twice.** The first run may include loading from disk.
- **Share plans** with visual tools such as explain.dalibo.com, and remove sensitive literals first.
- **Version 18 includes `BUFFERS` by default** in `EXPLAIN ANALYZE`.
- **`EXPLAIN` excludes network time.** If the query is fast here and slow in the app, look at the number of rows returned and the number of queries.

## 6. Common Mistakes

1. ⚠️ **Treating cost as time.** Fix: use it only to compare plans for the same query.
2. ⚠️ **Forgetting to multiply by `loops`.** Fix: do it for every node inside a nested loop.
3. ⚠️ **Running `EXPLAIN ANALYZE DELETE` in production.** It deletes. Fix: use `BEGIN` and `ROLLBACK`, and remember that locks are still taken.
4. ⚠️ **Assuming a sequential scan is bad.** For a small table or a large share of rows it's the fastest choice. Fix: look at rows removed.
5. ⚠️ **Optimizing the slowest node only.** The cause is often a wrong estimate further down. Fix: start at the lowest node whose estimate is off.

## 7. Interview Questions

**Q: What is the difference between `EXPLAIN` and `EXPLAIN ANALYZE`?**
A: `EXPLAIN` shows the plan with estimates only. `ANALYZE` executes the query and adds actual rows, times and loops. Because it really runs, writes must be wrapped in a transaction that is rolled back.

**Q: What do the numbers in `cost=0.42..8.44 rows=1 width=72` mean?**
A: Estimated cost to return the first row, cost to return all rows, the estimated number of rows and their average size in bytes. Cost units are relative, based on reading one page sequentially as 1.

**Q: Estimated rows is 1 and actual is 50,000. Why does it matter?**
A: The planner probably chose a nested loop, expecting one iteration. With 50,000 it becomes very slow. I'd fix the estimate with `ANALYZE`, a higher statistics target or extended statistics, rather than forcing a join method.

**Q: What is a bitmap heap scan?**
A: The index produces a bitmap of matching locations, and the table is then read in physical order, each page once. It sits between an index scan for very few rows and a sequential scan for many, and it can combine several indexes.

**Q: Why use the `BUFFERS` option?**
A: It shows how many pages were touched, which is a stable measure of work. Time depends on caching and load. It also tells memory hits from reads and reveals bloat.

**Q: Why would PostgreSQL ignore an index?**
A: The query returns a large part of the table, the table is small, the expression or type doesn't match, the statistics are stale, or the index is invalid. To test, I can set `enable_seqscan = off` in my session and compare the costs.

**Q: (Senior) A query is fast in psql and slow in the application. What do you check?**
A: Whether the application uses a prepared statement with a generic plan, different settings such as `search_path` or `work_mem`, or a parameter type that prevents index use, for example `numeric` against a `bigint` column. I'd capture the real plan with `auto_explain` and compare. I'd also rule out many round trips and large result sets.

**Q: (Senior) How do you read times in a plan with parallel workers?**
A: Under a `Gather`, rows and times are averages per process and `loops` is the number of processes including the leader. So total rows are rows times loops, while elapsed time is roughly the per-loop time, because they run at once. If fewer workers launched than planned, the server ran out of `max_parallel_workers`.

## 8. Practice

- [ ] Run each plan above yourself, and explain every line aloud.
- [ ] Find the query in your application with the most buffers, and halve them.
- [ ] Force a nested loop with `enable_hashjoin = off` and compare the cost and the real time.
- [ ] Turn on `auto_explain` locally and find a plan in the log.
- [ ] Create a query whose sort spills to disk, and fix it in two different ways.

## 9. Quick Revision

> [!TIP]
> Read **inside out**. Check: ① where time jumps, ② **estimated vs actual rows**, ③ rows removed by filter, ④ **`× loops`**, ⑤ disk sorts, ⑥ **buffers**. Cost isn't time. `ANALYZE` executes, so roll back writes. Parallel numbers are per worker. `auto_explain` captures production plans.

**References:** PostgreSQL 17 docs: "Using EXPLAIN", "EXPLAIN", "auto_explain"

---
*PostgreSQL Handbook — chapter 18.*
