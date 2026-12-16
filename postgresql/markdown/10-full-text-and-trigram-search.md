# 10 · Full-Text Search & pg_trgm

> **In one line:** tsvector finds words in any grammatical form and ranks the results, and pg_trgm finds misspelled and partial text.

---

## 1. Overview

`LIKE '%term%'` is slow on large tables and can't rank, stem or handle typos. PostgreSQL has two better tools:

- **Full-text search** understands *words*. A search for "indexes" also finds "indexing", common words are ignored and results can be ranked.
- **Trigram search** (`pg_trgm`) understands *letters*. It finds "postgers" when you meant "postgres" and makes `ILIKE '%gres%'` fast.

Many applications need nothing more, which saves running and syncing a separate search cluster.

## 2. Core Concepts

- **`tsvector`.** A document reduced to sorted, normalized words (**lexemes**) with their positions.
- **`tsquery`.** A search expression made of lexemes with `&` (and), `|` (or), `!` (not) and `<->` (followed by).
- **`@@`.** The match operator between the two.
- **Configuration.** The language rules for splitting, stemming and stop words, such as `english` or `simple`.
- **`websearch_to_tsquery`.** Parses the syntax users already know: quotes, `or` and a minus sign. It never raises a syntax error.
- **Weights A to D.** Mark important parts, such as the title, so they rank higher.
- **Trigram.** A group of three characters. Similarity is the share of trigrams two strings have in common.

## 3. Hands-On

### See what the parser does

```sql
SELECT to_tsvector('english', 'The quick databases were indexing quickly');
SELECT websearch_to_tsquery('english', '"database index" or vacuum -oracle');
```

Result:

```text
            to_tsvector
-----------------------------------
 'databas':3 'index':5 'quick':2,6
(1 row)

            websearch_to_tsquery
---------------------------------------------
 'databas' <-> 'index' | 'vacuum' & !'oracl'
(1 row)
```

Stop words such as "the" are gone, and "databases" became `databas`. The stem doesn't need to be a real word, because both sides get the same treatment.

### A searchable table

A generated column keeps the search data in sync with no trigger. Always name the language configuration: the one-argument form depends on a setting and isn't allowed here.

```sql
CREATE TABLE doc (
  id     bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  title  text NOT NULL,
  body   text NOT NULL,
  search tsvector GENERATED ALWAYS AS (
    setweight(to_tsvector('english', title), 'A') ||
    setweight(to_tsvector('english', body),  'B')
  ) STORED
);
CREATE INDEX doc_search_idx ON doc USING gin (search);
INSERT INTO doc (title, body) VALUES
  ('Indexing strategies', 'How to choose a B-tree or GIN index for a busy database.'),
  ('Vacuum explained',    'Why dead rows appear and how an index can bloat.'),
  ('Connection pools',    'Reuse database connections with PgBouncer.');
```

Search, rank and highlight:

```sql
SELECT title,
       round(ts_rank(search, q)::numeric, 3) AS rank,
       ts_headline('english', body, q, 'StartSel=[, StopSel=]') AS snippet
FROM doc, websearch_to_tsquery('english', 'indexes') AS q
WHERE search @@ q
ORDER BY rank DESC;
```

Result:

```text
        title        | rank  |                          snippet
---------------------+-------+------------------------------------------------------------
 Indexing strategies | 0.669 | How to choose a B-tree or GIN [index] for a busy database.
 Vacuum explained    | 0.243 | Why dead rows appear and how an [index] can bloat.
(2 rows)
```

The match in the title wins because it has weight A.

### Phrases and prefixes

```sql
SELECT title FROM doc WHERE search @@ phraseto_tsquery('english', 'dead rows');
SELECT title FROM doc WHERE search @@ to_tsquery('english', 'connect:*');
```

Result:

```text
      title
------------------
 Vacuum explained
(1 row)

      title
------------------
 Connection pools
(1 row)
```

