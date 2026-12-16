# 12 · DISTINCT ON, LATERAL, FILTER & generate_series

> **In one line:** A handful of PostgreSQL query features replace long portable SQL, and each has an index pattern that makes it fast.

---

## 1. Overview

You can write almost any query in portable SQL. PostgreSQL also has shortcuts that are shorter and often faster: the latest row per group, the top three per customer, several conditional totals in one pass, and a complete calendar with no gaps.

General forms such as window functions and CTEs are in the [SQL Handbook](../sql/topic.html?p=13-window-functions). This chapter is about the PostgreSQL way and when it wins.

## 2. Core Concepts

- **`DISTINCT ON (a)`** keeps the first row for each value of `a`, and `ORDER BY` decides which row is first.
- **`LATERAL`** lets a subquery in `FROM` use columns from tables before it, like a for-each loop.
- **`FILTER (WHERE ...)`** limits which rows an aggregate sees.
- **`generate_series`** produces rows of numbers or timestamps.
- **`WITH ORDINALITY`** adds a row number to a set-returning function.
- **Ordered-set aggregates** such as `percentile_cont` need an order: `WITHIN GROUP (ORDER BY x)`.
- **Row comparison** `(a, b) < (x, y)` compares left to right. It is the basis of keyset pagination.

## 3. Hands-On

```sql
CREATE TABLE customer (id int PRIMARY KEY, name text NOT NULL);
INSERT INTO customer VALUES (1,'Ana'), (2,'Ben'), (3,'Cleo');
CREATE TABLE purchase (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  customer_id int NOT NULL REFERENCES customer,
  amount numeric(10,2) NOT NULL,
  status text NOT NULL,
  created_at timestamptz NOT NULL
);
INSERT INTO purchase (customer_id, amount, status, created_at) VALUES
  (1, 30, 'paid',     '2026-01-05'), (1, 80, 'refunded', '2026-01-09'), (1, 55, 'paid', '2026-02-02'),
  (2, 20, 'paid',     '2026-01-07'), (2, 99, 'paid',     '2026-01-20');
```

### Latest row per group

```sql
SELECT DISTINCT ON (customer_id) customer_id, id, amount, created_at::date
FROM purchase
ORDER BY customer_id, created_at DESC, id DESC;
```

Result:

```text
 customer_id | id | amount | created_at
-------------+----+--------+------------
           1 |  3 |  55.00 | 2026-02-02
           2 |  5 |  99.00 | 2026-01-20
(2 rows)
```

`ORDER BY` must begin with the `DISTINCT ON` columns. Add a unique column at the end so that ties always resolve the same way. To sort the final result differently, wrap this in a subquery.

### Top N per group with LATERAL

`DISTINCT ON` returns one row per group. For the top two, run a small query per customer. `LEFT JOIN ... ON true` keeps customers without purchases.

```sql
SELECT c.name, p.amount, p.created_at::date
FROM customer c
LEFT JOIN LATERAL (
  SELECT amount, created_at FROM purchase
  WHERE customer_id = c.id
  ORDER BY created_at DESC LIMIT 2
) p ON true
ORDER BY c.id, p.created_at DESC;
```

Result:

```text
 name | amount | created_at
------+--------+------------
 Ana  |  55.00 | 2026-02-02
 Ana  |  80.00 | 2026-01-09
 Ben  |  99.00 | 2026-01-20
 Ben  |  20.00 | 2026-01-07
 Cleo |        |
(5 rows)
```

With an index on `(customer_id, created_at DESC)`, each inner query reads two index entries. A window function would read every purchase of every customer.

### Many totals in one pass

```sql
SELECT customer_id,
       count(*)                                        AS orders,
       count(*) FILTER (WHERE status = 'refunded')     AS refunds,
       sum(amount) FILTER (WHERE status = 'paid')      AS paid
FROM purchase GROUP BY customer_id ORDER BY customer_id;
```

Result:

```text
 customer_id | orders | refunds |  paid
-------------+--------+---------+--------
           1 |      3 |       1 |  85.00
           2 |      2 |       0 | 119.00
(2 rows)
```

This is clearer than `SUM(CASE WHEN ...)` and works with every aggregate.

