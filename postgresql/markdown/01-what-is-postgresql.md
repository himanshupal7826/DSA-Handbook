# 01 · What PostgreSQL Is & How It Differs

> **In one line:** PostgreSQL is a free, open-source relational database that pairs standard SQL with rich types, extensions and strong correctness guarantees.

---

## 1. Overview

PostgreSQL (or "Postgres") is a **relational database server**. You connect over the network, send SQL, and it stores and returns data safely even when hundreds of clients work at once or the power fails.

The project grew out of POSTGRES, a research system started at UC Berkeley in 1986. SQL support arrived in the mid-1990s, and a worldwide community has maintained it since. No single company owns it, and its permissive licence lets anyone use, modify or sell it.

You already know most of the language if you have worked through the [SQL Handbook](../sql/index.html). Joins, grouping, CTEs, window functions and transactions are the same here. This handbook covers the rest: installing and running the server, the features other databases lack, and what it takes to operate PostgreSQL in production.

| You want to learn | Where |
|---|---|
| SELECT, joins, CTEs, window functions | [SQL Handbook](../sql/index.html) |
| Normalization and keys | [Normalization](../sql/topic.html?p=28-normalization) |
| Isolation levels in theory | [Isolation levels](../sql/topic.html?p=26-isolation-levels) |
| Sharding, consensus, multi-region | [Database Design](../database-design/index.html) |
| Everything specific to PostgreSQL | This handbook |

## 2. Core Concepts

- **Server and client.** The server process owns the data files. Programs such as `psql`, your application or a GUI are clients that connect to it, usually on port **5432**.
- **Cluster.** One running server and its data directory. A cluster holds many databases. The word does *not* mean several machines here.
- **Object-relational.** Beyond tables and rows, you can define your own types, operators, functions and index methods. Most PostgreSQL extensions are built this way.
- **MVCC.** An update writes a new row version instead of overwriting the old one, so readers don't block writers. The cost is cleanup, which is the job of `VACUUM` ([chapter 23](topic.html?p=23-vacuum-and-bloat)).
- **WAL.** Every change goes to the write-ahead log before the data files. Crash recovery, backups and replication all depend on it.
- **Extension.** An installable package that adds features inside the database, such as PostGIS for maps or pgvector for embeddings.
- **Major and minor versions.** `17` is a major version and `17.4` is a minor one. Minor updates contain only fixes and need just a restart. Major upgrades change the on-disk format and need a migration step.

## 3. Hands-On

You don't need an installation yet. Read these to get a feel for the system, then run them after the next chapter.

### Ask the server what it is

```sql
SHOW server_version_num;
SELECT current_database(), current_user, inet_server_port() AS port;
```

Result:

```text
 server_version_num
--------------------
 170012
(1 row)

 current_database | current_user | port
------------------+--------------+------
 ch01             | postgres     |
(1 row)
```

`server_version_num` is the easy one to compare in scripts: `170000` and above means version 17. The port is empty because this client used a local socket rather than TCP.

### A taste of what is different

This small table uses four features that plain SQL tutorials skip: an identity column, an array, JSON and a range of time.

```sql
CREATE TABLE talk (
  id     bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  title  text NOT NULL,
  tags   text[] NOT NULL DEFAULT '{}',
  meta   jsonb NOT NULL DEFAULT '{}',
  slot   tstzrange NOT NULL
);
```

The next statement inserts two rows and returns the generated ids in the same round trip.

```sql
INSERT INTO talk (title, tags, meta, slot) VALUES
  ('Indexing 101', '{postgres,performance}', '{"level": "beginner"}',
   '[2026-05-01 10:00+00, 2026-05-01 11:00+00)'),
  ('Vacuum internals', '{postgres,internals}', '{"level": "expert"}',
   '[2026-05-01 10:30+00, 2026-05-01 11:30+00)')
RETURNING id, title;
```

Result:

```text
 id |      title
----+------------------
  1 | Indexing 101
  2 | Vacuum internals
(2 rows)
```

Now ask a question that mixes all of them: which talks tagged `postgres` overlap 11:00 to 12:00?

```sql
SELECT title, meta->>'level' AS level
FROM talk
WHERE tags @> '{postgres}'
  AND slot && tstzrange('2026-05-01 11:00+00', '2026-05-01 12:00+00');
```

Result:

```text
      title       | level
------------------+--------
 Vacuum internals | expert
(1 row)
```

The first talk ends exactly at 11:00. Its range excludes the end point, so it doesn't overlap. Later chapters cover each feature properly.

## 4. How It Works

