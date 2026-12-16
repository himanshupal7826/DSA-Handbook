# 16 · Extensions: pgvector, PostGIS, FDW & More

> **In one line:** An extension adds types, functions and index methods to a database with one command. Check that your provider supports it and that it will survive your next upgrade.

---

## 1. Overview

Extensions are why PostgreSQL can be a map database, a vector store and a time-series database. They aren't scripts bolted on the side. Their types and operators work in ordinary queries, joins and transactions.

Some ship with PostgreSQL in the **contrib** package. Others are separate projects that must first be installed on the server, which managed services do for a fixed list.

| Extension | Adds | Ships with PostgreSQL |
|---|---|---|
| `pg_stat_statements` | Statistics per query ([chapter 29](topic.html?p=29-monitoring)) | Yes |
| `pg_trgm` | Fuzzy and substring search ([chapter 10](topic.html?p=10-full-text-and-trigram-search)) | Yes |
| `btree_gist` | Plain types in exclusion constraints ([chapter 8](topic.html?p=08-arrays-ranges-exclusion)) | Yes |
| `pgcrypto` | Hashing and encryption | Yes |
| `postgres_fdw` | Query another PostgreSQL server | Yes |
| `pgvector` | Vector similarity search | No |
| PostGIS | Maps, distances, shapes | No |
| `pg_cron` | Scheduled SQL jobs | No |
| `pg_partman` | Automatic partition management | No |
| TimescaleDB | Time-series tables and compression | No |
| Citus | Sharding across servers | No |
| `pg_repack` | Removes bloat online | No |

## 2. Core Concepts

- **Available, then installed.** The files must exist on the server. Then `CREATE EXTENSION` activates it in **one database**.
- **Preloading.** Some extensions need `shared_preload_libraries` and a restart before `CREATE EXTENSION` helps.
- **Trusted extension.** One that a role with `CREATE` on the database can install without superuser.
- **Foreign data wrapper (FDW).** An extension that shows outside data as local tables.
- **Embedding.** A list of numbers that represents the meaning of a text or image. Similar meanings have nearby vectors.
- **ANN index.** Approximate nearest neighbour. It's fast, but may miss some true neighbours.

## 3. Hands-On

### Find, install and update

```sql
SELECT name, default_version FROM pg_available_extensions
WHERE name IN ('pg_trgm', 'pgcrypto', 'postgres_fdw', 'vector') ORDER BY name;
CREATE EXTENSION IF NOT EXISTS pgcrypto;
SELECT extname, extversion FROM pg_extension ORDER BY extname;
```

Result:

```text
     name     | default_version
--------------+-----------------
 pg_trgm      | 1.6
 pgcrypto     | 1.3
 postgres_fdw | 1.1
 vector       | 1.0.0
(4 rows)

 extname  | extversion
----------+------------
 pgcrypto | 1.3
 plpgsql  | 1.0
(2 rows)
```

After a package update, the files are new but your database still uses the old version. Run `ALTER EXTENSION name UPDATE;` in each database.

### Hash a password

```sql
CREATE TABLE login (email text PRIMARY KEY, pw_hash text NOT NULL);
INSERT INTO login VALUES ('ana@x.io', crypt('correct horse', gen_salt('bf', 10)));
SELECT pw_hash = crypt('correct horse', pw_hash) AS right_password,
       pw_hash = crypt('wrong', pw_hash)         AS wrong_password
FROM login;
```

Result:

```text
 right_password | wrong_password
----------------+----------------
 t              | f
(1 row)
```

Hashing in the application is usually better. The plain password then never reaches the database, where it could end up in logs.

### Vector search with pgvector

The vectors here have three dimensions so you can read them. Real embeddings have hundreds or thousands, and come from a model.

```sql
CREATE EXTENSION vector;
CREATE TABLE chunk (
  id        bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  tenant_id int NOT NULL,
  content   text NOT NULL,
  embedding vector(3) NOT NULL
);
INSERT INTO chunk (tenant_id, content, embedding) VALUES
  (1, 'How to reset a password', '[0.9, 0.1, 0.0]'),
  (1, 'Change your login details', '[0.8, 0.2, 0.1]'),
  (1, 'Refund policy', '[0.0, 0.1, 0.9]');

SELECT content, round((embedding <=> '[0.85, 0.15, 0.05]')::numeric, 4) AS distance
FROM chunk WHERE tenant_id = 1
ORDER BY embedding <=> '[0.85, 0.15, 0.05]' LIMIT 2;
```

Result:

```text
          content          | distance
---------------------------+----------
 How to reset a password   |   0.0037
 Change your login details |   0.0044
(2 rows)
```

| Operator | Distance | Use |
|---|---|---|
| `<=>` | Cosine | Most text embeddings |
| `<->` | Euclidean (L2) | When vector length matters |
| `<#>` | Negative inner product | Normalized vectors, slightly faster |

Without an index, each query compares every row. The result is exact, and up to tens of thousands of rows that is often fast enough. For more, add an HNSW index whose operator class matches your operator:

