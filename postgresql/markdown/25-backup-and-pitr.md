# 25 · Backups: pg_dump, pg_basebackup & PITR

> **In one line:** Use pg_dump to copy or move data, a physical backup plus archived WAL to recover from disaster to any second, and test restores, because an untested backup is only a hope.

---

## 1. Overview

Two questions decide your backup plan. **How much data may you lose?** (RPO, the recovery point.) **How long may recovery take?** (RTO, the recovery time.)

A nightly `pg_dump` can lose a full day and restores slowly. A physical backup with continuous WAL archiving can lose seconds, and it can rewind to just before somebody ran the wrong `DELETE`. Replicas aren't backups: they copy that `DELETE` within milliseconds.

| | `pg_dump` (logical) | Base backup + WAL (physical) |
|---|---|---|
| Contains | SQL to rebuild objects and rows | Copy of the data files |
| Scope | One database or single tables | The whole cluster |
| Point-in-time recovery | No | Yes |
| Other major version | Yes | No |
| Restore speed | Slow, rebuilds indexes | Fast, copies files |
| Good for | Moving, upgrading, single tables, small databases | Disaster recovery, replicas |

Strategy and disaster planning are covered in [Database Design](../database-design/topic.html?p=26-backup-disaster-recovery). Here are the commands.

## 2. Core Concepts

- **Consistent snapshot.** `pg_dump` sees the database as of its start, while others keep writing.
- **Custom format (`-Fc`).** A compressed dump from which `pg_restore` can pick single objects.
- **Directory format (`-Fd`).** Like custom, but can be dumped in parallel.
- **Base backup.** A physical copy of the cluster, taken while it runs.
- **WAL archiving.** Copying each finished 16 MB WAL file to safe storage.
- **PITR.** Point-in-time recovery: restore a base backup, then replay WAL up to a chosen moment.
- **Incremental backup.** Since version 17: copies only blocks that changed since an earlier backup.
- **Timeline.** A branch in history. Recovering to a past point starts a new one.

## 3. Hands-On

The commands and output in this chapter were run on a PostgreSQL 17 test cluster.

### Dump and restore one database

```bash
pg_dump -Fc -d shop -f shop.dump              # compressed, flexible
pg_restore -l shop.dump                       # list the contents

createdb shop_copy
pg_restore -d shop_copy -j 4 --exit-on-error shop.dump
psql -d shop_copy -c "ANALYZE"
```

`-j 4` restores with four jobs. To dump in parallel as well, use the directory format:

```bash
pg_dump -Fd -j 4 -d shop -f shop_dir
```

`pg_dump` doesn't include roles, because they belong to the cluster. Save them separately:

```bash
pg_dumpall --globals-only > globals.sql
```

Useful options:

| Option | Effect |
|---|---|
| `-t orders` | One table |
| `-n sales` | One schema |
| `--schema-only` | No data |
| `--exclude-table-data='log_*'` | Keep the tables, skip the rows |
| `--no-owner --no-acl` | Restore under a different owner, such as in staging |

### Take a physical backup

```bash
pg_basebackup -h db1 -U replicator -D /backup/full -X stream -c fast -P
pg_verifybackup /backup/full
```

Result:

```text
31154/31154 kB (100%), 1/1 tablespace
backup successfully verified
```

`-X stream` includes the WAL needed to make the copy consistent. `pg_verifybackup` checks every file against the manifest.

### Take incremental backups (version 17)

The server must record which blocks change: set `summarize_wal = on` and reload. Then refer to the previous backup's manifest:

```bash
pg_basebackup -D /backup/incr -c fast --incremental=/backup/full/backup_manifest
pg_combinebackup /backup/full /backup/incr -o /backup/combined   # before restoring
pg_verifybackup /backup/combined
```

In the test, the full backup was 47 MB and the incremental one 24 MB. On a large database with few changes, the difference is far greater.

### Archive WAL

```text
wal_level = replica
archive_mode = on
archive_command = 'test ! -f /archive/%f && cp %p /archive/%f'
archive_timeout = 60s
```

`archive_mode` needs a restart. The command must return success only if the file is safely stored, and must never overwrite an existing file. `archive_timeout` limits how much you can lose on a quiet server.

> [!WARNING]
> The `cp` example is for learning. It doesn't flush to disk or copy the file to another machine. In production use pgBackRest, WAL-G or Barman.

### Recover to a point in time

Someone ran `DELETE FROM orders` without a `WHERE` at 07:01:54. Restore to just before it, on a **separate** server:

```bash
cp -a /backup/combined /restore/data
cat >> /restore/data/postgresql.conf <<'CONF'
restore_command = 'cp /archive/%f %p'
recovery_target_time = '2026-12-16 07:01:53+00'
recovery_target_action = 'pause'
CONF
touch /restore/data/recovery.signal
pg_ctl -D /restore/data -l restore.log start
```

