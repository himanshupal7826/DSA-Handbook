# 22 · Processes, Pages, TOAST & HOT

> **In one line:** Tables are files made of 8 kB pages, every update writes a new row version, and keeping that version on the same page is what makes updates cheap.

---

## 1. Overview

You can use PostgreSQL for years without seeing a page. But a few internal facts explain most of its behaviour: why updates leave dead rows, why wide values hardly slow down scans, why one extra index can double the cost of updates, and why 500 connections are too many.

Storage engines in general are covered in [Database Design](../database-design/topic.html?p=02-storage-internals). Here you will look inside real PostgreSQL pages.

## 2. Core Concepts

- **Postmaster.** The main process. It accepts connections and starts all others.
- **Backend.** The process that serves one client connection.
- **Heap.** The main storage of a table: an unordered collection of pages.
- **Page.** 8 kB, the unit of all reading and writing.
- **`ctid`.** The physical address of a row version: (page number, position).
- **Tuple.** One version of a row. `xmin` is the transaction that created it, and `xmax` the one that deleted or replaced it.
- **TOAST.** Separate storage for values that don't fit on a page.
- **HOT update.** Heap-only tuple: an update that needs no new index entries.
- **Free space map** and **visibility map.** Small side files that record where there is room, and which pages contain only rows visible to everyone.

## 3. Hands-On

### See the processes

```sql
SELECT backend_type, count(*) FROM pg_stat_activity
WHERE backend_type NOT LIKE 'parallel%' AND backend_type NOT LIKE 'autovacuum worker'
GROUP BY 1 ORDER BY 1;
```

Result:

```text
         backend_type         | count
------------------------------+-------
 autovacuum launcher          |     1
 background writer            |     1
 checkpointer                 |     1
 client backend               |     6
 logical replication launcher |     1
 walwriter                    |     1
(6 rows)
```

Each `client backend` is a full operating system process, with its own memory and its own cache of table definitions.

### Watch an update move a row

```sql
CREATE TABLE note (id int PRIMARY KEY, body text, views int NOT NULL DEFAULT 0);
INSERT INTO note VALUES (1, 'hello'), (2, 'world');
SELECT ctid, id, views FROM note ORDER BY id;
UPDATE note SET views = 1 WHERE id = 1;
SELECT ctid, id, views FROM note ORDER BY id;
```

Result:

```text
 ctid  | id | views
-------+----+-------
 (0,1) |  1 |     0
 (0,2) |  2 |     0
(2 rows)

 ctid  | id | views
-------+----+-------
 (0,3) |  1 |     1
 (0,2) |  2 |     0
(2 rows)
```

Row 1 moved from `(0,1)` to `(0,3)`. The old version is still on the page, invisible to new transactions. Never store a `ctid`, because it changes with every update.

The `pageinspect` extension shows what is really there:

```sql
CREATE EXTENSION pageinspect;
SELECT lp, lp_flags, t_xmax <> 0 AS replaced, t_ctid AS points_to,
       (t_infomask2 & 32768) > 0 AS heap_only
FROM heap_page_items(get_raw_page('note', 0));
```

Result:

```text
 lp | lp_flags | replaced | points_to | heap_only
----+----------+----------+-----------+-----------
  1 |        1 | t        | (0,3)     | f
  2 |        1 | f        | (0,2)     | f
  3 |        1 | f        | (0,3)     | t
(3 rows)
```

Position 1 points to its successor at `(0,3)`, which is marked heap-only. The index still points to position 1 and finds the new version by following that chain.

### HOT updates, and how to lose them

An update is HOT when **no indexed column changes** and the **page has room** for the new version. Compare two tables that get the same updates:

```sql
CREATE TABLE full_pages (id int PRIMARY KEY, n int) WITH (fillfactor = 100);
CREATE TABLE with_room  (id int PRIMARY KEY, n int) WITH (fillfactor = 70);
INSERT INTO full_pages SELECT g, 0 FROM generate_series(1, 20000) g;
INSERT INTO with_room  SELECT g, 0 FROM generate_series(1, 20000) g;
UPDATE full_pages SET n = 1 WHERE id % 10 = 0;
UPDATE with_room  SET n = 1 WHERE id % 10 = 0;
SELECT pg_stat_force_next_flush();
SELECT relname, n_tup_upd AS updates, n_tup_hot_upd AS hot FROM pg_stat_user_tables
WHERE relname IN ('full_pages', 'with_room') ORDER BY 1;
```

Result:

```text
 pg_stat_force_next_flush
--------------------------

(1 row)

  relname   | updates | hot
------------+---------+------
 full_pages |    2000 |    0
 with_room  |    2000 | 2000
(2 rows)
```

`fillfactor = 70` leaves 30% of each page free, so every update stayed on its page. It's worth setting on tables that are updated heavily, at the price of a larger table.

Now add an index on the column that changes:

```sql
CREATE INDEX ON with_room (n);
UPDATE with_room SET n = 2 WHERE id % 10 = 0;
SELECT pg_stat_force_next_flush();
SELECT n_tup_upd AS updates, n_tup_hot_upd AS hot FROM pg_stat_user_tables WHERE relname = 'with_room';
```

Result:

```text
 pg_stat_force_next_flush
--------------------------

(1 row)

 updates | hot
---------+------
    4000 | 2000
(1 row)
```

The number of HOT updates didn't grow. Every update now writes to **all** indexes of the table, including the primary key.

### Large values and TOAST

```sql
CREATE TABLE doc (id int PRIMARY KEY, body text);
INSERT INTO doc SELECT g, (SELECT string_agg(md5((g * 1000 + i)::text), '') FROM generate_series(1, 500) i)
FROM generate_series(1, 500) g;
SELECT pg_size_pretty(pg_relation_size('doc'))       AS main_table,
       pg_size_pretty(pg_table_size('doc'))          AS with_toast,
       pg_size_pretty(pg_indexes_size('doc'))        AS indexes,
       pg_size_pretty(pg_total_relation_size('doc')) AS total;
```

Result:

```text
 main_table | with_toast | indexes |  total
------------+------------+---------+---------
 32 kB      | 8240 kB    | 32 kB   | 8272 kB
(1 row)
```

Each value is 16 kB, but the main table stays small, because it holds only pointers. A `SELECT id` never touches the large data. `SELECT *` has to fetch and decompress all of it.

## 4. How It Works

```svg
<svg viewBox="0 0 760 192" width="100%" font-family="ui-sans-serif,system-ui,sans-serif" font-size="12.5" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Inside an 8 kB heap page">
<defs><marker id="p22_6" markerWidth="9" markerHeight="9" refX="7" refY="3" orient="auto"><path d="M0,0 L7,3 L0,6 Z" fill="#64748b"/></marker><marker id="p22_6b" markerWidth="9" markerHeight="9" refX="0" refY="3" orient="auto"><path d="M7,0 L0,3 L7,6 Z" fill="#64748b"/></marker></defs>
<text x="380" y="20" text-anchor="middle" fill="#64748b" font-size="13">Inside an 8 kB heap page</text>
<rect x="10" y="34" width="174" height="50" rx="8" fill="#f8fafc" stroke="#64748b"/>
<text x="97" y="54" text-anchor="middle" fill="#1e293b" font-weight="600">Header</text>
<text x="97" y="72" text-anchor="middle" fill="#475569" font-size="11">24 bytes</text>
<rect x="198" y="34" width="174" height="50" rx="8" fill="#eff6ff" stroke="#2563eb"/>
<text x="286" y="54" text-anchor="middle" fill="#1e293b" font-weight="600">Line pointers</text>
<text x="286" y="72" text-anchor="middle" fill="#475569" font-size="11">1, 2, 3 ... grow right</text>
<rect x="387" y="34" width="174" height="50" rx="8" fill="#ecfdf5" stroke="#059669"/>
<text x="474" y="54" text-anchor="middle" fill="#1e293b" font-weight="600">Free space</text>
<text x="474" y="72" text-anchor="middle" fill="#475569" font-size="11">room for HOT updates</text>
<rect x="576" y="34" width="174" height="50" rx="8" fill="#fff7ed" stroke="#d97706"/>
<text x="663" y="54" text-anchor="middle" fill="#1e293b" font-weight="600">Row versions</text>
<text x="663" y="72" text-anchor="middle" fill="#475569" font-size="11">added from the end</text>
<line x1="380" y1="98" x2="380" y2="122" stroke="#64748b" marker-end="url(#p22_6)"/>
<text x="390" y="114" fill="#64748b">a value above about 2 kB is compressed, then moved out</text>
<rect x="10" y="128" width="740" height="50" rx="8" fill="#f5f3ff" stroke="#7c3aed"/>
<text x="380" y="148" text-anchor="middle" fill="#1e293b" font-weight="600">TOAST table</text>
<text x="380" y="166" text-anchor="middle" fill="#475569" font-size="11">about 2 kB chunks, read only when the column is needed</text>
</svg>
```

### From query to row

1. The index gives a `ctid`, for example `(5317, 12)`.
2. The backend looks for page 5317 in shared buffers, or reads it from disk.
3. It finds line pointer 12 and follows the HOT chain if there is one.
4. It compares `xmin` and `xmax` with its snapshot to decide whether the version is visible.

That last step is why an index alone can't always answer a query. The index doesn't know whether a row is visible. The **visibility map** solves this: if a page is marked all-visible, the table isn't read. `VACUUM` maintains the map.

### Row overhead

Each row costs about 28 bytes before your data: a 24-byte header (after alignment) and a 4-byte line pointer. A table with one `int` column and a billion rows takes about 35 GB, not 4 GB. Packing many tiny values into arrays or fewer, wider rows can save a lot for time-series data.

