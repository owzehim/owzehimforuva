import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { CaretLeft } from '@phosphor-icons/react'
import { getLanguage } from '../lib/language'

const REPORT_EMAIL = 'uvaksa16@gmail.com'
const browserLanguage = typeof navigator === 'undefined' ? '' : navigator.language.toLowerCase()

const copies = {
  ko: {
    title: '콘텐츠 신고', close: '닫기', intro: '한국어, 영어, 네덜란드어로 신고할 수 있습니다. 신고 내용을 확인하고 이메일 앱에서 보내기를 눌러 접수해 주세요.',
    name: '이름', email: '이메일', location: '콘텐츠 위치 또는 매장', locationPlaceholder: '매장 이름, 작성자, 날짜 등', reason: '신고 사유',
    reasons: ['위협 또는 괴롭힘', '개인정보 또는 사생활 침해', '저작권 또는 지식재산권 침해', '그 밖의 불법 콘텐츠', '커뮤니티 가이드라인 위반'],
    explanation: '설명', goodFaith: '선의로 신고하며, 입력한 내용이 정확하고 완전하다고 확인합니다.', submit: '이메일 앱에서 신고 작성',
  },
  en: {
    title: 'Report content', close: 'Close', intro: 'You can report in Korean, English, or Dutch. Review the report and press Send in your email app to submit it.',
    name: 'Name', email: 'Email', location: 'Content location or venue', locationPlaceholder: 'Venue, author, date, or other identifying details', reason: 'Reason for report',
    reasons: ['Threats or harassment', 'Privacy or personal data', 'Copyright or intellectual property', 'Other illegal content', 'Community Guidelines violation'],
    explanation: 'Explanation', goodFaith: 'I am making this report in good faith and confirm the information is accurate and complete.', submit: 'Continue in email app',
  },
  nl: {
    title: 'Inhoud melden', close: 'Sluiten', intro: 'Je kunt melden in het Koreaans, Engels of Nederlands. Controleer de melding en druk op Verzenden in je e-mailapp.',
    name: 'Naam', email: 'E-mail', location: 'Locatie van de inhoud of zaak', locationPlaceholder: 'Zaak, auteur, datum of andere herkenningspunten', reason: 'Reden van melding',
    reasons: ['Bedreiging of intimidatie', 'Privacy of persoonsgegevens', 'Auteursrecht of intellectueel eigendom', 'Andere illegale inhoud', 'Schending van de communityrichtlijnen'],
    explanation: 'Toelichting', goodFaith: 'Ik meld dit te goeder trouw en bevestig dat de informatie juist en volledig is.', submit: 'Verder in e-mailapp',
  },
}

const reasonCodes = ['illegal_threat', 'privacy', 'intellectual_property', 'other_illegal', 'community_guidelines']

export default function ContentReportPage() {
  const copy = copies[browserLanguage.startsWith('nl') ? 'nl' : getLanguage()]
  const navigate = useNavigate()
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [location, setLocation] = useState('')
  const [reason, setReason] = useState('illegal_threat')
  const [explanation, setExplanation] = useState('')
  const [goodFaith, setGoodFaith] = useState(false)

  const submit = (event) => {
    event.preventDefault()
    const reasonLabel = copy.reasons[reasonCodes.indexOf(reason)]
    const subject = '[UvA-IN] 콘텐츠 신고'
    const body = [
      `신고자 이름: ${name.trim()}`,
      `이메일: ${email.trim()}`,
      `콘텐츠 위치 또는 매장: ${location.trim()}`,
      `신고 사유: ${reasonLabel}`,
      `설명: ${explanation.trim()}`,
      '선의로 신고하며, 입력한 내용이 정확하고 완전함을 확인합니다.',
    ].join('\n\n')
    window.location.href = `mailto:${REPORT_EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`
  }

  return (
    <main className="relative min-h-[100dvh] bg-white px-4 pb-8 text-gray-900 dark:bg-[#121212] dark:text-white">
      <button
        type="button"
        onClick={() => navigate('/public')}
        className="absolute left-[14px] z-20 flex h-11 w-11 items-center justify-center text-[#374151] dark:text-[#c7c7cc]"
        style={{ top: 'calc(env(safe-area-inset-top) + 6px)' }}
        aria-label={copy.close}
      >
        <CaretLeft size={24} weight="bold" />
      </button>
      <form
        onSubmit={submit}
        className="mx-auto max-w-md space-y-3 px-2"
        style={{ paddingTop: 'calc(env(safe-area-inset-top) + 68px)' }}
      >
        <h1 className="text-2xl font-semibold">{copy.title}</h1>
        <p className="pb-3 text-sm leading-relaxed text-gray-500 dark:text-gray-400">{copy.intro}</p>
        <ReportField label={copy.name}>
          <input required maxLength={100} autoComplete="name" value={name} onChange={(event) => setName(event.target.value)} className={inputClass} />
        </ReportField>
        <ReportField label={copy.email}>
          <input required type="email" autoComplete="email" maxLength={254} value={email} onChange={(event) => setEmail(event.target.value)} className={inputClass} />
        </ReportField>
        <ReportField label={copy.location}>
          <input required maxLength={300} value={location} onChange={(event) => setLocation(event.target.value)} placeholder={copy.locationPlaceholder} className={inputClass} />
        </ReportField>
        <ReportField label={copy.reason}>
          <select value={reason} onChange={(event) => setReason(event.target.value)} className={`${inputClass} -ml-1`}>
            {reasonCodes.map((code, index) => <option key={code} value={code}>{copy.reasons[index]}</option>)}
          </select>
        </ReportField>
        <ReportField label={copy.explanation} tall>
          <textarea required minLength={10} maxLength={2000} rows={4} value={explanation} onChange={(event) => setExplanation(event.target.value)} className={`${inputClass} resize-y`} />
        </ReportField>
        <label className="flex items-start gap-2 pt-1 text-xs leading-relaxed text-gray-600 dark:text-gray-300">
          <input required type="checkbox" checked={goodFaith} onChange={(event) => setGoodFaith(event.target.checked)} className="mt-0.5" />
          {copy.goodFaith}
        </label>
        <button type="submit" disabled={!goodFaith} className="mt-5 w-full rounded-full bg-orange-500 py-3 font-semibold text-white transition-colors hover:bg-orange-600 disabled:opacity-50">
          {copy.submit}
        </button>
      </form>
    </main>
  )
}

const inputClass =
  'w-full border-none bg-white p-0 text-sm text-gray-900 outline-none placeholder:text-gray-400 focus:outline-none dark:bg-[#111111] dark:text-white'

/** The same box as on the login screen: the label sits inside it. */
function ReportField({ label, children, tall = false }) {
  return (
    <label className={`${tall ? 'pt-3 ' : 'h-[54px] justify-center '}flex cursor-text flex-col gap-1 rounded-lg border border-gray-300 bg-white px-3 py-2 focus-within:border-blue-600 focus-within:ring-2 focus-within:ring-blue-600 dark:border-[#2c2c2e] dark:bg-[#111111]`}>
      <span className="text-xs font-normal leading-none text-gray-500 dark:text-gray-400">{label}</span>
      {children}
    </label>
  )
}