```svg
<svg viewBox="0 0 760 192" width="100%" font-family="ui-sans-serif,system-ui,sans-serif" font-size="12.5" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="A query travels from your app to disk and back">
<defs><marker id="p01_4" markerWidth="9" markerHeight="9" refX="7" refY="3" orient="auto"><path d="M0,0 L7,3 L0,6 Z" fill="#64748b"/></marker><marker id="p01_4b" markerWidth="9" markerHeight="9" refX="0" refY="3" orient="auto"><path d="M7,0 L0,3 L7,6 Z" fill="#64748b"/></marker></defs>
<text x="380" y="20" text-anchor="middle" fill="#64748b" font-size="13">A query travels from your app to disk and back</text>
<rect x="10" y="34" width="160" height="50" rx="8" fill="#f8fafc" stroke="#64748b"/>
<text x="90" y="54" text-anchor="middle" fill="#1e293b" font-weight="600">Your application</text>
<text x="90" y="72" text-anchor="middle" fill="#475569" font-size="11">through a driver</text>
<line x1="172" y1="59" x2="200" y2="59" stroke="#64748b" marker-end="url(#p01_4)"/>
<rect x="204" y="34" width="160" height="50" rx="8" fill="#eff6ff" stroke="#2563eb"/>
<text x="283" y="54" text-anchor="middle" fill="#1e293b" font-weight="600">Backend process</text>
<text x="283" y="72" text-anchor="middle" fill="#475569" font-size="11">one per connection</text>
<line x1="366" y1="59" x2="394" y2="59" stroke="#64748b" marker-end="url(#p01_4)"/>
<rect x="397" y="34" width="160" height="50" rx="8" fill="#ecfdf5" stroke="#059669"/>
<text x="477" y="54" text-anchor="middle" fill="#1e293b" font-weight="600">Shared buffers</text>
<text x="477" y="72" text-anchor="middle" fill="#475569" font-size="11">cached 8 kB pages</text>
<line x1="560" y1="59" x2="588" y2="59" stroke="#64748b" marker-end="url(#p01_4)"/>
<rect x="590" y="34" width="160" height="50" rx="8" fill="#fff7ed" stroke="#d97706"/>
<text x="670" y="54" text-anchor="middle" fill="#1e293b" font-weight="600">Data files</text>
<text x="670" y="72" text-anchor="middle" fill="#475569" font-size="11">tables and indexes</text>
<line x1="380" y1="98" x2="380" y2="122" stroke="#64748b" marker-end="url(#p01_4)"/>
<text x="390" y="114" fill="#64748b">every change is logged first</text>
<rect x="10" y="128" width="363" height="50" rx="8" fill="#f5f3ff" stroke="#7c3aed"/>
<text x="192" y="148" text-anchor="middle" fill="#1e293b" font-weight="600">WAL (write-ahead log)</text>
<text x="192" y="166" text-anchor="middle" fill="#475569" font-size="11">replayed after a crash</text>
<rect x="387" y="128" width="363" height="50" rx="8" fill="#f5f3ff" stroke="#7c3aed"/>
<text x="568" y="148" text-anchor="middle" fill="#1e293b" font-weight="600">Replicas and backups</text>
<text x="568" y="166" text-anchor="middle" fill="#475569" font-size="11">built from the same log</text>
</svg>
```

1. The main server process (the *postmaster*) accepts your connection and starts a **backend process** just for you.
2. The backend parses your SQL, plans it and runs it.
3. It reads and changes 8 kB pages in **shared buffers**, a memory area used by every backend.
4. On `COMMIT`, the WAL records for your changes are flushed to disk. Only then do you get a success reply.
5. Changed pages are written to the data files later, in the background.

[Chapter 22](topic.html?p=22-processes-and-storage) looks at each part with real tools.

### PostgreSQL compared with MySQL

| Topic | PostgreSQL | MySQL (InnoDB) |
|---|---|---|
| Connection model | One process per connection | One thread per connection |
| Table storage | Heap; every index points at the row | Rows stored inside the primary key index |
| Old row versions | Kept in the table, removed by VACUUM | Kept in undo logs |
| DDL in a transaction | Yes, most DDL rolls back | No, DDL commits implicitly |
| Default isolation | Read Committed | Repeatable Read |
| JSON indexing | GIN index over the whole document | Indexes on generated columns or expressions |
| Extensibility | Custom types, operators, index methods | Plugins, far fewer extension points |

Neither is better in general. PostgreSQL fits complex queries, rich types and strict integrity. MySQL fits simple primary-key workloads very well and handles many direct connections with less memory.

### Transactional DDL, demonstrated

Schema changes roll back like any other change, so a failed migration leaves nothing half-done.

```sql
BEGIN;
CREATE TABLE half_done (id int);
ALTER TABLE talk ADD COLUMN room text;
ROLLBACK;
SELECT to_regclass('half_done') AS leftover_table,
       count(*) FILTER (WHERE attname = 'room') AS room_columns
FROM pg_attribute WHERE attrelid = 'talk'::regclass;
```