### A calendar without gaps

A plain `GROUP BY` skips days with no sales, which makes charts misleading. Generate the calendar and join to it.

```sql
SELECT d::date AS day, coalesce(sum(p.amount), 0) AS sales
FROM generate_series('2026-01-05'::timestamptz, '2026-01-09', '1 day') AS d
LEFT JOIN purchase p ON p.created_at >= d AND p.created_at < d + interval '1 day'
GROUP BY d ORDER BY d;
```

Result:

```text
    day     | sales
------------+-------
 2026-01-05 | 30.00
 2026-01-06 |     0
 2026-01-07 | 20.00
 2026-01-08 |     0
 2026-01-09 | 80.00
(5 rows)
```

Write the join as a range, not as `created_at::date = d`, so an index on `created_at` can be used.

For buckets that aren't calendar units, use `date_bin`:

```sql
SELECT date_bin('15 minutes', '2026-01-05 10:22:31+00', '2026-01-01') AS bucket;
```

Result:

```text
         bucket
------------------------
 2026-01-05 10:15:00+00
(1 row)
```

### Lists, medians and the most common value

```sql
SELECT string_agg(amount::text, ', ' ORDER BY amount) AS amounts,
       percentile_cont(0.5) WITHIN GROUP (ORDER BY amount) AS median,
       mode() WITHIN GROUP (ORDER BY status) AS top_status
FROM purchase;
```

Result:

```text
              amounts              | median | top_status
-----------------------------------+--------+------------
 20.00, 30.00, 55.00, 80.00, 99.00 |     55 | paid
(1 row)
```

### Keep the order of an input list

```sql
SELECT c.id, c.name
FROM unnest('{3,1}'::int[]) WITH ORDINALITY AS wanted(id, pos)
JOIN customer c USING (id)
ORDER BY pos;
```

Result:

```text
 id | name
----+------
  3 | Cleo
  1 | Ana
(2 rows)
```

### Keyset pagination

`OFFSET 100000` reads and throws away 100,000 rows. Remember the last row of the page and continue after it.

```sql
SELECT id, created_at::date FROM purchase
WHERE (created_at, id) < ('2026-01-20', 5)
ORDER BY created_at DESC, id DESC LIMIT 2;
```

Result:

```text
 id | created_at
----+------------
  2 | 2026-01-09
  4 | 2026-01-07
(2 rows)
```

The row comparison matches an index on `(created_at, id)`, so page 5,000 costs the same as page 1.

### A quick sample of a big table

```sql
CREATE TABLE big AS SELECT n FROM generate_series(1, 100000) n;
SELECT count(*) BETWEEN 100 AND 3000 AS about_one_percent FROM big TABLESAMPLE SYSTEM (1);
```

Result:

```text
 about_one_percent
-------------------
 t
(1 row)
```

`SYSTEM` picks whole pages, so it's fast but uneven. `BERNOULLI` picks rows individually and reads the full table.

## 4. How It Works

Which plan is best for "latest row per group" depends on the size of the groups. Build a table with few customers and many rows to see it.

```sql
CREATE TABLE reading (sensor int, ts timestamptz, value int);
INSERT INTO reading SELECT n % 100, '2026-01-01'::timestamptz + n * interval '1 second', n FROM generate_series(1, 300000) n;
CREATE INDEX reading_idx ON reading (sensor, ts DESC) INCLUDE (value);
CREATE TABLE sensor AS SELECT generate_series(0, 99) AS id;
VACUUM ANALYZE reading; VACUUM ANALYZE sensor;
```

`DISTINCT ON` walks all 300,000 index entries:

```sql
EXPLAIN (ANALYZE, COSTS OFF, TIMING OFF, SUMMARY OFF, BUFFERS)
SELECT DISTINCT ON (sensor) sensor, ts, value FROM reading ORDER BY sensor, ts DESC;
```

Result:

```text
                                   QUERY PLAN
---------------------------------------------------------------------------------
 Unique (actual rows=100 loops=1)
   Buffers: shared hit=1 read=1480
   ->  Index Only Scan using reading_idx on reading (actual rows=300000 loops=1)
         Heap Fetches: 0
         Buffers: shared hit=1 read=1480
 Planning:
   Buffers: shared hit=12
(7 rows)
```

