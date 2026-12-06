// ─────────────────────────────────────────────────────────────────────────────
// src/domain/member/memberRegistration.js
//
// Pure business logic — no React, no Supabase.
// ✅ Copy this file as-is into your future React Native project.
// ─────────────────────────────────────────────────────────────────────────────

import { isBirthYearGroup, isFaculty, isRegion } from './memberDemographics.js';

/**
 * Validates the registration form data.
 * Returns an error string if invalid, or '' if valid.
 *
 * @param {object} fields
 * @returns {string}
 */
export function validateRegistrationForm(fields) {
  const {
    firstName,
    lastName,
    email,
    studentNumber,
    educationLevel,
    faculty,
    regionOfOrigin,
    birthYearGroup,
  } = fields;

  if (!firstName?.trim()) return 'First name is required';
  if (!lastName?.trim()) return 'Last name is required';
  if (!email?.trim()) return 'Email is required';
  if (!email.includes('@')) return 'Please enter a valid email';
  if (!studentNumber?.trim()) return 'Student number is required';
  if (!isFaculty(faculty)) return 'Faculty is required';
  if (regionOfOrigin && !isRegion(regionOfOrigin)) return 'Please choose a region from the list';
  if (birthYearGroup && !isBirthYearGroup(birthYearGroup)) return 'Please enter a valid year of birth';
  if (!educationLevel) return 'Programme is required';

  return '';
}

/** Normalize optional gender values to the database enum; empty means unknown. */
export function normalizeGenderForDb(gender) {
  const normalized = String(gender || '').trim().toLowerCase()
  const map = {
    female: 'female',
    male: 'male',
    'non-binary': 'non_binary',
    'prefer not to say': 'prefer_not_to_say',
    '\uC5EC\uC131': 'female',
    '\uB0A8\uC131': 'male',
    '\uB17C\uBC14\uC774\uB108\uB9AC': 'non_binary',
    '\uC751\uB2F5 \uAC70\uC808': 'prefer_not_to_say',
  }
  return map[normalized] || null
}
