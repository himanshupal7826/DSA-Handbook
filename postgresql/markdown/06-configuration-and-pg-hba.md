# 06 · Configuration & pg_hba.conf

> **In one line:** Settings come from several places with a clear order of priority, and pg_hba.conf decides who may connect by reading rules from top to bottom.

---

## 1. Overview

Two files control a PostgreSQL server. **`postgresql.conf`** holds settings such as memory and logging. **`pg_hba.conf`** (host-based authentication) lists who may connect, from where and how they prove who they are.

This chapter covers the mechanics: changing a setting, knowing whether it took effect and writing safe access rules. Which values to choose for performance is the subject of [chapter 20](topic.html?p=20-server-tuning).

## 2. Core Concepts

- **GUC.** The internal name for a setting, short for Grand Unified Configuration. You will see it in docs and forums.
- **Context.** How a setting can be changed: in a session (`user`), by reloading (`sighup`) or only by restarting (`postmaster`).
- **`ALTER SYSTEM`.** Writes a setting to `postgresql.auto.conf`, which overrides `postgresql.conf`.
- **Reload.** The server re-reads its files without dropping connections.
- **Per-role and per-database settings.** Defaults attached with `ALTER ROLE ... SET` or `ALTER DATABASE ... SET`.
- **`SET LOCAL`.** A change that ends with the current transaction.
- **First match wins.** `pg_hba.conf` is read from the top, and only the first matching line is used.

## 3. Hands-On

### Find a setting and how to change it

```sql
SELECT name, setting, unit, context, source
FROM pg_settings
WHERE name IN ('work_mem', 'shared_buffers', 'log_min_duration_statement', 'max_connections')
ORDER BY name;
```

Result:

```text
            name            | setting | unit |  context   |       source
----------------------------+---------+------+------------+--------------------
 log_min_duration_statement | -1      | ms   | superuser  | default
 max_connections            | 100     |      | postmaster | configuration file
 shared_buffers             | 16384   | 8kB  | postmaster | configuration file
 work_mem                   | 4096    | kB   | user       | default
(4 rows)
```

`context` tells you the cost of a change. `user` means any session can set it, `superuser` needs the privilege, `sighup` needs a reload and `postmaster` needs a restart. Mind the units: `shared_buffers` is counted in 8 kB pages, so 16384 is 128 MB. `SHOW shared_buffers` prints the readable value.

### Change it for a session or a transaction

```sql
SET work_mem = '64MB';
BEGIN;
SET LOCAL work_mem = '256MB';
SHOW work_mem;
COMMIT;
SHOW work_mem;
```

Result:

```text
 work_mem
----------
 256MB
(1 row)

 work_mem
----------
 64MB
(1 row)
```

`SET LOCAL` is the safe way to give one heavy report more memory. It can't leak into the next user of a pooled connection.

### Change it for the whole server

```sql
ALTER SYSTEM SET log_min_duration_statement = '500ms';
SELECT pg_reload_conf();

-- undo
ALTER SYSTEM RESET log_min_duration_statement;
```

`ALTER SYSTEM` needs superuser rights, or a grant on that one setting since version 15. Managed services don't offer it and use a "parameter group" in their console instead.

### Check that a change took effect

After a reload, these two queries answer "why is my setting ignored?". The first lists settings waiting for a restart.

```sql
SELECT name, setting FROM pg_settings WHERE pending_restart;
SELECT count(*) AS config_file_errors FROM pg_file_settings WHERE error IS NOT NULL;
```

Result:

```text
 name | setting
------+---------
(0 rows)

 config_file_errors
--------------------
                  0
(1 row)
```

Zero rows and zero errors mean the files are clean. When something is wrong, `pg_file_settings` shows the file, the line and the message.

### Read the access rules

The server shows the rules it parsed, so you don't need access to its disk.

```sql
SELECT rule_number, type, database, user_name, address, auth_method
FROM pg_hba_file_rules ORDER BY rule_number;
```

Result:

```text
 rule_number | type  |   database    | user_name |  address  |  auth_method
-------------+-------+---------------+-----------+-----------+---------------
           1 | local | {all}         | {all}     |           | trust
           2 | host  | {all}         | {all}     | 127.0.0.1 | trust
           3 | host  | {all}         | {all}     | ::1       | trust
           4 | local | {replication} | {all}     |           | trust
           5 | host  | {replication} | {all}     | 127.0.0.1 | trust
           6 | host  | {replication} | {all}     | ::1       | trust
           7 | host  | {all}         | {all}     | all       | scram-sha-256
(7 rows)
```

### Write a safe pg_hba.conf

```text
# TYPE   DATABASE      USER         ADDRESS          METHOD
local    all           postgres                      peer
local    all           all                           scram-sha-256
host     all           all          127.0.0.1/32     scram-sha-256
hostssl  shop          app          10.0.0.0/16      scram-sha-256
hostssl  replication   replicator   10.0.1.0/24      scram-sha-256
host     all           all          0.0.0.0/0        reject
```

