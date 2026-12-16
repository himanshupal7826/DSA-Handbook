# 13 · COPY & Bulk Loading

> **In one line:** COPY streams rows in one command and is the fastest way in or out. Load into a staging table, then move clean rows with SQL.

---

## 1. Overview

Inserting a million rows one at a time takes minutes, because each row pays for a network round trip, parsing and a commit. `COPY` sends them all as one stream and usually finishes in seconds.

Speed is half the story. Real files contain bad dates and duplicate keys, so the second half is a **staging table**: load raw data first, clean it with SQL, then insert what is valid.

## 2. Core Concepts

- **`COPY table FROM 'file'`** reads a file on the **database server**. It needs superuser or the `pg_read_server_files` role.
- **`COPY table FROM STDIN`** reads the client's data stream. Drivers use this form.
- **`\copy`** is psql's wrapper around `STDIN`/`STDOUT` for files on your machine.
- **Formats.** `text` (the default, tab-separated), `csv` and `binary`.
- **All or nothing.** One bad row aborts the whole `COPY`, unless you set `ON_ERROR ignore` (version 17).
- **Staging table.** A temporary or unlogged table with loose types.
- **Unlogged table.** It skips the WAL, so writes are faster, but it's emptied after a crash and isn't replicated.

## 3. Hands-On

### Export and import CSV

```sql
CREATE TABLE city (id int PRIMARY KEY, name text NOT NULL, population int);
INSERT INTO city VALUES (1, 'Oslo', 717710), (2, 'Pune', 3124458), (3, 'A "quoted", city', NULL);
```

`COPY TO` accepts any query, so you can export exactly the rows you need.

```sql
COPY (SELECT * FROM city ORDER BY id) TO STDOUT WITH (FORMAT csv, HEADER);
```

Result:

```text
id,name,population
1,Oslo,717710
2,Pune,3124458
3,"A ""quoted"", city",
```

Quotes are escaped for you, and NULL becomes an empty field.

From psql, use `\copy` with files on your own machine. It must fit on a single line.

```bash
psql -d shop -c "\copy city TO 'city.csv' WITH (FORMAT csv, HEADER)"
psql -d shop -c "\copy city (id, name, population) FROM 'city.csv' WITH (FORMAT csv, HEADER MATCH)"
```

`HEADER MATCH` fails if the column names in the file differ from the table. It catches reordered columns, which otherwise load silently into the wrong place.

### Load through a staging table

Here the raw data goes into `text` columns first, so nothing can fail on type.

```sql
CREATE TEMP TABLE city_raw (id text, name text, population text);
COPY city_raw FROM STDIN WITH (FORMAT csv);
4,Lima,10092000
5,Quito,not-a-number
3,Renamed City,500
\.
SELECT * FROM city_raw;
```

Result:

```text
 id |     name     |  population
----+--------------+--------------
 4  | Lima         | 10092000
 5  | Quito        | not-a-number
 3  | Renamed City | 500
(3 rows)
```

Keep the rows that don't qualify, so someone can look at them.

```sql
SELECT id, population AS bad_value FROM city_raw
WHERE NOT pg_input_is_valid(population, 'integer');
```

Result:

```text
 id |  bad_value
----+--------------
 5  | not-a-number
(1 row)
```

`pg_input_is_valid` (version 16 and later) tests a cast without raising an error. Now upsert the valid rows:

```sql
INSERT INTO city (id, name, population)
SELECT id::int, name, population::int FROM city_raw
WHERE pg_input_is_valid(population, 'integer')
ON CONFLICT (id) DO UPDATE SET name = EXCLUDED.name, population = EXCLUDED.population
RETURNING *;
```

Result:

```text
 id |     name     | population
----+--------------+------------
  4 | Lima         |   10092000
  3 | Renamed City |        500
(2 rows)
```

### Skip bad rows directly

Version 17 can skip rows that fail type conversion, and log them. It doesn't skip constraint violations, which still abort the load.

```sql
CREATE TABLE measurement (sensor int, value numeric);
COPY measurement FROM STDIN WITH (FORMAT csv, ON_ERROR ignore, LOG_VERBOSITY verbose);
1,20.5
2,broken
3,19.8
\.
SELECT count(*) FROM measurement;
```

Result:

```text
NOTICE:  skipping row due to data type incompatibility at line 2 for column "value": "broken"
NOTICE:  1 row was skipped due to data type incompatibility
 count
-------
     2
(1 row)
```

### Compare the methods

This measures 50,000 rows on the server itself, so it leaves out network time, which makes single inserts much worse in practice. A DO block runs single inserts in one transaction, and `INSERT ... SELECT` stands in for a batch.

