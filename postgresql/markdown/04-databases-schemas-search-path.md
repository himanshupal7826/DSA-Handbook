# 04 · Clusters, Databases, Schemas & search_path

> **In one line:** A cluster holds databases, a database holds schemas, a schema holds tables, and search_path decides which one an unqualified name means.

---

## 1. Overview

PostgreSQL organizes objects in levels, and the boundary between them matters. **Databases are walls**: one connection uses one database, and a query can't join tables from two of them. **Schemas are folders**: a query can use as many as it likes.

People who come from MySQL often get this wrong, because a MySQL "database" behaves like a PostgreSQL **schema**. If you want to split one application into modules and still join between them, you want schemas.

## 2. Core Concepts

- **Cluster:** one server instance. Roles and tablespaces are shared by all its databases.
- **Database:** an isolated set of schemas, with its own catalogs and extensions.
- **Schema:** a namespace for tables, views, functions and types. Each new database has one named `public`.
- **Qualified name:** `schema.object`, such as `sales.orders`.
- **`search_path`:** the list of schemas searched for unqualified names. New objects go into the first one that exists.
- **`pg_catalog`:** the schema holding system tables. It is always searched, first unless you list it yourself.
- **`information_schema`:** standard views over the catalogs. They're portable but slower and less complete.
- **Template databases:** `CREATE DATABASE` copies `template1`. `template0` is a clean copy you leave alone.

## 3. Hands-On

### Create and use schemas

```sql
CREATE SCHEMA sales;
CREATE SCHEMA billing;
CREATE TABLE sales.orders   (id int PRIMARY KEY, total numeric NOT NULL);
CREATE TABLE billing.invoices (id int PRIMARY KEY, order_id int REFERENCES sales.orders, paid boolean NOT NULL);
INSERT INTO sales.orders VALUES (1, 120), (2, 80);
INSERT INTO billing.invoices VALUES (10, 1, true), (11, 2, false);
```

Joins and foreign keys work across schemas as if they were one.

```sql
SELECT o.id, o.total, i.paid
FROM sales.orders o JOIN billing.invoices i ON i.order_id = o.id
ORDER BY o.id;
```

Result:

```text
 id | total | paid
----+-------+------
  1 |   120 | t
  2 |    80 | f
(2 rows)
```

### See how names are resolved

An unqualified name is looked up only in the `search_path`. Neither new schema is in it yet.

```sql
SHOW search_path;
SELECT count(*) FROM orders;
```

Result:

```text
   search_path
-----------------
 "$user", public
(1 row)

ERROR:  relation "orders" does not exist
LINE 1: SELECT count(*) FROM orders;
                             ^
```

Add the schema to the path and the same query works. `"$user"` means a schema named after the current role, if there is one.

```sql
SET search_path = sales, public;
SELECT count(*) FROM orders;
SELECT current_schema() AS new_objects_go_to;
```

Result:

```text
 count
-------
     2
(1 row)

 new_objects_go_to
-------------------
 sales
(1 row)
```

`SET` lasts for the session. To make it permanent, attach it to the role or the database.

```sql
ALTER ROLE app SET search_path = sales, public;
ALTER DATABASE shop SET search_path = sales, public;
```

### Read the catalogs

Everything psql shows comes from catalog tables that you can query too. The `regclass` type turns a name into an object id and back.

```sql
SELECT c.oid::regclass AS relation, c.relkind AS kind,
       pg_size_pretty(pg_total_relation_size(c.oid)) AS total_size
FROM pg_class c
JOIN pg_namespace n ON n.oid = c.relnamespace
WHERE n.nspname IN ('sales', 'billing') AND c.relkind IN ('r', 'i')
ORDER BY c.relkind DESC, 1;
```

Result:

```text
       relation        | kind | total_size
-----------------------+------+------------
 orders                | r    | 32 kB
 billing.invoices      | r    | 24 kB
 orders_pkey           | i    | 16 kB
 billing.invoices_pkey | i    | 16 kB
(4 rows)
```

`relkind` is `r` for a table and `i` for an index. Other common values are `v` for a view, `m` for a materialized view, `S` for a sequence and `p` for a partitioned table.

### Names and letter case

Unquoted names are folded to lower case. A quoted name keeps its case and must be quoted forever after.

```sql
CREATE TABLE "UserAccounts" (id int);
SELECT * FROM UserAccounts;
```

