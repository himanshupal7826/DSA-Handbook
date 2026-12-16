# 26 · Streaming Replication & Failover

> **In one line:** A standby replays the primary's WAL continuously. Building one takes a single command, and the hard part is failing over safely without two primaries.

---

## 1. Overview

Streaming replication sends WAL from the **primary** to one or more **standbys**, byte by byte. A standby is an exact copy of the whole cluster. It can answer read-only queries and take over if the primary fails.

The concepts of replication lag, quorum and failover are explained in [Database Design](../database-design/topic.html?p=09-replication). This chapter sets it up, measures it and promotes a standby.

## 2. Core Concepts

- **Hot standby.** A standby that accepts read-only queries.
- **WAL sender and receiver.** The two processes at each end of the stream.
- **Replication slot.** A bookmark on the primary that keeps WAL until the standby has received it.
- **Asynchronous** (the default). Commits don't wait for standbys. A failover can lose the most recent ones.
- **Synchronous.** Commits wait for one or more standbys.
- **Lag.** How far a standby is behind, in bytes or seconds.
- **Promotion.** Turning a standby into a primary.
- **Split brain.** Two servers both accept writes as the primary. Their data diverges and can't be merged automatically.
- **`pg_rewind`.** Brings an old primary back as a standby without a full copy.

## 3. Hands-On

The commands and output here come from a test on PostgreSQL 17.

### Build a standby

On the primary, create a role and allow it in `pg_hba.conf`:

```sql
CREATE ROLE replicator LOGIN REPLICATION PASSWORD 'secret';
-- pg_hba.conf:  hostssl  replication  replicator  10.0.1.0/24  scram-sha-256
```

On the new server, with an empty data directory:

```bash
pg_basebackup -h primary -U replicator -D "$PGDATA" -X stream -c fast \
  -C -S standby1 -R
pg_ctl -D "$PGDATA" start
```

- `-C -S standby1` creates a replication slot and uses it.
- `-R` writes the connection settings to `postgresql.auto.conf` and creates `standby.signal`, the empty file that makes it a standby.

### Check it

On the primary:

```sql
SELECT application_name, state, sync_state,
       pg_wal_lsn_diff(pg_current_wal_lsn(), replay_lsn) AS lag_bytes
FROM pg_stat_replication;
```

Result:

```text
 application_name |   state   | sync_state | lag_bytes
------------------+-----------+------------+-----------
 walreceiver      | streaming | async      |         0
```

Set `cluster_name` on each standby, and that name appears here instead of `walreceiver`.

On the standby, reads work and writes fail:

```text
postgres=# SELECT pg_is_in_recovery();
 pg_is_in_recovery
-------------------
 t
postgres=# INSERT INTO orders VALUES (2, 2);
ERROR:  cannot execute INSERT in a read-only transaction
```

### Measure lag in seconds

```sql
-- on the standby
SELECT CASE WHEN pg_last_wal_receive_lsn() = pg_last_wal_replay_lsn() THEN 0
            ELSE extract(epoch FROM now() - pg_last_xact_replay_timestamp()) END AS lag_seconds;
```

The `CASE` matters. On a quiet primary, the time since the last transaction grows although nothing is missing.

### Promote

First make sure the old primary is really down. Then, on the standby:

```sql
SELECT pg_promote();
```

It leaves recovery, starts a new timeline and accepts writes within about a second. Applications must now connect to it.

### Bring the old primary back

If it accepted writes that the new primary never received, the two have diverged. `pg_rewind` copies back the changed blocks:

```bash
pg_ctl -D "$PGDATA" stop
pg_rewind --target-pgdata="$PGDATA" -R \
  --source-server="host=new-primary user=postgres dbname=postgres"
pg_ctl -D "$PGDATA" start
```

This needs `wal_log_hints = on` or data checksums, enabled beforehand. The writes that existed only on the old primary are lost, so save them first if they matter.

### Wait for a standby on commit

```text
synchronous_standby_names = 'ANY 1 (standby1, standby2)'
synchronous_commit = on
```

`ANY 1` means one of the two must confirm. That survives the loss of one standby. With a single synchronous standby, its failure **stops all writes** on the primary.

| `synchronous_commit` | Commit waits until | Protects against |
|---|---|---|
| `off` | Nothing | Nothing in the last fraction of a second |
| `local` | Primary's disk | Primary process crash |
| `remote_write` | Standby's operating system has it | Also primary loss |
| `on` | Standby's disk has it | Also both crashing together |
| `remote_apply` | Standby has replayed it | Also stale reads on that standby |

