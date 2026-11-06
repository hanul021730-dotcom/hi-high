# 시작하기 — 지금부터 할 일 전부 (기존 레포 `SHK500/hihigh` 기준)

> 이 문서 하나만 따라가면 **PR 3개 올리기 → 계정 · 시트 준비 → Claude Code 첫 세션 → 매주 반복**까지 간다.
> 위에서부터 체크박스를 채우면 된다. 코드는 **OneDrive 밖(`C:\dev`)**, 이 폴더는 문서 · 발표 · 패치 보관용.

## 0. 지금 상태

| 무엇 | 어디 | 상태 |
| --- | --- | --- |
| 친구 최종 작업본(파스텔 연두 첫 화면 · 임원진 · FAQ) | GitHub `SHK500/hihigh` 브랜치 **`codex/planning-redesign`** (그 전 단계가 `codex/green-brand`) | Vercel 미리보기 동작, `main`에는 아직 안 합침 |
| 우리 설계 · 규칙 문서 (v2.3) | 이 폴더 `01_기획` ~ `05_일정관리` | 완성 |
| 레포에 올릴 변경 3개 (PR #1 · #2 · #3) | 이 폴더 `repo-seed/patches/` | `codex/green-brand` 위에서 **빌드 · 테스트 통과한 패치**. 친구 최신 브랜치에는 Claude Code가 3-way로 올린다 |

```mermaid
flowchart LR
  S1[1 내 계정에 포크 · 클론] --> S2[2 Claude Code: 친구 최종본 위에 패치 적용 · 충돌 해결 · 검사]
  S2 --> S3[3 내 포크에 푸시 → 내 Vercel로 확인]
  S3 --> S4[4 친구 레포로 PR → 머지]
  S4 --> S5[5 계정 · 시트 · 환경변수]
  S5 --> S6[6 Claude Code로 BL-02부터 · 매주 반복]
```

| 단계 | 누가 | 걸리는 시간 | 끝났다는 증거 |
| --- | --- | --- | --- |
| 1 포크 · 클론 | 유승연 | 5분 | `C:\dev\hihigh`에 `upstream/codex/planning-redesign`이 보임 |
| 2 패치 적용 (Claude Code) | 유승연 + Claude Code | 30분~1시간 | typecheck · lint · test · build 통과, 경로 응답표 |
| 3 내 Vercel 확인 | 유승연 | 15분 | 내 `hihigh-….vercel.app`에 친구 첫 화면 + "예시 데이터" 띠 |
| 4 친구 레포 PR · 머지 | 둘 다 | 1시간 | 친구 레포 `codex/planning-redesign`(또는 `main`)에 들어감 |
| 5 계정 · 시트 | 유승연 · 회장 | 반나절 | 띠가 사라지고 시트 값이 보임 |
| 6 Claude Code | 둘 다 | 1시간 | 이슈 27개, BL-02 PR |

> 원칙: **홈 첫 화면 디자인만 친구 것 그대로, 나머지 화면 · 데이터 · 운영진 영역은 이 폴더의 기획서대로.**

---

## 1 ~ 3. 포크 → Claude Code로 패치 적용 → 내 Vercel 확인

**`repo-seed/patches/CLAUDE_CODE_통합_프롬프트.md`** 를 열고 1 → 6 순서대로 따라간다. 요약:

```powershell
gh auth login
mkdir C:\dev -Force; cd C:\dev
gh repo fork SHK500/hihigh --clone --default-branch-only=false
cd hihigh; git fetch upstream
$P = "%USERPROFILE%\OneDrive\유승연\하이하이 웹\repo-seed\patches"
git fetch "$P\hihigh-branches.bundle" "refs/heads/*:refs/remotes/patch/*"
git switch -c preview/all upstream/codex/planning-redesign
npm install
claude            # → 프롬프트 파일 4장의 텍스트를 붙여넣는다
```

Claude Code가 끝내면 `git push -u origin preview/all` → vercel.com에서 내 포크 임포트 → Production Branch를 `preview/all`로 → 확인.

- [ ] 첫 화면이 친구 최신 디자인 그대로인가 (hero · 스크롤 소개 · 부서 카드 · FAQ 카드)
- [ ] 맨 위 "예시 데이터로 표시 중" 띠, 메뉴 = 활동 · 일정 · 임원진 · FAQ · 회비 내역
- [ ] `/activities` 카드 2장 · `/activities/A-20261002-7f3a` 상세 · `/executives` 기수 탭 · `/schedule` 달력
- [ ] `/admin` → 로그인 화면("환경변수를 먼저" 안내는 정상)

## 4-A. 친구 레포로 PR (확인 끝난 뒤)

프롬프트 파일 6장. PR 1개(`preview/all` 통째)로 보내거나, Claude Code에게 커밋 단위로 브랜치 3개를 나눠 PR 3개로 만들게 한다. 친구가 리뷰 · **Squash merge** → 친구 레포의 Vercel(hihigh.vercel.app)에서 같은 화면 확인 → GitHub `main` 보호 규칙(PR 필수 · CI 필수).

## 4. 계정 · 시트 · 환경변수 (반나절, `05_일정관리/03_착수전_체크리스트_D0.md` 2~4장)

포크에 붙인 내 Vercel에 먼저 넣어 보고, 친구 레포 쪽 Vercel에도 같은 값을 넣는다.

- [ ] 구글 공용 계정 개설 (2단계 인증 = 회장 폰)
- [ ] 드라이브 `하이하이 활동 아카이브` 소유권 이전 → 공용 계정에서 수락
- [ ] GCP 프로젝트 · Sheets API · Drive API 켜기 · 서비스 계정 2개(`hihigh-site-dev`, `hihigh-site-prod`)
- [ ] 스프레드시트 `club-data` · `club-data-dev`: 탭 6개 + 헤더는 `02_설계/02_데이터정의서.md` 2장 그대로. 서비스 계정 이메일을 **편집자**로 공유, 드라이브 루트 폴더에는 **뷰어**
- [ ] 운영진 비밀번호 정하기 → `npm run hash-password -- "비밀번호"` → 출력값이 `ADMIN_PASSWORD_HASH_B64`
- [ ] `SESSION_SECRET` 만들기: PowerShell `[Convert]::ToBase64String((1..48 | % { Get-Random -Max 256 }) -as [byte[]])`
- [ ] Vercel → 프로젝트 → Settings → Environment Variables: `.env.example`의 8개. Production = `club-data` + prod 계정, Preview = `club-data-dev` + dev 계정 (`02_설계/03_API_인터페이스명세서.md` 6장)
- [ ] Redeploy → 띠가 사라지고 시트 값이 보이면 끝. 안 보이면 `04_운영/01_배포_운영런북.md` 5장 장애표
- [ ] 로컬 `.env.local`: dev 값만 (B에게는 dev 키를 1회성 링크로 전달)
- [ ] GitHub 조직 `hihigh-club` 만들고 레포 **Transfer ownership** (친구가 Settings → Danger Zone에서) — 급하지 않지만 학기 안에
- [ ] Vercel 프로젝트도 공용 GitHub 계정으로 재임포트 (D0 5장)

## 5. Claude Code 첫 세션 (1시간)

```powershell
cd C:\dev\hihigh
git switch main; git pull
claude
```

레포의 `CLAUDE.md`를 Claude Code가 자동으로 읽는다(`/init` 다시 하지 않음). **한 세션에 프롬프트 하나**, 끝나면 `/clear`.

### 프롬프트 ① 온보딩 (A · B 각자)

```text
CLAUDE.md, AGENTS.md, docs/03_개발/06_기존레포_분석_병합계획.md, docs/03_개발/01_코드규칙서.md를 읽고
1) 이 프로젝트를 5줄로 요약하고
2) 코드 규칙서 3장의 폴더 구조와 지금 레포의 차이를 표로 보여주고
3) src/lib/repo 함수 목록과 각각이 읽는 시트 탭을 표로 정리해줘.
아직 아무 파일도 바꾸지 마.
```

### 프롬프트 ② 백로그 → GitHub 이슈 (A)

```text
docs/05_일정관리/02_GitHub_이슈백로그.md를 읽고
라벨(public admin data infra automation docs qa bug blocked P0 P1),
마일스톤(M0~M4, 날짜는 docs/05_일정관리/01_WBS_일정.md 1장),
이슈 BL-02~BL-27(제목 "BL-xx 제목", 본문 = 상세 항목 + 관련 문서 경로 + 담당)을
gh CLI로 만드는 명령 목록을 먼저 보여줘. BL-01은 이미 PR로 끝났으니 "완료"로 닫아줘. 내가 승인하면 실행해.
```

### 프롬프트 ③ 첫 기능 (각자)

```text
/implement-issue BL-02
```

계획 보고 승인 → 구현 → `npm run typecheck && npm run lint && npm test` → PR 설명 초안 → **사람이** 커밋 · 푸시 · PR → 상대 리뷰 → 머지.

### 이후 담당 (WBS 3장 기준, 조정 가능)

| 순서 | A 유승연 | B 친구 |
| --- | --- | --- |
| 1주차 | BL-02 환경변수 · Vercel → BL-03 시트 초기값 | BL-07 홈 마무리(실제 시트로) → BL-08 |
| 2주차 | BL-04 노션 이관 → BL-18 구글폼 자동화 | BL-09 사진 슬라이더 → BL-10 · 11 |
| 3주차~ | BL-14~17 운영진 화면 보강 → BL-26 한마디(액션 · repo) | BL-12 · 13 → BL-24 모집 → BL-27 한마디(폼 UI · 벽) |

### Claude Code 팀 규칙 (합의)

1. **한 세션 = 한 이슈.** 끝나면 `/clear`.
2. **계획 먼저.** 여러 파일이 바뀌면 계획을 받고 승인한 뒤 구현.
3. **문서 ID로 말한다.** "홈 만들어 줘" 대신 "SCR-P01, FN-P01~P06, 수용 기준대로".
4. **비밀값은 붙여넣지 않는다.** `.env.local`도 열람시키지 않는다.
5. **이해 못 한 코드는 머지하지 않는다.**
6. 같은 실수가 두 번 나오면 `CLAUDE.md`에 한 줄 추가(PR로).
7. 커밋 · 푸시 · PR · 배포 · 운영 시트 쓰기는 **사람이 결정**.

## 5-A. 기능 5개 프롬프트 (캐러셀 · 한마디 · 모집 제출 · 양식함 · FAQ)

`repo-seed/patches/CLAUDE_CODE_기능_프롬프트.md` — 기능마다 브랜치 이름 · 붙여넣을 프롬프트 · 사람이 준비할 시트/드라이브가 있다. 순서대로 하나씩.

## 6. 만들어야 할 것 전체 목록

### 6-1. 이미 된 것 (PR #1~#3)

| 영역 | 파일 | 백로그 |
| --- | --- | --- |
| 규칙 · 문서 · CI | `CLAUDE.md` · `docs/` · `.claude/commands` · `.github/` · prettier · eslint · vitest | BL-01 |
| 설정 · 캐시 · 포맷 | `src/lib/env.ts` · `cache.ts` · `format.ts` · `copy.ts` · `scripts/hash-password.ts` | BL-01 · 02(일부) |
| 데이터 | `src/lib/google/*` · `schemas/*` · `repo/*` · `hihigh.ts` · `seed.ts` | BL-05 |
| 인증 | `src/lib/auth/*` · `src/proxy.ts` | BL-14 |
| 공개 화면 | 홈(친구 첫 화면 + 지표 · 활동왕 · 일정 · 최근 활동) · about · activities(+상세, 사진 격자) · schedule · finance · privacy · recruit · faq · executives | BL-06~13, 20의 1차 |
| 운영진 | login · activities(검수) · settings · resources | BL-14~17의 1차 |
| 이미지 | `app/api/img/[fileId]` · `repo/images.ts` | BL-09(중계) |
| 자동화 | `apps-script/Code.gs`(테스트 필요) | BL-18 |

### 6-2. 남은 코드 (Claude Code와)

| 항목 | 백로그 |
| --- | --- |
| Vercel 환경변수 · 실제 시트 연결 확인 | BL-02 |
| 시트 초기값 · 운영진 · 연혁 입력 | BL-03 |
| 노션 활동 기록 → `Activities` 이관 스크립트(`--dry-run`) | BL-04 |
| 사진 슬라이더 · 공유 버튼 · OG 이미지 | BL-09 · 10 · 11 |
| 구글폼 + Apps Script 실제 연결 · 테스트 폼 | BL-18 |
| HI-HIGH 코드 확보 · `GET /activities` 필드 확정 | BL-19 |
| 모집 페이지: 접수 일정 · 지원서 다운로드 · **사이트 안 제출(드라이브 저장 + 메일 알림)** · 운영진 지원자 목록 | BL-24 · BL-29 |
| `/apply` 경로 정리 · 도메인 | BL-25 |
| 한마디 · 대나무숲 (`/voice` 작성 전용 · `/voice/wall` 벽 · 운영진 관리) | BL-26 · 27 |
| 양식함(폴더 · 화면에서 추가 · 수정) · FAQ 시트화(`Faq` 탭) | BL-17 · BL-28 |
| 활동 아카이브 캐러셀(캐러셀만 · 호버 설명 · 인스타그램) — `repo-seed/patches/BL-10_캐러셀_프롬프트.md` | BL-10 |
| 운영진 매뉴얼 캡처 · 베타 · 공개 | BL-21 · 22 · 23 |

## 7. 이번 주 계획

| 날 | A 유승연 | B 친구 | 회장 · 운영진 |
| --- | --- | --- | --- |
| 1일차 | 포크 · Claude Code로 패치 적용 · 내 Vercel 확인 (1~3) · PR (4-A) | PR 리뷰 · 머지 | — |
| 2일차 | 공용 계정 · GCP · 시트 (4장) | 온보딩 프롬프트 ① · BL-07 | 공용 계정 2단계 인증 |
| 3일차 | 환경변수 · Redeploy · 이슈 생성(프롬프트 ②) | BL-07 · 08 | 드라이브 소유권 이전 수락 |
| 4일차 | BL-02 · 03 | BL-09 | 기준 수치 3개(총무) |
| 5일차 | BL-04 시작 · HI-HIGH 코드 확보(BL-19) | BL-10 | 인터뷰 섭외 |

## 8. 자주 묻는 질문

**Q1. `git am`이 실패하면?**
친구 최신 브랜치가 `codex/green-brand`에서 더 바뀌었기 때문이다. 번들을 받은 상태(`git fetch … bundle …`)에서 `git am -3`로 적용하면 git이 3-way로 합치고, 남는 충돌은 Claude Code가 프롬프트 파일 2단계 규칙(첫 화면 · CSS = 친구 최신, 그 외 = 우리 패치)으로 푼다. 완전히 꼬이면 `git am --abort` 후 `git switch -c preview/all-2 upstream/codex/planning-redesign`에서 다시.

**Q2. 친구 코드가 또 바뀌어 있으면?**
패치 적용 전 `git pull`. 충돌 나는 파일은 `git am --show-current-patch=diff`로 보고 고친 뒤 `git add` → `git am --continue`. 막히면 그 상태에서 `claude`를 열고 "git am 충돌 해결 도와줘"로.

**Q3. 이 OneDrive 폴더에서 바로 개발하면 안 되나요?**
안 된다. `node_modules` · `.git`이 동기화되며 손상된다. 코드는 `C:\dev`.

**Q4. 문서를 고치고 싶으면?**
머지 후에는 레포의 `docs/`가 원본. PR로 고친다. 이 폴더 사본은 학기 말에 레포에서 다시 복사.

**Q5. Claude Code가 기획과 다르게 만들자고 하면?**
CLAUDE.md에 "다르게 해야 하면 멈추고 묻는다"가 있다. 합의하면 같은 PR에서 문서를 고치고, 큰 결정은 ADR 추가.

**Q6. B가 시트 · 구글 계정 권한이 없는데 개발이 되나요?**
된다. 환경변수가 없으면 예시 데이터로 돌고, dev 키가 있으면 `club-data-dev`를 읽는다. 운영 키는 B에게 주지 않는다.