Result:

```text
ERROR:  relation "useraccounts" does not exist
LINE 1: SELECT * FROM UserAccounts;
                      ^
```

Use lower-case `snake_case` names and you will never need quotes.

### Try to reach another database

```sql
SELECT * FROM other_db.public.users;
```

Result:

```text
ERROR:  cross-database references are not implemented: "other_db.public.users"
LINE 1: SELECT * FROM other_db.public.users;
                      ^
```

To read another database you need `postgres_fdw` ([chapter 16](topic.html?p=16-extensions)), logical replication or a second connection in your application.

## 4. How It Works

```svg
<svg viewBox="0 0 760 286" width="100%" font-family="ui-sans-serif,system-ui,sans-serif" font-size="12.5" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="What is shared, and what is isolated">
<defs><marker id="p04_8" markerWidth="9" markerHeight="9" refX="7" refY="3" orient="auto"><path d="M0,0 L7,3 L0,6 Z" fill="#64748b"/></marker><marker id="p04_8b" markerWidth="9" markerHeight="9" refX="0" refY="3" orient="auto"><path d="M7,0 L0,3 L7,6 Z" fill="#64748b"/></marker></defs>
<text x="380" y="20" text-anchor="middle" fill="#64748b" font-size="13">What is shared, and what is isolated</text>
<rect x="10" y="34" width="740" height="50" rx="8" fill="#f8fafc" stroke="#64748b"/>
<text x="380" y="54" text-anchor="middle" fill="#1e293b" font-weight="600">Cluster: one server, one port</text>
<text x="380" y="72" text-anchor="middle" fill="#475569" font-size="11">shared by all databases: roles, WAL, configuration, backups</text>
<line x1="380" y1="98" x2="380" y2="122" stroke="#64748b" marker-end="url(#p04_8)"/>
<text x="390" y="114" fill="#64748b">contains</text>
<rect x="10" y="128" width="363" height="50" rx="8" fill="#eff6ff" stroke="#2563eb"/>
<text x="192" y="148" text-anchor="middle" fill="#1e293b" font-weight="600">Database: shop</text>
<text x="192" y="166" text-anchor="middle" fill="#475569" font-size="11">own catalogs and extensions</text>
<rect x="387" y="128" width="363" height="50" rx="8" fill="#eff6ff" stroke="#2563eb"/>
<text x="568" y="148" text-anchor="middle" fill="#1e293b" font-weight="600">Database: analytics</text>
<text x="568" y="166" text-anchor="middle" fill="#475569" font-size="11">no joins across databases</text>
<line x1="380" y1="192" x2="380" y2="216" stroke="#64748b" marker-end="url(#p04_8)"/>
<text x="390" y="208" fill="#64748b">contains</text>
<rect x="10" y="222" width="237" height="50" rx="8" fill="#ecfdf5" stroke="#059669"/>
<text x="129" y="251" text-anchor="middle" fill="#1e293b" font-weight="600">Schema: public</text>
<rect x="261" y="222" width="237" height="50" rx="8" fill="#ecfdf5" stroke="#059669"/>
<text x="380" y="242" text-anchor="middle" fill="#1e293b" font-weight="600">Schema: sales</text>
<text x="380" y="260" text-anchor="middle" fill="#475569" font-size="11">tables, views, functions</text>
<rect x="513" y="222" width="237" height="50" rx="8" fill="#ecfdf5" stroke="#059669"/>
<text x="631" y="242" text-anchor="middle" fill="#1e293b" font-weight="600">Schema: billing</text>
<text x="631" y="260" text-anchor="middle" fill="#475569" font-size="11">joins work across schemas</text>
</svg>
```

When PostgreSQL meets a plain name such as `orders`, it walks the search path from left to right and takes the first match. Temporary tables live in a special schema that is searched before all the others, so a temporary table hides a permanent one with the same name.

### Which boundary should you use?

| Goal | Use |
|---|---|
| Separate modules of one application | Schemas |
| Unrelated applications on one server | Databases |
| Different upgrade schedules or strong isolation | Separate clusters |
| A few hundred tenants with custom tables | One schema per tenant, with care |
| Thousands of tenants | Shared tables with a `tenant_id` and row-level security ([chapter 30](topic.html?p=30-security-and-rls)) |

Schema-per-tenant gets painful at scale. Every migration runs once per tenant, and hundreds of thousands of tables slow down the catalogs, autovacuum and `pg_dump`.

