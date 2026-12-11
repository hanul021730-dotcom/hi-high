# GitHub 이슈 백로그

| 항목 | 내용 |
| --- | --- |
| 문서 ID | PM-02 |
| 버전 | v2.3 |
| 사용법 | 병합 PR 1~3 머지 후 Claude Code에 “`docs/05_일정관리/02_GitHub_이슈백로그.md`의 BL-01~BL-27을 gh로 이슈 생성해 줘(라벨 · 마일스톤 포함, 먼저 목록만 보여주고 내가 승인하면 생성)”라고 요청 |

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
| BL-10 | SCR-P03 활동 아카이브 | B | public P0 | M2 | 6h |
| BL-11 | SCR-P04 활동 상세 + OG + 공유 | B | public P0 | M2 | 8h |
| BL-12 | SCR-P05 일정 + HI-HIGH 연동 | B | public P0 | M2 | 8h |
| BL-13 | SCR-P06 월별 회비 내역 | A(→B 가능) | public P0 | M3 | 4h |
| BL-14 | SCR-A01 로그인 · 세션 · 미들웨어 | A | admin P0 | M2 | 6h |
| BL-15 | SCR-A02 활동 검수 · 공개 전환 | A | admin P0 | M2 | 6h |
| BL-16 | SCR-A03 사이트 설정 · 즉시 반영 | A | admin P0 | M2 | 5h |
| BL-17 | SCR-A04 자료함 | A | admin P0 | M2 | 3h |
| BL-18 | FN-E01 활동 제출 폼 자동화(Apps Script) | A | automation P0 | M2 | 10h |
| BL-19 | HI-HIGH 신청 사이트 코드 확보 · AWS 정리 | A | infra P0 | M0 · M3 | 6h |
| BL-20 | 빈 상태 · 오류 · `/privacy` · 모바일 다듬기 | B | qa P0 | M3 | 4h |
| BL-21 | 운영진 베타 · 수동 QA · Lighthouse | A · B | qa P0 | M3 | 6h |
| BL-22 | 운영진 매뉴얼 캡처 · 인수인계 문서 확정 | A | docs P0 | M3 | 6h |
| BL-23 | 도메인 구매 · 연결 · 공개 | A · B | infra P0 | M4 | 3h |
| BL-24 | SCR-P07 모집 · 지원 + 설정 모집 묶음 + 지원서 제출 폼 원본 | B | public P0 | M2.5 | 4h |
| BL-25 | `/apply` → HI-HIGH 리다이렉트 라우트 | B | public P0 | M0 | 0.5h |
| BL-26 | 한마디 제출 액션 · 봇 방지 · repo · `/admin/voice` 관리 | A | admin data P0 | M2.5 | 8h |
| BL-27 | SCR-P08 한마디 3단계 폼 UI · 공개 벽 → BL-37로 분리 | B | public P0 | M2.5 | 5h |
| BL-28 | FN-P18 활동 갤러리 데이터 — `instagram_url` 열 · zod · 운영진 입력 · 폼 문항 9 · `getGalleryActivities` | A | public P1 | M3 | 3h |
| BL-29 | SCR-P03a 활동 갤러리 UI — 드래그 트랙 · 호버 펼침 · 안내 알약 · 홈 섹션 | B | public P1 | M3 | 8h |
| BL-30 | 활동 갤러리 모바일 탭 · 키보드 · reduced-motion · 성능(48장 lazy) QA | B | public P1 | M3 | 3h |
| BL-31 | 활동 아카이브 카드를 갤러리 카드로 통일(GalleryCard grid 변형 · 제목은 상세 링크) | B | public P1 | M3 | 3h |
| BL-32 | 자료함 편집 — 양식함 · 인수인계 묶음, 화면에서 링크 추가 · 수정 · 보관(Templates 시트 쓰기) | A | admin P1 | M3 | 4h |
| BL-33 | 정산 장부 — 모임통장 정산 프로그램을 /admin/ledger에 내장(운영진 전용, 브라우저 저장 + JSON 백업) | A | admin P1 | M3 | 3h |
| BL-34 | 활동 상세 완성(SCR-P04) — 사진 슬라이드 · 공유 버튼 · 같은 부서 3건 · 저작권 · og:description | B | public P0 | M3 | 4h |
| BL-35 | SCR-P03 대표 사진 캐러셀(FN-P09a, 승인 시안) — BL-31 격자 펼침 카드를 대체. **11/02 결정으로 격자 삭제: 캐러셀만 · 필터된 전체 활동 · "3 / 24" 카운터 · 사진 옆 설명** | B | public P0 | M3 | 10h |
| BL-37 | SCR-P08 한마디 작성 전용(560px 카드) · SCR-P08-1 `/voice/wall` 벽(3열) 분리 — OneDrive v2.4 | B | public P0 | M2.5 | 5h |
| BL-36 | SCR-P10 FAQ 시트화(`Faq` 탭 · `getFaq` · 초기 문항 9개, FN-P19) — OneDrive 백로그의 BL-28 | B | public P0 | M2 | 3h |
| BL-38 | SCR-A04 양식함 — 폴더 아코디언(category 자유 폴더명) · 자료 탭 · 화면 추가 · 수정 · 보관/되살리기(FN-A08a) — OneDrive의 BL-17 · BL-29 | A | admin P0 | M2 | 6h |
| BL-39 | SCR-P07 모집 재설계(접수 일정 · 사이트 제출 폼 · 완료 화면) + FN-P15a 드라이브 업로드 · Applicants · 알림 메일 + SCR-A07 지원자 관리(FN-A11) — OneDrive의 BL-24 · 29. 1지망 칸 없음 | A | public admin P0 | M2.5 | 10h |
| BL-40 | FN-P15a 지원서 파일을 **AWS S3 직접 업로드**로(ADR-17) — prepare → 브라우저 PUT → complete, 20MB, IP 10분 10건, 운영진 내려받기 `/admin/applicants/file/{id}`, 서비스 계정의 드라이브 쓰기 삭제. **접수 뒤 드라이브 `{기수}기/`로 자동 복사**(Apps Script 창구) · 재복사 버튼. 리스크: `docs/04_운영/05_지원서_사이트제출_리스크.md` | A | public admin P0 | M2.5 | 8h |
| BL-41 | 지원서 저장소 운영 준비(사람이 할 일) — S3 버킷 · CORS · 수명 주기 · IAM 사용자 · Vercel `RECRUIT_S3_*`(`06_AWS_S3_지원서저장소_설정.md`), Apps Script `SiteUpload.gs` 새 버전 배포 · `APPS_SCRIPT_UPLOAD_*` · 설정의 드라이브 지원서 폴더(7-1), `installApplicantTrigger`, TC-18 · TC-24 · TC-25 실제 테스트(휴대폰 · 인앱 포함), 운영 시트 `Applicants` 탭 | A | ops P0 | M2.5 | 2h |
| BL-42 | 폴더 3곳(`C:\dev\hihigh` · `%USERPROFILE%\hihigh` · OneDrive `하이하이 웹`)을 `C:\dev\hihigh` 하나로 정리 — 옛 클론의 미푸시 커밋 구조, OneDrive 문서 대조 · 기록 보관, 변화 내역 요약. 단계: `04_다음_작업_순서.md` A장 | A | ops P0 | M3 | 5h |
| BL-43 | 인수인계 자료(섭외처 연락처 · 활동/컨택 유의점 · 이전 예산안) — **활동별 폴더 + 폴더 메모(Notes 탭, /admin/resources에서 작성) + 파일은 드라이브 링크**(예산안도 활동별 파일로) (B-1, FN-A08b) | A | admin P1 | M3 | 2h |
| BL-44 | 푸터 CONTACT를 네이버 카페 링크로, 설정에서 수정(Config `cafe_url`) (B-2) | B | public P1 | M3 | 2h |
| BL-45 | FAQ 4개 카테고리(지원 · 활동 · 부서 · 기타) 표시 + 문항 31개 · 답변 입력(`Faq.category` 열) (B-3) | B | public P0 | M3 | 5h |
| BL-46 | 휴대폰 화면 점검 상시 규칙 — 잘림 · 이상한 줄바꿈 확인을 `CLAUDE.md` · PR 템플릿에 명시 (B-4) | A | rules P0 | M3 | 0.5h |
| BL-47 | 공지사항 — 커뮤니티 묶음, 설정에서 탭 켜고 끔(`notices_on`), 켜면 글쓰기 · 끄면 보관만. 예약 번호 SCR-P11 · FN-P20 · SCR-A10 · FN-A14 (B-5) | A · B | public admin P2 | M4 | 10h |
| BL-48 | 버그: 첫 화면 HI-HIGH 글자가 휴대폰의 일부 브라우저에서 안 보임 — 재현 후 기본 색 글자 + 지원 브라우저에서만 효과 (B-6) | B | public P0 | M3 | 3h |
| BL-49 | 홈 부서 모션 · 지표 그래프 모션 건너뛰기 버튼 (B-7) | B | public P1 | M3 | 3h |
| BL-50 | 로드맵에 10기(2025 하반기) ~ 12기(2026 하반기) 지난 일정 80줄 — 시트 `Roadmap` 탭, 기수별 · 달별 보기, 다음 운영진 참고용 (C장) | A · B | public P1 | M3 | 8h |
| BL-51 | 문서의 옛 내용 정리 — 구글폼 기준으로 남은 설명(서비스기획서 D7 · 요구사항 제약 · ADR 3장 등), 모집 메뉴 노출 규칙 불일치, 코드규칙서 디렉터리 트리, 루트 README 개인정보 문구, WBS. 목록: `04_다음_작업_순서.md` D장 | A | docs P1 | M4 | 3h |
| BL-59 | 파비콘 · 웹앱 — 흰 바탕 + 손 로고 아이콘(탭 · 아이폰 홈 화면 · 안드로이드), `manifest.webmanifest`로 홈 화면에 추가하면 주소창 없이 열림. 오프라인 · 푸시 알림(서비스 워커)은 넣지 않음 (FN-C01a) | A | public P2 | M4 | 1h |
| BL-60 | SCR-A04 자료함 — 폴더 안에서 바로 양식 추가([＋ 이 폴더에 양식 추가]) · 메모를 보기 편한 카드로(긴 메모 접기) (FN-A08a · A08b) | A | admin P1 | M4 | 2h |
| BL-76 | SCR-A15 인사이트 — 월별 인스타 반응 · 팔로워(Apps Script `Insights.gs` 매일 기록, ADR-27) · 기수별 지원자 비교 · 지난 기수 지원자 수 입력 (FN-A19) | A | admin P2 | M4 | 4h |
| BL-77 | SCR-P01 홈 — 부서 소개 앞 ‘이런 분들을 환영해요’ 목록 (FN-P01) | B | home P2 | M4 | 1h |
| BL-78 | SCR-P01 · SCR-A03 후기 — 부서 후기 대신 활동 참여자 후기(봉사 · 버킷, 활동 이름) (FN-P01 · FN-A13) | B | home P2 | M4 | 2h |
| BL-79 | 운영진 공통 — 오른쪽 위 계정 줄, 휴대폰 한 줄 메뉴 · 메뉴 판, 머리 · 필터 · 목록 정리 (FN-A02) | A | admin P2 | M4 | 3h |
| BL-80 | SCR-P01 홈 — 부서 소개 앞 ‘하이하이만의 차별점’(신청 관리 시스템 · 매주 활동, 화면 그림) (FN-P01) | B | home P2 | M4 | 1h |
| BL-82 | SCR-P01 홈 — 차별점 03(타 대학생 교류, 사진 자리) · 04(나의 성장 · 하이새) 추가 (FN-P01) | B | home P2 | M4 | 1h |
| BL-83 | 운영진 화면 폰 정리 — 폰에서 [삭제됨] 탭 · 부서 버튼 · 흰 제목 줄 숨김, 한마디 연 · 월 고르기, FAQ [수정] 안에 숨기기 · 삭제, 활동 쓰기 · 수정 [×] (FN-A02 · A03 · A09 · A12 · A15) | A | admin P2 | M4 | 2h |
| BL-84 | SCR-A08 인스타 사진 가져오기 — 가져온 사진은 홍보부 드라이브 폴더(FOLDER_INSTAGRAM)에 저장(활동 폴더를 그 아래로) (FN-A12) | A | admin P2 | M4 | 1h |
| BL-85 | SCR-A06 정산 프로그램 폰 화면 — 아래 탭, 가리지 않는 선택 막대, 끌어 고르기, 되돌리기, 큰 공지문 복사 (FN-A10) | A | admin P2 | M4 | 3h |
| BL-86 | 사진 폴더 속성을 `FOLDER_ARCHIVE` 하나로 — 사이트 활동 폴더는 아카이브 / {현재 기수}기 / 홍보부, 폴더 옮기기 없앰(BL-84 대체) (FN-A12) | A | admin P2 | M4 | 2h |
| BL-87 | 활동 제출 구글폼 · 폼 자동화(FN-E01) 종료 — `Code.gs` 폼 처리 삭제, 사진 창구는 `FOLDER_ARCHIVE`만, 문서 정리 | A | admin P2 | M4 | 2h |
| BL-88 | 정산 프로그램 폰 화면 — 아래 탭 높이 1.5배, 목록을 내리면 위 연두색 칸 접힘(월 선택 · ⋯ 메뉴만 남김) | A | admin P2 | M4 | 1h |
| BL-89 | 지원자 관리 접수 점검 — 저장소 파일 · 접수 기록 · 드라이브 사본 맞춰 보기, 빠진 사본 차례로 다시 복사 (FN-A11a) | A | admin P1 | M4 | 3h |
| BL-83(성현) | SCR-A15 인사이트 — 기수별 활동 신청 추이(신청 사이트 `GET /stats/seasons`) (FN-A19a) | A | admin P2 | M4 | 2h |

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

