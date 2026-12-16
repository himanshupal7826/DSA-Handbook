# 24 · Locks & Zero-Downtime Migrations

> **In one line:** A fast ALTER TABLE can still stop your whole site while it waits in the lock queue. Set lock_timeout, split changes into safe steps and build indexes concurrently.

---

## 1. Overview

Reads and writes rarely block each other in PostgreSQL. Schema changes are different. Most `ALTER TABLE` commands need the strongest lock there is, and the dangerous part isn't how long they run but how long they **wait**.

Row locks and isolation in general are in the [SQL Handbook](../sql/topic.html?p=27-locking-mvcc). This chapter covers the PostgreSQL lock queue, finding who blocks whom, and changing a busy table without downtime.

## 2. Core Concepts

- **`ACCESS SHARE`.** Taken by every `SELECT`. Conflicts only with `ACCESS EXCLUSIVE`.
- **`ROW EXCLUSIVE`.** Taken by `INSERT`, `UPDATE` and `DELETE`.
- **`SHARE UPDATE EXCLUSIVE`.** Taken by `VACUUM`, `ANALYZE`, `CREATE INDEX CONCURRENTLY` and `VALIDATE CONSTRAINT`. Reads and writes continue.
- **`SHARE`.** Taken by plain `CREATE INDEX`. Blocks writes.
- **`ACCESS EXCLUSIVE`.** Taken by most `ALTER TABLE`, `DROP`, `TRUNCATE` and `VACUUM FULL`. Blocks everything, even `SELECT`.
- **Lock queue.** Requests wait in order. A waiting request blocks later ones that conflict with it.
- **`lock_timeout`.** Gives up after waiting this long for a lock.
- **Advisory lock.** A lock on a number you choose, with a meaning only your application knows.
- **Deadlock.** Two transactions wait for each other. PostgreSQL detects it after a second and cancels one.

## 3. Hands-On

```sql
CREATE TABLE customer (id int PRIMARY KEY);
INSERT INTO customer SELECT generate_series(1, 1000);
CREATE TABLE orders (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  customer_id int NOT NULL, total numeric(10,2) NOT NULL, note text
);
INSERT INTO orders (customer_id, total) SELECT 1 + n % 1000, n % 100 FROM generate_series(1, 200000) n;
```

### See which locks a statement takes

```sql
BEGIN;
ALTER TABLE orders ADD COLUMN channel text;
SELECT relation::regclass, mode, granted FROM pg_locks
WHERE pid = pg_backend_pid() AND relation = 'orders'::regclass;
ROLLBACK;
```

Result:

```text
 relation |        mode         | granted
----------+---------------------+---------
 orders   | AccessExclusiveLock | t
(1 row)
```

### The outage everybody has once

```sql
-- session A: a slow report, or a forgotten transaction
BEGIN; SELECT count(*) FROM orders;

-- session B: the migration. It waits for A
ALTER TABLE orders ADD COLUMN channel text;

-- session C: an ordinary query. It now waits for B
SELECT * FROM orders WHERE id = 1;
```

The `ALTER` needs only milliseconds. But while it waits for A, **every new query on the table queues behind it**. Connections pile up and the site goes down.

The remedy is to give up quickly and try again:

```sql
SET lock_timeout = '2s';
ALTER TABLE orders ADD COLUMN channel text;
RESET lock_timeout;
```

Put the retry in your migration tool: try, and on error `55P03` wait a few seconds and repeat.

### Find out who blocks whom

```sql
SELECT a.pid, a.state, now() - a.xact_start AS open_for, left(a.query, 60) AS query,
       pg_blocking_pids(a.pid) AS blocked_by
FROM pg_stat_activity a
WHERE cardinality(pg_blocking_pids(a.pid)) > 0
   OR a.pid IN (SELECT unnest(pg_blocking_pids(pid)) FROM pg_stat_activity)
ORDER BY a.xact_start;
```

