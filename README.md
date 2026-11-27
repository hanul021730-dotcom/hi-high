# 하이하이 웹사이트 (hihigh)

봉사 동아리 **HI-HIGH**의 공개 사이트와 운영진 화면. Next.js로 만들고 Vercel에 배포한다(지금: hihigh-99qa.vercel.app, 공개 시 `hihigh.kr`). 디자인 작업본은 `codex/green-brand` 브랜치에서 시작했다(미리보기는 Vercel 프로젝트에서 브랜치별로 만들어진다).

| 공개 사이트 | 운영진 `/admin` (공유 비밀번호) |
| --- | --- |
| 첫 화면(스크롤 소개 · 부서 카드) · 역대 임원진 · 활동 아카이브(사진 · 후기) · 일정 · 월별 회비 내역 · FAQ · 모집 · 한마디(대나무숲) · 개인정보 안내 | 활동 검수(공개 전환) · 사이트 설정 · 자료함 · 한마디 관리 |

**활동 신청은 이 사이트가 받지 않는다.** 기존 HI-HIGH 신청 사이트(AWS)로 연결만 한다(`/apply`).

- 기획 · 설계 · 규칙: [`docs/`](./docs) — 처음이면 `docs/README.md` → `docs/01_기획/01_서비스기획서.md` → `docs/03_개발/01_코드규칙서.md`
- 기존 레포에서 무엇을 어떻게 바꿨나: `docs/03_개발/06_기존레포_분석_병합계획.md`
- Claude Code 지침: [`CLAUDE.md`](./CLAUDE.md) · 시작 가이드: `docs/00_시작하기_Claude_Code.md`
- 운영진 매뉴얼: `docs/04_운영/03_운영진_사용매뉴얼.md`

## 데이터가 어디에 있나

| 무엇 | 어디 | 비고 |
| --- | --- | --- |
| 설정 · 운영진 · 연혁 · 활동 · 회비 · 자료함 | 구글 스프레드시트 `club-data` (탭별) | `docs/02_설계/02_데이터정의서.md` |
| 활동 사진 | 구글 드라이브 `하이하이 활동 아카이브` | 사이트가 `/api/img/{id}`로 중계 |
| 활동 제출 | 신청 사이트에서 올린다(활동 제출 구글폼 자동화는 2026-11-27 종료). 운영진이 사이트에서 쓰는 활동의 사진은 Apps Script(`apps-script/`)가 드라이브 아카이브에 저장 | `docs/02_설계/04_…` |
| 일정 | HI-HIGH 신청 사이트 `GET /activities` | 읽기만 |

환경변수가 없으면 `src/lib/seed.ts`의 **예시 데이터**로 동작한다(화면 위에 띠가 뜬다). 그래서 CI와 첫 배포는 비밀값 없이도 된다.

## 로컬 실행 (Windows · PowerShell)

Node.js 22 이상.

```powershell
cd C:\dev                      # OneDrive 밖에 둔다
git clone https://github.com/SHK500/hihigh.git
cd hihigh
npm install
Copy-Item .env.example .env.local   # 값은 비워 둬도 예시 데이터로 돈다
npm run dev                    # http://localhost:3000
```

실제 시트에 붙이려면 `.env.local`에 `SHEET_ID` · 서비스 계정 2개 값을 넣는다(`docs/03_개발/03_개발환경_셋업가이드.md` 4장). **로컬 · Preview는 `club-data-dev`만** 쓴다.

## 스크립트

| 명령 | 내용 |
| --- | --- |
| `npm run dev` | 개발 서버 |
| `npm run typecheck` · `npm run lint` · `npm test` | PR 전 필수 (CI와 동일) |
| `npm run build` | 프로덕션 빌드 |
| `npm run hash-password -- "<비밀번호>"` | 운영진 비밀번호 해시(base64) 생성 → `ADMIN_PASSWORD_HASH_B64` |

## 환경변수

이름과 설명은 [`.env.example`](./.env.example), 상세는 `docs/02_설계/03_API_인터페이스명세서.md` 6장. 값은 Vercel 환경변수와 각자의 `.env.local`에만 둔다. **비밀번호 · 키 · 서비스 계정 JSON을 레포에 올리지 않는다.**

## 협업

- 브랜치 하나 = 이슈 하나 = PR 하나. `main`에 직접 푸시하지 않는다. 규칙: `docs/03_개발/02_협업_Git규칙.md`
- PR → Vercel Preview → 상대 리뷰 → Squash merge → Production. 롤백은 Vercel Deployments에서 이전 배포 Promote. 상세: `docs/04_운영/01_배포_운영런북.md`

## 운영 주의사항

- 사이트는 이름 · 연락처 · 학번을 수집하지 않는다. 사진은 게시 동의를 받은 것만 공개한다(`/privacy`).
- 회비 내역은 총무가 시트에서 `published`를 체크한 달만, 그리고 설정의 `finance_on`이 켜진 뒤에만 보인다.
- 공유 비밀번호는 기수 교체 때 바꾼다. 바꾸면 모든 운영진이 다시 로그인한다.
- 구글 계정 · AWS 계정 · GitHub 조직은 동아리 공용 소유로 둔다(`docs/04_운영/02_인수인계_체크리스트.md`).
