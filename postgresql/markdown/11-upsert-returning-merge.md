# 11 · ON CONFLICT, RETURNING & MERGE

> **In one line:** ON CONFLICT is a race-free insert-or-update, RETURNING reads back what changed, and MERGE syncs whole sets but doesn't protect against concurrent inserts.

---

## 1. Overview

"Insert this row, or update it if it exists" sounds like two steps. If you write it as two steps, two requests will eventually collide. PostgreSQL solves it in one atomic statement: `INSERT ... ON CONFLICT`.

`RETURNING` is its partner. It hands back the rows a statement touched, with generated ids, defaults and computed values, and saves a second query. `MERGE` is the standard SQL command for syncing one table with another. It looks like an upsert, but makes different promises.

## 2. Core Concepts

- **Conflict target.** The column or columns in `ON CONFLICT (email)`. They must match a unique index or constraint.
- **`EXCLUDED`.** The row you tried to insert, available inside `DO UPDATE`.
- **`DO NOTHING`.** Skips the row quietly. It is also **not returned** by `RETURNING`.
- **`RETURNING`.** Works on `INSERT`, `UPDATE`, `DELETE` and, since version 17, `MERGE`.
- **Data-modifying CTE.** A `WITH` clause that contains a write, so one statement can do several.
- **Idempotent.** Running it twice has the same effect as running it once. Upserts make retries safe.

## 3. Hands-On

### Insert or update

```sql
CREATE TABLE app_user (
  id         bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  email      text NOT NULL UNIQUE,
  name       text NOT NULL,
  logins     int  NOT NULL DEFAULT 1,
  updated_at timestamptz NOT NULL DEFAULT now()
);
INSERT INTO app_user (email, name) VALUES ('ana@x.io', 'Ana') RETURNING id, logins;

INSERT INTO app_user AS u (email, name) VALUES ('ana@x.io', 'Ana Maria')
ON CONFLICT (email) DO UPDATE
  SET name = EXCLUDED.name,
      logins = u.logins + 1
RETURNING id, name, logins;
```

Result:

```text
 id | logins
----+--------
  1 |      1
(1 row)

 id |   name    | logins
----+-----------+--------
  1 | Ana Maria |      2
(1 row)
```

`EXCLUDED.name` is the new value and `u.logins` is the stored one. Compute counters from the stored value, as here, and concurrent calls all count.

### Update only when something changed

Without a condition, every upsert writes a new row version, even if nothing is different. The `WHERE` clause avoids that. Zero rows returned means it was already up to date.

```sql
INSERT INTO app_user AS u (email, name) VALUES ('ana@x.io', 'Ana Maria')
ON CONFLICT (email) DO UPDATE SET name = EXCLUDED.name, updated_at = now()
  WHERE u.name IS DISTINCT FROM EXCLUDED.name
RETURNING id;
```

Result:

```text
 id
----
(0 rows)
```

`IS DISTINCT FROM` treats NULL as an ordinary value, so it is the right comparison here.

### Get or create

`DO NOTHING` returns no row when the row already exists, which surprises people. This returns the id in both cases:

```sql
WITH ins AS (
  INSERT INTO app_user (email, name) VALUES ('ana@x.io', 'Ignored')
  ON CONFLICT (email) DO NOTHING
  RETURNING id
)
SELECT id, 'created' AS outcome FROM ins
UNION ALL
SELECT id, 'existing' FROM app_user WHERE email = 'ana@x.io'
LIMIT 1;
```

Result:

```text
 id | outcome
----+----------
  1 | existing
(1 row)
```

In a rare race, another session can insert the row after this statement took its snapshot, and you get nothing back. Retry once in that case.

### Upsert many rows

```sql
INSERT INTO app_user (email, name)
SELECT * FROM unnest(
  ARRAY['ben@x.io', 'ana@x.io'],
  ARRAY['Ben', 'Ana M.'])
ON CONFLICT (email) DO UPDATE SET name = EXCLUDED.name
RETURNING id, email, name, (xmax = 0) AS inserted;
```

Result:

```text
 id |  email   |  name  | inserted
----+----------+--------+----------
  5 | ben@x.io | Ben    | t
  1 | ana@x.io | Ana M. | f
(2 rows)
```

`xmax = 0` is a widely used trick to tell inserts from updates. It relies on an internal column, so use it for logs and not for business logic.

One batch can't contain the same key twice:

```sql
INSERT INTO app_user (email, name) VALUES ('cy@x.io', 'Cy'), ('cy@x.io', 'Cyrus')
ON CONFLICT (email) DO UPDATE SET name = EXCLUDED.name;
```

Result:

```text
ERROR:  ON CONFLICT DO UPDATE command cannot affect row a second time
HINT:  Ensure that no rows proposed for insertion within the same command have duplicate constrained values.
```

Remove duplicates first, for example with `DISTINCT ON` ([chapter 12](topic.html?p=12-query-features)).

### Match a partial or expression index

The conflict target must describe the index exactly, including its expression and its `WHERE`.

