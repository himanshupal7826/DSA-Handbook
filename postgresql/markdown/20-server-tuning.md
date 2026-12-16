# 20 · Tuning Memory, WAL & Checkpoints

> **In one line:** About ten settings matter. Set them once from your hardware, and then spend your time on queries and indexes, where the larger gains are.

---

## 1. Overview

PostgreSQL's default settings are cautious so that it starts on almost any machine. A server with 64 GB of RAM running on defaults uses 128 MB for its cache. Changing a small group of settings makes a real difference. Changing the other 300 rarely does.

Tune in this order: fix bad queries, add missing indexes, use a connection pooler, and *then* adjust the server. No setting rescues a query that reads a billion rows.

## 2. Core Concepts

- **`shared_buffers`.** PostgreSQL's own page cache, shared by all processes.
- **Operating system cache.** The kernel caches files too, so memory you don't give to PostgreSQL still helps.
- **`work_mem`.** Memory for **each** sort or hash step, in each process. One query can use it several times.
- **`maintenance_work_mem`.** Memory for `VACUUM`, `CREATE INDEX` and adding foreign keys.
- **Checkpoint.** The moment when all changed pages are written to the data files, so older WAL is no longer needed for crash recovery.
- **Full-page write.** After a checkpoint, the first change to a page writes the whole 8 kB page to the WAL. Frequent checkpoints therefore mean much more WAL.
- **`synchronous_commit`.** Whether `COMMIT` waits until the WAL is safely on disk.

## 3. Hands-On

### A starting point

For a dedicated server with **32 GB RAM, 8 cores and SSD storage**, running a typical web application:

```text
# memory
shared_buffers = 8GB                  # 25% of RAM (restart)
effective_cache_size = 24GB           # 75% of RAM, only a planner hint
work_mem = 32MB                       # per sort or hash, see below
maintenance_work_mem = 1GB
huge_pages = try                      # (restart)

# WAL and checkpoints
max_wal_size = 8GB
min_wal_size = 2GB
checkpoint_timeout = 15min
checkpoint_completion_target = 0.9    # the default
wal_compression = lz4

# planner and I/O on SSD
random_page_cost = 1.1
effective_io_concurrency = 200

# connections
max_connections = 200                 # with a pooler in front (restart)
```

Tools such as PGTune produce similar numbers. Treat them as a starting point to measure from.

### Size work_mem

Think about the worst case: `connections × sorts per query × work_mem`. With 200 connections, two steps each and 32 MB, that is 12.8 GB. A global 256 MB could need 100 GB and end with the system killing PostgreSQL.

Keep the global value modest and raise it where it's needed:

```sql
BEGIN;
SET LOCAL work_mem = '256MB';
SHOW work_mem;
-- run the heavy report here
COMMIT;
SHOW work_mem;
```

Result:

```text
 work_mem
----------
 256MB
(1 row)

 work_mem
----------
 4MB
(1 row)
```

Temporary files tell you whether the value is too small:

```sql
SELECT datname, temp_files, pg_size_pretty(temp_bytes) AS temp_written
FROM pg_stat_database WHERE datname = current_database();
```

Result:

```text
 datname | temp_files | temp_written
---------+------------+--------------
 ch20    |          0 | 0 bytes
(1 row)
```

Set `log_temp_files = 10MB` to find the queries responsible.

### Is the cache large enough?

```sql
CREATE TABLE t AS SELECT n, md5(n::text) AS v FROM generate_series(1, 200000) n;
SELECT count(*) FROM t;
SELECT relname, heap_blks_hit, heap_blks_read,
       round(100.0 * heap_blks_hit / nullif(heap_blks_hit + heap_blks_read, 0), 1) AS hit_pct
FROM pg_statio_user_tables WHERE relname = 't';
```

Result:

```text
 count
--------
 200000
(1 row)

 relname | heap_blks_hit | heap_blks_read | hit_pct
---------+---------------+----------------+---------
 t       |           690 |              0 |   100.0
(1 row)
```

For transactional workloads, above 99% is common. A lower number isn't automatically a problem, because a "read" may still come from the operating system's cache. Look at trends and at actual disk latency.

### Are checkpoints too frequent?

Version 17 moved these counters to their own view.

```sql
SELECT num_timed, num_requested FROM pg_stat_checkpointer;
```

Result:

```text
 num_timed | num_requested
-----------+---------------
         1 |            39
(1 row)
```

On a healthy production server, `num_timed` is much larger than `num_requested`. Here it's the reverse, because this is a test server where checkpoints are forced by hand. Many requested checkpoints mean WAL filled `max_wal_size` before the timer ran out. Raise it.

### How much WAL does a statement write?

```sql
CHECKPOINT;
CREATE INDEX ON t (n);
EXPLAIN (ANALYZE, WAL, COSTS OFF, TIMING OFF, SUMMARY OFF) UPDATE t SET v = v WHERE n <= 1000;
EXPLAIN (ANALYZE, WAL, COSTS OFF, TIMING OFF, SUMMARY OFF) UPDATE t SET v = v WHERE n <= 1000;
```

