# 14 · Functions, Procedures & PL/pgSQL

> **In one line:** Write SQL functions for queries and PL/pgSQL when you need logic, and label volatility honestly, because the planner believes you.

---

## 1. Overview

PostgreSQL can run code inside the database. That is useful when a task touches many rows, when a rule must hold no matter which application writes the data, or when one round trip should replace ten.

It isn't the place for all your business logic. Code in the database is harder to test, deploy and scale than code in a service. A good rule: keep **data integrity and set-based work** in the database, and **workflow and external calls** in the application.

The [SQL Handbook](../sql/topic.html?p=32-procedures-triggers) compares stored code across databases. This chapter is PostgreSQL only.

## 2. Core Concepts

- **Function.** Returns a value or a set of rows and is called inside a query. It can't commit.
- **Procedure.** Called with `CALL`. It may `COMMIT` and `ROLLBACK`, which suits batch jobs.
- **`LANGUAGE sql`.** A body made of plain SQL. The planner can often inline it into the calling query.
- **`LANGUAGE plpgsql`.** Adds variables, conditions, loops and error handling.
- **Volatility.** A promise to the planner: `IMMUTABLE`, `STABLE` or `VOLATILE` (the default).
- **`SECURITY DEFINER`.** Runs with the rights of the function's owner instead of the caller.
- **Dollar quoting `$$ ... $$`.** A way to write the body without escaping quotes.

| Volatility | Promise | Example |
|---|---|---|
| `IMMUTABLE` | Same input always gives the same result, and reads no tables | `lower(text)` |
| `STABLE` | Same result within one statement | A lookup query, `now()` |
| `VOLATILE` | Anything can change | `random()`, any write |

## 3. Hands-On

```sql
CREATE TABLE account (
  id      int PRIMARY KEY,
  owner   text NOT NULL,
  balance numeric(12,2) NOT NULL CHECK (balance >= 0)
);
INSERT INTO account VALUES (1, 'Ana', 100), (2, 'Ben', 50);
```

### A SQL function

Use this style whenever the body is one query. `BEGIN ATOMIC` (version 14 and later) is checked when you create it, and it tracks the tables it depends on.

```sql
CREATE FUNCTION accounts_above(min_balance numeric)
RETURNS TABLE (owner text, balance numeric)
LANGUAGE sql STABLE
BEGIN ATOMIC
  SELECT a.owner, a.balance FROM account a WHERE a.balance >= min_balance;
END;

SELECT * FROM accounts_above(60);
```

Result:

```text
 owner | balance
-------+---------
 Ana   |  100.00
(1 row)
```

### A PL/pgSQL function with checks

```sql
CREATE FUNCTION transfer(p_from int, p_to int, p_amount numeric)
RETURNS numeric
LANGUAGE plpgsql
AS $$
DECLARE
  v_left numeric;
BEGIN
  IF p_amount <= 0 THEN
    RAISE EXCEPTION 'amount must be positive, got %', p_amount
      USING ERRCODE = 'invalid_parameter_value';
  END IF;

  -- lock both rows in a fixed order, so two transfers can't deadlock
  PERFORM 1 FROM account WHERE id IN (p_from, p_to) ORDER BY id FOR UPDATE;

  UPDATE account SET balance = balance - p_amount WHERE id = p_from
  RETURNING balance INTO v_left;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'account % does not exist', p_from;
  END IF;

  UPDATE account SET balance = balance + p_amount WHERE id = p_to;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'account % does not exist', p_to;
  END IF;
  RETURN v_left;
END;
$$;

SELECT transfer(1, 2, 30) AS left_on_account_1;
```

Result:

```text
 left_on_account_1
-------------------
             70.00
(1 row)
```

- `PERFORM` runs a query and discards the result.
- `FOUND` tells you whether the last statement touched a row.
- Prefixes such as `p_` and `v_` avoid clashes with column names.

An error undoes everything the function did. Here the check constraint stops an overdraft:

```sql
SELECT transfer(1, 2, 500);
```