### Files on disk

```sql
SELECT regexp_replace(pg_relation_filepath('note'), '\d+', 'N', 'g') AS path_pattern,
       pg_relation_size('note', 'main') AS main, pg_relation_size('note', 'fsm') AS fsm, pg_relation_size('note', 'vm') AS vm;
```

Result:

```text
 path_pattern | main | fsm | vm
--------------+------+-----+----
 base/N/N     | 8192 |   0 |  0
(1 row)
```

The path is `base/<database id>/<file number>`, split into 1 GB segments. `VACUUM FULL`, `TRUNCATE` and table rewrites give the table a new file number.

## 5. In Production

- **Watch the HOT ratio** on tables with many updates: `n_tup_hot_upd / n_tup_upd`. If it's low, look for an index on a changing column, or lower the fillfactor.
- **Separate hot columns from wide ones.** A `last_seen_at` that changes each minute doesn't belong in a row with a 1 kB profile, because every update copies the whole row. TOASTed values that didn't change aren't copied.
- **Use `lz4` for TOAST:** `SET default_toast_compression = 'lz4'`. It's much faster than the default, and compresses slightly less.
- **Avoid `SELECT *`** when tables contain large text or JSON columns.
- **Thousands of tables per database** make each backend cache more metadata. Long-lived connections then use hundreds of megabytes.

## 6. Common Mistakes

1. ⚠️ **Expecting an update to change a row in place.** It writes a new version. Fix: skip updates that change nothing.
2. ⚠️ **Indexing a counter or timestamp that changes constantly.** HOT updates are lost for the whole table. Fix: drop the index or move the column.
3. ⚠️ **Measuring with `pg_relation_size` only.** TOAST and indexes are missing. Fix: use `pg_total_relation_size`.
4. ⚠️ **Relying on row order without `ORDER BY`.** Rows move when updated. Fix: always sort explicitly.
5. ⚠️ **Deleting files in the data directory to free space.** It destroys the database. Fix: drop or truncate tables.

## 7. Interview Questions

**Q: What happens on disk when you update one row?**
A: PostgreSQL writes a complete new version of the row, marks the old one with the updating transaction's id and logs the change in the WAL. Unless the update is HOT, every index gets a new entry too. VACUUM later removes the old version.

**Q: What is a HOT update?**
A: An update that changes no indexed column and fits on the same page. The new version is linked from the old one, so indexes stay untouched, and old versions can be cleaned up during normal page access, without waiting for VACUUM.

**Q: What is TOAST?**
A: The mechanism for values too large for a page. When a row exceeds about 2 kB, large values are compressed and, if needed, split into chunks in a side table. They're read only when the query uses that column.

**Q: What is `ctid`, and can you use it as a key?**
A: The physical location of a row version. It changes on updates and table rewrites, so it isn't a key. It's useful for one-off tasks, such as deleting exact duplicates.

**Q: What does fillfactor do?**
A: It sets how full pages are packed on insert. A lower value leaves room for updated versions on the same page, which enables HOT updates.

**Q: What does the visibility map do?**
A: It marks pages where all rows are visible to everyone. Index-only scans can skip those pages, and VACUUM skips them too.

**Q: (Senior) Adding an index made updates twice as slow, although the index is tiny. Why?**
A: It's on a column that is frequently updated, so those updates stopped being HOT. Now each one inserts into every index on the table, writes more WAL and creates more bloat. I'd check `n_tup_hot_upd` before and after, and consider removing the index or moving the column to its own table.

**Q: (Senior) Why does PostgreSQL use processes rather than threads, and what does that mean for you?**
A: It's a design from the 1980s with good isolation: a crash or leak in one backend doesn't corrupt another's memory. The cost is memory per connection and slower context switches. So you use poolers, share data through shared memory and avoid very large connection counts. There is ongoing work on moving to threads, but it's a long project.

## 8. Practice

- [ ] Update a row five times and follow its versions with `pageinspect`.
- [ ] Measure the HOT ratio of your busiest table.
- [ ] Compare the speed of `SELECT id` and `SELECT *` on a table with large JSON values.
- [ ] Test fillfactor 100, 90 and 70 on a table with many updates, and compare size and HOT ratio.
- [ ] Calculate the overhead per row of your narrowest table.

## 9. Quick Revision

> [!TIP]
> Connection = process. Table = heap of **8 kB pages**. Update = **new version** + old one left for VACUUM. `ctid` = (page, position), never stable. **HOT** = no indexed column changed + room on the page → no index writes, helped by `fillfactor`. Values above ~2 kB go to **TOAST**. The **visibility map** makes index-only scans possible.

**References:** PostgreSQL 17 docs: "Database Physical Storage", "Heap-Only Tuples", "TOAST", "pageinspect"

---
*PostgreSQL Handbook — chapter 22.*
