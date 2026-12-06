// Grouped profile fields collected at sign-up (data minimisation).
//
// The app stores a member's faculty, region of origin and a birth-year range,
// never the exact programme, country or year of birth. The browser turns the
// year the member types into a range before anything is sent, so the exact
// year never reaches Supabase (not even the pending sign-up metadata).
//
// Shared by the registration form (src/domain/member/memberDemographics.js
// re-exports it) and the complete-member-registration / admin Edge Functions,
// so the allowed values cannot drift apart. The database CHECK constraints in
// supabase/migrations/20261206100000_grouped_member_demographics.sql list the
// same values: change both together.

export const FACULTY_VALUES = [
  'economics_business',
  'humanities',
  'law',
  'science',
  'social_behavioural_sciences',
  'medicine',
  'dentistry',
  'interdisciplinary',
  'other_uva',
  'not_uva',
]

export const REGION_VALUES = [
  'east_asia',
  'southeast_asia',
  'south_asia',
  'middle_east_central_asia',
  'europe',
  'north_america',
  'latin_america_caribbean',
  'africa',
  'oceania',
]

// Ranges are fixed calendar blocks of 4 years starting at 2000
// (..., 1996-1999, 2000-2003, 2004-2007, 2008-2011, ...). They never need a
// yearly update: every year someone can type maps to exactly one block.
export const BIRTH_YEAR_GROUP_SIZE = 4
const BIRTH_YEAR_GROUP_ANCHOR = 2000
export const MIN_BIRTH_YEAR = 1900

export function isFaculty(value) {
  return FACULTY_VALUES.includes(value)
}

export function isRegion(value) {
  return REGION_VALUES.includes(value)
}

/** 2005 -> '2004-2007'. Returns null for anything that is not a plausible year. */
export function birthYearToGroup(value, currentYear = new Date().getFullYear()) {
  const normalized = String(value ?? '').trim()
  if (!/^\d{4}$/.test(normalized)) return null
  const year = Number(normalized)
  if (year < MIN_BIRTH_YEAR || year > currentYear) return null
  const offset = Math.floor((year - BIRTH_YEAR_GROUP_ANCHOR) / BIRTH_YEAR_GROUP_SIZE)
  const start = BIRTH_YEAR_GROUP_ANCHOR + offset * BIRTH_YEAR_GROUP_SIZE
  return `${start}-${start + BIRTH_YEAR_GROUP_SIZE - 1}`
}

/** True for a range that birthYearToGroup can produce, e.g. '2004-2007'. */
export function isBirthYearGroup(value, currentYear = new Date().getFullYear()) {
  const match = /^(\d{4})-(\d{4})$/.exec(String(value ?? ''))
  if (!match) return false
  const start = Number(match[1])
  const end = Number(match[2])
  return (
    (start - BIRTH_YEAR_GROUP_ANCHOR) % BIRTH_YEAR_GROUP_SIZE === 0 &&
    end === start + BIRTH_YEAR_GROUP_SIZE - 1 &&
    end >= MIN_BIRTH_YEAR &&
    start <= currentYear
  )
}
