# API · 인터페이스 명세서

| 항목 | 내용 |
| --- | --- |
| 문서 ID | DSGN-03 |
| 버전 | v2.2 |
| 작성 | 유승연 |
| 최종 수정 | 2026-11-01 |
| 확정 필요 | 3.3 HI-HIGH 응답 필드 — 설계 D3에서 `index.mjs` 보고 확정 |

## 0. 인터페이스 종류

| 종류 | 용도 | 인증 | 위치 |
| --- | --- | --- | --- |
| 데이터 함수(repo) | 서버 컴포넌트가 데이터를 읽는 유일한 통로 | — (서버 전용) | `src/lib/repo/*` |
| Server Action | 운영진 쓰기(로그인 · 공개 전환 · 설정 저장 · 즉시 반영 · 한마디 관리) | 액션마다 `requireAdmin()` | `src/app/admin/**/actions.ts` |
| Server Action(공개) | 한마디 제출 — 인증 없는 쓰기 | 없음 (봇 방지 3중) | `src/app/(public)/voice/actions.ts` |
| Server Action(공개) | 모집 소식 알림 신청 — 이메일 1개를 `RecruitAlerts`에 추가 | 없음 (봇 방지 3중) | `src/app/(public)/recruit/actions.ts` |
| Server Action(공개) | 지원서 제출(확인 → 접수) — 인증 없는 쓰기. 파일은 브라우저가 S3로 직접 | 없음 (봇 방지 · 서명된 접수표) | `src/app/(public)/recruit/actions.ts` |
| Route Handler | 이미지 중계 · 외부 재검증 훅 | 없음 / 비밀 헤더 | `src/app/api/**/route.ts` |
| 외부 API | Google Sheets · Drive · HI-HIGH | 서비스 계정 / 없음 | `src/lib/google/*` · `src/lib/hihigh.ts` |

## 1. 데이터 함수 (server-only)

| 함수 | 반환 | 캐시 | 비고 |
| --- | --- | --- | --- |
| `getSiteConfig()` | `SiteConfig` | 600초 · `config` | 없는 키는 기본값 |
| `getStaff()` | `{ current: Staff[]; past: Record<number, Staff[]> }` | 600초 · `staff`, `config` | `current_term` 기준 분리 |
| `getHistory()` | `HistoryItem[]` | 600초 · `history` | 연도 내림차순 |
| `getPublishedActivities({ dept?, year? })` | `{ items: ActivitySummary[]; total: number; years: number[] }` | 600초 · `activities` | 페이지 없음 — 필터된 전체(홈 부서 소개 · sitemap). `ActivitySummary`에 `participants` · `excerpt`(후기 앞 120자) 포함 |
| `getPublishedActivity(id)` | `ActivityDetail \| null` | 600초 · `activities` | 비공개 · 삭제는 `null` |
| `getActivityPhotos(folderId)` | `DrivePhoto[]` | 600초 · `drive` | 이미지만, 이름순, 전부(페이지 넘김) |
| `getGalleryActivities(limit=12)` | `GalleryActivity[]` | 600초 · `activities`, `drive` | FN-P18. 사진 ≤4(대표 먼저) · `instagramUrl`. 사진 0장 활동 제외, 미연결이면 `[]` |
| `getActivityStats()` | `{ publishedCount: number }` | 600초 · `activities` | |
| `getUpcomingSchedule()` | `ScheduleItem[]` | 600초 · `schedule` | 실패 시 `throw` → 영역에서 처리 |
| `getPublishedLedgerMonths()` / `getLedger(month)` | `string[]` / `LedgerEntry \| null` | 600초 · `ledger` | |
| `getTemplates()` | `TemplateItem[]` | 없음 | 보관하지 않은 양식 전체(모집 화면이 지원서 양식을 찾을 때) |
| `getTemplateBoard()` | `{ folders: { name: string; items: TemplateItem[] }[]; resources: TemplateItem[]; archived: TemplateItem[] }` | 없음 | 운영진 전용. `category`(폴더명)별 묶음, 폴더 순서 = 폴더 안 최소 `order` |
| `getFaq()` | `FaqItem[]` | 600초 · `faq` | `published=TRUE`, `order` 오름차순, 항목마다 `category`(지원 · 활동 · 부서 · 기타, 없으면 기타). `Faq` 탭이 없으면 기존 6문항 |
| `getPublicNotices()` · `getPublicNotice(id)` | `Notice[]` · `Notice \| null` | 600초 · `notices` | `hidden=FALSE`, 고정 먼저 · 최신순. 탭이 없거나 읽기 실패면 빈 목록. 호출하는 화면이 `notices_on`을 확인한다 |
| `listApplicantsForAdmin({ term, status })` | `{ items: Applicant[]; counts; terms; purged }` | 없음 | 운영진 전용(FN-A11). `getRawConfig()`로 `recruit_purged_{기수}` 확인 |
| `listActivitiesForAdmin({ tab, dept? })` | `{ items: AdminActivity[]; counts: { pending; published; deleted } }` | 없음 | 운영진 전용 |
| `getPublicVoices({ page?, kind? })` | `{ items: Voice[]; total: number }` | 600초 · `voices` | `scope=public` · `hidden=FALSE`, 최신순 50건 |
| `listVoicesForAdmin({ scope, month })` | `{ items: AdminVoice[]; counts: { staff; public }; months: string[] }` | 없음 | 운영진 전용, 숨김 포함 |
| `appendVoice(row)` | `{ id }` | — | **Voices 탭에만** 쓰는 append. 다른 탭 append는 이 파일에서 금지 |
| `registerApplicant({ term, name, contact, key, size })` | `{ status, id? }` | — | **Applicants 탭에만** append(인증 없는 쓰기). 저장소의 파일 크기 확인 · 중복 확인 뒤에만 |
| `isAllowedImage(fileId)` | `boolean` | (위 캐시 재사용) | 이미지 중계 허용 목록 |

## 2. Server Actions (운영진)

공통 응답 형식:

```ts
type ActionResult<T = undefined> =
  | { ok: true; data?: T }
  | { ok: false; code: 'UNAUTHORIZED' | 'VALIDATION' | 'NOT_FOUND' | 'CONFLICT' | 'UPSTREAM'; message: string; fieldErrors?: Record<string, string> };
```

### 2.1 `loginAction(prevState, formData)` — FN-A01