```sql
CREATE INDEX chunk_embedding_idx ON chunk USING hnsw (embedding vector_cosine_ops)
  WITH (m = 16, ef_construction = 64);
SET hnsw.ef_search = 100;  -- higher: better recall, slower
```

| | HNSW | IVFFlat |
|---|---|---|
| Query speed for the same recall | Better | Good |
| Build time and memory | High | Low |
| Needs data before building | No | Yes, it learns clusters from the rows |

> [!WARNING]
> Filters are applied **after** the index returns its candidates. If only 1% of rows belong to a tenant, a search may return too few results. Since pgvector 0.8 you can set `hnsw.iterative_scan = strict_order` to keep scanning. Partial indexes or partitions per tenant also work.

### Query another PostgreSQL server

This example connects back to its own database, so you can run it on one server.

```sql
CREATE EXTENSION postgres_fdw;
CREATE TABLE visit (id int PRIMARY KEY, page text NOT NULL, ms int NOT NULL);
INSERT INTO visit SELECT n, 'page' || n % 10, n % 900 FROM generate_series(1, 5000) n;

CREATE SERVER reporting FOREIGN DATA WRAPPER postgres_fdw
  OPTIONS (host '/var/run/postgresql', dbname 'ch16');
CREATE USER MAPPING FOR CURRENT_USER SERVER reporting OPTIONS (user 'postgres');
CREATE SCHEMA remote;
IMPORT FOREIGN SCHEMA public LIMIT TO (visit) FROM SERVER reporting INTO remote;
```

Filters, and often aggregates, run on the remote server. `EXPLAIN VERBOSE` shows exactly what it receives:

```sql
EXPLAIN (VERBOSE, COSTS OFF)
SELECT page, avg(ms) FROM remote.visit WHERE ms > 500 GROUP BY page;
```

Result:

```text
                                     QUERY PLAN
------------------------------------------------------------------------------------
 Foreign Scan
   Output: page, (avg(ms))
   Relations: Aggregate on (remote.visit)
   Remote SQL: SELECT page, avg(ms) FROM public.visit WHERE ((ms > 500)) GROUP BY 1
(4 rows)
```

### Maps with PostGIS

```sql
CREATE EXTENSION postgis;
CREATE TABLE shop (id int PRIMARY KEY, name text, location geography(Point, 4326));
CREATE INDEX ON shop USING gist (location);

-- shops within 2 km, nearest first
SELECT name, ST_Distance(location, ST_MakePoint(13.405, 52.52)::geography) AS metres
FROM shop
WHERE ST_DWithin(location, ST_MakePoint(13.405, 52.52)::geography, 2000)
ORDER BY location <-> ST_MakePoint(13.405, 52.52)::geography;
```

Coordinates are **longitude first**, then latitude. Swapping them is the most common PostGIS bug.

### Scheduled jobs with pg_cron

```sql
SELECT cron.schedule('purge-sessions', '0 3 * * *',
  $$DELETE FROM session WHERE expires_at < now() - interval '7 days'$$);
SELECT jobname, status, return_message FROM cron.job_run_details ORDER BY start_time DESC LIMIT 5;
```

## 4. How It Works

```svg
<svg viewBox="0 0 760 98" width="100%" font-family="ui-sans-serif,system-ui,sans-serif" font-size="12.5" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Three steps to a working extension">
<defs><marker id="p16_8" markerWidth="9" markerHeight="9" refX="7" refY="3" orient="auto"><path d="M0,0 L7,3 L0,6 Z" fill="#64748b"/></marker><marker id="p16_8b" markerWidth="9" markerHeight="9" refX="0" refY="3" orient="auto"><path d="M7,0 L0,3 L7,6 Z" fill="#64748b"/></marker></defs>
<text x="380" y="20" text-anchor="middle" fill="#64748b" font-size="13">Three steps to a working extension</text>
<rect x="10" y="34" width="224" height="50" rx="8" fill="#eff6ff" stroke="#2563eb"/>
<text x="122" y="54" text-anchor="middle" fill="#1e293b" font-weight="600">1. Files on the server</text>
<text x="122" y="72" text-anchor="middle" fill="#475569" font-size="11">OS package or provider</text>
<line x1="237" y1="59" x2="265" y2="59" stroke="#64748b" marker-end="url(#p16_8)"/>
<rect x="268" y="34" width="224" height="50" rx="8" fill="#fff7ed" stroke="#d97706"/>
<text x="380" y="54" text-anchor="middle" fill="#1e293b" font-weight="600">2. Preload, if required</text>
<text x="380" y="72" text-anchor="middle" fill="#475569" font-size="11">config and restart</text>
<line x1="495" y1="59" x2="523" y2="59" stroke="#64748b" marker-end="url(#p16_8)"/>
<rect x="526" y="34" width="224" height="50" rx="8" fill="#ecfdf5" stroke="#059669"/>
<text x="638" y="54" text-anchor="middle" fill="#1e293b" font-weight="600">3. CREATE EXTENSION</text>
<text x="638" y="72" text-anchor="middle" fill="#475569" font-size="11">in each database</text>
</svg>
```

