# 15 · Triggers & LISTEN/NOTIFY

> **In one line:** Triggers run code automatically when data changes, and NOTIFY tells connected applications about it after commit.

---

## 1. Overview

A **trigger** runs a function whenever rows in a table change. It's the right tool for rules that must hold for every writer: keeping `updated_at` honest, writing an audit trail or maintaining a summary.

Triggers are also invisible. A developer reading the application code sees one `UPDATE` and doesn't know that three other tables change too. Use them for small technical duties, and keep business workflow elsewhere.

**`LISTEN`/`NOTIFY`** is a light message system inside PostgreSQL. It wakes up other sessions, for example to tell a worker that a new job exists.

## 2. Core Concepts

- **`BEFORE` row trigger.** Can change or reject the new row before it is stored.
- **`AFTER` row trigger.** Sees the final row. Use it to write to other tables.
- **Statement trigger.** Runs once per statement, however many rows it affects.
- **`NEW` and `OLD`.** The row after and before the change. `TG_OP` holds the operation.
- **Transition tables.** All changed rows as a table, for `AFTER` statement triggers.
- **`WHEN (...)`.** A condition checked before the function is called, so skipped rows cost very little.
- **Channel.** A name that sessions `LISTEN` to. `NOTIFY` sends a text payload to it.

## 3. Hands-On

### Keep updated_at correct

```sql
CREATE TABLE item (
  id         int PRIMARY KEY,
  name       text NOT NULL,
  price      numeric(10,2) NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT '2026-01-01'
);
INSERT INTO item (id, name, price) VALUES (1, 'Lamp', 20), (2, 'Desk', 150);

CREATE FUNCTION touch_updated_at() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  NEW.updated_at := now();
  RETURN NEW;
END $$;

CREATE TRIGGER item_touch BEFORE UPDATE ON item
FOR EACH ROW WHEN (OLD.* IS DISTINCT FROM NEW.*)
EXECUTE FUNCTION touch_updated_at();

UPDATE item SET price = 25 WHERE id = 1;
UPDATE item SET price = 150 WHERE id = 2;  -- no real change
SELECT id, price, updated_at > '2026-01-02' AS touched FROM item ORDER BY id;
```

Result:

```text
 id | price  | touched
----+--------+---------
  1 |  25.00 | t
  2 | 150.00 | f
(2 rows)
```

A `BEFORE` trigger must return `NEW`. Returning `NULL` silently skips the row, which is a classic source of confusion.

### A generic audit log

`to_jsonb` turns any row into JSON, so one function serves every table.

```sql
CREATE TABLE audit_log (
  id         bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  table_name text NOT NULL,
  op         text NOT NULL,
  old_row    jsonb,
  new_row    jsonb,
  changed_by text NOT NULL DEFAULT current_setting('app.user_id', true),
  changed_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE audit_log ALTER COLUMN changed_by DROP NOT NULL;

CREATE FUNCTION audit() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  INSERT INTO audit_log (table_name, op, old_row, new_row)
  VALUES (TG_TABLE_NAME, TG_OP, to_jsonb(OLD), to_jsonb(NEW));
  RETURN NULL;  -- ignored for AFTER triggers
END $$;

CREATE TRIGGER item_audit AFTER INSERT OR UPDATE OR DELETE ON item
FOR EACH ROW EXECUTE FUNCTION audit();

BEGIN;
SET LOCAL app.user_id = '42';
UPDATE item SET price = 30 WHERE id = 1;
DELETE FROM item WHERE id = 2;
COMMIT;
SELECT op, old_row->>'price' AS old_price, new_row->>'price' AS new_price, changed_by FROM audit_log ORDER BY id;
```

Result:

```text
   op   | old_price | new_price | changed_by
--------+-----------+-----------+------------
 UPDATE | 25.00     | 30.00     | 42
 DELETE | 150.00    |           | 42
(2 rows)
```

The application usually logs in as one shared role, so `current_user` doesn't tell you who acted. Setting a custom variable with `SET LOCAL` passes the real user through.

