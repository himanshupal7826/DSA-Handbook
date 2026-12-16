# 32 · Lab: Build a Job Queue

> **In one line:** FOR UPDATE SKIP LOCKED turns a table into a reliable job queue with retries, priorities and crash recovery, in the same transaction as your data.

---

## 1. Overview

Sending an email, resizing an image, calling a payment provider: such work belongs in the background. You could add a message broker. For many applications, PostgreSQL is enough, and it has one advantage that a separate system can't match: **the job and the data change commit together**. There is no order without its confirmation email, and no email for an order that was rolled back.

In this lab you build the queue step by step: claim jobs safely, retry failures, survive crashed workers and keep the table healthy. Libraries such as River, Solid Queue, Oban, pg-boss and Procrastinate use the same techniques.

| Use PostgreSQL when | Use a broker when |
|---|---|
| Up to several thousand jobs per second | Tens of thousands or more per second |
| Jobs belong to your business data | Many services consume the same stream |
| You want fewer systems to run | You need replay of old events, as in Kafka |

## 2. Core Concepts

- **Claim.** A worker takes a job so that no one else does.
- **`FOR UPDATE SKIP LOCKED`.** Locks the rows it selects, and skips rows that are already locked instead of waiting.
- **Lease.** The worker owns the job until a certain time. If it crashes, the job becomes available again.
- **At-least-once delivery.** A job may run more than once. Handlers must be idempotent.
- **Backoff.** Waiting longer after each failure.
- **Dead job.** One that failed too many times and needs a human.

## 3. Hands-On

### The table

```sql
CREATE TABLE job (
  id           bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  kind         text        NOT NULL,
  payload      jsonb       NOT NULL DEFAULT '{}',
  priority     smallint    NOT NULL DEFAULT 0,
  state        text        NOT NULL DEFAULT 'ready' CHECK (state IN ('ready','running','done','dead')),
  run_at       timestamptz NOT NULL DEFAULT now(),
  attempts     int         NOT NULL DEFAULT 0,
  max_attempts int         NOT NULL DEFAULT 5,
  locked_until timestamptz,
  worker       text,
  last_error   text,
  dedupe_key   text,
  created_at   timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX job_ready_idx   ON job (priority DESC, run_at, id) WHERE state = 'ready';
CREATE INDEX job_running_idx ON job (locked_until) WHERE state = 'running';
CREATE UNIQUE INDEX job_dedupe_idx ON job (dedupe_key) WHERE state IN ('ready', 'running');
```

The partial indexes contain only live jobs. They stay small, even with millions of finished ones.

### Add a job in the same transaction

```sql
CREATE TABLE orders (id int PRIMARY KEY, total numeric NOT NULL);
BEGIN;
INSERT INTO orders VALUES (1, 49.90);
INSERT INTO job (kind, payload, dedupe_key) VALUES ('send_receipt', '{"order": 1}', 'receipt:1');
COMMIT;
INSERT INTO job (kind, payload, dedupe_key) VALUES ('send_receipt', '{"order": 1}', 'receipt:1')
ON CONFLICT (dedupe_key) WHERE state IN ('ready', 'running') DO NOTHING;
INSERT INTO job (kind, priority) VALUES ('urgent_report', 10), ('cleanup', 0);
SELECT id, kind, priority, state FROM job ORDER BY id;
```

Result:

```text
 id |     kind      | priority | state
----+---------------+----------+-------
  1 | send_receipt  |        0 | ready
  3 | urgent_report |       10 | ready
  4 | cleanup       |        0 | ready
(3 rows)
```

The duplicate was ignored. It still used up id 2, because the sequence advances before the conflict is found ([chapter 11](topic.html?p=11-upsert-returning-merge)). If the order had been rolled back, its job would have gone with it.

### Claim jobs

This is the heart of the queue:

```sql
CREATE FUNCTION claim_jobs(p_worker text, p_limit int, p_lease interval DEFAULT '1 minute')
RETURNS SETOF job LANGUAGE sql AS $$
  UPDATE job SET state = 'running', worker = p_worker,
                 attempts = attempts + 1, locked_until = now() + p_lease
  WHERE id IN (
    SELECT id FROM job
    WHERE state = 'ready' AND run_at <= now()
    ORDER BY priority DESC, run_at, id
    LIMIT p_limit
    FOR UPDATE SKIP LOCKED
  )
  RETURNING *;
$$;
SELECT id, kind, attempts, worker FROM claim_jobs('w1', 2);
SELECT id, kind, attempts, worker FROM claim_jobs('w2', 2);
```

Result:

