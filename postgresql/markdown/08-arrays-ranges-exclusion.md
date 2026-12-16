# 08 · Arrays, Ranges & Exclusion Constraints

> **In one line:** Arrays hold short lists, ranges hold intervals, and an exclusion constraint makes double booking impossible, even under concurrency.

---

## 1. Overview

Most databases force a list into a child table and an interval into two columns. PostgreSQL offers native types for both, with operators and indexes to match.

Ranges are the more valuable of the two. "No two bookings for the same room may overlap" looks simple, yet it's hard to enforce correctly in application code, because two requests can check at the same time and both find the room free. An **exclusion constraint** moves the rule into the database, where it always holds.

## 2. Core Concepts

- **Array.** An ordered list of one element type: `text[]`, `int[]`. Positions start at **1**.
- **Containment `@>`.** `tags @> '{sql}'` is true when the left side contains everything on the right.
- **Overlap `&&`.** True when two arrays share an element, or two ranges share a point.
- **`ANY`.** `x = ANY(arr)` is true when `x` is in the array. Drivers use it to pass lists as one parameter.
- **`unnest`.** Turns an array into rows. `array_agg` does the reverse.
- **Range.** An interval with a lower and upper bound, such as `int4range`, `numrange`, `daterange` and `tstzrange`.
- **Bounds.** `[` and `]` include the end point, `(` and `)` exclude it. The default is `[)`.
- **Multirange.** An ordered set of separate ranges, such as `tstzmultirange`.
- **Exclusion constraint.** A generalized unique constraint: no two rows may match on *all* the listed operators.

## 3. Hands-On

### Arrays

```sql
CREATE TABLE article (id int PRIMARY KEY, title text, tags text[] NOT NULL DEFAULT '{}');
INSERT INTO article VALUES
  (1, 'B-trees',  '{sql,index}'),
  (2, 'JSONB',    '{json,index}'),
  (3, 'Vacuum',   '{ops}');
SELECT title, tags[1] AS first_tag, cardinality(tags) AS n
FROM article WHERE tags @> '{index}' ORDER BY id;
```

Result:

```text
  title  | first_tag | n
---------+-----------+---
 B-trees | sql       | 2
 JSONB   | json      | 2
(2 rows)
```

Count articles per tag by expanding the arrays into rows.

```sql
SELECT tag, count(*) FROM article, unnest(tags) AS tag
GROUP BY tag ORDER BY count(*) DESC, tag;
```

Result:

```text
  tag  | count
-------+-------
 index |     2
 json  |     1
 ops   |     1
 sql   |     1
(4 rows)
```

Add and remove elements without reading the row first.

```sql
UPDATE article SET tags = array_append(tags, 'internals') WHERE id = 3 RETURNING tags;
UPDATE article SET tags = array_remove(tags, 'ops')       WHERE id = 3 RETURNING tags;
```

Result:

```text
      tags
-----------------
 {ops,internals}
(1 row)

    tags
-------------
 {internals}
(1 row)
```

A GIN index makes `@>` and `&&` fast on large tables. It doesn't help `'index' = ANY(tags)`, so write the containment form.

```sql
CREATE INDEX article_tags_idx ON article USING gin (tags);
```

### Pass a list as one parameter

Instead of building `IN ($1, $2, $3)` with a different length each time, send one array. The SQL text stays the same, so plans and statistics stay tidy.

```sql
PREPARE by_ids(int[]) AS SELECT id, title FROM article WHERE id = ANY($1) ORDER BY id;
EXECUTE by_ids('{1,3}');
```

Result:

```text
 id |  title
----+---------
  1 | B-trees
  3 | Vacuum
(2 rows)
```

The same trick inserts many rows in one statement.

```sql
INSERT INTO article (id, title)
SELECT * FROM unnest('{4,5}'::int[], '{Locks,Roles}'::text[])
RETURNING id, title;
```

Result:

```text
 id | title
----+-------
  4 | Locks
  5 | Roles
(2 rows)
```

### Ranges

```sql
SELECT '[2026-03-01,2026-03-05)'::daterange @> '2026-03-04'::date AS contains_day,
       int4range(1, 5) && int4range(5, 9)  AS overlap,
       int4range(1, 5) -|- int4range(5, 9) AS adjacent,
       upper('[2026-03-01,2026-03-05)'::daterange) - lower('[2026-03-01,2026-03-05)'::daterange) AS nights;
```

Result:

```text
 contains_day | overlap | adjacent | nights
--------------+---------+----------+--------
 t            | f       | t        |      4
(1 row)
```

With the default `[)` bounds, 1 to 5 and 5 to 9 touch without overlapping. That is exactly how hotel nights and meeting slots behave, so stick to `[)`.

### Prevent double booking

The constraint says: reject a row if an existing row has the **same room** and an **overlapping** period. The `btree_gist` extension lets a GiST index handle the plain `=`.

