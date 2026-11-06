# Claude Code 첫 세션 — 친구 최종본 위에 우리 변경 올리기

> 아래 1 · 2 · 3을 PowerShell에서 한 뒤, 4의 프롬프트를 Claude Code에 **그대로** 붙여넣는다.
> 패치는 친구의 `codex/green-brand` 기준으로 만들어졌고, 친구의 최신 브랜치(`codex/planning-redesign`)에서는 첫 화면 · 레이아웃 · CSS가 더 바뀌었을 수 있다. 그 충돌을 Claude Code가 푼다.

## 1. 내 포크 만들고 클론

```powershell
gh auth login                                   # 아직이면
mkdir C:\dev -Force; cd C:\dev
gh repo fork SHK500/hihigh --clone --default-branch-only=false
cd hihigh                                       # origin = 내 포크, upstream = SHK500/hihigh
git fetch upstream
git branch -r --sort=-committerdate | Select-Object -First 8   # 친구 최신 브랜치 확인 (codex/planning-redesign 예상)
```

## 2. 패치 · 번들 가져오기

```powershell
$P = "%USERPROFILE%\OneDrive\유승연\하이하이 웹\repo-seed\patches"
git fetch "$P\hihigh-branches.bundle" "refs/heads/*:refs/remotes/patch/*"   # 3-way 병합용 원본 객체
git switch -c preview/all upstream/codex/planning-redesign                   # 친구 최종본에서 시작
npm install
```

## 3. Claude Code 열기

```powershell
claude
```

## 4. 붙여넣을 프롬프트

```text
상황: 이 레포는 친구가 만든 HI-HIGH 동아리 사이트(Next.js 16, Vercel)다. 지금 브랜치 preview/all은 친구의 최신 작업본
upstream/codex/planning-redesign에서 만들었다. 나는 여기에 내 기획대로 만든 변경 3개를 올려야 한다.

변경 3개는 patch 파일로 있다 (친구의 codex/green-brand 기준으로 만들어졌고, 그 위에서는 typecheck·lint·test·build가 전부 통과했다):
  $P = %USERPROFILE%\OneDrive\유승연\하이하이 웹\repo-seed\patches
  01-docs-and-rules.patch      문서(docs/)·CLAUDE.md·.claude/commands·CI·PR 템플릿·apps-script — 코드 변경 없음
  02-remove-apply-form.patch   자체 활동 신청 폼·승인 관리 삭제 (신청은 외부 HI-HIGH 신청 사이트에서)
  03-sheets-data-layer.patch   Postgres → 구글 시트/드라이브 데이터 계층, 운영진 화면, 공개 화면 재배치
3-way 병합용 원본 객체는 이미 가져왔다: git fetch로 받은 refs/remotes/patch/* (patch/codex/green-brand, patch/chore/docs-and-rules, patch/refactor/remove-apply-form, patch/feat/sheets-data-layer).

해 줄 일 (순서대로, 각 단계 끝에 결과를 보여주고 다음으로):
1. git log --oneline upstream/codex/green-brand..upstream/codex/planning-redesign 로 친구가 green-brand 이후 무엇을 바꿨는지 파일 목록과 함께 요약해라. 특히 src/app/page.tsx, src/app/layout.tsx, src/components/top-navigation.tsx, src/app/*.css, src/app/executives/*, src/app/faq/* 의 변경을 알려줘.
2. 패치를 순서대로 적용한다: git am -3 "$P\01-docs-and-rules.patch" → 02 → 03. 충돌이 나면 멈추고 파일별로 아래 규칙으로 풀어라:
   - 첫 화면(src/app/page.tsx의 hero·스크롤 소개·부서 카드·FAQ 카드 마크업), 상단 메뉴·푸터의 디자인, CSS 파일(brand/site-refresh/landing/pastel/executives.css), public/images: **친구 최신 버전을 기준**으로 두고, 우리 쪽의 "데이터 연결"만 다시 얹는다 — Config에서 읽는 문구(banner_subtitle, about_text, dept_*_desc, apply_url, contact_email, instagram_url), 메뉴 항목을 layout이 props로 넘기는 구조, 홈 하단의 지표·활동왕·다가오는 일정·최근 활동 섹션(landing-records).
   - 그 외 전부(src/lib/**, src/app/admin/**, src/app/api/**, src/app/(public)/** 중 홈 제외, src/proxy.ts, package.json, 설정 파일, docs/, CLAUDE.md): **우리 패치 버전**을 쓴다.
   - 친구가 새로 추가한 페이지가 있으면(예: 새 경로) 지우지 말고 남긴 뒤, 그 페이지가 db.ts나 lib/links.ts를 import하면 src/lib/repo/* 와 Config.apply_url로 바꿔라. 친구가 /dashboard를 고쳤더라도 우리 결정은 /dashboard → /finance 리다이렉트, /calendar → /schedule 리다이렉트다.
   - 홈 첫 화면의 디자인은 친구 것 그대로, 나머지 화면은 docs/01_기획/04_화면설계서.md 대로가 원칙이다.
3. 끝나면 npm ci; npm run typecheck; npm run lint; npm test; npm run build 를 전부 통과시켜라. 실패하면 고쳐라. 새 패키지를 추가하거나 next.config/tsconfig/eslint 설정을 바꿔야 하면 먼저 물어봐라.
4. ADMIN_PASSWORD_HASH_B64 / SESSION_SECRET 없이 npm run start로 띄워서 /, /activities, /activities/A-20261002-7f3a, /schedule, /finance, /faq, /executives, /admin, /apply, /calendar, /dashboard 의 응답 코드를 표로 보여줘(예시 데이터 모드라 200이거나 리다이렉트여야 한다).
5. 충돌을 푼 내용과 친구 최신본에서 가져온 것을 docs/03_개발/06_기존레포_분석_병합계획.md 끝에 "병합 기록" 절로 5~10줄 추가해라.
6. 커밋·푸시는 내가 확인한 뒤 내가 시킨다. 지금은 git status와 git log --oneline -6 만 보여줘.
```

