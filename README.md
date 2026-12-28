# UvA-IN App

A progressive web app (PWA) for UvA-IN members.

## Development

- Software developer and technical maintainer: Woojay Lim

## Copyright

Copyright (c) 2026 Woojay Lim. Developed for UvA-IN. All rights reserved.

This is proprietary software, not open source. Being able to view this repository does not give permission to copy, modify, reuse or redistribute any part of it, or to use it to train AI models. See [LICENSE](LICENSE). Permission requests: uvaksa16@gmail.com.

## Technology

- Frontend: React, Vite, and Tailwind CSS
- Backend and authentication: Supabase (Postgres, Auth, and Edge Functions)
- Hosting and deployment: Vercel
- Map integration: MapTiler
- Additional integration: Google Apps Script

## Local development

Requirements: Node.js and npm.

1. Install dependencies:

   ```sh
   npm install
   ```

2. Create a `.env.local` file with the frontend configuration values:

   ```text
   VITE_SUPABASE_URL=
   VITE_SUPABASE_PUBLISHABLE_KEY=
   VITE_MAPTILER_API_KEY=
   VITE_APP_ENV=development
   ```

   For local development, use the **DEV Supabase project** values. In Vercel, set `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` separately for Preview and Production; Preview should use DEV and Production should use the production project. Set `VITE_MAPTILER_API_KEY` for both environments. `VITE_APP_ENV=development` only enables development-only behavior when running Vite's local dev server.

3. Start the development server:

   ```sh
   npm run dev
   ```

Create a production build with `npm run build`.

## Project structure

- `src/` — React application
- `supabase/functions/` — Supabase Edge Functions
- `supabase/migrations/` — database migrations (mirrors the production migration ledger)
- `supabase/migrations_archive/` — migrations that must never be applied (see its README)
- `supabase/baselines/` — dated records of what was checked and applied in production
- `vercel.json` — Vercel routing and deployment configuration. It is identical on `main` and `dev`. The Content-Security-Policy is chosen by host: `app.uva-in.nl` and `uvain-app.vercel.app` get the production Supabase address only; every other host (Preview, `dev.app.uva-in.nl`) gets the DEV Supabase address only. If a production domain is added, add a `has` rule for it and add it to the `missing` list of the DEV rule.

## Database changes and deployment

- **Schema baseline (OPS-01):** the newest `supabase/baselines/production-schema-*.sql` (refresh it with the *Production schema snapshot* workflow, which opens a PR; formerly `production-schema-20261106.sql`) is a schema-only snapshot of production (no data). To build a new empty database, run it first, then any migration dated after the snapshot. Reference only: never run it against production.
- **Permission check (OPS-04):** `supabase/checks/permission-check.sql` runs weekly (GitHub Actions, *Database permission check*) in a read-only session. It fails, and opens a GitHub issue, if a table loses RLS or anon/authenticated gain a privilege or SECURITY DEFINER function outside the reviewed list. When a migration changes permissions on purpose, update that list in the same pull request.

Projects: production `npvcghdzrtqrlliprtnw` (Vercel Production, branch `main`) and DEV
`smesebnighdcwqcgokhg` (Vercel Preview, branch `dev`). Commit and push on `dev` first, check it
on DEV, then bring it to production by merging `dev` into `main`
(`git checkout main`, `git merge --no-edit dev`, `git push`).

- **Never run `supabase db push` or `supabase migration repair` against production.** The
  production ledger and `supabase/migrations/` are not fully aligned (see the latest file in
  `supabase/baselines/`), so a push would try to apply many old files.
- Change the database only with a **new** migration file; never edit a file that has been applied.
  Do not change production directly in the SQL Editor.
- An AI tool (for example Claude through the Supabase connector) may change production when the
  maintainer approves that specific change first. The same rules apply: only a migration file that
  is in the repository and already applied to DEV, after a backup, with its ledger row in the same
  transaction, checked afterwards and noted in `docs/review-log.md`.
- Apply one migration to **DEV first**, then production, each time as that single file plus its
  ledger row under the **same version**, in one transaction. Never create a second copy of the same
  change with a new timestamp.
- **Order:** take a backup → apply the migration → deploy the Edge Functions and frontend that use
  it. Exception: when a migration removes something the current frontend still sends, deploy the
  frontend first (the migration header says so).