The session with an empty `blocked_by` is the root. End its query with `SELECT pg_cancel_backend(pid)`, or the whole session with `pg_terminate_backend(pid)`. A session that is "idle in transaction" needs the second one.

### Create an index without blocking writes

```sql
CREATE INDEX CONCURRENTLY orders_customer_idx ON orders (customer_id);
SELECT indexrelid::regclass AS index, indisvalid FROM pg_index WHERE indrelid = 'orders'::regclass ORDER BY 1;
```

Result:

```text
        index        | indisvalid
---------------------+------------
 orders_pkey         | t
 orders_customer_idx | t
(2 rows)
```

It takes longer and can't run in a transaction. If it fails, for example on a duplicate in a unique index, it leaves an **invalid** index that slows down writes and serves no reads. Find those with `WHERE NOT indisvalid`, drop them and try again.

### Add a foreign key in two steps

Adding a constraint directly checks every row while holding a lock. `NOT VALID` skips the old rows at first:

```sql
-- step 1: short lock, new rows are checked from now on
ALTER TABLE orders ADD CONSTRAINT orders_customer_fk
  FOREIGN KEY (customer_id) REFERENCES customer (id) NOT VALID;
-- step 2: checks old rows, reads and writes continue
ALTER TABLE orders VALIDATE CONSTRAINT orders_customer_fk;
```

`CHECK` constraints work the same way.

### Set NOT NULL without a long lock

`SET NOT NULL` scans the whole table under an exclusive lock, unless a valid `CHECK` already proves it:

```sql
UPDATE orders SET channel = 'web' WHERE channel IS NULL;
ALTER TABLE orders ADD CONSTRAINT channel_nn CHECK (channel IS NOT NULL) NOT VALID;
ALTER TABLE orders VALIDATE CONSTRAINT channel_nn;
ALTER TABLE orders ALTER COLUMN channel SET NOT NULL;  -- instant, uses the check
ALTER TABLE orders DROP CONSTRAINT channel_nn;
SELECT attnotnull FROM pg_attribute WHERE attrelid = 'orders'::regclass AND attname = 'channel';
```

Result:

```text
 attnotnull
------------
 t
(1 row)
```

On a large table, run that `UPDATE` in batches.

### Advisory locks

Make sure only one instance of a job runs, across all servers:

```sql
SELECT pg_try_advisory_lock(hashtext('nightly-report')) AS got_it;
SELECT pg_advisory_unlock(hashtext('nightly-report')) AS released;
```

Result:

```text
 got_it
--------
 t
(1 row)

 released
----------
 t
(1 row)
```

The `_xact_` variants release themselves at the end of the transaction. Use those behind a transaction pooler.

## 4. How It Works

```svg
<svg viewBox="0 0 760 209" width="100%" font-family="ui-sans-serif,system-ui,sans-serif" font-size="12.5" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="How one slow query and one ALTER stop everything">
<defs><marker id="p24_9" markerWidth="9" markerHeight="9" refX="7" refY="3" orient="auto"><path d="M0,0 L7,3 L0,6 Z" fill="#64748b"/></marker><marker id="p24_9b" markerWidth="9" markerHeight="9" refX="0" refY="3" orient="auto"><path d="M7,0 L0,3 L7,6 Z" fill="#64748b"/></marker></defs>
<text x="380" y="20" text-anchor="middle" fill="#64748b" font-size="13">How one slow query and one ALTER stop everything</text>
<rect x="10" y="34" width="224" height="50" rx="8" fill="#fff7ed" stroke="#d97706"/>
<text x="122" y="54" text-anchor="middle" fill="#1e293b" font-weight="600">A: long SELECT</text>
<text x="122" y="72" text-anchor="middle" fill="#475569" font-size="11">holds ACCESS SHARE</text>
<line x1="237" y1="59" x2="265" y2="59" stroke="#64748b" marker-end="url(#p24_9)"/>
<rect x="268" y="34" width="224" height="50" rx="8" fill="#fef2f2" stroke="#dc2626"/>
<text x="380" y="54" text-anchor="middle" fill="#1e293b" font-weight="600">B: ALTER TABLE</text>
<text x="380" y="72" text-anchor="middle" fill="#475569" font-size="11">waits for A</text>
<line x1="495" y1="59" x2="523" y2="59" stroke="#64748b" marker-end="url(#p24_9)"/>
<rect x="526" y="34" width="224" height="50" rx="8" fill="#fef2f2" stroke="#dc2626"/>
<text x="638" y="54" text-anchor="middle" fill="#1e293b" font-weight="600">C, D, E ...: SELECT</text>
<text x="638" y="72" text-anchor="middle" fill="#475569" font-size="11">wait behind B</text>
<line x1="380" y1="98" x2="380" y2="122" stroke="#64748b" marker-end="url(#p24_9)"/>
<text x="390" y="114" fill="#64748b">with lock_timeout = 2s</text>
<rect x="10" y="128" width="740" height="67" rx="8" fill="#ecfdf5" stroke="#059669"/>
<text x="380" y="148" text-anchor="middle" fill="#1e293b" font-weight="600">B gives up after 2 seconds</text>
<text x="380" y="166" text-anchor="middle" fill="#475569" font-size="11">C, D and E continue</text>
<text x="380" y="182" text-anchor="middle" fill="#475569" font-size="11">B tries again later</text>
</svg>
```

