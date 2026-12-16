# 17 · GIN, GiST, BRIN & Specialized Indexes

> **In one line:** B-tree covers most needs. GIN handles "contains", GiST handles overlap and distance, BRIN handles huge ordered tables, and partial indexes make any of them smaller.

---

## 1. Overview

The [SQL Handbook](../sql/topic.html?p=19-indexes) explains B-trees, composite column order and covering indexes. This chapter picks up where it stops: the other index types in PostgreSQL, how to choose an operator class, and how to prove that an index is worth keeping.

Every index costs something. It takes disk and memory, slows each write and can block the cheapest kind of update. So the question is never just "would an index help?" but "does it help enough?"

## 2. Core Concepts

- **Access method.** The index type: `btree`, `hash`, `gin`, `gist`, `spgist`, `brin`.
- **Operator class.** Tells an index which operators it supports for a type. `text_pattern_ops` and `jsonb_path_ops` are examples.
- **Partial index.** Covers only rows that match a `WHERE` clause.
- **Expression index.** Stores the result of an expression, such as `lower(email)`.
- **`INCLUDE`.** Extra columns stored in the index for index-only scans, but not used for searching.
- **Bitmap scan.** Collects matching row locations first, then reads the table page by page. It can combine several indexes.
- **Correlation.** How closely a column's order matches the physical row order. BRIN depends on it.

| Type | Answers | Typical column |
|---|---|---|
| B-tree | `=`, `<`, `>`, `BETWEEN`, `ORDER BY`, `LIKE 'abc%'` | Ids, dates, text |
| Hash | `=` only | Long strings compared for equality |
| GIN | "Which rows contain this element?" | Arrays, `jsonb`, `tsvector`, trigrams |
| GiST | Overlap, containment, nearest | Ranges, geometry |
| SP-GiST | Prefixes, partitioned spaces | IP networks, points, phone numbers |
| BRIN | "Which blocks could contain this range?" | Timestamps in append-only tables |

## 3. Hands-On

```sql
CREATE TABLE event (
  id         bigint GENERATED ALWAYS AS IDENTITY,
  user_id    int NOT NULL,
  kind       text NOT NULL,
  processed  boolean NOT NULL,
  tags       text[] NOT NULL,
  created_at timestamptz NOT NULL
);
INSERT INTO event (user_id, kind, processed, tags, created_at)
SELECT (n * 7919::bigint) % 50000, 'kind' || n % 20, n % 1000 <> 0,
       ARRAY['t' || n % 5000, 't' || n % 7],
       '2026-01-01'::timestamptz + n * interval '10 seconds'
FROM generate_series(1, 1000000) n;
VACUUM ANALYZE event;
```

### BRIN compared with B-tree

```sql
CREATE INDEX event_created_btree ON event (created_at);
CREATE INDEX event_created_brin  ON event USING brin (created_at);
SELECT relname, pg_size_pretty(pg_relation_size(oid)) AS size
FROM pg_class WHERE relname LIKE 'event_created_%' ORDER BY 1;
```

Result:

```text
       relname       | size
---------------------+-------
 event_created_brin  | 24 kB
 event_created_btree | 21 MB
(2 rows)
```

A BRIN index stores only the lowest and highest value for each group of 128 pages, which is why it's tiny. Drop the B-tree and see how it answers a range query.

```sql
DROP INDEX event_created_btree;
EXPLAIN (ANALYZE, COSTS OFF, TIMING OFF, SUMMARY OFF, BUFFERS)
SELECT count(*) FROM event
WHERE created_at >= '2026-02-01' AND created_at < '2026-02-02';
```

Result:

```text
                                                                              QUERY PLAN
----------------------------------------------------------------------------------------------------------------------------------------------------------------------
 Aggregate (actual rows=1 loops=1)
   Buffers: shared hit=261
   ->  Bitmap Heap Scan on event (actual rows=8640 loops=1)
         Recheck Cond: ((created_at >= '2026-02-01 00:00:00+00'::timestamp with time zone) AND (created_at < '2026-02-02 00:00:00+00'::timestamp with time zone))
         Rows Removed by Index Recheck: 12267
         Heap Blocks: lossy=256
         Buffers: shared hit=261
         ->  Bitmap Index Scan on event_created_brin (actual rows=2560 loops=1)
               Index Cond: ((created_at >= '2026-02-01 00:00:00+00'::timestamp with time zone) AND (created_at < '2026-02-02 00:00:00+00'::timestamp with time zone))
               Buffers: shared hit=5
 Planning:
   Buffers: shared hit=22
(12 rows)
```