The log of the test run shows where it stopped:

```text
LOG:  recovery stopping before commit of transaction 745, time 2026-12-16 07:01:53.771504+00
LOG:  pausing at the end of recovery
```

The server is now readable but paused. Check the data:

```sql
SELECT count(*) FROM orders;          -- all 2000 rows are back
SELECT pg_wal_replay_resume();        -- accept this point and open for writes
```

If you stopped too early, shut down, set a later target and start again. You can't go backwards: recovering to an *earlier* point means restoring the base backup again.

Often you only need the lost rows. Dump that one table from the recovered server and load it into production.

## 4. How It Works

```svg
<svg viewBox="0 0 760 192" width="100%" font-family="ui-sans-serif,system-ui,sans-serif" font-size="12.5" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Base backup plus WAL equals any point in time">
<defs><marker id="p25_10" markerWidth="9" markerHeight="9" refX="7" refY="3" orient="auto"><path d="M0,0 L7,3 L0,6 Z" fill="#64748b"/></marker><marker id="p25_10b" markerWidth="9" markerHeight="9" refX="0" refY="3" orient="auto"><path d="M7,0 L0,3 L7,6 Z" fill="#64748b"/></marker></defs>
<text x="380" y="20" text-anchor="middle" fill="#64748b" font-size="13">Base backup plus WAL equals any point in time</text>
<rect x="10" y="34" width="224" height="50" rx="8" fill="#ecfdf5" stroke="#059669"/>
<text x="122" y="54" text-anchor="middle" fill="#1e293b" font-weight="600">Sunday 02:00</text>
<text x="122" y="72" text-anchor="middle" fill="#475569" font-size="11">full backup</text>
<line x1="237" y1="59" x2="265" y2="59" stroke="#64748b" marker-end="url(#p25_10)"/>
<rect x="268" y="34" width="224" height="50" rx="8" fill="#eff6ff" stroke="#2563eb"/>
<text x="380" y="54" text-anchor="middle" fill="#1e293b" font-weight="600">WAL files</text>
<text x="380" y="72" text-anchor="middle" fill="#475569" font-size="11">archived all week</text>
<line x1="495" y1="59" x2="523" y2="59" stroke="#64748b" marker-end="url(#p25_10)"/>
<rect x="526" y="34" width="224" height="50" rx="8" fill="#fef2f2" stroke="#dc2626"/>
<text x="638" y="54" text-anchor="middle" fill="#1e293b" font-weight="600">Thursday 10:14</text>
<text x="638" y="72" text-anchor="middle" fill="#475569" font-size="11">wrong DELETE</text>
<line x1="380" y1="98" x2="380" y2="122" stroke="#64748b" marker-end="url(#p25_10)"/>
<text x="390" y="114" fill="#64748b">restore</text>
<rect x="10" y="128" width="224" height="50" rx="8" fill="#f8fafc" stroke="#64748b"/>
<text x="122" y="148" text-anchor="middle" fill="#1e293b" font-weight="600">Copy Sunday&#x27;s backup</text>
<text x="122" y="166" text-anchor="middle" fill="#475569" font-size="11">to a new server</text>
<line x1="237" y1="153" x2="265" y2="153" stroke="#64748b" marker-end="url(#p25_10)"/>
<rect x="268" y="128" width="224" height="50" rx="8" fill="#f8fafc" stroke="#64748b"/>
<text x="380" y="148" text-anchor="middle" fill="#1e293b" font-weight="600">Replay WAL</text>
<text x="380" y="166" text-anchor="middle" fill="#475569" font-size="11">from the archive</text>
<line x1="495" y1="153" x2="523" y2="153" stroke="#64748b" marker-end="url(#p25_10)"/>
<rect x="526" y="128" width="224" height="50" rx="8" fill="#ecfdf5" stroke="#059669"/>
<text x="638" y="148" text-anchor="middle" fill="#1e293b" font-weight="600">Stop at 10:13:59</text>
<text x="638" y="166" text-anchor="middle" fill="#475569" font-size="11">check, then resume</text>
</svg>
```

A base backup is copied while the files are changing, so the copy alone is inconsistent. Replaying the WAL written during the copy repairs it. That is why a file copy without WAL is useless, and why `-X stream` matters.

You can recover to any moment **after the end** of a base backup for which you have all the WAL. One missing file ends the chain there.

After recovery, the server continues on a new timeline. WAL from the old timeline stays valid, so you can try again with another target.

## 5. In Production

- **Use a proper tool.** pgBackRest, Barman and WAL-G add parallel copies, compression, encryption, retention and cloud storage. With pgBackRest, the main commands are short:

```bash
pgbackrest --stanza=shop --type=full backup
pgbackrest --stanza=shop --type=incr backup
pgbackrest --stanza=shop --type=time --target="2026-12-16 07:01:53+00" restore
```