### Which changes are safe on a large, busy table?

All of these still need `lock_timeout`.

| Change | Cost | Safe way |
|---|---|---|
| Add a nullable column | Instant | Direct |
| Add a column with a constant default | Instant since version 11 | Direct |
| Add a column with a volatile default, such as `gen_random_uuid()` | Rewrites the table | Add nullable, backfill, then set the default |
| Drop a column | Instant | First stop using it in code |
| `varchar(50)` to `varchar(100)` or `text` | Instant | Direct |
| `int` to `bigint` | Rewrites the table | New column, sync by trigger, backfill, swap |
| Add an index | Blocks writes | `CONCURRENTLY` |
| Add a foreign key or check | Scans while locked | `NOT VALID`, then `VALIDATE` |
| Set `NOT NULL` | Scans while locked | Via a validated `CHECK` |
| Add a unique constraint | Builds an index while locked | Unique index `CONCURRENTLY`, then `ADD CONSTRAINT ... USING INDEX` |
| Rename a column or table | Instant, but breaks running code | Expand and contract |

### Expand and contract

Old and new application versions run side by side during a deployment, so the schema must suit both:

1. **Expand.** Add the new column or table. Nothing uses it yet.
2. **Write to both** from the application or a trigger.
3. **Backfill** old rows in batches.
4. **Switch reads** to the new column.
5. **Contract.** Stop writing the old one, and drop it in a later release.

### Backfill in batches

```sql
CREATE PROCEDURE backfill_note(batch int) LANGUAGE plpgsql AS $$
DECLARE last_id bigint := 0; max_id bigint;
BEGIN
  SELECT max(id) INTO max_id FROM orders;
  WHILE last_id < max_id LOOP
    UPDATE orders SET note = 'n/a' WHERE id > last_id AND id <= last_id + batch AND note IS NULL;
    last_id := last_id + batch;
    COMMIT;
    PERFORM pg_sleep(0.01);  -- let replicas and vacuum keep up
  END LOOP;
END $$;
CALL backfill_note(20000);
```

Walking the primary key keeps each batch fast. Using `LIMIT` with `WHERE note IS NULL` slows down as it goes, because it re-reads rows that are already done.

## 5. In Production

- **Set timeouts in every migration:** `lock_timeout = '2s'` and a `statement_timeout` that fits the step.
- **One risky change per migration.** A transaction with several `ALTER`s holds all its locks until the end.
- **Before you run it, look for long transactions** in `pg_stat_activity`. They're what you will wait for.
- **Turn on `log_lock_waits`** to record waits of more than a second.
- **Prevent deadlocks** by locking rows in a fixed order, such as by id, and retry on error `40P01`.
- **Use a linter** such as Squawk in CI to catch dangerous DDL before review.
- **Test on a copy with real data volume.** A migration that takes a second on staging may run for an hour in production.

