# 07 · Data Types & Identity Columns

> **In one line:** Default to text, bigint identity, numeric, timestamptz and boolean, and let domains, enums and generated columns carry rules the application would otherwise repeat.

---

## 1. Overview

The right type is the cheapest constraint you will ever add. `timestamptz` removes a whole class of time-zone bugs, `numeric` keeps money exact, and an identity column stops people from inserting their own ids by accident.

The [SQL Handbook](../sql/topic.html?p=04-data-types) covers types in general. This chapter covers what PostgreSQL does differently: there is no reason to prefer `varchar(n)`, `serial` is outdated, and you can define your own types.

| You need | Use | Avoid |
|---|---|---|
| Strings | `text` | `char(n)`, `varchar(255)` by habit |
| Surrogate key | `bigint GENERATED ALWAYS AS IDENTITY` | `serial`, `int` for growing tables |
| Money | `numeric(12,2)` plus a currency column | `float`, `money` |
| A moment in time | `timestamptz` | `timestamp` |
| A calendar day | `date` | `timestamptz` at midnight |
| True or false | `boolean` | `'Y'`/`'N'`, 0/1 |
| Public identifier | `uuid` | `uuid` stored as `text` |
| Nested data of varying shape | `jsonb` | `json`, `text` |

## 2. Core Concepts

- **`text` and `varchar(n)`** use the same storage and perform the same. `varchar(n)` only adds a length check, and `char(n)` pads with spaces.
- **`timestamptz`** stores a moment in UTC and converts to the session's time zone for display. It does **not** store a time zone.
- **`timestamp`** (without time zone) is a wall-clock reading with no location. It can't say *when* something happened.
- **`numeric`** is exact and slower. `double precision` is approximate and fast.
- **Identity column.** The standard way to auto-number rows. It is backed by a sequence.
- **Enum.** An ordered, fixed list of labels stored in 4 bytes.
- **Domain.** A named type with constraints attached, such as `email`.
- **Generated column.** A column computed from others in the same row.
- **`::`** is PostgreSQL's shorthand for `CAST`. `'42'::int` equals `CAST('42' AS int)`.

## 3. Hands-On

### Identity columns

```sql
CREATE TABLE product (
  id    bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  name  text NOT NULL CHECK (length(name) <= 200),
  price numeric(12,2) NOT NULL CHECK (price >= 0)
);
INSERT INTO product (name, price) VALUES ('Keyboard', 49.90), ('Mouse', 19.50) RETURNING *;
```

Result:

```text
 id |   name   | price
----+----------+-------
  1 | Keyboard | 49.90
  2 | Mouse    | 19.50
(2 rows)
```

`ALWAYS` rejects hand-written ids, which would later collide with the sequence.

```sql
INSERT INTO product (id, name, price) VALUES (3, 'Cable', 5);
```

Result:

```text
ERROR:  cannot insert a non-DEFAULT value into column "id"
DETAIL:  Column "id" is an identity column defined as GENERATED ALWAYS.
HINT:  Use OVERRIDING SYSTEM VALUE to override.
```

When you load existing rows, add `OVERRIDING SYSTEM VALUE`, then move the sequence past the highest id.

```sql
INSERT INTO product (id, name, price) OVERRIDING SYSTEM VALUE VALUES (100, 'Cable', 5);
SELECT setval(pg_get_serial_sequence('product', 'id'), (SELECT max(id) FROM product));
INSERT INTO product (name, price) VALUES ('Monitor', 199) RETURNING id;
```

Result:

```text
 setval
--------
    100
(1 row)

 id
-----
 101
(1 row)
```

### timestamptz and timestamp

Both columns receive the same text. Only one of them still knows what it meant after the session's time zone changes.

```sql
CREATE TABLE event (tz timestamptz, plain timestamp);
SET timezone = 'America/New_York';
INSERT INTO event VALUES ('2026-07-01 09:00', '2026-07-01 09:00');
SET timezone = 'Asia/Kolkata';
SELECT tz, plain FROM event;
```

