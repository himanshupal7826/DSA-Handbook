# 28 · Connection Pooling with PgBouncer

> **In one line:** A few dozen busy connections do more work than a thousand idle ones. A pooler lets thousands of clients share them, as long as your code doesn't rely on session state.

---

## 1. Overview

Each PostgreSQL connection is a process with several megabytes of private memory. Opening one takes a few milliseconds. With hundreds of them active at once, the CPU spends its time switching between them and throughput *falls*.

Modern deployments make many connections: 20 application servers with 20 connections each is already 400, and serverless functions can open thousands. A **connection pool** solves this by lending a small number of database connections to many clients, each for a very short time.

## 2. Core Concepts

- **Client-side pool.** Built into your driver or framework, such as HikariCP, pgxpool or SQLAlchemy. It saves the cost of connecting, per process.
- **Server-side pooler.** A separate program between applications and the database, such as PgBouncer. It limits the **total**.
- **Session mode.** A client keeps its server connection until it disconnects. Safe, but saves little.
- **Transaction mode.** A client has a server connection only during a transaction. This is where the big gain is.
- **Statement mode.** One statement at a time, so no multi-statement transactions. Rarely used.
- **Session state.** Anything that outlives a transaction: `SET`, temporary tables, `LISTEN`, session advisory locks.

## 3. Hands-On

### What happens without a pooler

PostgreSQL allows 100 connections by default. This test starts 200 clients directly:

```bash
pgbench -h db -c 200 -j 4 -T 5 -S postgres
```

Result:

```text
FATAL:  sorry, too many clients already
```

### Set up PgBouncer

```text
; /etc/pgbouncer/pgbouncer.ini
[databases]
shop = host=10.0.0.5 port=5432 dbname=shop

[pgbouncer]
listen_addr = 0.0.0.0
listen_port = 6432
auth_type = scram-sha-256
auth_file = /etc/pgbouncer/userlist.txt
pool_mode = transaction
default_pool_size = 20
max_client_conn = 5000
max_prepared_statements = 200
server_idle_timeout = 600
query_wait_timeout = 30
```

The application changes only its host and port: `postgresql://app@pgbouncer:6432/shop`.

### The same test with a pool

Here PgBouncer 1.26 was limited to **5** server connections, for the same 200 clients on a laptop:

```text
latency average = 2.917 ms
tps = 68552.370696 (without initial connection time)
```

No errors, and five connections were enough. These are short reads from memory, so treat the number as a demonstration, not a benchmark for your workload.

### Watch the pool

Connect to the special `pgbouncer` database and run `SHOW POOLS`. During that test it showed:

| Column | Value | Meaning |
|---|---|---|
| `cl_active` | 9 | Clients being served now |
| `cl_waiting` | 191 | Clients waiting for a server connection |
| `sv_active` | 5 | Server connections in use |
| `maxwait_us` | 3527 | Longest current wait: 3.5 ms |

Waiting clients are normal when the wait is short. **`maxwait` is the number to alert on.** If it reaches seconds, queries are too slow or the pool is too small.

### See session state leak

In transaction mode, two separate clients ran these commands one after the other through the pool:

```text
client 1:  SET work_mem = '77MB';
client 2:  SHOW work_mem;   ->  77MB
```

Client 2 inherited client 1's setting, because both happened to use the same server connection. With `SET role`, or a tenant id used by row-level security, this would be a **security hole**. Always use `SET LOCAL` inside a transaction:

```sql
BEGIN;
SET LOCAL app.tenant_id = '42';
SELECT current_setting('app.tenant_id') AS inside;
COMMIT;
SELECT coalesce(nullif(current_setting('app.tenant_id', true), ''), '(empty)') AS after_commit;
```

Result:

```text
 inside
--------
 42
(1 row)

 after_commit
--------------
 (empty)
(1 row)
```

## 4. How It Works