## 6. Common Mistakes

1. ⚠️ **Running DDL without `lock_timeout`.** Fix: set it always, even for "instant" changes.
2. ⚠️ **`CREATE INDEX` without `CONCURRENTLY`.** Writes stop until it finishes. Fix: see above.
3. ⚠️ **Adding and validating a constraint in one transaction.** You keep the strong lock during the scan. Fix: commit between the steps.
4. ⚠️ **One huge `UPDATE` as a backfill.** It creates long locks, bloat and replica lag. Fix: use batches.
5. ⚠️ **Renaming a column in one release.** Running code breaks. Fix: expand and contract.
6. ⚠️ **Holding a transaction open during an HTTP call.** Its locks wait for the network. Fix: make external calls outside transactions.

## 7. Interview Questions

**Q: Why can adding a column take down a site, although it's instant?**
A: It needs an `ACCESS EXCLUSIVE` lock. If a long transaction holds even a read lock, the `ALTER` waits, and all later queries queue behind it. A short `lock_timeout` with retries prevents that.

**Q: How do you add an index to a busy table?**
A: With `CREATE INDEX CONCURRENTLY`. It scans the table twice and allows writes meanwhile. It can't run inside a transaction, and if it fails I have to drop the invalid index.

**Q: How do you add a foreign key to a large table safely?**
A: Add it as `NOT VALID`, which takes only a short lock and checks new rows. Then run `VALIDATE CONSTRAINT` in a separate transaction, which checks existing rows while reads and writes continue.

**Q: How do you find and resolve a blocking query?**
A: `pg_blocking_pids()` together with `pg_stat_activity` shows the chain. I follow it to the session that isn't blocked itself and cancel or terminate it after checking what it does.

**Q: What causes deadlocks, and how do you avoid them?**
A: Transactions that lock the same rows in different orders. Lock in a consistent order, keep transactions short, and let the application retry when PostgreSQL cancels one.

**Q: What are advisory locks for?**
A: To coordinate application tasks, such as running a scheduled job once across many servers. The database stores no data for them. Session-level ones need care with poolers.

**Q: (Senior) How do you change a primary key from `int` to `bigint` on a table with two billion rows?**
A: Add a `bigint` column, with a trigger that copies the value on every write. Backfill in batches for days if necessary, then build a unique index concurrently. Do the same for referencing columns. In a short transaction with `lock_timeout`, swap the column names, attach the index as the primary key and move the sequence. Keep the old column until you're sure. Logical replication to a new table is the alternative.

**Q: (Senior) How do you make schema changes compatible with rolling deployments?**
A: Every migration must work with both the previous and the next code version. I add first, write to both, backfill, switch reads and remove in a later release. Destructive steps never ship in the same release as the code that stops using the column.

## 8. Practice

- [ ] Reproduce the lock queue with three psql sessions, then repeat it with `lock_timeout`.
- [ ] Make `CREATE UNIQUE INDEX CONCURRENTLY` fail on duplicates, and clean up.
- [ ] Split an `email` column move into expand-and-contract steps, with the code changes for each.
- [ ] Cause a deadlock on purpose and read the server log entry.
- [ ] Write a migration runner that retries on `55P03`.

## 9. Quick Revision

> [!TIP]
> Always **`SET lock_timeout`**: a *waiting* `ALTER` blocks everyone behind it. Index: **`CONCURRENTLY`**, drop invalid ones. Constraint: **`NOT VALID` → commit → `VALIDATE`**. `NOT NULL` via a validated CHECK. Backfill in **batches by primary key**. Rename = **expand and contract**. Blockers: `pg_blocking_pids()`. Deadlocks: fixed lock order + retry.

**References:** PostgreSQL 17 docs: "Explicit Locking", "ALTER TABLE", "CREATE INDEX"; Squawk documentation

---
*PostgreSQL Handbook — chapter 24.*
