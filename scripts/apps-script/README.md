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

**v12.1** (`uvain-master-v12.1-copy-safe`): a sheet that already has the v11 layout is recognised
even when the script project has no `MASTER_LAYOUT` property yet (for example the copy made in
the next section), so the one-time layout move never runs on it again.

## Moving the Master sheet to a new file (GDPR-26)

The v11 change removed names, student numbers, demographics and comments from the Master sheet,
but Google keeps the old values in the file's **version history**. A copy of a spreadsheet has no
version history, so the fix is: copy the file, switch the app to the copy, delete the original.

The Master script is attached to the spreadsheet (Extensions → Apps Script). Deleting the original
file deletes that script and its Web App too, so the copy needs its own deployment and the app
needs the new Web App URL. Do it at a quiet time (no check-ins expected), production first only
after a dry run on the DEV sheet if you want to practise.

1. **Copy.** Open the Master sheet → File → Make a copy → name it (e.g. `UvA-IN APP Master Log`)
   → Make a copy. Leave "Share it with the same people" **off**; share later only as needed.
2. **Script in the copy.** In the copy: Extensions → Apps Script. Paste the current
   `master-sheet.gs` (v13 or later) over the code and set `MASTER_SPREADSHEET_ID` to the **copy's**
   ID (the long part of its URL between `/d/` and `/edit`). Save.
3. **Script properties.** Project Settings (gear) → Script Properties. Make sure
   `MASTER_APPS_SCRIPT_SECRET` exists with the same value as in the original project (copy it
   between your own browser tabs; never paste it into chat or the repository).
4. **Daily cleanup trigger.** In the editor choose `createDailyRetentionTrigger` → Run → allow the
   permissions. Triggers are not copied with the file.
   Check the Triggers page: `runRetentionCleanup` must be listed as a daily trigger.
5. **Deploy.** Deploy → New deployment → Web app → Execute as **Me**, Who has access **Anyone**
   (same as the original) → Deploy → copy the Web App URL (`https://script.google.com/macros/s/…/exec`).
   Opening that URL in a browser must show `"success":true` and the current script version.
6. **Point the app at the copy.** Take a production backup and note the old URL (the way back).
   Then set `partnership_private.master_apps_script_url` to the new URL in **every** row that has
   one, in a single SQL `UPDATE` (all rows must hold the same URL, or the privacy jobs stop).
   No Edge Function deploy needed. Never commit the SQL file with the real URL.
7. **Test.** Do one check-in in the app; the row must appear in the copy, not the original.
8. **Gap check.** Between steps 1 and 6 the app still wrote to the original only. Compare both
   files for new rows (Redemption ID), for changed rows (Updated At on or after the copy date) and
   for deleted accounts (User ID `---`), and bring the copy in line by hand.
9. **Close the original.** In this order: archive its Web App (Deploy → Manage deployments →
   Archive), delete its data rows (keep the header), remove everyone else from sharing. The app no
   longer reaches this file, so an account deletion would not clear rows left in it.
   Then delete the file: Drive → Move to trash → Trash → Delete forever. This also removes the old
   script and its project history. **The version history is gone only after this last step**, so
   GDPR-26 stays open until then.
10. Re-share the copy with the people who need it, and update any bookmarks or reports that
    pointed at the old file.

## v13: keep only what a feature needs (2026-12-06)

Both scripts move an existing sheet to the new layout by themselves on the first request after
the new version is deployed (under the script lock). Nothing to run by hand.

**Partner (`partner-owner.gs` v13, 12 columns A:L).** The review date (old M) and Created At /
Updated At (old O:P) are deleted: they told the partner when a member wrote a review. Rows,
ratings and the 4 review items stay. A review that arrives before its check-in row now creates
the row with the visit date sent by the app, never the review date. The one-time
`applyScreenshotColumnLayout` (A:U to A:P, 2026) is removed.

**Master (`master-sheet.gs` v13, 18 columns A:R).** Kept: Scan Date, Scan Time, Redemption ID,
Restaurant ID, Place Name, User ID, Stamp Card Progress/Status, Claimed At [Date], Star Rating,
Review Items, Review Submitted At [Date], Created At [Date], Updated At [Date]. Removed: Account
Status, Membership Valid Until, Membership Ended At, Identity Anonymized At, the 4 review tag
columns and Review Item Names, and the time of claims, reviews and audit stamps.
Retention changes from "12 months after the membership ended" to **"12 months after the scan
date: the row is deleted"**, run daily by the existing `runRetentionCleanup` trigger. Account
deletion still replaces the User ID with `---` and clears the values that could link the row back.
A sheet with more than 34 columns (pre-v11) is refused: deploy v12.1 first.

**Order.** Deploy the Edge Functions first (they stop sending the removed fields and send the
visit date with reviews), then each script: paste the file (put `MASTER_SPREADSHEET_ID` /
`PARTNERSHIP_ID` back in), save, **Deploy → Manage deployments → edit the existing deployment →
Version: New version → Deploy**. The Web App URL stays the same. Old v12 scripts keep working with
the new functions in between, but a v12 partner script still writes the day a review arrives into
its old review-date and Updated At cells, so replace every script soon after the functions. Do the
DEV sheets first.
Deleted values stay in each file's Google version history; for these dates that is acceptable (no
copy-to-new-file as in GDPR-26 needed).