Result:

```text
            tz             |        plain
---------------------------+---------------------
 2026-07-01 18:30:00+05:30 | 2026-07-01 09:00:00
(1 row)
```

`tz` is the same instant shown in local time. `plain` still says 09:00, which is now wrong for a reader in India. Use `AT TIME ZONE` to convert for one query:

```sql
SELECT tz AT TIME ZONE 'Europe/Paris' AS paris_wall_clock FROM event;
RESET timezone;
```

Result:

```text
  paris_wall_clock
---------------------
 2026-07-01 15:00:00
(1 row)
```

### Exact and approximate numbers

```sql
SELECT 0.1::float8 + 0.2::float8 AS float_sum,
       0.1::numeric + 0.2::numeric AS numeric_sum,
       7 / 2 AS int_division,
       7 / 2.0 AS numeric_division;
```

Result:

```text
      float_sum      | numeric_sum | int_division |  numeric_division
---------------------+-------------+--------------+--------------------
 0.30000000000000004 |         0.3 |            3 | 3.5000000000000000
(1 row)
```

Integer division drops the remainder, which often surprises people computing percentages.

### UUIDs

`gen_random_uuid()` is built in and returns a random version 4 UUID. Store it as `uuid`, not `text`.

```sql
SELECT pg_column_size(gen_random_uuid()) AS uuid_bytes,
       pg_column_size(gen_random_uuid()::text) AS text_bytes;
```

Result:

```text
 uuid_bytes | text_bytes
------------+------------
         16 |         40
(1 row)
```

The text form takes 40 bytes in memory and 37 in a table, more than twice the 16 of `uuid`, and every index on the column pays that again.

Random UUIDs land all over a B-tree index, so large tables write more pages and more WAL. Version 18 adds `uuidv7()`, whose values start with a timestamp and insert in order. On 17 and earlier, generate version 7 in the application.

### Enums

```sql
CREATE TYPE order_status AS ENUM ('pending', 'paid', 'shipped');
ALTER TYPE order_status ADD VALUE 'cancelled' AFTER 'paid';
SELECT unnest(enum_range(NULL::order_status)) AS status;
SELECT 'shipped'::order_status > 'paid'::order_status AS later;
```

Result:

```text
  status
-----------
 pending
 paid
 cancelled
 shipped
(4 rows)

 later
-------
 t
(1 row)
```

Labels sort in the order you declared them. You can add and rename labels, but you **can't remove** one without rebuilding the type. For a list that changes often, use a lookup table with a foreign key.

### Domains

A domain keeps one rule in one place and gives it a name.

```sql
CREATE DOMAIN email AS text CHECK (VALUE ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$');
CREATE TABLE account (id bigint GENERATED ALWAYS AS IDENTITY, contact email NOT NULL);
```

Every column of that type enforces the check.

```sql
INSERT INTO account (contact) VALUES ('not-an-email');
```

Result:

```text
ERROR:  value for domain email violates check constraint "email_check"
```

### Generated columns

```sql
CREATE TABLE line_item (
  qty   int NOT NULL,
  price numeric(12,2) NOT NULL,
  total numeric(14,2) GENERATED ALWAYS AS (qty * price) STORED
);
INSERT INTO line_item (qty, price) VALUES (3, 19.99) RETURNING total;
```

Result:

```text
 total
-------
 59.97
(1 row)
```

The value can never disagree with its inputs. The expression must be immutable and can use only columns of the same row. In version 17 generated columns are always `STORED`. Version 18 adds virtual ones, which are computed when read.

### Composite types

Every table is also a type, so a whole row can be passed to a function or returned as one value.

```sql
CREATE TYPE money_amount AS (amount numeric(12,2), currency char(3));
SELECT (ROW(9.99, 'EUR')::money_amount).currency;
```

Result:

```text
 currency
----------
 EUR
(1 row)
```

Use composites for function results. For stored data, plain columns are easier to index and change.

## 4. How It Works