### BL-10 SCR-P03 아카이브
- **기능**: FN-P09(URL 쿼리 필터 · 12건 페이지). **완료**: TC-03.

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
- **기능**: FN-A08 + Templates 초기 행 입력. **완료**: TC-12.

### BL-18 폼 자동화
- **기능**: FN-E01 — 자동화설계서 전체, `apps-script/` · clasp dev/운영, 폼 2개, 트리거 설치, 기존 Claude 예약 동기화 끄기. **완료**: TC-13 · TC-14.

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

### BL-24 SCR-P07 모집 · 지원
- **할 일**: FN-P15 — `recruit/page.tsx` · `RecruitCta`, 헤더 메뉴 조건 노출, 설정 화면 모집 묶음(FN-A06 허용 키 6개), 지원서 제출 폼 원본(데이터정의서 4.1) · `templates/` 양식 · `recruit/` 폴더 · Templates 초기 행, 운영진 매뉴얼 4-1 확인.
- **완료**: TC-18, 운영진이 매뉴얼만 보고 모집 열기 → 닫기 1회 수행.

### BL-25 `/apply` 리다이렉트
- **할 일**: `src/app/apply/route.ts` — `Config.apply_url`로 307, 쿼리 유지, 비면 HI-HIGH 기본 주소. 헤더 · 배너 · 일정의 신청 버튼을 `/apply`로.
- **완료**: TC-19.

