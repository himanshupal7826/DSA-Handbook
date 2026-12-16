# 09 · JSONB in Depth

> **In one line:** jsonb stores parsed, indexable documents next to your relational columns, and it's best for data whose shape truly varies.

---

## 1. Overview

`jsonb` lets a row carry a nested document: product attributes that differ by category, a webhook payload, user preferences. You can query inside it, index it and update parts of it, all in the same transaction as your normal columns.

It's easy to overuse. A field that you filter on, join on or must always have belongs in a real column. The [SQL Handbook](../sql/topic.html?p=24-json-semistructured) compares JSON across databases. This chapter goes deep on PostgreSQL.

## 2. Core Concepts

- **`json`** keeps the original text, including spaces, key order and duplicate keys. It is parsed again at every read.
- **`jsonb`** stores a parsed binary form. It drops duplicate keys and key order, and supports indexing. Use it unless you must keep the exact text.
- **`->`** returns JSON, and **`->>`** returns text. `#>` and `#>>` do the same for a path.
- **Containment `@>`** asks whether a document includes another. It's the main indexable test.
- **SQL/JSON path.** A small query language for conditions inside documents, used with `@?`, `@@` and the `jsonb_path_*` functions.
- **GIN index.** Indexes the keys and values inside every document.
- **JSON null and SQL NULL** are different. `'{"a":null}'::jsonb -> 'a'` is JSON `null`, while a missing key gives SQL `NULL`.

## 3. Hands-On

### Read values

```sql
CREATE TABLE product (
  id    bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  name  text NOT NULL,
  attrs jsonb NOT NULL DEFAULT '{}' CHECK (jsonb_typeof(attrs) = 'object')
);
INSERT INTO product (name, attrs) VALUES
  ('Laptop', '{"brand":"Acme","ram_gb":16,"ports":["usb-c","hdmi"],"cpu":{"cores":8}}'),
  ('Shirt',  '{"brand":"Wool&Co","size":"M","colors":["red","navy"]}'),
  ('Phone',  '{"brand":"Acme","ram_gb":8,"ports":["usb-c"],"cpu":{"cores":6}}');
```

Cast text to a proper type before comparing numbers. As text, `'8'` sorts after `'16'`.

```sql
SELECT name,
       attrs->>'brand'                 AS brand,
       (attrs->>'ram_gb')::int         AS ram,
       attrs #>> '{cpu,cores}'         AS cores,
       attrs['ports'][0]               AS first_port
FROM product ORDER BY id;
```

Result:

```text
  name  |  brand  | ram | cores | first_port
--------+---------+-----+-------+------------
 Laptop | Acme    |  16 | 8     | "usb-c"
 Shirt  | Wool&Co |     |       |
 Phone  | Acme    |   8 | 6     | "usb-c"
(3 rows)
```

The subscript style `attrs['ports'][0]` also works for writing. JSON arrays count from 0, unlike PostgreSQL arrays.

### Filter

```sql
SELECT name FROM product WHERE attrs @> '{"brand":"Acme","ports":["hdmi"]}';
SELECT name FROM product WHERE attrs ? 'size';
SELECT name FROM product WHERE attrs @? '$ ? (@.ram_gb >= 10)';
```

Result:

```text
  name
--------
 Laptop
(1 row)

 name
-------
 Shirt
(1 row)

  name
--------
 Laptop
(1 row)
```

- `@>` matches by key and value, at any depth you spell out.
- `?` tests for a top-level key. `?|` means any of these keys, and `?&` means all of them.
- `@?` runs a path expression and can compare ranges, which `@>` can't.

### Update part of a document

```sql
UPDATE product SET attrs = attrs || '{"ram_gb":32,"refurbished":true}' WHERE name = 'Laptop' RETURNING attrs;
UPDATE product SET attrs = jsonb_set(attrs, '{cpu,cores}', '12')       WHERE name = 'Laptop' RETURNING attrs->'cpu' AS cpu;
UPDATE product SET attrs = attrs - 'refurbished'                       WHERE name = 'Laptop' RETURNING attrs ? 'refurbished' AS still_there;
```

Result:

```text
                                                 attrs
-------------------------------------------------------------------------------------------------------
 {"cpu": {"cores": 8}, "brand": "Acme", "ports": ["usb-c", "hdmi"], "ram_gb": 32, "refurbished": true}
(1 row)

      cpu
---------------
 {"cores": 12}
(1 row)

 still_there
-------------
 f
(1 row)
```