```svg
<svg viewBox="0 0 760 192" width="100%" font-family="ui-sans-serif,system-ui,sans-serif" font-size="12.5" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="How an identity column gets its value">
<defs><marker id="p07_12" markerWidth="9" markerHeight="9" refX="7" refY="3" orient="auto"><path d="M0,0 L7,3 L0,6 Z" fill="#64748b"/></marker><marker id="p07_12b" markerWidth="9" markerHeight="9" refX="0" refY="3" orient="auto"><path d="M7,0 L0,3 L7,6 Z" fill="#64748b"/></marker></defs>
<text x="380" y="20" text-anchor="middle" fill="#64748b" font-size="13">How an identity column gets its value</text>
<rect x="10" y="34" width="224" height="50" rx="8" fill="#f8fafc" stroke="#64748b"/>
<text x="122" y="63" text-anchor="middle" fill="#1e293b" font-weight="600">INSERT without id</text>
<line x1="237" y1="59" x2="265" y2="59" stroke="#64748b" marker-end="url(#p07_12)"/>
<rect x="268" y="34" width="224" height="50" rx="8" fill="#eff6ff" stroke="#2563eb"/>
<text x="380" y="54" text-anchor="middle" fill="#1e293b" font-weight="600">Sequence</text>
<text x="380" y="72" text-anchor="middle" fill="#475569" font-size="11">nextval()</text>
<line x1="495" y1="59" x2="523" y2="59" stroke="#64748b" marker-end="url(#p07_12)"/>
<rect x="526" y="34" width="224" height="50" rx="8" fill="#ecfdf5" stroke="#059669"/>
<text x="638" y="54" text-anchor="middle" fill="#1e293b" font-weight="600">Row gets id 101</text>
<text x="638" y="72" text-anchor="middle" fill="#475569" font-size="11">even if it rolls back later</text>
<line x1="380" y1="98" x2="380" y2="122" stroke="#64748b" marker-end="url(#p07_12)"/>
<text x="390" y="114" fill="#64748b">consequences</text>
<rect x="10" y="128" width="363" height="50" rx="8" fill="#fff7ed" stroke="#d97706"/>
<text x="192" y="148" text-anchor="middle" fill="#1e293b" font-weight="600">Gaps are normal</text>
<text x="192" y="166" text-anchor="middle" fill="#475569" font-size="11">rollbacks burn numbers</text>
<rect x="387" y="128" width="363" height="50" rx="8" fill="#fff7ed" stroke="#d97706"/>
<text x="568" y="148" text-anchor="middle" fill="#1e293b" font-weight="600">Order is not commit order</text>
<text x="568" y="166" text-anchor="middle" fill="#475569" font-size="11">sessions cache and race</text>
</svg>
```

Sequences don't roll back. If they did, every insert would have to wait for the previous transaction to finish. So ids can have gaps, and a lower id may become visible after a higher one. Never use ids to count rows or to detect "everything since the last id I saw".

### Column order and padding

Fixed-width values are aligned, so a table that alternates `boolean` and `bigint` wastes bytes on padding.

```sql
SELECT pg_column_size(ROW(true, 1::bigint, true, 1::bigint)) AS mixed,
       pg_column_size(ROW(1::bigint, 1::bigint, true, true)) AS grouped;
```

Result:

```text
 mixed | grouped
-------+---------
    56 |      42
(1 row)
```

On a table with a billion rows, 14 bytes per row is about 14 GB. Put wide fixed types first, then narrow ones, then `text` and `jsonb`. For small tables, keep whatever order reads best.

## 5. In Production

- **Use `bigint` keys.** An `int` sequence stops at 2,147,483,647, and converting a live table is a painful project. The 4 saved bytes are often lost to padding anyway.
- **Changing a type can rewrite the table** under an exclusive lock. Going from `varchar(50)` to `varchar(100)` or `text` is instant. `int` to `bigint` rewrites everything ([chapter 24](topic.html?p=24-locks-and-safe-migrations)).
- **Limit length with a `CHECK`,** not `varchar(n)`. You can replace it later without touching the column type.
- **Expose UUIDs, join on `bigint`.** An internal integer key plus a unique `public_id uuid` gives small indexes and hides your row counts.
- **Store future local events as local time plus zone name.** A 09:00 meeting in Berlin next year should still be at 09:00 if the law changes.