```svg
<svg viewBox="0 0 760 115" width="100%" font-family="ui-sans-serif,system-ui,sans-serif" font-size="12.5" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Transaction pooling">
<defs><marker id="p28_6" markerWidth="9" markerHeight="9" refX="7" refY="3" orient="auto"><path d="M0,0 L7,3 L0,6 Z" fill="#64748b"/></marker><marker id="p28_6b" markerWidth="9" markerHeight="9" refX="0" refY="3" orient="auto"><path d="M7,0 L0,3 L7,6 Z" fill="#64748b"/></marker></defs>
<text x="380" y="20" text-anchor="middle" fill="#64748b" font-size="13">Transaction pooling</text>
<rect x="10" y="34" width="160" height="67" rx="8" fill="#f8fafc" stroke="#64748b"/>
<text x="90" y="63" text-anchor="middle" fill="#1e293b" font-weight="600">1,000 clients</text>
<text x="90" y="80" text-anchor="middle" fill="#475569" font-size="11">mostly idle</text>
<line x1="172" y1="68" x2="200" y2="68" stroke="#64748b" marker-end="url(#p28_6)"/>
<rect x="204" y="34" width="160" height="67" rx="8" fill="#eff6ff" stroke="#2563eb"/>
<text x="283" y="54" text-anchor="middle" fill="#1e293b" font-weight="600">PgBouncer</text>
<text x="283" y="72" text-anchor="middle" fill="#475569" font-size="11">lends a connection</text>
<text x="283" y="88" text-anchor="middle" fill="#475569" font-size="11">per transaction</text>
<line x1="366" y1="68" x2="394" y2="68" stroke="#64748b" marker-end="url(#p28_6)"/>
<rect x="397" y="34" width="160" height="67" rx="8" fill="#ecfdf5" stroke="#059669"/>
<text x="477" y="63" text-anchor="middle" fill="#1e293b" font-weight="600">20 server connections</text>
<text x="477" y="80" text-anchor="middle" fill="#475569" font-size="11">always busy</text>
<line x1="560" y1="68" x2="588" y2="68" stroke="#64748b" marker-end="url(#p28_6)"/>
<rect x="590" y="34" width="160" height="67" rx="8" fill="#ecfdf5" stroke="#059669"/>
<text x="670" y="63" text-anchor="middle" fill="#1e293b" font-weight="600">PostgreSQL</text>
<text x="670" y="80" text-anchor="middle" fill="#475569" font-size="11">on 8 cores</text>
</svg>
```

A web request might take 100 ms, of which the database works for 5 ms. Without a pooler, the connection sits idle for the other 95 ms. With transaction pooling, it serves other clients in that time.

### How large should the pool be?

A common starting point for the **total** of active connections is:

```text
connections = (CPU cores × 2) + number of disks
```

For 8 cores and one SSD, that is about 17, so start with 20. More connections than the hardware can serve only move the waiting from the pooler into the database, where it also costs memory and causes lock contention.

Work out the total across every pool: `default_pool_size` applies per **user and database** pair, and each PgBouncer instance has its own. Keep the sum below `max_connections`, and leave some for administrators.

### What breaks in transaction mode

| Feature | Works? | Instead |
|---|---|---|
| `SET` | Leaks | `SET LOCAL`, or `ALTER ROLE ... SET` |
| Protocol-level prepared statements | Yes, with `max_prepared_statements` (1.21 and later) | Older versions: turn them off in the driver |
| SQL `PREPARE` / `EXECUTE` | No | Use the driver's version |
| `LISTEN` | No | A direct connection |
| Session advisory locks | No | `pg_advisory_xact_lock` |
| Temporary tables | Only within one transaction | `ON COMMIT DROP` |
| `WITH HOLD` cursors | No | Keyset pagination |

Migrations should go straight to PostgreSQL, around the pooler. Many migration tools use session advisory locks.

## 5. In Production

- **Use both kinds of pool.** A small one in each application process, and PgBouncer to limit the total.
- **Find idle transactions.** They block a server connection completely:

```sql
SELECT state, count(*) FROM pg_stat_activity
WHERE backend_type = 'client backend' GROUP BY state ORDER BY state;
```

Result:

```text
 state  | count
--------+-------
 active |     1
 idle   |     5
(2 rows)
```

Many sessions that are `idle in transaction` mean the application opens transactions and then does something else, such as an HTTP call.