```sql
CREATE TABLE membership (org int, email text, active boolean NOT NULL DEFAULT true);
CREATE UNIQUE INDEX one_active ON membership (org, lower(email)) WHERE active;
INSERT INTO membership VALUES (1, 'Ana@x.io');
INSERT INTO membership VALUES (1, 'ana@X.io')
ON CONFLICT (org, lower(email)) WHERE active DO NOTHING;
SELECT count(*) FROM membership;
```

Result:

```text
 count
-------
     1
(1 row)
```

### RETURNING in data-modifying CTEs

Move rows between tables in a single atomic statement:

```sql
CREATE TABLE app_user_archive (LIKE app_user);
WITH gone AS (
  DELETE FROM app_user WHERE email = 'ben@x.io' RETURNING *
)
INSERT INTO app_user_archive SELECT * FROM gone RETURNING email;
```

Result:

```text
  email
----------
 ben@x.io
(1 row)
```

All parts of such a statement see the same snapshot, so they don't see each other's changes. Pass data between them with `RETURNING`.

### MERGE

`MERGE` compares a source with a target and runs a different action per row, including deletes. This syncs stock levels from a supplier feed:

```sql
CREATE TABLE stock (sku text PRIMARY KEY, qty int NOT NULL);
INSERT INTO stock VALUES ('A', 5), ('B', 2), ('C', 9);
CREATE TEMP TABLE feed (sku text, qty int);
INSERT INTO feed VALUES ('A', 7), ('B', 0), ('D', 4);

MERGE INTO stock s
USING feed f ON s.sku = f.sku
WHEN MATCHED AND f.qty = 0 THEN DELETE
WHEN MATCHED THEN UPDATE SET qty = f.qty
WHEN NOT MATCHED THEN INSERT (sku, qty) VALUES (f.sku, f.qty)
WHEN NOT MATCHED BY SOURCE THEN UPDATE SET qty = 0
RETURNING merge_action(), s.sku, s.qty;
```

Result:

```text
 merge_action | sku | qty
--------------+-----+-----
 UPDATE       | A   |   7
 DELETE       | B   |   2
 INSERT       | D   |   4
 UPDATE       | C   |   0
(4 rows)
```

`WHEN NOT MATCHED BY SOURCE` and `RETURNING` are new in version 17. The first handles rows missing from the feed, here SKU C.

## 4. How It Works

```svg
<svg viewBox="0 0 760 192" width="100%" font-family="ui-sans-serif,system-ui,sans-serif" font-size="12.5" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="What ON CONFLICT does with one row">
<defs><marker id="p11_8" markerWidth="9" markerHeight="9" refX="7" refY="3" orient="auto"><path d="M0,0 L7,3 L0,6 Z" fill="#64748b"/></marker><marker id="p11_8b" markerWidth="9" markerHeight="9" refX="0" refY="3" orient="auto"><path d="M7,0 L0,3 L7,6 Z" fill="#64748b"/></marker></defs>
<text x="380" y="20" text-anchor="middle" fill="#64748b" font-size="13">What ON CONFLICT does with one row</text>
<rect x="10" y="34" width="224" height="50" rx="8" fill="#f8fafc" stroke="#64748b"/>
<text x="122" y="63" text-anchor="middle" fill="#1e293b" font-weight="600">New row</text>
<line x1="237" y1="59" x2="265" y2="59" stroke="#64748b" marker-end="url(#p11_8)"/>
<rect x="268" y="34" width="224" height="50" rx="8" fill="#eff6ff" stroke="#2563eb"/>
<text x="380" y="54" text-anchor="middle" fill="#1e293b" font-weight="600">Look for the key</text>
<text x="380" y="72" text-anchor="middle" fill="#475569" font-size="11">in the unique index</text>
<line x1="495" y1="59" x2="523" y2="59" stroke="#64748b" marker-end="url(#p11_8)"/>
<rect x="526" y="34" width="224" height="50" rx="8" fill="#ecfdf5" stroke="#059669"/>
<text x="638" y="54" text-anchor="middle" fill="#1e293b" font-weight="600">Not found: insert</text>
<text x="638" y="72" text-anchor="middle" fill="#475569" font-size="11">and re-check</text>
<line x1="380" y1="98" x2="380" y2="122" stroke="#64748b" marker-end="url(#p11_8)"/>
<rect x="10" y="128" width="353" height="50" rx="8" fill="#fff7ed" stroke="#d97706"/>
<text x="186" y="148" text-anchor="middle" fill="#1e293b" font-weight="600">Found: lock the existing row</text>
<text x="186" y="166" text-anchor="middle" fill="#475569" font-size="11">and wait if another session holds it</text>
<line x1="366" y1="153" x2="394" y2="153" stroke="#64748b" marker-end="url(#p11_8)"/>
<rect x="397" y="128" width="353" height="50" rx="8" fill="#ecfdf5" stroke="#059669"/>
<text x="574" y="148" text-anchor="middle" fill="#1e293b" font-weight="600">Apply DO UPDATE to its</text>
<text x="574" y="166" text-anchor="middle" fill="#475569" font-size="11">latest committed version</text>
</svg>
```

