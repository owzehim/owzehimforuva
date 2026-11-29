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
