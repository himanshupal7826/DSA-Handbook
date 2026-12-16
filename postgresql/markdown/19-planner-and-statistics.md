# 19 · Planner Statistics & Bad Estimates

> **In one line:** The planner picks plans from statistics about your data. When it chooses badly, the row estimate is usually wrong, and you can fix that at the source.

---

## 1. Overview

For a query with a few joins there are many possible plans. PostgreSQL estimates the cost of the candidates and picks the cheapest. The most important input is **how many rows each step will return**, and those estimates come from a sample of your data.

When a query suddenly becomes slow, the usual cause is an estimate that is off by 100 times. PostgreSQL has no built-in hints, and you rarely need them. You give the planner better information instead.

## 2. Core Concepts

- **`ANALYZE`.** Samples a table and stores statistics. Autovacuum runs it after enough rows have changed.
- **Most common values (MCV).** The most frequent values in a column and how often they appear.
- **Histogram.** Boundaries that split the remaining values into equal-sized groups, for range estimates.
- **`n_distinct`.** The estimated number of different values.
- **Selectivity.** The estimated fraction of rows that match a condition.
- **Independence assumption.** The planner multiplies the selectivity of separate conditions, as if the columns were unrelated.
- **Extended statistics.** Extra statistics over several columns, made with `CREATE STATISTICS`.
- **Custom and generic plans.** A custom plan is made for specific parameter values. A generic one is reused for all.

## 3. Hands-On

```sql
CREATE TABLE address (id int PRIMARY KEY, city text NOT NULL, zip text NOT NULL, active boolean NOT NULL);
INSERT INTO address
SELECT n, 'City' || n % 1000, 'Z' || n % 1000, n % 10 <> 0
FROM generate_series(1, 500000) n;
ANALYZE address;
SET max_parallel_workers_per_gather = 0;
```

### Look at what the planner knows

```sql
SELECT attname, n_distinct, null_frac,
       (most_common_vals::text::text[])[1:3]  AS top_values,
       most_common_freqs[1:3]                 AS top_freqs
FROM pg_stats WHERE tablename = 'address' ORDER BY attname;
```

Result:

```text
 attname | n_distinct | null_frac |        top_values         |          top_freqs
---------+------------+-----------+---------------------------+------------------------------
 active  |          2 |         0 | {t,f}                     | {0.8979,0.1021}
 city    |       1000 |         0 | {City156,City382,City522} | {0.0015333333,0.0015,0.0015}
 id      |         -1 |         0 |                           |
 zip     |       1000 |         0 | {Z156,Z382,Z522}          | {0.0015333333,0.0015,0.0015}
(4 rows)
```

A negative `n_distinct` is a fraction of the row count: `-1` means every value is different.

### Correlated columns

Every city here has exactly one zip code. The planner doesn't know that, so it multiplies the two selectivities:

```sql
EXPLAIN (ANALYZE, TIMING OFF, SUMMARY OFF)
SELECT * FROM address WHERE city = 'City7' AND zip = 'Z7';
```

Result:

```text
                                      QUERY PLAN
--------------------------------------------------------------------------------------
 Seq Scan on address  (cost=0.00..10638.00 rows=1 width=16) (actual rows=500 loops=1)
   Filter: ((city = 'City7'::text) AND (zip = 'Z7'::text))
   Rows Removed by Filter: 499500
(3 rows)
```

It expected about 1 row and got 500. In a bigger query, that mistake leads to a nested loop that runs hundreds of times too often. Tell PostgreSQL that the columns are related:

```sql
CREATE STATISTICS address_city_zip (dependencies, ndistinct) ON city, zip FROM address;
ANALYZE address;
EXPLAIN (ANALYZE, TIMING OFF, SUMMARY OFF)
SELECT * FROM address WHERE city = 'City7' AND zip = 'Z7';
```

Result:

