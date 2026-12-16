# 31 · Lab: Diagnose a Slow Database

> **In one line:** Build a shop database with five real problems, then find and fix each one using only the tools a production incident gives you.

---

## 1. Overview

This lab puts the performance chapters together. You will load a database that looks normal and is slow for five different reasons. For each, you follow the same loop: **measure, find the cause, change one thing, measure again**.

Try each problem yourself before reading the solution. It takes about an hour. You need PostgreSQL 14 or later with `pg_stat_statements` preloaded ([chapter 29](topic.html?p=29-monitoring)).

## 2. Core Concepts

- **Total time before average time.** The biggest gain is usually a medium-slow query that runs constantly.
- **One change at a time.** Otherwise you don't know what helped.
- **Evidence before action.** A plan, a counter or a wait event. Not a guess.
- **Buffers as the yardstick.** They measure work, independent of caching and load.

## 3. Hands-On

### Set up the shop

```sql
CREATE EXTENSION pg_stat_statements;
CREATE TABLE customer (id int PRIMARY KEY, email text NOT NULL, country text NOT NULL);
CREATE TABLE orders (
  id          bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  customer_id int NOT NULL REFERENCES customer,
  status      text NOT NULL,
  total       numeric(10,2) NOT NULL,
  created_at  timestamptz NOT NULL
);
CREATE TABLE order_line (order_id bigint NOT NULL REFERENCES orders ON DELETE CASCADE, sku text NOT NULL, qty int NOT NULL);

INSERT INTO customer SELECT n, 'User' || n || '@Example.com', (ARRAY['DE','FR','IN','US'])[1 + n % 4] FROM generate_series(1, 50000) n;
INSERT INTO orders (customer_id, status, total, created_at)
SELECT 1 + (n * 7919::bigint) % 5000, CASE WHEN n % 500 = 0 THEN 'pending' ELSE 'done' END,
       n % 300, '2026-01-01'::timestamptz + n * interval '30 seconds'
FROM generate_series(1, 500000) n;
INSERT INTO order_line SELECT 1 + n % 500000, 'SKU' || n % 1000, 1 + n % 5 FROM generate_series(1, 1000000) n;
VACUUM ANALYZE;
SET max_parallel_workers_per_gather = 0;
SET pg_stat_statements.track = 'all';  -- also record queries inside functions
SELECT pg_stat_statements_reset() IS NOT NULL AS ready;
```

Simulate traffic. Each function stands for one screen of the application:

```sql
CREATE FUNCTION traffic() RETURNS void LANGUAGE plpgsql AS $$
BEGIN
  FOR i IN 1..30 LOOP
    PERFORM * FROM orders WHERE customer_id = i * 100 ORDER BY created_at DESC LIMIT 10;
    PERFORM * FROM customer WHERE lower(email) = 'user' || i || '@example.com';
    PERFORM * FROM orders WHERE status = 'pending' ORDER BY created_at LIMIT 20;
    PERFORM * FROM orders ORDER BY created_at DESC, id DESC OFFSET 200000 LIMIT 20;
  END LOOP;
  PERFORM count(*) FROM orders WHERE created_at::date = '2026-02-01';
END $$;
SELECT traffic();
```

### Step 1: Rank the queries

```sql
SELECT calls, round(total_exec_time::numeric) AS total_ms, round(mean_exec_time::numeric, 1) AS mean_ms,
       round((shared_blks_hit + shared_blks_read)::numeric / calls) AS pages_per_call,
       left(regexp_replace(query, '\s+', ' ', 'g'), 70) AS query
FROM pg_stat_statements s JOIN pg_database d ON d.oid = s.dbid
WHERE d.datname = current_database() AND query ~ '^SELECT \* FROM|^SELECT count' AND calls < 1000
ORDER BY total_exec_time DESC LIMIT 5;
```

Result:

```text
 calls | total_ms | mean_ms | pages_per_call |                                 query
-------+----------+---------+----------------+------------------------------------------------------------------------
    30 |     1287 |    42.9 |           3677 | SELECT * FROM orders ORDER BY created_at DESC, id DESC OFFSET $1 LIMIT
    30 |      330 |    11.0 |           3677 | SELECT * FROM orders WHERE status = $1 ORDER BY created_at LIMIT $2
    30 |      273 |     9.1 |           3677 | SELECT * FROM orders WHERE customer_id = i * $3 ORDER BY created_at DE
    30 |      214 |     7.1 |            368 | SELECT * FROM customer WHERE lower(email) = $3 || i || $4
     1 |       21 |    21.2 |           3677 | SELECT count(*) FROM orders WHERE created_at::date = $1
(5 rows)
```