`:*` matches the start of a word, which is handy for search-as-you-type. `to_tsquery` raises an error on malformed input, so never pass raw user text to it.

### Typos and partial matches

```sql
CREATE EXTENSION pg_trgm;
SELECT show_trgm('cat');
SELECT round(similarity('postgres', 'postgers')::numeric, 2) AS whole,
       round(word_similarity('postgers', 'learning postgres quickly')::numeric, 2) AS inside;
```

Result:

```text
        show_trgm
-------------------------
 {"  c"," ca","at ",cat}
(1 row)

 whole | inside
-------+--------
  0.38 |   0.56
(1 row)
```

Make a larger table to see the index at work.

```sql
CREATE TABLE person (id int PRIMARY KEY, name text NOT NULL);
INSERT INTO person SELECT n, (ARRAY['Ana','Ben','Cleo','Dmitri','Elena'])[1 + n % 5] || ' ' ||
  (ARRAY['Schmidt','Schneider','Kowalski','Petrov','Garcia','Nakamura'])[1 + n % 6] || ' ' || n
FROM generate_series(1, 100000) n;
INSERT INTO person VALUES (100001, 'Zoe Schwarzenberg');
CREATE INDEX person_name_trgm ON person USING gin (name gin_trgm_ops);
ANALYZE person;
```

An `ILIKE` with a leading wildcard can now use an index:

```sql
EXPLAIN (ANALYZE, COSTS OFF, TIMING OFF, SUMMARY OFF)
SELECT * FROM person WHERE name ILIKE '%warzen%';
```

Result:

```text
                             QUERY PLAN
---------------------------------------------------------------------
 Bitmap Heap Scan on person (actual rows=1 loops=1)
   Recheck Cond: (name ~~* '%warzen%'::text)
   Heap Blocks: exact=1
   ->  Bitmap Index Scan on person_name_trgm (actual rows=1 loops=1)
         Index Cond: (name ~~* '%warzen%'::text)
(5 rows)
```

For typos, filter with the `%` similarity operator and sort by distance. The default threshold is 0.3.

```sql
SELECT name, round(similarity(name, 'Zoe Schwartzenburg')::numeric, 2) AS score
FROM person WHERE name % 'Zoe Schwartzenburg'
ORDER BY name <-> 'Zoe Schwartzenburg' LIMIT 3;
```

Result:

```text
       name        | score
-------------------+-------
 Zoe Schwarzenberg |  0.54
(1 row)
```

## 4. How It Works

