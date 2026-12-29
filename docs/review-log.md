# 변경 기록 (코드 검수용)

검수하시는 분이 "무엇을, 왜 바꿨는지"를 한곳에서 볼 수 있도록 push할 때마다 기록합니다.
최신 항목이 위에 옵니다.

각 항목에는 아래 내용을 적습니다.

- **브랜치 / PR**: 어디에 올라갔는지
- **바꾼 파일**: 변경된 파일 목록
- **무엇을**: 바뀐 동작
- **왜**: 바꾼 이유 (문제 상황)
- **확인 방법**: 검수자가 직접 확인할 수 있는 방법
- **배포·설정 필요 사항**: 코드 밖에서 해야 하는 일 (시크릿, DB, 대시보드 등)
- **영향 범위 / 위험**: 무엇에 영향을 주는지, 되돌리는 방법

보안 취약점 중 아직 고치지 않은 항목의 세부 내용은 이 공개 저장소에 적지 않습니다.

---

## 2026-12-29 — 앱 안내 화면의 글이 잘리지 않게 수정

- **브랜치 / PR**: `dev` → `main` (PR 예정)
- **바꾼 파일**: `src/lib/fitTourContent.js`(신규), `src/pages/MemberPage.jsx`, `tests/fitTourContent.test.js`(신규)
- **무엇을**: 앱 안내 2~5쪽에서 글이 들어갈 공간이 부족하면 그림만 필요한 만큼 줄임. 글자를 아주 크게 설정해 그래도 부족하면 해당 쪽을 스크롤. 공간이 충분한 휴대폰과 가로 화면은 기존과 같음. 문구는 바뀌지 않음.
- **왜**: 그림 크기를 화면 높이로만 정해, 노치가 있는 iPhone(설치한 앱)과 작은 Android에서 버튼 위의 설명이 잘렸음.
- **확인 방법**: 설정 → 앱 안내 다시 보기에서 2~5쪽의 설명이 모두 보이는지 확인. `npm test` 실행.
- **배포·설정 필요 사항**: 없음(화면만 바뀜, Edge Function 배포 불필요).
- **영향 범위 / 위험**: 앱 안내 화면에만 영향. 되돌리려면 커밋을 revert.

---

## 2026-12-29 — QR 체크인 결과 화면의 버튼이 회원 정보를 가리지 않게 수정

- **브랜치 / PR**: `dev` → `main` (PR 예정)
- **바꾼 파일**: `src/pages/ScanPage.jsx`, `src/index.css`, `tests/pageDesign.test.js`
- **무엇을**: 체크인 결과 화면의 "홈으로 돌아가기"(실패 시 "다시 시도하기" 포함)를 화면에 고정하지 않고 회원 정보 아래에 배치. 긴 화면에서는 기존과 같은 위치에 표시. 문구는 바뀌지 않음.
- **왜**: 작은 휴대폰이나 가로 화면에서 버튼이 학번 등 직원이 확인하는 정보를 가렸음.
- **확인 방법**: 320×568 크기나 가로 화면에서 체크인 후 회원 정보가 모두 보이고, 아래로 내리면 버튼이 나오는지 확인. `npm test` 실행.
- **배포·설정 필요 사항**: 없음(화면만 바뀜, Edge Function 배포 불필요).
- **영향 범위 / 위험**: 체크인 결과 화면(완료, 이미 체크인, 실패)의 버튼 위치에만 영향. 되돌리려면 커밋을 revert.

---

## 2026-12-29 — 팝업 입력 칸에도 같은 파란 테두리 적용

- **브랜치 / PR**: `dev` → `main` (PR 예정)
- **바꾼 파일**: `src/index.css`, `src/components/admin/ReviewCriteriaEditor.jsx`, `src/components/scrap/ScrapBoardEditor.jsx`, `tests/errorMessages.test.js`
- **무엇을**: 관리자 수정 팝업, 한마디 작성·신고 창, 아이콘 검색에서 선택한 입력 칸에 앱의 파란 테두리를 표시. 낙서장 글 입력은 칸이 없으므로 제외.
- **왜**: 팝업이 기본 화면(`#root`) 밖에 그려져 브라우저 기본 테두리가 보였음.
- **확인 방법**: 관리자 → 멤버 수정에서 입력 칸을 선택해 파란 테두리를 확인. 한마디 신고 창에서도 확인. `npm test` 실행.
- **배포·설정 필요 사항**: 없음(화면만 바뀜, Edge Function 배포 불필요).
- **영향 범위 / 위험**: 선택한 입력 칸의 테두리에만 영향. 되돌리려면 커밋을 revert.

---

## 2026-12-29 — 로그인 빈 칸 오류를 앱 문구로 표시

- **브랜치 / PR**: `dev` → `main` (PR 예정)
- **바꾼 파일**: `src/hooks/useLogin.js`, `src/pages/LoginPage.jsx`, `tests/passwordFieldErrors.test.js`
- **무엇을**: 로그인에서 이메일이나 비밀번호가 비어 있으면 브라우저 말풍선 대신 "이메일을 입력해 주세요." 또는 "비밀번호를 입력해 주세요."를 로그인 버튼 위에 표시. 해당 칸은 빨간 테두리와 흔들림. 아무것도 전송하지 않은 경우 자동 확인을 다시 하지 않음(비밀번호 재설정 포함).
- **왜**: 브라우저 말풍선만 앱의 오류 디자인과 달랐음.
- **확인 방법**: 로그인 화면에서 빈 칸으로 로그인을 눌러 문구와 빨간 테두리를 확인. `npm test` 실행.
- **배포·설정 필요 사항**: 없음(화면만 바뀜, Edge Function 배포 불필요).
- **영향 범위 / 위험**: 로그인과 비밀번호 재설정의 빈 칸 확인에만 영향. 되돌리려면 커밋을 revert.

---

## 2026-12-29 — 입력 오류 칸 디자인 통일 (빨간 테두리와 흔들림)

- **브랜치 / PR**: `dev` → `main` (PR 예정)
- **바꾼 파일**: `src/index.css`, `src/lib/fieldShake.js`, `src/hooks/useFieldError.js`(신규), `src/hooks/useLogin.js`, `src/main.jsx`, `src/pages/`의 `AdminPage`·`LoginPage`·`RegistrationPage`·`SettingsPage`, `src/components/`의 `UsernameDialog`·`feedback/FieldError`·`admin/ReviewCriteriaEditor`, `tests/errorMessages.test.js`
- **무엇을**: 잘못 입력한 칸은 어디서나 빨간 테두리(선택했을 때의 파란 테두리와 같은 두께)만 표시하고 좌우로 흔들림. 분홍 배경과 파란 테두리 겹침 제거. 관리자 이벤트 제목·시간, 장소 이름, 회원 유효기간, 신고 결과 이메일의 오류는 토스트 대신 칸 아래 작은 빨간 글씨로 표시. 멤버 평가 항목은 이름이 빈 항목을 빨간 테두리로 표시. 비밀번호 재설정의 빈 이메일은 브라우저 말풍선 대신 앱 문구로 표시. 회원탈퇴에서 비밀번호가 틀리면 토스트 대신 비밀번호 칸에 표시.
- **왜**: 화면마다 오류 칸 모양이 달랐고, 닉네임 칸은 분홍 배경에 빨간색과 파란색 테두리가 함께 보였음.
- **확인 방법**: 설정 → 닉네임 편집에서 한 글자만 저장. 관리자 → 이벤트 추가에서 제목 없이 추가. 빨간 테두리만 보이고 칸이 흔들리며 다른 내용이 움직이지 않는지 확인. `npm test` 실행.
- **배포·설정 필요 사항**: 없음(화면만 바뀜, Edge Function 배포 불필요).
- **영향 범위 / 위험**: 오류 표시에만 영향. 기기에서 동작 줄이기를 켜면 흔들림은 생략. 되돌리려면 커밋을 revert.

---

## 2026-12-29 — 불러오기 오류도 다른 내용을 밀지 않도록 수정

- **브랜치 / PR**: `dev` → `main` (PR 예정)
- **바꾼 파일**: `src/components/CaptchaChallenge.jsx`, `src/components/GoodToKnowNotesPanel.jsx`, `src/components/admin/BugReportsTab.jsx`, `src/components/admin/CheckinReviewTab.jsx`, `src/pages/AdminPage.jsx`, `tests/errorMessages.test.js`
- **무엇을**: 목록이 이미 보이는 상태에서 새로고침에 실패하면 토스트로 표시하고, 목록이 비어 있으면 "없습니다" 문구 자리에 오류 상자를 표시. 회원탈퇴 창과 가입 이메일 확인 화면의 자동 확인 불러오기 오류도 토스트로 변경.
- **왜**: 오류가 뜰 때 목록이나 버튼이 아래로 밀릴 수 있었음.
- **확인 방법**: 관리자 신고 목록을 연 뒤 인터넷 연결을 끄고 새로고침을 눌러 목록이 움직이지 않는지 확인. `npm test` 실행.
- **배포·설정 필요 사항**: 없음(화면만 바뀜, Edge Function 배포 불필요).
- **영향 범위 / 위험**: 오류 표시에만 영향. 되돌리려면 커밋을 revert.

---

## 2026-12-29 — 닉네임 변경 창의 오류와 버튼 간격 확대

- **브랜치 / PR**: `dev` → `main` (PR 예정)
- **바꾼 파일**: `src/components/UsernameDialog.jsx`
- **무엇을**: 닉네임 칸과 취소·저장 버튼 사이 간격을 20px에서 56px로 늘림. 가장 긴 오류(두 줄)가 떠도 버튼과 22px 떨어짐.
- **왜**: 오류 메시지가 버튼에 너무 가까웠고, 두 줄 오류는 버튼과 겹칠 수 있었음.
- **확인 방법**: 설정 → 닉네임 편집에서 한 글자만 입력하고 저장해 오류와 버튼 간격을 확인. `npm test` 실행.
- **배포·설정 필요 사항**: 없음(화면만 바뀜, Edge Function 배포 불필요).
- **영향 범위 / 위험**: 닉네임 변경 창에만 적용. 되돌리려면 커밋을 revert.

---

## 2026-12-29 — 서버 오류 원문 숨김, 나머지 오류 디자인 통일

- **브랜치 / PR**: `dev` → `main` (PR 예정)
- **바꾼 파일**: `src/domain/auth/authRules.js`, `src/hooks/`의 `useLogin`·`useRegisterMember`·`useErrorToast`·`useStoreReviewSummary`, `src/lib/redemption.js`, `src/pages/`의 `RegistrationPage`·`SettingsPage`·`AdminPage`, `src/components/`의 `ReviewModal`·`UsernameDialog`·`BugReportDialog`·`GoodToKnowNotesPanel`·`feedback/FieldError`·`admin/BugReportsTab`·`admin/CheckinReviewTab`, `tests/errorMessages.test.js`
- **무엇을**: 로그인, 회원가입(영어 화면 포함), QR 체크인, 내 정보 다운로드, 관리자 회원 수정에서 서버의 오류 코드나 영어 원문 대신 기존 안내 문구를 표시. 리뷰·한마디·버그 신고·관리자 화면의 작업 실패는 토스트로, 입력 칸 오류는 작은 빨간 글씨로 통일. 목록을 불러오지 못했을 때만 그 자리에 상자로 표시하고 "없습니다" 문구는 숨김.
- **왜**: 드물게 `EMAIL_NOT_CONFIRMED` 같은 코드가 그대로 보일 수 있었고, 화면마다 오류 디자인이 달랐음.
- **확인 방법**: 인터넷 연결을 끄고 버그 신고를 보내 토스트가 뜨는지 확인. 닉네임 오류가 떠도 버튼이 움직이지 않는지 확인. `npm test` 실행.
- **배포·설정 필요 사항**: 없음(화면만 바뀜, Edge Function 배포 불필요).
- **영향 범위 / 위험**: 오류 표시에만 영향. 되돌리려면 커밋을 revert.

---

## 2026-12-29 — 오류 메시지 디자인 통일 (토스트)

- **브랜치 / PR**: `dev` → `main` (PR 예정)
- **바꾼 파일**: `src/hooks/useErrorToast.js`(신규), `src/hooks/useLogin.js`, `src/hooks/useRegisterMember.js`, `src/components/feedback/FeedbackProvider.jsx`, `src/pages/`의 `LoginPage`·`RegistrationPage`·`ResetPasswordPage`·`ChangePasswordPage`·`EmailConfirmedPage`·`SettingsPage`·`LegalConsentPage`, `src/index.css`, `tests/errorMessages.test.js`, `tests/forgotPasswordLayout.test.js`, `tests/ops04Rendered.test.js`
- **무엇을**: 시도 횟수 초과, 인터넷 연결, 서버 오류 같은 일반 오류를 앱의 기존 토스트로 표시. 특정 입력 칸에 대한 오류(비밀번호 불일치, 인증 코드, 만 16세 미만, 회원탈퇴 비밀번호 등)는 해당 칸 근처나 버튼 아래에 같은 글자 크기와 색으로 표시. 문구는 그대로임.
- **왜**: 화면마다 오류 디자인이 달랐고, 회원가입·회원탈퇴·설정에서는 오류가 뜰 때 다른 요소가 밀렸음.
- **확인 방법**: 인터넷 연결을 끄고 로그인하면 위쪽에 토스트가 뜨고, 눌러서 닫히는지 확인. 회원가입에서 비밀번호를 다르게 입력해 아무것도 움직이지 않는지 확인. `npm test` 실행.
- **배포·설정 필요 사항**: 없음(화면만 바뀜, Edge Function 배포 불필요).
- **영향 범위 / 위험**: 로그인, 비밀번호, 회원가입, 설정, 약관 동의 화면의 오류 표시. 되돌리려면 커밋을 revert.

---

## 2026-12-29 — 가로 화면 로그인 오류가 다른 요소를 밀지 않도록 수정

- **브랜치 / PR**: `dev` → `main` (PR 예정)
- **바꾼 파일**: `src/index.css`, `tests/pageDesign.test.js`
- **무엇을**: 가로 화면에서 로그인 오류를 로그인 버튼 바로 아래에 표시. 비밀번호 재설정 화면의 메시지는 이메일 칸에 붙여 자동 확인 상자와 겹치지 않게 함.
- **왜**: 가로 화면에서 로그인 오류가 뜨면 자동 확인 상자와 회원가입 줄이 28px 내려갔음.
- **확인 방법**: 휴대폰을 가로로 돌려 틀린 비밀번호로 로그인해 아무것도 움직이지 않는지 확인. `npm test` 실행.
- **배포·설정 필요 사항**: 없음(화면만 바뀜, Edge Function 배포 불필요).
- **영향 범위 / 위험**: 가로 화면에만 적용. 세로 화면은 그대로임. 되돌리려면 커밋을 revert.

---

## 2026-12-29 — 가로 화면 비밀번호 바꾸기의 메시지를 버튼 아래로 이동

- **브랜치 / PR**: `dev` → `main` (PR 예정)
- **바꾼 파일**: `src/index.css`, `tests/pageDesign.test.js`
- **무엇을**: 가로 화면에서 오류·완료 메시지를 오른쪽 변경 완료 버튼 바로 아래에 가운데 정렬로 표시. 바로 아래 항목의 "입력 칸 아래" 위치를 대체함.
- **왜**: 자동 확인 상자, 버튼, 메시지를 한곳에 모으고 세로 화면과 같은 순서로 맞추기 위함.
- **확인 방법**: 휴대폰을 가로로 돌려 설정 → 비밀번호 바꾸기에서 8자 미만의 새 비밀번호로 확인. `npm test` 실행.
- **배포·설정 필요 사항**: 없음(화면만 바뀜, Edge Function 배포 불필요).
- **영향 범위 / 위험**: 가로 화면에만 적용. 메시지가 다른 요소를 밀지 않음. 되돌리려면 커밋을 revert.

---

## 2026-12-29 — 가로 화면 비밀번호 바꾸기에서 자동 확인 상자를 버튼 위로 이동

- **브랜치 / PR**: `dev` → `main` (PR 예정)
- **바꾼 파일**: `src/pages/ChangePasswordPage.jsx`, `src/index.css`, `tests/pageDesign.test.js`
- **무엇을**: 가로 화면에서 자동 확인 상자를 오른쪽 변경 완료 버튼 바로 위에 표시. 오류·완료 메시지는 입력 칸 아래에 나타나며 다른 요소를 밀지 않음.
- **왜**: 왼쪽에 모두 쌓여 제목이 화면 맨 위 뒤로 가기 버튼 옆에 붙었고, 낮은 화면에서는 상자가 잘렸음. 메시지가 나타나면 입력 칸이 위로 움직였음.
- **확인 방법**: 휴대폰을 가로로 돌려 설정 → 비밀번호 바꾸기를 열어 확인. `npm test` 실행.
- **배포·설정 필요 사항**: 없음(화면만 바뀜, Edge Function 배포 불필요).
- **영향 범위 / 위험**: 가로 화면에만 적용. 너비 600px 이하의 가장 작은 휴대폰은 상자가 입력 칸 아래에 그대로 있음. 세로 화면은 그대로임. 되돌리려면 커밋을 revert.

---

## 2026-12-29 — 가로 화면에서 자동 확인 상자가 회원가입 글자를 가리는 문제 수정

- **브랜치 / PR**: `dev` → `main` (PR 예정)
- **바꾼 파일**: `src/components/CaptchaChallenge.jsx`, `src/index.css`, `tests/interfaceReview.test.js`, `tests/pageDesign.test.js`
- **무엇을**: 휴대폰 가로 화면에서 자동 확인 상자를 항상 기본 모양(300×65)으로 표시. 높이가 낮은 화면에서는 로그인 화면이 스크롤되고 약관 링크가 회원가입 줄 아래로 내려감.
- **왜**: 왼쪽 칸이 300px보다 좁으면 세로로 긴 상자(150×140)가 나와 회원가입 글자를 가렸음. 낮은 화면에서는 약관 링크도 회원가입 줄과 붙어 있었음.
- **확인 방법**: 휴대폰을 가로로 돌려 `/login`을 열어 확인. `npm test` 실행.
- **배포·설정 필요 사항**: 없음(화면만 바뀜, Edge Function 배포 불필요).
- **영향 범위 / 위험**: 가로 화면에만 적용. 세로 화면은 그대로임. 되돌리려면 커밋을 revert.

---

## 2026-12-29 — 데스크톱에서 인증 실패 화면의 버튼을 이메일 칸 아래로 이동

- **브랜치 / PR**: `dev` → `main` (PR 예정)
- **바꾼 파일**: `src/index.css`, `tests/pageDesign.test.js`
- **무엇을**: 데스크톱 브라우저 창에서 이메일 인증 실패 화면과 회원가입 인증 실패 화면을 한 열로 표시. 버튼이 이메일 칸 바로 아래에 같은 너비로 놓임.
- **왜**: 넓은 화면에서 이메일 칸은 왼쪽, 버튼은 오른쪽 아래에 멀리 떨어져 있었음.
- **확인 방법**: 데스크톱 브라우저에서 `/email-confirmed`를 열어 확인. `npm test` 실행.
- **배포·설정 필요 사항**: 없음(화면만 바뀜, Edge Function 배포 불필요).
- **영향 범위 / 위험**: 데스크톱 창(가로가 더 긴 창)의 두 실패 화면에만 적용. 높이가 아주 낮은 창에서는 스크롤됨. 휴대폰과 로그인 화면은 그대로임. 되돌리려면 커밋을 revert.

---

## 2026-12-29 — QR 스캔 화면의 뒤로 가기 화살표 색 수정

- **브랜치 / PR**: `dev` → `main` (PR 예정)
- **바꾼 파일**: `src/pages/ScanPage.jsx`, `tests/pageDesign.test.js`
- **무엇을**: 다크 모드에서도 흰 화면인 QR 스캔·결과 화면의 뒤로 가기 화살표를 진한 회색으로 고정. 다크 모드에서 어두워지는 로딩 화면에서만 밝은 회색을 씀.
- **왜**: 같은 날 디자인 통일 작업에서 다크 모드용 밝은 색이 흰 화면에도 적용되어 화살표가 거의 보이지 않았음.
- **확인 방법**: 다크 모드에서 QR 스캔 후 결과 화면의 왼쪽 위 화살표 확인. `npm test` 실행.
- **배포·설정 필요 사항**: 없음(화면만 바뀜, Edge Function 배포 불필요).
- **영향 범위 / 위험**: 화살표 색만 바뀜. 되돌리려면 커밋을 revert.

---

## 2026-12-29 — 안내 문구의 "하세요/보세요" 정리

- **브랜치 / PR**: `dev` → `main` (PR 예정)
- **바꾼 파일**: `src/pages/RegistrationPage.jsx`, `src/pages/SettingsPage.jsx`, `src/pages/AdminPage.jsx`, `src/api/authRepository.js`, `src/components/admin/ReviewCriteriaEditor.jsx`, `src/components/scrap/ScrapBoardEditor.jsx`, `supabase/functions/delete-my-account/index.ts`
- **무엇을**: "하세요/보세요"로 끝나는 안내 문구 11개를 "해 주세요" 또는 명사형으로 변경. 앱 설치 안내, 첫 방문 안내, 약관과 가이드라인 문구는 그대로 둠.
- **왜**: 화면마다 말투가 달랐음.
- **확인 방법**: 회원가입 인증 안내, 설정의 계정 삭제, 관리자 이벤트·장소 수정 화면에서 문구 확인. `npm test` 실행.
- **배포·설정 필요 사항**: Edge Function `delete-my-account` 배포(문구만 바뀜, 급하지 않음).
- **영향 범위 / 위험**: 문구만 바뀌고 동작은 그대로임. 되돌리려면 커밋을 revert.

---

## 2026-12-29 — 화면 디자인과 로딩 화면 통일

- **브랜치 / PR**: `dev` → `main` (PR 예정)
- **바꾼 파일**: `src/index.css`, `src/pages/` 아래 `EmailConfirmedPage.jsx`, `RegistrationPage.jsx`, `ResetPasswordPage.jsx`, `ContentReportPage.jsx`, `LegalConsentPage.jsx`, `ThirdPartyLicensesPage.jsx`, `ScanPage.jsx`, `src/features/stampCard/components/StampCardMemberPanel.jsx`, `tests/pageDesign.test.js`
- **무엇을**: 이메일 인증, 재설정 링크 확인, 스탬프 회원 목록의 로딩을 앱 공통 로딩 표시로 통일. 이메일 인증·회원가입 인증 결과·콘텐츠 신고·약관 재동의·오픈소스 라이선스·QR 스캔 화면의 제목, 여백, 입력칸, 버튼, 뒤로 가기 화살표를 로그인·비밀번호 화면과 같게 변경. 이메일 인증 화면에 다크 모드 적용.
- **왜**: 화면마다 디자인이 달랐고, 이메일 인증 화면은 다크 모드에서도 흰 화면이었음.
- **확인 방법**: `/email-confirmed`, `/report-content`, `/licenses`를 라이트·다크 모드에서 열어 확인. `npm test` 실행.
- **배포·설정 필요 사항**: 없음(화면만 바뀜, Edge Function 배포 불필요).
- **영향 범위 / 위험**: 화면 모양만 바뀜. 인증, 동의 저장, 신고 메일 작성 동작은 그대로임. QR 체크인 로딩은 바꾸지 않음. 되돌리려면 커밋을 revert.

---

## 2026-12-29 — 오류 메시지 한국어 통일, 오류가 떠도 화면이 밀리지 않도록 수정

- **브랜치 / PR**: `dev` → `main` (PR 예정)
- **바꾼 파일**: `src/index.css`, `src/domain/auth/authRules.js`, `src/hooks/useLogin.js`, `src/components/CaptchaChallenge.jsx`, `src/components/GoodToKnowNotesPanel.jsx`, `src/pages/` 아래 `LoginPage.jsx`, `ResetPasswordPage.jsx`, `ChangePasswordPage.jsx`, `RegistrationPage.jsx`, `EmailConfirmedPage.jsx`, `SettingsPage.jsx`, `AdminPage.jsx`, `tests/errorMessages.test.js`, `tests/forgotPasswordLayout.test.js`
- **무엇을**: 한마디 오류 문구를 한국어로 변경. 회원가입(한국어 화면), 인증 이메일 다시 보내기, 비밀번호 변경, 계정 삭제, 관리자 회원 수정에서 서버의 영어 오류 대신 한국어 문구를 표시. 로그인 계열 화면의 오류는 버튼 바로 위, 비밀번호 화면의 오류는 버튼 아래의 고정된 자리에 표시.
- **왜**: 한국어 화면에 영어 오류가 나올 수 있었고, 로그인 오류가 뜨면 로그인 버튼이 28~32px 내려갔음.
- **확인 방법**: 로그인 화면에서 틀린 비밀번호를 입력해 버튼 위치가 그대로인지 확인. 같은 장소에 하루 두 번 한마디를 남겨 한국어 문구 확인. `npm test` 실행.
- **배포·설정 필요 사항**: 없음(화면만 바뀜, Edge Function 배포 불필요).
- **영향 범위 / 위험**: 오류 문구와 표시 위치만 바뀜. 회원가입 영어 화면은 영어 오류를 유지. 되돌리려면 커밋을 revert.

