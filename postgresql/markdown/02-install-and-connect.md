# 02 · Install PostgreSQL & Connect

> **In one line:** Install the server, start it, create a role and a database, and connect, with fixes for the errors everyone hits first.

---

## 1. Overview

A working setup has four parts: the **server** is installed, a **data directory** has been initialized, the server is **running**, and you have a **role** and a **database** to connect with. Most "it doesn't work" problems come from one of these being missing, so this chapter checks each in turn.

For learning, Docker is the quickest route and the easiest to throw away. For daily development on a laptop, a native install is convenient. For production, use your provider's managed service or the official packages for your Linux distribution.

## 2. Core Concepts

- **Data directory (`PGDATA`).** The folder that holds everything: tables, WAL and configuration. `initdb` creates it. Never edit or delete files in it by hand.
- **Superuser.** A role that bypasses every permission check. Linux packages and Docker create one called `postgres`. Homebrew uses your macOS username instead.
- **Unix socket or TCP.** With no host given, clients on the same machine use a socket file. With `-h localhost` they use TCP. The two can have different authentication rules.
- **Peer authentication.** The Linux default for sockets: the operating system user `alice` may log in only as the database role `alice`.
- **Default database.** If you name no database, the client tries one with the same name as your role.
- **Connection string.** One URL that holds it all: `postgresql://user:password@host:5432/dbname`.

## 3. Hands-On

### Option A: Docker

```bash
docker run -d --name pg \
  -e POSTGRES_PASSWORD=devpass \
  -p 127.0.0.1:5432:5432 \
  -v pgdata:/var/lib/postgresql/data \
  postgres:17

docker exec -it pg psql -U postgres
```

The named volume `pgdata` keeps your data when the container is removed. Binding to `127.0.0.1` keeps the port off your network. For version 18 and later, mount the volume at `/var/lib/postgresql` instead, because the image moved its data directory.

This Compose file does the same for a project and waits until the server is ready.

```yaml
services:
  db:
    image: postgres:17
    environment:
      POSTGRES_USER: app
      POSTGRES_PASSWORD: devpass
      POSTGRES_DB: shop
    ports: ["127.0.0.1:5432:5432"]
    volumes: ["pgdata:/var/lib/postgresql/data"]
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U app -d shop"]
      interval: 5s
      retries: 10
volumes:
  pgdata:
```

> [!WARNING]
> The `POSTGRES_*` variables apply only when the volume is empty. If you change the password later, the old one still works until you run `ALTER ROLE` or delete the volume.

### Option B: macOS

```bash
brew install postgresql@17
brew services start postgresql@17
echo 'export PATH="$(brew --prefix)/opt/postgresql@17/bin:$PATH"' >> ~/.zshrc
createdb "$USER"     # so that plain "psql" works
psql
```

Versioned formulas aren't put on your `PATH`, which is why the third line matters.

### Option C: Ubuntu or Debian

Distribution packages often lag behind, so add the official repository.

```bash
sudo apt install -y postgresql-common
sudo /usr/share/postgresql-common/pgdg/apt.postgresql.org.sh
sudo apt install -y postgresql-17
sudo -u postgres psql
```

The package creates the data directory, starts the server and registers it with systemd. Configuration is in `/etc/postgresql/17/main/`, and data is in `/var/lib/postgresql/17/main/`.

### Option D: Windows

Use the graphical installer linked from postgresql.org. It sets up the server as a Windows service and asks for a `postgres` password. Or install WSL and follow Option C, which matches most production servers more closely.

### Create a role and a database

Don't build applications on the superuser. Create a login role that owns its own database.

```sql
CREATE ROLE ch02_app LOGIN PASSWORD 'change-me';
CREATE DATABASE ch02_shop OWNER ch02_app;
```

Check that both exist.

```sql
SELECT rolname, rolcanlogin, rolsuper FROM pg_roles WHERE rolname = 'ch02_app';
SELECT datname, pg_get_userbyid(datdba) AS owner, pg_encoding_to_char(encoding) AS encoding
FROM pg_database WHERE datname = 'ch02_shop';
```

Result:

```text
 rolname  | rolcanlogin | rolsuper
----------+-------------+----------
 ch02_app | t           | f
(1 row)

  datname  |  owner   | encoding
-----------+----------+----------
 ch02_shop | ch02_app | UTF8
(1 row)
```

Then connect as that role over TCP.

```bash
psql "postgresql://ch02_app:change-me@localhost:5432/ch02_shop"
```

Clean up the practice objects when you are done.

```sql
DROP DATABASE ch02_shop;
DROP ROLE ch02_app;
```

### Connect from code

```python
import psycopg  # pip install "psycopg[binary]"

with psycopg.connect("postgresql://app:devpass@localhost:5432/shop") as conn:
    row = conn.execute("SELECT now(), %s::int + 1", (41,)).fetchone()
    print(row)
```