Result:

```text
ERROR:  new row for relation "account" violates check constraint "account_balance_check"
DETAIL:  Failing row contains (1, Ana, -430.00).
CONTEXT:  SQL statement "UPDATE account SET balance = balance - p_amount WHERE id = p_from
  RETURNING balance"
PL/pgSQL function transfer(integer,integer,numeric) line 13 at SQL statement
```

### Handle an error

`EXCEPTION` opens a sub-transaction. When it catches an error, the work in that block is undone and the function goes on.

```sql
CREATE FUNCTION try_transfer(p_from int, p_to int, p_amount numeric) RETURNS text
LANGUAGE plpgsql AS $$
BEGIN
  PERFORM transfer(p_from, p_to, p_amount);
  RETURN 'ok';
EXCEPTION
  WHEN check_violation THEN RETURN 'insufficient funds';
END;
$$;
SELECT try_transfer(1, 2, 500), try_transfer(1, 2, 10);
SELECT * FROM account ORDER BY id;
```

Result:

```text
    try_transfer    | try_transfer
--------------------+--------------
 insufficient funds | ok
(1 row)

 id | owner | balance
----+-------+---------
  1 | Ana   |   60.00
  2 | Ben   |   90.00
(2 rows)
```

Catch only the conditions you expect. `WHEN OTHERS` hides real bugs.

### Run dynamic SQL safely

Table and column names can't be parameters, so they must be placed into the text. Use `%I` for identifiers, and pass values through `USING`.

```sql
CREATE FUNCTION count_where(p_table regclass, p_column name, p_value text) RETURNS bigint
LANGUAGE plpgsql STABLE AS $$
DECLARE n bigint;
BEGIN
  EXECUTE format('SELECT count(*) FROM %s WHERE %I::text = $1', p_table, p_column)
    INTO n USING p_value;
  RETURN n;
END;
$$;
SELECT count_where('account', 'owner', 'Ana');
```

Result:

```text
 count_where
-------------
           1
(1 row)
```

The `regclass` type accepts only existing tables and quotes them correctly, so `%s` is safe for it. Joining user input with `||` would be open to injection.

### Batch work in a procedure

A single `UPDATE` of ten million rows holds its locks until the end. A procedure can commit after each batch.

```sql
CREATE TABLE job_log (id int PRIMARY KEY, done boolean NOT NULL DEFAULT false);
INSERT INTO job_log (id) SELECT generate_series(1, 2500);

CREATE PROCEDURE mark_done(batch int DEFAULT 1000)
LANGUAGE plpgsql AS $$
DECLARE n int;
BEGIN
  LOOP
    UPDATE job_log SET done = true
    WHERE id IN (SELECT id FROM job_log WHERE NOT done ORDER BY id LIMIT batch);
    GET DIAGNOSTICS n = ROW_COUNT;
    EXIT WHEN n = 0;
    RAISE NOTICE 'updated %', n;
    COMMIT;
  END LOOP;
END;
$$;
CALL mark_done();
```

Result:

```text
NOTICE:  updated 1000
NOTICE:  updated 1000
NOTICE:  updated 500
```

`CALL` must run outside an explicit transaction block, or the `COMMIT` fails.

### One-off scripts

```sql
DO $$
DECLARE r record;
BEGIN
  FOR r IN SELECT owner, balance FROM account ORDER BY id LOOP
    RAISE NOTICE '% has %', r.owner, r.balance;
  END LOOP;
END $$;
```

Result:

```text
NOTICE:  Ana has 60.00
NOTICE:  Ben has 90.00
```

## 4. How It Works

