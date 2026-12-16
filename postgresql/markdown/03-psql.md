# 03 · psql: The Command-Line Client

> **In one line:** psql ships with every PostgreSQL install, and a dozen meta-commands cover most of what you would open a GUI for.

---

## 1. Overview

`psql` is the official command-line client. It runs SQL, describes objects, imports files and drives scripts. It is also the one tool you can count on at 3 a.m. over SSH, so it pays to know it well.

You type two kinds of input. **SQL** ends with a semicolon and goes to the server. **Meta-commands** start with a backslash, need no semicolon and are handled by psql itself.

## 2. Core Concepts

- **Meta-command.** A client command such as `\dt`. Most of them run catalog queries for you.
- **The prompt tells you the state.** `shop=>` is ready for a statement, `shop->` means an unfinished one, `shop=*>` means you're in a transaction, and `shop=!>` means that transaction has failed. Superusers see `#` instead of `>`.
- **Expanded output.** `\x auto` turns wide rows into one line per column.
- **Variables.** `:name` inserts a value as is, `:'name'` as a quoted string and `:"name"` as a quoted identifier.
- **`.psqlrc`.** A file of commands run at every start.
- **`\copy`.** Loads and exports files on *your* machine, with your permissions ([chapter 13](topic.html?p=13-copy-and-bulk-loading)).

## 3. Hands-On

### The commands worth memorizing

| Command | Shows or does |
|---|---|
| `\l` | Databases |
| `\c shop` | Connect to another database |
| `\dt` and `\dt sales.*` | Tables, here or in one schema |
| `\d orders` | Columns, indexes, constraints and triggers of a table |
| `\d+ orders` | The same, plus storage details and comments |
| `\di+` | Indexes with their sizes |
| `\dn`, `\df`, `\dv` | Schemas, functions, views |
| `\du` | Roles |
| `\dx` | Installed extensions |
| `\sf my_func` | Source of a function |
| `\x auto` | Expanded output when rows are wide |
| `\timing on` | Elapsed time of each statement |
| `\e` | Edit the last query in your editor |
| `\i file.sql` | Run a file |
| `\g` and `\watch 2` | Run again, once or every 2 seconds |
| `\h CREATE INDEX` | Syntax help for a SQL command |
| `\?` | List all meta-commands |
| `\q` | Quit |

### Describe a table

```sql
CREATE TABLE customers (id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, email text UNIQUE NOT NULL);
CREATE TABLE orders (
  id          bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  customer_id bigint NOT NULL REFERENCES customers,
  status      text NOT NULL DEFAULT 'open' CHECK (status IN ('open','paid','void')),
  total       numeric(10,2) NOT NULL
);
CREATE INDEX orders_open_idx ON orders (customer_id) WHERE status = 'open';
INSERT INTO customers (email) SELECT 'user' || n || '@example.com' FROM generate_series(1, 3) n;
INSERT INTO orders (customer_id, status, total) VALUES (1,'open',20), (1,'paid',35.5), (2,'open',12);
```

`\d` is the command you will use most. One screen shows everything that affects a query on the table.

```sql
\d orders
```

Result:

```text
                               Table "public.orders"
   Column    |     Type      | Collation | Nullable |           Default
-------------+---------------+-----------+----------+------------------------------
 id          | bigint        |           | not null | generated always as identity
 customer_id | bigint        |           | not null |
 status      | text          |           | not null | 'open'::text
 total       | numeric(10,2) |           | not null |
Indexes:
    "orders_pkey" PRIMARY KEY, btree (id)
    "orders_open_idx" btree (customer_id) WHERE status = 'open'::text
Check constraints:
    "orders_status_check" CHECK (status = ANY (ARRAY['open'::text, 'paid'::text, 'void'::text]))
Foreign-key constraints:
    "orders_customer_id_fkey" FOREIGN KEY (customer_id) REFERENCES customers(id)
```

### Read wide rows

```sql
\x on
SELECT * FROM orders WHERE id = 2;
\x off
```

Result:

```text
-[ RECORD 1 ]------
id          | 2
customer_id | 1
status      | paid
total       | 35.50
```

### Use variables safely

`:'status'` quotes the value correctly, so a stray apostrophe can't break the query.

```sql
\set status open
SELECT id, total FROM orders WHERE status = :'status';
```

Result:

```text
 id | total
----+-------
  1 | 20.00
  3 | 12.00
(2 rows)
```

### Save a result into a variable

`\gset` stores each column of a one-row result in a variable of the same name.

```sql
SELECT count(*) AS n, sum(total) AS amount FROM orders \gset
\echo There are :n orders worth :amount
```

