# GitHub 이슈 백로그

| 항목 | 내용 |
| --- | --- |
| 문서 ID | PM-02 |
| 버전 | v2.4 |
| 사용법 | 병합 PR 1~3 머지 후 Claude Code에 “`docs/05_일정관리/02_GitHub_이슈백로그.md`의 BL-01~BL-29를 gh로 이슈 생성해 줘(라벨 · 마일스톤 포함, 먼저 목록만 보여주고 내가 승인하면 생성)”라고 요청 |

## 라벨 · 마일스톤

- 라벨: `public` `admin` `data` `infra` `automation` `docs` `qa` `bug` `blocked` `P0` `P1`
- 마일스톤: `M0 착수(11/08)` · `M1 설계 확정(11/14)` · `M2 중간 데모(12/05)` · `M3 베타 종료(01/09)` · `M4 공개(01/16)`

## 요약표

| BL | 제목 | 담당 | 라벨 | 마일스톤 | 추정 |
| --- | --- | --- | --- | --- | --- |
| BL-01 | 기존 레포 병합 PR 1~3(규칙 · 문서 / 신청 제거 / 데이터 계층) + CI | A | infra P0 | M0 | 4.5h |
| BL-02 | 환경변수 스키마 · Vercel 연결 · 미리보기 | A | infra P0 | M0 | 4h |
| BL-03 | 시트 `club-data`/`-dev` 탭 · 서비스 계정 2개 · 공유 | A | data P0 | M0 | 3h |
| BL-04 | 노션 활동 DB → Activities 이관 스크립트 | A | data P0 | M1 | 6h |
| BL-05 | Google 인증 · Sheets/Drive 래퍼 · repo 함수 | A | data P0 | M1 | 8h |
| BL-06 | 공통 레이아웃 · 디자인 토큰(`--brand` 별칭 · 부서색 추가) · 메뉴 항목 · 404/오류 골격 | B | public P0 | M0 | 6h |
| BL-07 | SCR-P01 홈 | B | public P0 | M1 | 8h |
| BL-08 | SCR-P02 동아리 소개 | B | public P0 | M1 | 6h |
| BL-09 | FN-P14 이미지 중계 + 드라이브 목록 | B | public P0 | M2 | 6h |
| BL-10 | SCR-P03 활동 아카이브 (캐러셀만, 전체 활동 · 카운터) | B | public P0 | M2 | 8h |
| BL-11 | SCR-P04 활동 상세 + OG + 공유 | B | public P0 | M2 | 8h |
| BL-12 | SCR-P05 일정 + HI-HIGH 연동 | B | public P0 | M2 | 8h |
| BL-13 | SCR-P06 월별 회비 내역 | A(→B 가능) | public P0 | M3 | 4h |
| BL-14 | SCR-A01 로그인 · 세션 · 미들웨어 | A | admin P0 | M2 | 6h |
| BL-15 | SCR-A02 활동 검수 · 공개 전환 | A | admin P0 | M2 | 6h |
| BL-16 | SCR-A03 사이트 설정 · 즉시 반영 | A | admin P0 | M2 | 5h |
| BL-17 | SCR-A04 자료함 — 양식함 폴더 아코디언 · 자료 탭 · 화면 추가 · 수정 · 보관 | A | admin P0 | M2 | 6h |
| BL-18 | FN-E01 활동 제출 폼 자동화(Apps Script) + 지원서 알림 트리거(10장) | A | automation P0 | M2 | 11h |
| BL-19 | HI-HIGH 신청 사이트 코드 확보 · AWS 정리 | A | infra P0 | M0 · M3 | 6h |
| BL-20 | 빈 상태 · 오류 · `/privacy` · 모바일 다듬기 | B | qa P0 | M3 | 4h |
| BL-21 | 운영진 베타 · 수동 QA · Lighthouse | A · B | qa P0 | M3 | 6h |
| BL-22 | 운영진 매뉴얼 캡처 · 인수인계 문서 확정 | A | docs P0 | M3 | 6h |
| BL-23 | 도메인 구매 · 연결 · 공개 | A · B | infra P0 | M4 | 3h |
| BL-24 | SCR-P07 모집 · 지원 — 접수 일정 · 양식 · **사이트 제출 폼(드라이브 업로드 · Applicants)** + SCR-A06 지원자 관리 + 설정 모집 묶음 | A | public admin P0 | M2.5 | 10h |
| BL-25 | `/apply` → HI-HIGH 리다이렉트 라우트 | B | public P0 | M0 | 0.5h |
| BL-26 | 한마디 제출 액션 · 봇 방지 · repo · `/admin/voice` 관리 | A | admin data P0 | M2.5 | 8h |
| BL-27 | SCR-P08 한마디 작성 화면 · SCR-P08-1 모두의 한마디(3열 벽) | B | public P0 | M2.5 | 5h |
| BL-28 | SCR-P10 FAQ 시트화(`Faq` 탭 · `getFaq` · 초기 문항 9개) | B | public P0 | M2 | 3h |
| BL-29 | 양식함 액션(`saveTemplateAction` · `archiveTemplateAction`) · Templates 초기 행 16개 · 드라이브 `templates/<폴더>/` | A | admin data P0 | M2 | 3h |