```text
 id |     kind      | attempts | worker
----+---------------+----------+--------
  1 | send_receipt  |        1 | w1
  3 | urgent_report |        1 | w1
(2 rows)

 id |  kind   | attempts | worker
----+---------+----------+--------
  4 | cleanup |        1 | w2
(1 row)
```

Worker 1 received the urgent job first. If both call it at the same moment, each skips the rows the other has locked, so they never get the same job and never wait.

`RETURNING` doesn't promise an order. Sort in the worker if it matters within a batch.

### Finish or fail

Every update checks that the worker **still owns** the job:

```sql
CREATE FUNCTION complete_job(p_id bigint, p_worker text) RETURNS boolean LANGUAGE sql AS $$
  WITH u AS (UPDATE job SET state = 'done', locked_until = NULL
             WHERE id = p_id AND worker = p_worker AND state = 'running' RETURNING 1)
  SELECT EXISTS (SELECT 1 FROM u);
$$;

CREATE FUNCTION fail_job(p_id bigint, p_worker text, p_error text) RETURNS text LANGUAGE sql AS $$
  UPDATE job SET
    state = CASE WHEN attempts >= max_attempts THEN 'dead' ELSE 'ready' END,
    run_at = now() + least(interval '1 hour', interval '10 seconds' * 2 ^ (attempts - 1)) * (0.8 + random() * 0.4),
    last_error = p_error, worker = NULL, locked_until = NULL
  WHERE id = p_id AND worker = p_worker AND state = 'running'
  RETURNING state;
$$;

SELECT fail_job(1, 'w1', 'SMTP timeout') AS new_state;
SELECT complete_job(3, 'w1') AS completed;
SELECT complete_job(3, 'w9') AS wrong_worker;
SELECT id, state, attempts, last_error, run_at > now() AS waits FROM job ORDER BY id;
```

Result:

```text
 new_state
-----------
 ready
(1 row)

 completed
-----------
 t
(1 row)

 wrong_worker
--------------
 f
(1 row)

 id |  state  | attempts |  last_error  | waits
----+---------+----------+--------------+-------
  1 | ready   |        1 | SMTP timeout | t
  3 | done    |        1 |              | f
  4 | running |        1 |              | f
(3 rows)
```

The delay doubles each time: 10 s, 20 s, 40 s, up to an hour. The random factor spreads out the retries, so a thousand failed jobs don't all come back in the same second.

### Recover from a crashed worker

Worker `w2` took the cleanup job and then lost power. Its lease runs out, and any worker can put the job back:

```sql
UPDATE job SET locked_until = now() - interval '1 second' WHERE worker = 'w2';  -- pretend time has passed
WITH expired AS (
  SELECT id FROM job WHERE state = 'running' AND locked_until < now() FOR UPDATE SKIP LOCKED
)
UPDATE job SET state = CASE WHEN attempts >= max_attempts THEN 'dead' ELSE 'ready' END,
               worker = NULL, locked_until = NULL, last_error = 'lease expired'
WHERE id IN (SELECT id FROM expired)
RETURNING id, kind, state;
```

Result:

```text
 id |  kind   | state
----+---------+-------
  4 | cleanup | ready
(1 row)
```

Run this every few seconds. For long jobs, the worker extends its lease with a regular heartbeat:

```sql
UPDATE job SET locked_until = now() + interval '1 minute'
WHERE id = 4 AND worker = 'w2' AND state = 'running';
```

If that updates no row, the worker has lost the job and should stop.

### The worker

```python
import time, psycopg
from psycopg.rows import dict_row

def work(dsn, name, handlers):
    with psycopg.connect(dsn, autocommit=True, row_factory=dict_row) as conn:
        conn.execute("LISTEN job_added")
        while True:
            jobs = conn.execute("SELECT * FROM claim_jobs(%s, 10)", (name,)).fetchall()
            for job in jobs:
                try:
                    handlers[job["kind"]](job["payload"])      # no transaction is open here
                    conn.execute("SELECT complete_job(%s, %s)", (job["id"], name))
                except Exception as e:
                    conn.execute("SELECT fail_job(%s, %s, %s)", (job["id"], name, str(e)[:500]))
            if not jobs:
                for _ in conn.notifies(timeout=5, stop_after=1):  # wake up early
                    pass
```

Two points matter. The claim commits **before** the work starts, so no transaction stays open during a slow API call. And the worker checks again at least every five seconds, because notifications can be missed.

With a batch of ten jobs run one after the other, the lease must cover **all ten**. Claim fewer, or send heartbeats.

Wake workers when a job is added:

