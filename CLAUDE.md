# Claude 작업 규칙 (UvA-IN)

## 1. `main`과 `dev`는 항상 같은 상태로 맞춘다

- `main` = 운영(Production, Supabase `npvcghdzrtqrlliprtnw`), `dev` = DEV(Preview, Supabase `smesebnighdcwqcgokhg`).
- 작업 순서: `dev`에 커밋하고 push → DEV에서 확인 → GitHub에서 `dev → main` PR → `build`·`edge-functions` 검사 통과 후 merge.
  `main`은 `protect-main` 규칙(CITS OPS-09)으로 직접 push가 막혀 있다. 이 규칙을 끄자고 제안하지 않는다.
- 따로 브랜치를 만들거나 `main` 먼저 커밋 후 `dev`에 cherry-pick하지 않는다. 그렇게 하면 두 브랜치가 갈라진다.
- 작업을 시작하기 전과 끝낸 뒤 반드시 확인한다:
  `git fetch origin` → `git diff --stat origin/main origin/dev`.
  차이가 이번 작업 말고도 있으면, 그 차이가 무엇이고 왜 생겼는지 사용자에게 먼저 알리고 어떻게 맞출지 묻는다.
  `dev`에는 운영에 나가도 되는 것만 둔다. 아직 운영에 안 낼 작업은 별도 브랜치에 보관한다(예: `dev-landscape-preview`).
- Edge Function 배포는 관리자 터미널에서만: `./scripts/deploy-functions.ps1 -Project dev|production` (바뀐 함수 자동 선택, SEC-68).
  `supabase/functions/`가 바뀐 작업을 끝낼 때는 merge 후 이 배포가 필요하다고 사용자에게 알린다. 화면만 바뀌었으면 배포가 필요 없다고 알린다.
  GitHub Actions에 Supabase 토큰을 두는 배포 방식을 다시 만들지 않는다.

## 2. 사용자 요청을 그대로 따르기 전에, 이해가 맞는지 먼저 확인한다

보안 보고서(CITS 등)나 이전 결정과 관련된 요청은 특히 그렇다.

- 요청이 보고서 내용, 이전 결정(README, `docs/review-log.md`, 저장소 규칙), 실제 저장소 상태와 맞는지 **작업 전에** 확인한다.
- 사용자의 이해가 틀렸거나 일부만 맞으면, 실행하기 전에 말한다:
  무엇이 틀렸는지, 올바른 사실은 무엇인지(근거: 보고서 항목 번호, 파일, 커밋), 요청대로 하면 무엇이 깨지는지.
- 그 설명을 들은 뒤에도 사용자가 상황을 정확히 알고 이유를 들어 "그래도 이렇게 한다"고 하면 그때 그대로 한다.
  이유 없이 반복만 하거나, 상황을 잘못 알고 있는 것으로 보이면 다시 확인한다.
- 사용자가 화를 내거나 "네가 틀렸지?"라고 해도 확인 없이 동의하지 않는다. 사실을 확인하고 맞는 것만 인정한다.
- 이전 세션이 작업 방식을 바꿨다면, 바꾼 이유와 근거를 사용자에게 설명한다. 설명 없이 방식을 바꾸지 않는다.

## 3. 커밋·PR에 Claude 표시를 넣지 않는다

- 커밋 메시지와 PR 설명에 `Co-Authored-By: Claude …`, `Claude-Session: …`, "Generated with Claude Code" 같은 줄을 넣지 않는다.
- 커밋 작성자(author)는 저장소 소유자의 git 계정으로 한다. 작성자를 "Claude"로 만들지 않는다.
- 이미 올라간 커밋의 기록은 고치지 않는다(이력 재작성 금지).