```sql
CREATE EXTENSION btree_gist;
CREATE TABLE booking (
  id      bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  room    int NOT NULL,
  guest   text NOT NULL,
  during  tstzrange NOT NULL CHECK (NOT isempty(during)),
  status  text NOT NULL DEFAULT 'confirmed',
  CONSTRAINT no_double_booking
    EXCLUDE USING gist (room WITH =, during WITH &&) WHERE (status <> 'cancelled')
);
INSERT INTO booking (room, guest, during) VALUES
  (101, 'Ana', '[2026-06-01 14:00+00, 2026-06-03 11:00+00)');
```

An overlapping request fails, whichever session sends it.

```sql
INSERT INTO booking (room, guest, during) VALUES
  (101, 'Ben', '[2026-06-02 14:00+00, 2026-06-04 11:00+00)');
```

Result:

```text
ERROR:  conflicting key value violates exclusion constraint "no_double_booking"
DETAIL:  Key (room, during)=(101, ["2026-06-02 14:00:00+00","2026-06-04 11:00:00+00")) conflicts with existing key (room, during)=(101, ["2026-06-01 14:00:00+00","2026-06-03 11:00:00+00")).
```

A back-to-back stay works. So does reusing a cancelled slot, because the constraint is partial.

```sql
INSERT INTO booking (room, guest, during) VALUES
  (101, 'Cleo', '[2026-06-03 11:00+00, 2026-06-05 11:00+00)') RETURNING guest;
UPDATE booking SET status = 'cancelled' WHERE guest = 'Ana';
INSERT INTO booking (room, guest, during) VALUES
  (101, 'Ben', '[2026-06-01 14:00+00, 2026-06-03 11:00+00)') RETURNING guest;
```

Result:

```text
 guest
-------
 Cleo
(1 row)

 guest
-------
 Ben
(1 row)
```

### Find the free gaps with multiranges

Subtract the booked periods from the period you care about.

```sql
SELECT unnest(
  tstzmultirange(tstzrange('2026-06-01 00:00+00', '2026-06-07 00:00+00'))
  - range_agg(during)
) AS free
FROM booking WHERE room = 101 AND status <> 'cancelled';
```

Result:

```text
                        free
-----------------------------------------------------
 ["2026-06-01 00:00:00+00","2026-06-01 14:00:00+00")
 ["2026-06-05 11:00:00+00","2026-06-07 00:00:00+00")
(2 rows)
```

## 4. How It Works

```svg
<svg viewBox="0 0 760 286" width="100%" font-family="ui-sans-serif,system-ui,sans-serif" font-size="12.5" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Two requests race for the same room">
<defs><marker id="p08_11" markerWidth="9" markerHeight="9" refX="7" refY="3" orient="auto"><path d="M0,0 L7,3 L0,6 Z" fill="#64748b"/></marker><marker id="p08_11b" markerWidth="9" markerHeight="9" refX="0" refY="3" orient="auto"><path d="M7,0 L0,3 L7,6 Z" fill="#64748b"/></marker></defs>
<text x="380" y="20" text-anchor="middle" fill="#64748b" font-size="13">Two requests race for the same room</text>
<rect x="10" y="34" width="363" height="50" rx="8" fill="#eff6ff" stroke="#2563eb"/>
<text x="192" y="54" text-anchor="middle" fill="#1e293b" font-weight="600">Session A inserts 1-3 June</text>
<text x="192" y="72" text-anchor="middle" fill="#475569" font-size="11">adds its index entry</text>
<rect x="387" y="34" width="363" height="50" rx="8" fill="#fff7ed" stroke="#d97706"/>
<text x="568" y="54" text-anchor="middle" fill="#1e293b" font-weight="600">Session B inserts 2-4 June</text>
<text x="568" y="72" text-anchor="middle" fill="#475569" font-size="11">finds A&#x27;s entry, not yet committed</text>
<line x1="380" y1="98" x2="380" y2="122" stroke="#64748b" marker-end="url(#p08_11)"/>
<rect x="10" y="128" width="740" height="50" rx="8" fill="#f8fafc" stroke="#64748b"/>
<text x="380" y="148" text-anchor="middle" fill="#1e293b" font-weight="600">B waits for A to finish</text>
<text x="380" y="166" text-anchor="middle" fill="#475569" font-size="11">no application lock is needed</text>
<line x1="380" y1="192" x2="380" y2="216" stroke="#64748b" marker-end="url(#p08_11)"/>
<rect x="10" y="222" width="363" height="50" rx="8" fill="#fef2f2" stroke="#dc2626"/>
<text x="192" y="242" text-anchor="middle" fill="#1e293b" font-weight="600">A commits: B fails with</text>
<text x="192" y="260" text-anchor="middle" fill="#475569" font-size="11">exclusion_violation (23P01)</text>
<rect x="387" y="222" width="363" height="50" rx="8" fill="#ecfdf5" stroke="#059669"/>
<text x="568" y="251" text-anchor="middle" fill="#1e293b" font-weight="600">A rolls back: B succeeds</text>
</svg>
```