## 상세

### BL-01 기존 레포 병합 PR 1~3 + CI
- **할 일**: 먼저 B가 `codex/green-brand`(실제 작업본: 파스텔 첫 화면 · `/executives` · `/faq`)를 `main`에 합친다. 그다음 `03_개발/06_기존레포_분석_병합계획.md`의 PR 3개를 순서대로. PR#1 `repo-seed`(CLAUDE.md · `.claude/commands` · Prettier · ESLint · `.nvmrc` 22 · `.env.example` · CI typecheck→lint→test→build · PR/이슈 템플릿) + `docs/`. PR#2 자체 신청 폼 · `activity_applications` · 승인 탭 삭제 + BL-25. PR#3 `postgres` · `db/schema.sql` 제거 → `lib/google` · `lib/schemas` · `lib/repo` 골격 + `seed.ts` 폴백 + 캐시 태그(`force-dynamic` 제거) + Vitest.
- **완료**: 3개 PR 머지 후 CI 초록, `hihigh.vercel.app`이 예시 데이터로 뜨고 **첫 화면 · 임원진 · FAQ가 B 작업본과 같아 보인다**, 폴더 구조가 코드 규칙서 3장과 같다, `npm ci && npm run build`가 환경변수 없이 성공.

### BL-02 환경변수 스키마 · Vercel 연결
- **할 일**: `src/lib/env.ts`(zod, 서버/공개 분리) · `.env.example` · Vercel 프로젝트(공용 계정) GitHub 연결 · Production/Preview/Development 변수 등록 · `scripts/hash-password.ts`.
- **완료**: 변수 형식 오류 시 실행 실패 · 누락 시 예시 데이터 띠, PR마다 미리보기 URL.

### BL-03 시트 · 서비스 계정
- **할 일**: `club-data` · `club-data-dev` 생성(데이터정의서 2장 헤더 · 서식 · 체크박스 · 드롭다운 · 헤더 보호), GCP 프로젝트 · 서비스 계정 `hihigh-site-dev` · `hihigh-site-prod`, 시트 편집자 · 폴더 뷰어 공유, dev 드라이브 폴더.
- **완료**: 로컬에서 dev 시트 읽기 성공(BL-05와 함께 확인).

### BL-04 노션 → Activities 이관
- **할 일**: 데이터정의서 6장 M-1~M-4. `scripts/migrate-notion.ts` — CSV · 드라이브 대조 · `--dry-run` 기본.
- **완료**: 대조표 불일치 0건(또는 건별 결정 기록), dev → 운영 시트 기록, 행 수 일치.