```text
                                       QUERY PLAN
----------------------------------------------------------------------------------------
 Seq Scan on address  (cost=0.00..10638.00 rows=496 width=16) (actual rows=500 loops=1)
   Filter: ((city = 'City7'::text) AND (zip = 'Z7'::text))
   Rows Removed by Filter: 499500
(3 rows)
```

The estimate is now close. `ndistinct` helps `GROUP BY city, zip` in the same way.

There is a third kind, `mcv`, which stores the most common *combinations*. It suits skewed data with few combinations. With many evenly spread pairs, as here, it makes things worse: PostgreSQL then uses the list instead of the dependency, and this pair isn't on it. Always check the plan after adding statistics.

### Conditions on expressions

The planner has no statistics for `lower(city)`, so it guesses a fixed 0.5% of rows:

```sql
EXPLAIN SELECT * FROM address WHERE lower(city) = 'city7';
CREATE STATISTICS address_lower_city ON lower(city) FROM address;
ANALYZE address;
EXPLAIN SELECT * FROM address WHERE lower(city) = 'city7';
```

Result:

```text
                          QUERY PLAN
---------------------------------------------------------------
 Seq Scan on address  (cost=0.00..10638.00 rows=2500 width=16)
   Filter: (lower(city) = 'city7'::text)
(2 rows)

                          QUERY PLAN
--------------------------------------------------------------
 Seq Scan on address  (cost=0.00..10638.00 rows=483 width=16)
   Filter: (lower(city) = 'city7'::text)
(2 rows)
```

An expression index gathers the same statistics and also speeds up the lookup.

### Skewed data needs more detail

By default PostgreSQL keeps up to 100 common values and 100 histogram groups per column. For a large, skewed column, raise the target:

```sql
ALTER TABLE address ALTER COLUMN city SET STATISTICS 1000;
ANALYZE address (city);
```

Planning takes slightly longer, so change only the columns that need it.

### Custom and generic plans

A prepared statement is planned for the actual values the first five times. Then PostgreSQL compares the average cost with a generic plan, and may switch to it. With skewed data, the generic plan can be wrong for some values.

```sql
CREATE INDEX address_active_idx ON address (active);
PREPARE by_active(boolean) AS SELECT count(*) FROM address WHERE active = $1;
SET plan_cache_mode = force_custom_plan;
EXPLAIN (COSTS OFF) EXECUTE by_active(true);
EXPLAIN (COSTS OFF) EXECUTE by_active(false);
```

Result:

```text
        QUERY PLAN
---------------------------
 Aggregate
   ->  Seq Scan on address
         Filter: active
(3 rows)

                     QUERY PLAN
-----------------------------------------------------
 Aggregate
   ->  Bitmap Heap Scan on address
         Recheck Cond: (NOT active)
         ->  Bitmap Index Scan on address_active_idx
               Index Cond: (active = false)
(5 rows)
```

If a query is fast five times and then slow, try `plan_cache_mode = force_custom_plan` for that role or session.

## 4. How It Works