```go
// go get github.com/jackc/pgx/v5
pool, err := pgxpool.New(ctx, "postgres://app:devpass@localhost:5432/shop")
if err != nil {
	log.Fatal(err)
}
defer pool.Close()

var answer int
err = pool.QueryRow(ctx, "SELECT $1::int + 1", 41).Scan(&answer)
```

Both send values separately from the SQL text, which prevents SQL injection. Never build queries by joining strings.

## 4. How It Works

```svg
<svg viewBox="0 0 760 98" width="100%" font-family="ui-sans-serif,system-ui,sans-serif" font-size="12.5" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="What must be true before a connection succeeds">
<defs><marker id="p02_10" markerWidth="9" markerHeight="9" refX="7" refY="3" orient="auto"><path d="M0,0 L7,3 L0,6 Z" fill="#64748b"/></marker><marker id="p02_10b" markerWidth="9" markerHeight="9" refX="0" refY="3" orient="auto"><path d="M7,0 L0,3 L7,6 Z" fill="#64748b"/></marker></defs>
<text x="380" y="20" text-anchor="middle" fill="#64748b" font-size="13">What must be true before a connection succeeds</text>
<rect x="10" y="34" width="121" height="50" rx="8" fill="#eff6ff" stroke="#2563eb"/>
<text x="70" y="54" text-anchor="middle" fill="#1e293b" font-weight="600">1. Running</text>
<text x="70" y="72" text-anchor="middle" fill="#475569" font-size="11">pg_isready</text>
<line x1="134" y1="59" x2="162" y2="59" stroke="#64748b" marker-end="url(#p02_10)"/>
<rect x="165" y="34" width="121" height="50" rx="8" fill="#eff6ff" stroke="#2563eb"/>
<text x="225" y="54" text-anchor="middle" fill="#1e293b" font-weight="600">2. Reachable</text>
<text x="225" y="72" text-anchor="middle" fill="#475569" font-size="11">host and port</text>
<line x1="289" y1="59" x2="317" y2="59" stroke="#64748b" marker-end="url(#p02_10)"/>
<rect x="320" y="34" width="121" height="50" rx="8" fill="#eff6ff" stroke="#2563eb"/>
<text x="380" y="54" text-anchor="middle" fill="#1e293b" font-weight="600">3. Allowed</text>
<text x="380" y="72" text-anchor="middle" fill="#475569" font-size="11">pg_hba.conf</text>
<line x1="443" y1="59" x2="471" y2="59" stroke="#64748b" marker-end="url(#p02_10)"/>
<rect x="474" y="34" width="121" height="50" rx="8" fill="#eff6ff" stroke="#2563eb"/>
<text x="535" y="54" text-anchor="middle" fill="#1e293b" font-weight="600">4. Password</text>
<text x="535" y="72" text-anchor="middle" fill="#475569" font-size="11">SCRAM check</text>
<line x1="598" y1="59" x2="626" y2="59" stroke="#64748b" marker-end="url(#p02_10)"/>
<rect x="629" y="34" width="121" height="50" rx="8" fill="#ecfdf5" stroke="#059669"/>
<text x="690" y="54" text-anchor="middle" fill="#1e293b" font-weight="600">5. Database</text>
<text x="690" y="72" text-anchor="middle" fill="#475569" font-size="11">exists, CONNECT</text>
</svg>
```

Each step has its own error message, so the message tells you where you stopped:

| Error | Failed step | Fix |
|---|---|---|
| `connection refused` | 1 or 2 | Start the server, or correct the host and port |
| `could not connect ... .s.PGSQL.5432 ... No such file` | 1 or 2 | The server isn't running, or its socket is elsewhere. Try `-h localhost` |
| `no pg_hba.conf entry for host` | 3 | Add a rule ([chapter 6](topic.html?p=06-configuration-and-pg-hba)) |
| `Peer authentication failed` | 3 | Use `sudo -u postgres psql`, or connect with `-h localhost` |
| `password authentication failed` | 4 | Wrong password or role, or an old Docker volume |
| `role "alice" does not exist` | 4 | Pass `-U postgres`, or create the role |
| `database "alice" does not exist` | 5 | Pass `-d postgres`, or run `createdb` |

### Find out where everything lives

The server can report its own paths, which settles most "which config file is it using?" questions.

```sql
SELECT name, setting FROM pg_settings
WHERE name IN ('data_directory', 'config_file', 'hba_file', 'port', 'unix_socket_directories')
ORDER BY name;
```

Result:

```text
          name           |                 setting
-------------------------+------------------------------------------
 config_file             | /var/lib/postgresql/data/postgresql.conf
 data_directory          | /var/lib/postgresql/data
 hba_file                | /var/lib/postgresql/data/pg_hba.conf
 port                    | 5432
 unix_socket_directories | /var/run/postgresql
(5 rows)
```