| 입력 | `password: string(1~200)`, `next?: string` (`/admin`으로 시작하는 경로만) |
| --- | --- |
| 처리 | 1초 지연 → `bcrypt.compare(password, base64해독(ADMIN_PASSWORD_HASH_B64))` → 성공 시 쿠키 발급 후 `redirect(next ?? '/admin/activities')` |
| 쿠키 | 이름 `hh_admin` · 값 JWT(HS256, `SESSION_SECRET`) `{ role: 'admin', pv, iat, exp }` · HttpOnly · Secure · SameSite=Lax · Path=`/` · 90일 |
| `pv` | `sha256(해독한 해시)` 앞 12자 — 비밀번호를 바꾸면 기존 쿠키가 무효 |
| 실패 | `{ ok:false, code:'UNAUTHORIZED', message:'비밀번호가 맞지 않아요. 회장에게 확인해 주세요.' }` |

### 2.2 `logoutAction()` — FN-A02
쿠키 삭제 → `redirect('/admin/login')`.

### 2.3 `setActivityPublishedAction({ id, published, faceCheckConfirmed })` — FN-A04

| 입력 검증 | `id` 형식 `A-YYYYMMDD-xxxx`, `published: boolean`, 공개일 때 `faceCheckConfirmed === true` 필수 |
| --- | --- |
| 처리 | `requireAdmin()` → Activities에서 `id` 행 재조회 → 없으면 `NOT_FOUND`(“시트가 바뀌었어요…”) → `published` · `updated_at` 셀만 `values.batchUpdate` → `revalidateTag('activities')`, `revalidateTag('drive')` |
| 성공 | `{ ok:true, data:{ id, published } }` |

### 2.3a `setActivityInstagramUrlAction({ id, instagramUrl })` — FN-P18

| 입력 검증 | `id` 형식, `instagramUrl`은 빈 값(지우기) 또는 `https://www.instagram.com/p|reel/…` — 다른 주소는 `VALIDATION`. 추적 파라미터는 떼고 저장 |
| --- | --- |
| 처리 | `requireAdmin()` → Activities 헤더에 `instagram_url` 열이 없으면 `UPSTREAM`(열 추가 안내) → `id` 행 재조회 → `instagram_url` · `updated_at` 셀 갱신 → `invalidate(activities)` |
| 성공 | `{ ok:true, data:{ id, instagramUrl } }`. 폼 어댑터 `setInstagramUrlFormAction`은 `/admin/activities?tab&msg|error`로 |

### 2.4 `saveSettingsAction(prevState, formData)` — FN-A06

| 허용 키 | `about_text`(≤4000, 홈 About 문단 · 소개 페이지) · `member_count`(0~999) · `total_member_count`(≤20자 글자 가능, 빈칸=기수별 합계) · `founded_year`(1900~2100, 빈칸=0) · `current_term`(0~999, 빈칸=0) · `term_member_counts`(쉼표로 이은 숫자, ≤400) · `mvp_month`(YYYY-MM) · `mvp_name`(≤20) · `mvp_dept`(Dept) · `mvp_reason`(≤60) · `apply_url`(https) · `instagram_url`(https) · `finance_on` · `recruit_on` · `recruit_term`(1~999) · `recruit_period`(≤40) · `recruit_text`(≤1000) · `recruit_form_url`(https) · `recruit_file_url`(https) · `voice_on` · `recruit_schedule`(≤600, 줄마다 `단계|기간`) · `recruit_notify_email`(email) · `recruit_next_notice`(≤80) · `recruit_folder_id`(드라이브 링크 또는 ID → ID 추출) · `notices_on`(체크박스, 공지사항 게시판) |
| --- | --- |
| 처리 | `requireAdmin()` → zod 검증(실패 시 `fieldErrors`) → Config에서 키별 행 찾기(없으면 행 추가) → 바뀐 값만 `values.batchUpdate` → `revalidateTag('config')` |
| 허용 외 키 | 무시 (클라이언트가 보낸 임의 키로 Config를 덮어쓰지 못하게) |

### 2.5 `submitVoiceAction(input)` — FN-P16 (인증 없음)

| 입력 | `kind`(VoiceKind) · `scope`(`public` \| `staff`) · `body`(10~500자, 연락처 패턴 거절) · `website`(honeypot, 비어 있어야 함) |
| --- | --- |
| 전제 | `getSiteConfig().voiceOn === true` 아니면 `{ ok:false, code:'VALIDATION', message:'지금은 한마디를 받지 않아요' }` |
| 봇 방지 | ① `website`에 값 → `{ ok:true }`만 반환(저장 안 함) ② 쿠키 `hh_voice_ts`(60초) 있으면 `CONFLICT` “잠시 후 다시 남겨 주세요(1분)” ③ 모듈 메모리 `Map<ip, timestamps[]>` 10분 5건 초과면 `CONFLICT`(IP는 `x-forwarded-for` 첫 값, 메모리에만) |
| 처리 | zod `VoiceInput` → `appendVoice({ id, created_at(KST), kind, scope, body, hidden:'FALSE', note:'', month })` → 쿠키 설정 → `scope=public`이면 `invalidate('voices')` |
| 성공 | `{ ok:true, data:{ id, scope } }` |
| 실패 | 시트 오류 → `UPSTREAM` “잠시 후 다시 시도해 주세요” |

### 2.5a `subscribeRecruitAlertAction(input)` — FN-P15 사전 알림 (인증 없음) — 2026-11-15 삭제

> 모집 알림이 카카오톡 채널로 바뀌어 이 액션과 폼 어댑터를 코드에서 지웠다. 아래는 지난 기록.

| 입력 | `email`(이메일 형식, ≤120자, 소문자 정규화) · `website`(honeypot, 비어 있어야 함) |
| --- | --- |
| 봇 방지 | ① `website`에 값 → `{ ok:true }`만 반환(저장 안 함) ② 쿠키 `hh_recruit_ts`(60초, path `/recruit`) 있으면 `CONFLICT` ③ 모듈 메모리 IP당 10분 5건 초과면 `CONFLICT` (`lib/rate-limit.ts`, 한마디와 공유) |
| 처리 | zod → 시트 미연결이면 `UPSTREAM` “예시 데이터 모드” → `addRecruitAlert({ email, term: Config.recruit_term })`(같은 이메일 있으면 `added:false`) → 쿠키 설정 |
| 성공 | `{ ok:true, data:{ added } }`. 폼 어댑터 `subscribeRecruitAlertFormAction`은 `/recruit?alert=ok|dup`로 리다이렉트 |
| 실패 | `VALIDATION`(이메일 형식) · `UPSTREAM`(시트 오류) → `/recruit?alert=error&msg=…` |