It reads whole groups of pages and discards the rows that don't match ("Rows Removed by Index Recheck"). For reports over days, that is an excellent trade for an index almost a thousand times smaller. For finding one row, use a B-tree.

BRIN works only when the physical order follows the column. Check it first:

```sql
SELECT attname, round(correlation::numeric, 3) AS correlation
FROM pg_stats WHERE tablename = 'event' AND attname IN ('created_at', 'user_id') ORDER BY 1;
```

Result:

```text
  attname   | correlation
------------+-------------
 created_at |       1.000
 user_id    |       0.014
(2 rows)
```

Near 1 or -1 is good. Near 0, BRIN would have to read almost the whole table.

### Partial index for a queue-like column

Only one row in a thousand is unprocessed. Index only those.

```sql
CREATE INDEX event_all_idx  ON event (processed, created_at);
CREATE INDEX event_todo_idx ON event (created_at) WHERE NOT processed;
SELECT relname, pg_size_pretty(pg_relation_size(oid)) AS size
FROM pg_class WHERE relname IN ('event_all_idx', 'event_todo_idx') ORDER BY 1;
```

Result:

```text
    relname     | size
----------------+-------
 event_all_idx  | 30 MB
 event_todo_idx | 40 kB
(2 rows)
```

Drop the full one, and the query uses the partial index:

```sql
DROP INDEX event_all_idx;
EXPLAIN (COSTS OFF) SELECT id FROM event WHERE NOT processed ORDER BY created_at LIMIT 10;
```

Result:

```text
                   QUERY PLAN
------------------------------------------------
 Limit
   ->  Index Scan using event_todo_idx on event
(2 rows)
```

The query must **imply** the index condition. The planner has to prove that from the SQL text, so a parameter such as `processed = $1` can prevent it.

Partial *unique* indexes also express business rules: "one active subscription per user" is `CREATE UNIQUE INDEX ON subscription (user_id) WHERE active`.

### GIN for elements inside a value

```sql
CREATE INDEX event_tags_idx ON event USING gin (tags);
EXPLAIN (ANALYZE, COSTS OFF, TIMING OFF, SUMMARY OFF)
SELECT id FROM event WHERE tags @> '{t4321}';
```

Result:

```text
                             QUERY PLAN
---------------------------------------------------------------------
 Bitmap Heap Scan on event (actual rows=200 loops=1)
   Recheck Cond: (tags @> '{t4321}'::text[])
   Heap Blocks: exact=200
   ->  Bitmap Index Scan on event_tags_idx (actual rows=200 loops=1)
         Index Cond: (tags @> '{t4321}'::text[])
(5 rows)
```

### LIKE prefixes and collations

With most collations, a plain B-tree can't serve `LIKE 'abc%'`, because linguistic sorting doesn't follow character order. Add an operator class made for it:

```sql
CREATE TABLE page (url text NOT NULL);
INSERT INTO page SELECT '/shop/' || md5(n::text) FROM generate_series(1, 100000) n;
CREATE INDEX page_plain_idx ON page (url);
ANALYZE page;
EXPLAIN (COSTS OFF) SELECT * FROM page WHERE url LIKE '/shop/abc1%';
CREATE INDEX page_pattern_idx ON page (url text_pattern_ops);
EXPLAIN (COSTS OFF) SELECT * FROM page WHERE url LIKE '/shop/abc1%';
```

Result:

```text
               QUERY PLAN
----------------------------------------
 Seq Scan on page
   Filter: (url ~~ '/shop/abc1%'::text)
(2 rows)

                                   QUERY PLAN
--------------------------------------------------------------------------------
 Index Only Scan using page_pattern_idx on page
   Index Cond: ((url ~>=~ '/shop/abc1'::text) AND (url ~<~ '/shop/abc2'::text))
   Filter: (url ~~ '/shop/abc1%'::text)
(3 rows)
```

### Uniqueness and NULL

```sql
CREATE TABLE coupon (code text, customer_id int, UNIQUE NULLS NOT DISTINCT (code, customer_id));
INSERT INTO coupon VALUES ('WELCOME', NULL);
INSERT INTO coupon VALUES ('WELCOME', NULL);
```

Result:

```text
ERROR:  duplicate key value violates unique constraint "coupon_code_customer_id_key"
DETAIL:  Key (code, customer_id)=(WELCOME, null) already exists.
```

By default NULLs count as different from each other, so both rows would be accepted. `NULLS NOT DISTINCT` needs version 15 or later.

## 4. How It Works

```svg
<svg viewBox="0 0 760 115" width="100%" font-family="ui-sans-serif,system-ui,sans-serif" font-size="12.5" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="What each index type stores">
<defs><marker id="p17_9" markerWidth="9" markerHeight="9" refX="7" refY="3" orient="auto"><path d="M0,0 L7,3 L0,6 Z" fill="#64748b"/></marker><marker id="p17_9b" markerWidth="9" markerHeight="9" refX="0" refY="3" orient="auto"><path d="M7,0 L0,3 L7,6 Z" fill="#64748b"/></marker></defs>
<text x="380" y="20" text-anchor="middle" fill="#64748b" font-size="13">What each index type stores</text>
<rect x="10" y="34" width="174" height="67" rx="8" fill="#eff6ff" stroke="#2563eb"/>
<text x="97" y="54" text-anchor="middle" fill="#1e293b" font-weight="600">B-tree</text>
<text x="97" y="72" text-anchor="middle" fill="#475569" font-size="11">sorted keys, each</text>
<text x="97" y="88" text-anchor="middle" fill="#475569" font-size="11">pointing to a row</text>
<rect x="198" y="34" width="174" height="67" rx="8" fill="#ecfdf5" stroke="#059669"/>
<text x="286" y="54" text-anchor="middle" fill="#1e293b" font-weight="600">GIN</text>
<text x="286" y="72" text-anchor="middle" fill="#475569" font-size="11">one entry per element</text>
<text x="286" y="88" text-anchor="middle" fill="#475569" font-size="11">with a list of rows</text>
<rect x="387" y="34" width="174" height="67" rx="8" fill="#fff7ed" stroke="#d97706"/>
<text x="474" y="54" text-anchor="middle" fill="#1e293b" font-weight="600">GiST</text>
<text x="474" y="72" text-anchor="middle" fill="#475569" font-size="11">nested bounding boxes</text>
<text x="474" y="88" text-anchor="middle" fill="#475569" font-size="11">searched from the top</text>
<rect x="576" y="34" width="174" height="67" rx="8" fill="#f5f3ff" stroke="#7c3aed"/>
<text x="663" y="54" text-anchor="middle" fill="#1e293b" font-weight="600">BRIN</text>
<text x="663" y="72" text-anchor="middle" fill="#475569" font-size="11">min and max per</text>
<text x="663" y="88" text-anchor="middle" fill="#475569" font-size="11">group of pages</text>
</svg>
```

**GIN** is expensive to update, because one row may add many entries. New entries first go to an unsorted *pending list* and are merged later. That makes inserts faster, and an occasional insert slow. For steady latency, turn it off with `WITH (fastupdate = off)`.

**GiST** groups values into nested regions, so it can answer "overlaps" and "nearest first" (`ORDER BY location <-> point LIMIT 5`). It may need to re-check candidates.

**Bitmap scans** let PostgreSQL combine indexes. For `WHERE a = 1 AND b = 2` with two single-column indexes, it builds two bitmaps and intersects them. One composite index is still faster for a query you run often.

## 5. In Production

- **Build on live tables with `CREATE INDEX CONCURRENTLY`.** It doesn't block writes. If it fails, it leaves an invalid index that you must drop ([chapter 24](topic.html?p=24-locks-and-safe-migrations)).
- **Find indexes nobody uses.** Check every replica too, because usage is counted per server.

```sql
SELECT s.indexrelname AS index, s.idx_scan AS scans, pg_size_pretty(pg_relation_size(s.indexrelid)) AS size
FROM pg_stat_user_indexes s JOIN pg_index i USING (indexrelid)
WHERE s.idx_scan = 0 AND NOT i.indisunique
ORDER BY pg_relation_size(s.indexrelid) DESC LIMIT 5;
```

Result:

```text
      index       | scans |  size
------------------+-------+---------
 event_tags_idx   |     0 | 6976 kB
 page_plain_idx   |     0 | 5792 kB
 page_pattern_idx |     0 | 5792 kB
 event_todo_idx   |     0 | 40 kB
(4 rows)
```