Result:

```text
There are 3 orders worth 67.50
```

### Generate and run SQL with \gexec

`\gexec` runs every cell of the result as a new statement. It's the cleanest way to repeat a command over many objects.

```sql
SELECT format('ANALYZE %I.%I', schemaname, tablename)
FROM pg_tables WHERE schemaname = 'public' \gexec
SELECT relname, reltuples FROM pg_class WHERE relname IN ('orders','customers') ORDER BY relname;
```

Result:

```text
  relname  | reltuples
-----------+-----------
 customers |         3
 orders    |         3
(2 rows)
```

### See the queries behind meta-commands

Start psql with `-E` (or run `\set ECHO_HIDDEN on`) and it prints the catalog query behind each `\d`. This is the best way to learn the system catalogs.

### Run scripts that stop on error

By default psql carries on after an error, which is dangerous for migrations. These flags fix that.

```bash
psql -X -v ON_ERROR_STOP=1 --single-transaction -d shop -f migration.sql
```

- `-X` skips `.psqlrc`, so personal settings can't change the result.
- `ON_ERROR_STOP=1` stops at the first error and returns exit code 3.
- `--single-transaction` wraps the file in one transaction, so a failure leaves nothing behind.

For a value you can use in a shell script, ask for unaligned output without headers.

```bash
rows=$(psql -X -At -d shop -c "SELECT count(*) FROM orders")
psql -X --csv -d shop -c "SELECT * FROM orders" > orders.csv
```

## 4. How It Works

```svg
<svg viewBox="0 0 760 209" width="100%" font-family="ui-sans-serif,system-ui,sans-serif" font-size="12.5" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Who handles what you type">
<defs><marker id="p03_8" markerWidth="9" markerHeight="9" refX="7" refY="3" orient="auto"><path d="M0,0 L7,3 L0,6 Z" fill="#64748b"/></marker><marker id="p03_8b" markerWidth="9" markerHeight="9" refX="0" refY="3" orient="auto"><path d="M7,0 L0,3 L7,6 Z" fill="#64748b"/></marker></defs>
<text x="380" y="20" text-anchor="middle" fill="#64748b" font-size="13">Who handles what you type</text>
<rect x="10" y="34" width="353" height="50" rx="8" fill="#f8fafc" stroke="#64748b"/>
<text x="186" y="63" text-anchor="middle" fill="#1e293b" font-weight="600">You type a line</text>
<line x1="366" y1="59" x2="394" y2="59" stroke="#64748b" marker-end="url(#p03_8)"/>
<rect x="397" y="34" width="353" height="50" rx="8" fill="#eff6ff" stroke="#2563eb"/>
<text x="574" y="54" text-anchor="middle" fill="#1e293b" font-weight="600">psql checks</text>
<text x="574" y="72" text-anchor="middle" fill="#475569" font-size="11">the first character</text>
<line x1="380" y1="98" x2="380" y2="122" stroke="#64748b" marker-end="url(#p03_8)"/>
<rect x="10" y="128" width="363" height="67" rx="8" fill="#fff7ed" stroke="#d97706"/>
<text x="192" y="148" text-anchor="middle" fill="#1e293b" font-weight="600">Starts with a backslash</text>
<text x="192" y="166" text-anchor="middle" fill="#475569" font-size="11">psql acts, often by running</text>
<text x="192" y="182" text-anchor="middle" fill="#475569" font-size="11">its own catalog query</text>
<rect x="387" y="128" width="363" height="67" rx="8" fill="#ecfdf5" stroke="#059669"/>
<text x="568" y="148" text-anchor="middle" fill="#1e293b" font-weight="600">SQL up to a semicolon</text>
<text x="568" y="166" text-anchor="middle" fill="#475569" font-size="11">sent to the server</text>
<text x="568" y="182" text-anchor="middle" fill="#475569" font-size="11">result formatted by psql</text>
</svg>
```

psql keeps SQL in a **query buffer** until it sees a semicolon or a command such as `\g`. If your prompt shows `->` or `'>`, the buffer is still open: you missed a semicolon or a closing quote. Press Ctrl+C, or type `\r` to clear it.

Because files and meta-commands are handled on the client, they work with managed databases, where you have no access to the server's disk.

### Connection settings

psql and every libpq-based driver read the same sources, in this order: command-line options or the URL, then environment variables (`PGHOST`, `PGUSER`, `PGDATABASE`), then a service file, then defaults. Passwords can come from `~/.pgpass`, which must have mode `0600`:

```text
# host:port:database:user:password
db.internal:5432:shop:app:s3cret
```