- `local` is the Unix socket, `host` is TCP with or without TLS, and `hostssl` is TCP with TLS only.
- `all` in the database column does **not** include replication connections. They need their own line.
- After editing, run `SELECT pg_reload_conf();`. Existing connections stay open. The rules apply to new ones.

## 4. How It Works

### Priority of settings

The most specific source wins. Later boxes override earlier ones.

```svg
<svg viewBox="0 0 760 329" width="100%" font-family="ui-sans-serif,system-ui,sans-serif" font-size="12.5" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="A value set further down overrides the ones above">
<defs><marker id="p06_6" markerWidth="9" markerHeight="9" refX="7" refY="3" orient="auto"><path d="M0,0 L7,3 L0,6 Z" fill="#64748b"/></marker><marker id="p06_6b" markerWidth="9" markerHeight="9" refX="0" refY="3" orient="auto"><path d="M7,0 L0,3 L7,6 Z" fill="#64748b"/></marker></defs>
<text x="380" y="20" text-anchor="middle" fill="#64748b" font-size="13">A value set further down overrides the ones above</text>
<rect x="10" y="34" width="740" height="33" rx="8" fill="#f8fafc" stroke="#64748b"/>
<text x="380" y="54" text-anchor="middle" fill="#1e293b" font-weight="600">Built-in default</text>
<line x1="380" y1="81" x2="380" y2="105" stroke="#64748b" marker-end="url(#p06_6)"/>
<rect x="10" y="111" width="237" height="50" rx="8" fill="#eff6ff" stroke="#2563eb"/>
<text x="129" y="140" text-anchor="middle" fill="#1e293b" font-weight="600">postgresql.conf</text>
<rect x="261" y="111" width="237" height="50" rx="8" fill="#eff6ff" stroke="#2563eb"/>
<text x="380" y="132" text-anchor="middle" fill="#1e293b" font-weight="600">postgresql.auto.conf</text>
<text x="380" y="148" text-anchor="middle" fill="#475569" font-size="11">written by ALTER SYSTEM</text>
<rect x="513" y="111" width="237" height="50" rx="8" fill="#eff6ff" stroke="#2563eb"/>
<text x="631" y="140" text-anchor="middle" fill="#1e293b" font-weight="600">Server start options</text>
<line x1="380" y1="175" x2="380" y2="199" stroke="#64748b" marker-end="url(#p06_6)"/>
<rect x="10" y="205" width="237" height="33" rx="8" fill="#ecfdf5" stroke="#059669"/>
<text x="129" y="226" text-anchor="middle" fill="#1e293b" font-weight="600">ALTER DATABASE SET</text>
<rect x="261" y="205" width="237" height="33" rx="8" fill="#ecfdf5" stroke="#059669"/>
<text x="380" y="226" text-anchor="middle" fill="#1e293b" font-weight="600">ALTER ROLE SET</text>
<rect x="513" y="205" width="237" height="33" rx="8" fill="#ecfdf5" stroke="#059669"/>
<text x="631" y="226" text-anchor="middle" fill="#1e293b" font-weight="600">ALTER ROLE IN DATABASE SET</text>
<line x1="380" y1="252" x2="380" y2="276" stroke="#64748b" marker-end="url(#p06_6)"/>
<rect x="10" y="282" width="363" height="33" rx="8" fill="#fff7ed" stroke="#d97706"/>
<text x="192" y="302" text-anchor="middle" fill="#1e293b" font-weight="600">SET in the session</text>
<rect x="387" y="282" width="363" height="33" rx="8" fill="#fff7ed" stroke="#d97706"/>
<text x="568" y="302" text-anchor="middle" fill="#1e293b" font-weight="600">SET LOCAL in a transaction</text>
</svg>
```

Within a row, options further right also win. `pg_settings.source` tells you which layer the current value came from.

This shows the role-level layer in action. The role setting is picked up by a *new* session, not the current one.

```sql
CREATE ROLE ch06_report LOGIN;
ALTER ROLE ch06_report SET statement_timeout = '30s';
SELECT rolname, rolconfig FROM pg_roles WHERE rolname = 'ch06_report';
DROP ROLE ch06_report;
```

Result:

```text
   rolname   |        rolconfig
-------------+-------------------------
 ch06_report | {statement_timeout=30s}
(1 row)
```

### How a connection is checked

1. The server listens on the interfaces in `listen_addresses`. The packaged default is `localhost`, so remote clients get "connection refused" until you change it and restart.
2. It scans `pg_hba.conf` from the top for the first line that matches the connection type, database, user and address.
3. That line's method is used. If it fails, the connection is rejected. PostgreSQL **doesn't** try the next line.
4. If no line matches, the client sees "no pg_hba.conf entry".

| Method | Meaning |
|---|---|
| `scram-sha-256` | Password check that never sends the password. The right default |
| `md5` | Older and weaker. Deprecated since version 18 |
| `peer` | Operating system user must match the role. Socket only |
| `cert` | Client TLS certificate |
| `ldap`, `gss` | Central company login |
| `trust` | No check at all. Only for throwaway local setups |
| `reject` | Refuse |