An extension is a control file, a SQL script and often a compiled library. `CREATE EXTENSION` runs the script and records every object it creates as belonging to the extension. That is why `DROP EXTENSION` removes them together, and `pg_dump` writes one `CREATE EXTENSION` line instead of hundreds of functions.

Compiled extensions run **inside the server process**. A bug in one can crash the whole server, so install only what you need from projects that are actively maintained.

## 5. In Production

- **Check support before you design.** Compare your provider's extension list with the versions you need. Moving away later is hard.
- **Plan upgrades.** `pg_upgrade` needs every extension built for the new major version. Some, like PostGIS and TimescaleDB, have their own upgrade order.
- **Build HNSW indexes with enough `maintenance_work_mem`.** If the graph doesn't fit in memory, the build becomes very slow.
- **Use `halfvec`** to store 2-byte floats and halve vector storage, usually with little loss of recall.
- **Measure recall.** Compare the top 10 from the index with an exact search (`SET enable_indexscan = off`) on real queries.
- **Treat foreign tables as network calls.** Joins between local and remote tables may pull whole tables across. For heavy use, copy the data with logical replication.
- **Combine keyword and vector search.** Merging both rankings usually beats either one alone.

## 6. Common Mistakes

1. ⚠️ **"extension is not available".** The files are missing on the server. Fix: install the OS package that matches your major version, or use an image that includes it.
2. ⚠️ **Creating it in the wrong database.** Fix: it's per database, so repeat it or put it in `template1`.
3. ⚠️ **Operator class doesn't match the operator.** A `vector_l2_ops` index is ignored for `<=>`. Fix: match them.
4. ⚠️ **`pg_stat_statements` errors although it's created.** It must also be in `shared_preload_libraries`, followed by a restart.
5. ⚠️ **Mixing embeddings from different models** in one column. The distances mean nothing. Fix: store the model name and re-embed when you switch.

## 7. Interview Questions

**Q: What is a PostgreSQL extension?**
A: A packaged set of SQL objects, often with compiled code, that adds features to a database. `CREATE EXTENSION` installs it as one unit, so it can be upgraded or dropped as a whole.

**Q: Why might `CREATE EXTENSION` fail?**
A: The files aren't installed on the server, the role lacks the privilege, or the extension needs preloading or another extension first.

**Q: What is pgvector used for?**
A: Storing embeddings and finding the nearest ones, for semantic search, recommendations and retrieval-augmented generation. The benefit is that vectors sit next to relational data, with the same transactions, joins and backups.

**Q: Compare HNSW and IVFFlat.**
A: HNSW builds a graph. It has better recall at the same speed and can be created on an empty table, but it builds slowly and uses more memory. IVFFlat groups vectors into clusters. It builds quickly, needs representative data first and loses quality as the data shifts.

**Q: What is a foreign data wrapper?**
A: An extension that exposes an external source as a local table. `postgres_fdw` connects to another PostgreSQL server and pushes filters, joins and some aggregates to it.

**Q: How do extensions affect upgrades?**
A: Each one must exist for the new major version before `pg_upgrade` can run. I list them early, check compatibility and then run `ALTER EXTENSION UPDATE` in every database afterwards.

**Q: (Senior) A filtered vector search returns 3 results when 10 were requested. Why?**
A: The ANN index returned its candidates and the filter removed most of them. I can raise `ef_search`, turn on iterative scans, use a partial index or partition on the filter column, or, for very selective filters, let an ordinary index find the rows and compute exact distances.

**Q: (Senior) When would you use a dedicated vector database instead of pgvector?**
A: With hundreds of millions of vectors, very high query rates or memory needs that would disturb the main database. Below that, one system with transactions and joins is simpler. A separate PostgreSQL instance for vectors is a sensible step in between.

## 8. Practice

- [ ] List the extensions available on your server, and install two that you can use today.
- [ ] Store 10,000 random vectors, then compare exact and HNSW results for recall and speed.
- [ ] Connect two databases with `postgres_fdw` and read the remote SQL in `EXPLAIN VERBOSE`.
- [ ] Find all functions that belong to one extension with `\dx+`.
- [ ] Write an upgrade checklist for the extensions you use.

## 9. Quick Revision

> [!TIP]
> Extension = **files on server → (preload + restart) → `CREATE EXTENSION` per database**. After updates: `ALTER EXTENSION ... UPDATE`. **pgvector**: `<=>` cosine, HNSW index with the matching operator class, filters applied after the index. **PostGIS**: longitude first. **postgres_fdw**: remote tables, check `EXPLAIN VERBOSE`. Verify provider support and upgrade path first.

**References:** PostgreSQL 17 docs: "Packaging Related Objects into an Extension", "postgres_fdw", "pgcrypto"; pgvector README; PostGIS manual

---
*PostgreSQL Handbook — chapter 16.*