A service file, `~/.pg_service.conf`, names whole connections. After this, `psql service=staging` is enough.

```text
[staging]
host=staging.internal
dbname=shop
user=app
```

## 5. In Production

### A useful .psqlrc

```text
\set QUIET 1
\pset null '∅'
\x auto
\timing on
\set HISTSIZE 10000
\set HISTFILE ~/.psql_history- :DBNAME
\set ON_ERROR_ROLLBACK interactive
\set PROMPT1 '%n@%m/%/%R%x%# '
\unset QUIET
```

`\pset null` makes NULL visible, so you can tell it from an empty string. `ON_ERROR_ROLLBACK interactive` sets a savepoint before each statement, so a typo no longer ruins a long transaction. The prompt shows which server you are on, which helps you avoid running a test command in production.

### Habits for a live server

- Run `BEGIN;` before any manual `UPDATE` or `DELETE`, check the row count, and then `COMMIT` or `ROLLBACK`.
- Set `SET statement_timeout = '5s';` before exploring.
- Connect with a read-only role by default.
- Don't leave a session idle inside a transaction. It blocks VACUUM and may hold locks.

## 6. Common Mistakes

1. ⚠️ **Forgetting the semicolon.** Nothing happens, and the prompt changes to `->`. Fix: type `;` and press Enter.
2. ⚠️ **Scripts that ignore errors.** Half the file runs. Fix: always use `-v ON_ERROR_STOP=1`.
3. ⚠️ **Mixing up `COPY` and `\copy`.** `COPY ... FROM '/file'` reads the *server's* disk. Fix: use `\copy` for local files.
4. ⚠️ **Double quotes around strings.** `"open"` is an identifier, so you get "column does not exist". Fix: use `'open'`.
5. ⚠️ **Passwords in the command.** They end up in shell history and process lists. Fix: use `.pgpass` or a service file.

## 7. Interview Questions

**Q: How do you see a table's indexes and constraints in psql?**
A: `\d tablename` lists columns, indexes, check and foreign key constraints, and triggers. `\d+` adds storage details, and `\di+` lists indexes with sizes.

**Q: What is the difference between `COPY` and `\copy`?**
A: `COPY` with a file name reads or writes on the database server and needs special privileges. `\copy` does the same through the client, using files on your machine and your own permissions. It is the one that works on managed databases.

**Q: How do you make a psql script fail properly in CI?**
A: Run it with `-X -v ON_ERROR_STOP=1 --single-transaction -f file.sql`. It stops at the first error, returns a non-zero exit code and rolls everything back.

**Q: What does a prompt of `shop=!>` mean?**
A: You're inside a transaction that hit an error. Every statement will be rejected until you run `ROLLBACK`.

**Q: How would you run the same command on every table in a schema?**
A: Build the commands with `format()` and `%I` over `pg_tables`, then end the query with `\gexec`, which runs each returned row as a statement.

**Q: How can you learn the query behind `\dt`?**
A: Start psql with `-E` or set `ECHO_HIDDEN`. It prints each hidden catalog query before running it.

**Q: (Senior) How do you reduce the risk of a manual fix in production?**
A: I write the statement as a reviewed script, run it inside a transaction with `lock_timeout` and `statement_timeout` set, check the reported row count before committing, and keep the output. The prompt shows the host, so I can see where I am.

**Q: (Senior) Why can `--single-transaction` fail for some migrations?**
A: Some commands can't run in a transaction block, such as `CREATE INDEX CONCURRENTLY`, `VACUUM` and `ALTER SYSTEM`. They need their own file, run without that flag, plus a plan for cleaning up if they fail halfway.

## 8. Practice

- [ ] Create the two tables above and read every line of `\d orders`.
- [ ] Write a `.psqlrc` that shows NULL clearly and puts the host in the prompt.
- [ ] Use `\gexec` to add a `created_at` column to every table in a test schema.
- [ ] Run a script with a deliberate error, with and without `ON_ERROR_STOP`, and compare the exit codes.
- [ ] Use `-E` to capture the query behind `\di+`, and change it to show the ten largest indexes.

## 9. Quick Revision

> [!TIP]
> `\l \c \dt \d \di+ \du \dx \df` to explore. `\x auto`, `\timing`, `\watch`, `\e`, `\gset`, `\gexec` to work faster. `\copy` = client file, `COPY` = server file. Scripts: `psql -X -v ON_ERROR_STOP=1 --single-transaction -f`. Prompt: `->` unfinished, `*` in a transaction, `!` failed transaction.

**References:** PostgreSQL 17 docs: "psql", "The Password File", "The Connection Service File"

---
*PostgreSQL Handbook — chapter 03.*
