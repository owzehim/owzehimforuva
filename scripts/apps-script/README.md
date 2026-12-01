# Apps Script webhook secret rotation

The Master sheet uses the `MASTER_APPS_SCRIPT_SECRET` Edge Function secret. Each partner sheet has its own secret in `public.partnership_private.apps_script_secret` (SEC-58); there is no shared partner secret any more. Create different random values (at least 32 characters) and configure them in both places below. Never put either value in the app's frontend, source control, or chat.

## Partner script

1. Replace the code in that partner's Apps Script project with `partner-owner.gs`.
2. Set `PARTNERSHIP_ID` to the exact ID from `partnerships.id` for that partner.
3. In that Apps Script project's **Project Settings → Script Properties**, set `PARTNER_APPS_SCRIPT_SECRET` to **that partner's own** `apps_script_secret` from `partnership_private` (created automatically when the partnership is added), then set `apps_script_secret_enabled` to `true` in that table.
4. Deploy a new Web App version. Keep access settings compatible with the existing webhook deployment.
5. Save the deployed Web App URL to `partnership_private.partner_apps_script_url` for that partnership.

## Per-partner secrets (SEC-58)

Each partnership has its own secret in `public.partnership_private` (server only; created automatically for every partnership). To switch a partner from the shared secret to its own:

1. Supabase dashboard → Table Editor → `partnership_private` → copy that partner's `apps_script_secret`. Never paste it into chat or the repo.
2. In that partner's Apps Script → **Project Settings → Script Properties**, replace the value of `PARTNER_APPS_SCRIPT_SECRET` with it. The script code does not change.
3. Back in the table, set `apps_script_secret_enabled` to `true` for that partner.
4. Check with one test check-in that the partner sheet still updates.

While `enabled` is false that partner's sheet receives no requests (check-ins and rewards still work; only its sheet rows are skipped). Give partners view-only access to their sheet (no edit or script access), so they cannot read the Script Properties at all.

## Master script

Update the Master Apps Script authorization guard to read the `__uvain_shared_secret` request field and compare it with the `MASTER_APPS_SCRIPT_SECRET` Script Property. Configure the distinct master secret in that script and deploy a new Web App version. Keep the existing `privacy_anonymize` handler working; account deletion and retention cleanup depend on it.

## Supabase

Set `MASTER_APPS_SCRIPT_SECRET` as an Edge Function secret in each Supabase project that will send sheet requests. The value for each role must exactly match the corresponding Apps Script Script Property. Configure DEV and production independently. Deploy the updated Edge Functions after the repository change is pushed.

Do not restore a sheet endpoint until its corresponding Apps Script has been updated and deployed. When rotating from the old shared secret, update every receiving script first, then replace the Supabase secrets, and retire the old `APPS_SCRIPT_SHARED_SECRET` property/value.

The script does not create or update a `Reviews Summary` tab. It writes each review's star rating, selected tags, and review date to the matching redemption row in `Operations` columns H:M. Reviewer identity and comment are sent to the internal Master sheet only. Existing partner review values are preserved during scan resyncs.

## 멤버 평가 item names (place review criteria)

Places can rename their 4 멤버 평가 items in the admin page. The app keeps storing the same 4 tag slots, and now also sends `criteria` (the place's 4 item names) and `tag_labels` (the chosen items in those names) with every review.

- **Partner sheet** (`partner-owner.gs`, v12+): writes the 4 names into the header cells I:L, so a cafe's sheet reads e.g. "커피 맛" instead of a blank header.
- **Master sheet** (`master-sheet.gs`, v9+): adds two columns at the end, AT `Review Items` (e.g. "커피 맛, 와이파이") and AU `Review Item Names (1–4)`. Columns are added automatically on the first request; existing header labels you renamed are kept. Set `MASTER_SPREADSHEET_ID` to your master spreadsheet's ID when pasting (the repo keeps a placeholder).

Older script versions keep working; they ignore the new fields.

## Master v12: write lock (FUNC-16)

`master-sheet.gs` v12 (`uvain-master-v12-write-lock`) runs every request, the daily retention
cleanup and the layout move under one `LockService` script lock, like the partner script. Before
v12, two check-ins arriving together could both write to "last row + 1", so one row silently
replaced the other. The sheet layout is unchanged (v11). To deploy: paste the file into the Master
Apps Script project (put your `MASTER_SPREADSHEET_ID` back in), save, then **Deploy → Manage
deployments → edit the existing Web App deployment → Version: New version → Deploy**. Editing the
existing deployment keeps the same Web App URL, so nothing changes in Supabase.
