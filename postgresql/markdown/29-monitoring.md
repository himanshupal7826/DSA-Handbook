# 29 · Monitoring with pg_stat Views

> **In one line:** pg_stat_statements tells you which queries cost the most, pg_stat_activity tells you what is happening right now, and a dozen alerts cover most outages.

---

## 1. Overview

PostgreSQL measures almost everything about itself and shows it in ordinary views. You don't need a special tool to find the slowest query. You need to know which view to ask.

General principles such as SLOs and golden signals are in [Database Design](../database-design/topic.html?p=24-database-monitoring). This chapter is a working set of PostgreSQL queries.

| Question | View |
|---|---|
| What is running now, and what is it waiting for? | `pg_stat_activity` |
| Which queries cost the most overall? | `pg_stat_statements` |
| Which tables are scanned, updated or overdue for vacuum? | `pg_stat_user_tables` |
| Which indexes are unused? | `pg_stat_user_indexes` |
| How much I/O, and by whom? | `pg_stat_io` (16 and later) |
| Are checkpoints healthy? | `pg_stat_checkpointer` (17 and later) |
| Are replicas keeping up? | `pg_stat_replication`, `pg_replication_slots` |
| How far is a vacuum or index build? | `pg_stat_progress_*` |

## 2. Core Concepts

- **Cumulative statistics.** Counters since the last reset. One reading says little. The **difference** between two readings is what you want.
- **Normalized query.** `pg_stat_statements` groups queries that differ only in their constants.
- **Wait event.** What a session is waiting for: a lock, the disk, the client.
- **Cache hit ratio.** The share of page requests answered from shared buffers.
- **Saturation.** How close a resource is to its limit, such as connections or disk space.

## 3. Hands-On

### Enable pg_stat_statements

It must be preloaded, which needs one restart:

```text
shared_preload_libraries = 'pg_stat_statements'
```

After the restart, create the extension and some test data:

```sql
CREATE EXTENSION pg_stat_statements;
CREATE TABLE item (id int PRIMARY KEY, category int NOT NULL, name text NOT NULL);
INSERT INTO item SELECT n, n % 100, 'item ' || n FROM generate_series(1, 200000) n;
ANALYZE item;
SELECT pg_stat_statements_reset() IS NOT NULL AS reset;
```

Generate some load: one frequent query without an index, and one that runs once. The load runs inside a `DO` block, and by default only top-level statements are recorded, so turn on tracking of nested ones first.

```sql
SET pg_stat_statements.track = 'all';
DO $$ BEGIN
  FOR i IN 1..40 LOOP PERFORM count(*) FROM item WHERE category = i; END LOOP;
END $$;
SELECT count(*) FROM item a JOIN item b USING (id) WHERE a.name < b.name;
```

### Find the most expensive queries

```sql
SELECT calls,
       round(total_exec_time::numeric, 1) AS total_ms,
       round(mean_exec_time::numeric, 2)  AS mean_ms,
       round((100 * total_exec_time / sum(total_exec_time) OVER ())::numeric, 1) AS pct,
       left(regexp_replace(query, '\s+', ' ', 'g'), 60) AS query
FROM pg_stat_statements s JOIN pg_database d ON d.oid = s.dbid
WHERE d.datname = current_database() AND query LIKE '%FROM item%' AND query NOT LIKE 'DO%'
ORDER BY total_exec_time DESC LIMIT 5;
```

Result:

```text
 calls | total_ms | mean_ms | pct  |                            query
-------+----------+---------+------+--------------------------------------------------------------
    40 |    166.6 |    4.16 | 89.0 | SELECT count(*) FROM item WHERE category = i
     1 |     20.6 |   20.63 | 11.0 | SELECT count(*) FROM item a JOIN item b USING (id) WHERE a.n
(2 rows)
```

Sort by **total** time, not by average. A query that takes 4 ms and runs a million times a day deserves attention before a report that takes 30 seconds once.

### What is happening right now?

```sql
SELECT pid <> 0 AS has_pid, state, wait_event_type, wait_event,
       now() - query_start < interval '1 minute' AS recent, left(query, 40) AS query
FROM pg_stat_activity
WHERE backend_type = 'client backend' AND state <> 'idle' AND datname = current_database();
```