`LATERAL` makes 100 short index visits:

```sql
EXPLAIN (ANALYZE, COSTS OFF, TIMING OFF, SUMMARY OFF, BUFFERS)
SELECT s.id, r.* FROM sensor s
CROSS JOIN LATERAL (SELECT ts, value FROM reading WHERE sensor = s.id ORDER BY ts DESC LIMIT 1) r;
```

Result:

```text
                                     QUERY PLAN
------------------------------------------------------------------------------------
 Nested Loop (actual rows=100 loops=1)
   Buffers: shared hit=295 read=7
   ->  Seq Scan on sensor s (actual rows=100 loops=1)
         Buffers: shared hit=1
   ->  Limit (actual rows=1 loops=100)
         Buffers: shared hit=294 read=7
         ->  Index Only Scan using reading_idx on reading (actual rows=1 loops=100)
               Index Cond: (sensor = s.id)
               Heap Fetches: 0
               Buffers: shared hit=294 read=7
 Planning:
   Buffers: shared hit=5
(12 rows)
```

Compare the `Buffers` lines. They count the 8 kB pages that were read, which is the real work done.

```svg
<svg viewBox="0 0 760 175" width="100%" font-family="ui-sans-serif,system-ui,sans-serif" font-size="12.5" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Latest row per group: which form to use">
<defs><marker id="p12_13" markerWidth="9" markerHeight="9" refX="7" refY="3" orient="auto"><path d="M0,0 L7,3 L0,6 Z" fill="#64748b"/></marker><marker id="p12_13b" markerWidth="9" markerHeight="9" refX="0" refY="3" orient="auto"><path d="M7,0 L0,3 L7,6 Z" fill="#64748b"/></marker></defs>
<text x="380" y="20" text-anchor="middle" fill="#64748b" font-size="13">Latest row per group: which form to use</text>
<rect x="10" y="34" width="237" height="33" rx="8" fill="#f8fafc" stroke="#64748b"/>
<text x="129" y="54" text-anchor="middle" fill="#1e293b" font-weight="600">Few groups, many rows each</text>
<rect x="261" y="34" width="237" height="33" rx="8" fill="#f8fafc" stroke="#64748b"/>
<text x="380" y="54" text-anchor="middle" fill="#1e293b" font-weight="600">Many groups, few rows each</text>
<rect x="513" y="34" width="237" height="33" rx="8" fill="#f8fafc" stroke="#64748b"/>
<text x="631" y="54" text-anchor="middle" fill="#1e293b" font-weight="600">Need top N or running values</text>
<line x1="380" y1="81" x2="380" y2="105" stroke="#64748b" marker-end="url(#p12_13)"/>
<rect x="10" y="111" width="237" height="50" rx="8" fill="#ecfdf5" stroke="#059669"/>
<text x="129" y="132" text-anchor="middle" fill="#1e293b" font-weight="600">LATERAL + LIMIT</text>
<text x="129" y="148" text-anchor="middle" fill="#475569" font-size="11">index on (group, sort)</text>
<rect x="261" y="111" width="237" height="50" rx="8" fill="#ecfdf5" stroke="#059669"/>
<text x="380" y="132" text-anchor="middle" fill="#1e293b" font-weight="600">DISTINCT ON</text>
<text x="380" y="148" text-anchor="middle" fill="#475569" font-size="11">one ordered pass</text>
<rect x="513" y="111" width="237" height="50" rx="8" fill="#eff6ff" stroke="#2563eb"/>
<text x="631" y="132" text-anchor="middle" fill="#1e293b" font-weight="600">LATERAL, or</text>
<text x="631" y="148" text-anchor="middle" fill="#475569" font-size="11">row_number()</text>
</svg>
```

## 5. In Production

- **Match the index to the query.** For `DISTINCT ON (a) ... ORDER BY a, b DESC`, create `(a, b DESC)`.
- **Choose the time zone on purpose.** `date_trunc('day', ts)` uses the session's zone. Pass it explicitly: `date_trunc('day', ts, 'Europe/Berlin')`.
- **Check the size of generated series.** A wrong end date can produce billions of rows.
- **LATERAL is a loop.** It suits a limited outer side. With a million outer rows and no index, it crawls.
- **Portability.** `DISTINCT ON` and `LATERAL ... LIMIT` aren't available everywhere. If you support several databases, keep the window function form.