Every query reads a whole table. Work from the top.

### Problem 1: Deep pagination

```sql
EXPLAIN (ANALYZE, BUFFERS, COSTS OFF, TIMING OFF)
SELECT * FROM orders ORDER BY created_at DESC, id DESC OFFSET 200000 LIMIT 20;
```

Result:

```text
                          QUERY PLAN
---------------------------------------------------------------
 Limit (actual rows=20 loops=1)
   Buffers: shared hit=3677, temp read=1328 written=2584
   ->  Sort (actual rows=200020 loops=1)
         Sort Key: created_at DESC, id DESC
         Sort Method: external merge  Disk: 20584kB
         Buffers: shared hit=3677, temp read=1328 written=2584
         ->  Seq Scan on orders (actual rows=500000 loops=1)
               Buffers: shared hit=3677
 Planning Time: 0.009 ms
 Execution Time: 50.149 ms
(10 rows)
```

It sorts and throws away 200,000 rows to show 20. An index alone would still have to walk past them. Change the query to keyset pagination **and** add the index ([chapter 12](topic.html?p=12-query-features)):

```sql
CREATE INDEX orders_created_idx ON orders (created_at DESC, id DESC);
EXPLAIN (ANALYZE, BUFFERS, COSTS OFF, TIMING OFF)
SELECT * FROM orders WHERE (created_at, id) < ('2026-04-15 12:00+00', 300000)
ORDER BY created_at DESC, id DESC LIMIT 20;
```

Result:

```text
                                                 QUERY PLAN
-------------------------------------------------------------------------------------------------------------
 Limit (actual rows=20 loops=1)
   Buffers: shared hit=1 read=3
   ->  Index Scan using orders_created_idx on orders (actual rows=20 loops=1)
         Index Cond: (ROW(created_at, id) < ROW('2026-04-15 12:00:00+00'::timestamp with time zone, 300000))
         Buffers: shared hit=1 read=3
 Planning:
   Buffers: shared hit=19 read=1
 Planning Time: 0.067 ms
 Execution Time: 0.027 ms
(9 rows)
```

### Problem 2: Missing composite index

```sql
EXPLAIN (ANALYZE, BUFFERS, COSTS OFF, TIMING OFF)
SELECT * FROM orders WHERE customer_id = 100 ORDER BY created_at DESC LIMIT 10;
CREATE INDEX orders_customer_created_idx ON orders (customer_id, created_at DESC);
EXPLAIN (ANALYZE, BUFFERS, COSTS OFF, TIMING OFF)
SELECT * FROM orders WHERE customer_id = 100 ORDER BY created_at DESC LIMIT 10;
```

Result:

```text
                                  QUERY PLAN
------------------------------------------------------------------------------
 Limit (actual rows=10 loops=1)
   Buffers: shared hit=368 read=192
   ->  Index Scan using orders_created_idx on orders (actual rows=10 loops=1)
         Filter: (customer_id = 100)
         Rows Removed by Filter: 49770
         Buffers: shared hit=368 read=192
 Planning Time: 0.011 ms
 Execution Time: 2.739 ms
(8 rows)

                                      QUERY PLAN
---------------------------------------------------------------------------------------
 Limit (actual rows=10 loops=1)
   Buffers: shared hit=10 read=3
   ->  Index Scan using orders_customer_created_idx on orders (actual rows=10 loops=1)
         Index Cond: (customer_id = 100)
         Buffers: shared hit=10 read=3
 Planning:
   Buffers: shared hit=20 read=1
 Planning Time: 0.079 ms
 Execution Time: 0.025 ms
(9 rows)
```

Before the new index, PostgreSQL used the one from Problem 1: it walked back through the newest orders and discarded almost 50,000 before it had ten for this customer. That is better than reading the whole table, and still wasteful.

The new index has the equality column first, then the sort column. The rows come out in order and nothing is discarded.

### Problem 3: A rare value

Only 0.2% of orders are pending. A partial index fits exactly:

```sql
CREATE INDEX orders_pending_idx ON orders (created_at) WHERE status = 'pending';
EXPLAIN (ANALYZE, BUFFERS, COSTS OFF, TIMING OFF)
SELECT * FROM orders WHERE status = 'pending' ORDER BY created_at LIMIT 20;
SELECT pg_size_pretty(pg_relation_size('orders_pending_idx')) AS partial_index,
       pg_size_pretty(pg_relation_size('orders_created_idx')) AS full_index;
```

Result:

```text
                                  QUERY PLAN
------------------------------------------------------------------------------
 Limit (actual rows=20 loops=1)
   Buffers: shared hit=20 read=2
   ->  Index Scan using orders_pending_idx on orders (actual rows=20 loops=1)
         Buffers: shared hit=20 read=2
 Planning:
   Buffers: shared hit=17 read=1
 Planning Time: 0.051 ms
 Execution Time: 0.037 ms
(8 rows)

 partial_index | full_index
---------------+------------
 40 kB         | 15 MB
(1 row)
```

### Problem 4: A function around the column

```sql
CREATE UNIQUE INDEX customer_email_idx ON customer (lower(email));
ANALYZE customer;
EXPLAIN (ANALYZE, BUFFERS, COSTS OFF, TIMING OFF)
SELECT * FROM customer WHERE lower(email) = 'user7@example.com';
```

Result:

```text
                               QUERY PLAN
-------------------------------------------------------------------------
 Index Scan using customer_email_idx on customer (actual rows=1 loops=1)
   Index Cond: (lower(email) = 'user7@example.com'::text)
   Buffers: shared hit=1 read=3
 Planning:
   Buffers: shared hit=14 read=1
 Planning Time: 0.048 ms
 Execution Time: 0.023 ms
(7 rows)
```

The date filter has the same problem: `created_at::date = ...` can't use an index on `created_at`. Here, rewriting the query is better than adding an index:

```sql
EXPLAIN (ANALYZE, BUFFERS, COSTS OFF, TIMING OFF)
SELECT count(*) FROM orders WHERE created_at >= '2026-02-01' AND created_at < '2026-02-02';
```

Result:

```text
                                                                           QUERY PLAN
----------------------------------------------------------------------------------------------------------------------------------------------------------------
 Aggregate (actual rows=1 loops=1)
   Buffers: shared hit=2 read=13
   ->  Index Only Scan using orders_created_idx on orders (actual rows=2880 loops=1)
         Index Cond: ((created_at >= '2026-02-01 00:00:00+00'::timestamp with time zone) AND (created_at < '2026-02-02 00:00:00+00'::timestamp with time zone))
         Heap Fetches: 0
         Buffers: shared hit=2 read=13
 Planning:
   Buffers: shared hit=3
 Planning Time: 0.033 ms
 Execution Time: 0.173 ms
(10 rows)
```

### Problem 5: A delete that takes forever

Deleting a single order is strangely slow:

```sql
BEGIN;
EXPLAIN (ANALYZE, COSTS OFF) DELETE FROM orders WHERE id = 12345;
ROLLBACK;
```

Result:

```text
                                       QUERY PLAN
----------------------------------------------------------------------------------------
 Delete on orders (actual time=0.016..0.016 rows=0 loops=1)
   ->  Index Scan using orders_pkey on orders (actual time=0.005..0.005 rows=1 loops=1)
         Index Cond: (id = 12345)
 Planning Time: 0.019 ms
 Trigger for constraint order_line_order_id_fkey: time=17.992 calls=1
 Execution Time: 18.022 ms
(6 rows)
```

The delete itself is instant. Look at the last lines: the time goes into the **trigger for the foreign key constraint**. For each deleted order, PostgreSQL searches `order_line` for its children, and that column has no index.

```sql
CREATE INDEX order_line_order_idx ON order_line (order_id);
BEGIN;
EXPLAIN (ANALYZE, COSTS OFF) DELETE FROM orders WHERE id = 12345;
ROLLBACK;
```

Result:

```text
                                       QUERY PLAN
----------------------------------------------------------------------------------------
 Delete on orders (actual time=0.018..0.019 rows=0 loops=1)
   ->  Index Scan using orders_pkey on orders (actual time=0.010..0.011 rows=1 loops=1)
         Index Cond: (id = 12345)
 Planning Time: 0.032 ms
 Trigger for constraint order_line_order_id_fkey: time=0.109 calls=1
 Execution Time: 0.136 ms
(6 rows)
```

### Step 2: Prove it

Reset, apply the rewritten queries and compare:

```sql
SELECT pg_stat_statements_reset() IS NOT NULL AS reset;
CREATE OR REPLACE FUNCTION traffic() RETURNS void LANGUAGE plpgsql AS $$
BEGIN
  FOR i IN 1..30 LOOP
    PERFORM * FROM orders WHERE customer_id = i * 100 ORDER BY created_at DESC LIMIT 10;
    PERFORM * FROM customer WHERE lower(email) = 'user' || i || '@example.com';
    PERFORM * FROM orders WHERE status = 'pending' ORDER BY created_at LIMIT 20;
    PERFORM * FROM orders WHERE (created_at, id) < ('2026-04-15 12:00+00', 300000) ORDER BY created_at DESC, id DESC LIMIT 20;
  END LOOP;
  PERFORM count(*) FROM orders WHERE created_at >= '2026-02-01' AND created_at < '2026-02-02';
END $$;
SELECT traffic();
SELECT calls, round(total_exec_time::numeric, 2) AS total_ms,
       round((shared_blks_hit + shared_blks_read)::numeric / calls) AS pages_per_call,
       left(regexp_replace(query, '\s+', ' ', 'g'), 70) AS query
FROM pg_stat_statements s JOIN pg_database d ON d.oid = s.dbid
WHERE d.datname = current_database() AND query ~ '^SELECT \* FROM|^SELECT count' AND calls < 1000
ORDER BY total_exec_time DESC LIMIT 5;
```

Result:

```text
 reset
-------
 t
(1 row)

 traffic
---------

(1 row)

 calls | total_ms | pages_per_call |                                 query
-------+----------+----------------+------------------------------------------------------------------------
    30 |     0.34 |             13 | SELECT * FROM orders WHERE customer_id = i * $3 ORDER BY created_at DE
    30 |     0.20 |              4 | SELECT * FROM customer WHERE lower(email) = $3 || i || $4
    30 |     0.17 |             22 | SELECT * FROM orders WHERE status = $1 ORDER BY created_at LIMIT $2
     1 |     0.10 |             15 | SELECT count(*) FROM orders WHERE created_at >= $1 AND created_at < $2
    30 |     0.08 |              4 | SELECT * FROM orders WHERE (created_at, id) < ($1, $2) ORDER BY create
(5 rows)
```

Compare `total_ms` and `pages_per_call` with Step 1.

## 4. How It Works

```svg
<svg viewBox="0 0 760 98" width="100%" font-family="ui-sans-serif,system-ui,sans-serif" font-size="12.5" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="The diagnosis loop">
<defs><marker id="p31_12" markerWidth="9" markerHeight="9" refX="7" refY="3" orient="auto"><path d="M0,0 L7,3 L0,6 Z" fill="#64748b"/></marker><marker id="p31_12b" markerWidth="9" markerHeight="9" refX="0" refY="3" orient="auto"><path d="M7,0 L0,3 L7,6 Z" fill="#64748b"/></marker></defs>
<text x="380" y="20" text-anchor="middle" fill="#64748b" font-size="13">The diagnosis loop</text>
<rect x="10" y="34" width="160" height="50" rx="8" fill="#eff6ff" stroke="#2563eb"/>
<text x="90" y="54" text-anchor="middle" fill="#1e293b" font-weight="600">Rank by total time</text>
<text x="90" y="72" text-anchor="middle" fill="#475569" font-size="11">pg_stat_statements</text>
<line x1="172" y1="59" x2="200" y2="59" stroke="#64748b" marker-end="url(#p31_12)"/>
<rect x="204" y="34" width="160" height="50" rx="8" fill="#eff6ff" stroke="#2563eb"/>
<text x="283" y="54" text-anchor="middle" fill="#1e293b" font-weight="600">Read the plan</text>
<text x="283" y="72" text-anchor="middle" fill="#475569" font-size="11">ANALYZE, BUFFERS</text>
<line x1="366" y1="59" x2="394" y2="59" stroke="#64748b" marker-end="url(#p31_12)"/>
<rect x="397" y="34" width="160" height="50" rx="8" fill="#fff7ed" stroke="#d97706"/>
<text x="477" y="54" text-anchor="middle" fill="#1e293b" font-weight="600">Name the cause</text>
<text x="477" y="72" text-anchor="middle" fill="#475569" font-size="11">in one sentence</text>
<line x1="560" y1="59" x2="588" y2="59" stroke="#64748b" marker-end="url(#p31_12)"/>
<rect x="590" y="34" width="160" height="50" rx="8" fill="#ecfdf5" stroke="#059669"/>
<text x="670" y="54" text-anchor="middle" fill="#1e293b" font-weight="600">Change one thing</text>
<text x="670" y="72" text-anchor="middle" fill="#475569" font-size="11">then measure again</text>
</svg>
```

Each problem has a signature in the plan. Learn to recognize them:

| Signature | Cause | Fix |
|---|---|---|
| Sort below a Limit with a large offset | Deep pagination | Keyset pagination |
| Seq Scan with most rows removed by filter | Missing index | Composite index, equality first |
| The same, for a rare value | Skewed data | Partial index |
| Filter with a function around the column | Condition can't use the index | Expression index or rewrite |
| Time in `Trigger for constraint` | Foreign key without an index | Index the referencing column |
| Estimate far from actual | Bad statistics | `ANALYZE`, extended statistics |
| `external merge  Disk` | Too little `work_mem` | Raise it for this query, or avoid the sort |

## 5. In Production

### An incident runbook

1. **Is it up?** `pg_isready`, disk space, connections.
2. **What is running?** Group `pg_stat_activity` by state and wait event.
3. **Are sessions blocked?** Find the root with `pg_blocking_pids()`.
4. **Is one query dominant?** Compare with yesterday in `pg_stat_statements`.
5. **What changed?** Deployments, migrations, traffic, data volume.
6. **Reduce the harm first:** cancel runaway queries, roll back, limit traffic.
7. **Then fix the cause,** with `CREATE INDEX CONCURRENTLY` and `lock_timeout`.
8. **Write down** the timeline, and add an alert that would have caught it sooner.

The lab creates indexes directly. On a live system, always use `CONCURRENTLY`.

## 6. Common Mistakes

1. ⚠️ **Adding five indexes at once.** You can't tell which one helped. Fix: one at a time.
2. ⚠️ **Restarting the server as the first step.** It empties the cache and destroys the evidence. Fix: look first.
3. ⚠️ **Scaling up the machine** to hide a missing index. Fix: check the plan before the budget.
4. ⚠️ **Measuring with a cold and then a warm cache.** The second run always wins. Fix: compare buffers.
5. ⚠️ **Fixing the query that someone complained about,** rather than the one using most of the resources. Fix: rank by total time.

## 7. Interview Questions

**Q: Walk me through how you diagnose a slow PostgreSQL database.**
A: I separate "slow now" from "slow in general". For now, I check `pg_stat_activity` for waits and blockers. In general, I rank `pg_stat_statements` by total time, look at the plans of the top queries with buffers, fix one cause at a time and measure again.

**Q: A single-row delete takes 200 ms. What do you suspect?**
A: A foreign key that references this table from a column without an index. `EXPLAIN ANALYZE` shows the time under "Trigger for constraint".

**Q: Why doesn't adding an index fix `OFFSET 200000`?**
A: The database still has to walk over 200,000 entries before it returns the first row. The query has to remember where the last page ended instead.

**Q: How do you decide between an expression index and rewriting the query?**
A: If a plain range condition says the same thing, as with dates, I rewrite it, because one ordinary index then serves many queries. If the function is essential, as with case-insensitive email, I index the expression.

**Q: How do you know that your fix worked?**
A: I compare the same metric before and after: pages per call and total time in `pg_stat_statements`, plus the latency users see. A single fast run proves nothing.

**Q: Why rank by total time?**
A: It shows where the server spends its capacity. Halving a query that uses 40% of it helps everyone, and fixing a slow monthly report doesn't.

**Q: (Senior) You find the missing index during an incident. How do you add it safely?**
A: With `CREATE INDEX CONCURRENTLY`, after checking for long transactions, since it waits for them. I check disk space and watch replica lag while it builds. If the server is already saturated, I first reduce load, because the build needs I/O as well. Afterwards I confirm that it's valid and used.

**Q: (Senior) All queries are fast in isolation, but the system is slow at peak. What now?**
A: Then it's contention, not plans. I sample wait events during the peak. Lock waits point to hot rows or long transactions, LWLock waits to too many connections, and I/O waits to a working set larger than memory or to checkpoints. The fix may be a pooler, shorter transactions or a redesign of a hot counter row, rather than an index.

## 8. Practice

- [ ] Complete the lab without looking at the solutions and write one sentence for each cause.
- [ ] Add a sixth problem: a query with a wrong estimate from two related columns. Let a colleague find it.
- [ ] Repeat the lab with `pgbench` running, and create the indexes concurrently.
- [ ] Replace the `NOT NULL` status with two new statuses and see which indexes still work.
- [ ] Turn the runbook into a page for your own team, with ready-made queries.

## 9. Quick Revision

> [!TIP]
> Loop: **rank by total time → plan with buffers → name the cause → change one thing → measure again**. Signatures: big OFFSET, rows removed by filter, function on column, FK trigger time, wrong estimates, disk sort. Reduce harm first, then fix. In production: `CONCURRENTLY` + `lock_timeout`. Don't restart before you have looked.

**References:** PostgreSQL 17 docs: "Performance Tips", "pg_stat_statements", "Using EXPLAIN"

---
*PostgreSQL Handbook — chapter 31.*