- **Index foreign key columns yourself.** PostgreSQL doesn't. Without one, deleting a parent row scans the whole child table.
- **Remove redundant indexes.** An index on `(a)` is usually unnecessary when you have `(a, b)`.
- **Indexed columns that change often are costly.** Updating one prevents the cheap in-page update known as HOT ([chapter 22](topic.html?p=22-processes-and-storage)). BRIN indexes are an exception since version 16.
- **Rebuild bloated indexes** with `REINDEX INDEX CONCURRENTLY`.

## 6. Common Mistakes

1. ⚠️ **BRIN on randomly ordered data.** It's small and useless. Fix: check `correlation` first.
2. ⚠️ **GIN for `= ANY(tags)` or `->>`.** The operators don't match. Fix: query with `@>`.
3. ⚠️ **Partial index ignored by a parameterized query.** Fix: write the condition as a literal in the SQL.
4. ⚠️ **Expression mismatch.** An index on `lower(email)` doesn't help `WHERE email ILIKE ...`. Fix: use the same expression.
5. ⚠️ **Adding a lot of `INCLUDE` columns.** The index grows as large as the table. Fix: include only what makes a hot query index-only.
6. ⚠️ **Judging an index on a tiny table.** The planner prefers a sequential scan there. Fix: test with realistic data.

## 7. Interview Questions

**Q: Which index types does PostgreSQL have, and when do you use them?**
A: B-tree for equality, ranges and sorting. GIN for values with many elements, such as arrays, JSONB and text search. GiST for ranges, geometry and nearest neighbour. BRIN for very large tables in natural order. Hash for equality on long values. SP-GiST for prefixes and partitioned spaces.

**Q: How does BRIN work, and when does it fail?**
A: It stores the minimum and maximum for each block range, and a query skips ranges that can't match. If values are scattered, every range covers almost everything and nothing is skipped.

**Q: What is a partial index good for?**
A: Queries that always target a small subset, like unprocessed jobs. It's smaller, stays in memory and costs nothing for rows outside the condition. A partial unique index can also enforce a conditional rule.

**Q: Why is GIN slower to update than a B-tree?**
A: One row can produce many index entries, one per element. The pending list softens that by batching the merge, at the price of occasional latency spikes.

**Q: Does PostgreSQL index foreign keys automatically?**
A: No. The referenced side has a unique index, but the referencing column doesn't. You should nearly always add one, for joins and for deletes on the parent.

**Q: What is an index-only scan, and why might it still read the table?**
A: All needed columns are in the index, so the table can be skipped. But visibility is stored in the table. If the visibility map doesn't mark the page all-visible, PostgreSQL must check it. Regular vacuuming keeps heap fetches low.

**Q: (Senior) A table has 14 indexes and slow writes. How do you decide which to drop?**
A: Collect `idx_scan` on the primary and all replicas over a full business cycle, keep those that enforce constraints, and find ones that are a prefix of another. Then I drop them one at a time with `DROP INDEX CONCURRENTLY`, keep the definition ready, and watch `pg_stat_statements`. The extension `hypopg` can show beforehand how plans would look without an index.

**Q: (Senior) Two single-column indexes or one composite index?**
A: For a frequent query that filters on both, a composite index is faster, because it goes straight to the matching range. Separate indexes are more flexible for varying filters through bitmap combination, but read more pages and can't provide a sort order. I design for the top queries and accept bitmaps for the rest.

## 8. Practice

- [ ] Compare B-tree and BRIN on an append-only log for a one-hour and a one-month range.
- [ ] Shuffle the same table with `ORDER BY random()` and show that BRIN stops helping.
- [ ] Replace a full index on a status column with a partial one and measure the size.
- [ ] Find foreign key columns without an index in your own database.
- [ ] Write a nearest-neighbour query and check that GiST returns rows already sorted.

## 9. Quick Revision

> [!TIP]
> **B-tree** = default. **GIN** = contains (`@>`, `@@`). **GiST** = overlaps and nearest. **BRIN** = huge and ordered, needs correlation near ±1. **Partial** = small subset, and the query must imply its condition. Prefix `LIKE` needs `text_pattern_ops`. Index foreign keys yourself. Build `CONCURRENTLY`. Unused index = write tax.

**References:** PostgreSQL 17 docs: "Index Types", "Operator Classes", "Partial Indexes", "BRIN Indexes"

---
*PostgreSQL Handbook — chapter 17.*