The unique index is the judge. If two sessions insert the same key together, one wins and the other waits, then follows the conflict path. That is why `ON CONFLICT` **needs** a unique index and why it's safe.

`MERGE` works differently. It joins source and target using its snapshot, then acts. If another session inserts the same key in between, `MERGE` fails with a unique violation.

| | `INSERT ... ON CONFLICT` | `MERGE` |
|---|---|---|
| Safe with concurrent inserts | Yes | No, it can raise a unique violation |
| Needs a unique index | Yes | No |
| Can delete | No | Yes |
| Different actions by condition | Limited | Yes |
| Best for | Live application writes | Batch syncs by one job |

## 5. In Production

- **Idempotency keys.** Give each request a unique key and insert it with `DO NOTHING`. If no row comes back, the request was handled before.
- **Sort batches by key.** Two batches that touch the same rows in different orders can deadlock. Sorting both prevents it.
- **`ON CONFLICT` uses up sequence values** even when it updates. Busy upserts can exhaust an `int` key with few rows, so use `bigint`.
- **Only one conflict target per statement.** If both `email` and `username` are unique, a conflict on the other one still raises an error. Handle that in code.
- **Upserts still make dead rows.** Use the "only when changed" condition on busy tables.
- **Version 18 adds `OLD` and `NEW` in `RETURNING`,** so an update can report the previous values.

## 6. Common Mistakes

1. ⚠️ **SELECT, then INSERT or UPDATE.** Two requests can both see "missing". Fix: use `ON CONFLICT`.
2. ⚠️ **No matching unique index.** You get "there is no unique or exclusion constraint matching the ON CONFLICT specification". Fix: create one, and repeat its expression and `WHERE`.
3. ⚠️ **Expecting `DO NOTHING` to return the existing row.** Fix: use the get-or-create pattern.
4. ⚠️ **`SET logins = EXCLUDED.logins + 1`.** That adds to the new value. Fix: refer to the target table.
5. ⚠️ **`MERGE` for concurrent upserts.** Fix: use `ON CONFLICT`, or retry on `23505`.
6. ⚠️ **NULL in the unique key.** NULLs don't conflict with each other by default. Fix: `NOT NULL`, or `UNIQUE NULLS NOT DISTINCT` (version 15 and later).

## 7. Interview Questions

**Q: How do you write an upsert in PostgreSQL?**
A: `INSERT ... ON CONFLICT (key) DO UPDATE SET col = EXCLUDED.col`. The key needs a unique index. The statement is atomic, so concurrent calls can't create duplicates.

**Q: What is `EXCLUDED`?**
A: A special row holding the values that were proposed for insertion. The target table name or its alias refers to the stored row.

**Q: Why does my `ON CONFLICT DO NOTHING ... RETURNING id` return nothing?**
A: Only rows actually inserted or updated are returned. When the row already exists, nothing is written, so select it separately.

**Q: How does `MERGE` differ from `ON CONFLICT`?**
A: `MERGE` joins a source to a target and can insert, update or delete by condition, without needing a unique index. It doesn't handle concurrent inserts of the same key, so it fits batch jobs. `ON CONFLICT` is for concurrent application writes.

**Q: What does `RETURNING` give you, and why is it useful?**
A: The affected rows after the change, including generated ids and defaults. It saves a round trip and avoids a race between writing and reading back. In a CTE, it passes rows to the next step.

**Q: How do you make an API write idempotent?**
A: The client sends a unique key. I insert it into a table with a unique constraint using `DO NOTHING`, in the same transaction as the work. If it already exists, I return the stored result.

**Q: (Senior) Two batch upserts deadlock with each other. Why, and how do you fix it?**
A: Each locks rows in its own order, so each can hold a row the other needs. I'd sort both batches by the conflict key, keep them small and retry on `40P01`.

**Q: (Senior) A table with few rows has a nearly exhausted sequence. What is going on?**
A: Frequent upserts. The default `nextval` is evaluated before the conflict is found, so each update burns a value. Move the key to `bigint`, or try an `UPDATE` first when most rows already exist.

## 8. Practice

- [ ] Write a page-view counter with one row per page per day, using an upsert.
- [ ] Run the same upsert from two psql sessions inside transactions and watch one wait.
- [ ] Sync a product table from a CSV with `MERGE`, and report how many rows each action touched.
- [ ] Move rows older than 90 days to an archive with one statement.
- [ ] Build an idempotent "create payment" write with a request key.

## 9. Quick Revision

> [!TIP]
> **`ON CONFLICT (key) DO UPDATE SET x = EXCLUDED.x`** is atomic and needs a matching **unique index**. `DO NOTHING` returns no row. Add `WHERE ... IS DISTINCT FROM` to skip no-op writes. No duplicate keys in one batch, and sort batches to avoid deadlocks. **`MERGE`** = batch sync with deletes, not race-safe. `RETURNING` saves a query.

**References:** PostgreSQL 17 docs: "INSERT", "MERGE", "Returning Data from Modified Rows"

---
*PostgreSQL Handbook — chapter 11.*