---

## 2026-12-29 — 자동 확인 상자가 나타날 때 로그인 버튼 고정, Windows 테스트 수정

- **브랜치 / PR**: `dev` → `main` (PR 예정)
- **바꾼 파일**: `src/components/CaptchaChallenge.jsx`, `tests/interfaceReview.test.js`, `tests/reportV4Fixes.test.js`
- **무엇을**: 자동 확인(Turnstile) 상자 아래에 생기던 약 6px의 줄 간격을 제거. FUNC-13 테스트가 Windows 줄바꿈(CRLF) 파일도 읽도록 수정.
- **왜**: 상자가 나타나면 로그인 버튼이 최대 6px 내려갔음. 테스트는 코드 문제가 없어도 Windows에서만 실패했음.
- **확인 방법**: 로그인 화면에서 자동 확인 상자가 나타날 때 버튼 위치가 그대로인지 확인. `npm test` 실행.
- **배포·설정 필요 사항**: 없음(화면만 바뀜, Edge Function 배포 불필요).
- **영향 범위 / 위험**: 자동 확인 상자를 쓰는 모든 화면의 상자 아래 간격만 바뀜. 확인 절차는 그대로임. 되돌리려면 커밋을 revert.

---

## 2026-12-28 — 공개 화면 정지/시작 버튼 제거, 로그인 버튼 크기·위치 통일

- **브랜치 / PR**: `dev` → `main` (PR 예정)
- **바꾼 파일**: `src/pages/PublicPage.jsx`, `src/pages/LoginPage.jsx`, `src/pages/ResetPasswordPage.jsx`, `src/components/SpotCard.jsx`, `src/index.css`, `tests/interfaceReview.test.js`, `tests/leg16Accessibility.test.js`
- **무엇을**:
  - 공개 화면의 자동 넘김 정지/시작 버튼 제거(관리자 요청). 2026-12-26 LEG-16에서 추가한 버튼임. 기기에서 "동작 줄이기"를 켠 경우 자동으로 넘어가지 않는 동작은 유지.
  - 공개 화면 로그인 버튼의 글자 크기를 로그인 화면과 같은 16px로, 너비도 같게 변경.
  - 휴대폰 브라우저에서 공개 화면과 로그인 화면의 로그인 버튼 위치를 맞춤. 하단 탭도 버튼과 함께 이동. 로그인 버튼 위치를 따르는 비밀번호 재설정 화면도 함께 맞춤.
- **왜**: 화면이 바뀔 때 버튼이 움직이거나 글자 크기가 달라 보였음.
- **확인 방법**: 휴대폰 브라우저에서 공개 화면의 로그인을 눌러 버튼 위치가 유지되는지 확인.
- **배포·설정 필요 사항**: 없음(화면만 바뀜, Edge Function 배포 불필요).
- **영향 범위 / 위험**: 설치한 앱의 위치는 그대로임(글자 크기와 너비만 바뀜). 화면 높이가 약 630px보다 작으면 로그인 화면 내용이 길어 위치가 완전히 같지 않음. 되돌리려면 커밋을 revert.

---

## 2026-12-28 — 브라우저에서 하단 탭 아래 빈 공간 축소

- **브랜치 / PR**: `dev` → `main` (PR 예정)
- **바꾼 파일**: `src/index.css`, `src/pages/MemberPage.jsx`, `src/pages/PublicPage.jsx`, `src/components/SpotCard.jsx`, `tests/interfaceReview.test.js`
- **무엇을**: Safari·Chrome 등 브라우저로 열었을 때 하단 탭 아래 여백을 28~42px에서 6px로 축소. 휴대폰이 홈 표시줄 공간을 요구하면 그만큼(최대 34px) 유지. 홈 화면에 설치한 앱은 그대로임. 기기에 저장된 장소 카드의 Google Maps 버튼 위치는 새 높이에 맞게 한 번 다시 계산.
- **왜**: 설치한 앱의 홈 표시줄용 여백이 브라우저에도 적용돼 화면 아래에 빈 공간이 남았음.
- **확인 방법**: 휴대폰 브라우저에서 공개 화면과 멤버 화면의 하단 탭을 확인하고, 설치한 앱과 비교.
- **배포·설정 필요 사항**: 없음(화면만 바뀜, Edge Function 배포 불필요).
- **영향 범위 / 위험**: 하단 탭 위치와 그 위 화면 높이만 바뀜. 되돌리려면 커밋을 revert.

---

## 2026-12-28 — 서버 안내 문구의 문의 대상과 띄어쓰기 통일

- **브랜치 / PR**: `dev` → `main` (PR 예정)
- **바꾼 파일**: `supabase/functions/complete-login/index.ts`, `supabase/functions/complete-member-registration/index.ts`, `supabase/functions/delete-my-account/index.ts`
- **무엇을**: 서버가 보내는 안내 문구 3곳의 "지원팀", "관리자"를 "운영진"으로, 7곳의 "해주세요"를 "해 주세요"로 변경. 동작은 그대로임.
- **왜**: 앱 화면 문구와 맞춤.
- **확인 방법**: 세 파일에서 "지원팀", "해주세요"를 검색해 결과가 없는지 확인.
- **배포·설정 필요 사항**: merge 후 Edge Function 3개(`complete-login`, `complete-member-registration`, `delete-my-account`)를 DEV, 그 다음 production에 배포.
- **영향 범위 / 위험**: 문구만 바뀜. 되돌리려면 커밋을 revert하고 다시 배포.

---

## 2026-12-28 — 화면의 문의 대상을 "운영진"으로 통일

- **브랜치 / PR**: `dev` → `main` (PR 예정)
- **바꾼 파일**: `src/pages/EmailConfirmedPage.jsx`, `src/pages/MemberPage.jsx`
- **무엇을**: 이메일 인증 오류와 멤버십 갱신 안내에서 "지원팀", "임원"을 "운영진"으로 변경.
- **왜**: 같은 문의 대상을 화면마다 다르게 불렀음.
- **확인 방법**: 멤버십이 만료된 계정의 MY 탭에서 "멤버십 갱신은 운영진에게 문의해 주세요" 확인.
- **배포·설정 필요 사항**: 없음(화면만 바뀜, Edge Function 배포 불필요). 서버 함수가 보내는 문구는 그대로임.
- **영향 범위 / 위험**: 문구만 바뀜. 되돌리려면 커밋을 revert.

---

## 2026-12-28 — 오류 안내 문구를 한국어로 통일하고 다음 할 일 안내

- **브랜치 / PR**: `dev` → `main` (PR 예정)
- **바꾼 파일**: `src/domain/auth/authRules.js`, `src/lib/redemption.js`, 문구가 있는 `src/` 화면·컴포넌트, `tests/authRules.test.js`, `tests/captcha.test.js`
- **무엇을**:
  - 로그인·인증 코드 오류를 한국어로 표시. 틀린 코드와 만료된 코드는 같은 응답으로 오므로 한 문구로 안내.
  - 정해지지 않은 서버 오류의 영어 원문 대신 일반 안내 문구 표시.
  - 프로필 사진, 닉네임, 비밀번호 재설정, Check-IN 서버 오류에 다음 할 일을 추가.
  - "No images", "Untitled event", "No events yet.", "Latest 10", 테마 버튼 설명을 한국어로 변경.
  - "해주세요"를 "해 주세요"로, "..."를 "…"로 통일.
- **왜**: 영어 오류가 그대로 보였고, 잘못 입력한 코드도 만료로 안내됐으며, 일부 오류는 다음 할 일을 알려주지 않았음.
- **확인 방법**: 로그인 후 인증 코드 화면에서 틀린 코드를 입력해 문구 확인.
- **배포·설정 필요 사항**: 없음(Edge Function 배포 불필요). 서버 함수가 직접 보내는 문구의 띄어쓰기는 그대로임.
- **영향 범위 / 위험**: 문구만 바뀜. 되돌리려면 커밋을 revert.

---

## 2026-12-28 — 화면 전체 점검 결과 수정 (문구·주황색 제외)

- **브랜치 / PR**: `dev` → `main` (PR 예정)
- **바꾼 파일**: `src/index.css`, `src/pages/`(Admin, Login, Member, Public, Settings), `src/components/`(팝업·시트·지도·테마 버튼 등), `src/features/stampCard/components/`, `tests/interfaceReview.test.js`(새 파일)
- **무엇을**:
  - 기기에서 "동작 줄이기"를 켜면 후기 창, 사진 시트, 알림 창, 업데이트 창, 낙서장, 스탬프 카드, 이벤트 넘기기도 미끄러지지 않음.
  - 영어로 읽히던 버튼 이름(스크린 리더용)을 한국어로 변경. 화면에 보이는 문구는 그대로임.
  - 멤버십 카드 안내 문구, 관리자 화면의 초록·빨강·노랑·파랑 글자, 로그인·설정 오류 글자를 더 진하게(어두운 화면에서는 더 밝게) 변경.
  - 관리자 목록의 보관·수정·삭제·복원 버튼을 누르는 영역 44px로 확대.
  - 8px 배지를 뺀 9~10px 글자를 11~12px로 확대. 불러오지 않던 글꼴 이름 제거.
  - 긴 닉네임은 줄바꿈, 아주 긴 이름은 카드에서 작게 표시, 작은 휴대폰의 가로 회원가입 1·2단계에 좌우 여백 추가.
  - 버튼을 누를 때 줄어드는 정도를 통일하고 사진 창의 튕김 제거.
- **왜**: 화면 점검에서 읽기 어려운 색, 누르기 작은 버튼, 설정을 따르지 않는 움직임이 확인됨.
- **확인 방법**: 기기의 "동작 줄이기"를 켜고 알림 창과 사진 시트를 열어 봄. 관리자 > 이벤트에서 버튼과 색을 확인.
- **배포·설정 필요 사항**: 없음(화면만 바뀜, Edge Function 배포 불필요).
- **영향 범위 / 위험**: 화면 표시만 바뀜. 주황색은 그대로 둠. 되돌리려면 커밋을 revert.

---

## 2026-12-28 — 짧은 휴대폰 화면에서 이벤트 참여 버튼 항상 표시

- **브랜치 / PR**: `dev` → `main` (PR 예정)
- **바꾼 파일**: `src/index.css`, `src/pages/MemberPage.jsx`, `tests/layoutFindings.test.js`
- **무엇을**:
  - 짧은 세로 화면에서도 참여 버튼을 사진 카드 바로 위에 고정 표시(긴 화면과 같은 버튼).
  - 제목·시간·장소·버튼이 들어갈 만큼 사진 카드를 아래로 내림. 긴 화면(예: 390×844)은 그대로임.
  - 짧은 화면에서 한 줄 제목 아래의 빈 줄 제거.
- **왜**: 브라우저 주소창이 보이는 화면(예: 390×664)에서 참여 버튼이 이벤트 정보를 스크롤해야만 보였고, 스크롤할 수 있다는 표시도 없었음.
- **확인 방법**: 휴대폰 브라우저에서 EVENTS 탭을 열어 스크롤 없이 버튼이 보이는지 확인.
- **배포·설정 필요 사항**: 없음(화면만 바뀜, Edge Function 배포 불필요).
- **영향 범위 / 위험**: 짧은 화면에서 접힌 사진 카드가 덜 보임. 카드를 올리면 이전과 같음. 되돌리려면 커밋을 revert.

---

## 2026-12-28 — 가로 로그인 겹침, 잘리던 긴 이름, 관리자 수정 창 키보드 이동

- **브랜치 / PR**: `dev` → `main` (PR 예정)
- **바꾼 파일**: `src/index.css`, `src/pages/MemberPage.jsx`, `src/components/SpotCard.jsx`, `tests/layoutFindings.test.js`(새 파일)
- **무엇을**:
  - 가로 로그인 화면: 회원가입 줄을 비밀번호 찾기 아래 별도 줄에 배치. 로그인 오류 문구가 나와도 겹치지 않음.
  - 이벤트 제목: 전체 표시. 공간보다 길면 제목과 정보가 함께 스크롤됨.
  - 장소 이름: 반쯤 열린 카드는 두 줄까지, 카드를 끝까지 열면 전체 표시. 평가 항목 이름은 줄바꿈.
  - 장소 카드: 세로 화면에서 끝까지 연 카드의 내용이 화면보다 길면 카드 안에서 스크롤(이전에는 폭 380px 이하의 짧은 휴대폰에서만 가능).
  - 관리자 수정 창: Tab 키로 이동한 입력칸이 수정 완료·취소 버튼 줄 위에서 멈춤.
- **왜**: 화면 배치 점검에서 발견. 짧은 가로 화면에서 두 문구가 겹쳤고, 긴 이름은 전체를 볼 방법이 없었으며, 키보드로 이동한 입력칸이 버튼 줄 뒤에 가려졌음.
- **확인 방법**: 휴대폰 가로 화면의 로그인, 제목이 긴 이벤트, 이름이 긴 장소 카드를 확인. 관리자 장소 수정 창에서 Tab 키로 끝까지 이동.
- **배포·설정 필요 사항**: 없음(화면만 바뀜, Edge Function 배포 불필요).
- **영향 범위 / 위험**: 배치와 스크롤만 해당, 문구는 그대로임. 장소 카드는 끝까지 연 상태에서 아래로 밀 때 내용이 맨 위까지 올라온 뒤 카드가 접힘. 되돌리려면 커밋을 revert.

---

## 2026-12-28 — 회원가입 화면에서 가려지던 입력칸·동의 항목

- **브랜치 / PR**: `dev` → `main` (PR 예정)
- **바꾼 파일**: `src/index.css`, `src/pages/RegistrationPage.jsx`, `tests/registrationLayout.test.js`
- **무엇을**:
  - 세로 화면과 태블릿 가로 화면: 내용이 화면보다 길면 스크롤되고, 다음·계정 만들기 버튼은 마지막 항목 아래에 표시.
  - 휴대폰 가로 화면과 컴퓨터: 2단계 입력칸을 상단 바 아래에서 시작, Faculty를 Student number 바로 아래로 이동.
  - 휴대폰 가로 화면과 컴퓨터: 3단계 프로필 사진을 이메일 칸 위로 이동(세로 화면과 같은 순서).
- **왜**: 브라우저 주소창 때문에 화면이 짧아지면(예: 390×664) 필수 동의 항목이 버튼 뒤에 가려지고 스크롤도 되지 않아 가입을 끝낼 수 없었음. 태블릿 가로 화면에서는 동의 항목이 사진·이메일 칸과 겹쳤음.
- **확인 방법**: 휴대폰 브라우저에서 `/register`의 세 단계를 세로·가로로 확인. 계정을 만들지 않아도 확인 가능.
- **배포·설정 필요 사항**: 없음(화면만 바뀜, Edge Function 배포 불필요).
- **영향 범위 / 위험**: 회원가입 화면 배치만 해당. 문구와 가입 절차는 그대로임. 되돌리려면 커밋을 revert.

---

## 2026-12-28 — 관리자 수정 창 아래쪽 버튼 줄 모양

- **브랜치 / PR**: `dev` → `main` (PR 예정)
- **바꾼 파일**: `src/index.css`, `src/components/EditPopup.jsx`, `tests/polishFixes.test.js`
- **무엇을**: 수정 완료·취소 버튼 줄이 창 전체 너비를 채우고 창의 둥근 모서리를 따라감. 컴퓨터에서 이 모서리를 가리던 스크롤 막대를 숨김(스크롤 동작은 그대로임).
- **왜**: 버튼 줄의 각진 모서리가 둥근 상자 밖으로 튀어나와 보였음(운영자 확인).
- **확인 방법**: 관리자 화면에서 멤버·이벤트·장소의 수정 버튼을 눌러 창 아래쪽을 확인. 라이트·다크 모드 모두.
- **배포·설정 필요 사항**: 없음(화면만 바뀜, Edge Function 배포 불필요).
- **영향 범위 / 위험**: 모양만 해당. 되돌리려면 커밋을 revert.

---

## 2026-12-28 — 화면 다듬기 (모서리·아이콘·사진 테두리·다크 모드), 관리자 수정 창 가운데 표시

- **브랜치 / PR**: `dev` → `main` (PR 예정)
- **바꾼 파일**: `src/index.css`, `src/lib/mapCategories.js`, `src/pages/`(Admin, LegalConsent, Member, Public, Registration, Settings), `src/components/`(BugReportDialog, EditPopup, GoodToKnowNotesPanel, ImageCropper, InstallBanner, ProfilePhotoSheet, ReviewModal, SpotCard, UsernameDialog, admin/ReviewCriteriaEditor), `src/features/stampCard/components/`(StampCardEditPanel, StampCardMemberPanel), `tests/polishFixes.test.js`(새 파일)
- **무엇을**:
  - 사진 자르기 창 3개의 모서리를 바깥 28px·안쪽 12px로 통일함. 관리자 평가 항목 줄은 17px.
  - 약관 전문 창 3곳(회원가입, 재동의, 설정)의 모양을 통일함(16px, 테두리 없음, 다크 모드 배경 동일).
  - 앱 설치 안내와 설정의 카메라 배지가 다크 모드를 따름.
  - 장소·이벤트 사진에 1px의 옅은 테두리를 넣어 밝은 사진이 배경에 묻히지 않게 함.
  - 관리자 화면의 글자 기호(✕, 🎨, ★ 등)를 Phosphor 아이콘으로 바꿈. 화면 문구는 그대로임. 일부 닫기·체크 아이콘을 굵게 함.
  - 창 안에서 끝까지 스크롤해도 뒤 화면이 움직이지 않음.
  - 관리자 수정 창(멤버·이벤트·장소)이 휴대폰에서도 아래에서 올라오지 않고 화면 가운데에 뜸. 닫는 방법은 그대로임(X, 취소, Esc). 다크 모드에서 흰색으로 남던 아래쪽 버튼 줄도 어둡게 함.
  - 관리자 화면 위쪽 탭(멤버 관리, 이벤트, 장소 등) 아래의 가로 스크롤 막대를 숨김. 옆으로 밀어 넘기는 동작은 그대로임.
  - 카테고리 아이콘을 색상별 3벌에서 1벌로 줄임(보이는 색은 같음).
- **왜**: 화면 품질 점검에서 나온 11개 항목(운영자 승인)과 운영자 요청(관리자 수정 창, 탭 스크롤 막대).
- **확인 방법**: `npm test`, `npm run lint`, `npm run build`, `npm test -- tests/polishFixes.test.js`. 로컬 브라우저에서 시험용 데이터로 바뀐 화면을 확인함. 실제 휴대폰에서는 확인하지 않음.
- **배포·설정 필요 사항**: 없음(화면만 바뀜, Edge Function 배포 불필요).
- **영향 범위 / 위험**: 모양만 해당. 되돌리려면 커밋을 revert.

---

## 2026-12-28 — 접근성 개선 (키보드·스크린 리더·동작 줄이기)

- **브랜치 / PR**: `dev` → `main` (PR 예정)
- **바꾼 파일**: `src/components/RouteAnnouncer.jsx`·`src/lib/focusHeading.js`·`tests/accessibilityFixes.test.js`(새 파일), `src/App.jsx`, `src/index.css`, `src/pages/`(Admin, ContentReport, Login, Member, Public, Registration, ResetPassword, Scan, Settings), `src/components/`(CaptchaChallenge, GoodToKnowNotesPanel, ImageCropper, MapView, ReviewModal, SpotCard, ReviewCriteriaEditor, FeedbackProvider, ScrapBoardEditor), `src/features/stampCard/components/`(StampCardEditPanel, StampCardMemberPanel), `tests/forgotPasswordLayout.test.js`
- **무엇을**:
  - 회원가입 선택 목록, 멤버십 카드, 장소·이벤트 카드, 관리자 서식 버튼과 사진 자르기를 키보드로 쓸 수 있음. 장소 카드는 Esc로 닫히고 포커스가 지도 핀으로 돌아감.
  - 이름 없는 버튼·입력칸에 화면에 보이지 않는 이름(aria-label)을 붙이고, 선택 상태·오류·Check-IN 결과를 스크린 리더에 알림.
  - 오류·경고와 버튼이 있는 알림은 직접 닫을 때까지 남음(성공 알림은 그대로 3.2초). 새로 저장하거나 편집 창을 닫으면 이전 "다시 시도" 알림은 사라짐.
  - 브라우저 탭 제목이 페이지마다 다름(예: "로그인 | UvA-IN 멤버십"). 페이지가 바뀌면 포커스가 제목으로 감.
  - 슬라이드 점을 누르는 영역이 24px로 커짐(점 크기는 같고 간격만 조금 넓어짐). 관리자 사진 순서를 화살표 버튼으로도 바꿀 수 있음.
  - 작은 휴대폰(높이 660px 이하)의 로그인 화면에서 약관 링크가 회원가입 문구와 겹치지 않음.
  - 가입 안내 애니메이션은 한 번만 재생됨. 기기에서 "동작 줄이기"를 켠 사람에게는 움직임을 줄임.
- **왜**: 접근성 점검(WCAG 2.2 A/AA) 결과. 주황색 글자·버튼의 색 대비는 운영자 결정으로 이번에 바꾸지 않음.
- **확인 방법**: `npm test`, `npm run lint`, `npm run build`. 로컬 브라우저에서 시험용 데이터로 로그인(320×568, 360×640, 375×667), 회원가입 목록, 멤버십 카드, 장소·이벤트 카드, 가입 안내, 관리자 멤버·이벤트·장소 수정, 스탬프 카드 편집, 알림을 확인함. 실제 휴대폰, 실제 스크린 리더, 실제 Check-IN, 다크 모드, 가로 화면에서는 확인하지 않음.
- **배포·설정 필요 사항**: 없음(화면만 바뀜, Edge Function 배포 불필요).
- **영향 범위 / 위험**: 화면 동작만 해당. DB·권한 변경 없음. 되돌리려면 커밋을 revert.

---

## 2026-12-28 — 프로필 사진 메뉴 추가

- **브랜치 / PR**: `dev` → `main` (PR 예정)
- **바꾼 파일**: `src/components/ProfilePhotoSheet.jsx`(새 파일), `src/pages/SettingsPage.jsx`
- **무엇을**: 설정에서 프로필 사진을 누르면 하단 시트가 열림: "프로필 사진", "사진 선택", "사진 삭제", "취소"(운영자가 승인한 문구). 프로필 카드의 "프로필 사진 지우기" 링크는 없앰. 사진이 없으면 기존처럼 바로 사진 선택이 열림. 업로드와 삭제 방식은 그대로임.
- **왜**: 운영자 요청. 기존 링크는 한 번만 눌러도 확인 없이 사진이 삭제됐음.
- **확인 방법**: 헤드리스 Edge에서 시험용 서버로 사진 선택·자르기·저장, 삭제, 취소, Esc, 바깥 탭, 사진이 없는 경우, 다크 모드, 가로 화면을 확인함. 실제 휴대폰에서는 확인하지 않음.
- **배포·설정 필요 사항**: 없음(merge만 하면 됨).
- **영향 범위 / 위험**: 설정 화면의 프로필 사진만 해당. 되돌리려면 커밋을 revert.

---

## 2026-12-28 — 닉네임 변경을 팝업으로 바꿈

- **브랜치 / PR**: `dev` → `main` (PR 예정)
- **바꾼 파일**: `src/components/UsernameDialog.jsx`(새 파일), `src/pages/SettingsPage.jsx`
- **무엇을**: 설정에서 닉네임 옆 연필을 누르면 줄 안에서 고치는 대신 팝업이 열림. 제목 "닉네임 변경", 버튼 "취소"·"저장"은 운영자가 승인함. 오류 문구, 닉네임 규칙, 저장 방식은 그대로임.
- **닫기**: "취소" 또는 Esc. 바깥을 눌러도 닫히지 않음(입력한 내용 보호). 저장에 실패하면 팝업이 열린 채 오류를 표시함.
- **왜**: 운영자 요청.
- **확인 방법**: 헤드리스 Edge에서 저장, 취소, Esc, Enter, 사용할 수 없는 이름, 중복 이름, 다크 모드, 작은 화면, 가로 화면을 확인함. 실제 휴대폰 키보드에서는 확인하지 않음.
- **배포·설정 필요 사항**: 없음(merge만 하면 됨).
- **영향 범위 / 위험**: 설정 화면의 닉네임 변경만 해당. 되돌리려면 커밋을 revert.

---

## 2026-12-28 — 설정 화면 배경색을 상단 안전 영역과 맞춤