- **Set `idle_in_transaction_session_timeout`** as a safety net.
- **PgBouncer uses one CPU core.** For more, run several processes with `so_reuseport`, or put it on each application server.
- **Avoid a single point of failure.** Run at least two, behind a load balancer.
- **Switch over calmly.** `PAUSE` waits for running transactions and holds new ones, and `RESUME` continues. With a config reload in between, you can move to a new primary with only a short delay.
- **Alternatives:** PgCat, Odyssey and Supavisor, or your provider's pooler, such as RDS Proxy.

## 6. Common Mistakes

1. ⚠️ **Raising `max_connections` to 2000.** It fails later and worse. Fix: add a pooler.
2. ⚠️ **Large pools in every application instance.** Autoscaling multiplies them. Fix: calculate the maximum total.
3. ⚠️ **`SET` without `LOCAL` in transaction mode.** Fix: search your code for it before you switch.
4. ⚠️ **External calls inside a transaction.** Each one holds a server connection. Fix: call first, then open the transaction.
5. ⚠️ **"prepared statement does not exist" errors.** Fix: upgrade PgBouncer and set `max_prepared_statements`, or disable them in the driver.

## 7. Interview Questions

**Q: Why are PostgreSQL connections expensive?**
A: Each one is an operating system process with private memory and caches. Starting one costs milliseconds, and many active ones compete for CPU and locks.

**Q: What is the difference between session and transaction pooling?**
A: In session mode, a client holds a server connection until it disconnects, so idle clients still use one. In transaction mode, it's assigned only for the length of a transaction, so a few connections serve thousands of clients, but session state can't be used.

**Q: Why might more connections reduce throughput?**
A: Beyond what the CPU and storage can serve, processes compete. You get context switches, lock contention and cache misses. Queueing in a pooler is cheaper than queueing in the database.

**Q: How do you choose the pool size?**
A: Start at about twice the number of cores and test with a realistic load. I watch the wait time in the pool and CPU use on the database, and raise it only if clients wait while the database is idle.

**Q: Your framework already has a pool. Why add PgBouncer?**
A: The framework's pool is per process. With many instances, the sum still exceeds what the database can handle. PgBouncer limits the total across all of them.

**Q: Which features can't you use in transaction mode?**
A: Anything tied to a session: `SET` without `LOCAL`, `LISTEN`, session advisory locks, temporary tables across transactions and SQL-level `PREPARE`.

**Q: (Senior) The application reports timeouts while getting a connection, but the database is nearly idle. What do you check?**
A: Whether connections are held without doing work. `pg_stat_activity` would show `idle in transaction`, and PgBouncer would show all server connections active and a high `maxwait`. The usual cause is an external call inside a transaction, or a connection leak in an error path. I'd fix that, not enlarge the pool. Enlarging it only hides the problem.

**Q: (Senior) How do you combine row-level security with transaction pooling?**
A: Set the tenant with `SET LOCAL`, or `set_config(..., true)`, as the first statement in each transaction, and have policies read it with `current_setting`. Policies must return no rows if it's missing. I'd do this in one place, such as a database wrapper, and test that a request without a tenant sees nothing.

## 8. Practice

- [ ] Run PgBouncer in Docker in front of PostgreSQL and repeat the 200-client test.
- [ ] Show the `SET` leak with two psql sessions, then fix it with `SET LOCAL`.
- [ ] Change `default_pool_size` from 2 to 50 and plot throughput.
- [ ] Calculate the maximum number of connections your production system could open.
- [ ] Use `PAUSE` and `RESUME` while a load test is running.

## 9. Quick Revision

> [!TIP]
> Connection = process, so keep active ones near **2 × cores**. **Transaction mode** lets thousands of clients share ~20. No session state: use **`SET LOCAL`**, `pg_advisory_xact_lock`, and direct connections for `LISTEN` and migrations. Prepared statements need `max_prepared_statements`. Alert on **`maxwait`**. "Too many clients" → pooler, not `max_connections`.

**References:** PgBouncer documentation: "Features", "Config"; PostgreSQL 17 docs: "Connections and Authentication"

---
*PostgreSQL Handbook — chapter 28.*