### 2.6 `setVoiceHiddenAction({ id, hidden })` · `saveVoiceNoteAction({ id, note })` — FN-A09
`requireAdmin()` → `id` 형식 `V-YYYYMMDD-xxxx` → 행 재조회(`NOT_FOUND`) → `hidden` 또는 `note` 셀만 갱신 → `invalidate('voices')`.

### 2.7 `revalidateAllAction()` — FN-A07
`requireAdmin()` → `config` · `staff` · `history` · `activities` · `drive` · `ledger` · `schedule` · `voices` · `faq` 태그 전부 갱신.

### 2.8 `saveTemplateAction(input)` · `archiveTemplateAction({ id, archived })` — FN-A08a

| 입력 | `id?`(없으면 추가) · `category`(폴더명 1~30) · `title`(≤60) · `description`(≤120) · `kind`(TemplateKind) · `url`(https) · `copy_url?`(https) · `owner_dept?`(≤20) · `order?`(정수) |
| --- | --- |
| 처리 | `requireAdmin()` → zod → 추가: `id` = `T-{max+1, 3자리}` · `archived=FALSE` → `appendRow('Templates')`. 수정: `id`로 행 재조회(`NOT_FOUND`) → 바뀐 셀만 `batchUpdate` → `invalidate('templates')` |
| 보관 | `archiveTemplateAction`: `archived` 셀만 갱신 |

### 2.8a `saveNoteAction(input)` · `archiveNoteAction({ id, archived })` — FN-A08b

| 입력 | `id?`(없으면 추가) · `category`(폴더명 1~30) · `title`(≤80) · `body`(≤3000) |
| --- | --- |
| 처리 | `requireAdmin()` → zod → `Notes` 탭이 없으면 `addTab` → 추가: `id` = `N-{max+1, 3자리}` · `archived=FALSE` → `appendRow`. 수정: `id`로 행 재조회(`NOT_FOUND`) → 바뀐 셀(+`updated_at`)만 갱신 → `invalidate('templates')` |
| 보관 | `archiveNoteAction`: `archived` 셀만 갱신 |
| 읽기 | `getNotes()`(`lib/repo/notes.ts`): 탭이 없으면 빈 목록, 잘못된 행은 건너뛰고 `console.warn` |

### 2.8b FAQ 관리 액션 — FN-A15

| 액션 | 입력 | 처리 |
| --- | --- | --- |
| `saveFaqAction(input)` | `id?`(없으면 추가) · `category`(지원 · 활동 · 부서 · 기타) · `question`(1~120) · `answer`(≤2000, 비면 `.`) · `order?`(0~9999) · `published` | 추가: `id` = `F-{max+1, 3자리}`, 순서를 비우면 가장 큰 순서 + 1 → `appendRow`. 수정: `id`로 행 재조회(`NOT_FOUND`) → 셀 갱신 |
| `setFaqPublishedAction({ id, published })` | — | `published` 셀만 갱신 |
| `deleteFaqAction({ id })` | — | `id`로 행 재조회 → `deleteRow`(시트 `batchUpdate` `deleteDimension`). 되돌릴 수 없음 |
| `importDefaultFaqAction()` | — | 문항이 0개일 때만 내장 31문항을 `appendRows` 한 번으로 추가. 이미 있으면 `CONFLICT` |

공통: 첫 줄 `requireAdmin()` → zod → repo → `invalidate('faq')`. 쓰기 전에 `Faq` 탭이 없으면 `addTab`, 열이 모자라면 `addHeaderColumns`. 읽기는 `listFaqForAdmin()`(캐시 없음, 숨긴 문항 포함, 읽지 못한 줄 수 `invalid`).

`lib/google/sheets.ts`에 추가된 함수: `appendRows`(여러 줄을 요청 한 번으로) · `addHeaderColumns`(헤더 끝에 열 이름 추가) · `deleteRow`(행 삭제).

### 2.9 `prepareApplicationAction(input)` → (브라우저 PUT) → `completeApplicationAction({ ticket })` — FN-P15a (인증 없음)

| 입력(prepare) | 객체: `name`(2~20) · `contact`(휴대폰 → `010-0000-0000` 정규화) · `agree`(`on` 필수) · `website`(honeypot) · `fileName` · `fileType` · `fileSize`(≤20MB, 확장자 `pdf` · `docx` · `hwp` · `hwpx` + MIME). **파일 자체는 서버로 오지 않는다** |
| --- | --- |
| 전제 | `recruit_on === true`, `recruit_form_url` 비어 있음(폴백 모드가 아님). 아니면 `VALIDATION` |
| 봇 방지 | honeypot → `{ ok:true, data:{ skip:true } }`만 · IP 10분 10건(메모리) → `CONFLICT` |
| 중복 | complete에서 시트를 한 번 읽어 확인: 같은 `term` · `contact`가 다른 파일로 이미 있으면 방금 올린 파일을 지우고 `CONFLICT` “이미 접수된 연락처예요”. 같은 접수표로 다시 부르면 기존 접수를 그대로 돌려준다 |
| 처리 | prepare: zod `ApplicationInput` → 키 `{RECRUIT_S3_PREFIX}/{term}기/{term}_{name}_{contact 뒤4}_{hex8}.{ext}` → `presignUpload`(PUT, 10분, `Content-Length` 서명) + `signTicket`(JWT 15분: term · name · contact · key · size) → `{ ticket, uploadUrl, uploadHeaders }`. 브라우저: `lib/put-file.ts`로 S3에 PUT. complete: `verifyTicket` → `getObjectSize(key)`가 신고 크기와 같은지 → `registerApplicant` → `appendRow('Applicants')` → 응답 뒤 `after(() => copyApplicantToDrive(id))` |
| 성공 | complete: `{ ok:true, data:{ id, receipt, nextStep } }` (`receipt` = id 뒤 4자리, `nextStep` = `recruit_schedule`에서 오늘 이후 첫 단계) |
| 실패 | 저장소 · 시트 미연결 → `UPSTREAM`. 파일이 없거나 크기가 다르면 `VALIDATION`. 시트 쓰기 실패 → `UPSTREAM` + 서버 로그 `[recruit] orphan file { key }`(운영진이 수동 등록, 런북 장애표) |
| 응답 | 파일 내용 · 서명 주소 · 접수표 · AWS 키를 로그에 절대 포함하지 않는다. 서명 주소는 해당 지원자에게만 응답으로 준다 |

### 2.9a `getRoadmap()` — FN-P12a (공개 읽기)