### BL-26 한마디 — 액션 · repo · 운영진 관리
- **기능**: FN-P16(서버) · FN-A09 — `Voices` 탭 생성(dev · 운영), `lib/schemas/voice.ts` · `lib/rate-limit.ts`(honeypot · 쿠키 1분 · IP 10분 5건 · 일일 500건) · `lib/repo/voices.ts`(`getPublicVoices` · `listVoicesForAdmin` · `appendVoice`), `submitVoiceAction`(인증 없음, `voice_on` 확인), `/admin/voice`(탭 · 월 · 숨기기 · 메모 · 에이전트용 복사), `setVoiceHiddenAction` · `saveVoiceNoteAction`, 설정 `voice_on`, 단위 테스트(`VoiceInput` · `rate-limit`).
- **선행**: BL-05 · BL-14. **완료**: TC-21 ②~⑦, 운영진이 매뉴얼 4-2만 보고 숨기기 · 복사 수행.

### BL-27 한마디 — 3단계 폼 UI · 공개 벽
- **기능**: FN-P16(UI) · FN-P17 — `VoiceForm`(말풍선 3단계, 글자 수, 거절 문구, 성공 말풍선) · `VoiceWall`(카드 · 종류 칩 필터 · 50건 · 더 보기) · `KindChip` · 헤더 메뉴 조건 노출 · 꺼짐 화면. 1주차는 seed, BL-26 후 실제 액션 연결.
- **선행**: BL-06. **완료**: TC-21 ①, 카카오톡 인앱에서 3단계 완료까지 30초 이내.