Result:

```text
 has_pid | state  | wait_event_type | wait_event | recent |                  query
---------+--------+-----------------+------------+--------+------------------------------------------
 t       | active |                 |            | t      | SELECT pid <> 0 AS has_pid, state, wait_
(1 row)
```

In real use, select `pid` and `now() - query_start` directly and sort by the longest.

| `wait_event_type` | Meaning | Look at |
|---|---|---|
| empty, `state = active` | Running on the CPU | The query plan |
| `IO` | Reading or writing files | Missing indexes, cache size, disk |
| `Lock` | Waiting for a row or table lock | `pg_blocking_pids()` |
| `LWLock` | Contention inside PostgreSQL | Too many connections, hot rows |
| `Client` | Waiting for the application | Slow client or open transaction |

Sampling this view every second for a minute gives a good picture of where time goes. Counting by wait event is a simple profiler.

### Tables and indexes that need attention

```sql
SELECT relname, seq_scan, seq_tup_read, idx_scan, n_live_tup, n_dead_tup
FROM pg_stat_user_tables ORDER BY seq_tup_read DESC LIMIT 5;
```

Result:

```text
 relname | seq_scan | seq_tup_read | idx_scan | n_live_tup | n_dead_tup
---------+----------+--------------+----------+------------+------------
 item    |        2 |       189937 |        0 |     200000 |          0
(1 row)
```

A large table with a high `seq_tup_read` is probably missing an index. Add it and look at the effect:

```sql
CREATE INDEX item_category_idx ON item (category);
EXPLAIN (ANALYZE, COSTS OFF, TIMING OFF, SUMMARY OFF) SELECT count(*) FROM item WHERE category = 7;
```

Result:

```text
                                  QUERY PLAN
-------------------------------------------------------------------------------
 Aggregate (actual rows=1 loops=1)
   ->  Bitmap Heap Scan on item (actual rows=2000 loops=1)
         Recheck Cond: (category = 7)
         Heap Blocks: exact=1274
         ->  Bitmap Index Scan on item_category_idx (actual rows=2000 loops=1)
               Index Cond: (category = 7)
(6 rows)
```

### Size and connections

```sql
SELECT pg_size_pretty(pg_database_size(current_database())) AS db_size,
       (SELECT count(*) FROM pg_stat_activity WHERE backend_type = 'client backend') AS connections,
       current_setting('max_connections') AS max_connections;
```

Result:

```text
 db_size | connections | max_connections
---------+-------------+-----------------
 23 MB   |           6 | 100
(1 row)
```

### Who does the I/O?

```sql
SELECT backend_type, sum(reads) AS reads, sum(hits) AS hits, sum(extends) AS extends
FROM pg_stat_io WHERE object = 'relation' AND backend_type IN ('client backend', 'autovacuum worker')
GROUP BY 1 ORDER BY 1;
```

Result:

```text
   backend_type    | reads |   hits   | extends
-------------------+-------+----------+---------
 autovacuum worker |   349 |    14815 |       9
 client backend    | 20570 | 40086003 |  114573
(2 rows)
```

This separates user queries from autovacuum, which the older views couldn't do.

## 4. How It Works

