# Legal document drafts (pre-launch record)

These JSON files are the earlier drafts of the Terms and Conditions, Privacy
Policy and Community Guidelines that existed **before the app launched**. No live
user ever consented to them — they are iterations of the text while it was being
written.

They are kept here **only as a record** (version history in Git / GitHub). The
app does **not** ship or display them: the "Earlier versions" list on the legal
page is empty until the first real version change after launch. At launch the
app shows one version only, which is the first published version.

Each file is a full snapshot: `version`, the `sourceCommit` it was published
from, and the three documents (`terms`, `privacy`, `community`) with their
English and Korean bodies.

When the published Terms genuinely change **after launch**, save the replaced
version as `<version>.json` under `src/content/legal-archive/` (not here) and add
it to `src/content/legalArchiveIndex.js` so members can view it in the app.