```svg
<svg viewBox="0 0 760 192" width="100%" font-family="ui-sans-serif,system-ui,sans-serif" font-size="12.5" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Why a SQL function can be as fast as a plain query">
<defs><marker id="p14_8" markerWidth="9" markerHeight="9" refX="7" refY="3" orient="auto"><path d="M0,0 L7,3 L0,6 Z" fill="#64748b"/></marker><marker id="p14_8b" markerWidth="9" markerHeight="9" refX="0" refY="3" orient="auto"><path d="M7,0 L0,3 L7,6 Z" fill="#64748b"/></marker></defs>
<text x="380" y="20" text-anchor="middle" fill="#64748b" font-size="13">Why a SQL function can be as fast as a plain query</text>
<rect x="10" y="34" width="353" height="50" rx="8" fill="#eff6ff" stroke="#2563eb"/>
<text x="186" y="54" text-anchor="middle" fill="#1e293b" font-weight="600">LANGUAGE sql, STABLE</text>
<text x="186" y="72" text-anchor="middle" fill="#475569" font-size="11">simple SELECT body</text>
<line x1="366" y1="59" x2="394" y2="59" stroke="#64748b" marker-end="url(#p14_8)"/>
<rect x="397" y="34" width="353" height="50" rx="8" fill="#ecfdf5" stroke="#059669"/>
<text x="574" y="54" text-anchor="middle" fill="#1e293b" font-weight="600">Inlined</text>
<text x="574" y="72" text-anchor="middle" fill="#475569" font-size="11">planner sees one whole query</text>
<line x1="380" y1="98" x2="380" y2="122" stroke="#64748b" marker-end="url(#p14_8)"/>
<rect x="10" y="128" width="353" height="50" rx="8" fill="#fff7ed" stroke="#d97706"/>
<text x="186" y="148" text-anchor="middle" fill="#1e293b" font-weight="600">LANGUAGE plpgsql</text>
<text x="186" y="166" text-anchor="middle" fill="#475569" font-size="11">any body</text>
<line x1="366" y1="153" x2="394" y2="153" stroke="#64748b" marker-end="url(#p14_8)"/>
<rect x="397" y="128" width="353" height="50" rx="8" fill="#fef2f2" stroke="#dc2626"/>
<text x="574" y="148" text-anchor="middle" fill="#1e293b" font-weight="600">Black box</text>
<text x="574" y="166" text-anchor="middle" fill="#475569" font-size="11">guessed cost and row count</text>
</svg>
```

A simple `LANGUAGE sql` function is expanded into the calling query, so filters can be pushed into it and indexes used. A PL/pgSQL function is opaque. The planner assumes 1,000 rows from a set-returning one unless you add a `ROWS` estimate.

You can see the inlining: the plan below mentions the table, not the function.

```sql
EXPLAIN (COSTS OFF) SELECT * FROM accounts_above(60) WHERE owner = 'Ana';
```

Result:

```text
                            QUERY PLAN
------------------------------------------------------------------
 Seq Scan on account a
   Filter: ((balance >= '60'::numeric) AND (owner = 'Ana'::text))
(2 rows)
```

### Volatility changes speed and results

A `STABLE` function in `WHERE ts > my_func()` is evaluated once and can be used for an index scan. The same function marked `VOLATILE` runs for every row. The opposite mistake is worse. Mark something `IMMUTABLE` when it isn't, use it in an index, and the index can return wrong results after the underlying data changes.

### Plans are cached

PL/pgSQL prepares each statement on first use and caches it for the session. `EXECUTE` plans again each time, which helps when the best plan depends on the value.

## 5. In Production

- **Lock down `SECURITY DEFINER`.** Always set the search path and remove the public right to run it:

```sql
CREATE FUNCTION account_count() RETURNS bigint
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path = pg_catalog, public
BEGIN ATOMIC
  SELECT count(*) FROM public.account;
END;
REVOKE EXECUTE ON FUNCTION account_count() FROM PUBLIC;
```

- **Keep function source in version control** and deploy it with your migrations. `CREATE OR REPLACE` keeps grants but can't change the return type.
- **Never call external services from the database.** Locks stay open while you wait for the network.
- **Find slow functions** with `SET track_functions = 'pl'` and `pg_stat_user_functions`.
- **Test them** with pgTAP, or with ordinary tests that run in a rolled-back transaction.

## 6. Common Mistakes