Result:

```text
                             QUERY PLAN
---------------------------------------------------------------------
 Update on t (actual rows=0 loops=1)
   WAL: records=3014 fpi=9 bytes=315621
   ->  Bitmap Heap Scan on t (actual rows=1000 loops=1)
         Recheck Cond: (n <= 1000)
         Heap Blocks: exact=9
         ->  Bitmap Index Scan on t_n_idx (actual rows=1000 loops=1)
               Index Cond: (n <= 1000)
(7 rows)

                             QUERY PLAN
---------------------------------------------------------------------
 Update on t (actual rows=0 loops=1)
   WAL: records=3025 bytes=237226
   ->  Bitmap Heap Scan on t (actual rows=1000 loops=1)
         Recheck Cond: (n <= 1000)
         Heap Blocks: exact=18
         WAL: records=9 bytes=2486
         ->  Bitmap Index Scan on t_n_idx (actual rows=2000 loops=1)
               Index Cond: (n <= 1000)
(8 rows)
```

`fpi` counts full-page images. The first update after a checkpoint writes many of them. The second writes fewer, because most pages were already saved.

## 4. How It Works

```svg
<svg viewBox="0 0 760 192" width="100%" font-family="ui-sans-serif,system-ui,sans-serif" font-size="12.5" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="What a write costs">
<defs><marker id="p20_6" markerWidth="9" markerHeight="9" refX="7" refY="3" orient="auto"><path d="M0,0 L7,3 L0,6 Z" fill="#64748b"/></marker><marker id="p20_6b" markerWidth="9" markerHeight="9" refX="0" refY="3" orient="auto"><path d="M7,0 L0,3 L7,6 Z" fill="#64748b"/></marker></defs>
<text x="380" y="20" text-anchor="middle" fill="#64748b" font-size="13">What a write costs</text>
<rect x="10" y="34" width="160" height="50" rx="8" fill="#f8fafc" stroke="#64748b"/>
<text x="90" y="63" text-anchor="middle" fill="#1e293b" font-weight="600">UPDATE</text>
<line x1="172" y1="59" x2="200" y2="59" stroke="#64748b" marker-end="url(#p20_6)"/>
<rect x="204" y="34" width="160" height="50" rx="8" fill="#eff6ff" stroke="#2563eb"/>
<text x="283" y="54" text-anchor="middle" fill="#1e293b" font-weight="600">Change page in</text>
<text x="283" y="72" text-anchor="middle" fill="#475569" font-size="11">shared buffers</text>
<line x1="366" y1="59" x2="394" y2="59" stroke="#64748b" marker-end="url(#p20_6)"/>
<rect x="397" y="34" width="160" height="50" rx="8" fill="#f5f3ff" stroke="#7c3aed"/>
<text x="477" y="54" text-anchor="middle" fill="#1e293b" font-weight="600">Append to WAL</text>
<text x="477" y="72" text-anchor="middle" fill="#475569" font-size="11">in memory</text>
<line x1="560" y1="59" x2="588" y2="59" stroke="#64748b" marker-end="url(#p20_6)"/>
<rect x="590" y="34" width="160" height="50" rx="8" fill="#ecfdf5" stroke="#059669"/>
<text x="670" y="54" text-anchor="middle" fill="#1e293b" font-weight="600">COMMIT: flush WAL</text>
<text x="670" y="72" text-anchor="middle" fill="#475569" font-size="11">then reply to client</text>
<line x1="380" y1="98" x2="380" y2="122" stroke="#64748b" marker-end="url(#p20_6)"/>
<text x="390" y="114" fill="#64748b">later, in the background</text>
<rect x="10" y="128" width="363" height="50" rx="8" fill="#fff7ed" stroke="#d97706"/>
<text x="192" y="148" text-anchor="middle" fill="#1e293b" font-weight="600">Background writer</text>
<text x="192" y="166" text-anchor="middle" fill="#475569" font-size="11">writes changed pages early</text>
<rect x="387" y="128" width="363" height="50" rx="8" fill="#fff7ed" stroke="#d97706"/>
<text x="568" y="148" text-anchor="middle" fill="#1e293b" font-weight="600">Checkpointer</text>
<text x="568" y="166" text-anchor="middle" fill="#475569" font-size="11">writes all changed pages, spread over time</text>
</svg>
```

Commits are fast because the WAL is written in sequence. Data pages are scattered, and writing them can wait. The checkpointer spreads that work over 90% of the interval to avoid a burst.

Longer checkpoint intervals mean fewer full-page images and smoother I/O. The price is a **longer crash recovery**, because more WAL must be replayed. For most systems, 15 minutes is a good balance.

### Trading durability for speed

| Setting | Effect | What you can lose |
|---|---|---|
| `synchronous_commit = off` | Commit returns before the flush | The last fraction of a second of commits after a crash. No corruption |
| `fsync = off` | Never forces data to disk | **The whole database.** Only for disposable tests |
| `full_page_writes = off` | Smaller WAL | Corruption after a crash on most storage |