- **브랜치 / PR**: `dev` → `main` (PR 예정)
- **바꾼 파일**: `src/pages/SettingsPage.jsx`
- **무엇을**: 설정 화면 배경을 상태 표시줄 영역과 같은 색(라이트 흰색, 다크 `#121212`)으로 바꾸고, 묶음 상자에 옅은 회색을 넣음. 문구와 동작은 그대로임.
- **왜**: 운영자 요청(배경과 안전 영역의 색이 달라 보임).
- **확인 방법**: 헤드리스 Edge에서 라이트·다크 모드의 배경색이 앱 배경과 같은지 확인함. 실제 휴대폰에서는 확인하지 않음.
- **배포·설정 필요 사항**: 없음(merge만 하면 됨).
- **영향 범위 / 위험**: 설정 화면의 색만 바뀜. 되돌리려면 커밋을 revert.

---

## 2026-12-28 — 설정 화면을 묶음 목록으로 정리

- **브랜치 / PR**: `dev` → `main` (PR 예정)
- **바꾼 파일**: `src/pages/SettingsPage.jsx`
- **무엇을**: 똑같은 모양의 버튼 7개를 아이콘(Phosphor)이 있는 묶음 목록으로 바꿈. 프로필은 사진 옆에 이름이 오도록 하고, 화면 모드는 한 줄로 줄임. 회원탈퇴는 맨 아래 빨간 글자 버튼으로 바꿈. 문구와 각 버튼의 동작은 그대로임.
- **왜**: 운영자 요청(설정 화면을 보기 좋게).
- **확인 방법**: 헤드리스 Edge에서 폭 390px·320px, 가로 화면, 다크 모드를 확인하고 모든 항목을 눌러 봄. 회원탈퇴는 확인 창이 열리는 것까지만 확인함. 실제 휴대폰에서는 확인하지 않음.
- **배포·설정 필요 사항**: 없음(merge만 하면 됨).
- **영향 범위 / 위험**: 설정 화면의 모양만 바뀜. 되돌리려면 커밋을 revert.

---

## 2026-12-28 — 업데이트 안내를 하단 시트로 변경

- **브랜치 / PR**: `dev` → `main` (PR 예정)
- **바꾼 파일**: `src/components/UpdatePrompt.jsx`, `src/lib/appUpdate.js`, `src/pages/MemberPage.jsx`, `src/components/InstallBanner.jsx`, 주석만: `src/lib/startupUpdate.js`, `src/main.jsx`, 테스트: `tests/appUpdatePrompt.test.js`
- **무엇을**: 새 버전 안내를 작은 카드에서 화면 아래에서 올라오는 시트로 바꿈. 문구는 그대로임.
- **뜨는 조건**: `/member`(MY·SPOT 탭)와 `/public`에서만 뜸. 다른 팝업, 입력 중, 로딩, QR 카메라, 멤버십 카드 확대, 첫 안내 슬라이드, 설치 안내가 있으면 끝날 때까지 기다림. 설정·관리자 화면에서는 더 이상 뜨지 않음.
- **닫기**: "나중에", 바깥 탭, Esc. 앱을 다시 열 때까지 다시 뜨지 않으며, 다시 열면 기존처럼 자동으로 업데이트됨. "업데이트"를 누른 뒤 10초 안에 새로고침되지 않으면 시트가 닫힘.
- **왜**: 운영자 요청(안내가 더 잘 보이게).
- **확인 방법**: 헤드리스 Edge에서 이전 버전 → 새 버전 배포를 재현해 업데이트, 나중에, 바깥 탭, EVENTS 탭·입력 중 대기, 다크 모드를 확인함. 실제 휴대폰에서는 확인하지 않음.
- **배포·설정 필요 사항**: 없음(merge만 하면 됨).
- **영향 범위 / 위험**: 업데이트 안내 화면만 바뀜. 되돌리려면 커밋을 revert.

---

## 2026-12-28 — 앱 전체 문구 말투 통일 ("~해요" → "~습니다" / 짧은 명사형)

- **브랜치 / PR**: `dev` → `main` (PR 예정)
- **바꾼 파일**: `src`의 화면 20개 파일, `supabase/functions`의 `delete-my-account`, `log-redemption`, `manage-legal-consent`, 문구를 확인하는 테스트
- **무엇을**: 화면과 서버 메시지의 "~해요" 문구를 운영자가 승인한 문구로 바꿈. 문장은 "~습니다", 제목은 짧은 명사형. 동작은 그대로임.
- **그대로 둔 것**: 리뷰 항목 이름 4개(음식이 맛있어요 등), "~할까요?" 같은 질문, "~해 주세요" 안내, 약관 문서.
- **왜**: 운영자 요청(말투 통일).
- **확인 방법**: 코드 전체를 검색해 남은 "~해요" 문구가 위 예외뿐인지 확인함.
- **배포·설정 필요 사항**: merge 후 운영 함수 배포(서버 메시지 5개). 배포 전에는 해당 메시지만 이전 문구로 보임.
- **영향 범위 / 위험**: 문구만 바뀜. 되돌리려면 커밋을 revert.

---

## 2026-12-28 — 한마디 신고 문구 변경

- **브랜치 / PR**: `dev` → `main` (PR 예정)
- **바꾼 파일**: `src/components/GoodToKnowNotesPanel.jsx`
- **무엇을**: 한마디 신고 창의 문구 4개를 바꿈 — 설명 칸 안내, 접수 완료, 이미 신고함, 접수 실패. 동작은 그대로임.
- **왜**: 운영자 요청(문구 말투 통일).
- **확인 방법**: 한마디의 신고 버튼을 눌러 안내 문구 확인, 신고 후 완료 문구 확인, 같은 한마디를 다시 신고해 중복 문구 확인.
- **배포·설정 필요 사항**: 없음
- **영향 범위 / 위험**: 화면 문구만 바뀜. 되돌리려면 커밋을 revert.

---

## 2026-12-28 — 운영 반영: 마이그레이션 `20261228190000` (신고 목록에서 제거, AI 도구로 적용)

- **브랜치 / PR**: 코드 변경 없음(운영 DB). 앱 코드는 PR #131로 `main`에 반영됨. 기록은 `dev` → `main` (다음 PR)
- **무엇을**: `20261228190000_admin_report_archive.sql`을 ledger 한 줄과 함께 한 트랜잭션으로 운영에 적용. DEV에는 같은 날 먼저 적용함.
- **승인**: 운영자가 백업을 마친 뒤 이 마이그레이션의 적용을 승인해 Claude가 Supabase 커넥터로 적용함.
- **순서**: PR이 마이그레이션보다 먼저 merge되어, 적용 전까지 잠시 신고 검토 목록을 불러올 수 없는 상태였음. 데이터 손실 없음.
- **확인**: 함수 2개의 본문 md5가 저장소 파일과 같음. 회원·비로그인 사용자가 호출할 수 있는 SECURITY DEFINER 함수가 `permission-check.sql` 목록과 같음. `archived_at` 직접 수정 권한 없음. RLS 없는 테이블 없음. 기존 신고 행 수 변화 없음.
- **영향 범위 / 위험**: 함수 배포 필요 없음.

---

## 2026-12-28 — 관리자 신고 목록: 완료된 신고 목록에서 제거, 버그 신고 최소 글자 수 삭제

- **브랜치 / PR**: `dev` → `main` (PR 예정)
- **바꾼 파일**: `supabase/migrations/20261228190000_admin_report_archive.sql`, `src/components/admin/useArchiveReport.js`, `src/components/admin/BugReportsTab.jsx`, `src/pages/AdminPage.jsx`, `src/components/BugReportDialog.jsx`, `src/domain/bugReport.js`, `supabase/checks/permission-check.sql`, `tests/bugReports.test.js`
- **무엇을**:
  - 신고 검토와 버그 신고의 완료된 신고에 "목록에서 제거" 버튼 추가(확인 창 있음). 모든 관리자의 목록에서 숨기기만 하고 기록은 그대로 보관함.
  - 버그 신고의 10자 최소 조건 삭제. 빈 내용이면 보내기 버튼이 비활성.
  - 관리자 패널에서 버그 신고 탭을 신고 검토 바로 옆으로 옮김.
- **왜**: 운영자 요청. 처리가 끝난 신고가 목록에 계속 쌓이는 문제.
- **보관 기간**: 바뀌지 않음(버그 신고 검토 후 90일, 콘텐츠 신고 결정 후 12개월). `archived_at`만 기록하고 `reviewed_at`은 건드리지 않음. 개인정보 처리방침 변경 없음.
- **권한**: 새 함수 `admin_archive_report`는 관리자만 실행 가능하고 완료된 신고만 처리함. `archived_at` 직접 수정 권한은 주지 않음. 누가 제거했는지는 감사 로그에 남음.
- **확인 방법**: DEV에서 되돌리는 트랜잭션으로 확인(관리자 아님·미완료 신고·빈 내용 거부, 제거 후 목록에서 사라지고 행과 검토 날짜는 유지). 가짜 데이터로 화면의 취소·실패·제거 동작 확인.
- **배포·설정 필요 사항**: 마이그레이션 `20261228190000`을 **merge 전에** 운영에 적용(DEV에는 적용함). 먼저 merge하면 신고 검토 목록을 불러오지 못함. 함수 배포는 필요 없음.
- **영향 범위 / 위험**: 앱에는 제거를 되돌리는 기능이 없음(필요하면 DB에서 `archived_at`을 비움). 이전 앱은 새 마이그레이션과 함께 그대로 동작함.

---

## 2026-12-28 — 약관 동의 화면: 체크한 뒤 화면이 새로고침되어 다시 체크해야 하던 문제 수정

- **브랜치 / PR**: `dev` → `main` (PR 예정)
- **바꾼 파일**: `src/pages/LegalConsentPage.jsx`, `src/App.jsx`, `tests/legalVersionUpdate.test.js`
- **무엇을**:
  - 앱이 서버가 요구하는 약관보다 오래된 버전이면, 체크박스 대신 기존 로딩 화면을 보여 주고 새 버전을 받은 뒤에 동의 화면을 보여 줌.
  - 새 버전을 받지 못하면(20초) 체크박스 없이 기존 안내 문구와 기존 "다시 확인" 버튼을 보여 줌. 인터넷이 다시 연결되거나 늦게라도 다운로드가 끝나면 스스로 다시 시도함.
  - 새로고침이 되지 않아도 로딩 화면에 계속 머물지 않도록 10초 뒤 안내 화면으로 넘어감.
  - 동의 화면이 버전을 따로 다시 묻지 않고 `App.jsx`가 이미 받은 값을 사용함(요청 1회 감소). 새로 추가한 문구는 없음.
- **왜**: 약관이 바뀐 뒤 처음 앱을 열면, 이전 버전의 동의 화면이 먼저 보이고 새 버전을 받는 동안 버튼이 눌리지 않다가 새로고침되면서 체크가 모두 지워졌음.
- **확인 방법**: 이전 빌드가 설치된 브라우저(Edge)에서 새 빌드를 배포하는 상황을 만들어 비교함. 수정 전: 체크 3개 + 버튼 비활성 약 10초 → 체크 초기화. 수정 후: 로딩 → 체크 한 번 → 버튼 바로 활성. 다운로드 실패 후 "다시 확인"도 확인함.
- **배포·설정 필요 사항**: 없음 (DB·함수 변경 없음)
- **영향 범위 / 위험**: 이미 휴대폰에 저장된 이전 버전에는 적용되지 않으므로, 이번 약관(`2026-12-28-01`)에 아직 동의하지 않은 회원은 한 번 더 같은 현상을 볼 수 있음. 다음 약관 변경부터 적용됨. 되돌리려면 커밋을 revert.

---

## 2026-12-28 — 운영 반영: 마이그레이션 `20261228120000` (버그 신고, AI 도구로 적용)

- **브랜치 / PR**: 코드 변경 없음(운영 DB). 기록은 `dev` → `main` (PR 예정)
- **무엇을**: `20261228120000_bug_reports.sql`을 ledger 한 줄과 함께 한 트랜잭션으로 운영에 적용. DEV에는 같은 날 먼저 적용함.
- **승인**: 운영자가 백업을 마친 뒤 이 마이그레이션의 적용을 승인해 Claude가 Supabase 커넥터로 적용함.
- **DEV 추가 반영**: DEV에 빠져 있던 `20261226100000`, `20261226120000`, `20261226130000`, `20261226150000`도 적용함(운영에는 이미 있었음). DEV에는 `public-assets` 버킷이 없어 버킷 제한은 적용 대상이 없었음.
- **확인**: 함수 4개의 본문 md5가 저장소 파일과 같음. 회원·비로그인 사용자의 테이블 직접 권한 없음. 회원·비로그인 사용자가 호출할 수 있는 SECURITY DEFINER 함수가 `permission-check.sql` 목록과 같음. RLS 없는 테이블 없음.
- **영향 범위 / 위험**: 현재 앱은 새 테이블을 쓰지 않으므로 merge 전에도 영향 없음. 남은 순서: PR merge → 바로 운영 함수 배포.

---

## 2026-12-28 — README: AI 도구로 운영 DB를 바꾸는 것을 허용

- **브랜치 / PR**: `dev` → `main` (PR 예정)
- **바꾼 파일**: `README.md`
- **무엇을**: "운영 DB를 AI 도구로 바꾸지 않는다"는 규칙을, 관리자가 해당 변경을 먼저 승인하면 AI 도구로 적용할 수 있다는 규칙으로 바꿈. SQL Editor로 직접 바꾸는 것은 계속 금지.
- **왜**: 운영자 결정. 기존 규칙(2026-11-05, OPS-08)은 운영 DB와 저장소의 마이그레이션이 어긋나는 것을 막기 위한 것이었고, 12월 6일에 두 번 예외로 적용한 적이 있음. 어긋남을 막는 조건(저장소의 마이그레이션 파일만, DEV 먼저, 백업, 같은 트랜잭션에 ledger 한 줄, 적용 후 확인과 기록)은 그대로 둠.
- **확인 방법**: README "Database changes and deployment" 확인.
- **배포·설정 필요 사항**: 없음
- **영향 범위 / 위험**: 문서만 바뀜. 되돌리려면 커밋을 revert.

---

## 2026-12-28 — 버그 신고 기능 추가 (개인정보 처리방침 2026-12-28-01)

- **브랜치 / PR**: `dev` → `main` (PR 예정)
- **바꾼 파일**: `src/components/BugReportDialog.jsx`, `src/components/admin/BugReportsTab.jsx`, `src/domain/bugReport.js`, `src/api/bugReportApi.js`(새 파일), `src/pages/SettingsPage.jsx`, `src/pages/AdminPage.jsx`, `supabase/migrations/20261228120000_bug_reports.sql`, `supabase/checks/permission-check.sql`, `supabase/functions/_shared/memberDataExport.js`, `supabase/functions/_shared/legalConsent.js`, `supabase/functions/privacy-retention-sync/index.ts`, `src/content/`의 법적 문서와 2026-12-09-01 보관본, 테스트
- **무엇을**: 설정에 "버그 신고" 버튼과 양식(문제가 생긴 화면, 문제 내용)을 추가. 관리자 패널에 "버그 신고" 탭을 추가(검토 필요 / 검토 완료). 앱 버전과 기기·브라우저 종류가 함께 저장됨(전체 user agent는 보내지 않음). 스크린샷 첨부는 없음.
- **왜**: 회원이 앱 안에서 바로 문제를 알릴 수 있게 하기 위해서.
- **보안·개인정보**: `bug_reports` 테이블은 회원·비로그인 사용자가 직접 읽거나 쓸 수 없음. 회원은 `submit_bug_report()`로만 보내고(현재 로그인 기기, 24시간에 10건), 관리자는 `is_admin()`을 확인하는 함수 2개로만 읽고 처리함. 검토 후 90일, 늦어도 신고 후 12개월에 매일 작업이 삭제. 계정 삭제 시 함께 삭제. "내 정보 다운로드"에 포함. 처리방침 2·3·7·10조에 추가(영·한).
- **확인 방법**: 설정 → 버그 신고 → 보내기 → 관리자 패널 "버그 신고" 탭에서 확인하고 "검토 완료"를 누름. 테스트: `tests/bugReports.test.js`.
- **배포·설정 필요 사항**: ① 백업 → ② 마이그레이션 `20261228120000` 적용(DEV 먼저, 그다음 운영) → ③ merge → ④ merge 직후 함수 배포(`_shared`가 바뀌어 전체 함수).
- **영향 범위 / 위험**: 문서 버전이 바뀌어 회원은 동의 화면을 한 번 더 봄. merge와 함수 배포 사이에는 "동의" 버튼이 버전 불일치로 거절되므로 바로 배포. 되돌리려면 커밋을 revert하고 함수를 다시 배포(테이블은 남아도 무해).

---

## 2026-12-28 — 캠퍼스 사진을 출처가 확인된 사진으로 교체 (LEG-03)