An exclusion constraint is backed by an index, normally GiST. On insert, PostgreSQL adds the new entry and then searches the index for conflicts. If the conflicting row belongs to a transaction still in progress, the session waits to see how it ends. A "check, then insert" in the application has a gap between the two steps. This has none.

A unique constraint is the special case where every operator is `=`.

### When an array is the wrong choice

| Use an array when | Use a child table when |
|---|---|
| Values are short labels | Each value has its own attributes |
| The list is small and read as a whole | The list grows without limit |
| You never need a foreign key to the elements | Elements refer to other rows |

PostgreSQL can't enforce foreign keys on array elements, and each change rewrites the whole row.

## 5. In Production

- **Return a friendly error.** Catch SQLSTATE `23P01` and show "already booked".
- **Adding an exclusion constraint locks the table** while its index builds, and there is no concurrent or `NOT VALID` option. Add it while the table is small, or plan a maintenance window.
- **GiST indexes cost more to maintain** than B-trees. Keep old bookings in an archive table if this one grows large.
- **Split bounds for reports** with `lower(during)` and `upper(during)`.
- **Version 18 adds temporal keys:** `PRIMARY KEY (room, during WITHOUT OVERLAPS)` gives the same guarantee with shorter syntax.

## 6. Common Mistakes

1. ⚠️ **Closed ranges `[a,b]` for time.** Back-to-back bookings then conflict at the boundary. Fix: use `[)`.
2. ⚠️ **Forgetting `btree_gist`.** You get "data type integer has no default operator class for access method gist". Fix: create the extension.
3. ⚠️ **`= ANY(column)` with a GIN index.** The index isn't used. Fix: write `column @> ARRAY[x]`.
4. ⚠️ **NULL bounds by accident.** `tstzrange(now(), NULL)` means "forever". Fix: make that a deliberate choice, or add a check with `upper_inf()`.
5. ⚠️ **`array_length('{}', 1)` returns NULL, not 0.** Fix: use `cardinality()`.

## 7. Interview Questions

**Q: How do you stop two bookings from overlapping in PostgreSQL?**
A: Store the period as a `tstzrange` and add `EXCLUDE USING gist (room WITH =, during WITH &&)`. The database rejects overlaps atomically, so no locks or serializable transactions are needed in the application.

**Q: Why isn't checking for a conflict in the application enough?**
A: Two requests can both run the check before either inserts. Under Read Committed neither sees the other's uncommitted row, so both succeed. You need a constraint, a lock or serializable isolation.

**Q: When would you use an array column?**
A: For a short list of simple values that belongs to one row and is read together, such as tags. If elements need attributes, foreign keys or frequent single changes, I'd use a child table.

**Q: Why does `[)` work best for time ranges?**
A: Adjacent periods share a boundary without overlapping, and the length is simply upper minus lower. It also avoids tricks such as ending at 23:59:59.

**Q: How do you index an array for "contains this tag"?**
A: Create a GIN index on the column and query with `tags @> ARRAY['x']`. GIN maps each element to the rows that contain it.

**Q: What is the advantage of `id = ANY($1)` over `IN (...)`?**
A: It takes the whole list as one parameter, so the statement text is constant. Prepared statements work, `pg_stat_statements` shows a single entry, and there is no string building.

**Q: (Senior) How does an exclusion constraint behave under concurrency?**
A: The inserting session checks the index for conflicts, including rows from uncommitted transactions. If it finds one, it waits for that transaction, then fails if it committed or goes ahead if it aborted. Two sessions that insert conflicting rows at once can occasionally deadlock, so the application should retry.

**Q: (Senior) How would you enforce a limit of five overlapping bookings instead of one?**
A: An exclusion constraint only supports zero overlaps. One way is to model capacity as five numbered units and exclude on (room, unit, period), assigning a free unit on insert. Otherwise, lock the parent room row with `FOR UPDATE`, count the overlaps and insert, so requests for one room run one at a time.

## 8. Practice

- [ ] Add tags to a table, index them and compare plans for `@>` and `= ANY`.
- [ ] Open two psql sessions and race two overlapping bookings. Watch the second one wait.
- [ ] Extend the booking table so cleaning needs one hour between stays.
- [ ] List the free slots of every room for next week using multiranges.
- [ ] Use an exclusion constraint to guarantee that price periods for a product never overlap.

## 9. Quick Revision

> [!TIP]
> Arrays: `@>` contains, `&&` overlaps, GIN index, `unnest`/`array_agg`, pass lists with `= ANY($1)`. Ranges: use `[)`, with `@>`, `&&`, `-|-`. **`EXCLUDE USING gist (room WITH =, during WITH &&)`** + `btree_gist` = no double booking, race-free, error `23P01`. Multirange minus `range_agg` = free gaps.

**References:** PostgreSQL 17 docs: "Arrays", "Range Types", "Exclusion Constraints", "btree_gist"

---
*PostgreSQL Handbook — chapter 08.*
