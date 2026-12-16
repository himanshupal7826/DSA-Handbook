# 23 · VACUUM, Autovacuum & Wraparound

> **In one line:** VACUUM makes dead rows reusable and protects you from transaction id wraparound. Let autovacuum run more often on big tables, and hunt down the long transactions that block it.

---

## 1. Overview

Every update and delete leaves a dead row version behind. `VACUUM` marks that space as reusable. If it can't keep up, tables and indexes grow (**bloat**), and every scan reads more pages than it needs.

VACUUM has a second job that matters even for tables that never change: it **freezes** old rows so that transaction ids can be reused. If that fails for long enough, PostgreSQL stops accepting writes to protect your data.

Almost all vacuum trouble has one of two causes: autovacuum is too gentle for a large table, or something **prevents cleanup**, usually a forgotten transaction. The theory of row versions is in [Database Design](../database-design/topic.html?p=03-mvcc).

## 2. Core Concepts

- **Dead tuple.** A row version that no transaction can see any more.
- **Bloat.** Space taken up by dead or empty room beyond what is healthy.
- **`VACUUM`.** Makes space reusable *inside* the table. It runs alongside reads and writes and rarely shrinks the file.
- **`VACUUM FULL`.** Rewrites the whole table and returns space to the disk. It blocks everything, including reads.
- **Autovacuum.** Background workers that vacuum and analyze tables after enough changes.
- **xmin horizon.** The oldest snapshot still in use. Rows that died after it can't be removed.
- **Freezing.** Marking old rows as visible to everyone, independent of their transaction id.
- **Wraparound.** Transaction ids are 32-bit and compared in a circle, so about 2 billion can be in use at once.

## 3. Hands-On

```sql
CREATE EXTENSION pgstattuple;
CREATE TABLE session (id int PRIMARY KEY, data text NOT NULL) WITH (autovacuum_enabled = false);
INSERT INTO session SELECT n, repeat('x', 100) FROM generate_series(1, 100000) n;
```

### Create bloat and look at it

```sql
SELECT pg_size_pretty(pg_relation_size('session')) AS before;
UPDATE session SET data = repeat('y', 100);
UPDATE session SET data = repeat('z', 100);
SELECT pg_size_pretty(pg_relation_size('session')) AS after_two_updates;
SELECT tuple_count, dead_tuple_count, round(dead_tuple_percent::numeric) AS dead_pct FROM pgstattuple('session');
```

Result:

```text
 before
--------
 13 MB
(1 row)

 after_two_updates
-------------------
 40 MB
(1 row)

 tuple_count | dead_tuple_count | dead_pct
-------------+------------------+----------
      100000 |           100000 |       30
(1 row)
```

The number of rows is the same and the table is three times larger.

### What VACUUM does and doesn't do

```sql
VACUUM session;
SELECT pg_size_pretty(pg_relation_size('session')) AS after_vacuum;
SELECT dead_tuple_count, round(free_percent::numeric) AS free_pct FROM pgstattuple('session');
UPDATE session SET data = repeat('w', 100);
SELECT pg_size_pretty(pg_relation_size('session')) AS after_another_update;
```

Result:

```text
 after_vacuum
--------------
 40 MB
(1 row)

 dead_tuple_count | free_pct
------------------+----------
                0 |       67
(1 row)

 after_another_update
----------------------
 40 MB
(1 row)
```

The file kept its size, but the next update **reused the free space**, so the table didn't grow. That is the normal, healthy state. A steady 10 to 20% of free space is fine.

Only a rewrite gives the space back:

```sql
VACUUM FULL session;
SELECT pg_size_pretty(pg_relation_size('session')) AS after_full;
```

Result:

```text
 after_full
------------
 13 MB
(1 row)
```

### When does autovacuum run?

It starts when the dead rows exceed `50 + 20% of the table`:

| Rows in table | Dead rows before vacuum (default) | With `scale_factor = 0.01` |
|---|---|---|
| 10,000 | 2,050 | 150 |
| 1,000,000 | 200,050 | 10,050 |
| 500,000,000 | 100,000,050 | 5,000,050 |

The default is far too late for large tables. Override it per table:

```sql
ALTER TABLE session SET (
  autovacuum_enabled = true,
  autovacuum_vacuum_scale_factor = 0.01,
  autovacuum_vacuum_threshold = 1000,
  autovacuum_analyze_scale_factor = 0.005
);
```

### Is it keeping up?

```sql
SELECT relname, n_live_tup, n_dead_tup, last_autovacuum IS NOT NULL AS autovacuumed, vacuum_count
FROM pg_stat_user_tables ORDER BY n_dead_tup DESC LIMIT 5;
```