| 처리 | `lib/repo/roadmap.ts`: `Roadmap` 탭을 헤더 이름으로 읽어 `RoadmapRowSchema`로 검증(잘못된 행은 건너뛰고 `console.warn`, 같은 `id`는 첫 줄만). 10분 캐시 · 태그 `roadmap` |
| --- | --- |
| 대체 | 시트 미연결 · 탭 없음 · 읽기 실패면 `seed-roadmap.ts`(내장 80줄) |
| 쓰기 | 없음 — 운영진이 시트에서 직접 이어 쓴다. [사이트에 바로 반영](`invalidate(...ALL_TAGS)`)이 이 태그도 갱신 |

### 2.10 `setApplicantStatusAction({ id, status })` · `saveApplicantNoteAction({ id, note })` · `purgeApplicantsAction({ term })` — FN-A11
`requireAdmin()` → `id` 형식 `P-YYYYMMDD-xxxx` → 행 재조회 → `status` 또는 `note` 셀만 갱신. `purgeApplicantsAction`: 해당 `term` 행의 `file_id`(저장소 키) 파일을 S3에서 삭제 → `name` · `contact` · `file_url` 비움 → Config `recruit_purged_{term}=TRUE`. 모집 종료 + 30일 전에는 거절(`VALIDATION`). 드라이브 재복사: `copyApplicantToDriveAction({ id })` — `requireAdmin()` → `copyApplicantToDrive(id)`(= `presignDownload` → Apps Script `saveApplication { folderId, term, name, url }` → `drive_url` 셀 기록). 삭제 때는 Apps Script `trashRecruitTerm { folderId, term }`. 내려받기: `GET /admin/applicants/file/{id}` — `isAdmin()` → `getApplicantFileUrl(id)` → 5분짜리 S3 주소로 302(`attachment`, `Cache-Control: no-store`).

### 2.11 활동 쓰기 · 수정 · 사진 — FN-A12

`src/app/admin/(protected)/activities/editor-actions.ts`. 모두 `requireAdmin()` → zod → repo → `invalidate`.

| 액션 | 입력 | 하는 일 |
| --- | --- | --- |
| `createActivityAction` | 글 필드 + `publish` · `faceCheckConfirmed` | Apps Script `createFolder` → `Activities` 행 추가(`source=manual`) → `{ id }` |
| `updateActivityAction` | `id` + 글 필드 | 행 갱신(헤더 이름으로), 부서가 바뀌어도 드라이브 폴더는 그대로(BL-86) |
| `uploadActivityPhotoAction` | FormData `id` · `order` · `file`(≤950KB, JPEG · PNG · WEBP) | 폴더를 시트에서 다시 찾아 → Apps Script `uploadPhoto`(장수 제한 없음) |
| `setActivityCoverAction` | `id` · `fileName` | 폴더 안 파일일 때만 `cover_file_name` 갱신 |
| `importInstagramPhotosAction` | `id` | 저장된 `instagram_url`로 `{ id, offset }` → Apps Script `importInstagramCover { offset, limit: 5 }` → 화면이 `next`가 null일 때까지 반복, 첫 묶음에서 첫 장을 대표로 |
| `trashActivityPhotoAction` | `id` · `fileId` | 폴더 안 파일일 때만 휴지통으로, 대표였으면 대표 지정 비움 |

### 2.12 공지사항 관리 — FN-A14

| 액션 | 입력 | 처리 |
| --- | --- | --- |
| `saveNoticeAction(input)` | `id?`(없으면 새 글) · `title`(1~80) · `body`(1~4000) · `pinned` | `requireAdmin()` → zod → `notices_on`이 꺼져 있으면 `CONFLICT` → 새 글: `Notices` 탭이 없으면 `addTab`, `id` = `NT-{YYYYMMDD}-{hex4}`, `created_at` = 지금(KST), `hidden=FALSE` → `appendRow`. 수정: `id`로 행 재조회(`NOT_FOUND`) → 제목 · 내용 · 고정 셀만 갱신 → `invalidate('notices')` |
| `setNoticeHiddenAction({ id, hidden })` | — | 같은 순서 → `hidden` 셀만 갱신 |

읽기: `listNoticesForAdmin()`(캐시 없음, 내린 글 포함, `missing` = 탭 없음).

### 2.13 인사이트 — FN-A19

| 함수 · 액션 | 입력 | 동작 |
| --- | --- | --- |
| `getInsights()` (repo, 읽기) | — | `Insights` · `InsightsPosts` 탭(캐시 없음) + Config `applicant_counts` + `countApplicantsByTerm()`(Applicants 기수별 행 수, 숫자만) → `{ days, posts, terms, applicantCountsText, lastRecorded, warnings }`. 시트가 없으면 `seedInsights(오늘)` |
| `saveApplicantCountsFormAction(formData)` | `applicant_counts` (≤400자, “10:148, 11:152”) | `requireAdmin()` → zod → `parseApplicantCounts`(못 읽으면 저장 안 하고 `?error=`) → `setConfigValue('applicant_counts', 정리된 값)` → `invalidate(TAGS.config)` → `/admin/insights?msg=…#applicants` |

월별 묶음 · 비교 문구는 순수 함수 `src/lib/insights.ts`(`monthlyStats` · `mergeTermCounts` · `compareText`).

| `getApplySeasonStats()` (repo `apply-stats.ts`, 읽기) — FN-A19a | — | `GET {APPLY_STATS_API_BASE}/stats/seasons`(저장 안 함 `NO_STORE`, 3초) → zod `SeasonStatsSchema` → `{ ok: true, stats }` · 주소 없음 `{ ok: false, reason: 'not-configured' }` · 실패 `'unavailable'`(console.warn). 막대 · 요약은 순수 함수 `src/lib/apply-stats.ts`(`seasonPoints` · `seasonSummary`) |

## 3. Route Handler

### 3.1 `GET /api/img/[fileId]` — FN-P14

| 파라미터 | `fileId`: `^[A-Za-z0-9_-]{20,80}$` · `w`(쿼리): 400 · 800 · 1200 · 1600, 그 외 800 |
| --- | --- |
| 처리 | `isAllowedImage(fileId)` 아니면 404 → Drive `files.get(fields=mimeType,size,thumbnailLink)` → `thumbnailLink`의 크기 접미(`=s220`)를 `=w{w}`로 바꿔 서버에서 받아 전달 → 썸네일이 없으면 `size ≤ 4MB`일 때만 `alt=media` 원본 |
| 응답 | 200 이미지 바이트, `Content-Type` 원본 그대로, `Cache-Control: public, max-age=86400, s-maxage=604800, stale-while-revalidate=86400` |
| 오류 | 404(허용 외 · 없음) · 413(원본이 너무 큼, 썸네일 없음) · 502(드라이브 실패) — 본문 없음 |

