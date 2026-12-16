# 30 · Security & Row-Level Security

> **In one line:** Row-level security lets the database itself keep tenants apart, if the application doesn't connect as the table owner and every policy fails closed.

---

## 1. Overview

A multi-tenant application normally relies on every query having `WHERE tenant_id = ...`. One forgotten condition shows a customer someone else's data. **Row-level security** (RLS) moves that check into the database, where no query can skip it.

RLS is one layer. This chapter also covers the others: encrypted connections, passwords, least privilege and auditing. Roles and grants were covered in [chapter 5](topic.html?p=05-roles-and-privileges), and `pg_hba.conf` in [chapter 6](topic.html?p=06-configuration-and-pg-hba).

## 2. Core Concepts

- **Policy.** A condition added to every query on a table for certain roles and commands.
- **`USING`.** Decides which existing rows are visible, or can be updated and deleted.
- **`WITH CHECK`.** Decides which new or changed rows are allowed.
- **Default deny.** With RLS on and no matching policy, no rows are visible.
- **Table owner.** Skips policies unless you set `FORCE ROW LEVEL SECURITY`.
- **`BYPASSRLS`.** A role attribute that skips all policies. Superusers always do.
- **Permissive and restrictive.** Permissive policies are combined with OR. Restrictive ones are added with AND.
- **SCRAM.** The password method that never sends or stores the password itself.

## 3. Hands-On

### Isolate tenants

```sql
CREATE ROLE ch30_app LOGIN PASSWORD 'x';   -- the application, not the owner

CREATE TABLE invoice (
  id        bigint GENERATED ALWAYS AS IDENTITY,
  tenant_id int NOT NULL,
  amount    numeric(10,2) NOT NULL,
  PRIMARY KEY (tenant_id, id)
);
INSERT INTO invoice (tenant_id, amount) VALUES (1, 100), (1, 250), (2, 999);
GRANT SELECT, INSERT, UPDATE, DELETE ON invoice TO ch30_app;

ALTER TABLE invoice ENABLE ROW LEVEL SECURITY;
ALTER TABLE invoice FORCE ROW LEVEL SECURITY;

CREATE POLICY tenant_isolation ON invoice
  USING      (tenant_id = (SELECT nullif(current_setting('app.tenant_id', true), '')::int))
  WITH CHECK (tenant_id = (SELECT nullif(current_setting('app.tenant_id', true), '')::int));
```

The application sets the tenant at the start of every transaction. Note that the query has no `WHERE`:

```sql
SET ROLE ch30_app;
BEGIN;
SET LOCAL app.tenant_id = '1';
SELECT * FROM invoice ORDER BY id;
COMMIT;
```

Result:

```text
 id | tenant_id | amount
----+-----------+--------
  1 |         1 | 100.00
  2 |         1 | 250.00
(2 rows)
```

If the setting is missing, the comparison is with NULL and nothing is returned. The policy **fails closed**:

```sql
SELECT count(*) AS without_tenant FROM invoice;
```

Result:

```text
 without_tenant
----------------
              0
(1 row)
```

Writing a row for someone else is rejected:

```sql
BEGIN;
SET LOCAL app.tenant_id = '1';
INSERT INTO invoice (tenant_id, amount) VALUES (2, 1);
ROLLBACK;
```

Result:

```text
ERROR:  new row violates row-level security policy for table "invoice"
```

An update can't reach other tenants either. It affects zero rows and raises no error:

```sql
BEGIN;
SET LOCAL app.tenant_id = '1';
WITH u AS (UPDATE invoice SET amount = 0 WHERE tenant_id = 2 RETURNING 1) SELECT count(*) AS changed FROM u;
COMMIT;
RESET ROLE;
```

Result:

```text
 changed
---------
       0
(1 row)
```

### Different rules per command

```sql
CREATE POLICY support_read ON invoice FOR SELECT TO pg_read_all_data USING (true);
CREATE POLICY small_only ON invoice AS RESTRICTIVE FOR INSERT TO ch30_app WITH CHECK (amount < 10000);
SELECT policyname, permissive, roles, cmd FROM pg_policies WHERE tablename = 'invoice' ORDER BY 1;
```

Result:

```text
    policyname    | permissive  |       roles        |  cmd
------------------+-------------+--------------------+--------
 small_only       | RESTRICTIVE | {ch30_app}         | INSERT
 support_read     | PERMISSIVE  | {pg_read_all_data} | SELECT
 tenant_isolation | PERMISSIVE  | {public}           | ALL
(3 rows)
```

The first lets support staff read everything. The second adds a limit that must hold *in addition to* tenant isolation.

### Test as the application role

RLS bugs hide when you test as a superuser, because policies don't apply to you. Put this in your automated tests:

```sql
SELECT relname, relrowsecurity AS enabled, relforcerowsecurity AS forced
FROM pg_class WHERE relkind = 'r' AND relnamespace = 'public'::regnamespace;
```

