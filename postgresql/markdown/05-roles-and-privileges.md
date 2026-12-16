# 05 · Roles, Privileges & Default Privileges

> **In one line:** A role is both a user and a group, and access to a table needs a grant at every level: database, schema and object.

---

## 1. Overview

PostgreSQL has one concept for users and groups: the **role**. A role with `LOGIN` acts like a user. A role without it usually acts like a group that others join.

Permissions are layered. To read `sales.orders`, a role needs `CONNECT` on the database, `USAGE` on the schema and `SELECT` on the table. Most "permission denied" puzzles come from one missing layer, or from new tables that never got the grant.

## 2. Core Concepts

- **Owner.** The role that created an object. It can do anything with it, and only the owner, members of the owning role or a superuser can alter or drop it.
- **`GRANT` and `REVOKE`.** Give and remove privileges on objects, or membership in a role.
- **Role membership.** `GRANT readers TO alice` makes alice a member, so she inherits that role's privileges.
- **`PUBLIC`.** A built-in group that means every role, now and in future.
- **Default privileges.** Rules applied to objects created *later*. A plain `GRANT` affects only objects that exist now.
- **Role attributes.** `LOGIN`, `CREATEDB`, `CREATEROLE`, `REPLICATION`, `BYPASSRLS` and `SUPERUSER`. They're never inherited through membership.
- **Predefined roles.** Ready-made ones such as `pg_read_all_data`, `pg_monitor` and `pg_signal_backend`.

## 3. Hands-On

### A setup that works for most applications

Three group roles own the permissions, and login roles join them. People and services come and go without changing any table grant.

```sql
CREATE ROLE ch05_owner NOLOGIN;      -- owns the schema, runs migrations
CREATE ROLE ch05_readwrite NOLOGIN;  -- the application
CREATE ROLE ch05_readonly NOLOGIN;   -- reports and people

CREATE ROLE ch05_migrator LOGIN PASSWORD 'x' IN ROLE ch05_owner;
CREATE ROLE ch05_api      LOGIN PASSWORD 'x' IN ROLE ch05_readwrite;
CREATE ROLE ch05_alice    LOGIN PASSWORD 'x' IN ROLE ch05_readonly;

CREATE SCHEMA app AUTHORIZATION ch05_owner;
GRANT USAGE ON SCHEMA app TO ch05_readwrite, ch05_readonly;

-- future tables and sequences created by ch05_owner
ALTER DEFAULT PRIVILEGES FOR ROLE ch05_owner IN SCHEMA app
  GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO ch05_readwrite;
ALTER DEFAULT PRIVILEGES FOR ROLE ch05_owner IN SCHEMA app
  GRANT USAGE ON SEQUENCES TO ch05_readwrite;
ALTER DEFAULT PRIVILEGES FOR ROLE ch05_owner IN SCHEMA app
  GRANT SELECT ON TABLES TO ch05_readonly;
```

The migrator switches to the owner role before it creates anything, so every table has the same owner and the default privileges apply.

```sql
SET ROLE ch05_owner;
CREATE TABLE app.orders (id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, total numeric NOT NULL);
INSERT INTO app.orders (total) VALUES (50), (75);
RESET ROLE;
```

### Check it as each role

`SET ROLE` lets you test permissions without opening new connections. Alice can read.

```sql
SET ROLE ch05_alice;
SELECT count(*) FROM app.orders;
```

Result:

```text
 count
-------
     2
(1 row)
```

She can't write.

```sql
DELETE FROM app.orders;
```

Result:

```text
ERROR:  permission denied for table orders
```

The API role can change data but not the table itself, because only the owner can do that.

```sql
SET ROLE ch05_api;
UPDATE app.orders SET total = 60 WHERE id = 1;
DROP TABLE app.orders;
```

Result:

```text
ERROR:  must be owner of table orders
```

Go back to your own role, then look at the grants. In psql, `\dp app.orders` shows them too.

```sql
RESET ROLE;
SELECT grantee, string_agg(privilege_type, ', ' ORDER BY privilege_type) AS privileges
FROM information_schema.role_table_grants
WHERE table_schema = 'app' AND table_name = 'orders' AND grantee <> 'ch05_owner'
GROUP BY grantee ORDER BY grantee;
```

Result:

```text
    grantee     |           privileges
----------------+--------------------------------
 ch05_readonly  | SELECT
 ch05_readwrite | DELETE, INSERT, SELECT, UPDATE
(2 rows)
```

You can also ask a yes-or-no question, which is useful in tests.

```sql
SELECT has_table_privilege('ch05_alice', 'app.orders', 'SELECT') AS can_read,
       has_table_privilege('ch05_alice', 'app.orders', 'UPDATE') AS can_write;
```

Result:

```text
 can_read | can_write
----------+-----------
 t        | f
(1 row)
```

### Limit access to columns

Grant on specific columns to hide sensitive ones. After this, `SELECT *` fails for that role, because it would read a forbidden column.

