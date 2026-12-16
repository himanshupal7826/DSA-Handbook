# 21 · Running Partitioned Tables

> **In one line:** Partition mainly to delete old data instantly and keep maintenance small, and automate the creation of new partitions before you need them.

---

## 1. Overview

A partitioned table is one logical table made of many physical ones. The [SQL Handbook](../sql/topic.html?p=23-partitioning) covers range, list and hash partitioning and pruning. This chapter is about living with partitions: adding, attaching, detaching and dropping them without blocking users.

The strongest reason to partition is **retention**. Deleting 200 million old rows takes hours and leaves bloat behind. Dropping a partition takes milliseconds.

| Partition when | Don't partition when |
|---|---|
| You regularly remove old data by time | The table fits comfortably in memory |
| The table is above roughly 100 GB | You only hope that queries get faster |
| Most queries filter on the partition key | Queries rarely include the key |
| Vacuum or index builds take too long | You need a unique key without the partition column |

## 2. Core Concepts

- **Partition key.** The column that decides where a row goes. It must be part of every primary key and unique constraint.
- **Parent.** Holds no rows itself. Queries and inserts go to it.
- **Default partition.** Catches rows that fit nowhere else. Convenient, and a trap later.
- **Pruning.** Skipping partitions that can't match, during planning or execution.
- **Attach and detach.** Make an existing table a partition, or a partition a standalone table.
- **Partitioned index.** Created on the parent, it exists on all partitions and is added to new ones automatically.

## 3. Hands-On

### Create and route

```sql
CREATE TABLE metric (
  device_id  int NOT NULL,
  ts         timestamptz NOT NULL,
  value      double precision NOT NULL,
  PRIMARY KEY (device_id, ts)
) PARTITION BY RANGE (ts);

CREATE TABLE metric_2026_01 PARTITION OF metric FOR VALUES FROM ('2026-01-01') TO ('2026-02-01');
CREATE TABLE metric_2026_02 PARTITION OF metric FOR VALUES FROM ('2026-02-01') TO ('2026-03-01');

INSERT INTO metric
SELECT d, ts, random() FROM generate_series(1, 20) d,
  generate_series('2026-01-01'::timestamptz, '2026-02-28 23:00+00', '1 hour') ts;

SELECT tableoid::regclass AS partition, count(*) FROM metric GROUP BY 1 ORDER BY 1;
```

Result:

```text
   partition    | count
----------------+-------
 metric_2026_01 | 14880
 metric_2026_02 | 13440
(2 rows)
```

The lower bound is included and the upper bound isn't, so ranges line up exactly. `tableoid` tells you where a row lives.

A row without a matching partition is an error:

```sql
INSERT INTO metric VALUES (1, '2026-03-05', 1.0);
```

Result:

```text
ERROR:  no partition of relation "metric" found for row
DETAIL:  Partition key of the failing row contains (ts) = (2026-03-05 00:00:00+00).
```

This is why partitions must be created **in advance**.

### See pruning

```sql
EXPLAIN (COSTS OFF) SELECT avg(value) FROM metric
WHERE ts >= '2026-02-10' AND ts < '2026-02-11';
```

Result:

```text
                                                                 QUERY PLAN
--------------------------------------------------------------------------------------------------------------------------------------------
 Aggregate
   ->  Seq Scan on metric_2026_02 metric
         Filter: ((ts >= '2026-02-10 00:00:00+00'::timestamp with time zone) AND (ts < '2026-02-11 00:00:00+00'::timestamp with time zone))
(3 rows)
```

Only February is scanned. Wrapping the key in a function disables pruning: `date_trunc('day', ts) = '2026-02-10'` reads every partition.

### The unique key rule

```sql
CREATE TABLE payment (id bigint PRIMARY KEY, paid_at timestamptz NOT NULL) PARTITION BY RANGE (paid_at);
```

Result:

```text
ERROR:  unique constraint on partitioned table must include all partitioning columns
DETAIL:  PRIMARY KEY constraint on table "payment" lacks column "paid_at" which is part of the partition key.
```

Each partition has its own index, so PostgreSQL can enforce uniqueness only inside one of them. The key has to contain the partition column: `PRIMARY KEY (id, paid_at)`. Nothing then stops the same `id` from appearing in two months. Use identity or UUID values to avoid that in practice.

### Add a partition without blocking

`CREATE TABLE ... PARTITION OF` takes an `ACCESS EXCLUSIVE` lock on the parent. Attaching a ready-made table needs only a weaker one that allows reads and writes.