## 6. Common Mistakes

1. ⚠️ **`DISTINCT ON` without `ORDER BY`.** You get an arbitrary row per group. Fix: always order it, with a unique tie-breaker.
2. ⚠️ **Confusing `DISTINCT ON (a), b` with `DISTINCT a, b`.** The first gives one row per `a`. The second gives every distinct pair.
3. ⚠️ **`CROSS JOIN LATERAL` dropping rows.** Outer rows with no match vanish. Fix: `LEFT JOIN LATERAL ... ON true`.
4. ⚠️ **Filtering the right side of a LEFT JOIN in `WHERE`.** It removes the empty days. Fix: move the condition into `ON`.
5. ⚠️ **Keyset pagination on a column that isn't unique.** Rows are skipped or repeated. Fix: add the primary key to the sort.

## 7. Interview Questions

**Q: How do you get the latest order per customer in PostgreSQL?**
A: `SELECT DISTINCT ON (customer_id) * FROM orders ORDER BY customer_id, created_at DESC, id DESC`, with an index on those columns. When each customer has many orders, I'd use a `LATERAL` subquery with `LIMIT 1` instead.

**Q: What does `LATERAL` do?**
A: It allows a subquery in `FROM` to reference earlier tables, so it runs once per outer row. It is the natural way to do top-N per group, or to call a set-returning function with column arguments.

**Q: What is `FILTER`, and why prefer it over `CASE`?**
A: It restricts one aggregate to matching rows. It's easier to read, works with any aggregate including `array_agg`, and needs no placeholder for rows that don't match.

**Q: How do you show days with zero sales?**
A: Generate the days with `generate_series`, left join the sales on a half-open time range and use `coalesce(sum(...), 0)`.

**Q: Why is keyset pagination faster than `OFFSET`?**
A: `OFFSET` produces and discards all skipped rows, so cost grows with page depth. Keyset jumps to the right place in the index. The trade-off is that you can't jump straight to page 500.

**Q: How do you calculate a median?**
A: `percentile_cont(0.5) WITHIN GROUP (ORDER BY x)`. It interpolates between the middle values. `percentile_disc` returns an actual value from the data.

**Q: (Senior) When does LATERAL beat a window function, and when does it lose?**
A: It wins when there are few groups with many rows each and an index on the group and sort key, because it reads only N entries per group. It loses when there are a huge number of groups or no suitable index. Then one sequential pass with a window function or `DISTINCT ON` is cheaper.

**Q: (Senior) PostgreSQL has no automatic "loose index scan" for `SELECT DISTINCT sensor`. How do you get that effect?**
A: With a recursive CTE that repeatedly finds the next value: `SELECT min(sensor) FROM reading WHERE sensor > previous`. Each step is one index probe, so 100 values cost 100 probes instead of a full scan. If a parent table lists the values, querying that is simpler.

## 8. Practice

- [ ] Return the top three products per category using `LATERAL`, including empty categories.
- [ ] Write a weekly report with total, paid and refunded amounts, with no missing weeks.
- [ ] Convert an `OFFSET` endpoint to keyset pagination and compare `BUFFERS` for a deep page.
- [ ] Compute the median and 95th percentile response time per endpoint.
- [ ] Compare `DISTINCT ON`, `row_number()` and `LATERAL` on your own largest table.

## 9. Quick Revision

> [!TIP]
> Latest per group: **`DISTINCT ON (g) ... ORDER BY g, ts DESC, id DESC`**. Few big groups or top N: **`LEFT JOIN LATERAL (... LIMIT n) ON true`**. Conditional totals: `FILTER (WHERE ...)`. Gap-free dates: `generate_series` + LEFT JOIN on a range. Median: `percentile_cont`. Deep pages: `(ts, id) < (...)`.

**References:** PostgreSQL 17 docs: "SELECT", "Table Expressions: LATERAL", "Aggregate Functions", "Set Returning Functions"

---
*PostgreSQL Handbook — chapter 12.*