### BL-28 활동 갤러리 데이터 (FN-P18)
- Activities 탭 `instagram_url` 열 추가(데이터정의서 2.4 · 폼 문항 9), `ActivityRowSchema`에 `url("")`, 운영진 활동 화면에 입력칸, `lib/repo/activities.ts`에 `getGalleryActivities(limit=12)`(사진 ≤4장 포함). Apps Script `QUESTION`에 문항 매핑.
- 완료 조건: 시트에 링크를 넣으면 repo 결과에 `instagramUrl`이 실리고, 비면 `null`.

### BL-29 활동 갤러리 UI (SCR-P03a)
- `components/activity/gallery.tsx`(`'use client'`) + `gallery-card.tsx`, 홈 섹션 배치. CSS scroll-snap + pointer 드래그(8px 임계), `:hover` · `:focus-within` · `[data-open]` 펼침, 스태거 60ms. 라이브러리 금지(ADR-16).
- 완료 조건: FN-P18 AC 전부, 홈 빌드 결과가 ○(정적) 유지.

### BL-30 활동 갤러리 QA
- 모바일 탭 2단계, 키보드 포커스 펼침, `prefers-reduced-motion`, 이미지 48장 lazy · 첫 2장 eager, 사진 1장 · 0장 · 활동 0건 상태.

