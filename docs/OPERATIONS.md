# Operations

Maintainer notes for deploying and operating the app. Not needed to read the code.

## Projects and branch flow

- Production: branch `main` (Vercel Production).
- DEV: branch `dev` (Vercel Preview).

Commit and push on `dev` first, check it on DEV, then merge `dev` into `main` for
production. The frontend is deployed by Vercel automatically on push/merge.

## Database changes

- Change the database only with a **new** migration file; never edit a file that has
  already been applied, and don't change production directly in the SQL Editor.
- Apply each change to **DEV first**, then production — the same single file plus its
  ledger row under the **same version**, in one transaction. Never make a second copy
  of a change with a new timestamp.
- Order: **take a backup → apply the migration → deploy the Edge Functions and
  frontend that use it.** Exception: when a migration removes something the current
  frontend still sends, deploy the frontend first (the migration header says so).
- Do **not** run `supabase db push` or `supabase migration repair` against production;
  the ledger and `supabase/migrations/` are not fully aligned, so a push would try to
  apply many old files.
- After each production change, re-run the read-only checks and record the result in
  `supabase/baselines/`.

To build a new empty database: run the newest `supabase/baselines/production-schema-*.sql`
(schema only, no data), then any migration dated after that snapshot. Reference only —
never run it against production.

## Edge Functions

Deployed from a maintainer's terminal only; pushing or merging does not deploy them.
After `supabase login`, from the repository root on a clean `dev` / `main` that matches
GitHub:

```sh
./scripts/deploy-functions.ps1 -Project dev
# then, on main:
./scripts/deploy-functions.ps1 -Project production
```

Without names the script deploys functions changed since this computer's last deploy to
that project. `-DryRun` lists only; `-All` or function names override the selection.

Secret **values** live only in Supabase function secrets and GitHub Actions settings —
never in the repository. Keep service-role credentials server-side; never expose them to
frontend code or `VITE_` variables.

## Backups and restore

`.github/workflows/backup-production-db.yml` runs daily and on demand. It dumps roles,
schema, data and the migration ledger, checks them, and encrypts the archive with
[age](https://age-encryption.org); only the encrypted file leaves the runner. The
private decryption key is kept by the association **outside** GitHub (password manager
or key vault, with at least two board members able to reach it). Without it the backups
cannot be read. Storage files (photos) are not included — copy them separately before
risky changes.

Restore into a **new or reset** project, never over live data:

```sh
age --decrypt -i uvain-backup-key.txt uvain-prod-db-<stamp>.tar.gz.age | tar -xz
sha256sum -c SHA256SUMS.txt
psql "$DB_URL" -f roles.sql
psql "$DB_URL" -v ON_ERROR_STOP=1 -f schema.sql
psql "$DB_URL" -v ON_ERROR_STOP=1 --single-transaction -f data.sql
```

**After a restore, re-apply the deletions made since the backup.** A backup still
contains members who later deleted their account or whose retention period ended, so
restoring brings them back. Before opening the restored database to the app:

1. Note the backup time (the `<stamp>` in the file name, UTC).
2. In the old project (if reachable), list what happened after that time:
   `select action, executed_at, record_count, details from public.privacy_action_log where executed_at > '<stamp>';`
   and the Auth users that were in the backup but no longer exist there.
3. In the restored project, delete those Auth users again (dashboard → Authentication,
   or the Admin API), then run the retention job once by hand so expired members are
   anonymized and queued steps run again.
4. Record in `supabase/baselines/` what was restored and re-applied, with the date.
