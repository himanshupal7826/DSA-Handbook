# 27 · Logical Replication & Major Upgrades

> **In one line:** Logical replication copies row changes between independent servers, even across versions, and that makes near-zero-downtime upgrades possible.

---

## 1. Overview

Streaming replication copies a whole cluster byte for byte. **Logical replication** sends *row changes* instead: "this row was inserted into `orders`". The receiver is a normal, writable database. It can run another major version, have different indexes and hold only some of the tables.

You use it for major upgrades, for feeding an analytics database, for consolidating several databases into one and, through change data capture, for streaming changes to systems such as Kafka.

| | Streaming (physical) | Logical |
|---|---|---|
| Copies | The whole cluster | Chosen tables |
| Target | Read-only, same major version | Writable, any supported version |
| Schema changes | Included | **Not** included |
| Sequences | Included | **Not** included (versions 17 and 18) |
| Main use | High availability | Upgrades, integration |

## 2. Core Concepts

- **Publication.** A set of tables, defined on the source.
- **Subscription.** Defined on the target. It connects, copies existing rows and then applies changes.
- **Logical decoding.** Turning WAL into row changes. It needs `wal_level = logical`.
- **Replica identity.** How an updated or deleted row is found on the target, normally by primary key.
- **CDC.** Change data capture: reading the stream of changes from outside PostgreSQL.
- **`pg_upgrade`.** Converts a data directory to a new major version without dumping the data.

## 3. Hands-On

### Publish and subscribe

This was run between two PostgreSQL 17 servers. On the source (restart if `wal_level` changes):

```sql
ALTER SYSTEM SET wal_level = 'logical';
CREATE PUBLICATION shop_pub FOR TABLE orders;
```

Copy the table structure to the target first, because logical replication doesn't create tables:

```bash
pg_dump -h source -d shop --schema-only -t orders --no-publications | psql -h target -d shop
```

On the target:

```sql
CREATE SUBSCRIPTION shop_sub
  CONNECTION 'host=source dbname=shop user=replicator password=secret'
  PUBLICATION shop_pub;

SELECT srrelid::regclass AS table, srsubstate AS state FROM pg_subscription_rel;
```

Result:

```text
 table  | state
--------+-------
 orders | r
```

State `r` means ready: the initial copy is finished and changes are flowing. `d` means it's still copying.

### Publish a subset

```sql
CREATE TABLE orders (
  id int, country text, total numeric, internal_note text,
  PRIMARY KEY (country, id)
);
CREATE PUBLICATION de_orders FOR TABLE orders (id, country, total) WHERE (country = 'DE');
```

Row filters and column lists (version 15 and later) keep data that the target shouldn't see on the source.

There is a catch: if updates are published, the columns in the filter must belong to the replica identity. That is why `country` is part of the primary key here. With a key on `id` alone, every `UPDATE orders` would fail with "Column used in the publication WHERE expression is not part of the replica identity".

### Tables without a primary key

Inserts replicate, but updates and deletes have no way to find the row. The **source** then rejects them:

```sql
CREATE TABLE nokey (a int);
CREATE PUBLICATION p FOR TABLE nokey;
INSERT INTO nokey VALUES (1);
UPDATE nokey SET a = 2;
```

Result:

```text
ERROR:  cannot update table "nokey" because it does not have a replica identity and publishes updates
HINT:  To enable updating the table, set REPLICA IDENTITY using ALTER TABLE.
```

The best fix is a primary key. `REPLICA IDENTITY FULL` also works, sends the entire old row and can be very slow on the target.

### Look at the change stream

Change data capture tools read this stream. The built-in `test_decoding` plugin makes it visible:

```sql
SELECT slot_name FROM pg_create_logical_replication_slot('peek', 'test_decoding');
INSERT INTO orders VALUES (1, 'DE', 20, 'secret');
UPDATE orders SET total = 25 WHERE id = 1;
SELECT regexp_replace(data, '\d{3,}', 'N') AS change FROM pg_logical_slot_get_changes('peek', NULL, NULL);
SELECT pg_drop_replication_slot('peek');
```

Result:

```text
 slot_name
-----------
 peek
(1 row)

                                                    change
--------------------------------------------------------------------------------------------------------------
 BEGIN N
 table public.orders: INSERT: id[integer]:1 country[text]:'DE' total[numeric]:20 internal_note[text]:'secret'
 COMMIT N
 BEGIN N
 table public.orders: UPDATE: id[integer]:1 country[text]:'DE' total[numeric]:25 internal_note[text]:'secret'
 COMMIT N
(6 rows)

 pg_drop_replication_slot
--------------------------

(1 row)
```

Tools such as Debezium use the `pgoutput` plugin and send these events to Kafka ([Kafka Connect and CDC](../messaging/index.html)).

## 4. How It Works