- **Edge Functions are deployed from a maintainer's terminal only** (SEC-68), never from GitHub
  Actions, so no Supabase access token is stored in GitHub. Pushing or merging does not deploy
  them (the frontend is deployed by Vercel automatically). After `supabase login`, run from the
  repository root, on a clean `dev` / `main` that matches GitHub:
  `./scripts/deploy-functions.ps1 -Project dev`, then (on `main`)
  `./scripts/deploy-functions.ps1 -Project production`. Without names the script deploys the
  functions changed since this computer's last deploy to that project (all of them when
  `_shared/`, `deno.lock` or `config.toml` changed, or on the first run). `-DryRun` shows the
  list only; `-All` or function names override the selection.
- After each production change, re-run the read-only checks (CITS report v2.0 appendix B) and add
  the result to `supabase/baselines/`.
- Edge Function secrets set by us: `CORS_ALLOWED_ORIGINS`, `RETENTION_JOB_SECRET`,
  `SHEET_RETRY_SECRET` (Sheet retry job only; set with `./scripts/set-sheet-retry-secret.ps1`, same value in GitHub `production-db`),
  `MASTER_APPS_SCRIPT_SECRET`, `RESEND_API_KEY`, `RESEND_FROM_EMAIL`
  (Supabase provides `SUPABASE_URL`, `SUPABASE_SECRET_KEYS`, `SUPABASE_PUBLISHABLE_KEYS`). GitHub
  Actions secrets: `RETENTION_JOB_SECRET`, `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`,
  `SUPABASE_PROD_DB_URL`. Values live only in those settings, never in the repository.

## Backups

`.github/workflows/backup-production-db.yml` runs daily at 02:30 UTC and on demand. The privacy
retention job runs only after a successful backup (OPS-18), so a fresh backup always exists just
before data is deleted. It dumps roles, schema, data and the migration ledger, checks them, encrypts
them with [age](https://age-encryption.org) and keeps the encrypted archive as a workflow artifact
for 30 days. Only the encrypted file leaves the runner; this repository is public.

- Required GitHub Actions secret: `SUPABASE_PROD_DB_URL` — the **Session pooler** connection
  string of the read-only account `ci_readonly` (SEC-64). `./scripts/set-ci-db-password.ps1` sets a
  new password and copies the string to the clipboard; the account can read but not change anything.
- The private decryption key is **not** in GitHub. Keep it in the association's password manager or
  key vault, with at least two board members having access. Without it the backups cannot be read.
- Storage files (photos) are not included; copy them manually with
  `supabase storage cp -r ss:///<bucket> <dir> --experimental` before risky changes.
- Restore (into a new or reset project, never over live data):

  ```sh
  age --decrypt -i uvain-backup-key.txt uvain-prod-db-<stamp>.tar.gz.age | tar -xz
  sha256sum -c SHA256SUMS.txt
  psql "$DB_URL" -f roles.sql
  psql "$DB_URL" -v ON_ERROR_STOP=1 -f schema.sql
  psql "$DB_URL" -v ON_ERROR_STOP=1 --single-transaction -f data.sql
  ```

  Tested 2026-11-05: a workflow-format archive decrypted, passed its checksums and restored into an
  empty local Supabase stack in about 2 seconds with all row counts matching production.

- **After a restore, re-apply the deletions made since the backup (OPS-18).** A backup still
  contains members who later deleted their account or whose retention period ended, so restoring
  it would bring them back. Before opening the restored database to the app:
  1. Note the backup time (the `<stamp>` in the file name, UTC).
  2. In the *old* project (if still reachable), list what happened after that time:
     `select action, executed_at, record_count, details from public.privacy_action_log where executed_at > '<stamp>';`
     and the Auth users that existed in the backup but no longer exist in the old project.
  3. In the restored project, delete those Auth users again (dashboard → Authentication, or the
     Admin API), then run the retention job once by hand (Actions → *Daily privacy retention* →
     Run workflow) so expired members are anonymized and queued Master Sheet steps run again.
  4. Write down in `supabase/baselines/` what was restored and re-applied, with the date.

## Security

- Never commit credentials or private keys.
- Keep Supabase service-role credentials in Supabase's server-side function secrets; do not expose them to frontend code or `VITE_` variables.
- Configure frontend environment values in the local environment and Vercel project settings.