### 3.2 `GET /apply` — FN-C01 신청 리다이렉트

| 처리 | `getSiteConfig().applyUrl`로 **307** 리다이렉트. 쿼리 문자열은 그대로 붙여 전달. `apply_url`이 비면 HI-HIGH 기본 주소(`https://d1uxffzku5enxk.cloudfront.net` — 2026-11-10 복제 신청 사이트로 바꿈. 이전 `dqdah6kfngwp0`) |
| --- | --- |
| 위치 | `src/app/apply/route.ts` (페이지 아님). 도메인 구매 후 `apply.hihigh.kr`을 쓰게 되면 `apply_url` 값만 바꾼다 |
| 캐시 | `config` 태그(600초) |

### 3.2a `POST /api/apply-login` — FN-A01a 신청 사이트 임원진 로그인 (ADR-18)

| 위치 | `src/app/api/apply-login/route.ts` · 서명 `src/lib/auth/apply-sso.ts` |
| --- | --- |
| CORS | `Origin`이 `Config.apply_url`의 https origin과 같을 때만. `OPTIONS` → 204(허용 헤더 `content-type`), 다른 주소 → 403 |
| 요청 | `{ "password": string(1~200) }` (JSON) |
| 응답 | 200 `{ token }` · 401 `{ message }`(비밀번호 틀림 · 본문 오류) · 503(`APPLY_SSO_SECRET` 또는 비밀번호 해시 없음) · 403(다른 주소). 모두 `Cache-Control: no-store`. 약 1초 지연 후 응답 |
| 토큰 | HS256(`APPLY_SSO_SECRET`) `{ iss: 'hihigh-web', aud: 'hihigh-apply', sub: 'hihigh-admin', role: 'admin', 'cognito:username': 'hihigh-admin', username, token_use: 'id', jti, iat, exp(+8시간) }`. `sub` · `cognito:username`은 신청 사이트 화면(Amplify)이 로그인 사용자로 읽는 값 |
| 받는 쪽 | 신청 사이트 `frontend/index.html`(로그인 칸 · 토큰 저장) · `backend/admin-token.mjs`(관리자 API 검증: 서명 · iss · aud · role · 만료 · 최대 8시간+1분 · alg=HS256만) |
| 기록 | 같은 날 1차안 `GET /admin/apply-sso`(로그인 뒤 `#hh_token=`으로 리다이렉트)는 삭제 |

### 3.3 `POST /api/revalidate` (P1, 선택)

| 헤더 | `x-revalidate-secret: {REVALIDATE_SECRET}` |
| --- | --- |
| 본문 | `{ "tags": ["activities"] }` (허용 태그만) |
| 용도 | 나중에 Apps Script 등 외부에서 즉시 반영이 필요할 때. v1.0에서는 운영진 [사이트에 바로 반영] 버튼으로 충분 |

### 3.5 `GET /api/admin-img/[fileId]` — FN-A12

운영진 편집 화면의 사진 미리보기. `isAdmin()` 아니면 401, 어떤 활동 폴더(공개 여부 무관)의 이미지가 아니면 404. 폭 400 썸네일, `Cache-Control: private, no-store`(검수 전 사진이 CDN에 남지 않게).

### 3.4 메타데이터 라우트
`/sitemap.xml`(공개 페이지 + 공개 활동 상세), `/robots.txt`(`/admin`, `/api` 제외), 활동 상세의 `generateMetadata`(OG).

## 4. 외부 API 계약

### 4.1 Google 인증

- `google-auth-library`의 `JWT`(서비스 계정)로 액세스 토큰 발급. 범위: `https://www.googleapis.com/auth/spreadsheets`, `https://www.googleapis.com/auth/drive.readonly`.
- 토큰은 만료 전까지 모듈 메모리에서 재사용.

### 4.2 Google Sheets API v4

| 동작 | 요청 |
| --- | --- |
| 여러 탭 읽기 | `GET /v4/spreadsheets/{SHEET_ID}/values:batchGet?ranges=Config!A:C&ranges=Activities!A:R&valueRenderOption=FORMATTED_VALUE` |
| 셀 갱신 | `POST /v4/spreadsheets/{SHEET_ID}/values:batchUpdate` 본문 `{ valueInputOption: 'USER_ENTERED', data: [{ range: 'Activities!P12', values: [['TRUE']] }] }` |
| 탭 ID(gid) | `GET /v4/spreadsheets/{SHEET_ID}?fields=sheets.properties(sheetId,title)` — “시트에서 열기” 링크용, 1시간 캐시 |

규칙: 헤더 행을 읽어 **열 이름 → 열 문자**를 매번 계산한다(열 순서가 바뀌어도 안전). 행 번호는 읽은 직후에만 유효.

### 4.3 Google Drive API v3

| 동작 | 요청 |
| --- | --- |
| 활동 폴더 이미지 목록 | `GET /drive/v3/files?q='{folderId}' in parents and mimeType contains 'image/' and trashed=false&fields=files(id,name,mimeType,size,thumbnailLink)&orderBy=name&pageSize=100` |
| 파일 정보 | `GET /drive/v3/files/{fileId}?fields=id,mimeType,size,thumbnailLink` |
| 원본 | `GET /drive/v3/files/{fileId}?alt=media` |
| 지원서 업로드 | 드라이브를 쓰지 않는다 → AWS S3(`lib/aws/s3.ts`): `presignUpload` · `getObjectSize` · `deleteObject` · `presignDownload`. 버킷 CORS는 사이트 주소의 `PUT`만 허용 |
| 기수 폴더 생성 | `POST /drive/v3/files` `{ name:'12기', mimeType:'application/vnd.google-apps.folder', parents:[recruit 루트] }` (없을 때 1회) |
| 지원서 삭제 | `DELETE /drive/v3/files/{fileId}` (30일 삭제, 서비스 계정 소유 파일) |

### 4.4 HI-HIGH 신청 사이트 API