Result:

```text
 relname | n_live_tup | n_dead_tup | autovacuumed | vacuum_count
---------+------------+------------+--------------+--------------
 session |     100000 |          0 | f            |            1
(1 row)
```

### Find what blocks cleanup

Four things can hold back the horizon. Check them all when dead rows stay after a vacuum:

```sql
SELECT 'session' AS holder, pid::text AS name, age(backend_xmin) AS age, state AS detail
FROM pg_stat_activity WHERE backend_xmin IS NOT NULL AND pid <> pg_backend_pid()
UNION ALL
SELECT 'replication slot', slot_name, greatest(age(xmin), age(catalog_xmin)), 'active=' || active
FROM pg_replication_slots WHERE coalesce(xmin, catalog_xmin) IS NOT NULL
UNION ALL
SELECT 'prepared transaction', gid, age(transaction), owner FROM pg_prepared_xacts
UNION ALL
SELECT 'standby feedback', application_name, age(backend_xmin), client_addr::text
FROM pg_stat_replication WHERE backend_xmin IS NOT NULL
ORDER BY age DESC;
```

Result:

```text
 holder | name | age | detail
--------+------+-----+--------
(0 rows)
```

No rows is the best answer. Here is what you would see with a transaction left open. Run the first part in one session and the second in another:

```sql
-- session A
BEGIN ISOLATION LEVEL REPEATABLE READ;
SELECT count(*) FROM session;   -- and then someone goes to lunch

-- session B
DELETE FROM session WHERE id <= 50000;
VACUUM (VERBOSE) session;
-- tuples: 0 removed, 100000 remain, 50000 are dead but not yet removable
```

"Dead but not yet removable" is the key phrase. Running VACUUM again won't help. End the transaction that blocks it.

### Check wraparound distance

```sql
SELECT datname, age(datfrozenxid) AS xid_age,
       round(100.0 * age(datfrozenxid) / 2000000000, 2) AS pct_of_limit
FROM pg_database WHERE datallowconn AND datname IN ('postgres', 'template1') ORDER BY 2 DESC;
```

Result:

```text
  datname  | xid_age | pct_of_limit
-----------+---------+--------------
 postgres  |     555 |         0.00
 template1 |     555 |         0.00
(2 rows)
```

## 4. How It Works

```svg
<svg viewBox="0 0 760 175" width="100%" font-family="ui-sans-serif,system-ui,sans-serif" font-size="12.5" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="The life of a row version">
<defs><marker id="p23_9" markerWidth="9" markerHeight="9" refX="7" refY="3" orient="auto"><path d="M0,0 L7,3 L0,6 Z" fill="#64748b"/></marker><marker id="p23_9b" markerWidth="9" markerHeight="9" refX="0" refY="3" orient="auto"><path d="M7,0 L0,3 L7,6 Z" fill="#64748b"/></marker></defs>
<text x="380" y="20" text-anchor="middle" fill="#64748b" font-size="13">The life of a row version</text>
<rect x="10" y="34" width="160" height="50" rx="8" fill="#ecfdf5" stroke="#059669"/>
<text x="90" y="54" text-anchor="middle" fill="#1e293b" font-weight="600">Live</text>
<text x="90" y="72" text-anchor="middle" fill="#475569" font-size="11">visible</text>
<line x1="172" y1="59" x2="200" y2="59" stroke="#64748b" marker-end="url(#p23_9)"/>
<rect x="204" y="34" width="160" height="50" rx="8" fill="#fff7ed" stroke="#d97706"/>
<text x="283" y="54" text-anchor="middle" fill="#1e293b" font-weight="600">Dead but needed</text>
<text x="283" y="72" text-anchor="middle" fill="#475569" font-size="11">an old snapshot can see it</text>
<line x1="366" y1="59" x2="394" y2="59" stroke="#64748b" marker-end="url(#p23_9)"/>
<rect x="397" y="34" width="160" height="50" rx="8" fill="#fef2f2" stroke="#dc2626"/>
<text x="477" y="54" text-anchor="middle" fill="#1e293b" font-weight="600">Dead</text>
<text x="477" y="72" text-anchor="middle" fill="#475569" font-size="11">no one can see it</text>
<line x1="560" y1="59" x2="588" y2="59" stroke="#64748b" marker-end="url(#p23_9)"/>
<rect x="590" y="34" width="160" height="50" rx="8" fill="#eff6ff" stroke="#2563eb"/>
<text x="670" y="54" text-anchor="middle" fill="#1e293b" font-weight="600">Free space</text>
<text x="670" y="72" text-anchor="middle" fill="#475569" font-size="11">reused by new rows</text>
<line x1="380" y1="98" x2="380" y2="122" stroke="#64748b" marker-end="url(#p23_9)"/>
<text x="390" y="114" fill="#64748b">VACUUM does the last step, for rows older than the horizon</text>
<rect x="10" y="128" width="363" height="33" rx="8" fill="#f8fafc" stroke="#64748b"/>
<text x="192" y="148" text-anchor="middle" fill="#1e293b" font-weight="600">Plain VACUUM: reuse inside the file</text>
<rect x="387" y="128" width="363" height="33" rx="8" fill="#f8fafc" stroke="#64748b"/>
<text x="568" y="148" text-anchor="middle" fill="#1e293b" font-weight="600">VACUUM FULL: new file, full lock</text>
</svg>
```