`||` merges only the **top level**. Merging `{"cpu":{"ghz":3}}` would replace the whole `cpu` object, so use `jsonb_set` for nested keys.

Inside these expressions, changes are safe under concurrency: the row is locked and re-read. Reading the document in your app, editing it and writing it all back can lose another user's change.

### Expand and build documents

```sql
SELECT p.name, port
FROM product p, jsonb_array_elements_text(p.attrs->'ports') AS port
ORDER BY p.id, port;
```

Result:

```text
  name  | port
--------+-------
 Laptop | hdmi
 Laptop | usb-c
 Phone  | usb-c
(3 rows)
```

Build nested JSON for an API in one query, with no loop in the application:

```sql
SELECT jsonb_pretty(jsonb_agg(jsonb_build_object('name', name, 'brand', attrs->'brand') ORDER BY id))
FROM product WHERE attrs @> '{"brand":"Acme"}';
```

Result:

```text
       jsonb_pretty
---------------------------
 [                        +
     {                    +
         "name": "Laptop",+
         "brand": "Acme"  +
     },                   +
     {                    +
         "name": "Phone", +
         "brand": "Acme"  +
     }                    +
 ]
(1 row)
```

### JSON_TABLE: a document as rows

Version 17 added the standard `JSON_TABLE`, which maps a payload to typed columns. It suits webhook payloads well.

```sql
SELECT jt.*
FROM (SELECT '{"order":7,"lines":[{"sku":"A1","qty":2},{"sku":"B2"}]}'::jsonb AS payload) p,
JSON_TABLE(p.payload, '$' COLUMNS (
  order_id int PATH '$.order',
  NESTED PATH '$.lines[*]' COLUMNS (
    line_no FOR ORDINALITY,
    sku     text PATH '$.sku',
    qty     int  PATH '$.qty' DEFAULT 1 ON EMPTY
  )
)) AS jt;
```

Result:

```text
 order_id | line_no | sku | qty
----------+---------+-----+-----
        7 |       1 | A1  |   2
        7 |       2 | B2  |   1
(2 rows)
```

### Index it

Load enough rows to make an index worthwhile, then compare.

```sql
INSERT INTO product (name, attrs)
SELECT 'Item ' || n, jsonb_build_object('brand', 'B' || (n % 5000), 'ram_gb', n % 64, 'sku', n)
FROM generate_series(1, 200000) n;
CREATE INDEX product_attrs_idx ON product USING gin (attrs jsonb_path_ops);
CREATE INDEX product_sku_idx   ON product ((attrs->>'sku'));
ANALYZE product;
```

The GIN index serves containment:

```sql
EXPLAIN (ANALYZE, COSTS OFF, TIMING OFF, SUMMARY OFF)
SELECT id FROM product WHERE attrs @> '{"brand":"B77"}';
```

Result:

```text
                              QUERY PLAN
-----------------------------------------------------------------------
 Bitmap Heap Scan on product (actual rows=40 loops=1)
   Recheck Cond: (attrs @> '{"brand": "B77"}'::jsonb)
   Heap Blocks: exact=40
   ->  Bitmap Index Scan on product_attrs_idx (actual rows=40 loops=1)
         Index Cond: (attrs @> '{"brand": "B77"}'::jsonb)
(5 rows)
```

The expression index is an ordinary B-tree on one extracted key. The query must use the same expression.

```sql
EXPLAIN (ANALYZE, COSTS OFF, TIMING OFF, SUMMARY OFF)
SELECT id FROM product WHERE attrs->>'sku' = '4242';
```

Result:

```text
                             QUERY PLAN
---------------------------------------------------------------------
 Index Scan using product_sku_idx on product (actual rows=1 loops=1)
   Index Cond: ((attrs ->> 'sku'::text) = '4242'::text)
(2 rows)
```

Compare the index sizes with the default operator class.

```sql
CREATE INDEX product_attrs_full_idx ON product USING gin (attrs);
SELECT relname, pg_size_pretty(pg_relation_size(oid)) AS size
FROM pg_class WHERE relname IN ('product_attrs_idx','product_attrs_full_idx','product_sku_idx') ORDER BY 1;
```

Result:

```text
        relname         |  size
------------------------+---------
 product_attrs_full_idx | 13 MB
 product_attrs_idx      | 13 MB
 product_sku_idx        | 4408 kB
(3 rows)
```