| 항목 | 내용 |
| --- | --- |
| 베이스 | `HIHIGH_API_BASE` (API Gateway 주소 — 프론트 코드에서 확인). 2026-11-10부터 복제 신청 사이트 `https://95lkmt584d.execute-api.ap-northeast-2.amazonaws.com`(스테이지 경로 없음). 응답 형태는 원본과 같게 만든 것(`backend/index.mjs` `publicActivities`) |
| 요청 | **기본(2026-11-10~, BL-53)**: `GET /admin/activities` + `Authorization: {읽기 토큰}` — `APPLY_SSO_SECRET`으로 서명한 HS256(`iss=hihigh-web` · `aud=hihigh-apply` · `role=admin` · `sub=hihigh-web-reader`, 1시간, 발급 시각을 10분 칸 시작으로 고정해 fetch 캐시 10분이 그대로 동작). 숨김(PRIVATE) · 지난 활동까지 전부. 실패하면 **대신** `GET /activities`(인증 없음, 공개 · 오늘 이후만). 둘 다 제한시간 4초, `schedule` 태그 600초 |
| 확인된 형태 | `{ "activities": [ { "activityId": "ACT-20261031-C1E8E6", "name": "…", "activityDate": "2026-10-31", … } ] }` |
| 확인된 필드(2026-11-04, 실제 응답) | `count` · `activities[]`: `activityId` · `name` · `type`(`BUCKET` | `VOLUNTEER`) · `activityDate` · `startTime` · `place` · `memberCapacity` · `confirmedCount` · `reporterCapacity` · `reporterCount` · `memberOpenAt` · `publicStatus`(`PUBLIC`) · `memberRecruitmentStatus`(`OPEN` …) · `reporterRecruitmentStatus`. 인증 없는 공개 GET |
| 매핑 | `type` → 봉사 · 버킷, `publicStatus`가 PUBLIC이 아니면 공개 목록에서는 제외 · 운영진 목록에서는 `unlisted: true`(화면에 '공개 전', 신청 링크 없음 · 모집 상태 표시 없음), 모집 중 = `memberRecruitmentStatus`가 OPEN이고 `confirmedCount < memberCapacity`(정원이 차면 마감) |
| 확인 필요 | 특정 활동으로 바로 가는 링크(신청 사이트가 SPA라 주소별 이동 미확인) → 지금은 신청 사이트 첫 화면으로 연결 |
| 매핑 | 응답을 zod `passthrough`로 받아 아래 내부 타입으로 변환. 모르는 값은 `null` |

```ts
type ScheduleItem = {
  id: string;            // activityId
  title: string;         // name
  date: string;          // activityDate, YYYY-MM-DD
  startTime: string | null;
  place: string | null;
  kind: '봉사' | '버킷' | '기타';
  recruiting: boolean | null; // 모집 중 여부
};
```

### 4.5 Apps Script 웹 앱 (사진 저장 창구) — FN-A12

서비스 계정은 드라이브 **뷰어**이고 개인 드라이브에 파일을 만들 수 없어서, 쓰기는 공용 계정으로 실행되는 `apps-script/SiteUpload.gs` 웹 앱이 맡는다. `src/lib/google/apps-script.ts`의 `callAppsScript(action, payload)`만 호출한다.

- 요청: `POST {APPS_SCRIPT_UPLOAD_URL}` JSON `{ secret, action, ... }` (리다이렉트 따라감, 45초 제한). 응답: `{ ok: true, ... }` 또는 `{ ok: false, code, message }`.
- action: `createFolder { date, title, term }`(아카이브 / {term}기 / 홍보부 아래 — 스크립트 속성 `FOLDER_ARCHIVE`, BL-86 · BL-87) · `uploadPhoto { folderId, name, mimeType, data(base64) }` · `importInstagramCover { folderId, instagramUrl, offset, limit }`(게시물 사진을 묶음으로 → `{ files[], total }`, offset 0일 때 예전 인스타 사진 정리, 예전 버전은 첫 장만) · `trashPhoto { folderId, fileId }` · `moveFolder`는 없앴다(BL-87 — 예전 사이트 버전이 불러도 아무것도 하지 않고 ok만 돌려준다).
- 인스타 사진 찾기 순서: ① 공식 Instagram API(통합 로그인 시스템 사용자 토큰: `graph.facebook.com/v25.0/{IG_USER_ID}/media`, 만료 없음 / Instagram 로그인 토큰: `graph.instagram.com/me/media`, 매주 자동 갱신 → 같은 shortcode → `children`. 속성 `IG_ACCESS_TOKEN` · `IG_USER_ID`) ② 공개 임베드 페이지 ③ og:image. 사진 주소 목록은 10분 캐시(묶음마다 다시 찾지 않음). 구글 서버의 공개 페이지 요청은 로그인 필요로 막히는 경우가 많아 ①을 권장.
- 스크립트는 비밀값(`SITE_UPLOAD_SECRET`)이 다르면 아무것도 하지 않고, 부서 폴더(`FOLDER_*`) 바로 아래 활동 폴더 안에서만 쓴다.

### 4.6 Apps Script 인사이트 기록 (시간 트리거) — FN-A19 · ADR-27

`apps-script/Insights.gs` — 웹 앱 요청이 아니라 **매일 5시 시간 트리거**로 실행된다(`installInsightsTrigger`, 운영 프로젝트에만). 사이트는 이 스크립트를 부르지 않고 결과 탭만 읽는다.

- 토큰 · 주소: `SiteUpload.gs`의 `siteIgTarget_()`(속성 `IG_ACCESS_TOKEN` · `IG_USER_ID`) — 통합 로그인 `graph.facebook.com/v25.0/{IG_USER_ID}`, Instagram 로그인 `graph.instagram.com/me`. 권한 `instagram_manage_insights` / `instagram_business_manage_insights`.
- 계정: `GET {account}?fields=followers_count` · `GET {account}/insights?metric=views,reach,total_interactions&period=day&metric_type=total_value&since={어제 0시}&until={오늘 0시}` → `Insights` 한 줄(같은 날 덮어씀).
- 게시물: `GET {account}/media?fields=id,timestamp,permalink,media_type,media_product_type,like_count,comments_count&limit=100`(페이지 넘김) → 고른 게시물만 `GET {host}/{media-id}/insights?metric=views,reach,saved,shares`(5개씩 `fetchAll`, 묶음 사이 1초, 호출 한도에 걸리면 10 · 20 · 30초 쉬고 다시, 지표가 안 맞으면 `reach,saved`로 한 번 더, 최대 150개 · 4분) → `InsightsPosts`(id로 덮어씀).
- 쓰기 시트: 스크립트 속성 `SHEET_ID`. 헤더 이름으로 열을 찾고 없는 열은 오른쪽에 추가, 날짜 · 글자 열은 텍스트 형식. `LockService`로 동시에 한 번만.
- 확인용: `siteCheckInsights()` — 팔로워 · 어제 조회수 · 최근 게시물 1개 인사이트를 로그에(토큰은 찍지 않음). 권한이 없으면 무엇을 다시 만들지 안내.