```sql
CREATE TABLE metric_2026_03 (LIKE metric INCLUDING DEFAULTS INCLUDING CONSTRAINTS);
-- prove the range first, so ATTACH does not have to scan the table
ALTER TABLE metric_2026_03 ADD CONSTRAINT march CHECK (ts >= '2026-03-01' AND ts < '2026-04-01');
-- ... bulk load March data here, then build its index ...
ALTER TABLE metric_2026_03 ADD PRIMARY KEY (device_id, ts);
ALTER TABLE metric ATTACH PARTITION metric_2026_03 FOR VALUES FROM ('2026-03-01') TO ('2026-04-01');
ALTER TABLE metric_2026_03 DROP CONSTRAINT march;
```

This is also the fastest way to load a lot of data into a live table.

### Remove old data

```sql
ALTER TABLE metric DETACH PARTITION metric_2026_01 CONCURRENTLY;
SELECT inhrelid::regclass AS remaining FROM pg_inherits WHERE inhparent = 'metric'::regclass ORDER BY 1;
DROP TABLE metric_2026_01;
```

Result:

```text
   remaining
----------------
 metric_2026_02
 metric_2026_03
(2 rows)
```

`CONCURRENTLY` doesn't block queries, but it can't run in a transaction block and isn't allowed when a default partition exists. Between detaching and dropping, you can export the table to cheap storage.

### Create an index on a busy partitioned table

The parent doesn't support `CREATE INDEX CONCURRENTLY`. Build it in pieces:

```sql
CREATE INDEX metric_value_idx ON ONLY metric (value);  -- not valid yet
CREATE INDEX CONCURRENTLY metric_2026_02_value_idx ON metric_2026_02 (value);
CREATE INDEX CONCURRENTLY metric_2026_03_value_idx ON metric_2026_03 (value);
ALTER INDEX metric_value_idx ATTACH PARTITION metric_2026_02_value_idx;
ALTER INDEX metric_value_idx ATTACH PARTITION metric_2026_03_value_idx;
SELECT indisvalid FROM pg_index WHERE indexrelid = 'metric_value_idx'::regclass;
```

Result:

```text
 indisvalid
------------
 t
(1 row)
```

The parent index becomes valid when the last partition is attached.

## 4. How It Works

```svg
<svg viewBox="0 0 760 98" width="100%" font-family="ui-sans-serif,system-ui,sans-serif" font-size="12.5" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="A rolling window of monthly partitions">
<defs><marker id="p21_7" markerWidth="9" markerHeight="9" refX="7" refY="3" orient="auto"><path d="M0,0 L7,3 L0,6 Z" fill="#64748b"/></marker><marker id="p21_7b" markerWidth="9" markerHeight="9" refX="0" refY="3" orient="auto"><path d="M7,0 L0,3 L7,6 Z" fill="#64748b"/></marker></defs>
<text x="380" y="20" text-anchor="middle" fill="#64748b" font-size="13">A rolling window of monthly partitions</text>
<rect x="10" y="34" width="137" height="50" rx="8" fill="#fef2f2" stroke="#dc2626"/>
<text x="78" y="54" text-anchor="middle" fill="#1e293b" font-weight="600">January</text>
<text x="78" y="72" text-anchor="middle" fill="#475569" font-size="11">detach, archive, drop</text>
<rect x="161" y="34" width="137" height="50" rx="8" fill="#f8fafc" stroke="#64748b"/>
<text x="229" y="54" text-anchor="middle" fill="#1e293b" font-weight="600">February</text>
<text x="229" y="72" text-anchor="middle" fill="#475569" font-size="11">read-mostly</text>
<rect x="312" y="34" width="137" height="50" rx="8" fill="#ecfdf5" stroke="#059669"/>
<text x="380" y="54" text-anchor="middle" fill="#1e293b" font-weight="600">March</text>
<text x="380" y="72" text-anchor="middle" fill="#475569" font-size="11">current writes</text>
<rect x="462" y="34" width="137" height="50" rx="8" fill="#eff6ff" stroke="#2563eb"/>
<text x="531" y="54" text-anchor="middle" fill="#1e293b" font-weight="600">April</text>
<text x="531" y="72" text-anchor="middle" fill="#475569" font-size="11">created in advance</text>
<rect x="613" y="34" width="137" height="50" rx="8" fill="#eff6ff" stroke="#2563eb"/>
<text x="682" y="54" text-anchor="middle" fill="#1e293b" font-weight="600">May</text>
<text x="682" y="72" text-anchor="middle" fill="#475569" font-size="11">created in advance</text>
</svg>
```

- **Inserts** are routed by the key, which costs little.
- **Updates** that change the key move the row to another partition, as a delete plus an insert.
- **Planning time** grows with the number of partitions that remain after pruning. A few hundred is fine. Many thousands cause trouble.
- **Vacuum** handles each partition separately. Old ones that no longer change need almost no work.
- **Locks.** A query that isn't pruned locks every partition and index. That slows down busy systems, so include the key in your queries.

### The default partition trap