You can set `synchronous_commit` per transaction: off for page-view logs, on for payments.

### Parallel queries

`max_parallel_workers_per_gather` (default 2) lets one query use more cores. It helps analytics. On a busy transactional server it can starve other work, so set it per role.

## 5. In Production

- **Change one setting at a time,** and compare before and after with `pg_stat_statements` and system metrics.
- **Enable huge pages** when `shared_buffers` is 8 GB or more. They reduce memory overhead with many connections.
- **Prevent memory overcommit.** On Linux, set `vm.overcommit_memory = 2` on dedicated servers, so an allocation fails cleanly instead of the kernel killing PostgreSQL.
- **In containers,** raise `/dev/shm` (`--shm-size=1g` in Docker). The 64 MB default breaks parallel queries with "could not resize shared memory segment".
- **Storage latency limits commit rate.** Network disks often need 1 ms or more per flush. Group several writes in one transaction.
- **On managed services,** many of these are already set from the instance size. Check before overriding them.
- **Version 18 adds asynchronous I/O** (`io_method`), which speeds up large scans and vacuum.

## 6. Common Mistakes

1. ⚠️ **Setting `shared_buffers` to 80% of RAM.** The operating system cache and `work_mem` are starved. Fix: start at 25%.
2. ⚠️ **A large global `work_mem`.** It looks fine until traffic peaks. Fix: raise it per query or role.
3. ⚠️ **Raising `max_connections` to fix connection errors.** Throughput drops. Fix: use a pooler.
4. ⚠️ **`fsync = off` in production.** Fix: never. Use `synchronous_commit = off` for data you can afford to lose.
5. ⚠️ **Copying a config from a blog post** for another workload. Fix: know why each line is there.

## 7. Interview Questions

**Q: How do you size `shared_buffers`?**
A: Start with 25% of RAM on a dedicated server. Beyond that, gains depend on the workload, because the operating system also caches. I check the hit ratio and disk reads before going further.

**Q: Why is `work_mem` dangerous to set high?**
A: It applies to every sort and hash step in every process, not to each connection or the whole server. Many concurrent queries multiply it and can use up all the memory. I keep the global value small and raise it for specific reports.

**Q: What happens at a checkpoint?**
A: All dirty pages are written to the data files, and a record in the WAL marks the point from which recovery would start. WAL before it can be recycled. The work is spread over time to limit I/O spikes.

**Q: How do you know checkpoints are too frequent?**
A: `pg_stat_checkpointer.num_requested` is high compared with `num_timed`, or the log says "checkpoints are occurring too frequently". Then I raise `max_wal_size`.

**Q: What does `effective_cache_size` allocate?**
A: Nothing. It tells the planner how much data is probably cached by PostgreSQL and the operating system together, which makes index scans look cheaper.

**Q: What do you risk with `synchronous_commit = off`?**
A: A crash can lose the most recent transactions, up to roughly three times `wal_writer_delay`, by default about 0.6 seconds. The database stays consistent. It suits data that can be recreated, and never payments.

**Q: (Senior) Write latency spikes every five minutes. What is it, and what do you do?**
A: That pattern suggests checkpoints at the default interval. I'd confirm with `log_checkpoints`, then raise `checkpoint_timeout` and `max_wal_size` so there are fewer and better-spread checkpoints, and enable `wal_compression` to shrink full-page images. If the disk is still saturated, it needs more throughput. Recovery time grows, so I'd check it against our target.

**Q: (Senior) The server runs out of memory under load. How do you find the cause?**
A: Estimate `shared_buffers` plus connections times `work_mem` times steps per query. Check `pg_stat_activity` for the number of active backends, and the kernel log for the killed process. `pg_log_backend_memory_contexts()` shows what one backend uses. Usual fixes are a pooler, a lower global `work_mem` and recycling long-lived connections that have cached metadata for thousands of tables.

## 8. Practice

- [ ] List the non-default settings on your server and explain each of them.
- [ ] Calculate the worst-case memory use of your configuration.
- [ ] Run `pgbench -i -s 50` and `pgbench -c 10 -T 60`, change `max_wal_size` and compare.
- [ ] Measure a thousand single-row commits with `synchronous_commit` on and off.
- [ ] Turn on `log_checkpoints` and `log_temp_files`, and read a day of logs.

## 9. Quick Revision

> [!TIP]
> Set: **`shared_buffers` 25%**, `effective_cache_size` 75% (a hint), `work_mem` small globally and large per query, `maintenance_work_mem` 1 GB, **`max_wal_size` large**, `checkpoint_timeout` 15 min, `random_page_cost` 1.1 on SSD. `work_mem` is **per sort, per process**. `synchronous_commit = off` may lose recent commits. `fsync = off` may lose everything.

**References:** PostgreSQL 17 docs: "Resource Consumption", "WAL Configuration", "Managing Kernel Resources"

---
*PostgreSQL Handbook — chapter 20.*
