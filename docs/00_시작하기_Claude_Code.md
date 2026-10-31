# 시작하기 — 폴더 정리 다음에 할 일 전부 (Claude Code 기준)

> 이 문서 하나만 따라가면 **발표 → 계정 → PC 셋업 → 레포 생성 → Claude Code 첫 작업**까지 간다.
> 체크박스를 위에서부터 채우면 된다. 날짜는 1주차(2026-11-02 월 ~ 11-08 일) 기준.

## 0. 전체 그림

```mermaid
flowchart LR
  S0[0 발표 · 승인<br/>운영진 회의] --> S1[1 계정 · 소유권<br/>구글 · GCP · GitHub · Vercel]
  S1 --> S2[2 PC 셋업<br/>A · B 각자]
  S2 --> S3[3 레포 생성<br/>repo-seed + docs 복사]
  S3 --> S4[4 Claude Code 첫 세션<br/>온보딩 → BL-01 → 이슈 생성]
  S4 --> S5[5 매주 반복<br/>이슈 → 계획 → 구현 → PR]
```

| 단계 | 누가 | 언제 | 끝났다는 증거 |
| --- | --- | --- | --- |
| 0 발표 · 승인 | 유승연 · 회장 | 11/02~11/04 | 결정 요청 4개 회의록 기록 |
| 1 계정 · 소유권 | 회장 · 유승연 | 11/02~11/04 | 드라이브 · 시트 · GCP · GitHub · Vercel 소유자 = 공용 계정 |
| 2 PC 셋업 | A · B 각자 | 11/02~11/04 | `claude doctor` 통과, `pnpm -v` |
| 3 레포 생성 | A | 11/04 | GitHub에 `hihigh-club/hihigh-hub` + CI 초록 |
| 4 Claude Code 첫 세션 | A · B | 11/04~11/08 | BL-01 머지 · 이슈 23개 · 미리보기 URL |

---

## 1. 발표 · 승인 (단계 0)

- [ ] `06_발표자료/발표자료_링크.md`의 슬라이드 표지 대괄호 채우기 → 공유 켜기 → 발표
- [ ] 운영진에게 받을 결정 4가지 기록: ① 회비 내역 공개 범위(C6) ② AWS 소유권 이전(C2) ③ 인터뷰 8명 섭외(C5) ④ 기준 수치 3개(C4)
- [ ] 차기 회장 후보 1명 섀도우 지정

## 2. 계정 · 소유권 (단계 1)

`05_일정관리/03_착수전_체크리스트_D0.md`의 2~4장을 그대로 진행. 핵심만:

- [ ] 구글 공용 계정 개설(2단계 인증 = 회장 폰)
- [ ] 드라이브 `하이하이 활동 아카이브` 소유권 이전(폴더 + 안의 파일 전부 → 공용 계정에서 수락)
- [ ] GCP 프로젝트 · Sheets/Drive API · 서비스 계정 2개(dev · prod)
- [ ] 스프레드시트 `club-data` · `club-data-dev` (헤더는 `02_설계/02_데이터정의서.md` 2장)
- [ ] GitHub: 공용 계정으로 계정 → 조직 `hihigh-club` → A · B 초대
- [ ] Vercel: 공용 GitHub 계정으로 가입(아직 프로젝트 임포트는 레포 생성 후)

> 순서를 바꾸지 않는다. **개인 계정에 먼저 만들고 나중에 옮기면** 서비스 계정 공유 · 폴더 ID · 트리거 소유자가 꼬인다.

## 3. PC 셋업 (단계 2, A · B 각자)

`03_개발/03_개발환경_셋업가이드.md` 1~2장. PowerShell에서:

```powershell
winget install Git.Git
winget install OpenJS.NodeJS.LTS
winget install GitHub.cli
winget install Microsoft.VisualStudioCode
irm https://claude.ai/install.ps1 | iex      # Claude Code
# PowerShell 새로 열고
corepack enable                              # 안 되면: npm i -g pnpm
npm i -g vercel
gh auth login
claude --version; claude doctor
```