```svg
<svg viewBox="0 0 760 192" width="100%" font-family="ui-sans-serif,system-ui,sans-serif" font-size="12.5" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="From text to a ranked result">
<defs><marker id="p10_8" markerWidth="9" markerHeight="9" refX="7" refY="3" orient="auto"><path d="M0,0 L7,3 L0,6 Z" fill="#64748b"/></marker><marker id="p10_8b" markerWidth="9" markerHeight="9" refX="0" refY="3" orient="auto"><path d="M7,0 L0,3 L7,6 Z" fill="#64748b"/></marker></defs>
<text x="380" y="20" text-anchor="middle" fill="#64748b" font-size="13">From text to a ranked result</text>
<rect x="10" y="34" width="160" height="50" rx="8" fill="#f8fafc" stroke="#64748b"/>
<text x="90" y="54" text-anchor="middle" fill="#1e293b" font-weight="600">Text</text>
<text x="90" y="72" text-anchor="middle" fill="#475569" font-size="11">Databases were indexed</text>
<line x1="172" y1="59" x2="200" y2="59" stroke="#64748b" marker-end="url(#p10_8)"/>
<rect x="204" y="34" width="160" height="50" rx="8" fill="#eff6ff" stroke="#2563eb"/>
<text x="283" y="54" text-anchor="middle" fill="#1e293b" font-weight="600">Parse and stem</text>
<text x="283" y="72" text-anchor="middle" fill="#475569" font-size="11">english config</text>
<line x1="366" y1="59" x2="394" y2="59" stroke="#64748b" marker-end="url(#p10_8)"/>
<rect x="397" y="34" width="160" height="50" rx="8" fill="#eff6ff" stroke="#2563eb"/>
<text x="477" y="54" text-anchor="middle" fill="#1e293b" font-weight="600">tsvector</text>
<text x="477" y="72" text-anchor="middle" fill="#475569" font-size="11">databas:1 index:3</text>
<line x1="560" y1="59" x2="588" y2="59" stroke="#64748b" marker-end="url(#p10_8)"/>
<rect x="590" y="34" width="160" height="50" rx="8" fill="#ecfdf5" stroke="#059669"/>
<text x="670" y="54" text-anchor="middle" fill="#1e293b" font-weight="600">GIN index</text>
<text x="670" y="72" text-anchor="middle" fill="#475569" font-size="11">lexeme to row list</text>
<line x1="380" y1="98" x2="380" y2="122" stroke="#64748b" marker-end="url(#p10_8)"/>
<text x="390" y="114" fill="#64748b">at search time</text>
<rect x="10" y="128" width="160" height="50" rx="8" fill="#f8fafc" stroke="#64748b"/>
<text x="90" y="148" text-anchor="middle" fill="#1e293b" font-weight="600">User input</text>
<text x="90" y="166" text-anchor="middle" fill="#475569" font-size="11">database indexes</text>
<line x1="172" y1="153" x2="200" y2="153" stroke="#64748b" marker-end="url(#p10_8)"/>
<rect x="204" y="128" width="160" height="50" rx="8" fill="#eff6ff" stroke="#2563eb"/>
<text x="283" y="148" text-anchor="middle" fill="#1e293b" font-weight="600">websearch_to_tsquery</text>
<text x="283" y="166" text-anchor="middle" fill="#475569" font-size="11">databas AND index</text>
<line x1="366" y1="153" x2="394" y2="153" stroke="#64748b" marker-end="url(#p10_8)"/>
<rect x="397" y="128" width="160" height="50" rx="8" fill="#fff7ed" stroke="#d97706"/>
<text x="477" y="148" text-anchor="middle" fill="#1e293b" font-weight="600">Match with GIN</text>
<text x="477" y="166" text-anchor="middle" fill="#475569" font-size="11">then read rows</text>
<line x1="560" y1="153" x2="588" y2="153" stroke="#64748b" marker-end="url(#p10_8)"/>
<rect x="590" y="128" width="160" height="50" rx="8" fill="#ecfdf5" stroke="#059669"/>
<text x="670" y="148" text-anchor="middle" fill="#1e293b" font-weight="600">ts_rank, sort,</text>
<text x="670" y="166" text-anchor="middle" fill="#475569" font-size="11">headline top rows</text>
</svg>
```

A GIN index is like the index at the back of a book: for each lexeme it lists the rows that contain it. An AND query intersects the lists. That part is fast.

**Ranking isn't indexed.** `ts_rank` reads the `tsvector` of every matching row. A search that matches 500,000 rows is slow even with a perfect index. `ts_headline` is more expensive still, because it parses the original text again.

### Which tool for which search?

| Need | Tool |
|---|---|
| Words in articles, with ranking | `tsvector` + GIN |
| `ILIKE '%part%'` on names or codes | `pg_trgm` + GIN |
| Spelling mistakes, "did you mean" | `pg_trgm` similarity |
| Nearest match sorted by distance | `pg_trgm` + GiST, which supports `ORDER BY <->` |
| Meaning rather than words | Embeddings with pgvector ([chapter 16](topic.html?p=16-extensions)) |
| Facets, heavy relevance tuning, huge scale | A dedicated search engine |

## 5. In Production

