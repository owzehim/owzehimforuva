// src/pages/RegistrationPage.jsx
//
// Presentation only ??all logic lives in useRegisterMember hook.
// ??Do NOT copy to React Native ??rewrite UI with RN components.

import { useState, useEffect, useRef, useCallback } from 'react';
import { viewportMatches } from '../lib/stableViewport';
import { shakeElement, INVALID_FIELD_CLASS } from '../lib/fieldShake';
import { useNavigate } from 'react-router-dom';
import { Camera, CaretDown, CaretLeft, CheckCircle, EnvelopeSimple, Eye, EyeSlash, UserCircle, XCircle } from '@phosphor-icons/react';
import Cropper from 'react-easy-crop';
import { useRegisterMember } from '../hooks/useRegisterMember';
import { FACULTY_LABELS, REGION_LABELS } from '../domain/member/memberDemographics';
import { LEGAL_DOCUMENT_VERSION, legalDocuments } from '../content/legalDocuments';
import { isProductionEnv } from '../lib/appEnv';
import { getPastelColor } from '../lib/avatarColor';
import CaptchaChallenge from '../components/CaptchaChallenge';
import InfoTip from '../components/InfoTip';
import { isCaptchaEnabled } from '../lib/captcha';
import { koreanAuthError } from '../domain/auth/authRules';
import { checkSignupEmailConfirmation, resendConfirmationEmail, sendEmailConfirmationReturnSignal } from '../api/authRepository';
import { watchEmailConfirmation } from '../domain/auth/emailConfirmationReturn';
import { useModalFocus } from '../hooks/useModalFocus';
import { focusHeading } from '../lib/focusHeading';

const isMobileChromeBrowser = typeof navigator !== 'undefined'
  && /(?:Chrome|CriOS)\//.test(navigator.userAgent)
  && /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent);

function isCompactPortraitViewport() {
  if (
    typeof window === 'undefined' ||
    typeof window.matchMedia !== 'function' ||
    !viewportMatches({ orientation: 'portrait' })
  ) {
    return false;
  }

  const screenHeight = window.screen?.availHeight || window.screen?.height;
  const isTouchViewport = window.matchMedia('(pointer: coarse)').matches;
  // The virtual keyboard can shrink innerHeight on phones. Keep the compact
  // layout decision tied to the device viewport so the bottom action does not
  // jump when a dropdown input receives or loses focus.
  const layoutHeight = isTouchViewport && screenHeight ? screenHeight : window.innerHeight;
  return layoutHeight <= 760;
}

const GENDERS = ['female', 'male', 'non-binary', 'prefer not to say'];
const GENDERS_KO = ['여성', '남성', '논바이너리', '응답 거절'];
const CUSTOM_TYPE_OPTION = 'Other (please specify)';
const UNIVERSITY_OPTIONS = ['University of Amsterdam (UvA)'];

const SORTED_GENDERS = [...GENDERS].sort((a, b) => a.localeCompare(b));
const SORTED_GENDERS_KO = [...GENDERS_KO].sort((a, b) => a.localeCompare(b, 'ko'));
const SORTED_UNIVERSITIES = [...UNIVERSITY_OPTIONS].sort((a, b) => a.localeCompare(b)).concat(CUSTOM_TYPE_OPTION);

const filled = (value) => String(value || '').trim().length > 0;
const isUnderSixteenByBirthYear = (value) => {
  const normalized = String(value || '').trim();
  if (!normalized) return false;
  const year = Number(normalized);
  return Number.isInteger(year) && year > new Date().getFullYear() - 16;
};

function getRegistrationStepComplete(step, formData) {
  if (step === 'about' && isUnderSixteenByBirthYear(formData.yearOfBirth)) return false;
  if (!isProductionEnv) return true;

  if (step === 'about') {
    return (
      filled(formData.firstName) &&
      filled(formData.lastName)
    );
  }

  if (step === 'academic') {
    return (
      filled(formData.university) &&
      filled(formData.faculty) &&
      filled(formData.studentNumber) &&
      filled(formData.educationLevel)
    );
  }

  return true;
}

function getNextButtonStyle(isComplete) {
  return {
    ...s.submitBtn,
    opacity: isComplete ? 1 : 0.6,
    cursor: isComplete ? 'pointer' : 'not-allowed',
  };
}

const AUTH_BOX_WIDTH = 'min(var(--app-screen-width, min(calc(100vw - 32px), 398px)), 368px)';
const CONFIRMATION_EVENT_KEY = 'uvain-email-confirmation-result';

async function getCroppedImgAsFile(imageSrc, pixelCrop, fileName = 'profile.jpg') {
  const img = new Image();
  img.crossOrigin = 'anonymous';
  img.src = imageSrc;
  await new Promise((resolve, reject) => {
    img.onload = resolve;
    img.onerror = reject;
  });

  const canvas = document.createElement('canvas');
  canvas.width = pixelCrop.width;
  canvas.height = pixelCrop.height;
  canvas
    .getContext('2d')
    .drawImage(
      img,
      pixelCrop.x,
      pixelCrop.y,
      pixelCrop.width,
      pixelCrop.height,
      0,
      0,
      pixelCrop.width,
      pixelCrop.height
    );

  const blob = await new Promise((resolve, reject) => {
    canvas.toBlob((result) => {
      if (!result) {
        reject(new Error('Canvas is empty'));
        return;
      }
      resolve(result);
    }, 'image/jpeg', 0.95);
  });

  return new File([blob], fileName, { type: 'image/jpeg' });
}