### 4.7 신청 사이트(hihigh-apply) 기수별 신청 합계 — FN-A19a

- `GET {APPLY_STATS_API_BASE}/stats/seasons` — 인증 없음(기수별 숫자만, 입력값 없음). 응답 `{ season, current, history: [{ season, total }] }`. 코드: hihigh-apply `hello-world/admin-season-reset.mjs`(같은 Lambda가 `/admin/season/stats`도 맡는다).
- `APPLY_STATS_API_BASE`는 API 주소의 `/Prod`까지(예: `https://{id}.execute-api.ap-northeast-2.amazonaws.com/Prod`). Preview = 시험 스택(volunteer-club-api-test), Production = 새 신청 사이트를 운영으로 올린 뒤 그 주소.

## 5. 에러 코드 규약

| 코드 | 의미 | Route Handler | 사용자 문구 |
| --- | --- | --- | --- |
| `UNAUTHORIZED` | 쿠키 없음 · 무효 · 비밀번호 불일치 | 401 | “다시 로그인해 주세요” / 로그인 실패 문구 |
| `VALIDATION` | 입력 형식 오류 | 422 | 필드별 문구 |
| `NOT_FOUND` | 대상 행 · 파일 없음 | 404 | “시트가 바뀌었어요. 새로고침 후 다시 시도해 주세요” |
| `CONFLICT` | 동시에 바뀜 | 409 | 위와 같음 |
| `UPSTREAM` | 구글 · HI-HIGH 실패(429 · 5xx · 시간 초과) | 502 | “잠시 후 다시 시도해 주세요” |

외부 429 · 5xx는 1초 · 2.5초 · 6초 · 15초 간격으로 최대 4회 재시도(읽기만, `Retry-After`가 오면 그 값 우선 · 최대 60초). 빌드 때 정적 페이지 여러 개가 동시에 시트를 읽어 분당 한도(RESOURCE_EXHAUSTED)에 걸릴 수 있어 길게 물러선다. 쓰기는 재시도하지 않고 사용자에게 알린다.

## 6. 환경 변수

| 이름 | 공개 | 필수 | 예시 · 형식 | 설명 |
| --- | --- | --- | --- | --- |
| `NEXT_PUBLIC_SITE_URL` | ● | ○ | `https://hihigh.vercel.app` | 절대 주소의 유일한 출처 (ADR-09). 없으면 `http://localhost:3000` |
| `SHEET_ID` | | ○ | `1AbC…` | 운영 = `club-data`, 미리보기 · 로컬 = `club-data-dev`. 없으면 예시 데이터 |
| `GOOGLE_SA_CLIENT_EMAIL` | | ○ | `hihigh-site-dev@…iam.gserviceaccount.com` | Production = `hihigh-site-prod`, Preview · 로컬 = `hihigh-site-dev` |
| `GOOGLE_SA_PRIVATE_KEY` | | ○ | `-----BEGIN PRIVATE KEY-----\n…` | 줄바꿈은 `\n`로 저장, 코드에서 복원 |
| `HIHIGH_API_BASE` | | ● | `https://95lkmt584d.execute-api.ap-northeast-2.amazonaws.com` (복제 신청 사이트, 2026-11-10~. 이전 원본 `https://h2a6g2mjr8…/Prod`. `/activities`는 코드가 붙인다) | |
| `ADMIN_PASSWORD_HASH_B64` | | ● | bcrypt 해시를 **base64로 인코딩한 값** | `.env` 파일의 `$` 치환 문제를 피하려고 base64로 저장 |
| `SESSION_SECRET` | | ● | 32바이트 이상 무작위(base64) | 쿠키 서명 |
| `REVALIDATE_SECRET` | | | 무작위 | 3.2를 쓸 때만 |
| `APPLY_STATS_API_BASE` | | | https URL (`…/Prod`) | FN-A19a 인사이트 기수별 활동 신청 추이(4.7). 비밀값 아님. 없으면 그 칸만 ‘연결 전’ 안내 |
| `APPLY_SSO_SECRET` | | | 32자 이상 무작위 | FN-A01a 신청 사이트 로그인 토큰 서명(ADR-18). 신청 사이트 `deploy.sh`의 `APPLY_SSO_SECRET`과 **같은 값**. 없으면 `/api/apply-login`만 503 |
| `APPS_SCRIPT_UPLOAD_URL` | | | `https://script.google.com/macros/s/…/exec` | FN-A12 사진 저장 창구 + FN-P15a 지원서 드라이브 복사. Preview = dev 스크립트, Production = 운영 스크립트 |
| `APPS_SCRIPT_UPLOAD_SECRET` | | | 24자 이상 무작위 | 스크립트 속성 `SITE_UPLOAD_SECRET`과 같은 값. 둘 중 하나라도 없으면 활동 쓰기 · 사진 올리기만 비활성 |
| `RECRUIT_S3_BUCKET` | | | `hihigh-recruit-…` | FN-P15a 지원서 저장소(비공개 버킷). **없으면 사이트 지원서 제출만 비활성**(“지금은 제출을 받을 수 없어요”) |
| `RECRUIT_S3_REGION` | | | `ap-northeast-2` | 기본값 서울 |
| `RECRUIT_S3_ACCESS_KEY_ID` | | | `AKIA…` | 이 버킷만 쓰는 전용 IAM 사용자의 키. Vercel이 `AWS_*` 이름을 예약해 두어 `RECRUIT_S3_*`로 받는다 |
| `RECRUIT_S3_SECRET_ACCESS_KEY` | | | (비밀) | 같은 사용자의 비밀 키 |
| `RECRUIT_S3_PREFIX` | | | `dev` · `prod` | 버킷 안 구분 폴더. Preview · 로컬 = `dev`(기본), Production = `prod` |