Here the two GIN indexes are about the same size, because the unique `sku` in every document dominates both. The saving from `jsonb_path_ops` depends on your documents, so measure it on real data.

## 4. How It Works

```svg
<svg viewBox="0 0 760 192" width="100%" font-family="ui-sans-serif,system-ui,sans-serif" font-size="12.5" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Choosing an index for a jsonb column">
<defs><marker id="p09_11" markerWidth="9" markerHeight="9" refX="7" refY="3" orient="auto"><path d="M0,0 L7,3 L0,6 Z" fill="#64748b"/></marker><marker id="p09_11b" markerWidth="9" markerHeight="9" refX="0" refY="3" orient="auto"><path d="M7,0 L0,3 L7,6 Z" fill="#64748b"/></marker></defs>
<text x="380" y="20" text-anchor="middle" fill="#64748b" font-size="13">Choosing an index for a jsonb column</text>
<rect x="10" y="34" width="174" height="50" rx="8" fill="#f8fafc" stroke="#64748b"/>
<text x="97" y="63" text-anchor="middle" fill="#1e293b" font-weight="600">What do you filter on?</text>
<rect x="198" y="34" width="174" height="50" rx="8" fill="#f8fafc" stroke="#64748b"/>
<text x="286" y="54" text-anchor="middle" fill="#1e293b" font-weight="600">One known key,</text>
<text x="286" y="72" text-anchor="middle" fill="#475569" font-size="11">any operator</text>
<rect x="387" y="34" width="174" height="50" rx="8" fill="#f8fafc" stroke="#64748b"/>
<text x="474" y="54" text-anchor="middle" fill="#1e293b" font-weight="600">Any keys,</text>
<text x="474" y="72" text-anchor="middle" fill="#475569" font-size="11">by containment</text>
<rect x="576" y="34" width="174" height="50" rx="8" fill="#f8fafc" stroke="#64748b"/>
<text x="663" y="54" text-anchor="middle" fill="#1e293b" font-weight="600">Key existence</text>
<text x="663" y="72" text-anchor="middle" fill="#475569" font-size="11">with ? operators</text>
<line x1="380" y1="98" x2="380" y2="122" stroke="#64748b" marker-end="url(#p09_11)"/>
<rect x="10" y="128" width="174" height="50" rx="8" fill="#eff6ff" stroke="#2563eb"/>
<text x="97" y="157" text-anchor="middle" fill="#1e293b" font-weight="600">Then create</text>
<rect x="198" y="128" width="174" height="50" rx="8" fill="#ecfdf5" stroke="#059669"/>
<text x="286" y="148" text-anchor="middle" fill="#1e293b" font-weight="600">B-tree on</text>
<text x="286" y="166" text-anchor="middle" fill="#475569" font-size="11">((attrs-&gt;&gt;&#x27;sku&#x27;))</text>
<rect x="387" y="128" width="174" height="50" rx="8" fill="#ecfdf5" stroke="#059669"/>
<text x="474" y="148" text-anchor="middle" fill="#1e293b" font-weight="600">GIN with</text>
<text x="474" y="166" text-anchor="middle" fill="#475569" font-size="11">jsonb_path_ops</text>
<rect x="576" y="128" width="174" height="50" rx="8" fill="#ecfdf5" stroke="#059669"/>
<text x="663" y="148" text-anchor="middle" fill="#1e293b" font-weight="600">GIN with</text>
<text x="663" y="166" text-anchor="middle" fill="#475569" font-size="11">default jsonb_ops</text>
</svg>
```

- **`jsonb_ops`** (the default) indexes each key and value separately. It supports `@>`, `?`, `?|`, `?&` and paths.
- **`jsonb_path_ops`** indexes a hash of each full path with its value. It's often smaller, and more selective for `@>` and paths, but doesn't support the `?` operators.
- **Neither helps** `attrs->>'brand' = 'Acme'`. That needs a B-tree on the expression, or a rewrite to `@>`.

Documents larger than about 2 kB are compressed and may move to a side table called TOAST ([chapter 22](topic.html?p=22-processes-and-storage)). Reading one key then loads the whole document, and changing one key writes a whole new version of it. That is why a 200 kB document with a frequently changing counter is a bad design.

### Column or document?

| Put it in a column | Put it in jsonb |
|---|---|
| Every row has it | Only some rows have it |
| You join, sort or aggregate on it | You mostly store and return it |
| It needs a foreign key or strict type | Its shape comes from outside |
| It changes often | It is written once |