## 5. In Production

- **Use packages from the PostgreSQL project** (PGDG) on Linux, so you get minor releases on the day they ship.
- **Pin the major version** in images and scripts: `postgres:17`, never `postgres:latest`. A surprise major version won't start on your existing data.
- **Initialize with checksums.** `initdb --data-checksums` detects disk corruption. Version 18 turns it on by default, and earlier versions need the flag.
- **Choose the locale once.** Collation affects sort order and text indexes. An operating system upgrade can change the sort order and silently damage those indexes, so reindex when PostgreSQL warns about a collation version mismatch.
- **Keep secrets out of URLs in shell history.** Use a `~/.pgpass` file or your platform's secret store.
- **Never expose port 5432 to the internet.** Use a private network, a VPN or an SSH tunnel.

```bash
# reach a private server through a bastion host
ssh -N -L 5433:db.internal:5432 me@bastion
psql -h localhost -p 5433 -U app shop
```

## 6. Common Mistakes

1. ⚠️ **Two servers on port 5432.** A Homebrew server and a Docker container can both be running, and you connect to the wrong one. Fix: run `lsof -i :5432`, then map Docker to another port such as `5433:5432`.
2. ⚠️ **Running the app as `postgres`.** One injection bug then owns the whole server. Fix: use a separate role per application.
3. ⚠️ **No Docker volume.** Removing the container removes the data. Fix: always mount one.
4. ⚠️ **Copying the data directory as a backup** while the server runs. The copy is inconsistent. Fix: use `pg_dump` or `pg_basebackup` ([chapter 25](topic.html?p=25-backup-and-pitr)).
5. ⚠️ **Setting authentication to `trust` to silence an error.** Anyone who can reach the port gets in. Fix: correct the password or the rule.

## 7. Interview Questions

**Q: What does `initdb` do?**
A: It creates a new data directory: system catalogs, the template databases, default configuration files and the first superuser. You run it once per cluster. Packages and Docker images run it for you.

**Q: A colleague gets "connection refused". What do you check?**
A: That means nothing accepted the connection at that address. I check that the server is running with `pg_isready`, that the host and port are right, and that `listen_addresses` covers that interface. In Docker I also check the port mapping. It isn't a password problem, because the connection never got that far.

**Q: Why does `psql` work with sudo -u postgres but not as your own user?**
A: Linux packages use peer authentication on the local socket, which maps your operating system user to a database role of the same name. Your user has no matching role. Create one, or connect over TCP with a password.

**Q: What is the difference between connecting with and without `-h localhost`?**
A: Without a host, the client uses a Unix socket. With `-h localhost`, it uses TCP. They match different lines in `pg_hba.conf`, so one can ask for a password while the other doesn't.

**Q: You changed `POSTGRES_PASSWORD` and restarted the container, but the old password still works. Why?**
A: The variable is read only when the data directory is first created. The volume already holds an initialized cluster with the old password. Change it with `ALTER ROLE ... PASSWORD`.

**Q: Why pin the major version in a Docker image tag?**
A: The data directory belongs to one major version. If `latest` moves from 17 to 18, the new server refuses to start on the old files.

**Q: (Senior) What would you decide before initializing a production cluster?**
A: Things that are hard to change later: data checksums, encoding and collation provider, and where data and WAL are stored. I'd use UTF-8 and consider the ICU or built-in collation provider, so sort order doesn't depend on the operating system's C library.

**Q: (Senior) Would you run production PostgreSQL in containers?**
A: It works if storage, failover and backups are handled properly, usually by a Kubernetes operator such as CloudNativePG on reliable volumes. Without that expertise, a managed service or plain virtual machines are safer. The container isn't the hard part. Durable storage and failover are.

## 8. Practice

- [ ] Start PostgreSQL in Docker with a named volume, create a table, remove the container, recreate it and confirm the table is still there.
- [ ] Create a role and a database, then connect with a full connection URL.
- [ ] Trigger three different errors from the table above on purpose and read each message.
- [ ] Find the data directory and config file of your server using SQL only.
- [ ] Connect from your favourite language with a parameterized query.

## 9. Quick Revision

> [!TIP]
> Setup = **install → initdb → start → create role and database → connect**. Docker: use a named volume, pin `postgres:17`, bind to `127.0.0.1`. No host = Unix socket (often peer auth). `-h localhost` = TCP with a password. "Refused" = server or port. "no pg_hba entry" = access rule. "authentication failed" = password or role.

**References:** PostgreSQL 17 docs: "Getting Started", "Server Setup and Operation"; Docker Hub: postgres official image

---
*PostgreSQL Handbook — chapter 02.*