- **브랜치 / PR**: `dev` → `main` (PR #128)
- **항목**: CITS 5차 보고서 LEG-03 (일부)
- **바꾼 파일**: `src/pages/PublicPage.jsx`, `docs/photo-sources.md`(새 파일), `public/PublicPage_MembershipTab_Images/`의 `uva-campus-1.webp`, `uva-campus-3.webp` 삭제, `uva-campus-roeterseiland.webp` 추가
- **무엇을**: 출처를 확인할 수 없는 캠퍼스 사진 2장을 빼고, Unsplash 라이선스의 Roeterseiland 캠퍼스 사진 1장을 넣었습니다. 문구는 그대로입니다.
- **왜**: 사용 권한을 확인할 수 있는 사진만 쓰기 위해서입니다. 출처와 라이선스는 `docs/photo-sources.md`에 있습니다.
- **확인 방법**: `/public` 첫 화면에 새 사진이 보이는지 확인합니다.
- **배포·설정 필요 사항**: 없음 (병합하면 반영)
- **영향 범위 / 위험**: 첫 화면만 해당합니다. 새 행사 사진과 나머지 소개 사진의 출처 확인이 남아 있습니다.

---

## 2026-12-28 — 첫 화면 사진 3장 제거 (LEG-03)

- **브랜치 / PR**: `dev` → `main` (PR #127)
- **항목**: CITS 5차 보고서 LEG-03 (일부)
- **바꾼 파일**: `src/pages/PublicPage.jsx`, `public/PublicPage_MembershipTab_Images/`의 `uva-campus-2.webp`, `uva-campus-4.webp`, `uvain-event-1.webp` 삭제
- **무엇을**: 캠퍼스 사진 2장과 행사 사진 1장을 앱에서 뺐습니다. 캠퍼스 화면은 남은 2장이 번갈아 나오고, 이벤트 화면은 새 사진을 넣을 때까지 배경색 위에 문구만 나옵니다. 문구는 그대로입니다.
- **왜**: 캠퍼스 사진 2장은 사용 허락을 확인할 수 없고, 행사 사진에는 알아볼 수 있는 사람과 다른 단체 포스터가 있습니다.
- **확인 방법**: `/public` 첫 화면에서 네 화면을 넘겨 봅니다.
- **배포·설정 필요 사항**: 없음 (병합하면 반영)
- **영향 범위 / 위험**: 첫 화면만 해당합니다. 남은 캠퍼스 사진 2장의 출처 확인과 새 사진 추가가 남아 있습니다.

---

## 2026-12-26 — 낮은 등급 잔여 항목 정리

- **브랜치 / PR**: `dev` → `main` (PR #126)
- **항목**: CITS 5차 보고서 SEC-56, SEC-63, SEC-64(참고), OPS-19, GDPR-21, 구조 기록 작업의 실패 알림
- **무엇을**:
  - SEC-56: 한마디 작성자 사진 주소에서 회원 ID를 없앴습니다. 주소에는 한마디 ID, 만료 시각(1시간), 서버 서명만 있고, 서버가 사진을 직접 보내 줍니다. 한마디를 숨기거나 지우면 이미 받은 주소도 바로 막힙니다. `<img>` 요청에는 로그인 정보가 없어 이 함수의 `verify_jwt`를 껐습니다. 주소를 발급하는 POST는 함수가 직접 로그인과 현재 기기를 확인합니다.
  - SEC-63: 이메일 코드 예외는 테스트 계정 하나에만 등록할 수 있습니다(DB 제약과 trigger). 쓰지 않던 `admin` 사유는 없앴습니다.
  - SEC-64: 시트 재전송 작업이 전용 비밀값 `SHEET_RETRY_SECRET`을 씁니다. 이 값으로는 삭제 작업을 실행할 수 없습니다.
  - OPS-19: 주간 점검이 storage 정책의 내용, 버킷의 형식·크기 제한, 불필요한 테이블 권한까지 비교합니다. `authenticated`의 `MAINTAIN` 권한을 회수하고 `public-assets` 버킷에 형식·크기 제한을 넣었습니다.
  - 구조 기록 작업이 실패하면 GitHub 이슈로 알립니다.
  - GDPR-21: 코드 변경 없음. 계정 생성 시각은 동의 항목이 있는 가입 양식을 제출한 시각입니다. 이메일 확인 전에 다시 가입해도 Supabase Auth가 처음 요청의 시각과 문서 버전을 유지하므로 둘이 어긋나지 않습니다. 근거를 코드에 적었습니다.
- **주요 파일**: `supabase/functions/note-author-photos/index.ts`, `supabase/functions/_shared/notePhotoLink.js`, `supabase/functions/privacy-retention-sync/index.ts`, `supabase/migrations/20261226150000_*.sql`, `supabase/checks/permission-check.sql`, `scripts/set-sheet-retry-secret.ps1`
- **확인 방법**: `node --test tests/reportV5Leftovers.test.js`. 격리 DB에서 점검이 적용 전에는 실패하고 적용 후에는 통과하며, 정책 내용만 바꿔도 실패하는 것을 확인했습니다.
- **배포·설정 필요 사항**: ① 운영 DB 백업 → migration `20261226150000` ② `./scripts/set-sheet-retry-secret.ps1` 실행 후 GitHub `production-db`에 같은 값 등록 ③ PR 병합 ④ 바로 Edge Function 배포 ⑤ *Database permission check*, *Sheet sync retry* 실행
- **영향 범위 / 위험**: 화면 문구는 바뀌지 않습니다. 병합 후 함수를 배포하기 전에 시트 재전송 작업이 돌면 401로 실패해 알림이 한 번 올 수 있고, 다음 실행에서 다시 보냅니다.

---

## 2026-12-26 — 신고 메일 재발송, 낙서장 분리 로딩, 시트 재시도 한도, 관리자 기록 12개월, 읽기 전용 DB 계정

- **브랜치 / PR**: `dev` → `main` (PR #124)
- **항목**: CITS 5차 보고서 SEC-70, PERF-17, FUNC-14, GDPR-25, SEC-64
- **무엇을**:
  - SEC-70: 메일 서버 연결이 끊기거나 15초 안에 답이 없으면 발송 기록을 지워 다시 보낼 수 있습니다. 같은 `Idempotency-Key`를 쓰므로 24시간 안에 다시 보내도 메일이 두 번 가지 않습니다.
  - PERF-17: 매장 목록에서 `scrap_board`를 뺐고, 낙서장을 쓰는 매장 카드를 열 때 그 매장 것만 불러옵니다. DB 크기 제한은 압축된 크기 대신 글자 그대로의 크기(128KB)로 잽니다.
  - FUNC-14: 시트 기록 전송은 30번(약 3~4주) 실패하면 `gave_up_at`을 남기고 멈춥니다. 8번째 실패부터 알리는 기존 방식은 같습니다. 전송 전에 행을 먼저 예약해, 작업이 겹쳐도 한 번만 보냅니다.
  - GDPR-25: 관리자 작업 기록을 12개월 뒤 매일 작업이 지웁니다. 서버 권한은 지금처럼 읽기와 추가뿐이고, 삭제는 전용 함수로만 됩니다. 처리방침 문구는 다음 문서 버전에 함께 넣습니다.
  - SEC-64: 백업, 권한 점검, 구조 기록에 쓸 읽기 전용 계정 `ci_readonly`를 만들고 백업 스크립트를 이 계정으로 실행할 수 있게 바꿨습니다.
- **주요 파일**: `supabase/migrations/20261226120000_*.sql`, `20261226130000_*.sql`, `scripts/ci-db-dump.sh`, `scripts/set-ci-db-password.ps1`, `src/hooks/useScrapBoard.js`, `src/domain/placeColumns.js`, `supabase/functions/_shared/sheetQueue.ts`
- **확인 방법**: `node --test tests/reportV5Remaining.test.js`. 운영 구조를 옮긴 격리 DB에서 확인한 내용: `ci_readonly`의 쓰기 시도 12가지가 모두 거부됨, `postgres`와 `ci_readonly`의 백업 파일 4개가 동일함, 겹친 재시도 2개가 행마다 한 번만 전송함.
- **배포·설정 필요 사항**: ① 운영 DB 백업 → migration 3개(`20261226100000`, `20261226120000`, `20261226130000`) ② PR 병합 ③ Edge Function 배포 ④ `docs/security-setup-sec59-sec64-sec65.md`의 SEC-64 F 단계
- **영향 범위 / 위험**: 화면 문구는 바뀌지 않습니다. DB를 먼저 적용해야 합니다. 백업 스크립트는 기존 `postgres` 접속 정보로도 작동하므로 GitHub 시크릿만 되돌리면 이전 상태가 됩니다.

---

## 2026-12-26 — 접근성 보완(LEG-16), 낙서장 사진 안내(LEG-13)

- **브랜치 / PR**: `dev` → `main` (PR #123)
- **바꾼 파일**: `src/pages/PublicPage.jsx`, `src/pages/LegalPage.jsx`, `src/pages/LegalConsentPage.jsx`, `src/hooks/useDocumentLanguage.js`, `src/components/SpotCard.jsx`, `src/components/scrap/*`, `src/components/admin/ReviewCriteriaEditor.jsx`, `tests/leg16Accessibility.test.js`
- **무엇을**:
  - 첫 화면 자동 넘김에 정지/시작 버튼을 추가했습니다. 소개 화면과 사진이 함께 멈춥니다. 기기에서 "동작 줄이기"를 켠 경우 멈춘 상태로 시작합니다.
  - 매장 사진과 낙서장 사진의 대체 텍스트에 매장 이름을 넣었습니다.
  - 법적 문서와 동의 화면에서 언어를 바꾸면 `<html lang>`도 바뀝니다.
  - 관리자 입력칸 두 곳의 안내 글씨를 `gray-400`에서 `gray-500`으로 바꿨습니다.
  - 관리자 낙서장 편집기에 사진 사용 안내를 한 줄 추가했습니다.
  - 테스트 도구 `tests/helpers/renderComponent.js`가 Windows 경로를 읽지 못해 화면 렌더링 테스트 2개가 Windows에서만 실패하던 문제를 고쳤습니다.
- **왜**: CITS 5차 보고서 LEG-16, LEG-13. 회색 글자 대비는 클래스 이름과 달리 실제로는 이미 4.83:1입니다. `src/index.css`가 밝은 화면의 `.text-gray-400`을 `#6b7280`으로 덮어쓰기 때문입니다. 남은 `text-gray-300`은 아이콘에만 쓰입니다.
- **확인 방법**: 첫 화면에서 점 옆 버튼을 누르고 12초 이상 기다려도 화면이 그대로인지 봅니다. `node --test tests/leg16Accessibility.test.js`
- **배포·설정 필요 사항**: 없음 (화면만 변경, DB·Edge Function 변경 없음)
- **영향 범위 / 위험**: 화면 표시만 바뀝니다. 되돌리기는 이 커밋을 revert하면 됩니다.

---

## 2026-12-26 — 관리자 권한은 현재 기기에서만 (SEC-71)

- **브랜치 / PR**: `dev`
- **바꾼 파일**: `supabase/migrations/20261226100000_sec71_admin_current_device.sql`(새 파일), `tests/sec71AdminCurrentDevice.test.js`(새 파일), `docs/review-log.md`(이 기록)
- **무엇을**: 모든 관리자 정책(테이블·Storage)과 관리자 함수가 쓰는 `public.is_admin()`에 `is_current_device_session()` 확인을 추가. 체크인 점검의 "검토 완료" 표시도 `admin_action_audit`에 기록(열 이름만).
- **왜**: 관리자가 새 기기에서 로그인한 뒤에도 이전 기기의 토큰으로 관리자 권한을 쓸 수 있었음. 정책마다 조건을 붙이지 않고 공통 함수 한 곳에 넣어, 앞으로 추가되는 정책에도 적용되게 함.
- **확인 방법**: `npm test`(`sec71AdminCurrentDevice`). 운영 스키마(데이터 없음)를 불러온 격리된 로컬 DB에서 적용 전후를 비교: 이전 기기의 관리자는 회원 목록·매장 수정·이벤트 추가·체크인 점검이 모두 거절되고, 현재 기기의 관리자, `members` 행이 없는 관리자, 일반 회원은 이전과 같음.
- **배포·설정 필요 사항**: DB 백업 후 migration을 DEV·운영에 적용. Edge Function은 이미 같은 확인을 하고 있어 배포 불필요.
- **영향 범위 / 위험**: 관리자는 마지막으로 로그인한 기기에서만 관리자 화면을 쓸 수 있음(앱은 이미 이전 기기를 로그아웃시킴). `members` 행이 없는 관리자는 기기 자리가 없어 이 확인에서 제외됨(Edge Function과 같은 규칙). 되돌리려면 `is_admin()`을 20261006000949의 정의로 되돌리고 `checkin_review_decisions`의 트리거를 삭제.

## 2026-12-26 — 빌드 도구 보안 업데이트 (vite 8.4.6)

- **브랜치 / PR**: `dev`
- **바꾼 파일**: `package-lock.json`, `docs/review-log.md`(이 기록)
- **무엇을**: `npm audit fix`로 `package.json`의 허용 범위 안에서 vite 8.3.3 → 8.4.6(rolldown 1.6.0), postcss 8.5.35, semver 6.3.2 등으로 올림. 앱 코드와 `package.json`은 그대로.
- **왜**: vite 개발 서버의 critical 권고(GHSA-p4f5-76q4-ffq7)가 새로 공개되어 CI의 `npm audit --audit-level=high` 단계가 실패함. 개발 서버에만 해당하고, 배포된 앱은 정적 파일이라 해당 없음.
- **확인 방법**: `npm audit --audit-level=high` 통과, `npm test`, `npm run lint -- --max-warnings=35`, `npm run build`.
- **배포·설정 필요 사항**: 없음. 화면은 Vercel이 자동 배포.
- **영향 범위 / 위험**: 빌드 도구만 바뀜. moderate 권고 6건(vite-plugin-pwa·Sentry 빌드 플러그인 하위의 glob/minimatch)은 상위 패키지의 호환되지 않는 변경이 필요해 남김. 되돌리려면 이 커밋을 revert.

## 2026-12-26 — Master 시트를 새 파일로 이동 (GDPR-26), 이동 절차 문서 보완

- **브랜치 / PR**: `dev`
- **바꾼 파일**: `scripts/apps-script/README.md`, `docs/review-log.md`(이 기록). 앱·서버 코드 변경 없음.
- **무엇을**: 운영 Master 시트를 새 파일(스크립트 v13, 새 웹 앱 배포)로 옮기고, 운영 DB의 `partnership_private.master_apps_script_url`을 새 주소로 교체함. README의 이동 절차에 새 웹 앱 응답 확인, 교체 전 백업과 이전 주소 기록, 수정된 행과 삭제된 계정까지 보는 누락 확인, 이전 파일을 닫는 순서를 추가.
- **왜**: Google 시트의 사본에는 이전 버전 기록이 따라오지 않으므로, v11 이전 값이 없는 새 파일에서 운영하기 위함.
- **확인 방법**: 교체 후 운영 체크인 1건이 새 시트에만 기록됨. 이전 시트의 8행이 새 시트와 모든 열에서 같음(누락 없음). 새 웹 앱 GET 응답의 버전이 `uvain-master-v13-minimal`.
- **배포·설정 필요 사항**: 없음(DB 값 교체, 새 스크립트의 시크릿, 매일 삭제 트리거 설정 완료). 이전 시트는 웹 앱 배포 보관, 데이터 행 삭제, 공유 해제까지 완료. GDPR-26은 마지막 단계인 이전 파일 영구 삭제 후 종료 예정.
- **영향 범위 / 위험**: Master 시트로 가는 체크인·리뷰·스탬프·계정 삭제 요청이 새 시트로 감. 문제가 생기면 새 시트의 스크립트를 고쳐 같은 배포에 새 버전으로 배포(주소 유지).

## 2026-12-09 — 커뮤니티 가이드라인: 프로필 사진도 콘텐츠 규칙 적용, 신고 방법 안내 (2026-12-09-01)

- **브랜치 / PR**: `dev`
- **바꾼 파일**: `src/content/{legalDocuments.js, legalDocumentsKo.js, legalArchiveIndex.js}`, `src/content/legal-archive/2026-12-06-04.json`(새 파일, 이전 버전 보관), `supabase/functions/_shared/legalConsent.js`, `tests/{sheetMinimisation, legalConsentVersion}.test.js`, `docs/review-log.md`(이 기록)
- **무엇을**: 커뮤니티 가이드라인 6조에 "이 규칙은 노트 옆에 표시되는 프로필 사진에도 적용된다, 직접 만들었거나 사용 허락을 받은 사진만 올린다, 다른 사람의 사진을 동의 없이 쓰거나 저작권을 침해하는 이미지를 쓰지 않는다, 올린 콘텐츠의 책임은 올린 회원에게 있다"를 추가하고, 삭제 대상에 프로필 사진을 넣음. 7조에 "프로필 사진은 그 사진이 표시된 노트를 신고하고 설명에 사진에 대한 신고라고 적는다"를 추가(영·한). 가이드라인 시행일 2026-12-09. 문서 버전 2026-12-09-01, 2026-12-06-04 보관.
- **왜**: 프로필 사진은 이름이 공개된 노트 옆에 다른 회원에게 보이지만, 가이드라인은 신고·삭제 대상을 리뷰와 노트로만 적고 있었음. 저작권·초상권 문제가 있는 사진을 신고하고 삭제할 근거를 분명히 함. 신고 사유에는 이미 "저작권 또는 지식재산권 침해"가 있음(`src/components/GoodToKnowNotesPanel.jsx`).
- **확인 방법**: `npm test`(`profilePhotoGuidelines`), 앱의 커뮤니티 가이드라인 6·7조, "이전 버전"에서 2026-12-06-04 열람.
- **배포·설정 필요 사항**: `legalConsent.js`가 바뀌었으므로 merge 후 DEV·운영 함수 배포 필요. 배포 전에는 재동의가 409 `version_mismatch`로 거절됨.
- **영향 범위 / 위험**: 버전이 바뀌어 기존 회원은 다음 접속 때 다시 동의함. 관리자 화면에는 프로필 사진 삭제 버튼이 없으므로, 삭제는 Supabase에서 `profile-images` 버킷의 `avatars/<user id>.jpg`를 지우고 `members.profile_image_url`을 비워서 함(작업은 일지에 남김). 되돌리려면 이 커밋을 revert하고 함수를 다시 배포.

## 2026-12-06 — 개인정보처리방침: '내 위치' 사용 시 MapTiler가 지도 영역을 알 수 있음 (2026-12-06-04)

- **브랜치 / PR**: `dev`
- **바꾼 파일**: `src/content/{legalDocuments.js, legalDocumentsKo.js, legalArchiveIndex.js}`, `src/content/legal-archive/2026-12-06-03.json`(새 파일, 이전 버전 보관), `supabase/functions/_shared/legalConsent.js`, `tests/{sheetMinimisation, legalConsentVersion}.test.js`, `docs/review-log.md`(이 기록)
- **무엇을**: '내 위치' 문단에 "지도가 현재 위치 주변의 지도 이미지를 MapTiler에서 불러오므로, MapTiler는 요청된 지도 영역을 알 수 있습니다"를 추가(영·한). 문서 버전 2026-12-06-04, 2026-12-06-03 보관.
- **왜**: 위치 좌표는 기기 안에서만 쓰이고 서버로 가지 않지만(`src/components/MapView.jsx`), 지도가 현재 위치로 이동하면 그 주변 지도 이미지를 MapTiler에 요청함. 기존 문구만 읽으면 위치가 어디에도 전달되지 않는 것처럼 읽힐 수 있어 보강. 위치정보 수집 방식 자체는 바뀌지 않음.
- **확인 방법**: `node --test`(368개 통과, 보관본에 이전 문구가 남고 현재 문구가 바뀌었는지 확인).
- **배포·설정 필요 사항**: merge 후 Edge Functions 배포(`_shared/legalConsent.js` 변경). 화면은 Vercel이 자동 배포.
- **영향 범위 / 위험**: 회원은 동의 화면을 한 번 더 봄. merge와 함수 배포 사이에는 재동의 "동의" 버튼이 버전 불일치로 거절되므로 merge 직후 바로 배포.

---

## 2026-12-06 — 개인정보처리방침: 옛 가입 정보는 "삭제했다"로 정정 (2026-12-06-03)

- **브랜치 / PR**: `dev`
- **바꾼 파일**: `src/content/{legalDocuments.js, legalDocumentsKo.js, legalArchiveIndex.js}`, `src/content/legal-archive/2026-12-06-02.json`(새 파일, 이전 버전 보관), `supabase/functions/_shared/legalConsent.js`, `tests/{sheetMinimisation, legalConsentVersion}.test.js`, `docs/review-log.md`(이 기록)
- **무엇을**: 개인정보처리방침의 "2026년 12월 6일 이전 가입 회원은 전공·학년·출신 국가·출생 연도가 남아 있을 수 있으며 … 삭제합니다"를 "… 바꾼 뒤 원래 값을 삭제했습니다"로 정정(영·한). 문서 버전 2026-12-06-03, 2026-12-06-02 보관.
- **왜**: 마이그레이션 `20261206110000`으로 원본 열이 운영에서 삭제되어 "남아 있을 수 있다"가 사실과 달라짐. 운영자 요청으로 다음 약관 변경을 기다리지 않고 바로 정정.
- **확인 방법**: `node --test`(367개 통과, 보관본에 이전 문구가 남고 현재 문구가 바뀌었는지 확인).
- **배포·설정 필요 사항**: merge 후 Edge Functions 배포(`_shared/legalConsent.js` 변경). 화면은 Vercel이 자동 배포.
- **영향 범위 / 위험**: 회원은 동의 화면을 한 번 더 봄(오늘 두 번째). merge와 함수 배포 사이에는 재동의 "동의" 버튼이 버전 불일치로 거절되므로 merge 직후 바로 배포.

---

## 2026-12-06 — 운영 반영: 마이그레이션 `20261206110000` (AI 도구로 적용한 예외)

- **브랜치 / PR**: `dev` (기록만 추가). 코드 변경은 [owzehim/owzehimforuva#118](https://github.com/owzehim/owzehimforuva/pull/118)
- **바꾼 파일**: `docs/review-log.md`(이 기록)
- **무엇을**: 운영(`npvcghdzrtqrlliprtnw`)에 `20261206110000_drop_legacy_member_fields.sql`과 ledger 행을 한 트랜잭션으로 적용.
- **순서**: PR #118 merge → 운영 Edge Functions 배포(삭제 대상 열·테이블을 쓰지 않는 코드가 배포됐는지 함수 본문으로 확인) → GitHub Actions "Encrypted production database backup" 수동 실행(2026-12-06 04:41 UTC, 성공) → 적용. DEV에는 같은 파일을 먼저 적용.
- **왜 예외인가**: README는 "운영 DB를 AI 도구로 바꾸지 않는다"고 정함. 운영자가 규칙을 안내받은 뒤 백업을 마치고 "규칙예외로 마이그레이션 적용"을 지시해 Claude가 Supabase MCP로 적용함.
- **안전장치**: 적용 블록 안에서 `md5(마이그레이션 본문) = 240b1ac1824aac3117a94a40a3afcf91`(저장소 파일·`main`·DEV ledger와 같은 값)을 확인하고, 다르거나 ledger에 이미 있으면 아무것도 바꾸지 않고 중단하도록 함. 마이그레이션 안에 `CASCADE` 없음(숨은 의존이 있으면 실패하고 전체 취소).
- **확인 결과**(적용 직후 조회): 옛 열 0개, `member_analytics_profiles` 없음, 옛 열·통계 테이블을 쓰는 DB 함수 0개, pg_cron 작업 0개, ledger md5 일치. 다시 만든 함수 4개의 실행 권한은 이전과 같음(`service_role`만). 회원 5명 모두 `faculty` 있음. `members` 트리거 4개. 회원 행 갱신과 `queue_expired_member_anonymizations()`를 트랜잭션 안에서 실행해 본 뒤 되돌림(정상).
- **영향 범위 / 위험**: 되돌릴 수 없음. 지운 값은 04:41 UTC 암호화 백업(30일 보관)에만 남음.

---

## 2026-12-06 — 가입 원본 정보(전공·국가·출생 연도·학년)와 통계 복사본 삭제

- **브랜치 / PR**: `dev`
- **바꾼 파일**: `supabase/migrations/20261206110000_drop_legacy_member_fields.sql`(새 파일), `supabase/functions/complete-member-registration/index.ts`, `supabase/functions/delete-my-account/index.ts`, `supabase/functions/_shared/memberDataExport.js`, `tests/dropLegacyMemberFields.test.js`(새 파일), `tests/{pendingEmailCleanup, gdpr04DataExport}.test.js`, `docs/review-log.md`(이 기록)
- **무엇을**:
  - `members.major`, `country_of_origin`, `year_of_birth`, `year_number` 열 삭제. `20261206100000`의 1회용 변환 함수(`private.legacy_*`)와 변환 트리거 삭제.
  - `member_analytics_profiles` 테이블과 그 트리거·보조 함수(`major_to_faculty`, `study_stage`, `country_to_region`, `birth_year_to_age_group`) 삭제.
  - 익명화·계정 삭제 DB 함수 4개(`anonymize_expired_members_for_sheets`, `queue_expired_member_anonymizations`, `complete_privacy_sheet_sync`, `finish_privacy_retention_database`)를 옛 열과 통계 테이블 없이 다시 만듦(그 외 내용·권한은 같음).
  - 운영에만 있던 pg_cron 작업 `nightly-anonymize-expired-members`를 멈추고, 그 작업이 부르던 옛 함수 `anonymize_expired_members()` 삭제.
  - 가입 완료 함수는 옛 폼 형식(전공 등) 가입을 더 이상 받지 않음. 내 정보 다운로드와 계정 삭제에서 삭제된 열·테이블을 뺌.
- **왜**:
  - 개인정보처리방침은 "변환 후 원래 값을 삭제한다"고 하는데 원본이 남아 있었음. 처음에는 옛 폼 가입자의 인증 대기(최대 7일)를 기다리려 했으나, 2026-12-06 기준 DEV·운영 모두 대기 중인 가입이 0건.
  - `member_analytics_profiles`는 읽는 기능이 없었음(이를 쓰던 파트너 통계 뷰는 이미 없음). 운영에서 삭제된 계정 3명의 행이 남아 있었고, 새 폼 가입자는 전공이 없어 "Unknown"으로 기록됨.
  - 옛 pg_cron 작업은 저장소에 없던 대시보드 설정. 시트 동기화·계정 삭제·테스트/관리자 예외 없이 익명화해서, 해당 회원이 생기면 정상 경로(privacy-retention-sync)를 건너뛰게 만들 수 있었음(아직 해당 회원 없음).
- **확인 방법**:
  - `node --test`(366개 통과, `tests/dropLegacyMemberFields.test.js` 추가).
  - DEV에서 마이그레이션 전체를 실행한 뒤 같은 트랜잭션에서 되돌리는 점검: 다시 만든 함수 4개는 지운 줄 말고 기존 정의와 같고 권한도 같음, 옛 열 0개, 통계 테이블 없음, `members` 트리거 4개 남음. 실행 후 DEV는 그대로임을 확인.
- **배포·설정 필요 사항**: 순서가 평소와 다름. 함수가 옛 열을 쓰지 않게 바뀐 버전이 먼저 나가야 함. DEV: 함수 배포 → 마이그레이션. 운영: PR merge → 함수 배포 → 백업 → 마이그레이션.
- **영향 범위 / 위험**: 되돌릴 수 없음(삭제 값은 적용 전 백업에만 남음). 옛 앱 화면으로 가입하면 "가입 정보 오류"로 거절됨(새로고침 시 새 버전으로 바뀜). 화면 코드는 바뀌지 않음.

---

## 2026-12-06 — 시트의 스탬프 진행 값이 전체 방문 수로 나오던 문제

- **브랜치 / PR**: `dev`
- **바꾼 파일**: `supabase/functions/_shared/checkinSheetPayload.js`, `tests/perf04RewardClaimQueue.test.js`, `docs/review-log.md`(이 기록)
- **무엇을**: Master·파트너 시트의 Stamp Card Progress를 현재 카드 기준(방문 수를 카드 칸 수로 나눈 나머지)으로 계산.
- **왜**: `record_member_stamp_visit`의 `new_count`는 그 매장의 전체 방문 수(모든 카드 합계)인데, 시트는 이 값을 그대로 썼음. 운영 체크인 216(5칸 카드의 5번째 카드, 첫 스탬프)이 `21/5`로 기록됨. 이전 행 208의 `16/5`도 같은 원인. 앱 화면은 이 값을 쓰지 않아 영향 없음.
- **확인 방법**: `node --test`(362개 통과, 21번째 방문 → `1/5` 등 테스트 추가).
- **배포·설정 필요 사항**: merge 후 Edge Functions 배포(`_shared` 변경). 시트 스크립트는 바꿀 필요 없음. 이미 기록된 216·208행 값은 자동으로 고쳐지지 않음.
- **영향 범위 / 위험**: 시트에 쓰는 표시 문자열만 바뀜. 스탬프·보상 계산(DB 함수)은 그대로.

---

## 2026-12-06 — Master v13: 헤더만 있는 옛 시트도 받아들임

- **브랜치 / PR**: `dev`
- **바꾼 파일**: `scripts/apps-script/master-sheet.gs`, `tests/appsScriptReviewItems.test.js`, `docs/review-log.md`(이 기록)
- **무엇을**: 데이터 행 없이 헤더만 있는 시트는 열 수와 상관없이 헤더를 지우고 v13 헤더(18열)로 다시 씀. 열이 34개보다 많은 옛 시트를 거부하는 규칙은 데이터 행이 있을 때만 적용.
- **왜**: `[DEV] UvA-IN APP Master Log`가 v11로 옮겨진 적 없는 45열 헤더(이름·학번 등 옛 열 이름)만 있고 데이터는 없는 상태였음. 이전 v13 코드는 헤더도 "사용 중인 열"로 세어 이 시트를 거부했고, DEV의 Master 동기화가 계속 실패했을 것임. 운영 Master는 v11(34열)이라 영향 없음.
- **확인 방법**: `node --test`(361개 통과, 45열 헤더만 있는 시트 테스트 추가).
- **배포·설정 필요 사항**: DEV Master 스크립트를 이 버전으로 다시 붙여 넣고 기존 배포를 새 버전으로 수정. Edge Function 배포는 필요 없음.
- **영향 범위 / 위험**: 데이터가 있는 시트의 동작은 그대로. 헤더만 있는 시트는 헤더 내용이 지워지지만 지워지는 데이터는 없음.

---

## 2026-12-06 — Google 시트 최소화: 파트너 리뷰 날짜 삭제, Master v13 (12개월 보관)

- **브랜치 / PR**: `dev`
- **바꾼 파일**: `scripts/apps-script/partner-owner.gs`(v13), `scripts/apps-script/master-sheet.gs`(v13), `scripts/apps-script/README.md`, `supabase/functions/_shared/{checkinSheetPayload.js, checkinSheetSync.ts, reviewSheetPayload.js, reviewSheetSync.ts, rewardClaimPayload.js, legalConsent.js}`, `src/content/{legalDocuments.js, legalDocumentsKo.js, legalArchiveIndex.js}`, `src/content/legal-archive/2026-12-06-01.json`(새 파일, 이전 버전 보관), `tests/sheetMinimisation.test.js`(새 파일), `tests/{appsScriptReviewItems, func16MasterSheetLock, func14ReviewSheetQueue, perf04RewardClaimQueue, citsV5Item10, groupedDemographics, legalConsentVersion}.test.js`, `docs/review-log.md`(이 기록)
- **무엇을**:
  - 파트너 시트(12열): 리뷰 작성일(M), Created At·Updated At(O:P) 삭제. 행·별점·리뷰 항목 4개는 유지. 체크인 행보다 먼저 온 리뷰는 앱이 보낸 방문일로 행을 만듦(이전에는 리뷰 작성일을 Scan Date 칸에 넣었음). 서버도 파트너에게 리뷰 날짜를 보내지 않음.
  - Master 시트(18열): 회원 상태·유효기간·종료일·익명화일, 리뷰 태그 4열과 항목 이름, 보상·리뷰·생성·수정 시각 삭제. Scan Time은 부정 사용 점검용으로 유지. 보관 규칙을 "멤버십 종료 후 12개월 익명화"에서 "스캔일로부터 12개월이 지나면 행 삭제"로 변경. 서버는 회원 상태·날짜와 시각 값을 더 보내지 않음. 스캔 재전송이 기존 별점·리뷰 항목·보상 날짜를 지우던 문제도 함께 고침.
  - 두 스크립트 모두 배포 후 첫 요청 때 스스로 새 배치로 옮김(Master는 v11→v13 열 이동, 파트너는 끝 4열 삭제).
  - 이용약관·개인정보처리방침 2026-12-06-02(영·한): 파트너가 받는 정보에서 리뷰 날짜 삭제, 내부 기록에서 회원 자격 상태 삭제, Master 기록 12개월 보관 명시. 2026-12-06-01 보관.
- **왜**: 데이터 최소화. "그 데이터가 없으면 못 하는 기능이 있는가" 기준으로, 기능이 없는 열을 지움. 파트너 시트의 리뷰 작성일과 수정일은 회원이 언제 리뷰를 썼는지 알려 줄 뿐 쓰는 기능이 없었음.
- **확인 방법**: `node --test`(360개 통과, `tests/sheetMinimisation.test.js`와 Apps Script 동작 테스트 포함). DEV 시트에 v13 스크립트를 배포한 뒤 체크인·리뷰·보상 사용을 한 번씩 해서 열 배치와 값 확인.
- **배포·설정 필요 사항**: Edge Functions 배포(`_shared` 변경이라 전체) → 각 시트 Apps Script에 v13 붙여 넣고 기존 배포를 새 버전으로 수정(URL 유지). DEV 먼저. 절차는 `scripts/apps-script/README.md` "v13".
- **영향 범위 / 위험**: 함수와 스크립트 배포 사이에도 구버전 스크립트는 동작함. 다만 구버전 파트너 스크립트는 리뷰가 도착한 날짜를 예전 날짜 칸에 계속 쓰므로, 함수 배포 뒤 바로 스크립트를 교체해야 함. 지운 값은 각 파일의 Google 버전 기록에 남음(날짜 정보라 파일 복사는 하지 않음). 약관 버전이 바뀌어 회원은 동의 화면을 한 번 더 봄. 되돌리려면 커밋 revert 후 v12 스크립트 재배포(지운 열 값은 복구되지 않음).

---

## 2026-12-06 — 운영 반영: 마이그레이션 `20261206100000` (AI 도구로 적용한 예외)

- **브랜치 / PR**: `dev` (기록만 추가). 코드 변경은 [owzehim/owzehimforuva#115](https://github.com/owzehim/owzehimforuva/pull/115)
- **바꾼 파일**: `docs/review-log.md`(이 기록)
- **무엇을**: 운영(`npvcghdzrtqrlliprtnw`)에 `20261206100000_grouped_member_demographics.sql`과 ledger 행을 한 트랜잭션으로 적용. 백업은 운영자가 먼저 완료.
- **왜 예외인가**: README는 "운영 DB를 AI 도구로 바꾸지 않는다"고 정함. 이번에는 PR #115가 마이그레이션보다 먼저 merge되어, 운영 프론트엔드가 아직 없는 `faculty` 열과 새 함수에 의존하는 상태가 됨(새 가입 완료·관리자 수정 실패). 운영자가 규칙을 안내받은 뒤 "규칙 예외로 적용"을 지시해 Claude가 Supabase MCP로 적용함.
- **안전장치**: 적용 블록 안에서 `md5(마이그레이션 본문) = be0cc28ce800642135c0504ac297ecbf`(저장소 파일·DEV ledger와 같은 값)을 확인하고, 다르거나 ledger에 이미 있으면 아무것도 바꾸지 않고 중단하도록 함. 적용 전 `private` 스키마는 비어 있었고 RLS 정책에서 쓰이지 않음을 확인.
- **확인 결과**(적용 직후, 읽기 전용 조회): 회원 5명 모두 `faculty` 지정(관리자 수동 지정 필요 0명), 지역·출생 연도 구간은 원래 값이 있던 2명 변환. ledger 본문 md5가 파일과 일치. 트리거 2개 존재. `authenticated`는 변환 함수 실행 불가, `anon`은 `private` 스키마 접근 불가.
- **배포·설정 필요 사항**: 운영 Edge Functions 배포(`./scripts/deploy-functions.ps1 -Project production`, `main`에서). 배포 전까지 새 양식 가입은 이메일 인증 후 완료 단계에서 실패하며, 배포 후 다시 시도하면 완료됨.
- **영향 범위 / 위험**: 열 추가·변환만 하고 지운 것은 없음. 되돌리려면 새 열·CHECK·트리거·`private.legacy_*` 함수를 지우는 새 마이그레이션(또는 백업 복원).

---

## 2026-12-06 — 출생 연도 안내 문구 앞 별표(*) 삭제

- **브랜치 / PR**: `dev`
- **바꾼 파일**: `src/pages/RegistrationPage.jsx`, `docs/review-log.md`(이 기록)
- **무엇을**: 출생 연도 `?` 말풍선 문구(한·영) 맨 앞의 `*` 삭제. 문구 내용은 그대로.
- **왜**: 말풍선 안에서는 각주 표시가 필요 없음(운영자 요청).
- **확인 방법**: 회원가입 화면에서 출생 연도 칸의 `?`를 눌러 한국어·영어 문구가 `*` 없이 시작하는지 확인.
- **배포·설정 필요 사항**: 없음(화면 문구만 변경, Edge Function 배포 불필요).
- **영향 범위 / 위험**: 회원가입 화면 문구만. 되돌리려면 이 커밋을 revert.

---

## 2026-12-06 — 회원가입 정보 최소화: 단과대학·출신 지역·출생 연도 구간 (학년 삭제)

- **브랜치 / PR**: `dev-grouped-demographics` (DB 마이그레이션을 먼저 적용해야 해서 별도 브랜치. 아래 순서대로 적용한 뒤 `dev`로)
- **바꾼 파일**: `src/pages/RegistrationPage.jsx`, `src/hooks/useRegisterMember.js`, `src/api/memberRepository.js`, `src/domain/member/memberRegistration.js`, `src/domain/member/memberDemographics.js`(새 파일), `src/pages/AdminPage.jsx`, `src/components/InfoTip.jsx`, `src/content/legalDocuments.js`, `src/content/legalDocumentsKo.js`, `src/content/legalArchiveIndex.js`, `src/content/legal-archive/2026-12-01-01.json`(새 파일, 이전 버전 보관), `supabase/functions/_shared/memberDemographics.js`(새 파일), `supabase/functions/_shared/legalConsent.js`, `supabase/functions/_shared/memberDataExport.js`, `supabase/functions/complete-member-registration/index.ts`, `supabase/functions/admin-create-member/index.ts`, `supabase/functions/admin-update-member/index.ts`, `supabase/functions/log-redemption/index.ts`, `supabase/migrations/20261206100000_grouped_member_demographics.sql`(새 파일), `tests/groupedDemographics.test.js`(새 파일), `tests/memberRegistration.test.js`, `tests/pendingEmailCleanup.test.js`, `tests/citsV5Item10.test.js`, `tests/gdpr07Leg10.test.js`, `tests/legalConsentVersion.test.js`, `tests/leg15InfoTips.test.js`, `docs/review-log.md`(이 기록)
- **무엇을**:
  - 회원가입: 전공(약 250개 목록) → Faculty(필수: UvA 7개 단과대학 + Interdisciplinary programme / Other UvA programme / Not a UvA student). 국적(195개국) → Region of origin(선택, 9개 지역, 네덜란드는 Europe에 포함). 선택지와 항목 이름은 한·영 모두 영어, 한국어 화면에서는 괄호 안만 "(선택사항)". 출생 연도는 그대로 입력하되 브라우저에서 2000년 기준 4년 구간(예: 2004-2007)으로 바꿔 구간만 전송. 출생 연도 칸 오른쪽 위 `?`를 누르면 안내 말풍선이 위로 열림(`InfoTip`에 `placement="top"` 추가, 기본은 그대로 아래). 학년(Year 1–4) 삭제, 교육 과정(Foundation/Bachelor/Master/Alumni)은 유지. 입력한 연도로 만 16세 미만을 막는 확인은 그대로(기기 안에서만).
  - 서버(`complete-member-registration`, 관리자 함수): 정해진 값만 받음. 이전 양식으로 가입하고 아직 이메일 인증 전인 계정(최대 7일)도 가입 완료됨.
  - DB: `members.faculty`, `region_of_origin`, `birth_year_group` 추가(허용 값 CHECK). 기존 회원의 전공·국적·출생 연도를 새 열로 한 번 변환. 이전 양식 가입은 insert 때 트리거가 변환. 익명화되면 새 열도 비움. 이전 열(`major`, `country_of_origin`, `year_of_birth`, `year_number`)은 아직 남겨 둠(새 양식은 쓰지 않음).
  - 관리자 회원 수정: 단과대학·지역·출생 연도 구간 선택 목록으로 변경, 학년 입력 삭제.
  - 개인정보 처리방침 2026-12-06-01(영·한): 수집 항목과 처리 근거 문장 수정, 2026-12-01-01 보관.
- **왜**: 데이터 최소화(GDPR 제5조 제1항 (c)호). 통계에 필요한 수준으로만 수집.
- **확인 방법**: `npm test`(353개 통과), 바뀐 함수 `deno check`·`deno lint`, 로컬 Postgres 16에서 마이그레이션 실행(변환·트리거·CHECK 확인), 회원가입 화면 한/영 스크린숏(390×844).
- **배포·설정 필요 사항**: 순서대로 ① 백업 ② 마이그레이션 `20261206100000_grouped_member_demographics.sql`(DEV 먼저, 파일 하나 + 원장 행) ③ Edge Functions 배포(`_shared` 변경이라 전체 배포됨) ④ 프런트엔드(`dev` push / merge). 마이그레이션은 아무것도 지우지 않아 ②~④ 사이에도 현재 앱이 동작.
- **영향 범위 / 위험**: 법률 문서 버전이 바뀌어 기존 회원에게 동의 화면이 다시 나옴. 목록에 없는 전공을 직접 입력했던 기존 회원은 단과대학이 비어 있을 수 있음(관리자가 지정). 이전 열 삭제는 변환 확인 후 별도 마이그레이션. 되돌리기: 커밋 revert(새 열은 남아도 무해).

---

## 2026-12-05 — 데스크톱 브라우저는 가로 화면 레이아웃 사용 (DEV 확인용)

- **브랜치 / PR**: `dev`에 커밋 (DEV에서 사용자 확인 후 `main`으로)
- **바꾼 파일**: `src/lib/stableViewport.js`, `tests/stableViewport.test.js`, `docs/review-log.md`(이 기록)
- **무엇을**: 마우스를 쓰는 데스크톱 브라우저 창(설치한 앱이 아니고 터치 화면이 아닌 경우)이 가로가 더 길면, 높이와 상관없이 휴대폰을 가로로 돌렸을 때의 레이아웃을 씁니다. 전에는 데스크톱에서 휴대폰 크기 세로 화면이 가운데 좁게 나왔습니다. `<html>`에 `vp-desktop` 클래스가 붙습니다. 휴대폰, 태블릿 터치 화면, 설치한 앱은 그대로이고, 세로로 긴 데스크톱 창도 세로 화면 그대로입니다.
- **왜**: 사용자 요청. 데스크톱에서도 세로 화면으로 나왔습니다.
- **확인 방법**: `node --test tests/stableViewport.test.js`. 브라우저(1440×900): 공개 화면, 로그인, 회원가입, 법률 문서가 가로 레이아웃으로 화면을 채움. 휴대폰(375×812)은 `vp-portrait` 그대로. 로그인 후 화면(회원·관리자)은 로컬에서 로그인할 수 없어 DEV에서 사용자가 확인.
- **배포·설정 필요 사항**: 없음(화면 코드만).
- **영향 범위 / 위험**: 데스크톱 브라우저의 화면 배치. 되돌리려면 커밋 revert.

---

## 2026-12-05 — 앱을 다시 열거나 새로고침하면 새 버전으로 바뀜

- **브랜치 / PR**: `dev`에 커밋 → `main`에 `dev`를 merge
- **바꾼 파일**: `src/lib/startupUpdate.js`(새로), `src/main.jsx`, `src/lib/appUpdate.js`(주석), `tests/startupUpdate.test.js`(새로), `tests/pwaUpdates.test.js`, `docs/review-log.md`(이 기록)
- **무엇을**:
  - 앱을 시작할 때(다시 열거나 새로고침) 새 버전이 이미 내려받아져 기다리고 있으면, 첫 화면 전에 그 버전으로 바꾸고 한 번 다시 불러옵니다.
  - 시작 직후 15초 안에 새 버전 내려받기가 끝나고, 회원이 아직 화면을 누르거나 입력하지 않았다면 그 버전으로 바로 바꿉니다.
  - 사용 중에 새 버전이 오면 지금처럼 업데이트 카드가 묻고, 다음에 시작할 때 저절로 바뀝니다.
  - 같은 탭에서 30초 안에 두 번 바꾸지 않아 다시 불러오기가 반복되지 않습니다.
- **왜**: 사용자 요청. 전에는(OPS-17) 기다리는 버전이 새로고침으로는 적용되지 않고, 모든 앱 창을 닫거나 업데이트를 눌러야 해서 여러 번 새로고침해야 했습니다. OPS-17의 원칙(사용 중인 회원을 묻지 않고 다시 불러오지 않음)은 그대로 둡니다.
- **확인 방법**: `node --test tests/startupUpdate.test.js tests/pwaUpdates.test.js`. 로컬 빌드(`vite preview`)로 확인: 버전 A 사용 중(한 번 누름) 버전 B 배포 → 카드만 표시, 다시 불러오지 않음 → 새로고침 한 번에 B. 앱을 닫은 동안 C 배포 → 열면 아무것도 누르지 않은 상태에서 C로 바뀜.
- **배포·설정 필요 사항**: 없음(화면 코드만). 이 버전이 처음 깔릴 때만은 예전 방식이 적용되므로 한 번 더 새로고침이 필요할 수 있습니다.
- **영향 범위 / 위험**: 앱 시작 시 버전 전환. 되돌리려면 커밋 revert.

---

## 2026-12-05 — 시트에서 지운 체크인 행은 다시 시도하지 않음

- **브랜치 / PR**: `dev`에 커밋 → `main`에 `dev`를 merge
- **바꾼 파일**: `supabase/functions/_shared/appsScriptPost.ts`, `supabase/functions/_shared/sheetQueue.ts`, `tests/sheetRowDeleted.test.js`(새로), `docs/review-log.md`(이 기록)
- **무엇을**: 관리자가 Google Sheet에서 체크인 행을 지운 뒤 그 방문에 리뷰나 스탬프 사용이 생기면, Apps Script가 "row not found"로 답합니다. 이제 그 업데이트는 재시도 목록(`sheet_queue`)에서 지워지고 다시 보내지 않습니다. 시트에 행을 다시 만들지도 않습니다. 단, 그 체크인 행이 아직 시트에 쓰이기를 기다리는 중(재시도 목록에 있음)이면 지금처럼 계속 재시도합니다.
- **왜**: 전에는 지운 행에 대한 업데이트가 하루 한 번씩 끝없이 재시도되고, 8번 뒤에는 "stuck"으로 집계됐습니다. 사용자는 시트에서 지운 행이 돌아오지 않기를 원합니다(앱은 시트 전체를 다시 맞추지 않고 행마다 한 번씩만 씁니다).
- **확인 방법**: `node --test tests/sheetRowDeleted.test.js`.
- **배포·설정 필요 사항**: merge 후 Edge Function 배포 `./scripts/deploy-functions.ps1 -Project dev`, 그 다음 `-Project production` (공용 파일이 바뀌어 시트에 쓰는 함수들이 다시 배포됩니다). DB·Apps Script 변경 없음.
- **영향 범위 / 위험**: 시트 재시도 처리만. 되돌리려면 커밋 revert 후 함수 재배포.

---

## 2026-12-05 — 만료된 재설정 링크 화면 버튼 위치·크기

- **브랜치 / PR**: `dev`에 커밋 → `main`에 `dev`를 merge
- **바꾼 파일**: `src/pages/ResetPasswordPage.jsx`, `src/index.css`, `tests/resetLinkExpired.test.js`, `docs/review-log.md`(이 기록)
- **무엇을**: 세로 화면에서 만료된 재설정 링크 화면의 "재설정 링크 보내기" 버튼이 로그인 화면의 "로그인" 버튼과 같은 위치·같은 크기(높이 48px, 글자 16px)에 놓입니다. 캡차가 켜져 있으면 로그인 화면처럼 그만큼 아래에 놓입니다. 아이콘과 안내 문구 위치는 그대로입니다. 가로 화면은 바뀌지 않았습니다.
- **왜**: 사용자 요청.
- **확인 방법**: `node --test tests/resetLinkExpired.test.js`. 브라우저(캡차 켬): 390×844에서 두 버튼 모두 top 627 / 높이 48 / 너비 342, 375×667에서 둘 다 top 538.5.
- **배포·설정 필요 사항**: 없음(화면 코드만).
- **영향 범위 / 위험**: 이 화면의 버튼 배치만. 되돌리려면 커밋 revert.

---

## 2026-12-05 — 만료된 재설정 링크 화면 버튼 문구

- **브랜치 / PR**: `dev`에 커밋 → `main`에 `dev`를 merge
- **바꾼 파일**: `src/pages/ResetPasswordPage.jsx`, `tests/resetLinkExpired.test.js`, `docs/review-log.md`(이 기록)
- **무엇을**: 만료된 재설정 링크 화면의 버튼 문구를 "새 링크 전송"에서 "재설정 링크 보내기"로 바꿨습니다. 누르면 전과 같이 비밀번호 재설정 화면으로 갑니다.
- **왜**: 사용자 요청(문구 지정). 비밀번호 재설정 화면의 버튼과 문구를 맞춥니다.
- **확인 방법**: `node --test tests/resetLinkExpired.test.js`.
- **배포·설정 필요 사항**: 없음(화면 코드만).
- **영향 범위 / 위험**: 버튼 문구만. 되돌리려면 커밋 revert.

---

## 2026-12-05 — 알림(toast) 되돌림, 비밀번호 재설정 화면 정리

- **브랜치 / PR**: `dev`에 커밋 → `main`에 `dev`를 merge
- **바꾼 파일**: `src/pages/LoginPage.jsx`, `src/pages/ResetPasswordPage.jsx`, `src/hooks/useLogin.js`, `src/lib/fieldShake.js`, `src/index.css`, `tests/forgotPasswordLayout.test.js`(새로), `tests/loginToastMessages.test.js`(삭제), `tests/passwordFieldErrors.test.js`, `docs/review-log.md`(이 기록)
- **무엇을**:
  - 로그인 흐름과 새 비밀번호 설정 화면의 위쪽 알림(toast)을 모두 되돌려, 메시지가 예전처럼 화면 안에 글로 나옵니다. 비밀번호 오류(칸 아래 빨간 글·테두리·흔들림)는 그대로입니다. 관리자 화면의 기존 알림은 바뀌지 않았습니다.
  - 비밀번호 재설정(비밀번호를 잊으셨나요?) 화면, 세로 화면 기준:
    - 이메일 칸은 로그인 화면 이메일 + 비밀번호 칸 묶음의 가운데에 놓입니다.
    - 재설정 링크 보내기 / 로그인으로 돌아가기는 로그인 / 회원가입 줄과 같은 위치에 놓입니다.
    - 제목과 부제목 위치는 그대로입니다.
  - 재설정 링크 보내기 버튼은 공개 화면의 로그인 버튼과 같은 모양(`py-3.5 text-sm font-semibold`)입니다.
  - 부제목: "가입하신 이메일을 입력하시면 새 비밀번호를 설정할 수 있는 링크를 보내드립니다." (사용자 지정 문구)
  - 링크를 보내면 이메일 칸 테두리가 초록색(파란 선택 테두리와 같은 두께)이 되고, 칸 아래에 기존 성공 문구가 나옵니다.
  - 오류가 나면 테두리가 빨간색이 되고 칸 아래에 오류 문구가 나옵니다.
  - 두 문구 모두 다른 요소를 움직이지 않습니다.
- **왜**: 사용자 요청. 위쪽 알림은 원한 방식이 아니었고, 재설정 화면의 위치가 로그인 화면과 맞지 않았습니다.
- **확인 방법**: `node --test tests/forgotPasswordLayout.test.js tests/passwordFieldErrors.test.js`. 브라우저(390×844, 375×667, 캡차 있음/없음): 재설정 화면의 이메일 칸 가운데 = 로그인 두 칸의 가운데, 버튼·돌아가기 = 로그인·회원가입 위치, 제목 위치는 예전과 같음. 성공·오류 표시 전후 위치 변화 없음. 가로 화면(844×390)도 확인했습니다.
- **배포·설정 필요 사항**: 없음(화면 코드만).
- **영향 범위 / 위험**: 로그인·재설정 화면의 배치와 메시지 표시. 되돌리려면 커밋 revert.

---

## 2026-12-05 — 빨간 오류 테두리를 파란 선택 테두리와 같은 두께로

- **브랜치 / PR**: `dev`에 커밋 → `main`에 `dev`를 merge
- **바꾼 파일**: `src/index.css`, `tests/passwordFieldErrors.test.js`, `docs/review-log.md`(이 기록)
- **무엇을**: 오류가 있는 칸의 빨간 테두리가 선택하지 않았을 때도 파란 선택 테두리와 같은 두께(1px 선 + 2px 링)로 보입니다.
- **왜**: 사용자 요청. 전에는 선택하지 않은 빨간 칸이 1px라 파란 테두리보다 얇았습니다.
- **확인 방법**: `node --test tests/passwordFieldErrors.test.js`. 브라우저(375×812): 선택한 이메일 칸 `1px #2563eb + 2px 링`, 선택하지 않은 빨간 비밀번호 칸 `1px #ef4444 + 2px 링`.
- **배포·설정 필요 사항**: 없음(화면 코드만).
- **영향 범위 / 위험**: 오류 칸 테두리 모양만. 되돌리려면 커밋 revert.

---

## 2026-12-05 — 비밀번호 오류: 칸 아래 한국어 문구, 빨간 테두리, 흔들림

- **브랜치 / PR**: `dev`에 커밋 → `main`에 `dev`를 merge
- **바꾼 파일**: `src/lib/fieldShake.js`(새 파일), `src/index.css`, `src/domain/auth/authRules.js`, `src/hooks/useLogin.js`, `src/pages/LoginPage.jsx`, `src/pages/ResetPasswordPage.jsx`, `src/pages/ChangePasswordPage.jsx`, `src/pages/RegistrationPage.jsx`, `tests/passwordFieldErrors.test.js`, `tests/loginToastMessages.test.js`, `docs/review-log.md`(이 기록)
- **무엇을**:
  1. 로그인: 잘못된 비밀번호는 알림 대신 비밀번호 칸 아래에 "이메일 주소 또는 비밀번호를 다시 확인해 주세요."를 보이고, 칸이 빨갛게 되며 흔들립니다. 다시 입력하면 사라집니다.
  2. 새 비밀번호 설정·설정 → 비밀번호 바꾸기: 비밀번호 불일치는 "비밀번호 확인" 칸만, 현재 비밀번호와 같은 새 비밀번호는 "새 비밀번호" 칸에 같은 방식으로 표시. 설정 화면의 틀린 현재 비밀번호는 "현재 비밀번호" 칸.
  3. 현재 비밀번호와 같은 새 비밀번호에 대한 Supabase 영어 오류를 "새 비밀번호는 현재 비밀번호와 다르게 설정해 주세요."(사용자 승인 문구)로 바꿉니다.
  4. 회원가입: 비밀번호가 다르면 "비밀번호 확인" 칸만 빨갛고, 그 칸을 벗어날 때 한 번 흔들립니다. 세로 화면에서 "비밀번호가 일치하지 않습니다"가 동의 항목에 가려져 안 보이던 문제도 고쳤습니다(문구가 있는 동안 동의 항목을 한 줄 아래로).
  5. 그 밖의 문구는 그대로 위쪽 알림. 흔들림은 기기의 "동작 줄이기" 설정을 따릅니다.
- **왜**: 사용자 요청. 영어로 나오던 오류 문구를 한국어로, 칸 관련 오류는 해당 칸에서 바로 보이게.
- **확인 방법**: `node --test tests/passwordFieldErrors.test.js tests/loginToastMessages.test.js`. 브라우저(375×812): 로그인 오류 응답에서 비밀번호 칸 빨강·흔들림 1회·알림 없음, 입력하면 사라짐; 회원가입에서 확인 칸만 빨강, 입력 중 흔들림 없음, 벗어날 때 1회, 문구 보임(375×667, 가로도 확인). 새 비밀번호 설정·설정 화면은 로그인 세션이 필요해 코드와 테스트로만 확인.
- **배포·설정 필요 사항**: 없음(화면 코드만, Edge Function 배포 불필요).
- **영향 범위 / 위험**: 비밀번호를 입력하는 4개 화면의 오류 표시. 되돌리려면 커밋 revert.

---

## 2026-12-05 — 로그인 화면 안내·오류 문구를 위쪽 알림(토스트)으로

- **브랜치 / PR**: `dev`에 커밋 → `main`에 `dev`를 merge
- **바꾼 파일**: `src/pages/LoginPage.jsx`, `src/hooks/useLogin.js`, `src/pages/ResetPasswordPage.jsx`, `tests/loginToastMessages.test.js`, `docs/review-log.md`(이 기록)
- **무엇을**: 로그인·이메일 코드·인증 메일 재전송·비밀번호 재설정 단계와 "새 비밀번호 설정" 화면의 성공/오류 문구를 화면 안 글자 대신 관리자 탭과 같은 위쪽 알림으로 보여줍니다(위로 밀어 닫기, 약 3초 뒤 자동으로 닫힘). 문구는 그대로입니다. 같은 오류가 다시 나도 알림이 다시 뜹니다.
- **왜**: "비밀번호 재설정 링크를 이메일로 보냈습니다." 같은 문구가 들어갈 때마다 위 요소가 위로 밀려 올라갔습니다.
- **확인 방법**: `node --test tests/loginToastMessages.test.js`. 브라우저(375×812) 비밀번호 재설정 단계에서 전송 실패 시 위쪽 알림, 버튼 위치 변화 없음(439px → 439px), 두 번째 실패에도 알림 다시 표시.
- **배포·설정 필요 사항**: 없음(화면 코드만, Edge Function 배포 불필요).
- **영향 범위 / 위험**: 로그인 흐름 화면의 문구 표시 방식만. 되돌리려면 커밋 revert.

---

## 2026-12-05 — 만료된 비밀번호 재설정 링크: 만료 화면과 새 링크 요청 버튼

- **브랜치 / PR**: `dev`에 커밋 → `main`에 `dev`를 merge
- **바꾼 파일**: `src/pages/ResetPasswordPage.jsx`, `src/hooks/useLogin.js`, `tests/resetLinkExpired.test.js`, `docs/review-log.md`(이 기록)
- **무엇을**: 재설정 링크가 만료·사용됨·잘못됨이면 비밀번호 입력 화면 대신 만료 화면을 보여줍니다. 문구(사용자 승인): 제목 "링크가 만료되었습니다", 안내 "재설정 링크가 만료되었거나 이미 사용되었습니다. 새 링크를 요청해 주세요.", 버튼 "새 링크 전송". 버튼은 로그인 화면의 "비밀번호 재설정" 단계(이메일 + CAPTCHA)를 바로 엽니다. 링크를 확인하는 동안에는 로딩 표시만 보입니다.
- **왜**: 전에는 만료된 링크에서도 입력 화면이 나오고, 비밀번호를 다 입력하고 "비밀번호 변경"을 눌러야 만료를 알 수 있었습니다.
- **확인 방법**: `node --test tests/resetLinkExpired.test.js`. DEV에서 `/reset-password?token_hash=<아무 값>&type=recovery` → Auth가 "만료/잘못됨"으로 거부 → 만료 화면, "새 링크 전송" → 비밀번호 재설정 단계(세로·가로 확인).
- **배포·설정 필요 사항**: 없음(화면 코드만, Edge Function 배포 불필요).
- **영향 범위 / 위험**: 비밀번호 재설정 화면과 로그인 화면 시작 단계만. 회원가입 확인 링크(`/email-confirmed`)는 원래 실패 화면과 재전송이 있어 그대로입니다. 되돌리려면 커밋 revert.

---

## 2026-12-05 — 새 비밀번호 입력칸을 처음 누를 때 가로 화면으로 바뀌던 문제

- **브랜치 / PR**: `dev`에 커밋 → `main`에 `dev`를 merge
- **바꾼 파일**: `src/lib/stableViewport.js`, `tests/stableViewport.test.js`, `docs/review-log.md`(이 기록)
- **무엇을**: 화면 크기를 `window.innerWidth/innerHeight` 대신 `document.documentElement.clientWidth/clientHeight`(레이아웃 뷰포트)로 잽니다.
- **왜**: 입력칸 글자가 16px보다 작으면 iPhone Safari가 처음 누를 때 화면을 확대합니다. 확대되면 `innerWidth`가 줄어, 12-01의 "키보드는 무시" 확인이 이를 실제 크기 변경으로 보고 세로 화면을 가로 레이아웃으로 바꿨습니다. 이미 확대된 상태라 두 번째부터는 생기지 않았습니다. 확대 중 레이아웃이 바뀌어 화면이 끊겨 보였습니다. `clientWidth/clientHeight`는 확대에 따라 바뀌지 않습니다.
- **확인 방법**: `node --test tests/stableViewport.test.js`. 브라우저 375×812에서 입력칸 포커스 후 `vp-portrait` 유지, 812×375로 돌리면 `vp-landscape` 확인. 실제 확인은 iPhone에서 비밀번호 재설정 링크 → 입력칸 첫 터치.
- **배포·설정 필요 사항**: 없음(화면 코드만, Edge Function 배포 불필요).
- **영향 범위 / 위험**: 세로/가로 판단을 쓰는 모든 화면. 실제 회전과 키보드 처리 방식은 그대로입니다. 되돌리려면 커밋 revert.

---

## 2026-12-05 — 보안 검토(2026-12-04) 남은 항목: 비밀번호 변경 확인, 이메일 링크 페이지, 종료 매장 리뷰

- **브랜치 / PR**: `dev`에 커밋 → `main`에 `dev`를 merge
- **바꾼 파일**: `supabase/migrations/20261205120000_reviews_block_archived_store.sql`, `supabase/migrations/20261205130000_password_change_guard.sql`, `supabase/functions/allow-password-change/`(새 함수), `supabase/config.toml`, `src/api/authRepository.js`, `src/lib/supabase.js`, `src/lib/emailLinkSupabase.js`(새 파일), `src/pages/EmailConfirmedPage.jsx`, `docs/security-setup-sec59-sec64-sec65.md`, 테스트 3개(`tests/passwordChangeGuard`, `emailConfirmedSeparateClient`, `reviewsArchivedStore`), `docs/review-log.md`(이 기록)
- **무엇을**:
  1. 비밀번호 변경은 이메일 확인을 거친 세션만 가능합니다(U1-password-only-session-password-change-lockout). Supabase Auth가 비밀번호를 바꿀 때 `auth.users` 트리거가 1회용 허가(`password_change_grants`, 2분)를 확인하고 지웁니다. 허가는 새 함수 `allow-password-change`가 (a) 이메일 코드로 로그인한 현재 기기 세션(설정 화면) 또는 (b) 지난 1시간 안에 요청한 비밀번호 재설정 링크 세션(재설정 화면)에만 줍니다. 비밀번호만으로 만든 세션은 허가를 받을 수 없습니다. 앱의 두 비밀번호 변경 경로가 바꾸기 직전에 허가를 받습니다. 실패 시 문구는 기존 문구를 그대로 씁니다.
  2. `/email-confirmed`는 별도 클라이언트(메모리 전용, 저장 키 `uvain-email-link-auth`)로 링크의 세션을 읽습니다. 앱의 기본 클라이언트는 이제 URL에서 세션을 읽지 않아, 링크를 열어도 저장된 로그인이 바뀌거나 로그아웃되지 않습니다(U3). 같은 브라우저에서 이메일 변경을 확인할 때 로그아웃되던 부작용도 없어집니다.
  3. 리뷰 트리거가 종료(보관)된 매장의 새 리뷰를 거부합니다. 연결된 장소가 모두 보관된 경우만 해당합니다(C-review-archived-partner-server-gap).
  4. 로그인 코드 요청 주소로 가입 여부를 알 수 있는 점은 수용한 위험으로 기록했습니다. 호스팅 Supabase에서 끌 수 없고, CAPTCHA가 DEV·운영 모두 켜져 있습니다(`docs/security-setup-sec59-sec64-sec65.md`).
- **왜**: 2026-12-04 보안 검토 결과의 남은 항목.
- **확인 방법**: `node --test tests/passwordChangeGuard.test.js tests/emailConfirmedSeparateClient.test.js tests/reviewsArchivedStore.test.js`. 두 마이그레이션은 DEV에서 되돌리는 트랜잭션으로 검사함: 허가 없음·만료·재사용 시 비밀번호 변경 거부, 유효한 허가는 1회 허용 후 삭제, 비밀번호 외 변경은 영향 없음; 보관 매장 리뷰 거부, 열린 매장은 이 규칙에 막히지 않음. DEV 배포 후 직접 확인: 설정 → 비밀번호 바꾸기, 비밀번호 재설정 메일 링크, 회원가입 확인 링크.
- **배포·설정 필요 사항**: 마이그레이션 2개를 DEV → 운영 순서로, 파일 하나와 ledger 한 줄씩. **마이그레이션과 함수 배포를 함께** 내야 합니다(트리거만 먼저 들어가면 비밀번호 변경이 실패). `config.toml`이 바뀌어 배포 스크립트는 모든 함수를 배포합니다: `./scripts/deploy-functions.ps1 -Project dev|production`. Supabase 대시보드에서 회원 비밀번호를 직접 바꿀 때는 먼저 `password_change_grants`에 허가 한 줄을 넣어야 합니다(마이그레이션 주석 참고).
- **영향 범위 / 위험**: 회원 화면 변화 없음. 되돌리려면 커밋 revert, `DROP TRIGGER guard_password_change ON auth.users`, 리뷰 함수는 `20261113` 본문으로 다시 적용.

---

## 2026-12-05 — 보안 검토(2026-12-04) 후속 수정 묶음

- **브랜치 / PR**: `dev`에 커밋 → `main`에 `dev`를 merge
- **바꾼 파일**: `supabase/functions/complete-login/index.ts`, `supabase/functions/log-redemption/index.ts`, `supabase/functions/sync-to-sheets/index.ts`, `supabase/migrations/20261205100000_reviews_server_created_at.sql`, `supabase/migrations/20261205110000_stamp_daily_store_limit_lock.sql`, `src/pages/ScanPage.jsx`, `package.json`, `package-lock.json`, 테스트 5개(`tests/completeLoginEmailOtpOnly`, `reviewsServerCreatedAt`, `stampDailyStoreLimitLock`, `syncToSheetsRateLimit`, `scanLinkConfirm`), `docs/review-log.md`(이 기록)
- **무엇을**:
  1. `complete-login`: 전화번호나 바꾸는 중인 전화번호가 있는 계정은 로그인 마지막 단계를 거부합니다. 앱은 이메일 코드만 쓰므로, 전화 OTP 세션이 이메일 코드 단계로 인정되지 않게 합니다(U1-complete-login-accepts-any-otp-amr).
  2. `reviews.created_at`을 서버가 정합니다. 노트·댓글에 쓰는 SEC-28 트리거를 `reviews`에도 붙였습니다(U4-reviews-client-created-at).
  3. 스탬프도 하루 3곳 한도를 지킵니다. 여러 매장을 동시에 찍어도 4번째 매장에는 스탬프가 남지 않습니다. 스탬프 함수가 `claim_redemption_window`와 같은 회원·날짜 잠금을 잡고 오늘 쓴 다른 매장(체크인 또는 스탬프)을 셉니다. 기존 순서(스탬프 → 체크인 기록)와 12-03 "오늘 이미 방문" 확인은 그대로입니다(U2-daily-limit-race-stamp-before-claim).
  4. `sync-to-sheets`: 회원당 1시간 20회 제한. 넘으면 "요청이 많습니다. 잠시 후 다시 시도해 주세요."(429). 제한 기능 자체가 안 되면 리뷰가 시트에 가도록 그대로 진행합니다(C-sync-to-sheets-unthrottled-apps-script-fanout).
  5. `dompurify` 3.4.17 → 3.5.1(공개 권고 범위 ≤3.4.18).
  6. `ScanPage`: 링크 확인 단계를 effect 대신 첫 화면 상태로 정함. 동작은 같고, 직전 push에서 생긴 lint 경고 1개(CI 한도 35 초과로 `build` 실패)를 없앱니다.
- **왜**: 2026-12-04 보안 검토 결과.
- **확인 방법**: `node --test tests/completeLoginEmailOtpOnly.test.js tests/reviewsServerCreatedAt.test.js tests/stampDailyStoreLimitLock.test.js tests/syncToSheetsRateLimit.test.js tests/scanLinkConfirm.test.js`. 두 마이그레이션은 DEV에서 되돌리는 트랜잭션으로 검사함: 다른 매장 3곳 뒤 4번째 스탬프 거부, 같은 매장 재방문은 "이미 방문", `created_at`=2099 입력 시 현재 시각 저장.
- **배포·설정 필요 사항**: 마이그레이션 2개를 DEV → 운영 순서로, 파일 하나와 ledger 한 줄씩. merge 후 Edge Function 배포(`complete-login`, `log-redemption`, `sync-to-sheets`): `./scripts/deploy-functions.ps1 -Project dev|production`. 3번은 마이그레이션과 `log-redemption`을 함께 내야 한도 초과가 올바른 안내로 보입니다(마이그레이션만 먼저면 "스탬프 기록을 처리하지 못했습니다").
- **영향 범위 / 위험**: 일반 회원 흐름 변화 없음. 운영·DEV 모두 전화번호가 있는 계정 0개 확인(2026-12-05). 되돌리려면 커밋 revert, 스탬프 함수는 `20261203100000` 본문으로 다시 적용, 트리거는 `DROP TRIGGER a_force_server_created_at ON public.reviews`.

---

## 2026-12-05 — 링크로 열린 체크인은 Check-IN 버튼을 눌러야 기록

- **브랜치 / PR**: `dev`에 커밋 → `main`에 `dev`를 merge
- **바꾼 파일**: `src/pages/ScanPage.jsx`, `tests/scanLinkConfirm.test.js`, `docs/review-log.md`(이 기록)
- **무엇을**: `/scan?t=…` 주소로 들어온 체크인(휴대폰 기본 카메라로 매장 QR을 찍은 경우, 또는 누군가 보낸 링크)은 바로 기록하지 않고, 같은 화면에 `Check-IN` 버튼 하나만 보여 회원이 눌렀을 때 기록합니다. 앱 안의 QR 스캐너로 찍은 체크인은 지금처럼 바로 기록됩니다. 로그인하지 않은 상태로 링크를 열면 지금처럼 로그인 화면으로 갑니다.
- **왜**: 보안 검토(2026-12-04, U5-scan-link-auto-checkin). 링크 주소만으로는 매장에서 찍은 것인지 남이 보낸 링크인지 구분할 수 없어, 로그인된 회원이 링크를 열기만 해도 가지 않은 매장에 체크인이 기록될 수 있었습니다(하루 3곳 한도 소모, 실제 방문 때 "Already Checked-IN").
- **확인 방법**: `node --test tests/scanLinkConfirm.test.js`. DEV에서 로그인한 상태로 휴대폰 카메라로 매장 QR을 찍으면 버튼이 보이고, 누르기 전에는 체크인이 기록되지 않는지 확인.
- **배포·설정 필요 사항**: 없음(화면만).
- **영향 범위 / 위험**: 카메라 앱으로 찍는 로그인 회원은 한 번 더 누름. 되돌리려면 이 커밋을 revert.

---

## 2026-12-03 — 신고 결과 메일의 이의 제기 문구 정리 (LEG-14)

- **브랜치 / PR**: `dev`에 커밋 → `main`에 `dev`를 merge
- **바꾼 파일**: `src/domain/reportNotice.js`, `tests/citsV5Item10.test.js`, `docs/review-log.md`(이 기록)
- **무엇을**: 이의 제기 문단에서 "EU 디지털서비스법(DSA)에 따른 인증된 분쟁조정기구" 안내를 빼고, 재검토 요청과 법원 구제만 남겼습니다. 한국어: "이 결정에 동의하지 않으시면 6개월 안에 uvaksa16@gmail.com 으로 재검토를 요청하실 수 있으며, 법원에 구제를 청구하실 수도 있습니다." 영어도 같은 뜻.
- **왜**: 운영자 결정. 법원 밖 분쟁조정(DSA 제21조)은 3절 의무로, 제19조에 따라 소기업·초소기업에는 적용되지 않는다고 판단. CITS 5차 LEG-14가 명시한 구제수단(내부 재검토, 법원)은 그대로 유지.
- **확인 방법**: `node --test tests/citsV5Item10.test.js`.
- **배포·설정 필요 사항**: 없음(화면만).
- **영향 범위 / 위험**: 관리자 화면의 메일 초안 문구.

---

## 2026-12-03 — 배포 직후 페이지 파일 오류 복구: "한 번 새로고침함" 표시는 1분만 유효

- **브랜치 / PR**: `dev`에 커밋 → `main`에 `dev`를 merge
- **바꾼 파일**: `src/lib/staleVersionRecovery.js`, `tests/staleVersionRecovery.test.js`, `docs/review-log.md`(이 기록)
- **무엇을**: 새 배포로 옛 페이지 파일이 사라졌을 때 최신 버전으로 한 번 새로고침하는 복구에서, "이미 한 번 새로고침함" 표시를 시각으로 저장하고 1분 동안만 유효하게 했습니다. 예전에는 탭을 닫을 때까지 남아, 몇 시간 뒤 다른 배포 때 새로고침 없이 바로 오류 화면이 뜰 수 있었습니다. 1분 안에 다시 실패하면 지금처럼 오류 화면(무한 새로고침 방지).
- **왜**: Sentry OWZEHIMFORUVA-5 (DEV, Safari, 연속 배포 중 관리자 페이지 열기, 1회).
- **확인 방법**: `node --test tests/staleVersionRecovery.test.js`.
- **배포·설정 필요 사항**: 없음(화면만).
- **영향 범위 / 위험**: 없음.

---

## 2026-12-03 — 스탬프는 매장마다 하루 한 번 (재스캔 시 추가 적립 버그), 스캔 성공 아이콘

- **브랜치 / PR**: `dev`에 커밋 → `main`에 `dev`를 merge
- **바꾼 파일**: `supabase/migrations/20261203100000_one_stamp_per_store_per_day.sql`(새 파일), `src/pages/ScanPage.jsx`, `tests/oneStampPerDay.test.js`(새 파일), `docs/review-log.md`(이 기록)
- **무엇을**:
  - `record_member_stamp_visit`: 오늘 같은 매장에서 이미 체크인한 기록이 있으면(그때 스탬프가 없었더라도) 스탬프를 추가하지 않습니다. 기존의 "오늘 체크인 스탬프가 있으면 추가 안 함"은 그대로. 대기 중인 리워드를 두 번째 스캔에서 사용하는 것은 계속 가능합니다. 관리자가 직접 넣는 스탬프는 이 제한과 별개.
  - 스캔 성공 화면의 체크 표시(글자 ✓)를 Phosphor `Check` 아이콘으로.
- **왜**: 운영에서 확인된 버그(2026-12-03): 리워드가 대기 중일 때 체크인(스탬프 없음, 정상) → 리워드 사용 → 같은 날 다시 스캔하자 스탬프가 하나 더 생김. 하루 체크인 "스탬프"만 보고 "체크인"은 보지 않았기 때문. 아이콘은 운영자 요청.
- **확인 방법**: `node --test tests/oneStampPerDay.test.js`. DEV: 같은 매장에서 하루 두 번 스캔 → 두 번째는 스탬프 없음.
- **배포·설정 필요 사항**: migration을 DEV → 운영 순서로(단일 파일 + 같은 버전 기록 행). Edge Function 배포 불필요(DB 함수만 변경).
- **영향 범위 / 위험**: 같은 날 같은 매장 재방문 시 스탬프 없음(의도). 되돌리려면 이전 함수 정의(20261024214914)로 다시 적용.

---

## 2026-12-03 — 리워드 사용 확인 팝업 아이콘: 🎁 → 주황 Gift 아이콘

- **브랜치 / PR**: `dev`에 커밋 → `main`에 `dev`를 merge
- **바꾼 파일**: `src/components/feedback/FeedbackProvider.jsx`, `docs/review-log.md`(이 기록)
- **무엇을**: "Apply this reward?" 확인 창의 이모지 🎁를 Phosphor `Gift`(fill, 주황, 36px)로 바꿨습니다. 같은 `gift` 아이콘을 쓰는 다른 확인 창도 함께 바뀝니다(현재는 이 창뿐).
- **왜**: 운영자 요청(기기마다 다르게 보이는 이모지 대신 앱 아이콘으로 통일).
- **확인 방법**: 스캔 화면에서 리워드 사용 버튼 → 확인 창.
- **배포·설정 필요 사항**: 없음(화면만).
- **영향 범위 / 위험**: 없음.

---

## 2026-12-03 — 예전 매장 ID QR로는 체크인할 수 없음 (SEC-69)

- **브랜치 / PR**: `dev`에 커밋 → `main`에 `dev`를 merge
- **바꾼 파일**: `supabase/functions/log-redemption/index.ts`, `supabase/functions/_shared/checkinToken.js`, `tests/checkinQrTokens.test.js`, `docs/review-log.md`(이 기록)
- **무엇을**: 체크인은 매장별 무작위 토큰 QR로만 됩니다. 매장 ID만 든 예전 QR은 설정값이나 새 QR 사용 여부와 상관없이 항상 거절하고 "이 매장의 QR이 새로 바뀌었어요. 매장에 있는 새 QR을 스캔해 주세요."(기존 문구)를 보여줍니다. 전환 기간용 설정 `CHECKIN_ALLOW_STORE_ID_QR`과 `legacyStoreIdAllowed`는 없앴습니다.
- **왜**: CITS 5차 SEC-69. 정식 출시 전이라 전환 기간이 필요 없고, 매장에 새 QR을 붙였습니다(2026-12-03 새 QR 체크인 확인). 토큰을 재발급해도 예전 방식이 다시 열리지 않습니다.
- **확인 방법**: `node --test tests/checkinQrTokens.test.js`. 예전 QR 스캔 → 거절, 새 QR 스캔 → 체크인.
- **배포·설정 필요 사항**: Edge Function 배포(공통 코드 변경, DEV → 운영). Supabase Edge Function 비밀값에 `CHECKIN_ALLOW_STORE_ID_QR`이 있으면 지워도 됨(더 이상 읽지 않음).
- **영향 범위 / 위험**: 새 QR이 붙지 않은 매장은 체크인이 안 됩니다. 남은 위험(QR 사진 공유, SEC-04)은 하루 3곳 제한·관리자 점검으로 줄이고, 회전형 QR은 출시 후 과제.

---

## 2026-12-03 — 제목과 ? 사이 간격 조정

- **브랜치 / PR**: `dev`에 커밋 → `main`에 `dev`를 merge
- **바꾼 파일**: `src/components/InfoTip.jsx`, `tests/leg15InfoTips.test.js`, `docs/review-log.md`(이 기록)
- **무엇을**: 제목과 ? 아이콘 사이 보이는 간격을 약 2.5px에서 약 3.75px로(1.5배).
- **왜**: 운영자 요청.
- **확인 방법**: DEV 매장 카드의 세 제목.
- **배포·설정 필요 사항**: 없음(화면만).
- **영향 범위 / 위험**: 없음.

---

## 2026-12-03 — ? 아이콘을 제목에 붙이고 말풍선을 리뷰 박스 안에 둠

- **브랜치 / PR**: `dev`에 커밋 → `main`에 `dev`를 merge
- **바꾼 파일**: `src/components/InfoTip.jsx`, `src/components/SpotCard.jsx`, `src/components/GoodToKnowNotesPanel.jsx`, `tests/leg15InfoTips.test.js`, `docs/review-log.md`(이 기록)
- **무엇을**: 제목과 ? 사이 간격을 없애 "제목 (?)"처럼 바로 붙였습니다(누르는 영역 24px는 그대로). 말풍선은 리뷰 박스(`data-info-tip-bounds`)의 좌우 끝선을 넘지 않게 위치와 폭을 맞추고, 꼬리는 말풍선 안에 머뭅니다.
- **왜**: 운영자 요청(말풍선이 화면 가장자리에 너무 붙음).
- **확인 방법**: `node --test tests/leg15InfoTips.test.js`. DEV 매장 카드에서 ? 누르기.
- **배포·설정 필요 사항**: 없음(화면만).
- **영향 범위 / 위험**: 없음.

---

## 2026-12-03 — 리뷰 수집 방식 안내: 제목 옆 ? 말풍선 (LEG-15)

- **브랜치 / PR**: `dev`에 커밋 → `main`에 `dev`를 merge
- **바꾼 파일**: `src/components/InfoTip.jsx`(새 파일), `src/components/SpotCard.jsx`, `src/components/GoodToKnowNotesPanel.jsx`, `tests/leg15InfoTips.test.js`(새 파일), `docs/review-log.md`(이 기록)
- **무엇을**: "멤버 평가", "우슐랭", "가본 사람 한마디" 제목 옆에 작은 물음표 아이콘을 두고, 누르면 말풍선으로 안내합니다(운영자가 정한 문구).
  - 멤버 평가: "실제로 매장 방문을 완료한 방문자의 후기만 모아볼 수 있어요."
  - 우슐랭: "UvA-IN 운영진이 직접 매긴 평가예요."
  - 가본 사람 한마디: "방문자들이 남긴 한마디예요. (방문 확인 배지 아이콘) 배지가 있는 글은 방문이 확인된 후기예요."
  누르면 열리고, 다시 누르거나 바깥을 누르거나 Esc·스크롤 시 닫힙니다. 화면 낭독기용 이름("… 안내"), 24px 터치 영역.
- **왜**: CITS 5차 LEG-15(리뷰를 어떻게 모았는지 표시, 네덜란드 민법 6:193d). 리뷰 옆에서 한 번 눌러 볼 수 있는 안내로 충족.
- **확인 방법**: `node --test tests/leg15InfoTips.test.js`. DEV에서 매장 카드의 세 제목 옆 ? 누르기.
- **배포·설정 필요 사항**: 없음(화면만).
- **영향 범위 / 위험**: 제목 줄에 아이콘 하나씩 추가.

---

## 2026-12-03 — 약관 동의 화면: 인터넷이 다시 연결되면 자동으로 다시 불러옴

- **브랜치 / PR**: `dev`에 커밋 → `main`에 `dev`를 merge
- **바꾼 파일**: `src/pages/LegalConsentPage.jsx`, `src/lib/appUpdate.js`, `tests/legalVersionUpdate.test.js`, `docs/review-log.md`(이 기록)
- **무엇을**: 최신 버전 불러오기에 실패한 상태에서 인터넷이 다시 연결되면(`online` 이벤트) 자동으로 다시 시도합니다. 앱의 오프라인 화면과 같은 방식입니다. 무한 새로고침 방지 기록은 실제로 새로고침할 때만 남겨, 연결이 없어 실패한 경우에는 곧바로 다시 시도할 수 있습니다.
- **왜**: 운영자 요청(실패 시 다시 시도 버튼을 없앤 대신).
- **확인 방법**: `node --test tests/legalVersionUpdate.test.js`.
- **배포·설정 필요 사항**: 없음(화면만).
- **영향 범위 / 위험**: 동의 화면에만 해당.

---

## 2026-12-03 — 약관 동의 화면의 업데이트 안내 문구 정리

- **브랜치 / PR**: `dev`에 커밋 → `main`에 `dev`를 merge
- **바꾼 파일**: `src/pages/LegalConsentPage.jsx`, `docs/review-log.md`(이 기록)
- **무엇을**: 최신 버전을 자동으로 불러오는 동안의 안내 문구("약관이 새로 바뀌었어요…", "불러오는 중이에요…")와 "다시 불러오기" 버튼을 뺐습니다. 불러오지 못했을 때만 "약관 정보를 불러올 수 없어요. 인터넷 연결을 확인해 주세요." (영문: "We couldn't load the policy information. Please check your internet connection.")를 표시합니다. 자동으로 최신 버전을 불러오는 동작은 그대로입니다.
- **왜**: 운영자 결정.
- **확인 방법**: `node --test tests/legalVersionUpdate.test.js`.
- **배포·설정 필요 사항**: 없음(화면만).
- **영향 범위 / 위험**: 불러오기에 실패하면 화면에서 다시 시도할 버튼이 없으므로, 회원은 앱을 다시 열어야 합니다.

---

## 2026-12-03 — 매장 카드·한마디의 리뷰 수집 방식 문구 제거

- **브랜치 / PR**: `dev`에 커밋 → `main`에 `dev`를 merge
- **바꾼 파일**: `src/components/SpotCard.jsx`, `src/components/GoodToKnowNotesPanel.jsx`, `tests/citsV5Item10.test.js`, `docs/review-log.md`(이 기록)
- **무엇을**: 2026-12-01에 넣은 "QR Check-IN으로 방문이 확인된 회원의 평가만 반영합니다"(멤버 평가)와 "배지가 있는 한마디만 QR 방문 확인"(가본 사람 한마디)을 뺐습니다. 한마디 제목 아래는 "Latest 10"만 표시합니다.
- **왜**: 운영자 결정(화면에 넣을 문구가 아님).
- **확인 방법**: 매장 카드의 멤버 평가, 가본 사람 한마디 영역.
- **배포·설정 필요 사항**: 없음(화면만).
- **영향 범위 / 위험**: CITS 5차 LEG-15(리뷰 수집 방식 표시)는 다시 미해결이 됩니다. 다른 방식(예: 처리방침이나 별도 안내)으로 다룰지는 운영자가 결정.

---

## 2026-12-03 — 의존성 보안 업데이트 (npm audit, ws)

- **브랜치 / PR**: `dev`에 커밋 → `main`에 `dev`를 merge
- **바꾼 파일**: `package-lock.json`, `docs/review-log.md`(이 기록)
- **무엇을**: `npm audit fix`(호환 범위 안 업데이트만). `ws` 8.22.0 → 8.23.1, `terser` 5.46.2 → 5.51.4. `package.json`은 그대로.
- **왜**: 새로 공개된 `ws` high 권고로 CI의 `npm audit --audit-level=high`가 실패해 PR이 막혔습니다.
- **확인 방법**: `npm audit --audit-level=high` 통과. 남은 6건은 moderate(빌드 도구 경로)로, 고치려면 `vite-plugin-pwa`를 낮춰야 해서 보류.
- **배포·설정 필요 사항**: 없음.
- **영향 범위 / 위험**: 빌드 도구·개발 의존성. 앱 동작 변화 없음.

---

## 2026-12-03 — 약관이 바뀌면 동의 화면이 최신 앱 버전을 스스로 불러옴

- **브랜치 / PR**: `dev`에 커밋 → `main`에 `dev`를 merge
- **바꾼 파일**: `src/pages/LegalConsentPage.jsx`, `src/lib/appUpdate.js`, `src/main.jsx`, `src/domain/legalVersionUpdate.js`(새 파일), `tests/legalVersionUpdate.test.js`(새 파일), `docs/review-log.md`(이 기록)
- **무엇을**: 서버가 요구하는 약관 버전이 앱에 든 버전보다 새로우면, 동의 화면이 열리자마자(또는 동의 버튼이 버전 불일치로 거절되면) 최신 앱 버전을 받아 바로 전환합니다. "앱을 완전히 닫았다가 다시 열라"는 안내는 없앴습니다. 같은 버전 때문에 2분 안에 다시 불러오지는 않아(배포 도중 무한 새로고침 방지), 그때는 "최신 버전 다시 불러오기" 버튼을 보여줍니다.
- **왜**: 2026-12-01-01 배포 뒤, 이미 열려 있던 앱이 예전 약관으로 동의를 보내 서버가 거절했습니다. 새 버전은 앱 창이 모두 닫혀야 적용되는데 휴대폰에서는 완전히 닫는 것을 여러 번 해야 했습니다.
- **확인 방법**: `node --test tests/legalVersionUpdate.test.js`. 다음 약관 개정 때 열려 있던 앱에서 동의 화면이 "최신 버전을 불러오는 중"을 보이고 새로고침되는지.
- **배포·설정 필요 사항**: 화면만(Vercel 자동). Edge Function 배포 불필요.
- **영향 범위 / 위험**: 동의 화면에서만 자동 새로고침(그 화면에는 잃을 작업이 없음). 다른 화면의 업데이트 방식(OPS-17, 회원이 누를 때만)은 그대로.

---

## 2026-12-01 — 규제 문서 묶음 (CITS 5차 출시 전 10번): 처리방침·약관 2026-12-01-01

- **브랜치 / PR**: `dev`에 커밋 → `main`에 `dev`를 merge
- **바꾼 파일**: `src/content/legalDocuments.js`, `src/content/legalDocumentsKo.js`, `src/content/legal-archive/2026-11-13-02.json`(새 파일, 이전 버전 보관), `src/content/legalArchiveIndex.js`, `supabase/functions/_shared/legalConsent.js`, `src/domain/reportNotice.js`(새 파일), `src/pages/AdminPage.jsx`, `src/components/SpotCard.jsx`, `src/components/GoodToKnowNotesPanel.jsx`, `src/components/admin/CheckinReviewTab.jsx`, `src/lib/errorMonitoring.js`, `supabase/functions/_shared/checkinSheetSync.ts`, `supabase/functions/_shared/checkinSheetPayload.js`, `supabase/functions/_shared/memberDataExport.js`, `supabase/functions/privacy-retention-sync/index.ts`, `supabase/migrations/20261201100000_gdpr27_checkin_review_retention.sql`(새 파일), `tests/citsV5Item10.test.js`(새 파일), `tests/legalConsentVersion.test.js`, `docs/review-log.md`(이 기록)
- **무엇을**:
  - 처리방침: 체크인 하루 3곳 제한과 부정 사용 점검 고지(GDPR-27), 정당한 이익 처리에 대한 이의제기권 별도 문단, 업체별 EEA 밖 이전 근거, 지도 '내 위치'는 기기 안에서만 사용, 기기 저장 항목 보완(GDPR-30), Master 시트 식별자를 "계정 ID(무작위 코드)"로 정정(GDPR-28). 약관 7조에 하루 3곳 제한. 버전 2026-12-01-01, 이전 버전 2026-11-13-02는 보관 목록에 추가. 회원은 다음 접속 때 새 문서를 확인·동의합니다.
  - 신고 결과 메일(LEG-14): 처리 내용·범위, 근거(신고 사유별 가이드라인 조항 또는 불법 콘텐츠), 판단한 사실(관리자 입력 전에는 발송 불가), 자동화 미사용, 이의 제기(6개월 내 재검토, 분쟁조정기구, 법원)를 한국어·영어로.
  - 매장 카드에 리뷰 수집 방식 표시, 한마디는 배지 있는 것만 QR 방문 확인(LEG-15).
  - Sentry: 오류가 없을 때 보내던 세션 신호와 클라이언트 보고를 끔(GDPR-31).
  - 시트 전송 코드가 쓰지 않는 회원 이름·학번 등을 읽지 않음(GDPR-28).
  - 체크인 점검에서 "같은 매장 15일 이상" 기준 제거, 점검 완료 표시 90일 후 자동 삭제, 내 데이터 내려받기에 포함(GDPR-27).
- **왜**: CITS 5차 보고서 출시 전 할 일 10번(GDPR-27, GDPR-28, GDPR-30, GDPR-31, LEG-14, LEG-15).
- **확인 방법**: `node --test tests/citsV5Item10.test.js`. 관리자 화면 → 신고 → 결과 메일 초안.
- **배포·설정 필요 사항**: migration `20261201100000`을 DEV → 운영 순서로(단일 파일 + 같은 버전의 기록 행). Edge Function 배포(공통 코드 변경): DEV → 운영. 처리 활동 기록·DPIA 메모는 저장소 밖 내부 문서.
- **영향 범위 / 위험**: 모든 회원이 다음 접속 때 새 약관·처리방침에 다시 동의해야 합니다(출시 전). 관리자 체크인 점검 목록에서 "같은 매장 15일 이상" 표시가 사라집니다.

---

## 2026-12-01 — 운영 반영 확인 기록 (보고서 5차 3장 목록)

- **브랜치 / PR**: `dev`에 커밋 → `main`에 `dev`를 merge
- **바꾼 파일**: `supabase/baselines/production-main-20261201.md`(새 파일), `docs/review-log.md`(이 기록)
- **무엇을**: 운영 DB를 읽기 전용으로 조회해 migration 기록, 테이블 정리 결과, Storage 버킷·정책, 시트 연동 설정, Edge Function 버전·`verify_jwt`, 운영 화면의 SEC-59 설정을 확인하고 기준 문서로 남겼습니다. 저장소 밖(구글 Apps Script 트리거, Sentry, GitHub 비밀값)에서만 볼 수 있는 항목은 확인 방법을 적었습니다.
- **왜**: CITS 5차 보고서 출시 전 할 일 10번(운영 반영 확인).
- **확인 방법**: 기준 문서의 각 표.
- **배포·설정 필요 사항**: 없음. 문서만 추가.
- **영향 범위 / 위험**: 없음.

---

## 2026-12-01 — Master 시트를 새 파일로 옮기는 절차와 복사본 보호 (GDPR-26)

- **브랜치 / PR**: `dev`에 커밋 → `main`에 `dev`를 merge
- **바꾼 파일**: `scripts/apps-script/master-sheet.gs`(v12.1), `scripts/apps-script/README.md`(옮기는 절차), `tests/func16MasterSheetLock.test.js`, `docs/review-log.md`(이 기록)
- **무엇을**: 새 스크립트 프로젝트(시트 복사본에 딸린 스크립트)에는 레이아웃 기록(`MASTER_LAYOUT`)이 없어서, 첫 요청 때 이미 v11인 시트를 예전 47열 시트로 보고 다시 옮기며 열을 뒤섞을 수 있었습니다. 이제 34열 뒤 헤더가 비어 있고 데이터가 있으면 v11로 보고 기록만 남깁니다. README에 시트를 새 파일로 옮기는 10단계 절차를 적었습니다.
- **왜**: CITS 5차 보고서 GDPR-26. 원본 시트의 버전 기록에 예전 신원 정보가 남아 있으므로 복사본으로 옮기고 원본을 지웁니다.
- **확인 방법**: `node --test tests/func16MasterSheetLock.test.js` — "copied v11 sheet" 테스트는 v12에서는 실패, v12.1에서 통과.
- **배포·설정 필요 사항**: 절차는 `scripts/apps-script/README.md` "Moving the Master sheet to a new file". 운영 `partnership_private.master_apps_script_url` 갱신 필요. Edge Function 배포 불필요.
- **영향 범위 / 위험**: 기존 시트에서는 동작 변화 없음(이미 `MASTER_LAYOUT`이 있음).

---

## 2026-12-01 — Master 시트 동시 기록 잠금 (FUNC-16)

- **브랜치 / PR**: `dev`에 커밋 → `main`에 `dev`를 merge
- **바꾼 파일**: `scripts/apps-script/master-sheet.gs`(v12), `scripts/apps-script/README.md`, `supabase/functions/_shared/sheetQueue.ts`, `supabase/functions/_shared/checkinSheetSync.ts`, `supabase/functions/_shared/reviewSheetSync.ts`, `supabase/functions/_shared/rewardClaimSheetSync.ts`, `tests/func16MasterSheetLock.test.js`(새 파일), `docs/review-log.md`(이 기록)
- **무엇을**:
  - Master 스크립트의 모든 요청(`doPost`), 매일 보존 정리, 레이아웃 이동을 하나의 스크립트 잠금(`LockService`) 안에서 실행합니다. 레이아웃 이동 함수가 잠금을 따로 잡고 풀던 부분은 없앴습니다(요청 도중 잠금이 풀리지 않도록). 30초 안에 잠금을 못 얻으면 `success:false`로 답해 앱의 재시도 대기열이 다시 보냅니다.
  - 시트 대기열에 새로 넣는 행(체크인·리뷰·리워드)은 2분 뒤부터 재시도 작업이 가져갑니다. 바로 보내는 요청과 재시도가 같은 순간에 같은 행을 쓰지 않게 합니다.
- **왜**: CITS 5차 보고서 FUNC-16. 체크인 두 건이 동시에 오면 두 요청이 같은 "마지막 행 + 1"을 계산해 한 행이 다른 행을 덮어쓰고, 둘 다 성공으로 답해 대기열에서도 지워져 기록이 영구히 사라질 수 있었습니다.
- **확인 방법**: `node --test tests/func16MasterSheetLock.test.js` — 모든 시트 쓰기가 잠금 안에서 일어나는지, 잠금을 한 번 잡고 한 번 푸는지(레이아웃 이동 포함), 잠금 대기 초과 시 실패로 답하는지, 새 대기열 행의 지연. 이 테스트는 이전 스크립트에서는 실패합니다.
- **배포·설정 필요 사항**: Master Apps Script 프로젝트에 v12 붙여넣기 후 기존 Web App 배포를 새 버전으로 갱신(URL 그대로). Edge Function 배포: 공통 코드(`_shared`)가 바뀌었으므로 `./scripts/deploy-functions.ps1`로 DEV → 운영 배포.
- **영향 범위 / 위험**: 시트 배치·내용 변화 없음. 동시에 온 요청은 차례로 처리되어 조금 늦어질 수 있습니다. 되돌리려면 이전 스크립트 버전으로 배포를 되돌리고 이 커밋을 revert.

---

## 2026-12-01 — 세로 화면에서 키보드가 올라오면 가로 화면 배치로 바뀌던 문제, 재설정 페이지 문구

- **브랜치 / PR**: `dev`에 커밋 → `main`에 `dev`를 merge
- **바꾼 파일**: `src/lib/stableViewport.js`(새 파일), `src/main.jsx`, `src/index.css`, `src/components/SpotCard.jsx`, `src/components/LandscapeInputFocusGuard.jsx`, `src/pages/MemberPage.jsx`, `src/pages/RegistrationPage.jsx`, `src/pages/ResetPasswordPage.jsx`, `tests/stableViewport.test.js`(새 파일), `tests/sec15Sec25Leg10.test.js`, `docs/review-log.md`(이 기록)
- **무엇을**:
  - 일부 휴대폰 브라우저·설치형 앱은 키보드가 열리면 화면 높이를 줄여, 세로 휴대폰이 `(orientation: landscape)`·`(max-height: …)` 조건에 걸려 가로 배치로 바뀌었습니다. 이제 글 입력 중 높이만 줄어든 변화는 무시한 "키보드 없는 화면 크기"를 `<html>`의 `vp-landscape`/`vp-portrait`, `vp-h600` 등 클래스로 표시하고, CSS의 방향·높이 미디어 쿼리 13곳과 컴포넌트의 `matchMedia` 방향 검사를 모두 이 값으로 바꿨습니다. CSS는 `:where(…)`로 감싸 우선순위(specificity)는 그대로입니다. 실제로 화면을 돌리면(너비가 바뀌면) 바로 반영됩니다.
  - 비밀번호 재설정 화면 안내 문구: "본인의 이메일이 아닌가요? 비밀번호를 바꾸지 말고 화면을 닫아주세요."
- **왜**: 세로 화면에서 입력칸을 누르면 화면이 가로 배치처럼 바뀐다는 사용자 제보.
- **확인 방법**: 브라우저를 390×844로 두고 입력칸에 커서를 둔 채 높이를 360으로 줄이면 세로 배치 유지(`html`에 `vp-portrait`). 입력칸 없이 같은 크기로 줄이면 가로 배치. `node --test tests/stableViewport.test.js`.
- **배포·설정 필요 사항**: 없음(화면 코드만, Vercel 자동 배포). Edge Function 배포 불필요.
- **영향 범위 / 위험**: 화면 배치 판단 방식이 바뀌므로 실제 휴대폰에서 세로·가로 전환, 입력, 지도 카드 확인 필요. 되돌리려면 이 커밋을 revert.

---

## 2026-12-01 — 비밀번호 재설정 페이지 주석의 문서 경로 수정 (SEC-59)

- **브랜치 / PR**: `dev`에 커밋 → `main`에 `dev`를 merge
- **바꾼 파일**: `src/pages/ResetPasswordPage.jsx`(주석만), `docs/review-log.md`(이 기록)
- **무엇을**: 없는 문서(`docs/sec59-password-reset-setup.md`)를 가리키던 주석을 실제 설정 문서 `docs/security-setup-sec59-sec64-sec65.md`로 고쳤습니다.
- **왜**: CITS 5차 보고서 SEC-59 지적.
- **확인 방법**: `src/pages/ResetPasswordPage.jsx` 19–22행.
- **배포·설정 필요 사항**: SEC-59 대시보드 설정 4단계는 설정 문서대로 별도 진행.
- **영향 범위 / 위험**: 주석만 바뀜. 동작 변화 없음.

---

## 2026-12-01 — 시트 재시도 작업 주기: 15분 → 2시간

- **브랜치 / PR**: `dev`에 커밋 → `main`에 `dev`를 merge
- **바꾼 파일**: `.github/workflows/sheet-sync-retry.yml`, `tests/perf04RewardClaimQueue.test.js`, `docs/security-setup-sec59-sec64-sec65.md`, `CLAUDE.md`, `docs/review-log.md`(이 기록)
- **무엇을**: 구글 시트 전송에 실패한 행을 다시 보내는 예약 작업을 2시간마다 실행합니다.
- **왜**: 저장소를 비공개로 바꾸면(SEC-65 해결 방법) GitHub Actions 무료 한도가 월 2,000분입니다. 15분 주기가 설정대로 다 돌면 그것만 월 약 2,900분입니다. 실제로는 GitHub가 하루 3–4회만 실행하고 있었으므로 지연은 늘지 않습니다.
- **확인 방법**: 워크플로의 `cron: '0 */2 * * *'`, Actions의 *Sheet sync retry* 실행 간격.
- **배포·설정 필요 사항**: 없음. 저장소 비공개 전환은 외부 검수가 끝난 뒤 진행합니다.
- **영향 범위 / 위험**: 앱·DB 동작 변화 없음. 실패한 시트 행이 다시 들어가기까지 최대 약 2시간.

---

## 2026-12-01 — Edge Function 배포 스크립트: 바뀐 함수 자동 선택

- **브랜치 / PR**: `dev`에 커밋 → `main`에 `dev`를 merge
- **바꾼 파일**: `scripts/deploy-functions.ps1`, `tests/reportV4Fixes.test.js`, `README.md`, `docs/review-log.md`(이 기록)
- **무엇을**: 함수 이름 없이 `./scripts/deploy-functions.ps1 -Project dev|production`으로 실행하면, 이 컴퓨터가 그 프로젝트에 마지막으로 배포한 커밋 이후 바뀐 함수만 골라 목록을 보여주고 확인 후 배포합니다. `_shared/`·`deno.lock`·`config.toml`이 바뀌었거나 기록이 없으면 전체 배포. 기록은 `.git/deploy-state-<project>.txt`(커밋되지 않음). `-DryRun`(목록만), `-All`, 함수 이름 지정도 가능합니다. DEV도 배포 전 `y` 확인을 받습니다.
- **왜**: 배포할 때마다 바뀐 함수 이름을 직접 찾아 적어야 해서 빠뜨릴 위험이 있었습니다.
- **확인 방법**: `dev`에서 `./scripts/deploy-functions.ps1 -Project dev -DryRun` → 선택된 함수 목록과 이유만 출력하고 배포하지 않음. `main`이 아닌 브랜치에서 `-Project production` → 브랜치 오류로 멈춤.
- **배포·설정 필요 사항**: 없음.
- **영향 범위 / 위험**: 앱 동작 변화 없음. 다른 컴퓨터나 대시보드에서 배포한 것은 기록에 남지 않으므로 그런 경우 `-All`을 씁니다.

---

## 2026-12-01 — 의존성 보안 업데이트 (npm audit)

- **브랜치 / PR**: `dev`에 커밋 → `main`에 `dev`를 merge
- **바꾼 파일**: `package-lock.json`, `docs/review-log.md`(이 기록)
- **무엇을**: `npm audit fix`(호환 범위 안 업데이트만). `react-router` 7.18.4 → 7.18.7, `cross-spawn` 7.0.6 → 7.1.2, `eslint` 10.14 → 10.16 등. `package.json`은 그대로입니다.
- **왜**: 새로 공개된 high·critical 권고 때문에 CI의 `npm audit --audit-level=high` 단계가 실패해 `dev → main` PR이 막혔습니다.
- **확인 방법**: `npm ci && npm audit --audit-level=high` → 통과. 남은 6건은 moderate(`glob`·`minimatch`, 빌드 도구 경로)이며 고치려면 `vite-plugin-pwa`를 낮춰야 해서 보류합니다.
- **배포·설정 필요 사항**: 없음.
- **영향 범위 / 위험**: 앱 동작 변화 없음(패치 버전). lint 경고 35개(허용치 이내), 빌드 통과.

---

## 2026-12-01 — Edge Function 배포를 GitHub Actions에서 로컬 터미널로 되돌림 (SEC-68)

- **브랜치 / PR**: `dev`에 커밋 → `main`에 `dev`를 merge
- **바꾼 파일**: `.github/workflows/deploy-edge-functions.yml`(삭제), `scripts/deploy-functions.ps1`(새 파일), `tests/reportV4Fixes.test.js`(SEC-68 검사 추가, 모든 워크플로의 action SHA 고정 검사), `README.md`, `CLAUDE.md`(새 파일: `main`·`dev` 맞추기 규칙), `docs/review-log.md`(이 기록)
- **무엇을**: 수동 배포 워크플로를 지우고, 관리자 컴퓨터에서 Supabase CLI 로그인으로 배포하는 스크립트를 추가했습니다. 스크립트는 운영은 `main`, DEV는 `dev`에서만, 작업 폴더가 깨끗하고 GitHub의 같은 브랜치와 커밋이 같을 때만 배포하며, 운영은 한 번 더 확인을 받습니다.
- **dev 정리**: `dev`에만 있던 10월 27일 화면 작업(가로모드 다듬기, DEV 전용 미리보기)은 `dev-landscape-preview` 브랜치로 보관하고, `dev`를 `main` + 이 변경으로 맞췄습니다. 앞으로는 `dev` → `main` PR로만 운영에 반영합니다.
- **왜**: CITS 5차 보고서 SEC-68. 배포에 쓰던 Supabase 토큰은 계정 전체 권한이라 GitHub에 두지 않는 것이 가장 안전합니다.
- **확인 방법**: `main`이 아닌 브랜치에서 `./scripts/deploy-functions.ps1 -Project production log-redemption` → 브랜치 오류로 멈춤. 잘못된 함수 이름 → 멈춤.
- **배포·설정 필요 사항**: GitHub 저장소 비밀값 `SUPABASE_ACCESS_TOKEN` 삭제, Supabase Access Tokens에서 그 토큰 폐기.
- **영향 범위 / 위험**: 앱 동작 변화 없음. 배포 방법만 바뀝니다. 되돌리려면 워크플로 파일을 복원하면 되지만 권하지 않습니다.

---

## 2026-11-30 — DB 정리 운영 반영 완료 기록, 권한 점검 주석 수정

- **브랜치 / PR**: `docs/db-cleanup-rollout` → `main` (PR), 같은 커밋을 `dev`에 cherry-pick
- **바꾼 파일**: `docs/review-log.md`(이 기록), `supabase/checks/permission-check.sql`(주석 한 줄)
- **무엇을**:
  - 바로 아래 "DB 정리" 항목(PR #94)의 운영 반영이 끝난 것을 기록합니다.
  - `permission-check.sql`에서 이제 사실이 아닌 주석("partnerships에 옛 Apps Script 주소 열이 있다")을 고쳤습니다. 점검 내용(회원은 `partnerships`의 `id`, `name`만 읽음)은 그대로입니다.
- **운영 반영 내역 (2026-11-30, 모두 UTC)**:
  1. 운영 DB 백업 수동 실행, 성공(01:51).
  2. PR #94 병합(앱).
  3. 마이그레이션 1부 `20261130140000` 적용. 매장 3곳의 시트 주소, 파트너 비밀값(켜진 2곳 포함), QR 토큰이 옛 테이블과 값까지 일치하는 것을 확인.
  4. GitHub Actions "Deploy Edge Functions"(`main`/`production`)로 함수 8개 배포. 비밀번호 재설정·이메일 인증 복귀 함수는 실제 호출로 새 테이블 사용을 확인.
  5. 마이그레이션 2부 `20261130150000` 적용(옛 테이블 8개 삭제).
  6. 확인: 테이블 29개 + 뷰 1개. 삭제된 테이블을 가리키는 DB 함수 없음. 병합 테이블 3개는 RLS가 켜져 있고 anon/authenticated 읽기 권한 없음. 저장소 권한 점검(`permission-check.sql`) 모든 항목 통과.
  - DEV도 같은 순서로 먼저 반영했고, 운영자가 DEV 미리보기에서 체크인·리뷰·리워드·이메일 인증·비밀번호 재설정·내 정보 다운로드·신고 화면을 시험했습니다.
- **확인 방법**: 운영 DB에서 `supabase/checks/permission-check.sql` 실행(주간 워크플로 `database-permission-check.yml`도 같은 파일을 씁니다).
- **배포·설정 필요 사항**: 없음(문서와 주석만).
- **영향 범위 / 위험**: 없음.

---

## 2026-11-30 — DB 정리: 안 쓰는 테이블·뷰 삭제, 관련 테이블 병합 (36+7 → 29+1)

- **브랜치 / PR**: `db-table-cleanup` → `main` (PR), 같은 커밋을 `dev`에 cherry-pick
- **바꾼 파일**:
  - DB: `supabase/migrations/20261130140000_table_cleanup_and_merge.sql`(1부), `supabase/migrations/20261130150000_drop_merged_tables.sql`(2부), `supabase/checks/permission-check.sql`
  - 서버: `supabase/functions/_shared/{partnerAppsScriptSecret.js, checkinSheetSync.ts, reviewSheetSync.ts, rewardClaimSheetSync.ts, sheetQueue.ts, masterPrivacyEndpoint.ts, memberDataExport.js, checkinToken.js}`, `log-redemption`, `email-confirmation-return-signal`, `password-reset-return-signal`
  - 앱: `src/pages/AdminPage.jsx` (신고 화면에서 옛 댓글 신고 조회 제거)
  - 문서·주석: `scripts/apps-script/README.md`, `scripts/apps-script/partner-owner.gs`(주석만), `.github/workflows/sheet-sync-retry.yml`(주석만)
  - 테스트: `tests/tableCleanup.test.js`(새 파일), 테이블 이름이 바뀐 기존 테스트 5개
- **무엇을**:
  - **삭제(데이터 없음 확인 후):** 옛 매장 댓글 기능의 `restaurant_comments`, `restaurant_comment_reports`, 뷰 `restaurant_comments_safe`(SEC-66에서 이미 중단한 기능). 아무 데서도 쓰지 않는 뷰 `partner_monthly_insights(_owner)_view`, `partner_operations(_owner)_view`, `private.admin_member_scan_audit`. `partnerships`의 빈 옛 주소 열 3개. 댓글 전용 함수 `prepare_restaurant_comment`, `set_report_reviewed_metadata`.
  - **병합:**
    - `partnership_integrations` + `partnership_apps_script_secrets` + `partnership_checkin_tokens` → `partnership_private` (매장당 1행, 서버 전용). 열 이름: `apps_script_secret`, `apps_script_secret_enabled`, `checkin_token`, `checkin_qr_url`, `checkin_first_used_at` 등.
    - `checkin_sheet_queue` + `review_sheet_queue` + `reward_claim_sheet_queue` → `sheet_queue` (`kind` 열로 구분, `queue_key`로 예전과 같은 중복 방지).
    - `email_confirmation_return_signals` + `password_reset_return_signals` → `auth_return_signals` (`kind` 열로 구분).
  - 개인정보 처리 함수 2개(`complete_privacy_sheet_sync`, `finish_privacy_retention_database`)에서 삭제된 댓글 테이블을 지우던 한 줄만 제거했습니다. 검토한 버전과 지문(md5)이 다르면 마이그레이션이 멈춥니다.
  - "가본 사람 한마디"(`restaurant_notes`)와 그 신고는 그대로입니다.
- **왜**:
  - 운영자 요청입니다. 테이블이 너무 많아 관리가 어렵다는 이유입니다. 매장당 1행짜리 서버 전용 설정 3개, 같은 구조의 시트 대기열 3개, 같은 구조의 인증 복귀 신호 2개를 하나씩으로 합쳤습니다.
  - `partnerships`(회원이 `id`, `name`만 읽음)와 비공개 설정은 일부러 합치지 않았습니다. 비밀값과 QR 토큰이 회원이 읽는 테이블에 섞이지 않게 하기 위해서입니다.
- **확인 방법**:
  - `npm test`: 255개 중 252개 통과. 실패 3개는 이전과 같은 Windows 전용 문제입니다.
  - `tests/tableCleanup.test.js`: 앱과 Edge Function 코드에 옛 테이블 이름이 남아 있지 않은지, 병합 테이블이 서버 전용인지, 2부가 늦게 들어온 행을 먼저 옮긴 뒤 삭제하는지 확인합니다.
  - DEV 1부 적용 후 확인(2026-11-30): 시트 주소, 비밀값, QR 토큰 모두 옛 테이블과 값이 일치. 인증 신호 2행 복사됨. 남은 뷰는 `restaurant_notes_safe` 1개. 개인정보 함수에 댓글 참조 없음.
- **배포·설정 필요 사항** (순서 중요):
  1. 운영 반영 전 **새 백업**을 실행합니다(테이블 삭제 포함).
  2. PR 병합(앱). 새 앱은 옛 DB와 새 DB 모두에서 작동합니다.
  3. 마이그레이션 1부 적용. 옛 테이블은 남아 있어서 기존 함수가 계속 작동합니다.
  4. Edge Function 8개 배포: `log-redemption`, `privacy-retention-sync`, `redeem-stamp-card-reward`, `sync-to-sheets`, `delete-my-account`, `export-my-data`, `email-confirmation-return-signal`, `password-reset-return-signal`.
  5. 마이그레이션 2부 적용. 사이에 옛 테이블에 들어온 행을 옮기고 옛 테이블 8개를 삭제합니다.
  6. Supabase 대시보드에서 매장 QR 주소는 이제 `partnership_private.checkin_qr_url`에 있습니다. 파트너 비밀값은 `apps_script_secret`, 켜기는 `apps_script_secret_enabled`입니다.
- **영향 범위 / 위험**:
  - 체크인, 시트 기록(체크인·리뷰·리워드), 파트너 비밀값, 이메일 인증·비밀번호 재설정 복귀, 개인정보 다운로드, 계정 삭제·보관 작업이 새 테이블을 씁니다. DEV 미리보기에서 이 흐름을 한 번씩 시험한 뒤 운영에 반영합니다.
  - 파트너 Apps Script와 Google Sheet 구조는 바뀌지 않습니다(보내는 데이터 동일).
  - "내 정보 다운로드"에서 항상 비어 있던 `comments`, `comment_reports_you_made` 항목이 빠집니다.
  - 되돌리기: 2부 적용 전에는 앱과 함수만 이전 버전으로 되돌리면 됩니다. 2부 적용 후에는 백업에서 옛 테이블을 복원해야 합니다.
- **참고:** 바로 아래 Check-IN QR 항목 두 개의 운영 반영은 2026-11-30에 완료됐습니다(운영 마이그레이션 `20261130100000`, `20261130120000` 적용, `log-redemption` v93 배포).

---

## 2026-11-30 — 새 배포 직후 "앱을 표시하지 못했습니다" 화면 방지

- **브랜치 / PR**: `fix/stale-chunk-reload` → `main` (PR), 같은 커밋을 `dev`에 cherry-pick
- **바꾼 파일**:
  - 앱: `src/lib/staleVersionRecovery.js`(새 파일), `src/lib/lazyPage.js`, `src/components/AppErrorBoundary.jsx`
  - 배포 설정: `vercel.json`
  - 테스트: `tests/staleVersionRecovery.test.js`(새 파일)
- **무엇을**:
  - 페이지 파일(`/assets/…js`)을 불러오지 못하면, 새로고침하기 전에 서비스 워커에 새 버전이 있는지 확인하고 기다리는 새 버전이 있으면 활성화한 뒤 새로고침합니다. 업데이트 카드의 "업데이트" 버튼과 같은 방법(`SKIP_WAITING` 메시지)입니다.
  - 새로고침은 탭 세션당 한 번만 합니다(기존 `uvain:lazy-page-reload` 표시 유지). 그래도 실패하면 오류 화면이 나옵니다.
  - 오류 화면의 "다시 불러오기" 버튼도, 원인이 페이지 파일 로드 실패일 때만 같은 방법으로 새 버전을 불러옵니다. 다른 오류는 예전처럼 그냥 새로고침합니다.
  - Vercel에서 `/assets/` 아래 없는 파일은 `index.html` 대신 404를 돌려줍니다.
- **왜**: Sentry 이슈 OWZEHIMFORUVA-4(preview, `/admin`, "'text/html' is not a valid JavaScript MIME type."). 새 빌드가 올라온 뒤 옛 버전 탭이 이미 없어진 페이지 파일을 요청했고, Vercel이 없는 경로를 모두 `index.html`로 돌려줘서 HTML이 JS 자리에 왔습니다. 기존 복구는 그냥 새로고침만 했는데, OPS-17 설정(`registerType: 'prompt'`, `skipWaiting: false`) 때문에 옛 서비스 워커가 계속 화면을 맡아 옛 `index.html`을 다시 내주고, 같은 없는 파일을 다시 요청해서 오류 화면이 나왔습니다(4초 동안 4건, 모두 옛 release).
- **확인 방법**:
  - `node --test tests/staleVersionRecovery.test.js` (대기 중인 새 버전 활성화, 새 버전 확인, 응답 없는 업데이트 확인에 막히지 않음, 한 번만 새로고침, 오류 종류 구분, `/assets/` 404 규칙)
  - 직접: dev에서 페이지를 연 채로 dev에 새 커밋을 배포 → 관리자 화면처럼 아직 안 연 페이지로 이동 → 오류 화면 없이 새 버전으로 열리는지 확인. 개발자 도구 Network에서 옛 `/assets/…js` 요청이 404인지 확인.
  - 평소 이동에서는 새 버전이 자동으로 켜지지 않고 업데이트 카드가 그대로 나오는지 확인(OPS-17 유지, `src/main.jsx`는 바뀌지 않음).
- **배포·설정 필요 사항**: 없음. `vercel.json`은 배포 시 자동 적용됩니다.
- **영향 범위 / 위험**: 페이지 파일을 불러오지 못했을 때만 업데이트 카드 없이 새 버전으로 바뀝니다(옛 버전은 그 페이지를 어차피 열 수 없음). 다른 열린 탭도 새 버전으로 넘어갈 수 있습니다. 되돌리기: 이 커밋을 revert하면 이전의 "한 번 새로고침" 동작과 `index.html` 재작성으로 돌아갑니다.

---

## 2026-11-30 — Check-IN QR 토큰을 앱 관리자 화면 대신 Supabase 대시보드에서 관리

- **브랜치 / PR**: `checkin-qr-dashboard-only` → `main` (PR), 같은 커밋을 `dev`에 cherry-pick. 바로 아래 항목(PR #91)의 후속입니다.
- **바꾼 파일**:
  - DB: `supabase/migrations/20261130120000_checkin_qr_dashboard_only.sql`(새 파일), `supabase/checks/permission-check.sql`
  - 앱: `src/components/admin/CheckinQrPanel.jsx`(삭제), `src/pages/AdminPage.jsx`, `src/domain/checkinQr.js`
  - 테스트: `tests/checkinQrTokens.test.js`, `tests/checkinDailyLimit.test.js`
- **무엇을**:
  - 앱 관리자 화면의 "매장 Check-IN QR" 목록과 관리자 RPC 2개(`admin_list_checkin_qr`, `admin_issue_checkin_qr`)를 없앴습니다. 앱에서는 토큰에 접근하는 경로가 아예 없습니다.
  - 모든 파트너십에 토큰을 자동으로 만듭니다. 기존 파트너십은 마이그레이션에서 채우고, 새 파트너십은 트리거로 만듭니다.
  - `partnership_checkin_tokens`에 생성 열 `qr_url`(`https://app.uva-in.nl/scan?t=<토큰>`)을 추가해서, Table Editor에서 바로 복사할 수 있게 했습니다.
  - 재발급: SQL Editor에서 `select public.reissue_checkin_qr('<partnership id>');`를 실행합니다. 행을 지우고 `partnership_id`만 넣어 새로 추가해도 됩니다(토큰은 기본값으로 생성).
  - `reissue_checkin_qr`는 anon/authenticated 실행 권한이 없습니다(대시보드 전용). 테이블도 계속 서버 전용입니다.
- **왜**:
  - 운영자 요청입니다. 토큰을 앱 화면에 띄우지 않고 Supabase 대시보드에서만 다루기 위해서입니다. 덕분에 토큰을 볼 수 있는 경로가 줄었습니다.
- **확인 방법**:
  - `npm test`: Windows에서 기존 테스트 3개가 실패하는 것은 그대로이고, 이번 변경과는 무관합니다.
  - DEV에서 확인(시험은 모두 롤백): 파트너십 2곳 모두 토큰과 `qr_url` 생성, 토큰 중복 없음. 재발급하면 토큰이 바뀌고 `first_used_at`이 초기화됨. 없는 파트너십 재발급은 거부. 새 파트너십을 추가하면 토큰이 자동 생성. 비로그인 API로는 테이블과 `reissue_checkin_qr` 모두 권한 없음. 예전 관리자 RPC는 삭제됨.
- **배포·설정 필요 사항**:
  1. DEV: 마이그레이션 적용 완료(2026-11-30). 함수 코드는 그대로라 재배포가 필요 없습니다.
  2. 운영: 백업 → `20261130100000` 다음 `20261130120000` 순서로 적용 → `log-redemption` 배포.
  3. `qr_url`은 운영 앱 주소를 씁니다. DEV에서는 앱 안의 스캐너로 시험해야 합니다(앱은 주소가 아니라 토큰만 읽음).
- **영향 범위 / 위험**:
  - 토큰을 미리 만들어 두는 것만으로는 아무것도 바뀌지 않습니다. 예전 QR은 그 매장의 새 QR로 첫 실제 Check-IN이 기록될 때까지 계속 작동합니다.
  - 대시보드에서 토큰 값을 직접 고치면 인쇄된 QR이 무효가 됩니다. 형식 검사(CHECK 제약)가 있어 잘못된 형식은 저장되지 않습니다.
  - 되돌리기: 앱은 이 커밋을 revert하면 됩니다. DB는 함수와 트리거를 지우면 되고, `qr_url` 열은 남아도 영향이 없습니다.

---

## 2026-11-30 — 매장 Check-IN QR을 무작위 토큰 방식으로 변경

- **브랜치 / PR**: `checkin-qr-tokens` → `main` (PR), 같은 커밋을 `dev`에 cherry-pick
- **바꾼 파일**:
  - DB: `supabase/migrations/20261130100000_checkin_qr_tokens.sql`, `supabase/checks/permission-check.sql`
  - 서버: `supabase/functions/log-redemption/index.ts`, `supabase/functions/_shared/checkinToken.js`(새 파일)
  - 앱: `src/domain/checkinQr.js`(새 파일), `src/pages/ScanPage.jsx`, `src/lib/redemption.js`, `src/components/admin/CheckinQrPanel.jsx`(새 파일), `src/pages/AdminPage.jsx`, `src/components/admin/CheckinReviewTab.jsx`(주석만)
  - 테스트: `tests/checkinQrTokens.test.js`(새 파일), `tests/checkinDailyLimit.test.js`
- **무엇을**:
  - 매장 QR에 매장 ID 대신 매장별 무작위 토큰(128비트, 22자)을 넣습니다. QR 주소 형식은 `https://<앱 주소>/scan?t=<토큰>`입니다.
  - 서버(`log-redemption`)가 토큰으로 매장을 찾습니다. 클라이언트가 보낸 매장 ID는 전환 기간에만 받습니다.
  - 새 테이블 `partnership_checkin_tokens`: RLS 켜짐, anon/authenticated 권한 없음(서버 전용). 관리자 변경은 기존 감사 트리거로 기록되며, 감사 기록에는 필드 이름만 남고 토큰 값은 남지 않습니다.
  - 관리자 RPC 2개 `admin_list_checkin_qr`, `admin_issue_checkin_qr`: 관리자 + 현재 기기 세션일 때만 실행됩니다. 재발급하면 이전 토큰은 즉시 무효가 됩니다.
  - 관리자 화면 'Check-IN 점검' 탭 위에 "매장 Check-IN QR" 목록을 추가했습니다. 매장별 발급/재발급, 주소 복사, 사용 상태를 보여 줍니다. QR 이미지는 외부 도구(QR Monkey, 정적 QR)로 만듭니다.
  - 전환 규칙: 매장 ID만 든 예전 QR은 **그 매장의 새 QR로 첫 실제 Check-IN이 기록되면** 그 매장에서 거부됩니다. 테스트 계정의 스캔은 기록하지 않습니다. 서버 비밀값 `CHECKIN_ALLOW_STORE_ID_QR=false`로 모든 매장에서 한 번에 끌 수도 있습니다.
  - 휴대폰 카메라로 QR을 열면(`/scan?t=…`) 앱이 바로 Check-IN을 진행하고, 주소창에서 토큰을 지웁니다.
  - 부수 수정: 예전 `store:<ID>` 형식 QR은 원래 인식되지 않던 문제가 있었습니다(`new URL('store:x')`가 URL로 해석됨). 이번에 함께 인식되게 했습니다.
- **왜**:
  - QR 내용을 앱의 공개 데이터와 분리해서, Check-IN에 매장에 붙은 실제 QR이 필요하도록 하기 위해서입니다. 세부 위험 평가는 비공개 보안 기록에 있습니다.
  - 토큰을 해시가 아닌 원문으로 저장하는 이유: 관리자가 나중에 QR 주소를 다시 복사할 수 있어야 합니다. 토큰은 매장에 인쇄돼 방문자가 볼 수 있는 값이라 QR 자체보다 더 비밀은 아닙니다. 테이블은 서버와 관리자 RPC만 읽을 수 있습니다.
- **확인 방법**:
  - `npm test`: 새 테스트 9개. Windows에서는 줄바꿈과 경로 문제로 기존 테스트 3개가 실패하지만, 이번 변경과 무관하고 CI(Linux)에서는 통과합니다.
  - DEV DB에서 확인(모두 롤백): 일반 회원은 RPC 2개 모두 `admin only`로 거부, 테이블 직접 조회도 권한 없음으로 거부. 관리자는 발급·재발급·목록 조회가 정상이고 재발급 시 토큰이 바뀜. 감사 기록에 토큰 값 없음. 권한 점검(RLS, 테이블 권한, SECURITY DEFINER 함수) 통과.
  - DEV 함수 배포(v35) 후 확인: 잘못된 입력은 400, 로그인 없는 요청은 401.
  - 직접 시험할 것: 관리자 화면에서 QR 주소 발급 → 그 주소로 QR 생성 → 앱으로 스캔해 Check-IN → 상태가 "새 QR 사용 중"으로 바뀜 → 같은 매장의 예전 QR은 "새 QR을 스캔해 주세요" 안내와 함께 거부.
- **배포·설정 필요 사항**:
  1. DEV: 마이그레이션과 `log-redemption` 배포 완료(2026-11-30).
  2. 운영: 백업 → 마이그레이션 적용(원장 행 포함) → `log-redemption` 배포 → 앱 배포(PR 병합). 함수가 새 테이블을 읽으므로 **마이그레이션을 먼저** 적용해야 합니다.
  3. 관리자가 매장별로 QR 주소를 발급하고, 새 QR을 인쇄해 교체합니다.
  4. 모든 매장 교체가 끝나면 운영 함수 비밀값 `CHECKIN_ALLOW_STORE_ID_QR=false`를 설정합니다(선택, 매장별 자동 전환이 이미 적용됨).
- **영향 범위 / 위험**:
  - QR을 바꾸기 전까지 기존 매장 QR은 그대로 작동해서, 배포만으로는 Check-IN이 끊기지 않습니다.
  - 매장에서 예전 QR을 떼지 않은 상태로 새 QR이 한 번 쓰이면, 그 뒤로 예전 QR을 스캔한 회원은 안내 메시지를 봅니다.
  - 재발급은 인쇄된 QR을 즉시 무효로 만듭니다. 관리자 화면에서 확인창을 거칩니다.
  - 되돌리기: 앱과 함수를 이전 버전으로 되돌리면 매장 ID 방식으로 돌아갑니다. 새 테이블은 남아도 영향이 없습니다.

---

## 2026-11-30 — DEV Supabase 프로젝트도 keep-alive 대상에 추가

- **브랜치 / PR**: `keep-alive-dev-project` → `main` (PR), 같은 커밋을 `dev`에 cherry-pick
- **바꾼 파일**: `.github/workflows/keep-supabase-alive.yml`, `docs/review-log.md`(이 기록)
- **무엇을**:
  - keep-alive 워크플로가 운영과 DEV 두 Supabase 프로젝트를 각각 따로 호출합니다(matrix 2개 작업).
  - `fail-fast: false`로 한쪽이 실패해도 다른 쪽은 계속 실행됩니다.
  - 운영은 기존 시크릿 `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`를 그대로 씁니다. DEV는 새 시크릿 `SUPABASE_DEV_URL`, `SUPABASE_DEV_PUBLISHABLE_KEY`를 씁니다.
  - 프로젝트가 응답하지 않으면 "대시보드에서 복원하라"는 오류 메시지로 실패합니다.
- **왜**:
  - GitHub 예약 실행(`schedule`)은 기본 브랜치(`main`)에서만 돕니다. 기존 워크플로는 `SUPABASE_URL` 프로젝트(운영) 하나만 호출했습니다.
  - 그래서 DEV 프로젝트는 한 번도 호출되지 않았고, 무료 요금제의 비활성 정책에 따라 일시 중지됐습니다(2026-11-30 확인).
- **확인 방법**:
  - Actions → Keep Supabase Alive → Run workflow를 실행하면 `Ping production`, `Ping dev` 두 작업이 모두 성공해야 합니다.
  - 호출하는 엔드포인트는 기존과 같은 공개 읽기(`restaurants?select=id&limit=1`, publishable 키)입니다. 쓰기 요청이나 비밀 키는 쓰지 않습니다.
- **배포·설정 필요 사항**:
  1. Supabase 대시보드에서 DEV 프로젝트 복원
  2. GitHub Actions 시크릿 `SUPABASE_DEV_URL`, `SUPABASE_DEV_PUBLISHABLE_KEY` 추가
  3. PR 병합 후 수동 실행 1회로 확인
- **영향 범위 / 위험**:
  - 앱 코드, DB, Edge Function에는 영향이 없습니다. GitHub Actions 워크플로 1개만 바뀝니다.
  - 시크릿을 추가하기 전에는 `Ping dev` 작업이 "시크릿이 없다"는 오류로 실패합니다. 이때도 운영 작업은 영향을 받지 않습니다.
  - 되돌리기: 이 커밋을 revert하면 이전 동작(운영만 호출)으로 돌아갑니다.