## 6. Common Mistakes

1. ⚠️ **Using `timestamp` for events.** Fix: use `timestamptz` everywhere, and convert only for display.
2. ⚠️ **Keeping `serial` in new tables.** Its sequence has separate permissions and nothing blocks manual ids. Fix: use an identity column.
3. ⚠️ **Forgetting `setval` after a data load.** Inserts then fail with duplicate keys. Fix: set the sequence to `max(id)`.
4. ⚠️ **`float` for money.** Totals drift by cents. Fix: use `numeric`, or integer cents.
5. ⚠️ **Enums for lists that business users edit.** Fix: use a lookup table.
6. ⚠️ **Believing `timestamptz` stores the zone.** It doesn't. Fix: add a `time_zone text` column if you need it.

## 7. Interview Questions

**Q: `text` or `varchar(255)`?**
A: `text`, with a `CHECK` if there is a real limit. They store and perform the same in PostgreSQL. 255 is a habit from other databases and has no benefit here.

**Q: What is the difference between `timestamp` and `timestamptz`?**
A: `timestamptz` represents an absolute moment, stored in UTC and shown in the session's zone. `timestamp` is a wall-clock value with no zone, so its meaning depends on who reads it. Both take 8 bytes. Use `timestamptz` for anything that happened.

**Q: Why prefer identity columns over `serial`?**
A: Identity is standard SQL, its sequence belongs to the column, and `GENERATED ALWAYS` blocks accidental manual ids. With `serial`, users also need a separate grant on the sequence.

**Q: Why do sequence ids have gaps?**
A: `nextval` isn't transactional. A rollback or crash loses the number, and sessions can cache blocks. That lets concurrent inserts run without waiting. If you need gapless invoice numbers, use a counter row locked in the same transaction and accept lower throughput.

**Q: When would you use an enum rather than a lookup table?**
A: For a small, stable set that code depends on, where compact storage and readable values help. A lookup table is better when values change, need extra attributes or must be removed.

**Q: What is a domain?**
A: A named type based on another type with constraints attached. It lets several tables share one validation rule.

**Q: (Senior) What are the trade-offs of UUID primary keys?**
A: They can be created anywhere, don't reveal counts and merge easily across systems. But they take 16 bytes in every index and foreign key, and random ones scatter inserts, which hurts cache use and increases WAL from full-page writes. Time-ordered version 7 fixes the scatter, though it reveals creation time.

**Q: (Senior) An `int` primary key is at 80% of its range. What do you do?**
A: Add a `bigint` column, keep it in sync with a trigger, backfill in batches and build a unique index concurrently. Then swap the columns and the primary key in one short transaction. Foreign key columns need the same treatment. As a stopgap, restarting the sequence at the negative minimum doubles the range, if clients can handle negative ids.

## 8. Practice

- [ ] Create a table with an identity column, load explicit ids and repair the sequence.
- [ ] Insert the same event from sessions in two time zones and compare `timestamp` with `timestamptz`.
- [ ] Write a domain for a positive amount and use it in two tables.
- [ ] Reorder the columns of a wide table and measure the size difference on a million rows.
- [ ] Find every `timestamp` column in a database by querying `information_schema.columns`.

## 9. Quick Revision

> [!TIP]
> Defaults: **`text`, `bigint` identity, `numeric`, `timestamptz`, `boolean`, `jsonb`**. `timestamptz` = a UTC moment, no stored zone. Sequences have **gaps** by design. After loading ids, run `setval(max(id))`. Enum = small and stable, and labels can't be removed. Domain = reusable check. Generated column = same row, immutable.

**References:** PostgreSQL 17 docs: "Data Types", "Identity Columns", "Generated Columns", "CREATE DOMAIN"

---
*PostgreSQL Handbook — chapter 07.*