### BL-05 Google 인증 · 래퍼 · repo
- **할 일**: `lib/google/auth.ts`(JWT 토큰 캐시) · `sheets.ts`(batchGet · batchUpdate · append · gid, 헤더 기반 열 매핑) · `drive.ts`(폴더 이미지 목록 · 파일 정보 · 썸네일/원본) · `lib/schemas/*` · `lib/repo/*` · `lib/cache.ts`.
- **완료**: API 명세서 1장 함수 전부, 단위 테스트(행 파서 · 링크 → ID), 잘못된 행은 건너뛰고 경고.

### BL-06 공통 레이아웃 · 토큰
- **할 일**: 기존 CSS 4종 · 색 값(`pastel.css`) **유지**. `globals.css` 끝에 `--brand: var(--purple)` 별칭과 부서색 토큰(화면설계서 1장) 추가, `top-navigation.tsx`에 메뉴 항목(활동 · 일정 · 임원진 · FAQ · 조건부 3개) · `/apply` 버튼, `NoticeBar`, `not-found` · `error` 골격, 루트 메타데이터(`metadataBase`), 푸터 연락처를 Config로. **첫 화면 · 메뉴 · 푸터 디자인은 바꾸지 않는다.**
- **완료**: 360px · 1280px에서 레이아웃 정상, 메뉴 키보드 조작 가능.

### BL-07 SCR-P01 홈
- **기능**: FN-P01~P06. 기존 홈 디자인 유지, 데이터 연결만 교체. 1주차는 `seed.ts` 예시 데이터로, BL-05 후 실제 데이터.
- **완료**: TC-01, 일정 실패 시 영역 안내.

### BL-08 SCR-P02 소개
- **기능**: FN-P07 · P08. **완료**: TC-02.

### BL-09 이미지 중계
- **기능**: FN-P14, `isAllowedImage`, 캐시 헤더, 썸네일 → 원본 순서. **완료**: TC-07, 4MB 넘는 원본은 413.

### BL-10 SCR-P03 아카이브 (캐러셀만)
- **기능**: FN-P09(URL 쿼리 필터) + **FN-P09a 대표 사진 캐러셀**(필터된 전체 공개 활동 · “3 / 24” 카운터 · 원근 회전 · PC 호버 때만 설명 패널 · 폰은 항상 · 클릭 → `instagram_url`). 격자 · 페이지 · 더 보기 없음. 시안 HTML과 Claude Code 프롬프트: `repo-seed/patches/BL-10_캐러셀_프롬프트.md`(격자 부분은 무시).
- **할 일**: `components/activity/activity-carousel.tsx`('use client', 데이터는 props, 가운데 ±6 가상화) · 서버 페이지에서 전체 공개 활동 + 대표 사진 ID 조회(`withCovers`) · `ActivityRowSchema`에 `instagram_url` · CSS는 `globals.css` 토큰만.
- **완료**: TC-03 + FN-P09a AC 1~4, 폰 Safari에서 드래그 · 탭 동작, `prefers-reduced-motion`에서 자동 이동 없음.

### BL-11 SCR-P04 상세
- **기능**: FN-P10 · P11(`PhotoSlider` · `ShareButton` · `generateMetadata` · sitemap). **완료**: TC-04 · TC-04a(카톡 미리보기).

### BL-12 SCR-P05 일정
- **기능**: FN-P12, `lib/hihigh.ts`(4초 제한 · zod passthrough 매핑). **선행**: D3 필드 확정. **완료**: TC-05.

### BL-13 SCR-P06 회비 내역
- **기능**: FN-P13, `finance_on` 게이트. **완료**: TC-06.

### BL-14 로그인 · 세션
- **기능**: FN-A01 · A02 — 기존 `lib/auth.ts`를 `lib/auth/*`(bcryptjs · jose · `pv` · `safeNext`, 90일)로 확장, `proxy.ts`(Next 16), `requireAdmin`, 로그아웃, 운영진 `noindex`. **완료**: TC-08 · TC-09.

### BL-15 활동 검수
- **기능**: FN-A03~A05 — 탭 · 부서 필터 · 공개 확인 창(가림 체크) · id 재조회 후 갱신 · 즉시 캐시 갱신 · 시트/폴더 링크. **완료**: TC-10.