VACUUM works in passes. It scans pages that aren't marked all-visible and collects dead rows. It removes their entries from **every index**, and then frees them in the table. Indexes make vacuum slower, which is another reason to drop unused ones.

It can shrink the file only if the pages at the very end are empty. That needs a brief exclusive lock, which it skips if the table is busy.

### Throttling

Autovacuum limits its own I/O with a cost budget: it works, then sleeps. The relevant settings are `autovacuum_vacuum_cost_limit` (effectively 200) and `autovacuum_vacuum_cost_delay` (2 ms). The budget is **shared by all workers**, so more workers alone don't finish sooner. On fast storage, raise the limit to 1000 or more.

### Freezing and wraparound

```svg
<svg viewBox="0 0 760 115" width="100%" font-family="ui-sans-serif,system-ui,sans-serif" font-size="12.5" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Age of the oldest unfrozen transaction id">
<defs><marker id="p23_10" markerWidth="9" markerHeight="9" refX="7" refY="3" orient="auto"><path d="M0,0 L7,3 L0,6 Z" fill="#64748b"/></marker><marker id="p23_10b" markerWidth="9" markerHeight="9" refX="0" refY="3" orient="auto"><path d="M7,0 L0,3 L7,6 Z" fill="#64748b"/></marker></defs>
<text x="380" y="20" text-anchor="middle" fill="#64748b" font-size="13">Age of the oldest unfrozen transaction id</text>
<rect x="10" y="34" width="237" height="67" rx="8" fill="#ecfdf5" stroke="#059669"/>
<text x="129" y="54" text-anchor="middle" fill="#1e293b" font-weight="600">200 million</text>
<text x="129" y="72" text-anchor="middle" fill="#475569" font-size="11">forced autovacuum, even</text>
<text x="129" y="88" text-anchor="middle" fill="#475569" font-size="11">if autovacuum is off</text>
<rect x="261" y="34" width="237" height="67" rx="8" fill="#fff7ed" stroke="#d97706"/>
<text x="380" y="54" text-anchor="middle" fill="#1e293b" font-weight="600">1.6 billion</text>
<text x="380" y="72" text-anchor="middle" fill="#475569" font-size="11">failsafe: skips indexes</text>
<text x="380" y="88" text-anchor="middle" fill="#475569" font-size="11">and runs unthrottled</text>
<rect x="513" y="34" width="237" height="67" rx="8" fill="#fef2f2" stroke="#dc2626"/>
<text x="631" y="54" text-anchor="middle" fill="#1e293b" font-weight="600">~2.1 billion</text>
<text x="631" y="72" text-anchor="middle" fill="#475569" font-size="11">new write transactions</text>
<text x="631" y="88" text-anchor="middle" fill="#475569" font-size="11">are refused</text>
</svg>
```

Reaching 200 million is **normal** and just starts an anti-wraparound vacuum. Those runs don't give way to other lock requests as regular ones do, so they can get in the way of migrations. At around 2.1 billion, PostgreSQL accepts reads but refuses writes until old rows are frozen.

## 5. In Production

- **Never turn autovacuum off.** If it uses too many resources, make it run more often with less to do each time.
- **Limit long transactions:** set `idle_in_transaction_session_timeout`, and alert on any transaction older than 10 to 15 minutes.
- **Remove bloat online** with `pg_repack`, which rebuilds the table with only short locks. It needs free disk space for a full copy. For bloated indexes, use `REINDEX INDEX CONCURRENTLY`.
- **Delete large amounts by dropping partitions** ([chapter 21](topic.html?p=21-partitioning-operations)).
- **Alert on `age(datfrozenxid)`** at 500 million, long before there is danger.
- **Insert-only tables are vacuumed too,** since version 13, so that freezing and index-only scans work.
- **Version 17 uses far less memory for vacuum** and runs faster on tables with many dead rows.