```svg
<svg viewBox="0 0 760 192" width="100%" font-family="ui-sans-serif,system-ui,sans-serif" font-size="12.5" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="From symptom to cause">
<defs><marker id="p29_9" markerWidth="9" markerHeight="9" refX="7" refY="3" orient="auto"><path d="M0,0 L7,3 L0,6 Z" fill="#64748b"/></marker><marker id="p29_9b" markerWidth="9" markerHeight="9" refX="0" refY="3" orient="auto"><path d="M7,0 L0,3 L7,6 Z" fill="#64748b"/></marker></defs>
<text x="380" y="20" text-anchor="middle" fill="#64748b" font-size="13">From symptom to cause</text>
<rect x="10" y="34" width="224" height="50" rx="8" fill="#fef2f2" stroke="#dc2626"/>
<text x="122" y="63" text-anchor="middle" fill="#1e293b" font-weight="600">Slow right now</text>
<line x1="237" y1="59" x2="265" y2="59" stroke="#64748b" marker-end="url(#p29_9)"/>
<rect x="268" y="34" width="224" height="50" rx="8" fill="#eff6ff" stroke="#2563eb"/>
<text x="380" y="54" text-anchor="middle" fill="#1e293b" font-weight="600">pg_stat_activity</text>
<text x="380" y="72" text-anchor="middle" fill="#475569" font-size="11">state and wait event</text>
<line x1="495" y1="59" x2="523" y2="59" stroke="#64748b" marker-end="url(#p29_9)"/>
<rect x="526" y="34" width="224" height="50" rx="8" fill="#eff6ff" stroke="#2563eb"/>
<text x="638" y="54" text-anchor="middle" fill="#1e293b" font-weight="600">Lock: who blocks?</text>
<text x="638" y="72" text-anchor="middle" fill="#475569" font-size="11">IO or CPU: EXPLAIN</text>
<line x1="380" y1="98" x2="380" y2="122" stroke="#64748b" marker-end="url(#p29_9)"/>
<rect x="10" y="128" width="224" height="50" rx="8" fill="#fff7ed" stroke="#d97706"/>
<text x="122" y="157" text-anchor="middle" fill="#1e293b" font-weight="600">Slow in general</text>
<line x1="237" y1="153" x2="265" y2="153" stroke="#64748b" marker-end="url(#p29_9)"/>
<rect x="268" y="128" width="224" height="50" rx="8" fill="#eff6ff" stroke="#2563eb"/>
<text x="380" y="148" text-anchor="middle" fill="#1e293b" font-weight="600">pg_stat_statements</text>
<text x="380" y="166" text-anchor="middle" fill="#475569" font-size="11">sorted by total time</text>
<line x1="495" y1="153" x2="523" y2="153" stroke="#64748b" marker-end="url(#p29_9)"/>
<rect x="526" y="128" width="224" height="50" rx="8" fill="#eff6ff" stroke="#2563eb"/>
<text x="638" y="148" text-anchor="middle" fill="#1e293b" font-weight="600">EXPLAIN (ANALYZE, BUFFERS)</text>
<text x="638" y="166" text-anchor="middle" fill="#475569" font-size="11">on the top five</text>
</svg>
```

Backends collect counters locally and add them to shared memory at the end of a transaction. They survive a clean restart and are **lost after a crash**. After a failover, the new primary has its own history, so "unused index" checks need all servers.

`pg_stat_statements` keeps a limited number of entries (`pg_stat_statements.max`, default 5000). If your application produces endless variations, such as `IN` lists of different lengths, useful entries are pushed out. Version 18 groups those lists.

### Logs complete the picture

Views show totals. Logs show single events with their parameters:

```text
log_min_duration_statement = 500ms
log_lock_waits = on
log_temp_files = 10MB
log_autovacuum_min_duration = 10s
log_checkpoints = on
```

pgBadger turns these logs into a readable report.

## 5. In Production

### A dozen useful alerts

| Alert | Warn at | Why |
|---|---|---|
| Free disk space | 20% | A full disk stops the database |
| Connections used | 80% of the maximum | New clients are refused soon |
| Longest transaction | 15 minutes | Blocks vacuum, holds locks |
| Sessions idle in transaction | More than a few, over 1 minute | Application bug |
| Blocked sessions | Any for 30 seconds | Lock pile-up |
| Replica lag | Your tolerance, such as 30 s | Stale reads, data loss on failover |
| Inactive replication slot | 5 minutes | WAL fills the disk |
| Archiver failures | Any new | No point-in-time recovery |
| Oldest transaction id age | 500 million | Wraparound |
| Age of last good backup | Above your schedule | No recovery |
| Deadlocks per minute | Above the normal level | Lock order problem |
| p95 query latency | Above your objective | Users notice |