```sql
CREATE FUNCTION job_added() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN NOTIFY job_added; RETURN NULL; END $$;
CREATE TRIGGER job_added AFTER INSERT ON job FOR EACH STATEMENT EXECUTE FUNCTION job_added();
```

## 4. How It Works

```svg
<svg viewBox="0 0 760 192" width="100%" font-family="ui-sans-serif,system-ui,sans-serif" font-size="12.5" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="The life of a job">
<defs><marker id="p32_8" markerWidth="9" markerHeight="9" refX="7" refY="3" orient="auto"><path d="M0,0 L7,3 L0,6 Z" fill="#64748b"/></marker><marker id="p32_8b" markerWidth="9" markerHeight="9" refX="0" refY="3" orient="auto"><path d="M7,0 L0,3 L7,6 Z" fill="#64748b"/></marker></defs>
<text x="380" y="20" text-anchor="middle" fill="#64748b" font-size="13">The life of a job</text>
<rect x="10" y="34" width="224" height="50" rx="8" fill="#eff6ff" stroke="#2563eb"/>
<text x="122" y="54" text-anchor="middle" fill="#1e293b" font-weight="600">ready</text>
<text x="122" y="72" text-anchor="middle" fill="#475569" font-size="11">waiting for run_at</text>
<line x1="237" y1="59" x2="265" y2="59" stroke="#64748b" marker-end="url(#p32_8)"/>
<rect x="268" y="34" width="224" height="50" rx="8" fill="#fff7ed" stroke="#d97706"/>
<text x="380" y="54" text-anchor="middle" fill="#1e293b" font-weight="600">running</text>
<text x="380" y="72" text-anchor="middle" fill="#475569" font-size="11">leased to one worker</text>
<line x1="495" y1="59" x2="523" y2="59" stroke="#64748b" marker-end="url(#p32_8)"/>
<rect x="526" y="34" width="224" height="50" rx="8" fill="#ecfdf5" stroke="#059669"/>
<text x="638" y="54" text-anchor="middle" fill="#1e293b" font-weight="600">done</text>
<text x="638" y="72" text-anchor="middle" fill="#475569" font-size="11">removed later</text>
<line x1="380" y1="98" x2="380" y2="122" stroke="#64748b" marker-end="url(#p32_8)"/>
<text x="390" y="114" fill="#64748b">failure or expired lease</text>
<rect x="10" y="128" width="363" height="50" rx="8" fill="#eff6ff" stroke="#2563eb"/>
<text x="192" y="148" text-anchor="middle" fill="#1e293b" font-weight="600">back to ready</text>
<text x="192" y="166" text-anchor="middle" fill="#475569" font-size="11">later, with backoff</text>
<rect x="387" y="128" width="363" height="50" rx="8" fill="#fef2f2" stroke="#dc2626"/>
<text x="568" y="148" text-anchor="middle" fill="#1e293b" font-weight="600">dead</text>
<text x="568" y="166" text-anchor="middle" fill="#475569" font-size="11">after max_attempts, needs a human</text>
</svg>
```

### Why SKIP LOCKED?

| Approach | What happens with ten workers |
|---|---|
| Plain `SELECT`, then `UPDATE` | Several workers take the same job |
| `SELECT ... FOR UPDATE` | All wait for the first row, one after another |
| `FOR UPDATE SKIP LOCKED` | Each gets different jobs at once |

### Why a lease, and not one long transaction?

You could keep the row locked while the job runs. A crash would release it automatically. But transactions that stay open for minutes block vacuum and occupy connections, and a pooler can't share them. Leases keep every transaction short.

### Exactly once doesn't exist here

A worker can finish the work and crash before it records the result. The job then runs again. Design handlers so that this does no harm:

- Pass the job id as an **idempotency key** to external services.
- Write results with `ON CONFLICT DO NOTHING`.
- If the work is only in this database, do it and mark the job done **in one transaction**. That really is exactly once.

## 5. In Production

- **Delete finished jobs.** The table changes constantly, so keep it small. Delete in batches, or partition by day and drop old partitions.
- **Tune autovacuum for this table:**

```sql
ALTER TABLE job SET (autovacuum_vacuum_scale_factor = 0.01, autovacuum_vacuum_cost_delay = 0, fillfactor = 70);
```

- **Beware of long transactions elsewhere.** They stop vacuum from removing old job versions, and claiming gets slower each minute. This is the most common way such queues fail.
- **Watch four numbers:**

```sql
SELECT count(*) FILTER (WHERE state = 'ready' AND run_at <= now())  AS waiting,
       count(*) FILTER (WHERE state = 'running')                     AS running,
       count(*) FILTER (WHERE state = 'dead')                        AS dead,
       coalesce(max(now() - run_at) FILTER (WHERE state = 'ready' AND run_at <= now()), '0') < interval '1 minute' AS fresh
FROM job;
```