```sql
CREATE TABLE t_rows  (id int PRIMARY KEY, v text);
CREATE TABLE t_batch (id int PRIMARY KEY, v text);
DO $$
DECLARE t0 timestamptz; a interval; b interval;
BEGIN
  t0 := clock_timestamp();
  FOR i IN 1..50000 LOOP INSERT INTO t_rows VALUES (i, 'value'); END LOOP;
  a := clock_timestamp() - t0;
  t0 := clock_timestamp();
  INSERT INTO t_batch SELECT n, 'value' FROM generate_series(1, 50000) n;
  b := clock_timestamp() - t0;
  RAISE NOTICE 'single inserts took more than twice as long: %', a > 2 * b;
END $$;
```

Result:

```text
NOTICE:  single inserts took more than twice as long: t
```

### COPY from application code

```python
with psycopg.connect(dsn) as conn, conn.cursor() as cur:
    with cur.copy("COPY city (id, name, population) FROM STDIN") as copy:
        for row in rows:
            copy.write_row(row)
```

```go
n, err := conn.CopyFrom(ctx,
	pgx.Identifier{"city"},
	[]string{"id", "name", "population"},
	pgx.CopyFromRows(rows))
```

Both stream the data, so the whole file never sits in memory.

## 4. How It Works

```svg
<svg viewBox="0 0 760 98" width="100%" font-family="ui-sans-serif,system-ui,sans-serif" font-size="12.5" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="A safe bulk load">
<defs><marker id="p13_10" markerWidth="9" markerHeight="9" refX="7" refY="3" orient="auto"><path d="M0,0 L7,3 L0,6 Z" fill="#64748b"/></marker><marker id="p13_10b" markerWidth="9" markerHeight="9" refX="0" refY="3" orient="auto"><path d="M7,0 L0,3 L7,6 Z" fill="#64748b"/></marker></defs>
<text x="380" y="20" text-anchor="middle" fill="#64748b" font-size="13">A safe bulk load</text>
<rect x="10" y="34" width="121" height="50" rx="8" fill="#f8fafc" stroke="#64748b"/>
<text x="70" y="54" text-anchor="middle" fill="#1e293b" font-weight="600">CSV file</text>
<text x="70" y="72" text-anchor="middle" fill="#475569" font-size="11">untrusted</text>
<line x1="134" y1="59" x2="162" y2="59" stroke="#64748b" marker-end="url(#p13_10)"/>
<rect x="165" y="34" width="121" height="50" rx="8" fill="#eff6ff" stroke="#2563eb"/>
<text x="225" y="54" text-anchor="middle" fill="#1e293b" font-weight="600">Staging</text>
<text x="225" y="72" text-anchor="middle" fill="#475569" font-size="11">COPY, text columns</text>
<line x1="289" y1="59" x2="317" y2="59" stroke="#64748b" marker-end="url(#p13_10)"/>
<rect x="320" y="34" width="121" height="50" rx="8" fill="#fff7ed" stroke="#d97706"/>
<text x="380" y="54" text-anchor="middle" fill="#1e293b" font-weight="600">Validate</text>
<text x="380" y="72" text-anchor="middle" fill="#475569" font-size="11">report bad rows</text>
<line x1="443" y1="59" x2="471" y2="59" stroke="#64748b" marker-end="url(#p13_10)"/>
<rect x="474" y="34" width="121" height="50" rx="8" fill="#ecfdf5" stroke="#059669"/>
<text x="535" y="54" text-anchor="middle" fill="#1e293b" font-weight="600">Insert</text>
<text x="535" y="72" text-anchor="middle" fill="#475569" font-size="11">into the real table</text>
<line x1="598" y1="59" x2="626" y2="59" stroke="#64748b" marker-end="url(#p13_10)"/>
<rect x="629" y="34" width="121" height="50" rx="8" fill="#ecfdf5" stroke="#059669"/>
<text x="690" y="54" text-anchor="middle" fill="#1e293b" font-weight="600">ANALYZE</text>
<text x="690" y="72" text-anchor="middle" fill="#475569" font-size="11">fresh statistics</text>
</svg>
```

`COPY` is faster for four reasons. The statement is parsed and planned once. Rows arrive as a continuous stream. They are written to pages in groups, with less WAL. And there is one commit, so one disk flush.

What remains is mostly **index and constraint work**. Each index gets an entry per row, and each foreign key is checked per row.

### Speed-ups, from most to least useful

| Step | When | Risk |
|---|---|---|
| Use `COPY` or multi-row inserts | Always | None |
| Load first, create indexes after | New or empty tables | Queries are slow until built |
| Add foreign keys after the load | New tables | Bad data appears late |
| `SET LOCAL synchronous_commit = off` | Many small transactions | A crash can lose the last few commits |
| Use an `UNLOGGED` table | Staging | Emptied after a crash |
| Raise `maintenance_work_mem` | Before building indexes | Memory use |
| Raise `max_wal_size` | Large loads | Longer crash recovery |