- **Export metrics** with `postgres_exporter` for Prometheus, or the OpenTelemetry collector. Give it a login that belongs to `pg_monitor`.
- **Save `pg_stat_statements` snapshots** every few minutes, so you can compare today with last week.
- **Tag queries** with a comment such as `/* route=checkout */`, or set `application_name`, so you know where they come from.
- **Record deployments on your dashboards.** Most incidents start with a change.

## 6. Common Mistakes

1. ⚠️ **Optimizing the query with the highest average.** Fix: sort by total time.
2. ⚠️ **Reading cumulative counters as current values.** Fix: compare two snapshots.
3. ⚠️ **Dropping an "unused" index that a replica needs,** or that runs once per quarter. Fix: check all servers over a full cycle.
4. ⚠️ **Monitoring CPU only.** Lock waits and idle transactions don't use any. Fix: watch wait events.
5. ⚠️ **Giving the monitoring user superuser rights.** Fix: use `pg_monitor`.
6. ⚠️ **Parameters with personal data in slow-query logs.** Fix: set `log_parameter_max_length = 0`, or restrict access.

## 7. Interview Questions

**Q: How do you find the queries that load a database the most?**
A: `pg_stat_statements`, sorted by `total_exec_time`. I look at calls, mean time and buffers for the top entries, and then run `EXPLAIN (ANALYZE, BUFFERS)` on them.

**Q: What does `pg_stat_activity` tell you?**
A: For each session: the current or last query, its state, how long the transaction has been open and what it's waiting for. It's the first place to look during an incident.

**Q: What does "idle in transaction" mean, and why is it bad?**
A: The session opened a transaction and isn't doing anything. It keeps its locks, stops vacuum from removing newer dead rows and occupies a pooled connection.

**Q: Is a cache hit ratio of 95% good?**
A: It depends. For a transactional system I'd expect 99% or more, and for analytics much less is normal. A miss may still be served from the operating system's cache. The trend and the read latency matter more than one number.

**Q: How do you spot a missing index from the statistics?**
A: Large tables with many sequential scans and a high number of rows read per scan. Then I find the matching queries in `pg_stat_statements` and confirm with their plans.

**Q: Which alerts would you set up first?**
A: Disk space, connection saturation, long transactions, blocked sessions, replication lag, backup age and transaction id age. They cover most causes of complete outages.

**Q: (Senior) CPU is at 100% and the application is timing out. What are your first five minutes?**
A: Look at active sessions grouped by query and wait event. If one query dominates, I compare it with its normal rate and plan. A changed plan may need `ANALYZE`, and a new query may need a rollback or an index built concurrently. If hundreds of sessions are active, I reduce the load at the pooler, because the pile-up itself makes it slower. I cancel obviously runaway queries, note what I did and find the root cause once the system is stable.

**Q: (Senior) Average latency is fine, but users complain. What do you look at?**
A: Percentiles rather than averages, broken down by query and tenant. In `pg_stat_statements`, a high `stddev_exec_time` and `max_exec_time` points to variable plans or lock waits. `auto_explain` and `log_lock_waits` then catch the slow executions. Periodic causes such as checkpoints, cron jobs and autovacuum show up when I line them up in time.

## 8. Practice

- [ ] Turn on `pg_stat_statements` and find your top five queries by total time.
- [ ] Sample wait events each second for a minute under load, and count them.
- [ ] Write a query that lists transactions open for more than five minutes, with their application name.
- [ ] Set up `postgres_exporter` with Grafana and create three of the alerts above.
- [ ] Compare two snapshots of `pg_stat_statements` taken an hour apart.

## 9. Quick Revision

> [!TIP]
> Now: **`pg_stat_activity`** (state, wait event, `xact_start`). Overall: **`pg_stat_statements`** by **total** time. Tables: `pg_stat_user_tables`. Counters are cumulative, so compare snapshots. Wait `Lock` → `pg_blocking_pids()`. Top alerts: disk, connections, long transactions, lag, slots, backup age, xid age. Monitor with `pg_monitor`, not superuser.

**References:** PostgreSQL 17 docs: "Monitoring Database Activity", "pg_stat_statements", "Progress Reporting"

---
*PostgreSQL Handbook — chapter 29.*