### Process all rows at once

A row trigger on a 100,000-row update runs 100,000 times. A statement trigger with transition tables runs once.

```sql
CREATE TABLE stock_move (product_id int NOT NULL, qty int NOT NULL);
CREATE TABLE stock_level (product_id int PRIMARY KEY, qty int NOT NULL);

CREATE FUNCTION apply_moves() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  INSERT INTO stock_level AS s (product_id, qty)
  SELECT product_id, sum(qty) FROM new_rows GROUP BY product_id ORDER BY product_id
  ON CONFLICT (product_id) DO UPDATE SET qty = s.qty + EXCLUDED.qty;
  RETURN NULL;
END $$;

CREATE TRIGGER stock_move_apply AFTER INSERT ON stock_move
REFERENCING NEW TABLE AS new_rows
FOR EACH STATEMENT EXECUTE FUNCTION apply_moves();

INSERT INTO stock_move VALUES (1, 10), (2, 5), (1, -3);
INSERT INTO stock_move VALUES (2, 1);
SELECT * FROM stock_level ORDER BY product_id;
```

Result:

```text
 product_id | qty
------------+-----
          1 |   7
          2 |   6
(2 rows)
```

### Reject invalid changes

```sql
CREATE FUNCTION forbid_change() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION '% is append-only', TG_TABLE_NAME;
END $$;
CREATE TRIGGER audit_readonly BEFORE UPDATE OR DELETE ON audit_log
FOR EACH ROW EXECUTE FUNCTION forbid_change();
```

With the trigger in place, a delete is refused:

```sql
DELETE FROM audit_log;
```

Result:

```text
ERROR:  audit_log is append-only
CONTEXT:  PL/pgSQL function forbid_change() line 3 at RAISE
```

Where a `CHECK`, foreign key or exclusion constraint can express the rule, prefer it. Constraints also hold under concurrency, and a trigger that reads other rows may not.

### Notify applications

In one session, listen. In another, notify. Here both happen in the same session.

```sql
LISTEN new_job;
SELECT pg_notify('new_job', '{"id": 17}');
```

Result:

```text
 pg_notify
-----------

(1 row)

Asynchronous notification "new_job" with payload "{"id": 17}" received from server process with PID 659.
```

A typical use is a trigger that sends only the id, and a worker that then reads the row:

```sql
CREATE TABLE job (id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, payload jsonb NOT NULL);
CREATE FUNCTION job_notify() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  PERFORM pg_notify('new_job', NEW.id::text);
  RETURN NULL;
END $$;
CREATE TRIGGER job_created AFTER INSERT ON job FOR EACH ROW EXECUTE FUNCTION job_notify();
```

The worker listens, and checks for missed jobs on a timeout:

```python
import psycopg

conn = psycopg.connect(dsn, autocommit=True)
conn.execute("LISTEN new_job")
while True:
    for n in conn.notifies(timeout=30):
        handle(n.payload)
    poll_for_missed_jobs(conn)  # every 30 s, see below
```

## 4. How It Works

