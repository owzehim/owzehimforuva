# Production rollout check — 2026-12-01

Project: `npvcghdzrtqrlliprtnw` (production / main)
Repository base: `main` @ `fc1ef36`
Purpose: CITS report v5.0, section 3 "운영 반영 확인 목록" (item 9 of the pre-launch list).
Method: read-only `select` queries on production, the Edge Function list of the project, and the
production web bundle served at `app.uva-in.nl`. Nothing was changed by this check.

Supersedes `production-main-20261105.md` for everything after migration `20261105160000`.

## Summary

| Area | Result |
|---|---|
| Migration ledger | All 25 repository migrations from `20261105160000` to `20261130150000` are in the production ledger with the same version and name. Nothing after `20261130150000` exists. |
| 2026-11-30 table cleanup | `partnership_private`, `sheet_queue`, `checkin_review_decisions` exist; `partnership_checkin_tokens`, `restaurant_comments`, `checkin_sheet_queue` are gone. |
| Edge Functions | 21 deployed, all redeployed 2026-12-01 ~17:13 UTC from `cf79905` (FUNC-16) with `scripts/deploy-functions.ps1`. `verify_jwt` matches `supabase/config.toml` for all 21 (off: `privacy-retention-sync`, `change-pending-email`, `password-reset-return-signal`, `email-confirmation-return-signal`). This includes `manage-legal-consent`, so the 2026-11-13-02 question is settled. |
| Storage | See below. |
| Sheets integration | 3 partnerships. Master URL set on 2 rows, 1 distinct value. 2 partner sheets, both with their own Apps Script secret **enabled**; no partner has a sheet address without a script. Retry queue empty, nothing stuck. |
| Password reset (SEC-59) | Production bundle built with `VITE_RECOVERY_TOKEN_HASH_ONLY=true` (verified 2026-12-01 after redeploy); reset tested end to end by the maintainer. |

## Storage

| Bucket | Public | Size limit | Types |
|---|---|---|---|
| `event-images` | yes | 15 MB | `image/webp` |
| `place-images` | yes | 15 MB | `image/webp` |
| `stamp-card-wallpapers` | yes | 15 MB | `image/webp` |
| `profile-images` | no | 5 MB | `image/jpeg` |
| `public-assets` | yes | none | any (unchanged since 2026-11-05) |

Storage policies: writes to event, place and stamp-card wallpaper images are admin only
(`SEC07 admin manage …`); profile images are owner-only plus admin, and require an app login.
SEC-36 (wallpaper bucket WebP only, admin-only writes) is live.

## Apps Script

Master sheet script `uvain-master-v12-write-lock` deployed by the maintainer on 2026-12-01 (FUNC-16);
v12.1 (copy-safe) is in the repository for the GDPR-26 move and is not needed before it.

## GitHub Actions secrets (confirmed by the maintainer, 2026-12-01)

- Environment `production-db` (main only): `SUPABASE_PROD_DB_URL`, `RETENTION_JOB_SECRET`.
- Repository level: only `DEV_RETENTION_JOB_SECRET`, `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`,
  `SUPABASE_DEV_URL`, `SUPABASE_DEV_PUBLISHABLE_KEY` (DEV job and the keep-alive ping; URLs and
  publishable keys are public by design). No production database URL, production job secret or
  Supabase access token at repository level (SEC-64 step D and SEC-68 done).

## Not verifiable from here (maintainer to confirm)

| Item | Where to look |
|---|---|
| Every partner sheet has the daily retention trigger | Each partner Apps Script → Triggers (clock icon): `runRetentionCleanup`, daily |
| Partner sheets run v12 | Each partner Apps Script → code header `SCRIPT_VERSION` |
| Sentry: IP addresses not stored, retention | sentry.io → project `owzehimforuva` → Settings → Security & Privacy ("Prevent Storing of IP Addresses"), and the org's data retention |

## Open, tracked elsewhere

- SEC-69: the new store QR codes have not been used in any store yet; finish after every store has its
  new QR (report v5, section 3).
- GDPR-26: Master sheet move prepared (`scripts/apps-script/README.md`), scheduled after the ownership
  question is settled.
