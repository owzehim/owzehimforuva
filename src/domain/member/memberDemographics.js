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

export const FACULTY_LABELS = {
  en: {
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
  },
  ko: {
    economics_business: '경제경영대학 (Economics and Business)',
    humanities: '인문대학 (Humanities)',
    law: '법과대학 (Amsterdam Law School)',
    science: '자연과학대학 (Science)',
    social_behavioural_sciences: '사회행동과학대학 (Social and Behavioural Sciences)',
    medicine: '의과대학 (Amsterdam UMC)',
    dentistry: '치과대학 (ACTA)',
    interdisciplinary: '학제간 프로그램 (AUC, PPLE 등)',
    other_uva: '기타 UvA 프로그램',
    not_uva: 'UvA 학생 아님',
  },
}

export const REGION_LABELS = {
  en: {
    east_asia: 'East Asia',
    southeast_asia: 'Southeast Asia',
    south_asia: 'South Asia',
    middle_east_central_asia: 'Middle East & Central Asia',
    europe: 'Europe',
    north_america: 'North America',
    latin_america_caribbean: 'Latin America & Caribbean',
    africa: 'Africa',
    oceania: 'Oceania',
  },
  ko: {
    east_asia: '동아시아',
    southeast_asia: '동남아시아',
    south_asia: '남아시아',
    middle_east_central_asia: '중동·중앙아시아',
    europe: '유럽',
    north_america: '북미',
    latin_america_caribbean: '중남미·카리브',
    africa: '아프리카',
    oceania: '오세아니아',
  },
}

export function facultyLabel(value, language = 'en') {
  return FACULTY_LABELS[language]?.[value] || FACULTY_LABELS.en[value] || ''
}

export function regionLabel(value, language = 'en') {
  return REGION_LABELS[language]?.[value] || REGION_LABELS.en[value] || ''
}