## 5. In Production

- **Split huge loads** into batches of 10,000 to 100,000 rows. That limits lock time, replica lag and the cost of a retry.
- **Never drop indexes on a live table** to speed up a load. Build a new table or partition and attach it ([chapter 21](topic.html?p=21-partitioning-operations)).
- **Run `ANALYZE` afterwards.** Until then the planner may think the table is still empty.
- **Run `VACUUM` too for read-mostly tables.** It sets the visibility map, so index-only scans work at once. `COPY ... WITH (FREEZE)` does it in one step if the table was created or truncated in the same transaction.
- **Watch progress** from another session in `pg_stat_progress_copy`.
- **Reset the sequence** if the file contains ids ([chapter 7](topic.html?p=07-data-types-and-identity)).
- **Don't trust exported CSV in spreadsheets.** A cell starting with `=` is run as a formula.

## 6. Common Mistakes

1. ⚠️ **"could not open file" or "must be superuser".** `COPY FROM 'file'` looks on the server. Fix: use `\copy`.
2. ⚠️ **Loading straight into the final table.** One bad line fails the load. Fix: use a staging table.
3. ⚠️ **Committing every row.** Each commit waits for the disk. Fix: batch them.
4. ⚠️ **Empty string and NULL mixed up.** In CSV, an unquoted empty field is NULL and `""` is an empty string. Fix: set the `NULL` option, or use `NULLIF(col, '')`.
5. ⚠️ **Wrong encoding.** You get "invalid byte sequence for encoding UTF8". Fix: add `ENCODING 'WIN1252'`, or whatever the file uses.
6. ⚠️ **Building `INSERT` files by joining strings.** They're slow and unsafe. Fix: use `COPY`.

## 7. Interview Questions

**Q: What is the fastest way to load ten million rows?**
A: `COPY` into a table without secondary indexes, then build the indexes and constraints, then `ANALYZE`. If the target is live, load a staging table or a new partition and move the data from there.

**Q: What is the difference between `COPY` and `\copy`?**
A: `COPY` with a file name works on the server's file system and needs special rights. `\copy` streams through psql from the client's file system, with ordinary rights on the table.

**Q: How do you handle bad rows?**
A: Load everything into a staging table with `text` columns, validate with `pg_input_is_valid` or patterns, report the rejects and insert the rest. On version 17, `ON_ERROR ignore` can skip rows with conversion errors.

**Q: Why is `COPY` faster than many `INSERT`s?**
A: One statement is parsed, the data streams without a round trip per row, pages and WAL are written in bulk, and there is a single commit.

**Q: What is an unlogged table, and when is it useful?**
A: A table whose changes skip the WAL. Writes are faster, but it's truncated after a crash and doesn't exist on replicas. It suits staging data you can load again.

**Q: Does `COPY` fire triggers and check constraints?**
A: Yes, both. It doesn't invoke rules. Triggers per row can make it slow.

**Q: (Senior) How do you load a large file daily into a live table without hurting users?**
A: Copy into an unlogged staging table, validate, then upsert in sorted batches with short transactions, watching replica lag and pausing when it grows. If each file covers one period, build it as a partition and attach it, which is nearly instant.

**Q: (Senior) After a bulk load, queries on the table became slow. Why?**
A: The statistics are stale, so the planner picks poor plans until `ANALYZE` runs. Also, pages aren't marked all-visible, so index-only scans still visit the table and the first readers set hint bits, which causes extra writes. `VACUUM (ANALYZE)` fixes both.

## 8. Practice

- [ ] Export a query to CSV, load it into a new table and check that NULLs survived.
- [ ] Load a file with three kinds of bad data and produce a reject report.
- [ ] Time a load of one million rows with indexes in place, and again with indexes built afterwards.
- [ ] Watch a large load in `pg_stat_progress_copy`.
- [ ] Write the same load in your language with the driver's COPY support.

## 9. Quick Revision

> [!TIP]
> **`\copy` = client file, `COPY` = server file or STDIN.** Pattern: CSV → **staging (text, unlogged)** → validate with `pg_input_is_valid` → `INSERT ... SELECT ... ON CONFLICT` → **`VACUUM (ANALYZE)`**. Build indexes after loading new tables. Batch big loads. Use `HEADER MATCH`. `ON_ERROR ignore` (17+) skips conversion errors only.

**References:** PostgreSQL 17 docs: "COPY", "Populating a Database", "COPY Progress Reporting"

---
*PostgreSQL Handbook — chapter 13.*