- **Highlight after limiting.** Select the top 20 in a subquery and call `ts_headline` outside it.
- **Cap broad searches.** Combine the search with a tenant, category or date filter, so fewer rows need ranking.
- **`ts_headline` output isn't safe HTML.** Escape it or sanitize it before rendering.
- **Accents.** Add the `unaccent` extension to a custom configuration so "café" matches "cafe".
- **Several languages.** Store the language per row as a `regconfig` column and use it in the generated expression.
- **Trigram needs three characters.** A two-letter pattern has no full trigram, so the index can't help. Require at least three in the UI.
- **GIN indexes make writes slower.** For a table with heavy updates, measure the effect first.

## 6. Common Mistakes

1. ⚠️ **`to_tsquery` with user input.** "foo bar" is a syntax error. Fix: use `websearch_to_tsquery`.
2. ⚠️ **Different configurations on each side.** A `simple` query doesn't match an `english` vector. Fix: name the same one in both.
3. ⚠️ **Calling `to_tsvector` per row at query time.** Without a matching expression index, it parses every row. Fix: store it in a generated column.
4. ⚠️ **Full-text search for product codes.** The parser splits `AB-12/7` in unexpected ways. Fix: use trigram search or plain equality.
5. ⚠️ **Testing on 100 rows.** Ranking cost appears only with many matches. Fix: test with realistic data and common words.

## 7. Interview Questions

**Q: How does full-text search differ from `LIKE`?**
A: It matches normalized words rather than character sequences, so it handles word forms and stop words, can rank results and uses a GIN index. `LIKE '%x%'` can't use a B-tree and has no idea of relevance.

**Q: What are `tsvector` and `tsquery`?**
A: A `tsvector` is the processed document: sorted lexemes with positions and weights. A `tsquery` is the processed search expression. `@@` tests whether one matches the other.

**Q: How do you make `ILIKE '%abc%'` fast?**
A: Create a GIN index with `gin_trgm_ops` from `pg_trgm`. The pattern is split into trigrams, the index finds candidate rows and the condition is rechecked.

**Q: How do you keep the search column up to date?**
A: A stored generated column is simplest if everything comes from the same row. If the text spans several tables, use triggers or update it in a background job.

**Q: How do you handle typos?**
A: Use trigram similarity, either directly on short fields such as names or as a fallback when full-text search finds nothing.

**Q: Why use `websearch_to_tsquery`?**
A: It accepts natural input with quotes, `or` and minus, and never raises an error on odd input, so it's safe for a search box.

**Q: (Senior) A search for a common word takes seconds although a GIN index is used. Why?**
A: The index finds matches quickly, but ranking must fetch and score every matching row, possibly from TOAST. I'd add more filters, cap the candidates before ranking, sort by recency instead, or use an extension such as RUM that keeps ranking data in the index.

**Q: (Senior) When would you move search out of PostgreSQL?**
A: When you need facets over millions of matches, language analysis or relevance tuning beyond what it offers, or when search load hurts transactions. The cost is keeping a second system in sync, so I'd feed it from change data capture or an outbox and accept slightly stale results.

## 8. Practice

- [ ] Build a search over 10,000 articles with weighted titles, ranking and highlights.
- [ ] Run the same search with the `simple` and `english` configurations and explain the difference.
- [ ] Speed up an `ILIKE '%...%'` query with a trigram index and compare the plans.
- [ ] Add "did you mean" suggestions using `similarity`.
- [ ] Rewrite a slow query so `ts_headline` runs only on the top ten rows.

## 9. Quick Revision

> [!TIP]
> Words → **`tsvector` + GIN + `websearch_to_tsquery`**. Letters and typos → **`pg_trgm`** (`gin_trgm_ops`, `%`, `<->`). Keep `tsvector` in a **generated column** with an explicit config. Weight titles with `setweight`. The index finds matches, but ranking reads **every** match. Run `ts_headline` only on the final rows.

**References:** PostgreSQL 17 docs: "Full Text Search", "pg_trgm", "unaccent"

---
*PostgreSQL Handbook — chapter 10.*