## 5. In Production

- **Promote hot keys.** A generated column gives a typed, indexable value without touching the writers: `ADD COLUMN brand text GENERATED ALWAYS AS (attrs->>'brand') STORED`. On version 17 this rewrites the table, so plan it.
- **Validate the shape.** At least check `jsonb_typeof(attrs) = 'object'`, and use `CHECK` constraints for required keys. Validate fully in the application.
- **Estimates can be poor.** The planner keeps limited statistics about values inside documents. An expression index also gives you statistics on that expression.
- **GIN indexes slow down writes.** The pending list (`fastupdate`) delays the work and is merged during vacuum, which can cause latency spikes.
- **Keep documents small.** Aim for a few kilobytes and move large payloads to their own table or object storage.

## 6. Common Mistakes

1. ⚠️ **Comparing numbers as text.** `attrs->>'ram_gb' > '8'` compares strings. Fix: cast, or use a path expression.
2. ⚠️ **Expecting GIN to speed up `->>`.** Fix: use `@>`, or an expression index.
3. ⚠️ **`||` on nested objects.** It replaces them. Fix: use `jsonb_set`.
4. ⚠️ **`jsonb_set` with a NULL value.** The whole column becomes NULL, because the function is strict. Fix: wrap it with `COALESCE` or use `jsonb_set_lax`.
5. ⚠️ **One big `data jsonb` column for everything.** You lose types, constraints and good estimates. Fix: use columns for the stable part.
6. ⚠️ **Casting a missing or malformed key.** `''::int` raises an error. Fix: use `NULLIF`, or a path that handles types.

## 7. Interview Questions

**Q: What is the difference between `json` and `jsonb`?**
A: `json` stores the original text and parses it on every access. `jsonb` stores a parsed binary format, which is slightly slower to write but much faster to query, and it can be indexed. It doesn't preserve key order or duplicates.

**Q: What is the difference between `->` and `->>`?**
A: `->` returns `jsonb`, so you can keep navigating. `->>` returns `text`, which you compare or cast.

**Q: How do you index JSONB?**
A: For flexible containment queries, a GIN index, usually with `jsonb_path_ops`. For one known key, a B-tree on the extracted expression, which also supports ranges and sorting.

**Q: When should a JSON field become a column?**
A: When most rows have it and you filter, join or sort on it, or need a constraint or foreign key. Columns give types, statistics and smaller storage.

**Q: How do you update a single key safely?**
A: With `jsonb_set` or `||` inside an `UPDATE`, so the change applies to the current row version under its lock. Reading and rewriting the document from the application risks lost updates.

**Q: Why might a GIN index not be used for `attrs->>'brand' = 'Acme'`?**
A: The GIN operator classes support `@>`, existence and path operators, not equality on extracted text. Rewrite it as `attrs @> '{"brand":"Acme"}'`, or add an expression index.

**Q: (Senior) What performance problems appear with large JSONB documents?**
A: Above roughly 2 kB they are stored in TOAST, so touching one key reads and decompresses the whole value. Updating one key writes a full new copy, plus WAL and index work, and that causes bloat. I'd split out hot or large parts and promote filtered keys to columns.

**Q: (Senior) Is JSONB a replacement for a document database?**
A: Often, yes: you get documents with transactions, joins and constraints in one system. A dedicated document store still makes sense when you need built-in sharding of huge document collections, or when documents get constant small updates. I'd start with PostgreSQL and measure.

## 8. Practice

- [ ] Find products with at least 10 GB of RAM in three ways: a cast, a path expression and a generated column.
- [ ] Build both GIN variants on 200,000 rows and compare size and speed for one `@>` query.
- [ ] Load a webhook payload into relational tables with `JSON_TABLE`.
- [ ] Show that `||` overwrites a nested object, then fix it.
- [ ] Return an order with its lines as one JSON document from a single query.

## 9. Quick Revision

> [!TIP]
> Use **`jsonb`**. `->` JSON, `->>` text, `#>>` path. Filter with **`@>`** + GIN (`jsonb_path_ops`: often smaller, no `?`). One key: B-tree on `((attrs->>'k'))`. Update with `jsonb_set`; `||` merges the top level only. `JSON_TABLE` (17+) turns documents into rows. Stable, filtered fields belong in columns.

**References:** PostgreSQL 17 docs: "JSON Types", "JSON Functions and Operators", "GIN Indexes"

---
*PostgreSQL Handbook — chapter 09.*