You can set it per transaction, so only important writes pay for the wait.

## 4. How It Works

```svg
<svg viewBox="0 0 760 192" width="100%" font-family="ui-sans-serif,system-ui,sans-serif" font-size="12.5" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Streaming replication">
<defs><marker id="p26_9" markerWidth="9" markerHeight="9" refX="7" refY="3" orient="auto"><path d="M0,0 L7,3 L0,6 Z" fill="#64748b"/></marker><marker id="p26_9b" markerWidth="9" markerHeight="9" refX="0" refY="3" orient="auto"><path d="M7,0 L0,3 L7,6 Z" fill="#64748b"/></marker></defs>
<text x="380" y="20" text-anchor="middle" fill="#64748b" font-size="13">Streaming replication</text>
<rect x="10" y="34" width="160" height="50" rx="8" fill="#eff6ff" stroke="#2563eb"/>
<text x="90" y="54" text-anchor="middle" fill="#1e293b" font-weight="600">Primary</text>
<text x="90" y="72" text-anchor="middle" fill="#475569" font-size="11">writes WAL</text>
<line x1="172" y1="59" x2="200" y2="59" stroke="#64748b" marker-end="url(#p26_9)"/>
<rect x="204" y="34" width="160" height="50" rx="8" fill="#f5f3ff" stroke="#7c3aed"/>
<text x="283" y="54" text-anchor="middle" fill="#1e293b" font-weight="600">WAL sender</text>
<text x="283" y="72" text-anchor="middle" fill="#475569" font-size="11">one per standby</text>
<line x1="366" y1="59" x2="394" y2="59" stroke="#64748b" marker-end="url(#p26_9)"/>
<rect x="397" y="34" width="160" height="50" rx="8" fill="#f5f3ff" stroke="#7c3aed"/>
<text x="477" y="54" text-anchor="middle" fill="#1e293b" font-weight="600">WAL receiver</text>
<text x="477" y="72" text-anchor="middle" fill="#475569" font-size="11">writes WAL to disk</text>
<line x1="560" y1="59" x2="588" y2="59" stroke="#64748b" marker-end="url(#p26_9)"/>
<rect x="590" y="34" width="160" height="50" rx="8" fill="#ecfdf5" stroke="#059669"/>
<text x="670" y="54" text-anchor="middle" fill="#1e293b" font-weight="600">Startup process</text>
<text x="670" y="72" text-anchor="middle" fill="#475569" font-size="11">replays changes</text>
<line x1="380" y1="98" x2="380" y2="122" stroke="#64748b" marker-end="url(#p26_9)"/>
<text x="390" y="114" fill="#64748b">the slot remembers how far the standby has read</text>
<rect x="10" y="128" width="363" height="50" rx="8" fill="#fff7ed" stroke="#d97706"/>
<text x="192" y="148" text-anchor="middle" fill="#1e293b" font-weight="600">Replication slot</text>
<text x="192" y="166" text-anchor="middle" fill="#475569" font-size="11">keeps WAL until received</text>
<rect x="387" y="128" width="363" height="50" rx="8" fill="#fef2f2" stroke="#dc2626"/>
<text x="568" y="148" text-anchor="middle" fill="#1e293b" font-weight="600">Standby gone for days</text>
<text x="568" y="166" text-anchor="middle" fill="#475569" font-size="11">WAL fills the primary&#x27;s disk</text>
</svg>
```

### Query conflicts on a standby

Replay may need to remove rows that a query on the standby still reads. PostgreSQL waits up to `max_standby_streaming_delay` (30 s) and then cancels the query: "canceling statement due to conflict with recovery".

You have three options, and each has a price:

- **Accept it** and retry. Best for short queries.
- **Raise the delay** on a standby used for reports. It will lag behind at times.
- **`hot_standby_feedback = on`** tells the primary to keep those rows. Long queries on the standby then cause bloat on the primary.

### Automatic failover

PostgreSQL itself doesn't detect failures or promote anything. Use a manager:

- **Patroni** is the most common choice. It keeps the leader role in a consensus store such as etcd, promotes the best standby and stops the old primary from accepting writes.
- **CloudNativePG** and similar operators do this on Kubernetes.
- **Managed services** do it for you.

The key idea is a **lease**. A primary that can't renew its lease must step down, and no one is promoted until the lease has expired. That prevents split brain. A home-made script that pings the primary doesn't.

### Connect to the right server

Drivers based on libpq accept several hosts and can look for the primary:

```text
postgresql://app@db1,db2,db3/shop?target_session_attrs=read-write
```