Result:

```text
 waiting | running | dead | fresh
---------+---------+------+-------
       1 |       0 |    0 | t
(1 row)
```

  The age of the oldest waiting job is a better alert than the queue length.

- **Claim in batches** of 10 to 100 for small jobs. It saves round trips.
- **Separate slow and fast jobs** with their own workers, so reports don't delay password emails.

## 6. Common Mistakes

1. ⚠️ **Running the job inside the claiming transaction.** Fix: claim, commit, work, then complete.
2. ⚠️ **No lease.** Jobs of crashed workers stay `running` forever. Fix: use `locked_until` and a sweeper.
3. ⚠️ **Completing without checking the worker.** A slow worker overwrites the result of the second one. Fix: include `worker` and `state` in the `WHERE`.
4. ⚠️ **Retrying immediately and forever.** A broken service gets flooded. Fix: backoff, jitter and a maximum.
5. ⚠️ **Relying on `NOTIFY` alone.** Messages sent while a worker restarts are lost. Fix: also poll.
6. ⚠️ **Keeping all finished jobs in the same table.** Fix: archive or delete them.

## 7. Interview Questions

**Q: How would you build a job queue in PostgreSQL?**
A: A table with state, run time, attempts and a lease. Workers claim with `UPDATE ... WHERE id IN (SELECT ... FOR UPDATE SKIP LOCKED LIMIT n)`, commit, do the work and then mark the job done or failed. A sweeper returns expired leases, and failures are retried with backoff.

**Q: What does `SKIP LOCKED` do?**
A: It leaves out rows locked by other transactions instead of waiting for them. The result isn't a consistent view of the table, which is fine for a queue, where any free job will do.

**Q: What is the main advantage over a separate message broker?**
A: The job is added in the same transaction as the business data, so you never have one without the other. There is also one system less to run. The limits are throughput and the number of independent consumers.

**Q: How do you handle a worker that crashes in the middle of a job?**
A: The claim sets a lease time. When it passes without a heartbeat or completion, the job returns to the queue. Since it may have partly run, the handler must be idempotent.

**Q: Why not hold a row lock for the length of the job?**
A: It needs an open transaction, which blocks vacuum, occupies a connection and doesn't work well with transaction pooling.

**Q: How do you prevent duplicate jobs?**
A: A unique partial index on a deduplication key for jobs that are ready or running, together with `ON CONFLICT DO NOTHING`. Once the job is finished, the same key can be used again.

**Q: (Senior) The queue gets slower during the day, although its length is stable. Why?**
A: Dead row versions. Each job is updated at least twice, and if a long transaction or an unused replication slot holds back vacuum, the claim query scans more and more dead index entries. I'd look for the oldest `backend_xmin`, end what causes it, tune autovacuum for the table and consider partitioning, so old data is dropped instead of deleted.

**Q: (Senior) How do you guarantee that jobs for the same customer run in order?**
A: `SKIP LOCKED` gives no order across workers. I'd allow only one running job per customer: claim a job only if no earlier unfinished one exists for that key, and protect the check with a transaction-level advisory lock on the key, or with a unique partial index on the key for running jobs. Throughput per customer is then limited to one at a time, so I'd use it only for jobs that need it. At larger scale, a Kafka partition per key solves the same problem.

## 8. Practice

- [ ] Run the lab, then start two psql sessions and claim jobs inside open transactions to see `SKIP LOCKED` work.
- [ ] Write the worker in your language, kill it with `kill -9` during a job and watch the job come back.
- [ ] Add a `cancelled` state and make running workers notice it at their next heartbeat.
- [ ] Load 100,000 empty jobs and measure throughput with 1, 4 and 16 workers.
- [ ] Hold a transaction open for ten minutes during the load test and plot the claim time.

## 9. Quick Revision

> [!TIP]
> **Claim:** `UPDATE ... WHERE id IN (SELECT id ... ORDER BY ... LIMIT n FOR UPDATE SKIP LOCKED) RETURNING *`, then **commit before working**. **Lease** + sweeper = crash recovery. Check the owner when completing. Backoff + jitter + `max_attempts` → dead. At-least-once, so handlers are **idempotent**. Partial index on ready jobs, aggressive autovacuum, delete old rows. `NOTIFY` wakes, polling guarantees.

**References:** PostgreSQL 17 docs: "SELECT: The Locking Clause", "NOTIFY", "Explicit Locking"

---
*PostgreSQL Handbook — chapter 32.*