### If writes have stopped because of wraparound

1. Remove what holds the horizon: old transactions, abandoned slots and prepared transactions.
2. Connect normally. Single-user mode isn't needed on current versions.
3. Run `VACUUM (FREEZE, INDEX_CLEANUP off)` on the tables with the highest `age(relfrozenxid)`.
4. Fix the cause before you move on.

## 6. Common Mistakes

1. ⚠️ **`VACUUM FULL` on a live table.** All queries wait, possibly for hours. Fix: use `pg_repack`.
2. ⚠️ **Expecting VACUUM to free disk space.** It makes space reusable. Fix: plan for that, or rewrite the table.
3. ⚠️ **Disabling autovacuum on a busy table.** Fix: tune it per table instead.
4. ⚠️ **Forgotten replication slots.** They hold back cleanup *and* keep WAL until the disk is full. Fix: monitor and drop unused ones.
5. ⚠️ **Running long reports on the primary.** Rows updated meanwhile can't be cleaned up. Fix: use a replica without `hot_standby_feedback`.

## 7. Interview Questions

**Q: Why does PostgreSQL need VACUUM?**
A: Updates and deletes leave old row versions in the table so that concurrent transactions can still read them. VACUUM reclaims them when nobody needs them, updates the visibility map and freezes old rows to prevent transaction id wraparound.

**Q: What is the difference between `VACUUM` and `VACUUM FULL`?**
A: Plain VACUUM runs alongside normal work and makes space reusable inside the table. `FULL` writes a compact new copy and returns space to the disk, but holds an exclusive lock throughout and needs room for the copy.

**Q: Autovacuum runs on a table, but dead rows don't go down. Why?**
A: Something old can still see them: a long transaction, an unused replication slot, a prepared transaction or a standby with feedback enabled. I'd look for the oldest `backend_xmin` and end what holds it.

**Q: How would you tune autovacuum for a 500-million-row table?**
A: Lower the scale factor on that table to about 1%, so it runs after 5 million dead rows instead of 100 million, and raise the cost limit so each run finishes quickly. Then check `pg_stat_user_tables`.

**Q: What is transaction id wraparound?**
A: Ids are 32-bit and compared in a circle. If a row isn't frozen before its id is about 2 billion transactions old, it would appear to be in the future and vanish. PostgreSQL forces vacuums to prevent this, and refuses writes as a last resort.

**Q: How do you detect bloat?**
A: `pgstattuple` gives exact numbers but reads the whole table. `pgstattuple_approx` or well-known estimation queries are cheaper. I also watch table size compared with row count over time.

**Q: (Senior) A 1 TB table has 600 GB of bloat. How do you fix it without downtime?**
A: First fix the cause, or it comes back: autovacuum settings or a blocked horizon. Then run `pg_repack` during quiet hours with enough free disk, watching replica lag, because it generates a lot of WAL. If space is short, moving data into a new partitioned table in batches is the alternative. If most of the waste is in indexes, reindexing concurrently may be enough.

**Q: (Senior) An anti-wraparound vacuum is blocking a migration. What do you do?**
A: The migration waits for its lock, and everything else queues behind it, so I cancel the migration, not the vacuum. I raise the cost limit so the vacuum finishes sooner and then retry with a short `lock_timeout`. In the longer run, I'd schedule `VACUUM (FREEZE)` at quiet times, so the forced one never starts at a bad moment.

## 8. Practice

- [ ] Repeat the bloat experiment with autovacuum on, and watch when it starts.
- [ ] Hold a transaction open, delete rows and find the blocker with the query above.
- [ ] Calculate the autovacuum trigger for your five largest tables.
- [ ] Compare `VACUUM FULL` and `pg_repack` on a test table while another session reads it.
- [ ] Create an alert for transactions open longer than 15 minutes.

## 9. Quick Revision

> [!TIP]
> Dead rows → **VACUUM** makes space **reusable**, not smaller. `VACUUM FULL` = rewrite + full lock → use **`pg_repack`**. Big tables: `autovacuum_vacuum_scale_factor = 0.01`. "Dead but not yet removable" → find the **old transaction, slot, prepared transaction or standby**. Wraparound: 200 M forced vacuum, ~2.1 B writes stop. Never disable autovacuum.

**References:** PostgreSQL 17 docs: "Routine Vacuuming", "VACUUM", "pgstattuple"; pg_repack documentation

---
*PostgreSQL Handbook — chapter 23.*