## 5. In Production

- **Keep configuration in version control** and put your changes in a file under `conf.d/`, loaded with `include_dir`. Avoid mixing this with `ALTER SYSTEM`, which silently wins.
- **Know the restart-only settings** and set them before launch: `shared_buffers`, `max_connections`, `wal_level`, `shared_preload_libraries` and `huge_pages`.
- **Turn on useful logging** from day one:

```text
log_min_duration_statement = 500ms
log_lock_waits = on
log_checkpoints = on
log_autovacuum_min_duration = 10s
log_temp_files = 10MB
log_line_prefix = '%m [%p] %q%u@%d/%a '
```

- **Set guard rails:** `idle_in_transaction_session_timeout = '60s'` for the server, and `statement_timeout` per role. A global `statement_timeout` also kills backups and long index builds.
- **Require TLS with `hostssl`** on any network you don't fully control, and keep address ranges narrow.

## 6. Common Mistakes

1. ⚠️ **Editing the file and forgetting to reload.** Fix: run `SELECT pg_reload_conf();`, then check `pg_settings`.
2. ⚠️ **Editing a file the server doesn't use.** Fix: `SHOW config_file;` and `SHOW hba_file;`.
3. ⚠️ **A broad rule above a strict one.** The first match wins, so the strict rule never applies. Fix: put specific lines first.
4. ⚠️ **`trust` with `0.0.0.0/0`.** Exposed servers are found and wiped by bots. Fix: use `scram-sha-256` and narrow ranges.
5. ⚠️ **A setting that won't change.** `postgresql.auto.conf` or an `ALTER ROLE` overrides it. Fix: look at `source` and `sourcefile` in `pg_settings`.

## 7. Interview Questions

**Q: You changed `shared_buffers` in postgresql.conf and reloaded, but nothing changed. Why?**
A: It has `postmaster` context, so it needs a full restart. `pg_settings.pending_restart` would show `true` after the reload.

**Q: What is the difference between reload and restart?**
A: A reload makes the server re-read its files and keeps all connections. A restart stops it, drops connections and allocates shared memory again. Only some settings need a restart.

**Q: How does PostgreSQL evaluate pg_hba.conf?**
A: From top to bottom, using the first line that matches connection type, database, user and address. If that method fails, the connection is refused. It never falls through to another line.

**Q: What is the difference between `SET` and `SET LOCAL`?**
A: `SET` lasts until the session ends, or is undone if its transaction rolls back. `SET LOCAL` lasts only until the current transaction ends. Behind a transaction pooler, only `SET LOCAL` is safe.

**Q: Why might remote clients be refused even with a correct pg_hba.conf?**
A: `listen_addresses` may still be `localhost`, so the server isn't listening on that interface. A firewall or security group is the other usual cause. In both cases the request never reaches `pg_hba.conf`.

**Q: How can you give one report more memory without touching the server?**
A: Run `SET LOCAL work_mem = '256MB'` inside its transaction, or attach the setting to the reporting role with `ALTER ROLE`.

**Q: (Senior) How do you roll out configuration changes safely?**
A: Keep the files in version control and apply them with automation. Change one thing at a time with a metric to watch, apply to a standby or staging first, and check `pg_file_settings` for errors before reloading. For restart-only settings, I'd restart standbys first and then fail over. `max_connections` is an exception: raise it on standbys before the primary, because a standby with a lower value can't keep up with replay.

**Q: (Senior) Why prefer SCRAM over md5?**
A: With `md5`, the stored hash is itself enough to log in, so a leaked hash is as good as a password. SCRAM stores a salted, iterated verifier and proves both sides know the secret without sending it. Migration means setting `password_encryption`, resetting passwords and then changing the rules.

## 8. Practice

- [ ] List every setting on your server that isn't at its default: `SELECT name, setting, source FROM pg_settings WHERE source NOT IN ('default','override');`.
- [ ] Turn on slow-query logging at 100 ms, run `SELECT pg_sleep(0.2)` and find it in the log.
- [ ] Add a typo to a test server's config, reload, and find it with `pg_file_settings`.
- [ ] Write rules that let `app` in only from one subnet with TLS.
- [ ] Set `work_mem` at server, role, session and transaction level and predict each `SHOW`.

## 9. Quick Revision

> [!TIP]
> Priority: default < `postgresql.conf` < `postgresql.auto.conf` < database < role < session < `SET LOCAL`. Check `pg_settings` (`context`, `source`, `pending_restart`) and `pg_file_settings`. Reload: `SELECT pg_reload_conf()`. `pg_hba.conf`: **first match wins, no fall-through**. Use `hostssl` + `scram-sha-256`, never `trust` on a network.

**References:** PostgreSQL 17 docs: "Server Configuration", "Client Authentication"

---
*PostgreSQL Handbook — chapter 06.*