// ?? Translations ????????????????????????????????????????????????????????????????
const translations = {
  en: {
    title: 'Sign up',
    subtitle: 'Your membership will be inactive after registration. The board will activate it once verified.',
    aboutYou: 'About you',
    academicInfo: 'Academic Information',
    finalStep: 'And That',
    firstName: 'First name (English) *',
    lastName: 'Last name (English) *',
    firstNameKorean: 'First name (Korean, optional)',
    lastNameKorean: 'Last name (Korean, optional)',
    yearOfBirth: 'Year of birth (optional)',
    yearOfBirthInfo: 'About year of birth',
    yearOfBirthHint: 'To protect your privacy, only a 4-year birth year range (e.g., 2004–2007) is stored instead of your exact birth year.',
    underSixteenByBirthYear: 'You must be at least 16 years old to register.',
    gender: 'Gender (optional)',
    region: 'Region of origin (optional)',
    university: 'University *',
    faculty: 'Faculty *',
    studentNumber: 'Student number *',
    programme: 'Programme *',
    email: 'Email *',
    password: 'Password *',
    confirmPassword: 'Confirm password *',
    profilePicture: 'Profile picture (add later in Settings)',
    next: 'Next',
    back: 'Back',
    createAccount: 'Create account',
    creatingAccount: 'Creating account…',
    requiredFields: '* Required fields',
    passwordMismatch: 'Passwords do not match',
    checkEmail: 'Check your email',
    emailSent: 'We sent a confirmation link to',
    verifyEmail: 'Please open that email, verify your address, then come back and log in.',
    existingAccountHint: 'If this address already has an account, no email is sent. Log in, or reset your password from the login screen.',
    goToLogin: 'Go to login',
    alreadyHaveAccount: 'Already have an account?',
    logIn: 'Log in',
    selectGender: 'Select gender',
    selectRegion: 'Select region',
    selectUniversity: 'Select university',
    selectFaculty: 'Select faculty',
    foundation: 'Foundation',
    bachelor: 'Bachelor',
    master: 'Masters',
    alumni: 'Alumni',
  },
  ko: {
    title: '회원가입',
    subtitle: '등록 후 회원 자격은 비활성 상태입니다. 임원 확인 후 활성화됩니다.',
    aboutYou: '당신에 대해',
    academicInfo: '학력 정보',
    finalStep: '마지막 단계',
    firstName: '이름 (영문) *',
    lastName: '성 (영문) *',
    firstNameKorean: '이름 (한글, 선택사항)',
    lastNameKorean: '성 (한글, 선택사항)',
    yearOfBirth: '출생 연도 (선택사항)',
    yearOfBirthInfo: '출생 연도 안내',
    yearOfBirthHint: '개인정보 보호를 위해 정확한 출생 연도 대신 4년 단위 구간(예: 2004–2007)으로만 저장됩니다.',
    underSixteenByBirthYear: '만 16세 이상만 가입할 수 있습니다.',
    gender: '성별 (선택사항)',
    region: 'Region of origin (선택사항)',
    university: '대학교 *',
    faculty: 'Faculty *',
    studentNumber: 'Student number *',
    programme: '프로그램 *',
    email: '이메일 *',
    password: '비밀번호 *',
    confirmPassword: '비밀번호 확인 *',
    profilePicture: '프로필 사진 (가입 후 설정에서 추가)',
    next: '다음',
    back: '뒤로',
    createAccount: '계정 만들기',
    creatingAccount: '계정 생성 중…',
    requiredFields: '* 필수 항목',
    passwordMismatch: '비밀번호가 일치하지 않습니다',
    checkEmail: '이메일 확인',
    emailSent: '확인 링크를 다음 주소로 보냈습니다',
    verifyEmail: '해당 이메일을 열고 주소를 확인한 뒤 다시 로그인해 주세요.',
    existingAccountHint: '이미 가입된 주소라면 메일이 발송되지 않습니다. 로그인하거나 로그인 화면에서 비밀번호를 재설정해 주세요.',
    goToLogin: '로그인으로 이동',
    alreadyHaveAccount: '이미 계정이 있으신가요?',
    logIn: '로그인',
    selectGender: '성별 선택',
    selectRegion: 'Select region',
    selectUniversity: '대학교 선택',
    selectFaculty: 'Select faculty',
    foundation: 'Foundation',
    bachelor: 'Bachelor',
    master: 'Masters',
    alumni: 'Alumni',
  },
};
// ?? Typeahead select component ????????????????????????????????????????????????
function TypeaheadSelect({ name, value, onChange, options, placeholder = '', allowCustom = false }) {
  const [searchText, setSearchText] = useState('');
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const [dropdownMaxHeight, setDropdownMaxHeight] = useState(114);
  const containerRef = useRef(null);
  const inputRef = useRef(null);
  const listRef = useRef(null);
  const listId = `${name}-options`;

  useEffect(() => {
    const handler = (e) => {
      if (!containerRef.current) return;
      if (!containerRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  const filtered = options.filter((opt) =>
    opt.toLowerCase().includes(searchText.toLowerCase())
  );

  useEffect(() => {
    if (!open) return undefined;

    const updateDropdownPlacement = () => {
      const bounds = containerRef.current?.getBoundingClientRect();
      if (!bounds) return;

      const visualViewport = window.visualViewport;
      const viewportTop = visualViewport?.offsetTop || 0;
      const viewportBottom = viewportTop + (visualViewport?.height || window.innerHeight);
      const availableBelow = Math.max(0, viewportBottom - bounds.bottom - 8);
      const desiredHeight = Math.min(4, filtered.length) * 28 + 2;
      const maxHeight = Math.max(1, Math.floor(Math.min(desiredHeight, availableBelow)));

      setDropdownMaxHeight((current) => current === maxHeight ? current : maxHeight);
    };

    updateDropdownPlacement();
    window.addEventListener('resize', updateDropdownPlacement);
    window.addEventListener('scroll', updateDropdownPlacement, true);
    window.visualViewport?.addEventListener('resize', updateDropdownPlacement);
    window.visualViewport?.addEventListener('scroll', updateDropdownPlacement);
    return () => {
      window.removeEventListener('resize', updateDropdownPlacement);
      window.removeEventListener('scroll', updateDropdownPlacement, true);
      window.visualViewport?.removeEventListener('resize', updateDropdownPlacement);
      window.visualViewport?.removeEventListener('scroll', updateDropdownPlacement);
    };
  }, [open, filtered.length]);

  const listOpen = open && filtered.length > 0;

  useEffect(() => {
    if (!listOpen || activeIndex < 0) return;
    listRef.current?.children[activeIndex]?.scrollIntoView({ block: 'nearest' });
  }, [listOpen, activeIndex]);

  const openList = () => {
    setSearchText(value || '');
    setActiveIndex(-1);
    setOpen(true);
  };

  // A tap closes the phone keyboard; a choice made with the keyboard keeps
  // focus in the box so Tab continues to the next one.
  const handleSelect = (val, { keepFocus = false } = {}) => {
    setOpen(false);
    setActiveIndex(-1);
    if (!keepFocus) inputRef.current?.blur();
    if (allowCustom && val === CUSTOM_TYPE_OPTION) {
      setSearchText('');
      onChange({ target: { name, value: '' } });
      return;
    }
    setSearchText(val);
    onChange({ target: { name, value: val } });
  };

  const handleInputChange = (e) => {
    const val = e.target.value;
    setSearchText(val);
    setActiveIndex(-1);
    setOpen(true);
    if (allowCustom || val === '') {
      onChange({ target: { name, value: val } });
    }
  };

  const handleKeyDown = (e) => {
    if (e.nativeEvent.isComposing) return;
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      if (!open) {
        openList();
        return;
      }
      if (filtered.length === 0) return;
      const step = e.key === 'ArrowDown' ? 1 : -1;
      setActiveIndex((current) => (
        current < 0
          ? (step > 0 ? 0 : filtered.length - 1)
          : (current + step + filtered.length) % filtered.length
      ));
      return;
    }
    if (e.key === 'Enter' && listOpen && filtered[activeIndex]) {
      e.preventDefault();
      handleSelect(filtered[activeIndex], { keepFocus: true });
      return;
    }
    if (e.key === 'Escape' && open) {
      e.preventDefault();
      setOpen(false);
      setActiveIndex(-1);
    }
  };

  return (
      <div ref={containerRef} className={`registration-typeahead registration-typeahead-${name}`} style={s.typeaheadContainer}>
      <input
        ref={inputRef}
        id={name}
        name={name}
        value={open ? searchText : value || ''}
        onChange={handleInputChange}
        onFocus={openList}
        onBlur={() => setOpen(false)}
        onKeyDown={handleKeyDown}
        role="combobox"
        aria-autocomplete="list"
        aria-expanded={listOpen}
        aria-controls={listId}
        aria-activedescendant={listOpen && filtered[activeIndex] ? `${listId}-${activeIndex}` : undefined}
        placeholder={placeholder}
        style={{ ...s.input, ...s.typeaheadInputSpacer }}
        autoComplete="off"
      />
      <span style={s.dropdownIcon}>
        <CaretDown size={16} weight="bold" />
      </span>
      {listOpen && (
        <div
          ref={listRef}
          id={listId}
          role="listbox"
          aria-labelledby={`${name}-label`}
          tabIndex={-1}
          onMouseDown={(e) => e.preventDefault()}
          className="registration-typeahead-list"
          style={{ ...s.typeaheadList, maxHeight: `${dropdownMaxHeight}px` }}
        >
          {filtered.map((opt, index) => (
            <div
              key={opt}
              id={`${listId}-${index}`}
              role="option"
              aria-selected={index === activeIndex}
              style={index === activeIndex ? { ...s.typeaheadItem, ...s.typeaheadItemActive } : s.typeaheadItem}
              onMouseDown={(e) => {
                e.preventDefault();
                handleSelect(opt);
              }}
            >
              {opt}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// ?? Main component ????????????????????????????????????????????????????????????
// Fixed choices stored as keys (faculty, region); the member sees the label in
// the current language.
function KeyedTypeaheadSelect({ name, value, onChange, labels }) {
  const options = Object.values(labels);
  const keyByLabel = Object.fromEntries(Object.entries(labels).map(([key, label]) => [label, key]));
  return (
    <TypeaheadSelect
      name={name}
      value={labels[value] || ''}
      onChange={(e) => onChange({ target: { name, value: keyByLabel[e.target.value] || '' } })}
      options={options}
      placeholder=""
    />
  );
}

export default function RegistrationPage() {
  const navigate = useNavigate();
  const [language, setLanguage] = useState('ko');

  useEffect(() => {
    document.documentElement.lang = language;
    return () => {
      document.documentElement.lang = 'ko';
    };
  }, [language]);
  const [viewportOrientation, setViewportOrientation] = useState(() => (
    typeof window !== 'undefined' && viewportMatches({ orientation: 'portrait' })
      ? 'portrait'
      : 'landscape'
  ));
  const [stableChromeViewportHeight, setStableChromeViewportHeight] = useState(() => (
    isMobileChromeBrowser ? window.innerHeight : null
  ));

  useEffect(() => {
    const updateOrientation = () => {
      const nextOrientation = viewportMatches({ orientation: 'portrait' })
        ? 'portrait'
        : 'landscape';

      setViewportOrientation((currentOrientation) => {
        if (currentOrientation === nextOrientation) return currentOrientation;

        if (isMobileChromeBrowser) {
          window.requestAnimationFrame(() => {
            window.requestAnimationFrame(() => {
              setStableChromeViewportHeight(window.innerHeight);
            });
          });
        }

        return nextOrientation;
      });
    };

    window.addEventListener('resize', updateOrientation);
    window.addEventListener('orientationchange', updateOrientation);
    window.screen?.orientation?.addEventListener?.('change', updateOrientation);
    return () => {
      window.removeEventListener('resize', updateOrientation);
      window.removeEventListener('orientationchange', updateOrientation);
      window.screen?.orientation?.removeEventListener?.('change', updateOrientation);
    };
  }, []);
  const fileInputRef = useRef(null);
  const [profilePreviewUrl, setProfilePreviewUrl] = useState('');
  const [cropImageSrc, setCropImageSrc] = useState(null);
  const [cropFileName, setCropFileName] = useState('profile.jpg');
  const [crop, setCrop] = useState({ x: 0, y: 0 });
  const [zoom, setZoom] = useState(1);
  const [croppedAreaPixels, setCroppedAreaPixels] = useState(null);
  const [legalAgreements, setLegalAgreements] = useState({
    terms: false,
    privacy: false,
    community: false,
  });
  const [ageConfirmed, setAgeConfirmed] = useState(false);
  const [activeLegalDoc, setActiveLegalDoc] = useState(null);
  const [captchaResetKey, setCaptchaResetKey] = useState(0);
  const [showSignupCaptcha, setShowSignupCaptcha] = useState(false);
  const [confirmationResult, setConfirmationResult] = useState('');
  const [confirmationCheckError, setConfirmationCheckError] = useState('');
  const [confirmationCheckNeedsCaptcha, setConfirmationCheckNeedsCaptcha] = useState(false);
  const [confirmationCheckCaptchaToken, setConfirmationCheckCaptchaToken] = useState('');
  const [confirmationCheckCaptchaResetKey, setConfirmationCheckCaptchaResetKey] = useState(0);
  const confirmationCheckStartedRef = useRef(false);
  const [retryEmail, setRetryEmail] = useState('');
  const [retryCaptchaToken, setRetryCaptchaToken] = useState('');
  const [retryCaptchaResetKey, setRetryCaptchaResetKey] = useState(0);
  const [resendingConfirmation, setResendingConfirmation] = useState(false);
  const [resendConfirmationMessage, setResendConfirmationMessage] = useState('');
  const [resendConfirmationError, setResendConfirmationError] = useState('');
  const captchaSubmissionStartedRef = useRef(false);

  useEffect(() => {
    const previousBodyOverflow = document.body.style.overflow;
    const previousHtmlOverflow = document.documentElement.style.overflow;
    document.body.style.overflow = 'hidden';
    document.documentElement.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = previousBodyOverflow;
      document.documentElement.style.overflow = previousHtmlOverflow;
    };
  }, []);

  const {
    step,
    formData,
    confirmationReturnToken,
    setConfirmationReturnToken,
    loading,
    error: registrationError,
    handleChange,
    handleEducationLevelChange,
    handleSubmit,
    goNext,
    goBack,
    editEmail,
  } = useRegisterMember();

  const visibleStep = step;
  // A new step replaces the whole form, so focus follows to its heading.
  const focusedStepRef = useRef(visibleStep);
  useEffect(() => {
    if (focusedStepRef.current === visibleStep) return;
    focusedStepRef.current = visibleStep;
    focusHeading(document.querySelector('.registration-page-enter') || document);
  }, [visibleStep]);
  const visibleConfirmationResult = confirmationResult;

  const t = translations[language];
  // Server errors arrive in English; the Korean form shows them in Korean.
  const error = registrationError && language === 'ko' ? koreanAuthError(registrationError) : registrationError;
  const displayName =
    `${formData.lastNameKorean || ''}${formData.firstNameKorean || ''}`.trim() ||
    `${formData.firstName || ''} ${formData.lastName || ''}`.trim();
  const greetingName = language === 'ko'
    ? (formData.firstNameKorean || formData.firstName || '회원')
    : (formData.firstName || 'member');
  const pastelBg = getPastelColor('registration-default-profile');

  useEffect(() => {
    return () => {
      if (profilePreviewUrl) URL.revokeObjectURL(profilePreviewUrl);
    };
  }, [profilePreviewUrl]);

  const handleProfileFileChange = (e) => {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      setCropImageSrc(reader.result);
      setCropFileName(file.name || 'profile.jpg');
      setCrop({ x: 0, y: 0 });
      setZoom(1);
      setCroppedAreaPixels(null);
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleCropConfirm = async () => {
    if (!cropImageSrc || !croppedAreaPixels) return;
    const croppedFile = await getCroppedImgAsFile(cropImageSrc, croppedAreaPixels, cropFileName);
    setProfilePreviewUrl((current) => {
      if (current) URL.revokeObjectURL(current);
      return URL.createObjectURL(croppedFile);
    });
    setCropImageSrc(null);
    setCroppedAreaPixels(null);
  };

  const closeCropper = () => {
    setCropImageSrc(null);
    setCroppedAreaPixels(null);
  };

  const handleAgreementChange = (name, checked) => {
    setLegalAgreements((current) => ({ ...current, [name]: checked }));
  };

  const submitRegistration = async (token = '') => {
    if (captchaSubmissionStartedRef.current) return;
    captchaSubmissionStartedRef.current = true;

    try {
      try { window.localStorage.removeItem(CONFIRMATION_EVENT_KEY); } catch { /* Storage may be unavailable. */ }
      await handleSubmit({ preventDefault() {} }, {
        legalAccepted: Object.values(legalAgreements).every(Boolean),
        ageConfirmed,
        captchaToken: token,
        ageConfirmationError: language === 'ko'
          ? '만 16세 이상만 가입할 수 있습니다.'
          : 'You must confirm that you are at least 16 years old.',
        legalDocumentsVersion: LEGAL_DOCUMENT_VERSION,
      });
    } finally {
      captchaSubmissionStartedRef.current = false;
      if (isCaptchaEnabled) {
        setCaptchaResetKey((key) => key + 1);
      }
    }
  };

  const handleAccountSubmit = (event) => {
    event.preventDefault();
    if (!isCaptchaEnabled) {
      void submitRegistration();
      return;
    }
    setCaptchaResetKey((key) => key + 1);
    setShowSignupCaptcha(true);
  };

  const handleSignupCaptchaVerify = (token) => {
    if (token && showSignupCaptcha && !loading) {
      void submitRegistration(token);
    }
  };

  const returnToAccountForm = () => {
    setShowSignupCaptcha(false);
    setCaptchaResetKey((key) => key + 1);
  };

  const handleEditEmail = () => {
    setConfirmationResult('');
    setResendConfirmationMessage('');
    setResendConfirmationError('');
    returnToAccountForm();
    editEmail();
  };

  const handleResendConfirmation = async () => {
    setResendingConfirmation(true);
    setResendConfirmationMessage('');
    setResendConfirmationError('');
    try {
      const returnToken = crypto.randomUUID();
      await resendConfirmationEmail(retryEmail, retryCaptchaToken, returnToken);
      setConfirmationReturnToken(returnToken);
      setConfirmationResult('');
      setResendConfirmationMessage(language === 'ko' ? '인증 이메일을 다시 보냈습니다.' : 'The confirmation email has been sent again.');
    } catch (resendError) {
      setResendConfirmationError(language === 'ko' ? koreanAuthError(resendError.message) : (resendError.message || 'Could not resend the confirmation email.'));
    } finally {
      setResendingConfirmation(false);
      if (isCaptchaEnabled) {
        setRetryCaptchaToken('');
        setRetryCaptchaResetKey((key) => key + 1);
      }
    }
  };

  const handleCheckConfirmation = useCallback(async (captchaToken = confirmationCheckCaptchaToken) => {
    if (
      confirmationCheckStartedRef.current ||
      !formData.email ||
      !formData.password ||
      (confirmationCheckNeedsCaptcha && !captchaToken)
    ) return;
    confirmationCheckStartedRef.current = true;
    setConfirmationCheckError('');
    try {
      const confirmed = await checkSignupEmailConfirmation(
        formData.email,
        formData.password,
        captchaToken,
      );
      if (confirmed) {
        setConfirmationResult('success');
        setRetryEmail(formData.email || '');
        return;
      }
    } catch (checkError) {
      if (checkError.code === 'captcha_failed' || checkError.code === 'captcha_required') {
        setConfirmationCheckNeedsCaptcha(true);
        setConfirmationCheckCaptchaToken('');
        setConfirmationCheckCaptchaResetKey((key) => key + 1);
      } else if (checkError.code === 'invalid_credentials') {
        setConfirmationCheckError(language === 'ko'
          ? '비밀번호를 확인할 수 없습니다. 가입할 때 입력한 비밀번호로 다시 시도해 주세요.'
          : 'The password could not be verified. Try the password used during sign-up.');
      } else {
        setConfirmationCheckError(language === 'ko'
          ? koreanAuthError(checkError.message)
          : (checkError.message || 'Could not check the verification status. Please try again.'));
      }
    } finally {
      confirmationCheckStartedRef.current = false;
      if (captchaToken) {
        setConfirmationCheckCaptchaToken('');
        setConfirmationCheckCaptchaResetKey((key) => key + 1);
      }
    }
  }, [formData.email, formData.password, confirmationCheckCaptchaToken, confirmationCheckNeedsCaptcha, language]);

  useEffect(() => {
    if (step !== 'email') return undefined;
    if (confirmationReturnToken) {
      if (confirmationResult === 'success') return undefined;
      return watchEmailConfirmation({
        token: confirmationReturnToken,
        check: token => sendEmailConfirmationReturnSignal('check', token),
        onResult: status => {
          setConfirmationResult(status);
          setRetryEmail(formData.email || '');
        },
      });
    }

    const readConfirmationResult = (event) => {
      if (event && event.key !== CONFIRMATION_EVENT_KEY) return;
      try {
        const rawResult = window.localStorage.getItem(CONFIRMATION_EVENT_KEY);
        if (!rawResult) return;
        const result = JSON.parse(rawResult);
        if (result.status) {
          setConfirmationResult(result.status);
          setRetryEmail(formData.email || '');
        }
      } catch {
        // Ignore unavailable storage or invalid data.
      }
    };
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        readConfirmationResult();
        void handleCheckConfirmation();
      }
    };
    const handleResume = () => {
      readConfirmationResult();
      void handleCheckConfirmation();
    };

    readConfirmationResult();
    window.addEventListener('storage', readConfirmationResult);
    window.addEventListener('focus', handleResume);
    window.addEventListener('pageshow', handleResume);
    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => {
      window.removeEventListener('storage', readConfirmationResult);
      window.removeEventListener('focus', handleResume);
      window.removeEventListener('pageshow', handleResume);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [step, formData.email, handleCheckConfirmation, confirmationReturnToken, confirmationResult]);

  const profileHeroProps = {
    fileInputRef,
    profilePreviewUrl,
    pastelBg,
    onProfileClick: () => fileInputRef.current?.click(),
    t,
  };
  const handleTopBack = () => {
    if (step === 'about') {
      navigate('/public');
      return;
    }
    goBack();
  };
  const aboutComplete = getRegistrationStepComplete('about', formData);
  const academicComplete = getRegistrationStepComplete('academic', formData);

  // Final step: after successful registration, tell user to check email
  if (visibleStep === 'email') {
    if (visibleConfirmationResult) {
      const isConfirmationSuccess = visibleConfirmationResult === 'success';
      const resultTitle = isConfirmationSuccess
        ? (language === 'ko' ? '인증이 완료되었습니다' : 'Email verification is complete')
        : (language === 'ko' ? '이메일 인증을 완료하지 못했습니다.' : 'Email verification could not be completed.');
      const resultMessage = isConfirmationSuccess
        ? (language === 'ko' ? '홈 화면에서 로그인을 진행해 주세요' : 'Go to the home screen to log in')
        : (language === 'ko' ? '이메일 주소를 확인하고 인증 링크를 다시 받아 주세요.' : 'Check your email address and request a new confirmation link.');

      return (
        <div className={`phone-app-shell viewport-height-shell registration-page-enter registration-email-result-page result-page ${isConfirmationSuccess ? '' : 'result-page-form '}login-button-anchor`} style={{ ...s.page, height: '100svh', overflowY: 'auto', boxSizing: 'border-box', padding: '0 16px', fontFamily: 'var(--font-app)', '--login-button-offset': isCaptchaEnabled ? '205px' : '120px' }}>
          <style>{registrationMotionCss}</style>
          <div className={`registration-email-result-card ${isConfirmationSuccess ? 'registration-email-result-success' : 'registration-email-result-failure'}`} style={{ ...s.emailCard, position: 'relative', top: 'auto', transform: 'none', margin: 'auto', width: '100%', maxWidth: '384px', padding: '0 8px' }}>
            <div className="registration-email-result-info result-info">
              {isConfirmationSuccess
                ? <CheckCircle size={56} weight="fill" color="#f97316" />
                : <XCircle size={56} weight="fill" color="#ef4444" />}
              <h1 className="break-keep text-2xl font-semibold" style={{ color: 'var(--reg-text)' }}>{resultTitle}</h1>
              <p className="break-keep text-sm leading-relaxed" style={{ color: 'var(--reg-muted)' }}>{resultMessage}</p>
              {!isConfirmationSuccess && (
                <div className="result-fields">
                  <div className="registration-field registration-email-result-field">
                    <label htmlFor="retry-confirmation-email">
                      {language === 'ko' ? '이메일 *' : 'Email *'}
                    </label>
                    <input
                      id="retry-confirmation-email"
                      type="email"
                      autoComplete="email"
                      value={retryEmail}
                      onChange={(event) => setRetryEmail(event.target.value)}
                      placeholder=""
                      style={s.input}
                    />
                  </div>
                  {isCaptchaEnabled && (
                    <CaptchaChallenge onVerify={setRetryCaptchaToken} resetKey={retryCaptchaResetKey} />
                  )}
                </div>
              )}
            </div>
            {isConfirmationSuccess ? (
              <>
                <div className="result-spacer" aria-hidden="true" />
                <div className="result-actions">
                  <button type="button" onClick={() => navigate('/public')} className="result-primary">
                    {language === 'ko' ? '홈 화면으로 이동' : 'Return to homepage'}
                  </button>
                </div>
              </>
            ) : (
              <div className="registration-email-result-actions result-actions">
                <div className="form-message-slot">
                  {resendConfirmationError && <p role="alert" className="text-red-600 dark:text-red-400">{resendConfirmationError}</p>}
                  {!resendConfirmationError && resendConfirmationMessage && <p role="status" className="text-green-700 dark:text-green-500">{resendConfirmationMessage}</p>}
                </div>
                <button
                  type="button"
                  onClick={handleResendConfirmation}
                  disabled={resendingConfirmation || !retryEmail.trim() || (isCaptchaEnabled && !retryCaptchaToken)}
                  className="result-primary"
                >
                  {resendingConfirmation
                    ? (language === 'ko' ? '전송 중…' : 'Sending…')
                    : (language === 'ko' ? '인증 이메일 다시 보내기' : 'Resend confirmation email')}
                </button>
                <button
                  type="button"
                  onClick={() => navigate('/public')}
                  className="result-secondary"
                >
                  {language === 'ko' ? '홈 화면으로 이동' : 'Return to homepage'}
                </button>
              </div>
            )}
          </div>
        </div>
      );
    }

    return (
      <div
        className="phone-app-shell viewport-height-shell registration-page-enter registration-email-step"
        onDragStart={(event) => event.preventDefault()}
        style={{ ...s.page, fontFamily: 'var(--font-app)', WebkitTapHighlightColor: 'transparent' }}
      >
        <style>{registrationMotionCss}</style>
        <div className="registration-top-bar" style={s.topBar}>
          <button
            type="button"
            onClick={() => navigate('/public')}
            style={s.backButton}
            title="Go back"
          aria-label={language === 'ko' ? '뒤로' : 'Go back'}
          >
            <CaretLeft size={24} weight="bold" />
          </button>
          <button
            onClick={() => setLanguage(language === 'en' ? 'ko' : 'en')}
            style={s.languageToggle}
          >
            {language === 'en' ? '한국어' : 'English'}
          </button>
        </div>
        <div className="registration-email-card" style={s.emailCard}>
          <div className="registration-email-intro" style={{ textAlign: 'center', marginBottom: '22px' }}>
            <div className="registration-email-icon" style={s.emailIcon}>
              <EnvelopeSimple size={28} weight="fill" color="#f97316" />
            </div>
            <h1 style={s.title}>{t.checkEmail}</h1>
            <p style={s.emailText}>
              {t.emailSent} <br />
              <strong style={{ color: 'var(--reg-text)' }}>{formData.email}</strong>
              <br />
              {t.verifyEmail}
            </p>
            <p style={{ ...s.emailText, fontSize: '12px', marginTop: '8px' }}>{t.existingAccountHint}</p>
          </div>
          <div className="registration-email-actions">
          {confirmationCheckNeedsCaptcha && (
            <div style={{ marginTop: '10px' }}>
              <CaptchaChallenge
                onVerify={(token) => {
                  setConfirmationCheckCaptchaToken(token);
                  if (token) void handleCheckConfirmation(token);
                }}
                resetKey={confirmationCheckCaptchaResetKey}
                language={language}
                reserveSpace={false}
              />
            </div>
          )}
          {confirmationCheckError && (
            <p role="status" style={{ ...s.emailText, color: '#dc2626', marginTop: '10px' }}>
              {confirmationCheckError}
            </p>
          )}
          <button type="button" onClick={() => navigate('/public')} className="registration-email-return-button" style={s.submitBtn}>
            {language === 'ko' ? '홈 화면으로 이동' : 'Return to homepage'}
          </button>
          <button
            type="button"
            onClick={handleEditEmail}
            className="registration-email-change-button"
            style={{ ...s.ghostBtn, width: '100%', marginTop: '6px' }}
          >
            {language === 'ko' ? '\uC774\uBA54\uC77C \uC8FC\uC18C \uBCC0\uACBD' : 'Change email address'}
          </button>
          </div>
        </div>
      </div>
    );
  }

  if (showSignupCaptcha) {
    return (
      <div
        className="phone-app-shell viewport-height-shell registration-page-enter registration-captcha-step"
        onDragStart={(event) => event.preventDefault()}
        style={{ ...s.page, fontFamily: 'var(--font-app)', userSelect: 'none', WebkitUserSelect: 'none', WebkitTapHighlightColor: 'transparent' }}
      >
        <style>{registrationMotionCss}</style>
        <div className="registration-top-bar" style={s.topBar}>
          <button
            type="button"
            onClick={returnToAccountForm}
            style={s.backButton}
            title={language === 'ko' ? '뒤로' : 'Back'}
          >
            <CaretLeft size={24} weight="bold" />
          </button>
          <button
            type="button"
            onClick={() => setLanguage(language === 'en' ? 'ko' : 'en')}
            style={s.languageToggle}
          >
            {language === 'en' ? '한국어' : 'English'}
          </button>
        </div>
        <div className="registration-captcha-card" style={s.emailCard}>
          <div className="registration-captcha-intro" style={{ textAlign: 'center', marginBottom: '22px' }}>
            <div className="registration-captcha-icon" style={s.emailIcon}>
              <EnvelopeSimple size={28} weight="fill" color="#f97316" />
            </div>
            <h1 style={s.title}>
              {language === 'ko' ? '이메일 확인 링크 보내기' : 'Send email verification link'}
            </h1>
            <p style={s.emailText}>
              {language === 'ko'
                ? '아래 보안 확인을 완료한 뒤 가입 확인 이메일을 보냅니다.'
                : 'Complete the security check below to receive your signup verification email.'}
              <br />
            <strong style={{ color: 'var(--reg-text)' }}>{formData.email}</strong>
            </p>
          </div>
          <CaptchaChallenge
            onVerify={handleSignupCaptchaVerify}
            resetKey={captchaResetKey}
            language={language}
            appearance="always"
          />
          {error && <div role="alert" style={{ ...s.errorBanner, marginTop: '12px' }}>{error}</div>}
        </div>
      </div>
    );
  }

  return (
    <div
      className={`phone-app-shell viewport-height-shell registration-page-enter ${visibleStep === 'about' ? 'registration-about-step' : ''} ${visibleStep === 'academic' ? 'registration-academic-step' : ''} ${visibleStep === 'account' ? 'registration-account-step' : ''} ${formData.password && formData.confirmPassword && formData.password !== formData.confirmPassword ? 'registration-password-mismatch' : ''}`}
      onDragStart={(event) => event.preventDefault()}
      style={{
        ...s.page,
        ...(stableChromeViewportHeight ? { height: `${stableChromeViewportHeight}px` } : {}),
        fontFamily: 'var(--font-app)',
        userSelect: 'none',
        WebkitUserSelect: 'none',
        WebkitTapHighlightColor: 'transparent',
      }}
    >
      <style>{registrationMotionCss}</style>
      {/* Top Bar with Back Button and Language Toggle */}
      <div className="registration-top-bar" style={s.topBar}>
        <button
          type="button"
          onClick={handleTopBack}
          style={s.backButton}
          title="Go back"
          aria-label={language === 'ko' ? '뒤로' : 'Go back'}
        >
          <CaretLeft size={24} weight="bold" />
        </button>
        <button
          onClick={() => setLanguage(language === 'en' ? 'ko' : 'en')}
          style={s.languageToggle}
        >
            {language === 'en' ? '한국어' : 'English'}
        </button>
      </div>

      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        onChange={handleProfileFileChange}
        style={{ display: 'none' }}
      />

      {error && <div role="alert" style={s.errorBanner}>{error}</div>}

      {visibleStep === 'about' && (
        <div key="about" className="registration-step" style={s.stepShell}>
          <NameStep
            compactViewport={viewportOrientation === 'portrait' && isCompactPortraitViewport()}
            formData={formData}
            handleChange={handleChange}
            goNext={goNext}
            language={language}
            t={t}
            isComplete={aboutComplete}
          />
        </div>
      )}

      {visibleStep === 'academic' && (
        <div key="academic" className="registration-step registration-step-academic" style={s.stepShell}>
          <AcademicStep
            compactViewport={viewportOrientation === 'portrait' && isCompactPortraitViewport()}
            formData={formData}
            handleChange={handleChange}
            handleEducationLevelChange={handleEducationLevelChange}
            goNext={goNext}
            t={t}
            displayName={displayName}
            greetingName={greetingName}
            language={language}
            profileHeroProps={profileHeroProps}
            isComplete={academicComplete}
          />
        </div>
      )}

      {visibleStep === 'account' && (
        <div key="account" className="registration-step registration-step-account" style={s.stepShell}>
          <AccountStep
            compactViewport={viewportOrientation === 'portrait' && isCompactPortraitViewport()}
            formData={formData}
            handleChange={handleChange}
            handleSubmit={handleAccountSubmit}
            loading={loading}
            navigate={navigate}
            t={t}
            language={language}
            legalAgreements={legalAgreements}
            ageConfirmed={ageConfirmed}
            onAgeConfirmedChange={setAgeConfirmed}
            onAgreementChange={handleAgreementChange}
            onOpenLegalDocument={setActiveLegalDoc}
            profileHeroProps={profileHeroProps}
          />
        </div>
      )}

      {cropImageSrc && (
        <ProfileCropModal
          imageSrc={cropImageSrc}
          crop={crop}
          zoom={zoom}
          setCrop={setCrop}
          setZoom={setZoom}
          setCroppedAreaPixels={setCroppedAreaPixels}
          onCancel={closeCropper}
          onConfirm={handleCropConfirm}
        />
      )}

      {activeLegalDoc && (
        <LegalDocumentModal
          document={legalDocuments[activeLegalDoc]}
          language={language}
          onClose={() => setActiveLegalDoc(null)}
        />
      )}
    </div>
  );
}

// ?? Step 1: About you ??????????????????????????????????????????????????????????
function ProfileHero({
  profileHeroProps,
  variant = 'large',
  firstLine,
  secondLine,
  allowUpload = false,
  equalIntroTextSize = false,
}) {
  const { profilePreviewUrl, pastelBg, onProfileClick, t } = profileHeroProps;
  const compact = variant === 'compact';
  const academic = variant === 'academic';
  const showIntro = Boolean(firstLine || secondLine);
  return (
    <div style={academic ? s.academicHero : compact ? s.compactHero : s.aboutTopGrid}>
      <div style={s.profilePicker}>
        <button
          type="button"
          onClick={allowUpload ? onProfileClick : undefined}
          style={academic ? s.avatarButtonAcademic : compact ? s.avatarButtonCompact : s.avatarButton}
          aria-label={t.profilePicture}
        >
          <div
            style={{
              ...(academic ? s.avatarCircleAcademic : compact ? s.avatarCircleCompact : s.avatarCircle),
              background: profilePreviewUrl ? 'transparent' : pastelBg,
            }}
          >
            {profilePreviewUrl ? (
              <img src={profilePreviewUrl} alt="Profile" draggable={false} style={s.avatarImage} />
            ) : (
              <UserCircle size="72%" weight="fill" className="text-[rgba(44,42,39,0.55)] dark:text-white/70" />
            )}
          </div>
          {allowUpload && (
            <span style={academic ? s.cameraBadgeAcademic : compact ? s.cameraBadgeCompact : s.cameraBadge}>
              <Camera size={academic || compact ? 12 : 19} weight="fill" color="var(--reg-text)" />
            </span>
          )}
        </button>
      </div>

      {showIntro && (
        <div style={academic || compact ? s.compactIntro : s.aboutIntro}>
          {firstLine && (
            <p style={academic || compact ? s.compactIntroLine : equalIntroTextSize ? s.aboutIntroKo : s.aboutIntroEn}>{firstLine}</p>
          )}
          {secondLine && (
            <p style={academic || compact ? s.compactIntroName : s.aboutIntroKo}>{secondLine}</p>
          )}
        </div>
      )}
    </div>
  );
}

function NameStep({ compactViewport, formData, handleChange, goNext, language, t, isComplete }) {
  return (
    <div className="registration-name-step-form" style={s.form}>
      <div style={{ ...s.formContent, ...s.promptFormContent }}>
        <h1 className="registration-name-step-heading" style={s.registrationPrompt}>
          {language === 'ko'
            ? '회원가입에 필요한 정보들을 입력해 주세요'
            : 'Please fill in your information to sign up'}
        </h1>

        <div className="registration-name-grid" style={{ ...s.nameGrid, ...s.stageOneFieldStart, ...(compactViewport ? s.compactStageOneFieldStart : {}) }}>
          <div className="registration-name-fields">
            <Field label={t.firstName} id="firstName">
              <input
                id="firstName"
                name="firstName"
                autoComplete="given-name"
                value={formData.firstName}
                onChange={handleChange}
                style={s.input}
              />
            </Field>
            <Field label={t.lastName} id="lastName">
              <input
                id="lastName"
                name="lastName"
                autoComplete="family-name"
                value={formData.lastName}
                onChange={handleChange}
                style={s.input}
              />
            </Field>
            {language === 'ko' && (
              <>
                <div style={s.nameGroupGap} />
                <div className="registration-korean-name-fields">
                  <Field label={t.firstNameKorean} id="firstNameKorean">
                    <input
                      id="firstNameKorean"
                      name="firstNameKorean"
                      value={formData.firstNameKorean || ''}
                      onChange={handleChange}
                      style={s.input}
                    />
                  </Field>
                  <Field label={t.lastNameKorean} id="lastNameKorean">
                    <input
                      id="lastNameKorean"
                      name="lastNameKorean"
                      value={formData.lastNameKorean || ''}
                      onChange={handleChange}
                      style={s.input}
                    />
                  </Field>
                </div>
              </>
            )}
          </div>

          <div className="registration-demographic-fields">
            <Row columns="1fr 1fr">
              <Field label={t.yearOfBirth} id="yearOfBirth" style={{ position: 'relative' }}>
                <span className="registration-birth-year-info" style={s.fieldInfoTip}>
                  <InfoTip label={t.yearOfBirth} ariaLabel={t.yearOfBirthInfo} placement="top">
                    {t.yearOfBirthHint}
                  </InfoTip>
                </span>
                <input
                  id="yearOfBirth"
                  type="number"
                  name="yearOfBirth"
                  autoComplete="bday-year"
                  value={formData.yearOfBirth}
                  onChange={handleChange}
                  style={s.input}
                  placeholder=""
                  min="1950"
                  max={new Date().getFullYear()}
                />
                {isUnderSixteenByBirthYear(formData.yearOfBirth) && (
                  <p role="alert" style={{ ...s.helperText, color: 'var(--reg-danger-text)' }}>
                    {t.underSixteenByBirthYear}
                  </p>
                )}
              </Field>
              <Field label={t.gender} id="gender">
                <TypeaheadSelect
                  name="gender"
                  value={formData.gender}
                  onChange={handleChange}
                  options={language === 'en' ? SORTED_GENDERS : SORTED_GENDERS_KO}
                  placeholder=""
                />
              </Field>
            </Row>

            <Field label={t.region} id="regionOfOrigin" className="registration-nationality-field">
              <KeyedTypeaheadSelect
                name="regionOfOrigin"
                value={formData.regionOfOrigin}
                onChange={handleChange}
                labels={REGION_LABELS}
              />
            </Field>
          </div>
        </div>
      </div>

      <div className="registration-next-action" style={getBottomActionStyle(compactViewport)}>
        <button className="registration-next-button" type="button" onClick={goNext} disabled={!isComplete} style={getNextButtonStyle(isComplete)}>
          {t.next}
        </button>
      </div>
    </div>
  );
}

function ProfileCropModal({
  imageSrc,
  crop,
  zoom,
  setCrop,
  setZoom,
  setCroppedAreaPixels,
  onCancel,
  onConfirm,
}) {
  const dialogRef = useRef(null);
  const handleDialogKeyDown = useModalFocus(dialogRef, onCancel);
  return (
    <div style={s.cropOverlay}>
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="registration-crop-title"
        tabIndex={-1}
        onKeyDown={handleDialogKeyDown}
        style={{ ...s.cropModal, outline: 'none' }}
      >
        <h2 id="registration-crop-title" style={s.cropTitle}>프로필 사진 자르기</h2>
        <div style={s.cropFrame}>
          <Cropper
            image={imageSrc}
            crop={crop}
            zoom={zoom}
            aspect={1}
            cropShape="round"
            showGrid={false}
            onCropChange={setCrop}
            onZoomChange={setZoom}
            onCropComplete={(_, areaPixels) => setCroppedAreaPixels(areaPixels)}
          />
        </div>
        <input
          type="range"
          min={1}
          max={3}
          step={0.1}
          value={zoom}
          onChange={(e) => setZoom(Number(e.target.value))}
          aria-label="확대"
          style={s.zoomSlider}
        />
        <div style={s.cropActions}>
          <button type="button" onClick={onCancel} style={s.cropCancelBtn}>
            취소
          </button>
          <button type="button" onClick={onConfirm} style={s.cropConfirmBtn}>
            저장
          </button>
        </div>
      </div>
    </div>
  );
}

// ?? Step 2: Academic info ??????????????????????????????????????????????????????
function AcademicStep({
  compactViewport,
  formData,
  handleChange,
  handleEducationLevelChange,
  goNext,
  t,
  language,
  isComplete,
}) {
  const programmeOptions = ['foundation', 'bachelor', 'master', 'alumni'];
  return (
    <div className="registration-academic-step-form" style={s.form}>
      <div style={{ ...s.formContent, ...s.academicContent, ...s.promptFormContent }}>
        <h1 className="registration-academic-step-heading" style={s.registrationPrompt}>
          {language === 'ko'
            ? '대학 및 단과대학 정보를 입력해 주세요'
            : 'Please enter your academic information'}
        </h1>

        <div className="registration-academic-grid" style={{ ...s.fieldStack, ...s.stageTwoFieldStart, ...(compactViewport ? s.compactStageTwoFieldStart : {}) }}>
          <div className="registration-academic-primary-fields">
            <Field label={t.university} id="university">
              <TypeaheadSelect
                name="university"
                value={formData.university}
                onChange={handleChange}
                options={SORTED_UNIVERSITIES}
                placeholder=""
                allowCustom
              />
            </Field>

            <Field label={t.studentNumber} id="studentNumber">
              <input
                id="studentNumber"
                name="studentNumber"
                value={formData.studentNumber}
                onChange={handleChange}
                style={s.input}
              />
            </Field>

            <div style={s.nameGroupGap} />

            <Field label={t.faculty} id="faculty" className="registration-major-field">
              <KeyedTypeaheadSelect
                name="faculty"
                value={formData.faculty}
                onChange={handleChange}
                labels={FACULTY_LABELS}
              />
            </Field>
          </div>

          <div className="registration-academic-details-fields">
            <div className="registration-academic-choice-row">
              <Field label={t.programme} variant="group" className="registration-programme-field" style={s.programmeField}>
                <div className="registration-programme-grid" style={s.programmeGrid}>
                  {programmeOptions.map((level) => (
                    <label
                      key={level}
                      className="registration-programme-option"
                      style={{
                        ...s.programmeOption,
                        ...(formData.educationLevel === level ? s.programmeOptionActive : {}),
                      }}
                    >
                      <input
                        type="radio"
                        name="educationLevel"
                        value={level}
                        checked={formData.educationLevel === level}
                        onChange={handleEducationLevelChange}
                        style={s.programmeRadio}
                      />
                      {t[level]}
                    </label>
                  ))}
                </div>
              </Field>

            </div>
          </div>
        </div>
      </div>

      <div className="registration-next-action" style={getBottomActionStyle(compactViewport)}>
        <button
          className="registration-next-button"
          type="button"
          onClick={goNext}
          disabled={!isComplete}
          style={{
            ...getNextButtonStyle(isComplete),
            flex: 1,
          }}
        >
          {t.next}
        </button>
      </div>
    </div>
  );
}

// ?? Step 3: Account & login info ???????????????????????????????????????????????
function AccountStep({
  compactViewport,
  formData,
  handleChange,
  handleSubmit,
  loading,
  t,
  language,
  legalAgreements,
  ageConfirmed,
  onAgeConfirmedChange,
  onAgreementChange,
  onOpenLegalDocument,
  profileHeroProps,
}) {
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const allLegalAccepted = Object.values(legalAgreements).every(Boolean);
  const isComplete =
    formData.email &&
    formData.password &&
    formData.confirmPassword &&
    formData.password === formData.confirmPassword &&
    formData.password.length >= 8 &&
    ageConfirmed &&
    allLegalAccepted;

  return (
    <form className="registration-account-form" onSubmit={handleSubmit} style={s.form}>
      <div className="registration-account-content" style={{ ...s.formContent, ...s.promptFormContent }}>
        <h1 className="registration-account-heading" style={s.registrationPrompt}>
          {language === 'ko'
            ? '이메일과 비밀번호를 입력해 주세요'
            : 'Please enter your email and password'}
        </h1>

        <div className="registration-account-grid">
          <div className="registration-account-left">
            <div className="registration-account-profile-slot" style={s.accountProfileSlot}>
              <ProfileHero
                profileHeroProps={profileHeroProps}
                firstLine=""
                secondLine=""
                allowUpload
              />
            </div>

            <div className="registration-account-fields" style={{ ...s.fieldStack, ...s.accountFieldStart, ...(compactViewport ? s.compactAccountFieldStart : {}) }}>
          <Field label={t.email} id="email">
            <input
              id="email"
              type="email"
              name="email"
              autoComplete="email"
              value={formData.email}
              onChange={handleChange}
              style={s.input}
              placeholder=""
            />
          </Field>

          <Row>
            <Field label={t.password} id="password">
              <div style={s.passwordInputRow}>
                <input
                  id="password"
                  type={showPassword ? 'text' : 'password'}
                  name="password"
                  value={formData.password}
                  onChange={handleChange}
                  minLength={8}
                  style={{ ...s.input, paddingRight: '44px' }}
                  placeholder=""
                  autoComplete="new-password"
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((visible) => !visible)}
                  aria-label={language === 'ko'
                    ? (showPassword ? '비밀번호 숨기기' : '비밀번호 표시')
                    : (showPassword ? 'Hide password' : 'Show password')}
                  style={s.passwordToggle}
                >
                  {showPassword ? <EyeSlash size={18} /> : <Eye size={18} />}
                </button>
              </div>
            </Field>
            <Field
              label={t.confirmPassword}
              id="confirmPassword"
              className={formData.password && formData.confirmPassword && formData.password !== formData.confirmPassword ? INVALID_FIELD_CLASS : ''}
            >
              <div style={s.passwordInputRow}>
                <input
                  id="confirmPassword"
                  type={showConfirmPassword ? 'text' : 'password'}
                  name="confirmPassword"
                  value={formData.confirmPassword}
                  onChange={handleChange}
                  onBlur={(event) => {
                    // Shake once when leaving the box with a mismatch (not while typing,
                    // and not when the tap went to this box's own show/hide button).
                    const box = event.currentTarget.closest('.registration-field')
                    if (box && box.contains(event.relatedTarget)) return
                    if (formData.password && formData.confirmPassword && formData.password !== formData.confirmPassword) shakeElement(box)
                  }}
                  minLength={8}
                  style={{ ...s.input, paddingRight: '44px' }}
                  autoComplete="new-password"
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowConfirmPassword((visible) => !visible)}
                  aria-label={language === 'ko'
                    ? (showConfirmPassword ? '비밀번호 숨기기' : '비밀번호 표시')
                    : (showConfirmPassword ? 'Hide password' : 'Show password')}
                  style={s.passwordToggle}
                >
                  {showConfirmPassword ? <EyeSlash size={18} /> : <Eye size={18} />}
                </button>
              </div>
            </Field>
          </Row>

              {formData.password && formData.confirmPassword && formData.password !== formData.confirmPassword && (
                <p role="alert" style={{ ...s.helperText, color: 'var(--reg-danger-text)' }}>
                  {t.passwordMismatch}
                </p>
              )}
            </div>
          </div>

          <div className="registration-account-consents">
            <LegalAgreementList
              agreements={legalAgreements}
              onAgreementChange={onAgreementChange}
              onOpenDocument={onOpenLegalDocument}
              language={language}
            >
              <label className="registration-account-age-confirmation" style={s.legalRow}>
                <input
                  type="checkbox"
                  checked={ageConfirmed}
                  onChange={(event) => onAgeConfirmedChange(event.target.checked)}
                  style={s.legalCheckbox}
                />
                <span style={s.legalText}>
                  {language === 'ko'
                    ? '만 16세 이상임을 확인합니다'
                    : 'I confirm that I am at least 16 years old'}
                </span>
              </label>
            </LegalAgreementList>
          </div>
        </div>

      </div>

      <div className="registration-account-submit-action" style={getBottomActionStyle(compactViewport)}>
        <button
          className="registration-account-submit-button"
          type="submit"
          disabled={loading || !isComplete}
          style={{
            ...s.submitBtn,
            flex: 1,
            background: !loading && isComplete
              ? 'linear-gradient(135deg, #fb923c 0%, #f97316 48%, #ea580c 100%)'
              : '#fb923c',
            opacity: loading || !isComplete ? 0.6 : 1,
            cursor: loading || !isComplete ? 'not-allowed' : 'pointer',
          }}
        >
          {loading ? t.creatingAccount : t.createAccount}
        </button>
      </div>
    </form>
  );
}

function LegalAgreementList({
  agreements,
  onAgreementChange,
  onOpenDocument,
  language,
  children,
}) {
  const labels = {
    terms: language === 'ko' ? '이용약관에 동의합니다' : 'I agree to the Terms & Conditions',
    // GDPR-19: the Privacy Policy is an information notice, not consent.
    privacy: language === 'ko' ? '개인정보 처리방침을 읽고 확인했습니다' : 'I have read the Privacy Policy',
    community: language === 'ko' ? '커뮤니티 가이드라인에 동의합니다' : 'I agree to the Community Guidelines',
  };

  const readLabels = {
    terms: language === 'ko' ? '전체 보기' : 'Read full text',
    privacy: language === 'ko' ? '전체 보기' : 'Read full text',
    community: language === 'ko' ? '전체 보기' : 'Read full text',
  };

  return (
    <div style={s.legalBox}>
      {Object.keys(legalDocuments).map((key) => (
        <label key={key} style={s.legalRow}>
          <input
            type="checkbox"
            checked={agreements[key]}
            onChange={(event) => onAgreementChange(key, event.target.checked)}
            style={s.legalCheckbox}
          />
          <span style={s.legalText}>{labels[key]}</span>
          <button
            type="button"
            onClick={(event) => {
              event.preventDefault();
              onOpenDocument(key);
            }}
            style={s.legalReadButton}
          >
            {readLabels[key]}
          </button>
        </label>
      ))}
      {children}
    </div>
  );
}

function LegalDocumentModal({ document, language, onClose }) {
  const dialogRef = useRef(null);
  const handleDialogKeyDown = useModalFocus(dialogRef, onClose);
  if (!document) return null;
  const content = language === 'ko' ? document.ko : document;

  return (
    <div style={s.legalOverlay}>
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="registration-legal-document-title"
        tabIndex={-1}
        onKeyDown={handleDialogKeyDown}
        style={s.legalModal}
      >
        <div style={s.legalModalHeader}>
          <div>
            <h2 id="registration-legal-document-title" style={s.legalModalTitle}>{content.title}</h2>
            <p style={s.legalModalDate}>
              {language === 'ko' ? '시행일' : 'Effective Date'}: {content.effectiveDate}
            </p>
          </div>
          <button type="button" onClick={onClose} style={s.legalCloseButton}>
            {language === 'ko' ? '닫기' : 'Close'}
          </button>
        </div>
        <div
          className="legal-document-content"
          style={s.legalModalBody}
          tabIndex={0}
          aria-label={language === 'ko' ? '약관 본문' : 'Policy document text'}
        >
          {content.body.split('\n').map((line, index) => (
            <p
              key={`${content.title}-${index}`}
              style={line.trim() ? s.legalParagraph : s.legalSpacer}
            >
              {line}
            </p>
          ))}
        </div>
      </div>
    </div>
  );
}

// ?? Small layout helpers ???????????????????????????????????????????????????????
function Row({ children, columns }) {
  return <div style={{ ...rowStyle, ...(columns ? { gridTemplateColumns: columns } : {}) }}>{children}</div>;
}

function Field({ label, children, variant = 'input', style, id, className = '' }) {
  const fieldRef = useRef(null);
  const labelId = `field-label-${label.replace(/\s+/g, '-')}`;
  const handleFieldClick = (event) => {
    if (variant !== 'input') return;
    if (event.target.closest('input, textarea, select, button')) return;
    const input = fieldRef.current?.querySelector('input, textarea, select');
    input?.focus();
  };

  return (
    <div
      ref={fieldRef}
      className={[variant === 'input' ? 'registration-field' : '', className].filter(Boolean).join(' ') || undefined}
      onClick={handleFieldClick}
      style={{
        ...(variant === 'group' ? groupFieldStyle : fieldStyle),
        ...(variant === 'input' ? s.touchableField : {}),
        ...style,
      }}
      role={variant === 'group' ? 'group' : undefined}
      aria-labelledby={variant === 'group' ? labelId : undefined}
    >
      {variant === 'group' ? (
        <div id={labelId} style={labelStyle}>{label}</div>
      ) : (
        <label id={id ? `${id}-label` : undefined} htmlFor={id} style={labelStyle}>{label}</label>
      )}
      {children}
    </div>
  );
}

// ?? Styles ?????????????????????????????????????????????????????????????????????
const rowStyle = {
  display: 'grid',
  gridTemplateColumns: '1fr',
  gap: '8px',
};

const fieldStyle = {
  display: 'flex',
  flexDirection: 'column',
  gap: '5px',
  height: '54px',
  minHeight: '54px',
  padding: '8px 12px 7px',
  border: '1px solid var(--reg-border)',
  borderRadius: '8px',
  backgroundColor: 'var(--reg-field-bg)',
  boxSizing: 'border-box',
  justifyContent: 'center',
};

const groupFieldStyle = {
  display: 'flex',
  flexDirection: 'column',
  gap: '7px',
  minHeight: '54px',
  padding: '8px 12px',
  border: '1px solid var(--reg-border)',
  borderRadius: '8px',
  backgroundColor: 'var(--reg-field-bg)',
  boxSizing: 'border-box',
  justifyContent: 'center',
};

const labelStyle = {
  fontSize: '12px',
  fontWeight: 400,
  color: 'var(--reg-muted)',
  lineHeight: 1,
};

const registrationMotionCss = `
:root {
  --reg-page-bg: #ffffff;
  --reg-card-bg: #ffffff;
  --reg-dialog-bg: #ffffff;
  --reg-dialog-button-bg: #f3f4f6;
  --reg-field-bg: #ffffff;
  --reg-text: #111827;
  --reg-subtext: #374151;
  --reg-muted: #6b7280;
  --reg-soft-muted: #6b7280; /* LEG-10: small note text needs 4.5:1 on white */
  --reg-border: #d8dde5;
  --reg-soft-border: #e5e7eb;
  --reg-chip-border: #cfd4dc;
  --reg-avatar-border: rgba(44,42,39,0.08);
  --reg-camera-bg: #ffffff;
  --reg-error-bg: #fef2f2;
  --reg-error-text: #b91c1c;
  --reg-error-border: #fecaca;
  --reg-danger-text: #dc2626;
  --reg-ghost-bg: #f3f4f6;
  --reg-dropdown-shadow: 0 4px 10px rgba(0,0,0,0.08);
}

html.dark {
  --reg-page-bg: #121212;
  --reg-card-bg: #121212;
  --reg-dialog-bg: #1c1c1e;
  --reg-dialog-button-bg: #2c2c2e;
  --reg-field-bg: #121212;
  --reg-text: #f5f5f7;
  --reg-subtext: #c7c7cc;
  --reg-muted: #a1a1aa;
  --reg-soft-muted: #8e8e93;
  --reg-border: #2c2c2e;
  --reg-soft-border: #2c2c2e;
  --reg-chip-border: #3a3a3c;
  --reg-avatar-border: rgba(255,255,255,0.14);
  --reg-camera-bg: #1c1c1e;
  --reg-error-bg: #3b1d1d;
  --reg-error-text: #fca5a5;
  --reg-error-border: #7f1d1d;
  --reg-danger-text: #fca5a5;
  --reg-ghost-bg: #1c1c1e;
  --reg-dropdown-shadow: 0 8px 20px rgba(0,0,0,0.42);
}

input::placeholder {
  color: var(--reg-soft-muted);
}

select option {
  color: #111827;
  background: #ffffff;
}

html.dark select option {
  color: #f5f5f7;
  background: #1c1c1e;
}

.registration-page-enter {
  animation: registrationPageFadeIn 260ms ease-out both;
}

@keyframes registrationPageFadeIn {
  from {
    opacity: 0;
  }
  to {
    opacity: 1;
  }
}

.registration-step {
  opacity: 1;
}

/* The radio itself is invisible, so its pill shows the keyboard focus. */
.registration-programme-option:has(> input:focus-visible) {
  outline: 2px solid #2563eb;
  outline-offset: 2px;
}
`;

const s = {
  page: {
    height: '100dvh',
    minHeight: '100dvh',
    position: 'relative',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    backgroundColor: 'var(--reg-page-bg)',
    padding: '0',
    overflow: 'hidden',
  },
  topBar: {
    width: '100%',
    maxWidth: 'none',
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: '0',
    backgroundColor: 'var(--reg-page-bg)',
    boxShadow: 'none',
    position: 'sticky',
    top: 0,
    zIndex: 100,
    minHeight: 'calc(env(safe-area-inset-top) + 56px)',
  },
  backButton: {
    position: 'fixed',
    left: '14px',
    top: 'calc(env(safe-area-inset-top) + 6px)',
    background: 'none',
    border: 'none',
    fontSize: '24px',
    cursor: 'pointer',
    color: 'var(--reg-subtext)',
    padding: 0,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    width: '44px',
    height: '44px',
  },
  languageToggle: {
    position: 'fixed',
    right: '32px',
    top: 'calc(env(safe-area-inset-top) + 10px)',
    minWidth: '72px',
    height: '36px',
    padding: '0 12px',
    borderRadius: '9999px',
    border: '1px solid var(--reg-soft-border)',
    backgroundColor: 'var(--reg-card-bg)',
    color: 'var(--reg-subtext)',
    fontSize: '13px',
    fontWeight: 600,
    cursor: 'pointer',
  },
  header: {
    width: '100%',
    textAlign: 'center',
    padding: '40px 32px 20px',
    backgroundColor: 'var(--reg-page-bg)',
    borderBottom: '1px solid var(--reg-soft-border)',
  },
  title: {
    fontSize: '32px',
    fontWeight: 700,
    color: 'var(--reg-text)',
    margin: '0 0 12px',
  },
  subtitle: {
    fontSize: '15px',
    color: 'var(--reg-muted)',
    margin: 0,
    lineHeight: 1.6,
    maxWidth: '600px',
    marginLeft: 'auto',
    marginRight: 'auto',
  },
  form: {
    display: 'flex',
    flexDirection: 'column',
    gap: '0',
    marginTop: '0',
    padding: '6px 0 14px',
    backgroundColor: 'var(--reg-page-bg)',
    borderRadius: '0',
    maxWidth: AUTH_BOX_WIDTH,
    width: '100%',
    margin: '0 auto',
    flex: 1,
    minHeight: 0,
    justifyContent: 'space-between',
  },
  stepShell: {
    width: 'calc(100% - 32px)',
    maxWidth: AUTH_BOX_WIDTH,
    margin: '0 auto',
    flex: 1,
    minHeight: 0,
    display: 'flex',
    flexDirection: 'column',
  },
  formContent: {
    display: 'flex',
    flexDirection: 'column',
    gap: '10px',
    flex: 1,
    minHeight: 0,
    justifyContent: 'flex-start',
    paddingTop: '104px',
  },
  promptFormContent: {
    paddingTop: '30px',
    position: 'relative',
  },
  academicContent: {
    gap: '9px',
    paddingTop: '104px',
  },
  bottomAction: {
    flexShrink: 0,
    paddingBottom: 'calc(env(safe-area-inset-bottom) + 84px)',
  },
  formTitle: {
    fontSize: '18px',
    fontWeight: 600,
    color: 'var(--reg-text)',
    margin: '0 0 4px',
    textAlign: 'left',
  },
  registrationPrompt: {
    margin: '0 0 8px',
    fontSize: '20px',
    lineHeight: 1.28,
    fontWeight: 700,
    color: 'var(--reg-text)',
    letterSpacing: 0,
    textAlign: 'left',
  },
  stageOneFieldStart: {
    position: 'absolute',
    '--registration-field-top': '134px',
    top: 'var(--registration-field-top)',
    left: 0,
    right: 0,
  },
  compactStageOneFieldStart: {
    '--registration-field-top': '96px',
  },
  stageTwoFieldStart: {
    position: 'absolute',
    '--registration-field-top': '141px',
    top: 'var(--registration-field-top)',
    left: 0,
    right: 0,
  },
  compactStageTwoFieldStart: {
    '--registration-field-top': '102px',
  },
  accountProfileSlot: {
    position: 'absolute',
    '--registration-field-top': '80px',
    top: 'var(--registration-field-top)',
    left: 0,
    right: 0,
    display: 'flex',
    justifyContent: 'center',
  },
  accountFieldStart: {
    position: 'absolute',
    '--registration-field-top': '204px',
    top: 'var(--registration-field-top)',
    left: 0,
    right: 0,
  },
  compactAccountFieldStart: {
    '--registration-field-top': '176px',
  },
  aboutTopGrid: {
    display: 'grid',
    gridTemplateColumns: '94px 1fr',
    gap: '14px',
    alignItems: 'center',
    height: '96px',
    minHeight: '96px',
  },
  profilePicker: {
    display: 'flex',
    justifyContent: 'center',
  },
  avatarButton: {
    position: 'relative',
    width: '86px',
    height: '86px',
    padding: 0,
    border: 'none',
    background: 'transparent',
    cursor: 'pointer',
  },
  avatarCircle: {
    width: '80px',
    height: '80px',
    borderRadius: '50%',
    overflow: 'hidden',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: '0',
    border: '1px solid var(--reg-avatar-border)',
  },
  avatarImage: {
    width: '100%',
    height: '100%',
    objectFit: 'cover',
    display: 'block',
  },
  cameraBadge: {
    position: 'absolute',
    right: '-1px',
    bottom: '1px',
    width: '30px',
    height: '30px',
    borderRadius: '50%',
    backgroundColor: 'var(--reg-camera-bg)',
    border: '1px solid var(--reg-text)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    boxShadow: '0 2px 8px rgba(17,24,39,0.14)',
  },
  aboutIntro: {
    display: 'flex',
    flexDirection: 'column',
    gap: '5px',
    justifyContent: 'center',
    minWidth: 0,
    maxWidth: '100%',
  },
  aboutIntroEn: {
    margin: 0,
    fontSize: '16px',
    lineHeight: 1.2,
    fontWeight: 600,
    color: 'var(--reg-text)',
    whiteSpace: 'nowrap',
    maxWidth: '100%',
  },
  aboutIntroKo: {
    margin: 0,
    fontSize: '20px',
    lineHeight: 1.25,
    fontWeight: 600,
    color: 'var(--reg-text)',
    whiteSpace: 'nowrap',
    maxWidth: '100%',
  },
  compactHero: {
    display: 'grid',
    gridTemplateColumns: '60px 1fr',
    gap: '12px',
    alignItems: 'center',
    alignSelf: 'stretch',
  },
  academicHero: {
    display: 'grid',
    gridTemplateColumns: '42px 1fr',
    gap: '12px',
    alignItems: 'center',
    height: '44px',
    minHeight: '44px',
    marginTop: '-4px',
    alignSelf: 'stretch',
  },
  avatarButtonCompact: {
    position: 'relative',
    width: '54px',
    height: '54px',
    padding: 0,
    border: 'none',
    background: 'transparent',
    cursor: 'pointer',
  },
  avatarCircleCompact: {
    width: '50px',
    height: '50px',
    borderRadius: '50%',
    overflow: 'hidden',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    border: '1px solid var(--reg-avatar-border)',
  },
  cameraBadgeCompact: {
    position: 'absolute',
    right: '0',
    bottom: '2px',
    width: '20px',
    height: '20px',
    borderRadius: '50%',
    backgroundColor: 'var(--reg-camera-bg)',
    border: '1px solid var(--reg-text)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    boxShadow: '0 2px 8px rgba(17,24,39,0.14)',
  },
  compactIntro: {
    display: 'flex',
    flexDirection: 'column',
    gap: '5px',
    minWidth: 0,
    maxWidth: '100%',
  },
  compactIntroLine: {
    margin: 0,
    fontSize: '16px',
    lineHeight: 1.2,
    fontWeight: 600,
    color: 'var(--reg-text)',
    whiteSpace: 'nowrap',
    maxWidth: '100%',
  },
  avatarButtonAcademic: {
    position: 'relative',
    width: '38px',
    height: '38px',
    padding: 0,
    border: 'none',
    background: 'transparent',
    cursor: 'default',
  },
  avatarCircleAcademic: {
    width: '36px',
    height: '36px',
    borderRadius: '50%',
    overflow: 'hidden',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    border: '1px solid var(--reg-avatar-border)',
  },
  cameraBadgeAcademic: {
    display: 'none',
  },
  compactIntroName: {
    margin: 0,
    fontSize: '20px',
    lineHeight: 1.2,
    fontWeight: 600,
    color: 'var(--reg-text)',
    whiteSpace: 'nowrap',
    maxWidth: '100%',
  },
  nameGrid: {
    display: 'grid',
    gridTemplateColumns: '1fr',
    gap: '8px',
    marginTop: '8px',
  },
  nameGroupGap: {
    height: '4px',
  },
  fieldStack: {
    display: 'flex',
    flexDirection: 'column',
    gap: '8px',
  },
  touchableField: {
    cursor: 'text',
  },
  academicGrid: {
    display: 'grid',
    gridTemplateColumns: '1fr',
    gap: '8px',
  },
  input: {
    padding: '0',
    borderRadius: '0',
    border: 'none',
    fontSize: '16px',
    outline: 'none',
    width: '100%',
    boxSizing: 'border-box',
    backgroundColor: 'var(--reg-field-bg)',
    color: 'var(--reg-text)',
    minHeight: '20px',
  },
  passwordInputRow: {
    position: 'relative',
    minWidth: 0,
  },
  passwordToggle: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    position: 'absolute',
    top: '50%',
    right: '8px',
    transform: 'translateY(-50%)',
    width: '32px',
    height: '32px',
    padding: 0,
    border: 'none',
    background: 'transparent',
    color: 'var(--reg-muted)',
    cursor: 'pointer',
  },
  select: {
    padding: '0',
    borderRadius: '0',
    border: 'none',
    fontSize: '16px',
    backgroundColor: 'var(--reg-field-bg)',
    color: 'var(--reg-text)',
    outline: 'none',
    width: '100%',
    boxSizing: 'border-box',
    minHeight: '20px',
  },
  radioGroup: {
    display: 'flex',
    gap: '20px',
    marginTop: '4px',
    flexWrap: 'wrap',
  },
  radioLabel: {
    display: 'flex',
    alignItems: 'center',
    gap: '6px',
    fontSize: '14px',
    color: 'var(--reg-subtext)',
    cursor: 'pointer',
  },
  programmeGrid: {
    display: 'grid',
    gridTemplateColumns: '1fr 1fr',
    gap: '7px 8px',
    marginTop: '2px',
  },
  programmeField: {
    minHeight: '104px',
  },
  programmeOption: {
    position: 'relative',
    minHeight: '30px',
    borderRadius: '9999px',
    border: '1px solid var(--reg-chip-border)',
    backgroundColor: 'var(--reg-field-bg)',
    color: 'var(--reg-muted)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    padding: '0 12px',
    fontSize: '12px',
    fontWeight: 600,
    cursor: 'pointer',
  },
  programmeOptionActive: {
    backgroundColor: 'var(--reg-text)',
    borderColor: 'var(--reg-text)',
    color: 'var(--reg-page-bg)',
  },
  programmeRadio: {
    position: 'absolute',
    opacity: 0,
    pointerEvents: 'none',
  },
  yearGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(4, 1fr)',
    gap: '7px',
    marginTop: '2px',
  },
  yearField: {
    minHeight: '72px',
  },
  yearOption: {
    minHeight: '30px',
    borderRadius: '9999px',
    border: '1px solid var(--reg-chip-border)',
    backgroundColor: 'var(--reg-field-bg)',
    color: 'var(--reg-muted)',
    fontSize: '12px',
    fontWeight: 600,
    cursor: 'pointer',
  },
  yearOptionActive: {
    backgroundColor: 'var(--reg-text)',
    borderColor: 'var(--reg-text)',
    color: 'var(--reg-page-bg)',
  },
  stepActions: {
    display: 'flex',
    gap: '10px',
    marginTop: '8px',
  },
  submitBtn: {
    marginTop: '2px',
    padding: '12px 10px',
    borderRadius: '9999px',
    border: 'none',
    background: '#f97316',
    color: '#fff',
    fontSize: '14px',
    fontWeight: 600,
    lineHeight: 1.5,
    width: '100%',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    boxSizing: 'border-box',
    cursor: 'pointer',
  },
  errorBanner: {
    padding: '10px 12px',
    margin: '20px auto',
    borderRadius: '6px',
    backgroundColor: 'var(--reg-error-bg)',
    color: 'var(--reg-error-text)',
    border: '1px solid var(--reg-error-border)',
    fontSize: '13px',
    maxWidth: '800px',
    width: '100%',
  },
  loginPrompt: {
    textAlign: 'center',
    fontSize: '13px',
    color: 'var(--reg-muted)',
    margin: '4px 0 0',
  },
  linkBtn: {
    background: 'none',
    border: 'none',
    color: '#f97316',
    fontWeight: 600,
    cursor: 'pointer',
    fontSize: '13px',
    padding: 0,
  },
  ghostBtn: {
    background: 'var(--reg-ghost-bg)',
    borderRadius: '9999px',
    border: 'none',
    cursor: 'pointer',
    padding: '10px',
    color: 'var(--reg-muted)',
    textAlign: 'center',
    fontSize: '13px',
    fontWeight: 500,
  },
  note: {
    marginTop: '0',
    marginBottom: '10px',
    fontSize: '11px',
    color: 'var(--reg-soft-muted)',
    textAlign: 'center',
  },
  fieldInfoTip: {
    position: 'absolute',
    top: '6px',
    right: '8px',
    display: 'inline-flex',
  },
  helperText: {
    fontSize: '12px',
    color: 'var(--reg-muted)',
    margin: '4px 0 0',
    fontStyle: 'italic',
  },
  typeaheadContainer: {
    position: 'relative',
    width: '100%',
  },
  typeaheadInputSpacer: {
    paddingRight: '20px',
  },
  dropdownIcon: {
    position: 'absolute',
    right: '0',
    top: '50%',
    transform: 'translateY(-50%)',
    color: 'var(--reg-soft-muted)',
    fontSize: '16px',
    lineHeight: 1,
    pointerEvents: 'none',
  },
  typeaheadList: {
    position: 'absolute',
    top: '100%',
    left: '-14px',
    right: '-14px',
    maxHeight: '180px',
    overflowY: 'auto',
    backgroundColor: 'var(--reg-card-bg)',
    borderRadius: '6px',
    boxShadow: 'var(--reg-dropdown-shadow)',
    marginTop: '4px',
    // Keep choices selectable when the fixed Next action overlaps the list.
    zIndex: 30,
    border: '1px solid var(--reg-soft-border)',
  },
  typeaheadItemActive: {
    backgroundColor: 'var(--reg-soft-border)',
  },
  typeaheadItem: {
    padding: '8px 10px',
    fontSize: '14px',
    cursor: 'pointer',
    color: 'var(--reg-subtext)',
  },
  emailCard: {
    position: 'absolute',
    top: '50%',
    transform: 'translateY(-50%)',
    backgroundColor: 'var(--reg-page-bg)',
    borderRadius: '0',
    boxShadow: 'none',
    padding: '0 0 14px',
    maxWidth: AUTH_BOX_WIDTH,
    width: 'calc(100% - 32px)',
    margin: 0,
  },
  emailIcon: {
    width: '64px',
    height: '64px',
    borderRadius: '50%',
    margin: '0 auto 18px',
    backgroundColor: 'var(--reg-ghost-bg)',
    border: '1px solid var(--reg-soft-border)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
  },
  emailText: {
    fontSize: '14px',
    color: 'var(--reg-muted)',
    lineHeight: 1.6,
    margin: 0,
  },
  legalBox: {
    display: 'flex',
    flexDirection: 'column',
    gap: '7px',
    padding: '10px 12px',
    border: '1px solid var(--reg-border)',
    borderRadius: '8px',
    backgroundColor: 'var(--reg-field-bg)',
  },
  legalRow: {
    display: 'grid',
    gridTemplateColumns: '18px 1fr auto',
    gap: '8px',
    alignItems: 'center',
    minHeight: '24px',
    color: 'var(--reg-subtext)',
    fontSize: '11px',
  },
  legalCheckbox: {
    width: '15px',
    height: '15px',
    margin: 0,
    accentColor: '#f97316',
    cursor: 'pointer',
  },
  legalText: {
    minWidth: 0,
    lineHeight: 1.25,
  },
  legalReadButton: {
    border: 'none',
    background: 'transparent',
    color: '#f97316',
    fontSize: '11px',
    fontWeight: 700,
    padding: '3px 0',
    cursor: 'pointer',
    whiteSpace: 'nowrap',
  },
  legalOverlay: {
    position: 'fixed',
    inset: 0,
    zIndex: 1200,
    backgroundColor: 'rgba(0,0,0,0.58)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    padding: '16px',
    boxSizing: 'border-box',
  },
  legalModal: {
    width: '100%',
    maxWidth: '720px',
    maxHeight: '82dvh',
    backgroundColor: 'var(--reg-dialog-bg)',
    color: 'var(--reg-text)',
    borderRadius: '16px',
    display: 'flex',
    flexDirection: 'column',
    overflow: 'hidden',
    boxShadow: '0 18px 48px rgba(0,0,0,0.26)',
    margin: 'auto',
  },
  legalModalHeader: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: '12px',
    padding: '14px 16px',
    borderBottom: '1px solid var(--reg-soft-border)',
  },
  legalModalTitle: {
    margin: 0,
    fontSize: '18px',
    fontWeight: 700,
    color: 'var(--reg-text)',
  },
  legalModalDate: {
    margin: '5px 0 0',
    fontSize: '12px',
    color: 'var(--reg-muted)',
  },
  legalCloseButton: {
    border: 'none',
    borderRadius: '9999px',
    backgroundColor: 'var(--reg-dialog-button-bg)',
    color: 'var(--reg-subtext)',
    padding: '8px 12px',
    fontSize: '12px',
    fontWeight: 700,
    cursor: 'pointer',
  },
  legalModalBody: {
    padding: '14px 16px 20px',
    overflowY: 'auto',
    overscrollBehavior: 'contain',
  },
  legalParagraph: {
    margin: '0 0 10px',
    fontSize: '13px',
    lineHeight: 1.55,
    whiteSpace: 'pre-wrap',
    color: 'var(--reg-subtext)',
  },
  legalSpacer: {
    margin: '0 0 6px',
    minHeight: '1px',
  },
  cropOverlay: {
    position: 'fixed',
    inset: 0,
    zIndex: 1000,
    backgroundColor: 'rgba(0,0,0,0.7)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    padding: '16px',
  },
  cropModal: {
    width: '100%',
    maxWidth: '380px',
    backgroundColor: 'var(--reg-card-bg)',
    // 12px picture corners + 16px padding.
    borderRadius: '28px',
    padding: '16px',
    display: 'flex',
    flexDirection: 'column',
    gap: '14px',
  },
  cropTitle: {
    margin: 0,
    fontSize: '14px',
    fontWeight: 700,
    color: 'var(--reg-text)',
  },
  cropFrame: {
    position: 'relative',
    width: '100%',
    height: '280px',
    borderRadius: '12px',
    overflow: 'hidden',
    backgroundColor: 'var(--reg-text)',
  },
  zoomSlider: {
    width: '100%',
  },
  cropActions: {
    display: 'flex',
    justifyContent: 'flex-end',
    gap: '8px',
  },
  cropCancelBtn: {
    padding: '8px 14px',
    borderRadius: '9999px',
    border: 'none',
    backgroundColor: 'var(--reg-ghost-bg)',
    color: 'var(--reg-muted)',
    fontSize: '13px',
    fontWeight: 600,
    cursor: 'pointer',
  },
  cropConfirmBtn: {
    padding: '8px 16px',
    borderRadius: '9999px',
    border: 'none',
    backgroundColor: 'var(--reg-text)',
    color: 'var(--reg-page-bg)',
    fontSize: '13px',
    fontWeight: 600,
    cursor: 'pointer',
  },
};

function getBottomActionStyle(compactViewport = false) {
  return {
    ...s.bottomAction,
    // Keep the action at the same screen position across browsers and prevent
    // keyboard-driven viewport resizing from moving it.
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    width: AUTH_BOX_WIDTH,
    maxWidth: AUTH_BOX_WIDTH,
    margin: '0 auto',
    paddingBottom: `calc(env(safe-area-inset-bottom) + ${compactViewport ? '56px' : '84px'})`,
    zIndex: 20,
    backgroundColor: 'var(--reg-page-bg)',
  };
}