## 변경 이력

| 버전 | 일자 | 내용 | 작성 |
| --- | --- | --- | --- |
| v2.0 | 2026-10-29 | 최초 작성 | 유승연 |
| v2.1 | 2026-11-01 | BL-01을 기존 레포 병합으로 교체, BL-24 모집 · BL-25 `/apply` 추가, CI에 빌드 포함, npm | 유승연 |
| v2.2 | 2026-11-01 | BL-26 · BL-27 한마디 추가 | 유승연 |
| v2.3 | 2026-11-01 | BL-01에 `codex/green-brand` 선합병 · 첫 화면 유지 조건 | 유승연 |
| v2.4 | 2026-11-04 | BL-35를 캐러셀만(격자 · 페이지 없음, 카운터, 사진 옆 설명)으로 갱신 | 유승연 |
| v2.5 | 2026-11-04 | BL-36 FAQ 시트화 추가 | 유승연 |
| v2.6 | 2026-11-04 | BL-38 양식함 폴더 | 유승연 |
| v2.7 | 2026-11-04 | BL-39 모집 사이트 제출 · 지원자 관리 | 유승연 |
| v2.8 | 2026-11-06 | BL-40 · BL-41 지원서 사이트 제출 리스크 대응 추가 | 유승연 · Claude |
| v2.9 | 2026-11-06 | BL-40을 S3 직접 업로드로, BL-41을 저장소 운영 준비로 다시 씀 | 유승연 · Claude |
| v2.10 | 2026-11-06 | BL-40 · BL-41에 드라이브 자동 복사 반영 | 유승연 · Claude |
| v2.11 | 2026-11-06 | BL-42 ~ BL-50 추가(폴더 정리 · 인수인계 자료 · 카페 링크 · FAQ · 휴대폰 점검 · 공지사항 · 첫 화면 글자 버그 · 모션 건너뛰기 · 로드맵). 원문과 순서는 `04_다음_작업_순서.md` | 유승연 · Claude |
| v2.12 | 2026-11-06 | BL-51 문서의 옛 내용 정리 추가 | 유승연 · Claude |
| v2.13 | 2026-11-06 | BL-43 방식 변경: 별도 인수인계 묶음 대신 활동별 폴더 메모 | 유승연 · Claude |
| v2.14 | 2026-11-06 | BL-50 구현(Roadmap 탭 · FN-P12a). 종류 분류는 기수별 보기에 칩으로 | 유승연 · Claude |
| v2.15 | 2026-11-06 | BL-45 구현(FAQ category · 31문항 · 운영진 FAQ 관리 FN-A15) | 유승연 · Claude |
| v2.16 | 2026-11-06 | BL-47 구현(공지사항 게시판 · 커뮤니티 메뉴 · 설정 스위치) | 유승연 · Claude |
| v2.17 | 2026-11-16 | BL-59 파비콘 · 웹앱 추가(FN-C01a) | 유승연 · Claude |
| v2.18 | 2026-11-17 | BL-60 자료함 폴더 안 양식 추가 · 메모 카드 추가 | 유승연 · Claude |
| v2.19 | 2026-11-20 | BL-76 운영진 인사이트 추가 | 김성현 · Claude |
| v2.20 | 2026-11-20 | BL-77 홈 ‘이런 분들을 환영해요’ 추가 | 김성현 · Claude |
| v2.21 | 2026-11-20 | BL-78 활동 후기로 교체 | 김성현 · Claude |
| v2.22 | 2026-11-20 | BL-79 운영진 화면 휴대폰 정리 | 김성현 · Claude |
| v2.23 | 2026-11-23 | BL-80 홈 ‘하이하이만의 차별점’ 추가 | 김성현 · Claude |
| v2.24 | 2026-11-26 | BL-83 운영진 화면 폰 정리 추가 | 유승연 · Claude |
| v2.25 | 2026-11-26 | BL-84 인스타 사진을 홍보부 폴더에 저장 추가 | 유승연 · Claude |
| v2.25b | 2026-11-26 | BL-85 정산 프로그램 폰 화면 추가 | 유승연 · Claude |
| v2.26 | 2026-11-27 | BL-86 사진 폴더를 아카이브 하나로 추가 | 유승연 · Claude |
| v2.27 | 2026-11-27 | BL-87 활동 제출 폼 종료 추가 | 유승연 · Claude |
| v2.28 | 2026-11-27 | BL-88 정산 폰 화면 탭 · 위 칸 접힘 추가 | 유승연 · Claude |
| v2.25(성현) | 2026-11-27 | BL-83 인사이트 기수별 활동 신청 추이 추가(BL-82는 PR #25) | 김성현 · Claude |
| v2.29 | 2026-12-02 | 친구 저장소 `main` 병합: BL-82(차별점 03 · 04), BL-83(성현)(인사이트 기수별 신청 추이) 줄 추가 — BL-83 번호가 포크의 운영진 폰 정리와 겹쳐 ‘(성현)’으로 구분 | 유승연 · Claude |
| v2.30 | 2026-12-11 | BL-89 접수 점검 추가 | 유승연 · Claude |