- [ ] Claude Code는 Pro 이상(또는 Team · Console) 계정이 필요. 첫 `claude` 실행 때 브라우저로 로그인
- [ ] `git config --global core.autocrlf false` · `core.longpaths true` (셋업가이드 2장)
- [ ] `C:\dev` 폴더 만들기 — **OneDrive 밖**

## 4. 레포 만들기 (단계 3, A가 1회)

### 4-1. Next.js 뼈대 생성 → 시드 · 문서 덮어쓰기

```powershell
cd C:\dev
pnpm create next-app@latest hihigh-hub --ts --tailwind --eslint --app --src-dir --import-alias "@/*" --use-pnpm
# 질문이 더 나오면 기본값(Enter)

cd hihigh-hub
$SRC = "%USERPROFILE%\OneDrive\유승연\하이하이 웹"
robocopy "$SRC\repo-seed" . /E                 # CLAUDE.md · .github · .claude · apps-script · 설정 파일 (README · .gitignore 덮어씀)
robocopy "$SRC\01_기획"    docs\01_기획    /E
robocopy "$SRC\02_설계"    docs\02_설계    /E
robocopy "$SRC\03_개발"    docs\03_개발    /E
robocopy "$SRC\04_운영"    docs\04_운영    /E
robocopy "$SRC\05_일정관리" docs\05_일정관리 /E
```

> `robocopy`는 성공해도 종료 코드가 1~3이다(정상). `create-next-app`은 빈 폴더에만 만들 수 있어서 **뼈대 먼저, 시드는 나중에** 복사한다.

### 4-2. 첫 커밋 · GitHub 업로드

```powershell
git add .
git commit -m "chore: Next.js 뼈대 + 프로젝트 문서 · 규칙 · 시드"
gh repo create hihigh-club/hihigh-hub --private --source . --push
```

- [ ] GitHub → Settings → Branches: `main` 보호(PR 필수 · 승인 1 · 상태 체크 CI 필수 · 강제 푸시 금지)
- [ ] Settings → General: Squash merge만 허용 · 머지 후 브랜치 자동 삭제
- [ ] Vercel → Add New Project → `hihigh-hub` 임포트 → 환경변수(Production = prod 값, Preview · Development = dev 값)
- [ ] 이제부터 **문서 수정은 레포의 `docs/`에서 PR로**. 이 OneDrive 폴더는 4-1 시점의 사본 + 발표자료 보관용

## 5. Claude Code 첫 세션 (단계 4)

```powershell
cd C:\dev\hihigh-hub
claude
```

레포 루트의 `CLAUDE.md`를 Claude Code가 자동으로 읽는다(`/init`은 다시 실행하지 않는다 — 이미 작성돼 있음). 아래 프롬프트를 **순서대로 한 세션에 하나씩** 쓰고, 세션이 끝나면 `/clear`로 비운다.

### 프롬프트 ① 온보딩 (A · B 각자, 바꾸는 것 없음)

```text
CLAUDE.md, docs/01_기획/01_서비스기획서.md, docs/03_개발/01_코드규칙서.md를 읽고
1) 이 프로젝트를 5줄로 요약하고
2) 코드 규칙서 3장의 폴더 구조와 지금 레포 상태의 차이를 표로 보여주고
3) package.json의 next 버전을 확인해서, 이 버전에서 미들웨어 파일 이름과 캐시 재검증 API가 무엇인지 공식 문서 기준으로 알려줘.
아직 아무 파일도 바꾸지 마.
```

### 프롬프트 ② 백로그 → GitHub 이슈 (A)

```text
docs/05_일정관리/02_GitHub_이슈백로그.md를 읽고
라벨(public admin data infra automation docs qa bug blocked P0 P1),
마일스톤(M0~M4, 날짜는 docs/05_일정관리/01_WBS_일정.md 1장),
이슈 BL-01~BL-23(제목은 "BL-xx 제목", 본문은 상세 항목 + 관련 문서 경로, 담당 메모)을
gh CLI로 만드는 명령 목록을 먼저 보여줘. 내가 승인하면 실행해.
```