- `src/lib/env.ts`에서 zod로 **시작 시 검증**한다. 형식이 틀리면(예: `https://`가 아닌 주소, 32자 미만 `SESSION_SECRET`) 실행이 실패해야 한다.
- `SHEET_ID` · `GOOGLE_SA_*` **셋 중 하나라도 없으면** 모든 repo 함수가 `src/lib/seed.ts`의 예시 데이터를 돌려주고, 공개 화면 상단에 “예시 데이터로 보여주고 있어요” 띠를 표시한다(기존 레포의 `databaseConfigured()` 패턴 → `sheetsConfigured()`). CI와 첫 배포는 이 상태로 빌드한다. `ADMIN_PASSWORD_HASH_B64` · `SESSION_SECRET`이 없으면 운영진 로그인만 비활성(“비밀번호 설정이 필요해요”).
- `NEXT_PUBLIC_` 접두가 붙은 값만 브라우저로 간다. 그 외 값을 클라이언트 컴포넌트에서 import하면 빌드가 실패하도록 `server-only`를 사용한다.

## 변경 이력

| 버전 | 일자 | 내용 | 작성 |
| --- | --- | --- | --- |
| v2.0 | 2026-10-29 | 최초 작성 | 유승연 |
| v2.1 | 2026-11-01 | `/apply` 리다이렉트(3.2), 모집 키 6개 허용, 환경변수 없을 때 예시 데이터 동작으로 변경 | 유승연 |
| v2.2 | 2026-11-01 | 한마디: `submitVoiceAction`(인증 없음) · `setVoiceHiddenAction` · `saveVoiceNoteAction`, repo 3개, `voices` 태그, `voice_on` | 유승연 |
| v2.4 | 2026-11-01 | 2.5a `subscribeRecruitAlertAction`(모집 소식 알림 신청) 추가 | 유승연 |
| v2.5 | 2026-11-04 | `getPublishedActivities` 페이지 삭제(필터된 전체, 캐러셀만), 요약에 `participants` · `excerpt` | 유승연 |
| v2.6 | 2026-11-04 | `getFaq()` · `faq` 태그(FN-P19) | 유승연 |
| v2.7 | 2026-11-04 | 2.8 `saveTemplateAction` · `archiveTemplateAction`(양식 추가 · 수정 · 보관), `getTemplateBoard()` | 유승연 |
| v2.8 | 2026-11-04 | 2.9 `submitApplicationAction`(multipart 업로드, 1지망 없음) · 2.10 지원자 액션 3개, `drive.file` 범위 · 업로드 API, `listApplicantsForAdmin` · `getRawConfig` · `setConfigValue` | 유승연 |
| v2.5 | 2026-11-04 | 2.8 활동 쓰기 · 수정 · 사진 액션, 3.5 `/api/admin-img`, 4.5 Apps Script 사진 저장 창구, 환경변수 `APPS_SCRIPT_UPLOAD_*` | 김성현 · Claude |
| v2.9 | 2026-11-06 | 2.9를 `prepareApplicationAction` · `completeApplicationAction`(S3 직접 업로드)로 교체, `/admin/applicants/file/{id}`, 환경변수 `RECRUIT_S3_*` 5개, 드라이브 업로드 API · `drive.file` 범위 삭제 | 유승연 · Claude |
| v2.10 | 2026-11-06 | 지원서 드라이브 복사: `copyApplicantToDrive` · `copyApplicantToDriveAction`, Apps Script `saveApplication` · `trashRecruitTerm`, `ApplicationInput.name` 글자만 | 유승연 · Claude |
| v2.11 | 2026-11-06 | 0장에 지원서 제출 행, 1장에 `registerApplicant`, 2.4 허용 키에 모집 키 4개 — OneDrive v2.4 대조 반영 | 유승연 · Claude |
| v2.12 | 2026-11-06 | 2.8a 폴더 메모 액션(BL-43) | 유승연 · Claude |
| v2.13 | 2026-11-06 | 2.9a getRoadmap(BL-50) | 유승연 · Claude |
| v2.14 | 2026-11-06 | getFaq 항목에 category, 2.8b FAQ 관리 액션 · sheets 래퍼 함수 3개(BL-45) | 유승연 · Claude |
| v2.15 | 2026-11-06 | 공지사항: `getPublicNotices` · `notices` 태그 · 2.12 관리 액션 · 설정 허용 키 `notices_on`(BL-47) | 유승연 · Claude |
| v2.16 | 2026-11-10 | 3.2a `GET /admin/apply-sso`(FN-A01a), 환경변수 `APPLY_SSO_SECRET`, `HIHIGH_API_BASE` · 기본 `apply_url`을 복제 신청 사이트로(ADR-18) | 유승연 · Claude |
| v2.17 | 2026-11-10 | 3.2a를 `POST /api/apply-login`(신청 사이트 로그인 칸, CORS)으로 교체, `/admin/apply-sso` 삭제 | 유승연 · Claude |
| v2.18 | 2026-11-10 | 4.4 신청 사이트 일정: 운영진 목록(숨김 활동 포함)을 읽기 토큰으로 먼저 읽고 실패하면 공개 목록, `unlisted`(BL-53) | 유승연 · Claude |
| v2.19 | 2026-11-10 | 2.10에 `deleteApplicantAction({ id })` 추가 — requireAdmin → zod(APPLICANT_ID_RE) → `deleteApplicant`(S3 → 시트 행 deleteRow, 쓰기 직전 id로 행 재조회)(BL-55) | 유승연 · Claude |
| v2.20 | 2026-11-10 | `saveStaffBulkAction({ term, rows[] })`(FN-A16a): requireAdmin → zod(StaffBulkInputSchema, 줄 최대 12, 이름 있는데 직책 없으면 거절) → `saveStaffBulk`(탭 한 번 읽기, updateCells · appendRows) → invalidate(staff) | 유승연 · Claude |
| v2.22 | 2026-11-27 | 2.13 `getApplySeasonStats`, 4.7 신청 사이트 `GET /stats/seasons`, 환경변수 `APPLY_STATS_API_BASE`, `cache.ts` `NO_STORE`(FN-A19a, BL-83) | 김성현 · Claude |
| v2.21 | 2026-11-20 | 2.13 인사이트(`getInsights` · `saveApplicantCountsFormAction`) · 4.6 Apps Script 인사이트 기록(`Insights.gs`, 매일 트리거) 추가 (FN-A19, ADR-27) | 김성현 · Claude |
| v2.22 | 2026-11-27 | 4.x Apps Script 창구: `createFolder`에 `term` 추가, 사이트는 `moveFolder`를 부르지 않음 — 사진 폴더 속성 `FOLDER_ARCHIVE` 하나로 (BL-86) | 유승연 · Claude |
| v2.23 | 2026-11-27 | Apps Script 창구: `createFolder`에서 `dept` 삭제, `moveFolder` 삭제 — 활동 제출 폼 종료 (BL-87) | 유승연 · Claude |