## 5. In Production

- **Lock down `public`.** Since version 15, ordinary roles can't create objects in `public` by default. Clusters upgraded from older versions keep the old permission, so run `REVOKE CREATE ON SCHEMA public FROM PUBLIC;`.
- **Keep extensions in their own schema,** for example `CREATE EXTENSION pg_trgm SCHEMA extensions;`. Your own schemas stay tidy and permissions are simpler.
- **Don't rely on session `SET search_path` behind a transaction pooler.** The next transaction may run on a different server connection. Qualify names, or set it on the role.
- **Ignore tablespaces unless you need them.** They place tables on another disk. One fast volume is simpler, and managed services often don't support them.
- **`CREATE DATABASE ... TEMPLATE shop_clean`** makes a fast copy for tests. Nobody may be connected to the source while it runs.

## 6. Common Mistakes

1. ⚠️ **One database per module, then needing joins.** Fix: use schemas inside one database.
2. ⚠️ **"relation does not exist" for a table that does.** It's in a schema outside your path, or it was created with quotes. Fix: check `\dt *.orders`, then qualify the name.
3. ⚠️ **Creating tables while connected to `postgres`.** They land in the maintenance database. Fix: check `SELECT current_database();` first.
4. ⚠️ **Installing an extension in one database and expecting it in another.** Extensions are per database. Fix: run `CREATE EXTENSION` in each, or in `template1` before creating them.
5. ⚠️ **Mixed-case names from an ORM.** Every manual query then needs quotes. Fix: configure snake_case naming.

## 7. Interview Questions

**Q: What is the difference between a database and a schema in PostgreSQL?**
A: A database is an isolated unit. A connection belongs to one, and queries can't cross into another. A schema is a namespace inside a database, so queries, joins and foreign keys can span schemas freely.

**Q: What is `search_path`?**
A: The ordered list of schemas used to resolve unqualified names. The first match wins, and new objects are created in the first existing schema. The default is `"$user", public`.

**Q: How do you query a table in another database?**
A: Not directly. I'd use `postgres_fdw` to expose it as a foreign table, replicate it with logical replication, or query both from the application. If this happens often, the two probably belong in one database with separate schemas.

**Q: What is shared between databases in one cluster?**
A: Roles, tablespaces, configuration, the WAL and the server's memory and connections. Tables, schemas, functions and extensions aren't shared.

**Q: What are `template0` and `template1`?**
A: `CREATE DATABASE` copies `template1`, so anything you add there appears in new databases. `template0` is a pristine copy, used when you need different encoding or locale settings.

**Q: Why does `SELECT * FROM Users` fail when the table was created as `"Users"`?**
A: Unquoted identifiers are folded to lower case, so it looks for `users`. The quoted table name kept its capital letter.

**Q: (Senior) Schema per tenant or a shared table with `tenant_id`?**
A: Shared tables with row-level security scale to many tenants and migrate once. Schema per tenant gives stronger separation and easy per-tenant restore, but migrations multiply and huge catalogs slow everything down. I'd use shared tables by default, and move only very large or regulated tenants to their own database.

**Q: (Senior) How can `search_path` become a security problem?**
A: If a user can create objects in a schema that a privileged function searches, they can plant a function or operator with the expected name and have it run with the owner's rights. So `SECURITY DEFINER` functions should set a fixed `search_path`, and untrusted roles shouldn't be able to create objects in shared schemas.

## 8. Practice

- [ ] Create two schemas with a table of the same name and predict which one an unqualified `SELECT` reads for different paths.
- [ ] Create a temporary table that hides a permanent one, then reach the permanent one with a qualified name.
- [ ] Write a catalog query that lists the five largest tables in your database, with their schemas.
- [ ] Set a default `search_path` on a role, reconnect and confirm it.
- [ ] Copy a database with `TEMPLATE` and time it.

## 9. Quick Revision

> [!TIP]
> **Cluster → database → schema → object.** No joins across databases. Joins across schemas are fine. A MySQL database is closest to a PostgreSQL schema. `search_path` resolves plain names left to right. Roles are cluster-wide, extensions are per database. Unquoted names fold to lower case.

**References:** PostgreSQL 17 docs: "Schemas", "Managing Databases", "System Catalogs"

---
*PostgreSQL Handbook — chapter 04.*
