// LEG-05: earlier published versions of the legal documents, newest first.
// Texts live in src/content/legal-archive/<version>.json and load only when
// opened. The "Earlier versions" button on the legal page appears once this
// list has an entry.
//
// The app has not launched yet, so no legal version has ever been published to
// a live user: the current documents are the first version. The pre-launch
// drafts are kept only as a record in docs/legal-archive/ and are not shipped
// or shown. This list stays empty until the first real version change AFTER
// launch: then save the replaced version's full text as <version>.json here
// (with the commit it was published from as sourceCommit) and list it below.
export const LEGAL_ARCHIVE = []

const loaders = import.meta.glob('./legal-archive/*.json')

export async function loadArchivedLegalVersion(version) {
  const load = loaders[`./legal-archive/${version}.json`]
  if (!load) return null
  const module = await load()
  return module.default ?? module
}