A default partition avoids insert errors. But adding a new partition then makes PostgreSQL scan the default one, under an exclusive lock, to check that no row belongs in the new range. It also blocks `DETACH CONCURRENTLY`. If you use one, alert as soon as it contains a row.

### Choosing the size

Match partitions to your retention period and aim for roughly 10 to 100 partitions in total. Deleting data after 90 days? Use daily or weekly partitions. After two years? Use monthly.

## 5. In Production

- **Automate creation and removal.** `pg_partman` with `pg_cron` is the usual choice:

```sql
SELECT partman.create_parent(
  p_parent_table := 'public.metric', p_control := 'ts',
  p_interval := '1 month', p_premake := 4);
UPDATE partman.part_config SET retention = '12 months', retention_keep_table = false
WHERE parent_table = 'public.metric';
SELECT cron.schedule('partman', '0 2 * * *', $$CALL partman.run_maintenance_proc()$$);
```

- **Alert when fewer than two future partitions exist.** Missing ones stop all inserts at midnight.
- **Run `ANALYZE metric`** on the parent regularly. Autovacuum analyzes only the partitions.
- **Converting an existing table:** rename it, create a partitioned table, attach the old one as a single large partition after validating a `CHECK` constraint, and let new data flow into new partitions.
- **Foreign keys** to a partitioned table must reference the full key, including the partition column.

## 6. Common Mistakes

1. ⚠️ **Partitioning a 5 GB table for speed.** A good index is better and simpler. Fix: partition for retention and maintenance.
2. ⚠️ **Queries without the partition key.** They visit every partition. Fix: add a time range to the query.
3. ⚠️ **Forgetting next month.** Fix: automate, and monitor it.
4. ⚠️ **Too many partitions.** Hourly ones for five years make 43,800 tables. Fix: choose larger intervals.
5. ⚠️ **Deleting rows instead of dropping partitions.** You lose the main benefit. Fix: align partitions with retention.

## 7. Interview Questions

**Q: Why partition a table in PostgreSQL?**
A: Mainly to remove old data instantly, to keep vacuum and index builds manageable and to let queries on recent data touch less. It isn't a general speed-up. A lookup by an indexed key is about as fast either way.

**Q: Why must the primary key include the partition key?**
A: Indexes are local to each partition and there are no global ones. Uniqueness can only be checked within a partition, so the key must determine which partition a row belongs to.

**Q: How do you delete a month of data from a huge table?**
A: With monthly partitions, detach concurrently and drop the table. Without partitions, delete in small batches with pauses, then deal with the bloat.

**Q: What is partition pruning?**
A: Excluding partitions whose bounds can't match the query. It happens at planning time for constants and at execution time for parameters and joins. It needs a direct condition on the partition key.

**Q: What is the problem with a default partition?**
A: It hides missing partitions, must be scanned under a lock whenever you add a new one, and rules out concurrent detaching.

**Q: How do you add a partition with minimal locking?**
A: Create a standalone table with the same structure, load it, add a matching `CHECK` constraint and the indexes, and then attach it. The constraint lets PostgreSQL skip the validation scan.

**Q: (Senior) How would you turn a 2 TB table into a partitioned one without downtime?**
A: Add a `CHECK` constraint with `NOT VALID`, validate it online, and make sure the primary key contains the partition column. In a short transaction, rename the old table, create the partitioned one, attach the old table for its range and add a partition for new data. Later I'd move the old data out in batches, or let it expire. If the key must change first, a logical copy with a switchover is cleaner.

**Q: (Senior) After partitioning, a query became slower. What are the likely reasons?**
A: The filter doesn't prune, so each lookup probes every partition's index. Or planning now dominates because of the number of partitions. Or the parent has no statistics and joins are estimated badly. I'd check `EXPLAIN (ANALYZE)` for the partitions visited and the planning time, then add the key to the query, use fewer partitions and analyze the parent.

## 8. Practice

- [ ] Build a 12-month table and drop the oldest month while another session keeps inserting.
- [ ] Compare `DELETE` with `DROP` for one million rows, in time and in table size.
- [ ] Attach a loaded table with and without the matching `CHECK` constraint and compare the time.
- [ ] Write a function that creates the next three monthly partitions if they're missing.
- [ ] Find a query in your application that would not prune.

## 9. Quick Revision

> [!TIP]
> Partition for **retention**, not for speed. Key must be in **every unique key**. No matching partition = insert error, so **create ahead and alert**. Add: build table + `CHECK` → **`ATTACH`**. Remove: **`DETACH ... CONCURRENTLY`** → `DROP`. Avoid default partitions. `ANALYZE` the parent. Index: `ON ONLY` parent, then attach each piece.

**References:** PostgreSQL 17 docs: "Table Partitioning", "ALTER TABLE", "CREATE INDEX"; pg_partman documentation

---
*PostgreSQL Handbook — chapter 21.*