Use `prefer-standby` for read-only traffic. Other options are HAProxy with Patroni's health endpoint, or a DNS name that moves.

## 5. In Production

- **Limit slot growth:** `max_slot_wal_keep_size = '50GB'`. A standby that falls further behind must be rebuilt, but the primary survives.
- **Alert on inactive slots and on lag** in bytes and seconds.
- **Plan for stale reads.** After a write, a user may not see their own change on a standby. Read from the primary for a short time, or wait for the LSN.
- **Keep settings in line.** `max_connections`, `max_worker_processes` and similar must be at least as high on the standby as on the primary.
- **Standbys don't scale writes.** Each one replays every write.
- **Cascade** from one standby to others to take load off the primary.
- **Practise failover** regularly, including bringing the old primary back.

## 6. Common Mistakes

1. ⚠️ **Promoting while the old primary is still alive.** You get split brain. Fix: fence it first by stopping it or cutting its network.
2. ⚠️ **A single synchronous standby.** If it fails, commits hang. Fix: use two, with `ANY 1`.
3. ⚠️ **Forgotten slots** after removing a standby. WAL fills the disk. Fix: `SELECT pg_drop_replication_slot('name')`.
4. ⚠️ **Reading your own writes from a standby.** Fix: send those reads to the primary.
5. ⚠️ **Using the standby as the only backup.** Fix: see [chapter 25](topic.html?p=25-backup-and-pitr).

## 7. Interview Questions

**Q: How does streaming replication work?**
A: The primary streams its WAL to standbys, which write it to disk and replay it continuously. The result is a physical copy of the entire cluster that can serve read-only queries.

**Q: What does a replication slot do, and what is its risk?**
A: It makes the primary keep WAL until the standby has received it, so a brief disconnect doesn't force a rebuild. If the standby never returns, WAL fills the disk. `max_slot_wal_keep_size` limits that.

**Q: Compare synchronous and asynchronous replication.**
A: Asynchronous commits are fast, but the latest ones may be lost in a failover. Synchronous commits wait for a standby, which adds at least one network round trip and makes writes depend on it being available. A quorum such as `ANY 1` of two standbys is a common balance.

**Q: What is split brain, and how do you prevent it?**
A: Two nodes both act as primary and accept different writes. It's prevented with a consensus-backed lease, as in Patroni, plus fencing of the old primary.

**Q: Why are queries on a standby sometimes cancelled?**
A: Replay needs to remove row versions, or take a lock, that the query depends on. After `max_standby_streaming_delay` the query loses. Feedback to the primary avoids it, at the cost of bloat.

**Q: How do you reuse a failed primary?**
A: If it shut down cleanly with no extra WAL, it can simply follow the new primary. If it diverged, use `pg_rewind`, or take a new base backup.

**Q: (Senior) Users report that a saved change disappears after a page reload. What is happening?**
A: The write goes to the primary and the read to a lagging standby. I can pin a user's reads to the primary for a few seconds after a write, or record the commit LSN and only read from a standby that has replayed past it. `remote_apply` fixes it globally but slows all commits.

**Q: (Senior) Design high availability for a payment database across three zones.**
A: A primary and two standbys, one per zone, with `ANY 1` synchronous commit, so any one node can fail without losing committed payments or stopping writes. Patroni with a three-node etcd handles election and fencing. Clients use multi-host connection strings or a health-checked proxy. Backups and WAL go to another region. I'd drill failover each month, and measure the write latency across zones beforehand.

## 8. Practice

- [ ] Run a primary and a standby in two containers, and confirm that a table appears on the standby.
- [ ] Stop the standby, write data and watch the slot's retained WAL grow.
- [ ] Promote the standby, then bring the old primary back with `pg_rewind`.
- [ ] Provoke a recovery conflict with a long query on the standby.
- [ ] Connect with `target_session_attrs=read-write` and fail over while a loop is writing.

## 9. Quick Revision

> [!TIP]
> Build: **`pg_basebackup -R -C -S slot`**, then start. Check `pg_stat_replication`, `pg_is_in_recovery()`. **Async** may lose recent commits. **Sync** needs two standbys (`ANY 1`). Slots keep WAL: cap with `max_slot_wal_keep_size`. **Fence before `pg_promote()`.** Old primary: `pg_rewind`. Automatic failover: Patroni. Standbys scale reads, not writes.

**References:** PostgreSQL 17 docs: "High Availability, Load Balancing, and Replication", "pg_rewind"; Patroni documentation

---
*PostgreSQL Handbook — chapter 26.*