### 프롬프트 ③ BL-01 초기 셋업 (B)

```text
/implement-issue BL-01
```

계획을 보고 승인 → 구현 → `pnpm typecheck && pnpm lint && pnpm test` 통과 → PR 설명 초안 → 사람이 커밋 · 푸시 · PR 생성 → A 리뷰 → 머지.

### 프롬프트 ④ 이후 (각자 담당 BL)

| 순서 | A | B |
| --- | --- | --- |
| 1주차 | `/implement-issue BL-02` (환경변수 · Vercel) | `/implement-issue BL-06` (레이아웃 · 토큰) |
| 2주차 | `/implement-issue BL-05` (구글 래퍼 · repo) → BL-04(이관) | `/implement-issue BL-07` (홈, 처음엔 fixtures) → BL-08 |
| 3주차~ | BL-14 → 15 → 16 → 17 → 18 | BL-09 → 10 → 11 → 12 |

### Claude Code를 잘 쓰는 규칙 (팀 합의)

1. **한 세션 = 한 이슈.** 끝나면 `/clear`. 컨텍스트가 섞이면 다른 이슈 파일을 건드린다.
2. **계획 먼저.** 여러 파일이 바뀌는 작업은 계획 모드(Plan mode)로 계획을 받고 승인한 뒤 구현.
3. **문서 ID로 말한다.** “홈 만들어 줘” 대신 “SCR-P01, FN-P01~P06, 수용 기준대로”.
4. **비밀값은 붙여넣지 않는다.** `.env.local`도 열람시키지 않는다(CLAUDE.md에 명시됨).
5. **이해 못 한 코드는 머지하지 않는다.** 리뷰어가 “이 줄 왜?”에 답하지 못하면 반려.
6. **같은 실수가 두 번 나오면 `CLAUDE.md`에 한 줄 추가**(PR로). 길게 쓰지 않는다.
7. 커밋 · 푸시 · PR 생성 · 배포 · 운영 시트 쓰기는 **사람이 결정**.

## 6. 만들어야 할 것 전체 목록

### 6-1. 계정 · 리소스 (사람이 콘솔에서)

| 항목 | 위치 | 담당 | 문서 |
| --- | --- | --- | --- |
| 구글 공용 계정 | Google | 회장 · A | D0 2장 |
| 드라이브 소유권 이전 · 하위 폴더(site · agents · templates · ledger · backup · dev) | Google Drive | A | D0 2-3 · 2-4 |
| GCP 프로젝트 · API 2개 · 서비스 계정 2개 | Google Cloud | A | D0 3장 |
| 스프레드시트 2개 (탭 6 + 폼 응답) | Google Sheets | A | 데이터정의서 2장 |
| 활동 제출 폼 2개(테스트 · 운영) | Google Forms | A | 데이터정의서 4장 |
| Apps Script 프로젝트 2개 + 트리거 | script.google.com | A | 자동화설계서 7장 |
| GitHub 조직 · 레포 2개 · 보드 · 라벨 · 마일스톤 | GitHub | A | Git 규칙 2 · 5장 |
| Vercel 프로젝트 · 환경변수 3환경 | Vercel | A | API 명세서 6장 |
| AWS 루트 정리 · B용 IAM | AWS | A · 회장 | 코드확보가이드 |
| 도메인 `hihigh.kr` (10주차) | 등록대행 | A · 총무 | 런북 7장 |

### 6-2. 레포 안 코드 (Claude Code와 함께)