## 5. 확인하고 내 포크에 푸시 → Vercel

```powershell
git log --oneline -6                      # 친구 최종본 + 우리 커밋 3~4개가 보이면 정상
git push -u origin preview/all
```

vercel.com → Add New → Project → 내 포크 `hihigh` → Deploy (환경변수 비움) → Settings → Git → Production Branch = `preview/all` → Redeploy.
확인: 첫 화면은 친구 디자인 그대로, 맨 위 "예시 데이터" 띠, 메뉴 = 활동 · 일정 · 임원진 · FAQ · 회비 내역, `/admin`은 로그인 화면.

## 6. 친구 레포로 보내기 (확인 끝난 뒤)

```powershell
$me = gh api user -q .login
gh pr create --repo SHK500/hihigh --base codex/planning-redesign --head "${me}:preview/all" `
  --title "feat: 기획서 반영 — 구글 시트 데이터 계층 · 운영진 화면 · 문서 (첫 화면은 그대로)" `
  --body-file "$P\PR3.md"
```

PR 하나로 보내도 되고(커밋 3~4개가 그대로 보인다), 친구가 나눠서 보길 원하면 Claude Code에게 "preview/all을 커밋 단위로 브랜치 3개로 나눠서 PR 3개 만들어 줘"라고 하면 된다(PR 본문은 PR1.md · PR2.md · PR3.md).

## 막히면

- `git am -3`가 "sha1 information is lacking"이라고 하면 2단계의 `git fetch … bundle …`을 다시 하고 Claude Code에게 "patch/* 참조를 써서 3-way로 다시 적용해 줘".
- 전부 꼬였으면 `git am --abort; git switch upstream/codex/planning-redesign -c preview/all-2` 로 새로 시작.
- Claude Code가 첫 화면을 우리 옛 버전으로 바꿔 놓았으면 "src/app/page.tsx hero 부분은 upstream/codex/planning-redesign 버전으로 되돌리고 데이터 연결만 유지해"라고 한다.