- **Follow 3-2-1:** three copies, on two kinds of storage, one of them elsewhere. Keep at least one that a stolen administrator password can't delete.
- **Monitor the archiver.** If archiving fails, WAL piles up in `pg_wal` until the disk is full and the server stops.

```sql
SELECT archived_count, failed_count, last_failed_wal FROM pg_stat_archiver;
```

Result:

```text
 archived_count | failed_count | last_failed_wal
----------------+--------------+-----------------
              0 |            0 |
(1 row)
```

- **Test restores automatically**, every week: restore, start, run a few checks and record how long it took. That time is your real RTO.
- **Know your provider's limits.** Managed services offer PITR, but usually restore to a *new* instance and keep backups for a limited time. Deleting the instance may delete its backups.
- **Encrypt dumps.** They contain all your customer data in an easily readable form.

## 6. Common Mistakes

1. ⚠️ **Never testing a restore.** Fix: automate it.
2. ⚠️ **Treating a replica as a backup.** It repeats your mistakes. Fix: keep both.
3. ⚠️ **Forgetting roles.** The restore fails with "role does not exist". Fix: `pg_dumpall --globals-only`.
4. ⚠️ **Skipping `ANALYZE` after `pg_restore`.** The first queries are very slow. Fix: run it at once.
5. ⚠️ **Deleting files from `pg_wal` by hand when the disk is full.** It destroys the cluster. Fix: repair archiving or drop the old slot, and WAL is removed by itself.
6. ⚠️ **Backups on the same server.** A disk failure takes both. Fix: store them elsewhere.

## 7. Interview Questions

**Q: What is the difference between a logical and a physical backup?**
A: A logical backup contains SQL for one database and can be restored to other versions or in part. A physical backup copies the files of the whole cluster, restores faster and, with WAL, allows recovery to any point. It only works with the same major version.

**Q: How does point-in-time recovery work?**
A: Start from a base backup taken before the target, fetch archived WAL with `restore_command`, and replay it until `recovery_target_time`. Then check the data and promote.

**Q: Does `pg_dump` block the application?**
A: Not reads or writes. It uses a snapshot and takes `ACCESS SHARE` locks, which conflict with `ALTER TABLE` and similar commands. On large databases it also holds back vacuum while it runs.

**Q: Someone deleted an important table's rows. What do you do?**
A: Stop writes to it if possible and note the time. Restore a backup to a separate server up to just before the mistake, check it, export the rows and insert them into production. I wouldn't roll back the whole production database if other data has changed since.

**Q: Why isn't a streaming replica a backup?**
A: It applies every change at once, including wrong deletes and dropped tables. It protects against server failure, not against mistakes. A replica with a delay (`recovery_min_apply_delay`) helps, but doesn't replace backups.

**Q: What are RPO and RTO?**
A: RPO is how much recent data you can afford to lose, set by backup and archiving frequency. RTO is how long recovery may take, set by restore speed. Both are business decisions.

**Q: (Senior) How would you back up a 5 TB database with an RPO of one minute and an RTO of one hour?**
A: Backups alone won't meet that RTO, because copying 5 TB takes too long. So a standby with automatic failover covers server loss. For mistakes and disasters, I'd use pgBackRest with a weekly full and frequent incremental backups, continuous WAL archiving with `archive_timeout` of 60 seconds or a WAL receiver, and parallel restore. Storage snapshots can shorten the copy. I'd measure with regular drills.

**Q: (Senior) `pg_wal` is filling the disk. What are the causes and the fix?**
A: Either archiving fails, a replication slot is inactive, or `wal_keep_size` is very large. I check `pg_stat_archiver` and `pg_replication_slots`. Then I fix the archive target or drop the abandoned slot, and PostgreSQL removes the WAL at the next checkpoint. I never delete files manually. To prevent a repeat, I set `max_slot_wal_keep_size` and alert on disk use.

## 8. Practice

- [ ] Dump a database, restore it with four jobs and compare row counts.
- [ ] Restore a single table from a custom-format dump.
- [ ] Set up archiving on a test server, delete a table's rows and recover them with PITR.
- [ ] Take a full and an incremental backup on version 17, and combine them.
- [ ] Write a script that restores last night's backup and reports success and duration.

## 9. Quick Revision

> [!TIP]
> **`pg_dump -Fc` + `pg_restore -j`** = move data, single tables, other versions. Add `pg_dumpall --globals-only`. **Base backup + archived WAL = PITR**: `restore_command`, `recovery_target_time`, `recovery.signal`, restore to another server. 17+: incremental with `summarize_wal`. Replica ≠ backup. **Test restores.** Never delete from `pg_wal`.

**References:** PostgreSQL 17 docs: "Backup and Restore", "pg_basebackup", "pg_combinebackup"; pgBackRest user guide

---
*PostgreSQL Handbook — chapter 25.*