```svg
<svg viewBox="0 0 760 175" width="100%" font-family="ui-sans-serif,system-ui,sans-serif" font-size="12.5" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="What fires during UPDATE item SET price = 30">
<defs><marker id="p15_8" markerWidth="9" markerHeight="9" refX="7" refY="3" orient="auto"><path d="M0,0 L7,3 L0,6 Z" fill="#64748b"/></marker><marker id="p15_8b" markerWidth="9" markerHeight="9" refX="0" refY="3" orient="auto"><path d="M7,0 L0,3 L7,6 Z" fill="#64748b"/></marker></defs>
<text x="380" y="20" text-anchor="middle" fill="#64748b" font-size="13">What fires during UPDATE item SET price = 30</text>
<rect x="10" y="34" width="121" height="50" rx="8" fill="#eff6ff" stroke="#2563eb"/>
<text x="70" y="54" text-anchor="middle" fill="#1e293b" font-weight="600">Before statement</text>
<text x="70" y="72" text-anchor="middle" fill="#475569" font-size="11">once</text>
<line x1="134" y1="59" x2="162" y2="59" stroke="#64748b" marker-end="url(#p15_8)"/>
<rect x="165" y="34" width="121" height="50" rx="8" fill="#eff6ff" stroke="#2563eb"/>
<text x="225" y="54" text-anchor="middle" fill="#1e293b" font-weight="600">Before row</text>
<text x="225" y="72" text-anchor="middle" fill="#475569" font-size="11">may edit NEW</text>
<line x1="289" y1="59" x2="317" y2="59" stroke="#64748b" marker-end="url(#p15_8)"/>
<rect x="320" y="34" width="121" height="50" rx="8" fill="#ecfdf5" stroke="#059669"/>
<text x="380" y="54" text-anchor="middle" fill="#1e293b" font-weight="600">Row stored</text>
<text x="380" y="72" text-anchor="middle" fill="#475569" font-size="11">constraints checked</text>
<line x1="443" y1="59" x2="471" y2="59" stroke="#64748b" marker-end="url(#p15_8)"/>
<rect x="474" y="34" width="121" height="50" rx="8" fill="#fff7ed" stroke="#d97706"/>
<text x="535" y="54" text-anchor="middle" fill="#1e293b" font-weight="600">After row</text>
<text x="535" y="72" text-anchor="middle" fill="#475569" font-size="11">queued, then run</text>
<line x1="598" y1="59" x2="626" y2="59" stroke="#64748b" marker-end="url(#p15_8)"/>
<rect x="629" y="34" width="121" height="50" rx="8" fill="#fff7ed" stroke="#d97706"/>
<text x="690" y="54" text-anchor="middle" fill="#1e293b" font-weight="600">After statement</text>
<text x="690" y="72" text-anchor="middle" fill="#475569" font-size="11">sees all rows</text>
<line x1="380" y1="98" x2="380" y2="122" stroke="#64748b" marker-end="url(#p15_8)"/>
<text x="390" y="114" fill="#64748b">everything is one transaction</text>
<rect x="10" y="128" width="740" height="33" rx="8" fill="#f8fafc" stroke="#64748b"/>
<text x="380" y="148" text-anchor="middle" fill="#1e293b" font-weight="600">COMMIT: changes become visible and NOTIFY messages go out</text>
</svg>
```

- If several triggers share the same event, they fire in **alphabetical order by name**.
- An error in any trigger aborts the whole statement.
- `AFTER ROW` events are held in memory until the statement ends, so a huge update can use a lot of it.
- A trigger that updates its own table can fire itself again. A `WHEN` clause or a check of `pg_trigger_depth()` stops the loop.

**Notifications** are delivered only on commit. Nobody hears about work that was rolled back. Identical messages within one transaction are merged, and the payload is limited to 8000 bytes.

They're also **not stored for later**. If no session is listening, the message is gone. Treat `NOTIFY` as a hint to look now, keep the real data in a table and poll occasionally as a safety net.

## 5. In Production

- **Test bulk operations** on tables with row triggers. A migration can take 20 times longer than expected.
- **Disabling triggers** for a load with `ALTER TABLE ... DISABLE TRIGGER USER` needs an exclusive lock and affects every session. `SET session_replication_role = replica` affects only yours, but also skips foreign key checks and needs privileges.
- **Logical replication doesn't fire ordinary triggers** on the subscriber. Use `ENABLE ALWAYS` or `ENABLE REPLICA` if you need them there.
- **`LISTEN` needs its own connection.** It doesn't work through PgBouncer in transaction mode.
- **Heavy `NOTIFY` traffic** becomes a bottleneck, because commits that notify are serialized. For thousands per second, use a message broker ([Kafka & RabbitMQ](../messaging/index.html)).
- **Partition the audit table** by month from the beginning. It will outgrow everything else.
- **Event triggers** react to DDL. Use them to log or block schema changes, for example `CREATE EVENT TRIGGER ... ON ddl_command_end`.

