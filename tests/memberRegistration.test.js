import assert from 'node:assert/strict'
import { test } from 'node:test'

import { normalizeGenderForDb, validateRegistrationForm } from '../src/domain/member/memberRegistration.js'
import { birthYearToGroup, isBirthYearGroup, FACULTY_VALUES, REGION_VALUES } from '../supabase/functions/_shared/memberDemographics.js'
import { FACULTY_LABELS, REGION_LABELS } from '../src/domain/member/memberDemographics.js'

test('registration accepts omitted optional demographic fields', () => {
  assert.equal(validateRegistrationForm({
    firstName: 'Test',
    lastName: 'Member',
    email: 'test@example.org',
    studentNumber: '12345678',
    educationLevel: 'alumni',
    faculty: 'science',
  }), '')
  assert.equal(normalizeGenderForDb(''), null)
})

test('supported gender answers map to database enum values', () => {
  assert.equal(normalizeGenderForDb('non-binary'), 'non_binary')
  assert.equal(normalizeGenderForDb('prefer not to say'), 'prefer_not_to_say')
  assert.equal(normalizeGenderForDb('unrecognized'), null)
})

test('faculty is required and must come from the fixed list', () => {
  const base = { firstName: 'T', lastName: 'M', email: 't@example.org', studentNumber: '1', educationLevel: 'bachelor' }
  assert.equal(validateRegistrationForm(base), 'Faculty is required')
  assert.equal(validateRegistrationForm({ ...base, faculty: 'Business Administration' }), 'Faculty is required')
  assert.equal(validateRegistrationForm({ ...base, faculty: 'not_uva' }), '')
  assert.notEqual(validateRegistrationForm({ ...base, faculty: 'law', regionOfOrigin: 'Netherlands' }), '')
})

test('a typed year of birth becomes a fixed 4-year range that never needs a yearly update', () => {
  assert.equal(birthYearToGroup(2000, 2026), '2000-2003')
  assert.equal(birthYearToGroup('2003', 2026), '2000-2003')
  assert.equal(birthYearToGroup(2004, 2026), '2004-2007')
  assert.equal(birthYearToGroup(2010, 2026), '2008-2011')
  assert.equal(birthYearToGroup(1999, 2026), '1996-1999')
  assert.equal(birthYearToGroup(1997, 2026), '1996-1999')
  assert.equal(birthYearToGroup(2031, 2040), '2028-2031')
  for (const bad of ['', '20', 'abcd', 1899, 2027, '2004.5']) assert.equal(birthYearToGroup(bad, 2026), null, String(bad))
  assert.equal(isBirthYearGroup('2004-2007', 2026), true)
  assert.equal(isBirthYearGroup('1996-1999', 2026), true)
  assert.equal(isBirthYearGroup('2005-2008', 2026), false)
  assert.equal(isBirthYearGroup('2004-2006', 2026), false)
  assert.equal(isBirthYearGroup('2028-2031', 2026), false)
})

test('every faculty and region has an English and Korean label; the Netherlands is not separate', () => {
  for (const lang of ['en', 'ko']) {
    assert.deepEqual(Object.keys(FACULTY_LABELS[lang]), FACULTY_VALUES)
    assert.deepEqual(Object.keys(REGION_LABELS[lang]), REGION_VALUES)
  }
  assert.equal(REGION_VALUES.includes('netherlands'), false)
})