| 영역 | 파일 · 모듈 | 백로그 |
| --- | --- | --- |
| 기반 | `package.json` 스크립트 · Prettier · Vitest · shadcn · CI | BL-01 |
| 설정 | `src/lib/env.ts` · `scripts/hash-password.ts` | BL-02 |
| 데이터 | `src/lib/google/{auth,sheets,drive}.ts` · `src/lib/schemas/*` · `src/lib/repo/*` · `src/lib/cache.ts` · `src/lib/format.ts` | BL-05 |
| 이관 | `scripts/migrate-notion.ts` (`--dry-run` 기본) | BL-04 |
| 레이아웃 | `globals.css` 토큰 · `components/layout/*` · `not-found` · `error` | BL-06 |
| 공개 화면 | `app/(public)/{page, about, activities, activities/[id], schedule, finance, privacy}` | BL-07~13, 20 |
| 이미지 | `app/api/img/[fileId]/route.ts` · `lib/repo/images.ts` | BL-09 |
| 일정 | `src/lib/hihigh.ts` | BL-12 |
| 운영진 | `src/lib/auth/*` · `middleware.ts`(또는 `proxy.ts`) · `app/admin/**` · Server Actions | BL-14~17 |
| 자동화 | `apps-script/Code.gs`(초안 완성 · 테스트 필요) | BL-18 |
| 메타 | `app/sitemap.ts` · `app/robots.ts` · `generateMetadata` | BL-11 |

### 6-3. 운영 준비 (사람)

| 항목 | 백로그 |
| --- | --- |
| `Config` · `Templates` 초기 값, 운영진 · 연혁 입력 | BL-03 · BL-17 |
| 이관 활동 보완(유형 · 후기 · 대표 사진) — 기말 기간 부서장 | BL-04 |
| 운영진 매뉴얼 캡처 · 인수인계 체크리스트 확정 | BL-22 |
| 베타 · 수동 QA · 공개 공지 | BL-21 · BL-23 |

## 7. 1주차 하루 단위 계획 (11/02~11/08)

| 날 | A 유승연 | B [이름] | 회장 · 운영진 |
| --- | --- | --- | --- |
| 월 11/02 | 발표 준비 · 공용 계정 개설(회장과) | PC 셋업 · 문서 읽기 | 운영진 회의 일정 |
| 화 11/03 | GCP · 서비스 계정 · 시트 2개 | PC 셋업 · 온보딩 프롬프트 ① | **운영진 회의: 발표 · 결정 4개** |
| 수 11/04 | 레포 생성(4장) · Vercel 임포트 · 이슈 생성(프롬프트 ②) | BL-01 | 드라이브 소유권 이전 수락 |
| 목 11/05 | BL-02 · HI-HIGH 코드 확보 ①② | BL-01 마무리 · BL-06 시작 | 기준 수치 3개(총무) |
| 금 11/06 | HI-HIGH ③④ · `/activities` 필드 확인 | BL-06 | 인터뷰 대상 섭외 |
| 주말 | AWS 루트 정리(회장과) · 노션 CSV 내보내기 | BL-06 마무리 | — |
| 일 11/08 | **M0 점검**(D0 7장) | | |

## 8. 자주 묻는 질문

**Q. 이 OneDrive 폴더에서 바로 개발하면 안 되나요?**
안 된다. `node_modules` · `.git`이 동기화되며 충돌 · 손상이 난다. 코드는 `C:\dev`, 이 폴더는 문서 · 발표 보관.

**Q. 문서를 고치고 싶으면?**
레포가 생긴 뒤에는 레포의 `docs/`에서 PR로. 이 폴더 사본은 손대지 않거나, 학기 말에 레포 `docs/`를 다시 복사해 갱신.

**Q. Claude Code가 기획과 다르게 만들자고 하면?**
CLAUDE.md에 “다르게 해야 하면 멈추고 묻는다”가 있다. 합의하면 같은 PR에서 문서를 고치고, 큰 결정이면 `02_설계/01_시스템아키텍처_ADR.md`에 ADR을 추가.

**Q. 일정이 밀리면?**
WBS 4장 조정 규칙: 날짜는 고정, P1부터 뺀다(공지 띠 → 재검증 훅 → 달력 보기).

**Q. B가 시트 · 구글 계정 권한이 없는데 개발이 되나요?**
된다. 로컬은 dev 서비스 계정 키로 `club-data-dev`를 읽는다. 키는 A가 일회성 링크로 1회 전달(셋업가이드 4장).