### BL-16 사이트 설정
- **기능**: FN-A06 · A07 — 허용 키만, 필드 오류, 드라이브 링크 → ID. **완료**: TC-11.

### BL-17 자료함
- **기능**: FN-A08 — 양식함 탭(폴더 아코디언 · [열기] · [사본] · [수정] · [보관] · [드라이브 폴더]) · 자료 탭 · [+ 양식 추가] 다이얼로그(FN-A08a UI). `getTemplates()` 폴더 묶음. **선행**: BL-29(액션 · 초기 행). **완료**: TC-12 · TC-22 ③~⑤.

### BL-18 폼 자동화
- **기능**: FN-E01 — 자동화설계서 전체, `apps-script/` · clasp dev/운영, 폼 2개, 트리거 설치, 기존 Claude 예약 동기화 끄기 + **지원서 알림 `onApplicantChange`**(10장, 속성 2개, `installApplicantTrigger`). **완료**: TC-13 · TC-14 · TC-23 ①②.

### BL-19 HI-HIGH 코드 확보 · AWS
- **할 일**: 코드확보가이드 ①~④(1주차) · ⑤~⑦(8주차). **완료**: `v1.0-prod` 태그, README 자원 목록, 배포 리허설, 루트 계정 공용화(C2).

### BL-20 빈 상태 · 오류 · 모바일
- **할 일**: 모든 화면 빈 · 오류 · 로딩 상태, `/privacy`(보안 정책서 6장), 카카오톡 인앱 점검. **완료**: TC-15.

### BL-21 베타 · QA
- **할 일**: 운영진 2명 UAT(매뉴얼 없이 시나리오 S1 · S3 · S4), 수동 TC 전체, Lighthouse · axe. **완료**: QA 계획 6장 Go/No-Go 중 공개 조건 외 전부.

### BL-22 매뉴얼 · 인수인계
- **할 일**: 운영진 매뉴얼에 화면 캡처, 레포 `README` 운영 절차, 인수인계 체크리스트 빈 칸 채우기. **완료**: 차기 회장 후보가 매뉴얼만 보고 검수 · 설정 1회 수행.

### BL-23 공개
- **할 일**: 런북 7장 도메인 연결(`apply.hihigh.kr`은 선택), 부원 공지(인스타 · 단톡 · QR), 공개 후 1일 모니터링. **완료**: QA 계획 6장 Go/No-Go 전부 ✅.

### BL-24 SCR-P07 모집 · 지원 + SCR-A06 지원자 관리
- **할 일**: FN-P15 — `recruit/page.tsx`(접수 일정 표 `parseSchedule` · 양식 버튼 · 완료 화면), FN-P15a — `recruit/actions.ts` `submitApplicationAction`(multipart · honeypot · IP 10분 3건 · 중복 연락처 · `lib/google/drive.ts` `uploadFile` · `ensureTermFolder` · `lib/repo/applicants.ts` `appendApplicant`), `lib/schemas/applicant.ts`, 서비스 계정 범위 `drive.file` + `recruit/` 편집자 공유, `Applicants` 탭(dev · 운영), FN-A10 — `/admin/applicants`(기수 · 상태 탭 · 메모 · CSV · 30일 삭제 체크리스트 `purgeApplicantsAction`), 설정 화면 모집 묶음(허용 키: `recruit_schedule` · `recruit_notify_email` · `recruit_form_url` 폴백), 헤더 메뉴 조건 노출, 매뉴얼 4-1 확인. 구글폼 폴백 분기(`recruit_form_url` 있으면 버튼).
- **선행**: BL-05 · BL-14 · BL-18(메일). **완료**: TC-18 · TC-23 ③~⑤, 운영진이 매뉴얼만 보고 모집 열기 → 지원 1건 → 상태 변경 → 닫기 1회 수행.

### BL-25 `/apply` 리다이렉트
- **할 일**: `src/app/apply/route.ts` — `Config.apply_url`로 307, 쿼리 유지, 비면 HI-HIGH 기본 주소. 헤더 · 배너 · 일정의 신청 버튼을 `/apply`로.
- **완료**: TC-19.

