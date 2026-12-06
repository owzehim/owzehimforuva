// Labels for the grouped sign-up fields. The allowed values and the
// birth-year range rule live in the shared module so the form and the Edge
// Functions use the same list.
export {
  FACULTY_VALUES,
  REGION_VALUES,
  birthYearToGroup,
  isBirthYearGroup,
  isFaculty,
  isRegion,
} from '../../../supabase/functions/_shared/memberDemographics.js'

// Option labels are English in both languages (the official faculty names
// are English and the regions read the same).
export const FACULTY_LABELS = {
  economics_business: 'Faculty of Economics and Business',
  humanities: 'Faculty of Humanities',
  law: 'Faculty of Law (Amsterdam Law School)',
  science: 'Faculty of Science',
  social_behavioural_sciences: 'Faculty of Social and Behavioural Sciences',
  medicine: 'Faculty of Medicine (Amsterdam UMC)',
  dentistry: 'Faculty of Dentistry (ACTA)',
  interdisciplinary: 'Interdisciplinary programme (AUC, PPLE, ...)',
  other_uva: 'Other UvA programme',
  not_uva: 'Not a UvA student',
}

export const REGION_LABELS = {
  east_asia: 'East Asia',
  southeast_asia: 'Southeast Asia',
  south_asia: 'South Asia',
  middle_east_central_asia: 'Middle East & Central Asia',
  europe: 'Europe',
  north_america: 'North America',
  latin_america_caribbean: 'Latin America & Caribbean',
  africa: 'Africa',
  oceania: 'Oceania',
}

export function facultyLabel(value) {
  return FACULTY_LABELS[value] || ''
}

export function regionLabel(value) {
  return REGION_LABELS[value] || ''
}