Result:

```text
 leftover_table | room_columns
----------------+--------------
                |            0
(1 row)
```

## 5. In Production

- **Pick a supported version.** A new major version ships every autumn, and each one gets about five years of fixes. Start new projects on the latest major version your hosting provider supports.
- **Apply minor updates promptly.** They carry security and data-corruption fixes, and need only a short restart.
- **Managed or self-hosted.** Amazon RDS, Aurora, Google Cloud SQL, Azure and others run PostgreSQL for you. You lose superuser access and some extensions, and gain backups, patching and failover. Choose managed unless you have a clear reason not to.
- **Compatible is not identical.** Aurora, CockroachDB and YugabyteDB speak the PostgreSQL protocol but replace parts of the engine. Check locking, extensions and tuning advice against their own docs.

## 6. Common Mistakes

1. ⚠️ **Assuming "cluster" means many servers.** In PostgreSQL it is one server instance. Fix: say "replica set" or "primary and standbys" when you mean several machines.
2. ⚠️ **Treating a major upgrade like a package update.** Version 18 can't open version 17's data files. Fix: plan for `pg_upgrade` or logical replication ([chapter 27](topic.html?p=27-logical-replication-and-upgrades)).
3. ⚠️ **Opening hundreds of connections.** Each one is an operating system process. Fix: use a pooler ([chapter 28](topic.html?p=28-pgbouncer-and-pooling)).
4. ⚠️ **Porting MySQL habits.** Unquoted names fold to lower case, strings use single quotes only, and `GROUP BY` is strict. Fix: expect errors where MySQL might have guessed.
5. ⚠️ **Adding a search engine or queue on day one.** PostgreSQL has good built-in search and can run a job queue. Fix: start with one database and split when you measure a limit.

## 7. Interview Questions

**Q: Why would you choose PostgreSQL over MySQL?**
A: For complex queries, rich types such as JSONB, arrays and ranges, transactional DDL, and extensions such as PostGIS and pgvector. MySQL is a fine choice for simple key-based workloads with many connections. I'd also weigh what the team already knows how to operate.

**Q: What does "object-relational" mean in practice?**
A: The type system is open. You can add types, operators, functions and index methods, and the planner treats them like built-in ones. PostGIS adds geometry types with indexable operators this way, without changing the server's code.

**Q: What is a PostgreSQL cluster?**
A: One server instance with one data directory, one port and a set of databases. Those databases share roles, WAL and configuration. It isn't a group of machines.

**Q: How does PostgreSQL handle connections, and why does it matter?**
A: It starts one operating system process per connection. That isolates sessions well but uses memory and scheduling time, so large deployments put PgBouncer or another pooler in front.

**Q: What is the difference between a minor and a major upgrade?**
A: Minor releases contain only fixes and keep the on-disk format, so you swap binaries and restart. Major releases can change the system catalogs, so the data must go through `pg_upgrade`, dump and restore, or logical replication.

**Q: What does transactional DDL give you?**
A: A migration with several schema changes either applies fully or not at all. A failure halfway leaves no partial state. A few commands, such as `CREATE INDEX CONCURRENTLY`, can't run inside a transaction block.

**Q: (Senior) How do PostgreSQL and InnoDB differ in how they store updated rows?**
A: PostgreSQL writes a new version into the table heap and leaves the old one until VACUUM removes it. InnoDB updates in place and keeps the old version in undo logs. PostgreSQL rollbacks are instant, but tables can bloat and indexes may need new entries. InnoDB avoids heap bloat, but long transactions grow the undo history.

**Q: (Senior) When would you not pick PostgreSQL?**
A: When write volume clearly exceeds one primary and the data shards naturally, so a distributed database fits better. Also for large-scale analytics, where a columnar engine wins, or for a pure cache, where Redis is simpler. I'd want measurements first, because one well-tuned server goes a long way.

## 8. Practice

- [ ] Find which PostgreSQL version your hosting provider defaults to, and when that version stops receiving fixes.
- [ ] List three features in the `talk` table that you would have to model differently in MySQL.
- [ ] Read the release notes of the latest major version and pick one change that affects you.
- [ ] Explain to a colleague, in two sentences, why PostgreSQL needs VACUUM.

## 9. Quick Revision

> [!TIP]
> PostgreSQL is an open-source, extensible relational server. **One process per connection**, one **cluster** = one instance with many databases. Updates create new row versions (**MVCC**), so **VACUUM** cleans up. Changes hit the **WAL** before data files. DDL is **transactional**. Minor upgrade = restart. Major upgrade = migration.

**References:** PostgreSQL 17 docs: "What Is PostgreSQL?", "Architectural Fundamentals"; postgresql.org versioning policy

---
*PostgreSQL Handbook — chapter 01.*