```sql
CREATE TABLE app.users (id int PRIMARY KEY, name text, ssn text);
REVOKE ALL ON app.users FROM ch05_readonly;
GRANT SELECT (id, name) ON app.users TO ch05_readonly;
GRANT USAGE ON SCHEMA app TO ch05_readonly;
```

### Remove a role

You can't drop a role that still owns objects or holds grants. Hand the objects over first. Run these in *every* database where the role has something.

```sql
REASSIGN OWNED BY ch05_alice TO ch05_owner;
DROP OWNED BY ch05_alice;   -- drops leftover grants
DROP ROLE ch05_alice;
```

Now clean up the rest of the example.

```sql
DROP SCHEMA app CASCADE;
DROP OWNED BY ch05_owner, ch05_readwrite, ch05_readonly;
DROP ROLE ch05_migrator, ch05_api, ch05_owner, ch05_readwrite, ch05_readonly;
```

## 4. How It Works

```svg
<svg viewBox="0 0 760 98" width="100%" font-family="ui-sans-serif,system-ui,sans-serif" font-size="12.5" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Every layer must say yes">
<defs><marker id="p05_10" markerWidth="9" markerHeight="9" refX="7" refY="3" orient="auto"><path d="M0,0 L7,3 L0,6 Z" fill="#64748b"/></marker><marker id="p05_10b" markerWidth="9" markerHeight="9" refX="0" refY="3" orient="auto"><path d="M7,0 L0,3 L7,6 Z" fill="#64748b"/></marker></defs>
<text x="380" y="20" text-anchor="middle" fill="#64748b" font-size="13">Every layer must say yes</text>
<rect x="10" y="34" width="121" height="50" rx="8" fill="#f8fafc" stroke="#64748b"/>
<text x="70" y="54" text-anchor="middle" fill="#1e293b" font-weight="600">Role alice</text>
<text x="70" y="72" text-anchor="middle" fill="#475569" font-size="11">member of readonly</text>
<line x1="134" y1="59" x2="162" y2="59" stroke="#64748b" marker-end="url(#p05_10)"/>
<rect x="165" y="34" width="121" height="50" rx="8" fill="#eff6ff" stroke="#2563eb"/>
<text x="225" y="54" text-anchor="middle" fill="#1e293b" font-weight="600">Database</text>
<text x="225" y="72" text-anchor="middle" fill="#475569" font-size="11">CONNECT</text>
<line x1="289" y1="59" x2="317" y2="59" stroke="#64748b" marker-end="url(#p05_10)"/>
<rect x="320" y="34" width="121" height="50" rx="8" fill="#eff6ff" stroke="#2563eb"/>
<text x="380" y="54" text-anchor="middle" fill="#1e293b" font-weight="600">Schema</text>
<text x="380" y="72" text-anchor="middle" fill="#475569" font-size="11">USAGE</text>
<line x1="443" y1="59" x2="471" y2="59" stroke="#64748b" marker-end="url(#p05_10)"/>
<rect x="474" y="34" width="121" height="50" rx="8" fill="#eff6ff" stroke="#2563eb"/>
<text x="535" y="54" text-anchor="middle" fill="#1e293b" font-weight="600">Table</text>
<text x="535" y="72" text-anchor="middle" fill="#475569" font-size="11">SELECT</text>
<line x1="598" y1="59" x2="626" y2="59" stroke="#64748b" marker-end="url(#p05_10)"/>
<rect x="629" y="34" width="121" height="50" rx="8" fill="#ecfdf5" stroke="#059669"/>
<text x="690" y="54" text-anchor="middle" fill="#1e293b" font-weight="600">Rows</text>
<text x="690" y="72" text-anchor="middle" fill="#475569" font-size="11">if RLS is on</text>
</svg>
```

When a query runs, PostgreSQL collects the privileges of the current role, every role it inherits from and `PUBLIC`. If any of them grants access, the check passes. There is no "deny" rule: a `REVOKE` only removes an earlier grant. Revoking from alice has no effect if she gets the privilege through a group or through `PUBLIC`.

### Why new tables lose permissions

`GRANT SELECT ON ALL TABLES IN SCHEMA app` covers the tables that exist at that moment. A table created tomorrow has no grants. `ALTER DEFAULT PRIVILEGES` fixes that, but it's tied to **the role that creates the table**. If you set defaults for `ch05_owner` and a migration runs as `postgres`, the defaults don't apply. This is the most common permission bug in PostgreSQL.

### Privileges by object

| Object | Main privileges |
|---|---|
| Database | `CONNECT`, `CREATE`, `TEMPORARY` |
| Schema | `USAGE`, `CREATE` |
| Table | `SELECT`, `INSERT`, `UPDATE`, `DELETE`, `TRUNCATE`, `REFERENCES`, `TRIGGER`, `MAINTAIN` |
| Sequence | `USAGE`, `SELECT`, `UPDATE` |
| Function | `EXECUTE`, granted to `PUBLIC` by default |