1. ⚠️ **Looping over rows** when one `UPDATE ... FROM` would do. Fix: think in sets first.
2. ⚠️ **Variable and column with the same name.** You get "column reference is ambiguous". Fix: use prefixes.
3. ⚠️ **`IMMUTABLE` on a function that reads a table** or depends on the time zone. Fix: use `STABLE`.
4. ⚠️ **An `EXCEPTION` block inside a big loop.** Each pass starts a sub-transaction, which is slow and uses up transaction ids. Fix: validate first, or use `ON CONFLICT`.
5. ⚠️ **`SELECT INTO` that quietly takes the first row** or leaves NULL. Fix: use `INTO STRICT`.
6. ⚠️ **String concatenation in `EXECUTE`.** Fix: use `format()` with `%I`, and `USING`.

## 7. Interview Questions

**Q: What is the difference between a function and a procedure?**
A: A function returns a value and is used in queries, inside the caller's transaction. A procedure is run with `CALL`, doesn't have to return anything and can commit or roll back, which makes it suitable for batches.

**Q: Explain `IMMUTABLE`, `STABLE` and `VOLATILE`.**
A: They tell the planner how far results can be reused. Immutable depends only on its arguments and is allowed in indexes. Stable is constant within a statement and may read tables. Volatile may change on every call and is never optimized away.

**Q: How do you prevent SQL injection in dynamic SQL?**
A: Pass values with `EXECUTE ... USING`. For names use `format('%I')` or a `regclass` parameter. Never concatenate user input.

**Q: What does `SECURITY DEFINER` do, and what is the danger?**
A: It runs the function with its owner's privileges, to allow a controlled action the caller couldn't do directly. The danger is privilege escalation through a manipulated `search_path` or a missing check, so I fix the path, revoke `EXECUTE` from `PUBLIC` and keep the body small.

**Q: What happens to changes when a function raises an error?**
A: The statement fails and its changes are undone. If an `EXCEPTION` block catches it, only the work since that block began is rolled back.

**Q: When should logic live in the database?**
A: When it protects data for every writer, or when moving the data to the application would cost more than moving the code. Workflow, rules that change often and external calls belong in the application.

**Q: (Senior) A query got much slower after wrapping part of it in a PL/pgSQL function. Why?**
A: The planner can't see inside, so it can't push down filters or estimate rows, and the function may run once per row. I'd rewrite it as a simple `LANGUAGE sql` function that can be inlined, or as a view, and add `ROWS` and `COST` hints if it has to stay.

**Q: (Senior) Why can `EXCEPTION` blocks hurt a busy system?**
A: Each block is a sub-transaction. If it writes, it uses its own transaction id. More than 64 of them in one transaction overflow the per-session cache, and then visibility checks in other sessions need extra lookups. In loops I prefer `ON CONFLICT` or set-based validation.

## 8. Practice

- [ ] Write `transfer` without looking, then run two opposite transfers from two sessions and confirm there is no deadlock.
- [ ] Write the same lookup in SQL and PL/pgSQL and compare the `EXPLAIN` output.
- [ ] Mark a function `IMMUTABLE` that reads a table, index it, change the table and observe the wrong result.
- [ ] Write a procedure that deletes old rows in batches of 5,000.
- [ ] Make a `SECURITY DEFINER` function that lets a read-only role perform exactly one write.

## 9. Quick Revision

> [!TIP]
> **SQL function** = one query, can be inlined. **PL/pgSQL** = logic, opaque to the planner. **Procedure** = `CALL`, can commit. Volatility: IMMUTABLE (indexable), STABLE (once per statement), VOLATILE (default). Dynamic SQL: `format('%I')` + `USING`. `SECURITY DEFINER`: fixed `search_path`, revoke from PUBLIC. Avoid row loops and `WHEN OTHERS`.

**References:** PostgreSQL 17 docs: "PL/pgSQL", "Function Volatility Categories", "CREATE FUNCTION", "CREATE PROCEDURE"

---
*PostgreSQL Handbook — chapter 14.*
