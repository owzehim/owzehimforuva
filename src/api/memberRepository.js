// ─────────────────────────────────────────────────────────────────────────────
// src/api/memberRepository.js
//
// All Supabase calls for member registration.
// ✅ Copy this file as-is into your future React Native project
// (Supabase JS client works in React Native too).
// ─────────────────────────────────────────────────────────────────────────────

import { supabase } from '../lib/supabase';
import { getCaptchaOptions } from '../lib/captcha';
import { confirmationRedirectUrl } from '../domain/auth/emailConfirmationReturn';
import { getLanguage } from '../lib/language';

export const ALREADY_REGISTERED_MESSAGE =
  '\uC774\uBBF8 \uAC00\uC785\uB41C \uD68C\uC6D0\uC785\uB2C8\uB2E4. \uB85C\uADF8\uC778\uD558\uAC70\uB098 \uC774\uBA54\uC77C \uC778\uC99D\uC744 \uD655\uC778\uD574\uC8FC\uC138\uC694.';

export async function changeUnconfirmedRegistrationEmail({ currentEmail, newEmail, password, captchaToken, returnToken }) {
  const { data, error } = await supabase.functions.invoke('change-pending-email', {
    body: { currentEmail, newEmail, password, captchaToken, returnToken },
  });

  if (error) {
    let message = error.message || 'Unable to change the email address.';
    const response = error.context;
    if (response && typeof response.clone === 'function') {
      try {
        const body = await response.clone().json();
        if (typeof body?.message === 'string' && body.message.trim()) {
          message = body.message;
        }
      } catch {
        // Keep the SDK message when the function response is not JSON.
      }
    }
    throw new Error(message);
  }
  if (!data?.success) throw new Error(data?.message || 'Unable to change the email address.');
}

function isAlreadyRegisteredError(error) {
  const message = String(error?.message || '').toLowerCase();
  const code = String(error?.code || '').toLowerCase();

  return (
    code === '23505' ||
    message.includes('duplicate key') ||
    message.includes('already registered') ||
    message.includes('already exists') ||
    message.includes('members_user_id_key') ||
    message.includes('members_use_id_key')
  );
}

/**
 * Creates a Supabase Auth account and stores only pending profile metadata.
 * The members row is created server-side after the email is confirmed.
 *
 * @param {{
 *  email: string,
 *  password: string,
 *  firstName: string,
 *  lastName: string,
 *  firstNameKorean?: string,
 *  lastNameKorean?: string,
 *  studentNumber: string,
 *  birthYearGroup: string | null,   // e.g. '2004-2007'; the exact year is never sent
 *  gender: string,
 *  regionOfOrigin: string | null,
 *  university: string,
 *  faculty: string,
 *  educationLevel: 'foundation' | 'bachelor' | 'master' | 'alumni',
 *  legalDocumentsVersion?: string,
 *  ageConfirmed: boolean,
 * }} payload
 *
 * @returns {Promise<{ userId: string | null, confirmationEmailResent?: boolean }>}
 */
export async function registerMember(payload) {
  const {
    email,
    password,
    firstName,
    lastName,
    firstNameKorean,
    lastNameKorean,
    studentNumber,
    birthYearGroup,
    gender,
    regionOfOrigin,
    university,
    faculty,
    educationLevel,
    legalDocumentsVersion,
    ageConfirmed,
  } = payload;

  const normalizedEmail = email.trim().toLowerCase();

  // Create the Auth user. The requested profile is untrusted pending data;
  // only the server creates the members row after Supabase confirms the email.
  const { data: authData, error: authError } = await supabase.auth.signUp({
    email: normalizedEmail,
    password,
    options: {
      emailRedirectTo: confirmationRedirectUrl(payload.returnToken, undefined, getLanguage()),
      ...getCaptchaOptions(payload.captchaToken),
      // You can pass extra metadata here if needed
      data: {
        first_name: firstName,
        last_name: lastName,
        registration: {
          first_name: firstName,
          last_name: lastName,
          first_name_korean: firstNameKorean || null,
          last_name_korean: lastNameKorean || null,
          student_number: studentNumber,
          birth_year_group: birthYearGroup || null,
          gender,
          region_of_origin: regionOfOrigin || null,
          university,
          faculty,
          education_level: educationLevel,
          privacy_policy_version: legalDocumentsVersion || null,
          legal_documents: {
            terms: legalDocumentsVersion || null,
            privacy: legalDocumentsVersion || null,
            community: legalDocumentsVersion || null,
          },
          age_16_plus_confirmed: ageConfirmed === true,
        },
      },
    },
  });

  // SEC-15: an address that already has an account gets the same "check your
  // email" result as a new one, so sign-up cannot be used to learn whether
  // someone is registered. No account is created and Supabase sends no email.
  if (authError) {
    if (isAlreadyRegisteredError(authError)) {
      return { userId: null };
    }
    throw new Error(authError.message);
  }

  const userId = authData.user?.id;
  if (!userId) {
    throw new Error(
      'Account was created but user ID is missing. Please contact support.'
    );
  }

  // Supabase answers an existing address with a placeholder user without
  // identities; treat it like a new sign-up (SEC-15, see above).
  const identities = authData.user?.identities;
  if (Array.isArray(identities) && identities.length === 0) {
    return { userId: null };
  }

  return { userId };
}