```svg
<svg viewBox="0 0 760 98" width="100%" font-family="ui-sans-serif,system-ui,sans-serif" font-size="12.5" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="From data to plan">
<defs><marker id="p19_7" markerWidth="9" markerHeight="9" refX="7" refY="3" orient="auto"><path d="M0,0 L7,3 L0,6 Z" fill="#64748b"/></marker><marker id="p19_7b" markerWidth="9" markerHeight="9" refX="0" refY="3" orient="auto"><path d="M7,0 L0,3 L7,6 Z" fill="#64748b"/></marker></defs>
<text x="380" y="20" text-anchor="middle" fill="#64748b" font-size="13">From data to plan</text>
<rect x="10" y="34" width="121" height="50" rx="8" fill="#f8fafc" stroke="#64748b"/>
<text x="70" y="54" text-anchor="middle" fill="#1e293b" font-weight="600">Table</text>
<text x="70" y="72" text-anchor="middle" fill="#475569" font-size="11">500,000 rows</text>
<line x1="134" y1="59" x2="162" y2="59" stroke="#64748b" marker-end="url(#p19_7)"/>
<rect x="165" y="34" width="121" height="50" rx="8" fill="#eff6ff" stroke="#2563eb"/>
<text x="225" y="54" text-anchor="middle" fill="#1e293b" font-weight="600">ANALYZE</text>
<text x="225" y="72" text-anchor="middle" fill="#475569" font-size="11">samples 30,000 rows</text>
<line x1="289" y1="59" x2="317" y2="59" stroke="#64748b" marker-end="url(#p19_7)"/>
<rect x="320" y="34" width="121" height="50" rx="8" fill="#eff6ff" stroke="#2563eb"/>
<text x="380" y="54" text-anchor="middle" fill="#1e293b" font-weight="600">Statistics</text>
<text x="380" y="72" text-anchor="middle" fill="#475569" font-size="11">values, histogram</text>
<line x1="443" y1="59" x2="471" y2="59" stroke="#64748b" marker-end="url(#p19_7)"/>
<rect x="474" y="34" width="121" height="50" rx="8" fill="#fff7ed" stroke="#d97706"/>
<text x="535" y="54" text-anchor="middle" fill="#1e293b" font-weight="600">Row estimates</text>
<text x="535" y="72" text-anchor="middle" fill="#475569" font-size="11">per condition</text>
<line x1="598" y1="59" x2="626" y2="59" stroke="#64748b" marker-end="url(#p19_7)"/>
<rect x="629" y="34" width="121" height="50" rx="8" fill="#ecfdf5" stroke="#059669"/>
<text x="690" y="54" text-anchor="middle" fill="#1e293b" font-weight="600">Cheapest plan</text>
<text x="690" y="72" text-anchor="middle" fill="#475569" font-size="11">by estimated cost</text>
</svg>
```

The sample is 300 rows times the statistics target, so 30,000 by default, whatever the size of the table. That works well for common values and less well for the number of distinct values in huge tables. If `n_distinct` is far off, set it by hand:

```sql
ALTER TABLE address ALTER COLUMN zip SET (n_distinct = 1000);
```

### Cost settings

Costs are relative to reading one page in sequence (`seq_page_cost = 1`).

| Setting | Default | Guidance |
|---|---|---|
| `random_page_cost` | 4 | Made for spinning disks. Use about 1.1 on SSDs |
| `effective_cache_size` | 4GB | Set to about 75% of RAM. It's a hint and reserves nothing |
| `cpu_tuple_cost` and others | varies | Leave alone |

`random_page_cost = 4` on SSD storage makes the planner avoid index scans that would be faster. It's one of the most useful settings to change.

### Two levers for experiments

`enable_seqscan`, `enable_nestloop` and similar settings make a plan type look very expensive. Use them in your session to see the alternative plan and its cost. Don't set them for the whole server.

`MATERIALIZED` in a CTE keeps it separate from the rest of the query:

```sql
WITH recent AS MATERIALIZED (SELECT * FROM address WHERE id > 499000)
SELECT * FROM recent WHERE city = 'City7';
```

Since version 12, a CTE that is used once and has no side effects is merged into the main query. `MATERIALIZED` brings back the old behaviour where you need it.

## 5. In Production

- **Run `ANALYZE` after bulk loads, big deletes and new expression indexes.** Also after a `pg_upgrade`: before version 18, statistics aren't carried over.
- **Tune autoanalyze for large tables.** The default waits until 10% of rows have changed. For a billion-row table, that is 100 million rows: `ALTER TABLE t SET (autovacuum_analyze_scale_factor = 0.01)`.
- **Temporary tables aren't analyzed automatically.** Run `ANALYZE` yourself if a later query joins them.
- **Partitioned tables need a manual `ANALYZE` on the parent.** Autovacuum handles only the partitions.
- **Watch new time ranges.** Rows for "today" may lie beyond the last histogram boundary, so estimates are too low until the next analyze.
- **`pg_hint_plan`** exists for emergencies. A hint freezes today's decision, so write down why it's there.