`MAINTAIN` is new in version 17. It allows `VACUUM`, `ANALYZE`, `REINDEX` and similar commands without ownership.

## 5. In Production

- **Use separate roles for migrations and the application.** The application should never be able to run DDL.
- **Have no shared human logins.** Give each person a login role, or use your cloud provider's identity login, so audit logs mean something.
- **Give monitoring `pg_monitor`** and reporting `pg_read_all_data`, not superuser.
- **Set safety limits on the role.** They apply to every new session:

```sql
ALTER ROLE report_user SET statement_timeout = '30s';
ALTER ROLE app_user SET idle_in_transaction_session_timeout = '60s';
ALTER ROLE app_user CONNECTION LIMIT 50;
```

- **Revoke the broad defaults** on new databases: `REVOKE ALL ON DATABASE shop FROM PUBLIC;`, then grant `CONNECT` to the roles that need it.
- **Rotate passwords without downtime.** Create a second login in the same group, move the app to it and drop the first. `\password` in psql changes a password without writing it to the logs.

## 6. Common Mistakes

1. ⚠️ **Granting on the table but not the schema.** You get "permission denied for schema". Fix: `GRANT USAGE ON SCHEMA`.
2. ⚠️ **Default privileges set for the wrong role.** Fix: use `FOR ROLE` with the role that runs migrations, and check with `\ddp`.
3. ⚠️ **Tables owned by many people.** Some of them can't be altered by your migration role. Fix: `SET ROLE` to one owner role before creating anything.
4. ⚠️ **`GRANT ALL` as a fix.** It includes `TRUNCATE` and `TRIGGER`. Fix: grant the four data privileges.
5. ⚠️ **Expecting `SUPERUSER` or `CREATEDB` to be inherited.** Attributes never are. Fix: `SET ROLE` to the role that has the attribute.

## 7. Interview Questions

**Q: What is the difference between a user and a role?**
A: There is only the role. `CREATE USER` is `CREATE ROLE` with `LOGIN`. Roles without login are used as groups.

**Q: Which privileges does a role need to read one table?**
A: `CONNECT` on the database, `USAGE` on the schema and `SELECT` on the table. It may get each one directly, through a group or through `PUBLIC`. Row-level security policies can then filter rows.

**Q: You granted SELECT on all tables, but a new table isn't readable. Why?**
A: `GRANT ... ON ALL TABLES` covers only existing tables. Future ones need `ALTER DEFAULT PRIVILEGES`, set for the role that creates them.

**Q: Why can't you drop a role, and how do you solve it?**
A: It still owns objects or holds grants somewhere in the cluster. Run `REASSIGN OWNED BY old TO new` and then `DROP OWNED BY old` in each database, and drop the role.

**Q: How do you create a read-only user?**
A: Make a `readonly` group with `USAGE` on the schemas, `SELECT` on existing tables and default privileges for future ones, then add login roles to it. If it should read everything, membership in `pg_read_all_data` is simpler.

**Q: What is `PUBLIC`, and why care?**
A: An implicit group of all roles. By default it may connect to every database and execute new functions, so sensitive databases and `SECURITY DEFINER` functions should have those privileges revoked.

**Q: (Senior) How would you design roles for a service with migrations, an API and analysts?**
A: A non-login owner role owns all objects. The migration login is a member of it and switches to it with `SET ROLE`. The API belongs to a read-write group and analysts to a read-only one, both fed by default privileges on the owner role. Nobody uses superuser for daily work, and timeouts are set per login.

**Q: (Senior) An API role has access revoked from a table but can still read it. What happened?**
A: Privileges are additive. The role still gets `SELECT` through another membership or `PUBLIC`, or it owns the table, or it's a superuser. I'd check `\dp`, its memberships with `\drg`, and `has_table_privilege()`.

## 8. Practice

- [ ] Build the three-group setup in a test database and prove each role's limits with `SET ROLE`.
- [ ] Create a table as the superuser, show that default privileges didn't apply, and fix the process.
- [ ] Grant column-level access and see what `SELECT *` does.
- [ ] Write a query that lists every table not owned by your owner role.
- [ ] Drop a role that owns tables without losing the tables.

## 9. Quick Revision

> [!TIP]
> Role = user or group. Access needs **CONNECT + USAGE + object privilege**. `GRANT ... ALL TABLES` = existing tables only. **`ALTER DEFAULT PRIVILEGES FOR ROLE creator`** = future ones. Privileges add up and there is no deny. Attributes aren't inherited. Remove a role: `REASSIGN OWNED` → `DROP OWNED` → `DROP ROLE`.

**References:** PostgreSQL 17 docs: "Database Roles", "Privileges", "ALTER DEFAULT PRIVILEGES"

---
*PostgreSQL Handbook — chapter 05.*
