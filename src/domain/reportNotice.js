// LEG-14 (DSA Article 17): the e-mail that tells a reporter or a note's author
// what was decided about a report. Besides the decision it states its scope,
// the ground (guideline section or illegal content), the facts the decision
// relied on, that no automated means were used, and the ways to seek redress.
// The reporter's language is not stored, so every notice is Korean + English.

export const FACTS_PLACEHOLDER = '[[판단한 사실을 한 줄로 적어 주세요 / one line: the facts the decision relied on]]'

const GROUNDS = {
  community_guidelines: {
    ko: '커뮤니티 가이드라인 1조(커뮤니티 존중)·6조(리뷰와 피드백)',
    en: 'Community Guidelines, section 1 (Respect the Community) and section 6 (Reviews and Feedback)',
  },
  privacy: {
    ko: '커뮤니티 가이드라인 1조 — 다른 사람의 개인정보 게시 금지',
    en: "Community Guidelines, section 1 — no posting of another person's private information",
  },
  illegal_threat: {
    ko: '불법 콘텐츠(위협·괴롭힘) 및 커뮤니티 가이드라인 1조',
    en: 'illegal content (threats or harassment) and Community Guidelines, section 1',
  },
  intellectual_property: {
    ko: '불법 콘텐츠(저작권·지식재산권 침해)',
    en: 'illegal content (copyright or other intellectual property infringement)',
  },
  other_illegal: {
    ko: '불법 콘텐츠',
    en: 'illegal content',
  },
}

const FALLBACK_GROUND = { ko: '커뮤니티 가이드라인', en: 'the Community Guidelines' }

export function reportGround(reason) {
  return GROUNDS[reason] || FALLBACK_GROUND
}

const NO_AUTOMATION = {
  ko: '자동화 여부: 이 결정은 운영진이 직접 검토해 내렸으며, 자동화된 수단은 사용하지 않았습니다.',
  en: 'Automated means: this decision was taken by a person on the UvA-IN team; no automated means were used.',
}

function redress(contact) {
  return {
    ko: `이의 제기: 이 결정에 동의하지 않으시면 6개월 안에 ${contact} 으로 재검토를 요청하실 수 있습니다. 또한 EU 디지털서비스법(DSA)에 따른 인증된 분쟁조정기구를 이용하거나 법원에 구제를 청구하실 수 있습니다.`,
    en: `How to challenge this decision: within 6 months you can ask us to review it again by writing to ${contact}. You can also use a certified out-of-court dispute settlement body under the EU Digital Services Act, or seek redress in court.`,
  }
}

/**
 * Subject, intro and outcome for a report notice.
 * decision: 'content_hidden' | 'content_deleted' | 'no_action'
 * recipientKind: 'reporter' | 'author'
 */
export function buildReportNotice({ recipientKind, decision, reason, contact = 'uvaksa16@gmail.com' }) {
  const reporter = recipientKind === 'reporter'
  const deleted = decision === 'content_deleted'
  const hidden = decision === 'content_hidden'
  const acted = deleted || hidden
  const ground = reportGround(reason)
  const appeal = redress(contact)

  const subject = reporter
    ? '[UvA-IN] 신고 처리 결과 / Outcome of your report'
    : '[UvA-IN] 게시물 처리 안내 / Decision about your post'

  const intro = reporter
    ? "안녕하세요, UvA-IN App 관리자입니다.\n'가본 사람 한마디' 장소 댓글 신고 건에 대해 안내드립니다.\n건강하고 유익한 커뮤니티 환경을 위해 제보해 주셔서 감사합니다.\n\nHello, this is the UvA-IN App team. This is the outcome of your report about a 'Good to know' note. Thank you for helping keep the community safe."
    : "안녕하세요, UvA-IN App 관리자입니다.\n회원님이 작성하신 '가본 사람 한마디' 댓글에 대한 신고 검토 결과를 안내드립니다.\n\nHello, this is the UvA-IN App team. A note you wrote under 'Good to know' was reported, and this is the result of our review."

  const actionKo = deleted ? '삭제했습니다' : '숨김 처리했습니다'
  const actionEn = deleted ? 'removed' : 'hidden'

  let ko
  let en
  if (acted) {
    const whose = reporter ? '신고하신 댓글을' : '회원님의 댓글을'
    const whoseEn = reporter ? 'The reported note has been' : 'Your note has been'
    ko = [
      `처리 내용: ${whose} ${actionKo}.`,
      reporter
        ? '적용 범위: 해당 댓글 1건이 앱 전체에서 보이지 않습니다.'
        : '적용 범위: 이 댓글 1건이 앱 전체에서 다른 회원에게 보이지 않습니다. 회원님의 계정과 다른 글에는 조치가 없습니다.',
      `근거: ${ground.ko}`,
      `판단한 사실: ${FACTS_PLACEHOLDER}`,
      NO_AUTOMATION.ko,
      appeal.ko,
    ]
    en = [
      `Decision: ${whoseEn} ${actionEn}.`,
      reporter
        ? 'Scope: this one note is no longer visible anywhere in the App.'
        : 'Scope: this one note is no longer visible to other members anywhere in the App. Your account and your other posts are not affected.',
      `Ground: ${ground.en}`,
      'Facts: see the Korean line above.',
      NO_AUTOMATION.en,
      appeal.en,
    ]
  } else {
    ko = [
      reporter
        ? '처리 내용: 검토 결과 운영 정책 위반 사항이 확인되지 않아 조치 없이 유지되었습니다.'
        : '처리 내용: 회원님의 댓글은 숨김 처리되지 않았으며, 현재 앱에서 계속 확인할 수 있습니다.',
      `검토 기준: ${ground.ko}`,
      NO_AUTOMATION.ko,
      appeal.ko,
    ]
    en = [
      reporter
        ? 'Decision: after review we found no breach, so the note stays visible.'
        : 'Decision: your note was not hidden and is still visible in the App.',
      `Reviewed against: ${ground.en}`,
      NO_AUTOMATION.en,
      appeal.en,
    ]
  }

  return { subject, intro, outcome: `${ko.join('\n')}\n\n[English]\n${en.join('\n')}` }
}

/** True while the admin has not yet replaced the facts placeholder. */
export function noticeNeedsFacts(outcome) {
  return String(outcome || '').includes('[[')
}