## 6. Common Mistakes

1. ⚠️ **Turning off `enable_nestloop` globally.** One query improves and a hundred get worse. Fix: correct the estimate.
2. ⚠️ **Wrapping columns in functions** without statistics. Fix: use an expression index or expression statistics.
3. ⚠️ **Very large statistics targets everywhere.** Planning and `ANALYZE` slow down. Fix: raise single columns.
4. ⚠️ **Not analyzing after a restore.** The first hours are slow. Fix: run `vacuumdb --analyze-in-stages --all`.
5. ⚠️ **Comparing different types.** `bigint_col = 5::numeric` can't use the index. Fix: cast the parameter to the column's type.

## 7. Interview Questions

**Q: How does PostgreSQL choose a query plan?**
A: It generates possible scans, join orders and join methods, estimates rows from statistics, converts them to cost and takes the cheapest. With 12 or more tables to join, it switches to a genetic search to limit planning time.

**Q: What does `ANALYZE` collect?**
A: From a random sample: the fraction of NULLs, number of distinct values, most common values with frequencies, a histogram of the rest, and the correlation with physical order. You can read them in `pg_stats`.

**Q: What are extended statistics for?**
A: For columns that depend on each other. By default, conditions are treated as independent and multiplied, which gives estimates that are too low for pairs such as city and zip code. `CREATE STATISTICS` records the dependency, distinct counts or common combinations.

**Q: Does PostgreSQL support hints?**
A: Not in the core product. I improve statistics, cost settings or the query. The `pg_hint_plan` extension adds hints if nothing else works.

**Q: What is the difference between a custom and a generic plan?**
A: A custom plan is made for the given parameter values. A generic plan is made once and reused, which saves planning but ignores the values. PostgreSQL decides after five executions, and `plan_cache_mode` overrides it.

**Q: Why lower `random_page_cost`?**
A: The default of 4 assumes that random reads are much slower than sequential ones, as on spinning disks. On SSDs the difference is small, so about 1.1 gives index scans a fair price.

**Q: (Senior) A query that ran for months in 50 ms now takes 2 minutes. Nothing was deployed. How do you investigate?**
A: Compare the current plan with the old one if `auto_explain` logged it. Look for the lowest node with a wrong estimate and check `last_autoanalyze` and the number of changed rows. Typical causes are stale statistics, values past the histogram's end, growth that tipped the balance between two plans, or a switch to a generic plan. I'd run `ANALYZE` first, because it's safe and quick, and then fix the cause so it doesn't come back.

**Q: (Senior) When is a wrong estimate impossible to fix with statistics?**
A: When the information isn't available at planning time: results of functions, complex expressions across joined tables, or correlation between columns of different tables. Extended statistics work on a single table. Then I split the query and store the intermediate result in an analyzed temporary table, or change the query so a wrong estimate does less harm.

## 8. Practice

- [ ] Reproduce the city and zip example and fix it with extended statistics.
- [ ] Find the five tables in your database with the oldest `last_autoanalyze`.
- [ ] Compare a plan with `random_page_cost` at 4 and at 1.1.
- [ ] Create a skewed column and show the custom and generic plans for a rare and a common value.
- [ ] Join a temporary table before and after `ANALYZE` and compare.

## 9. Quick Revision

> [!TIP]
> Bad plan → find the **lowest node where estimate ≠ actual**. Fixes: `ANALYZE`, higher per-column `STATISTICS`, **`CREATE STATISTICS`** for related columns, expression statistics. The planner assumes columns are **independent**. SSD: `random_page_cost ≈ 1.1`. Fast five times, then slow = generic plan → `plan_cache_mode`. Never disable join types globally.

**References:** PostgreSQL 17 docs: "Statistics Used by the Planner", "CREATE STATISTICS", "Query Planning"

---
*PostgreSQL Handbook — chapter 19.*
