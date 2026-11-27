# HI-HIGH 사이트 — Claude Code 프로젝트 지침

## 프로젝트 한 줄
HI-HIGH(대학생 봉사 동아리, 부원 약 170명)의 기록 · 운영 사이트. **공개 8화면 + 운영진 5화면**이 전부다(활동 제출 구글폼 자동화는 2026-11-27에 끝냈다 — 활동 사진은 신청 사이트에서 올린다, BL-87)(범위: `docs/01_기획/01_서비스기획서.md` 4장). 동아리 소개 화면(`/about`)은 2026-11-13에 없앴고 첫 화면으로 보낸다(지금 화면 목록: `docs/01_기획/04_화면설계서.md` 2장). 활동 **신청**은 이 레포가 아니라 기존 HI-HIGH 신청 사이트(AWS)가 맡는다.

- 데이터: 구글 스프레드시트 `club-data`(Sheets API v4) · 구글 드라이브(활동 사진) · AWS S3 비공개 버킷(지원서 파일, 브라우저 직접 업로드 — ADR-17) · HI-HIGH 신청 사이트 `GET /activities`(일정, 읽기만. 2026-11-10부터 복제본 `d1uxffzku5enxk.cloudfront.net`, 임원진 로그인은 하이하이 웹 운영진 비밀번호를 `/api/apply-login`이 확인 — ADR-18)
- 스택: Next.js **16.4.6** App Router · React 19 · TypeScript strict · 일반 CSS + `globals.css` 토큰(Tailwind · shadcn 없음, ADR-14) · zod · google-auth-library + fetch · bcryptjs · jose · Vitest · **npm**
- 배포: Vercel Hobby (PR = Preview, `main` = Production, 지금 주소 hihigh-99qa.vercel.app — Vercel 프로젝트 `hihigh-99qa`. `hihigh.vercel.app`은 친구 프로젝트라 미리보기에 Vercel 로그인 벽이 있다)
- 환경변수가 없으면 `src/lib/seed.ts`의 예시 데이터로 동작한다(CI · 첫 배포용). 운영 값은 시트에만 있다.

## 명령
- `npm run dev` · `npm run typecheck` · `npm run lint` · `npm test` · `npm run build` · `npm run format`
- 작업을 끝냈다고 말하기 전에 `npm run typecheck && npm run lint && npm test`를 통과시킨다.
- `AGENTS.md`의 Next.js 안내를 먼저 읽는다: 이 버전은 학습 데이터와 다르다. API는 `node_modules/next/dist/docs/`에서 확인한다.

## 반드시 지킬 것
1. 데이터는 `src/lib/repo/*` 함수로만 읽고 쓴다. 페이지 · 컴포넌트에서 `fetch` · 구글 API를 직접 부르지 않는다.
2. `src/lib/google/*` · `src/lib/auth/*`(session.ts 제외) · `src/lib/repo/*`는 첫 줄 `import 'server-only';`.
3. `process.env`는 `src/lib/env.ts`(와 edge용 `src/proxy.ts`)에서만 읽는다. 브라우저 공개 값은 `NEXT_PUBLIC_SITE_URL` 하나.
4. 운영진 Server Action: 첫 줄 `await requireAdmin()` → zod 검증 → repo 호출 → `invalidate(TAGS.…)`. `proxy.ts`만 믿지 않는다.
5. 캐시 시간 · 태그는 `src/lib/cache.ts` 상수만 쓴다. Next 캐시 API(`updateTag` · `revalidateTag`) 호출도 `lib/cache.ts` 안에서만. 공개 페이지에서 `cookies()` · `headers()` · `searchParams`를 쓰면 정적 캐시가 꺼지니 쓰지 않는다(결과 문구 · 필터는 `useSearchParams`/상태를 가진 작은 클라이언트 조각으로).
6. 시트는 **헤더 이름으로 열 위치를 찾는다**(열 번호 하드코딩 금지). 쓰기 직전에 `id`로 행을 다시 찾는다.
7. 잘못된 시트 행은 건너뛰고 `console.warn`(id, 이유). 한 행 때문에 페이지가 죽으면 안 된다.
8. 사용자 · 시트 입력을 HTML로 렌더링하지 않는다(`dangerouslySetInnerHTML` 금지). 후기는 `toParagraphs()`로 나눠 `<p>`.
9. 날짜는 `src/lib/format.ts`(Asia/Seoul)로만 다룬다. `new Date('YYYY-MM-DD')`를 표시에 쓰지 않는다.
10. 절대 주소(OG · sitemap · 공유 링크)는 `publicEnv.siteUrl` 기준.
11. 이미지는 `/api/img/{fileId}?w=` 경로로만. `alt` 필수. (`<img>` 사용 시 eslint 주석으로 이유를 남긴다)
12. 모바일 우선. 화면을 고치면 끝내기 전에 **휴대폰 폭(390px)에서 ① 가로로 잘리거나 넘치는 곳 ② 단어 중간에서 끊기는 이상한 줄바꿈**을 확인한다(BL-46). 색 · 폰트는 `globals.css`의 CSS 변수 토큰만(`--brand`, `--dept-*`; 헥스 값 직접 금지). 부서 뱃지는 `DeptBadge`(색 + 글자). 홈 첫 화면(hero)의 구조는 유지한다.
13. 화면 문구는 해요체. 공용 문구는 `src/lib/copy.ts`, 목록은 `docs/01_기획/04_화면설계서.md` 7장.
14. 파일 상단에 화면 · 기능 ID 주석: `// SCR-P04 활동 상세 (FN-P10, FN-P11)`.
15. 운영진 화면은 클라이언트 JS 없이 `<form action={서버액션}>`으로 먼저 만들고, 꼭 필요한 조각만 `'use client'`.