Result:

```text
 relname | enabled | forced
---------+---------+--------
 invoice | t       | t
(1 row)
```

A CI check that fails when any table with a `tenant_id` column has `enabled = false` catches new tables that someone forgot.

### Clean up

```sql
DROP TABLE invoice;
DROP ROLE ch30_app;
```

## 4. How It Works

```svg
<svg viewBox="0 0 760 98" width="100%" font-family="ui-sans-serif,system-ui,sans-serif" font-size="12.5" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Defence in layers">
<defs><marker id="p30_8" markerWidth="9" markerHeight="9" refX="7" refY="3" orient="auto"><path d="M0,0 L7,3 L0,6 Z" fill="#64748b"/></marker><marker id="p30_8b" markerWidth="9" markerHeight="9" refX="0" refY="3" orient="auto"><path d="M7,0 L0,3 L7,6 Z" fill="#64748b"/></marker></defs>
<text x="380" y="20" text-anchor="middle" fill="#64748b" font-size="13">Defence in layers</text>
<rect x="10" y="34" width="121" height="50" rx="8" fill="#f8fafc" stroke="#64748b"/>
<text x="70" y="54" text-anchor="middle" fill="#1e293b" font-weight="600">Network</text>
<text x="70" y="72" text-anchor="middle" fill="#475569" font-size="11">private, firewall</text>
<line x1="134" y1="59" x2="162" y2="59" stroke="#64748b" marker-end="url(#p30_8)"/>
<rect x="165" y="34" width="121" height="50" rx="8" fill="#eff6ff" stroke="#2563eb"/>
<text x="225" y="54" text-anchor="middle" fill="#1e293b" font-weight="600">TLS</text>
<text x="225" y="72" text-anchor="middle" fill="#475569" font-size="11">verify-full</text>
<line x1="289" y1="59" x2="317" y2="59" stroke="#64748b" marker-end="url(#p30_8)"/>
<rect x="320" y="34" width="121" height="50" rx="8" fill="#eff6ff" stroke="#2563eb"/>
<text x="380" y="54" text-anchor="middle" fill="#1e293b" font-weight="600">Login</text>
<text x="380" y="72" text-anchor="middle" fill="#475569" font-size="11">SCRAM, pg_hba</text>
<line x1="443" y1="59" x2="471" y2="59" stroke="#64748b" marker-end="url(#p30_8)"/>
<rect x="474" y="34" width="121" height="50" rx="8" fill="#fff7ed" stroke="#d97706"/>
<text x="535" y="54" text-anchor="middle" fill="#1e293b" font-weight="600">Grants</text>
<text x="535" y="72" text-anchor="middle" fill="#475569" font-size="11">least privilege</text>
<line x1="598" y1="59" x2="626" y2="59" stroke="#64748b" marker-end="url(#p30_8)"/>
<rect x="629" y="34" width="121" height="50" rx="8" fill="#ecfdf5" stroke="#059669"/>
<text x="690" y="54" text-anchor="middle" fill="#1e293b" font-weight="600">RLS</text>
<text x="690" y="72" text-anchor="middle" fill="#475569" font-size="11">rows per tenant</text>
</svg>
```

The planner adds the policy's condition to the query like another `WHERE`. So an index that begins with `tenant_id` keeps it fast. Put `tenant_id` **first** in composite indexes and in the primary key.

Why the odd `(SELECT current_setting(...))`? Wrapped in a subquery, it is evaluated once per query instead of once per row.

### The leakproof rule

Policy conditions must run before any function that could leak data, for example through an error message. PostgreSQL therefore evaluates user conditions first only if their functions are marked `LEAKPROOF`. Most comparison operators are. Others, such as `LIKE` and many JSON operators, aren't, so an index on them may not be used under RLS. If a query is fast as the owner and slow as the application, check this first.

### Where RLS doesn't apply

- Superusers, roles with `BYPASSRLS`, and the owner without `FORCE`.
- **Views** run with the rights of their owner, unless you create them `WITH (security_invoker = true)` (version 15 and later).
- `SECURITY DEFINER` functions run as their owner.
- Foreign keys and unique constraints check all rows. A "duplicate key" error can reveal that a value exists in another tenant. Include `tenant_id` in unique keys.
- `TRUNCATE` isn't filtered, so don't grant it.

## 5. In Production

### Encrypt connections

```text
# postgresql.conf
ssl = on
ssl_cert_file = 'server.crt'
ssl_key_file  = 'server.key'
ssl_min_protocol_version = 'TLSv1.2'
# pg_hba.conf: hostssl lines only, no plain host lines for remote networks
```

The client must check whom it's talking to. The default `sslmode=prefer` encrypts if possible but verifies nothing, so an attacker in the middle isn't detected:

```text
postgresql://app@db.example.com/shop?sslmode=verify-full&sslrootcert=/etc/ssl/pg-ca.crt
```

### Checklist

- **Separate roles** for migrations, the application, reports and backups. The application owns no tables.
- **No superuser in application config.** A single SQL injection could then run commands on the server through `COPY ... PROGRAM`.
- **Parameterized queries everywhere.** RLS limits the damage of an injection but doesn't prevent it. An attacker who can run any SQL can also change `app.tenant_id`.
- **Rotate credentials**, or use short-lived ones from your cloud provider or Vault.
- **Encrypt storage** at disk level. PostgreSQL itself has no built-in transparent encryption. For very sensitive fields, encrypt in the application, so the database never holds the key.
- **Audit** with `pgaudit` for regulated data, and send the logs to a system that database administrators can't change.
- **Patch minor versions** quickly. Security fixes arrive at least every quarter.
- **Mask data** in copies for development.

## 6. Common Mistakes

1. ⚠️ **The application connects as the table owner.** Policies are silently ignored. Fix: use a separate role and `FORCE`.
2. ⚠️ **`SET` instead of `SET LOCAL` behind a pooler.** The next request gets the wrong tenant. Fix: always `SET LOCAL` ([chapter 28](topic.html?p=28-pgbouncer-and-pooling)).
3. ⚠️ **`current_setting('app.tenant_id')` without `true`.** It raises an error when unset. Fix: pass `true` and handle the empty string.
4. ⚠️ **Forgetting a new table.** RLS is off by default. Fix: a CI check.
5. ⚠️ **A policy that queries its own table.** You get "infinite recursion detected in policy". Fix: use a `SECURITY DEFINER` helper function.
6. ⚠️ **`sslmode=require` and feeling safe.** It encrypts without verifying the server. Fix: `verify-full`.

## 7. Interview Questions

**Q: What is row-level security?**
A: Policies attached to a table that filter which rows a role can read or change. The database adds the condition to every query, so the application can't forget it.

**Q: What is the difference between `USING` and `WITH CHECK`?**
A: `USING` applies to rows that already exist, for select, update and delete. `WITH CHECK` applies to the new version on insert and update. Without it, the `USING` condition is used for both.

**Q: Why might RLS appear to do nothing?**
A: You're connected as a superuser, as a role with `BYPASSRLS` or as the owner without `FORCE`. Or RLS was never enabled: creating a policy isn't enough.

**Q: How does the database know the current tenant if all users share one login?**
A: The application sets a custom variable with `SET LOCAL` at the start of each transaction, and the policy reads it with `current_setting`.

**Q: How do you protect data in transit?**
A: Enable TLS on the server, allow only `hostssl` connections, and use `sslmode=verify-full` with the CA certificate on clients, so they also verify the server's identity.

**Q: What is SCRAM authentication?**
A: A challenge-response protocol with salted, iterated hashes. The password is never sent, and the stored value can't be used directly to log in.

**Q: (Senior) What are the performance pitfalls of RLS, and how do you handle them?**
A: Conditions evaluated per row, missing indexes on the tenant column, policies with subqueries on other tables, and operators that aren't leakproof and so lose their index. I lead indexes with `tenant_id`, wrap settings in a scalar subquery, keep policies simple and test plans as the application role.

**Q: (Senior) Is RLS enough for tenant isolation in a regulated industry?**
A: It's a strong second layer, not complete isolation. Tenants still share storage, backups, encryption keys and the risk of a superuser mistake. For strict requirements, I'd give large or regulated tenants their own database or cluster with separate keys, and keep RLS for the shared pool. I'd also require tests proving that a request without a tenant returns nothing.

## 8. Practice

- [ ] Add RLS to a small multi-tenant schema and write tests for read, insert, update and a missing tenant.
- [ ] Show that a normal view bypasses RLS, then fix it with `security_invoker`.
- [ ] Compare the plan of a tenant query with the index order `(tenant_id, created_at)` and `(created_at, tenant_id)`.
- [ ] Write a query that lists tables with a `tenant_id` column but without RLS.
- [ ] Connect with `sslmode=verify-full` and then with a wrong host name, and read the error.

## 9. Quick Revision

> [!TIP]
> RLS: **`ENABLE` + `FORCE` + policy** with `USING` (existing rows) and `WITH CHECK` (new rows). No policy = no rows. Owner, superuser and `BYPASSRLS` skip it. Tenant via **`SET LOCAL`** + `current_setting(..., true)`. Views: `security_invoker`. Index `tenant_id` first. TLS: `hostssl` + **`verify-full`**. Never run the app as owner or superuser.

**References:** PostgreSQL 17 docs: "Row Security Policies", "CREATE POLICY", "Secure TCP/IP Connections with SSL"; pgAudit documentation

---
*PostgreSQL Handbook — chapter 30.*