### BL-26 한마디 — 액션 · repo · 운영진 관리
- **기능**: FN-P16(서버) · FN-A09 — `Voices` 탭 생성(dev · 운영), `lib/schemas/voice.ts` · `lib/rate-limit.ts`(honeypot · 쿠키 1분 · IP 10분 5건 · 일일 500건) · `lib/repo/voices.ts`(`getPublicVoices` · `listVoicesForAdmin` · `appendVoice`), `submitVoiceAction`(인증 없음, `voice_on` 확인), `/admin/voice`(탭 · 월 · 숨기기 · 메모 · 에이전트용 복사), `setVoiceHiddenAction` · `saveVoiceNoteAction`, 설정 `voice_on`, 단위 테스트(`VoiceInput` · `rate-limit`).
- **선행**: BL-05 · BL-14. **완료**: TC-21 ②~⑦, 운영진이 매뉴얼 4-2만 보고 숨기기 · 복사 수행.

### BL-27 한마디 — 작성 화면 · 모두의 한마디
- **기능**: FN-P16(UI) · FN-P17 — `/voice`(560px 카드 · `VoiceForm` 말풍선 3단계 · 글자 수 · 거절 문구 · 성공 말풍선 + [모두의 한마디 보기] · [하나 더 남기기]) · `/voice/wall`(`VoiceWall` 3열 · 2열 · 1열 그리드, 카드 360px, 8줄 접기, 종류 칩, [한마디 남기기], 50건 · 더 보기) · `KindChip` · 헤더 메뉴 조건 노출 · 꺼짐 화면. 1주차는 seed, BL-26 후 실제 액션 연결.
- **선행**: BL-06. **완료**: TC-21 ① ⑧, 카카오톡 인앱에서 3단계 완료까지 30초 이내.

### BL-28 FAQ 시트화
- **할 일**: FN-P18 — `Faq` 탭(dev · 운영, 초기 문항 9개 `[지원서 확인 후 채움]`) · `lib/schemas/faq.ts` · `lib/repo/faq.ts` `getFaq`(태그 `faq`) · `/faq` 기존 아코디언에 props 연결 · 홈 FAQ 카드 앞 3개 · `revalidateAllAction`에 `faq` · 자료함 T-016 링크.
- **선행**: BL-05. **완료**: TC-22 ①②.

### BL-29 양식함 액션 · 초기 행
- **할 일**: FN-A08a — `saveTemplateAction` · `archiveTemplateAction`(`requireAdmin` · zod · `nextTemplateId` · append/update) · `lib/schemas/template.ts`(category 자유 텍스트) · `lib/repo/templates.ts`(폴더 묶음 · 보관 분리 · 태그 `templates`) · Templates 초기 행 16개(데이터정의서 2.6) · 드라이브 `templates/<폴더>/` 7개 생성 + 파일 원본 올리기(리크루팅 4 · OT 2 · 회식 1) · 단위 테스트.
- **선행**: BL-05 · BL-14. **완료**: TC-22 ③~⑤.

## 변경 이력

| 버전 | 일자 | 내용 | 작성 |
| --- | --- | --- | --- |
| v2.0 | 2026-10-29 | 최초 작성 | 유승연 |
| v2.1 | 2026-11-01 | BL-01을 기존 레포 병합으로 교체, BL-24 모집 · BL-25 `/apply` 추가, CI에 빌드 포함, npm | 유승연 |
| v2.2 | 2026-11-01 | BL-26 · BL-27 한마디 추가 | 유승연 |
| v2.3 | 2026-11-01 | BL-01에 `codex/green-brand` 선합병 · 첫 화면 유지 조건 | 유승연 |
| v2.4 | 2026-11-02 | BL-10 캐러셀만 8h, BL-17 양식함 6h, BL-18 +메일 11h, BL-24 사이트 제출 · 지원자 관리 10h(A), BL-27 화면 분리, BL-28 FAQ · BL-29 양식함 액션 추가 | 유승연 |