## 6. Common Mistakes

1. ⚠️ **Returning `NULL` from a `BEFORE` trigger.** The change disappears without an error. Fix: return `NEW`, or `OLD` for deletes.
2. ⚠️ **Calling a web service from a trigger.** Locks are held while it waits, and a rollback can't undo the call. Fix: write to an outbox table and let a worker send it.
3. ⚠️ **Enforcing uniqueness with a trigger that runs a `SELECT`.** Two concurrent transactions both pass. Fix: use a constraint.
4. ⚠️ **Using `NOTIFY` as a queue.** Messages are lost when a worker is down. Fix: use a table plus `SKIP LOCKED` ([chapter 32](topic.html?p=32-lab-job-queue)).
5. ⚠️ **Counter rows updated by a trigger on a busy table.** Every writer waits for the same row. Fix: insert deltas and sum them, or aggregate on a schedule.

## 7. Interview Questions

**Q: What is the difference between `BEFORE` and `AFTER` triggers?**
A: `BEFORE` runs before the row is stored and can change or cancel it. `AFTER` runs once the row is final and is meant for side effects such as auditing or updating other tables.

**Q: When would you use a statement-level trigger?**
A: When the work can be done for all rows together. With transition tables, one set-based statement replaces thousands of function calls.

**Q: Can triggers replace constraints?**
A: Not safely when the rule depends on other rows. Under Read Committed, concurrent transactions don't see each other's changes, so both can pass the check. Constraints are enforced with index locks and have no such gap.

**Q: How does `LISTEN`/`NOTIFY` work, and what guarantees does it give?**
A: Sessions subscribe to a channel and receive messages sent by committed transactions, in commit order. Delivery reaches only sessions that are connected at that time. Nothing is stored, so clients must also check the table.

**Q: How do you record which application user made a change?**
A: Set a custom variable such as `app.user_id` with `SET LOCAL` at the start of the transaction, and read it in the trigger with `current_setting('app.user_id', true)`.

**Q: What are the downsides of triggers?**
A: Hidden behaviour, slower writes, complex ordering and more difficult debugging. I keep them short and documented, and avoid chains where one trigger fires others.

**Q: (Senior) A bulk update on an audited table is too slow. What can you do?**
A: Replace the row trigger with a statement trigger that inserts from the transition tables in one go, add a `WHEN` condition to skip unchanged rows and run the update in batches. If auditing all changes is still too expensive, I'd capture them from the WAL with logical decoding instead.

**Q: (Senior) How would you publish events reliably when a row changes?**
A: Use a transactional outbox: write the event to a table in the same transaction, by trigger or in application code. A worker reads and publishes it, with `NOTIFY` only as a wake-up. Delivery is at least once, so consumers must be idempotent. Reading the WAL with Debezium is the alternative at scale.

## 8. Practice

- [ ] Add `updated_at` and audit triggers to a table and check both with one transaction.
- [ ] Update 100,000 rows with a row trigger and with a statement trigger, and compare the time.
- [ ] Run `LISTEN` in one psql window and insert jobs in another.
- [ ] Break a "maximum 3 items" trigger with two concurrent sessions, then fix it by locking the parent row.
- [ ] Write an event trigger that logs every `ALTER TABLE`.

## 9. Quick Revision

> [!TIP]
> **BEFORE ROW** edits `NEW` (return it!). **AFTER ROW** does side effects. **AFTER STATEMENT + transition tables** for bulk. Same-event triggers fire in name order. Add `WHEN` to skip no-ops. Constraints beat triggers for rules across rows. **NOTIFY** = sent on commit, not stored, 8000 bytes: a wake-up, not a queue.

**References:** PostgreSQL 17 docs: "Triggers", "Trigger Functions", "NOTIFY", "Event Triggers"

---
*PostgreSQL Handbook — chapter 15.*