## 하지 말 것
- `googleapis` 패키지 설치(ADR-10). E2E 테스트 프레임워크 도입(ADR-12). Tailwind · UI 라이브러리 도입(ADR-14).
- 새 의존성 추가 · 삭제, `next.config.*` · `tsconfig.json` · ESLint 설정 변경 → **먼저 물어본다**.
- `.env*` · `*.pem` · 서비스 계정 JSON 파일을 읽거나 내용을 출력하지 않는다.
- 운영 시트(`club-data`)에 쓰는 코드를 로컬에서 실행하지 않는다. 로컬 · Preview는 `club-data-dev`.
- 활동 신청 폼 · 신청자 관리 기능을 Next.js 사이트(`src/`)에 다시 만들지 않는다(DEV-06). 신청 사이트(AWS)는 `apply-site/`에 따로 있다(2026-11-10 합침) — 고칠 때는 그 폴더 README · `./deploy.sh`로, 원본(`dqdah6kfngwp0`) 사이트는 건드리지 않는다(ADR-18).
- 범위 밖 기능(검색 · 차트 · 개별 로그인 · 정산 연동)을 "있으면 좋아서" 추가하지 않는다(서비스기획서 4.2).

## 작업 방식
- 이슈 1개 = 브랜치 1개 = PR 1개. 브랜치 `feat/BL-07-home`, PR 제목 `feat(home): … (#번호)`.
- 여러 파일을 바꾸는 작업은 **먼저 계획(바꿀 파일 · 이유 · 확인 방법)을 보여주고 승인 후** 구현한다.
- 기획 · 설계와 다르게 구현해야 하면 멈추고 묻는다. 합의되면 같은 PR에서 `docs/`를 고친다.
- PR 설명 초안은 `.github/pull_request_template.md` 형식으로. PR 생성 · 푸시는 사람이 요청할 때만.
- 코드가 아닌 **운영 작업**(시트 · 드라이브 · 계정 · 배포 설정 · 데이터 입력)을 했으면 `docs/04_운영/04_운영_작업_기록.md`에 날짜별 한 줄로 남긴다. 기획 · 설계와 다른 결정은 해당 문서의 변경 이력에 적는다.
- 팀 명령: `/implement-issue <BL-xx>` · `/self-review` · `/sync-docs <SCR-xx>`.

## 문서 지도 (필요할 때 해당 파일만 읽기)
| 알고 싶은 것 | 파일 |
| --- | --- |
| 범위 · 목표 · 결정 | `docs/01_기획/01_서비스기획서.md` |
| 기능 규칙 · 수용 기준(FN-*) | `docs/01_기획/03_기능명세서.md` |
| 화면 구성 · 상태 · 문구(SCR-*) | `docs/01_기획/04_화면설계서.md` |
| 구성도 · 캐시 · ADR | `docs/02_설계/01_시스템아키텍처_ADR.md` |
| 시트 탭 · 컬럼 · 폼 문항 | `docs/02_설계/02_데이터정의서.md` |
| 함수 · 액션 · 외부 API · 환경변수 | `docs/02_설계/03_API_인터페이스명세서.md` |
| Apps Script(지원서 접수 알림 · 사진 저장 창구 · 스크립트 속성. 활동 제출 폼은 2026-11-27 종료) | `docs/02_설계/04_자동화설계서_활동제출폼.md` · `apps-script/` |
| 보안 체크리스트 | `docs/02_설계/05_보안_개인정보정책서.md` 4장 |
| 보안 작업 기록(취약점 진단 · 조치 보고서, 블로그 초안, 실습 기록 양식) | `docs/06_보안기록/README.md` |
| 코드 규칙 · 폴더 구조 | `docs/03_개발/01_코드규칙서.md` |
| 기존 레포에서 무엇을 바꿨나 | `docs/03_개발/06_기존레포_분석_병합계획.md` |
| 테스트 케이스(TC-*) | `docs/03_개발/04_테스트_QA계획.md` |
| 백로그(BL-*) | `docs/05_일정관리/02_GitHub_이슈백로그.md` |
| **지금 순서대로 할 일**(요청 원문 · 상태 · 확인 필요) | `docs/05_일정관리/04_다음_작업_순서.md` |
| 새 화면 · 기능 번호 붙이기(다음 번호 · 겹침 규칙) | `docs/03_개발/10_번호_규약.md` |
| 운영 작업 기록(시트 · 드라이브 · 배포 설정) | `docs/04_운영/04_운영_작업_기록.md` |
| 지원서 사이트 제출 리스크 · 테스트 순서 | `docs/04_운영/05_지원서_사이트제출_리스크.md` |
| 지원서 저장소(S3) 만들기 · 환경변수 · 막혔을 때 | `docs/04_운영/06_AWS_S3_지원서저장소_설정.md` |
| 결제 · 계정 목록(공용 계정으로 넘길 것) | `docs/04_운영/02_인수인계_체크리스트.md` G장 |
| 지난 자료 · 변화 내역(고치지 않는 기록) | `docs/90_기록/README.md` |
| 신청 사이트(AWS: S3 · CloudFront · Lambda · DynamoDB) 코드 · 배포 | `apply-site/README.md` |