```svg
<svg viewBox="0 0 760 98" width="100%" font-family="ui-sans-serif,system-ui,sans-serif" font-size="12.5" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Logical replication">
<defs><marker id="p27_7" markerWidth="9" markerHeight="9" refX="7" refY="3" orient="auto"><path d="M0,0 L7,3 L0,6 Z" fill="#64748b"/></marker><marker id="p27_7b" markerWidth="9" markerHeight="9" refX="0" refY="3" orient="auto"><path d="M7,0 L0,3 L7,6 Z" fill="#64748b"/></marker></defs>
<text x="380" y="20" text-anchor="middle" fill="#64748b" font-size="13">Logical replication</text>
<rect x="10" y="34" width="160" height="50" rx="8" fill="#eff6ff" stroke="#2563eb"/>
<text x="90" y="54" text-anchor="middle" fill="#1e293b" font-weight="600">Source WAL</text>
<text x="90" y="72" text-anchor="middle" fill="#475569" font-size="11">wal_level = logical</text>
<line x1="172" y1="59" x2="200" y2="59" stroke="#64748b" marker-end="url(#p27_7)"/>
<rect x="204" y="34" width="160" height="50" rx="8" fill="#f5f3ff" stroke="#7c3aed"/>
<text x="283" y="54" text-anchor="middle" fill="#1e293b" font-weight="600">Decoding</text>
<text x="283" y="72" text-anchor="middle" fill="#475569" font-size="11">WAL to row changes</text>
<line x1="366" y1="59" x2="394" y2="59" stroke="#64748b" marker-end="url(#p27_7)"/>
<rect x="397" y="34" width="160" height="50" rx="8" fill="#fff7ed" stroke="#d97706"/>
<text x="477" y="54" text-anchor="middle" fill="#1e293b" font-weight="600">Publication</text>
<text x="477" y="72" text-anchor="middle" fill="#475569" font-size="11">filters tables, rows</text>
<line x1="560" y1="59" x2="588" y2="59" stroke="#64748b" marker-end="url(#p27_7)"/>
<rect x="590" y="34" width="160" height="50" rx="8" fill="#ecfdf5" stroke="#059669"/>
<text x="670" y="54" text-anchor="middle" fill="#1e293b" font-weight="600">Subscription</text>
<text x="670" y="72" text-anchor="middle" fill="#475569" font-size="11">applies by key</text>
</svg>
```

Changes are applied in commit order, per subscription. Large transactions are normally sent after they commit. With `streaming = parallel` they can be applied while still running.

### What isn't replicated

- **DDL.** Add a column on the target first, then on the source.
- **Sequences.** Set them before you switch writes to the target.
- **Large objects**, and changes to materialized views.

### Conflicts stop everything

The target is writable. If a row with the same key exists there already, applying fails, and the subscription **retries the same transaction forever** while WAL piles up on the source. Missing tables have the same effect. In the test, publishing a table that didn't exist on the target gave:

```text
ERROR:  logical replication target relation "public.nokey" does not exist
CONTEXT:  processing remote data ... finished at 0/901E970
```

Fix the cause (create the table, delete the conflicting row), or skip that transaction as a last resort: `ALTER SUBSCRIPTION shop_sub SKIP (lsn = '0/901E970')`. After creating a missing table, run `ALTER SUBSCRIPTION ... REFRESH PUBLICATION`.

### Three ways to upgrade a major version

| Method | Downtime | Effort | Way back |
|---|---|---|---|
| Dump and restore | Hours for large databases | Low | Old server is untouched |
| `pg_upgrade --link` | Minutes, whatever the size | Medium | Restore from backup, once the new server has started |
| Logical replication | Seconds | High | Replicate back to the old server |

### Upgrade with pg_upgrade

```bash
# install 18 next to 17, create an empty cluster with the same settings, then:
/usr/lib/postgresql/18/bin/pg_upgrade \
  -b /usr/lib/postgresql/17/bin -B /usr/lib/postgresql/18/bin \
  -d /data/17 -D /data/18 --link --check
# stop the old server, then run again without --check
vacuumdb --all --analyze-in-stages
```

`--check` only reports problems and can run while the old server is up. `--link` uses hard links instead of copying, so it's fast, but the old cluster can't be used any more after the new one starts. Before version 18, planner statistics aren't transferred, so the analyze step is essential.

### Upgrade with logical replication

1. Build the new server and copy roles and schema.
2. Create a publication for all tables and a subscription on the new server.
3. Wait until all tables are ready and lag is near zero. Run `ANALYZE`, and test.
4. Stop writes on the old server and wait for the last changes.
5. Set all sequences on the new server.
6. Point the application to the new server.

Generate the sequence commands on the old server:

```sql
CREATE TABLE t (id int GENERATED ALWAYS AS IDENTITY);
INSERT INTO t DEFAULT VALUES; INSERT INTO t DEFAULT VALUES;
SELECT format('SELECT setval(%L, %s);', schemaname || '.' || sequencename, last_value + 1000) AS run_on_new_server
FROM pg_sequences WHERE last_value IS NOT NULL;
```

Result:

```text
            run_on_new_server
-----------------------------------------
 SELECT setval('public.t_id_seq', 1002);
(1 row)
```

The extra 1000 is a safety margin.

## 5. In Production

- **Upgrade a copy first** and run your application's tests and slowest queries against it.
- **Check extensions** for the new version before anything else.
- **Monitor subscriptions** through `pg_stat_subscription` and the error counts in `pg_stat_subscription_stats`.
- **Slots hold WAL here too.** A stopped subscriber or Debezium connector can fill the source's disk. Set `max_slot_wal_keep_size`.
- **Failover and slots.** Since version 17, logical slots can be synchronized to a standby (`failover = true` and `sync_replication_slots`). Before that, they were lost on failover.
- **Managed services** offer "blue/green" upgrades that do the logical replication steps for you.

## 6. Common Mistakes

1. ⚠️ **Forgetting sequences.** The first insert after the switch fails with a duplicate key. Fix: set them in step 5.
2. ⚠️ **Changing the schema on the source first.** Applying stops. Fix: add columns on the target first.
3. ⚠️ **Writing to replicated tables on the target.** It causes conflicts. Fix: give application roles read-only rights there.
4. ⚠️ **Skipping `--check`.** Fix: run it days in advance.
5. ⚠️ **Not analyzing after `pg_upgrade`** (before version 18). Everything is slow. Fix: use `vacuumdb --analyze-in-stages`.
6. ⚠️ **Dropping the target database before its subscription.** The slot stays on the source. Fix: run `DROP SUBSCRIPTION` first.

## 7. Interview Questions

**Q: How does logical replication differ from streaming replication?**
A: Streaming copies all WAL bytes to an identical read-only cluster. Logical replication decodes row changes for selected tables and applies them to an independent, writable database, which may run another major version.

**Q: What isn't replicated logically?**
A: Schema changes, sequence values and large objects. You handle those separately, especially sequences before a switchover.

**Q: What is a replica identity?**
A: The columns sent with updates and deletes so that the subscriber can find the row. By default it's the primary key. Without one, updates on a published table fail, unless you choose a unique index or `FULL`.

**Q: What are the options for a major upgrade?**
A: Dump and restore for small databases, `pg_upgrade` for a few minutes of downtime at any size, or logical replication for a switchover of seconds and a way back.

**Q: What does `pg_upgrade --link` do, and what is the risk?**
A: It creates hard links to the existing data files rather than copying them, so it finishes in minutes. Once the new server has started, the old cluster isn't safe to use, so you need a tested backup.

**Q: What is change data capture with PostgreSQL?**
A: Reading committed changes from the WAL through a logical slot and sending them to other systems, for example with Debezium to Kafka. It doesn't need triggers and misses nothing, as long as the slot exists.

**Q: (Senior) How would you upgrade a 3 TB database from 14 to 18 with under a minute of downtime and a way back?**
A: Build an 18 cluster and replicate logically, starting either with the initial copy or from a physical copy converted with `pg_createsubscriber` from version 17 on. Verify row counts and query plans, then rehearse. At switchover, block writes, wait for zero lag, set sequences, create a reverse subscription to the old server for rollback and move the connections, ideally by pausing PgBouncer. Beforehand I'd check that every table has a primary key and freeze schema changes.

**Q: (Senior) A subscription has stopped and the source's disk is filling. What do you do?**
A: Read the subscriber's log for the failing transaction and fix the conflict, missing table or missing column. If it can't be fixed quickly and the disk is in danger, disable the subscription and drop the slot, accepting that the tables must be synchronized again. Then I'd add `max_slot_wal_keep_size` and alerts on slot lag.

## 8. Practice

- [ ] Replicate one table between two containers, then add a column the right way round.
- [ ] Cause a conflict on purpose and resolve it.
- [ ] Use `test_decoding` to see what a multi-row update looks like.
- [ ] Run `pg_upgrade --check` between two major versions.
- [ ] Write a switchover checklist with a rollback decision point.

## 9. Quick Revision

> [!TIP]
> **Publication (source) → subscription (target)**, `wal_level = logical`. Row changes only: **no DDL, no sequences**. Updates need a **primary key**. A conflict stops the subscription and WAL grows. New column: **target first**. Upgrades: `pg_upgrade --link` (minutes) or logical (seconds, reversible). Then `ANALYZE` and `setval`.

**References:** PostgreSQL 17 docs: "Logical Replication", "Logical Decoding", "pg_upgrade", "Upgrading a PostgreSQL Cluster"

---
*PostgreSQL Handbook — chapter 27.*
