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
| Server Action(공개) | 한마디 제출 — 인증 없는 쓰기 | 없음 (봇 방지 3중) | `src/app/voice/actions.ts` |
| Server Action(공개) | 모집 소식 알림 신청 — 이메일 1개를 `RecruitAlerts`에 추가 | 없음 (봇 방지 3중) | `src/app/(public)/recruit/actions.ts` |
| Route Handler | 이미지 중계 · 외부 재검증 훅 | 없음 / 비밀 헤더 | `src/app/api/**/route.ts` |
| 외부 API | Google Sheets · Drive · HI-HIGH | 서비스 계정 / 없음 | `src/lib/google/*` · `src/lib/hihigh.ts` |

## 1. 데이터 함수 (server-only)

| 함수 | 반환 | 캐시 | 비고 |
| --- | --- | --- | --- |
| `getSiteConfig()` | `SiteConfig` | 600초 · `config` | 없는 키는 기본값 |
| `getStaff()` | `{ current: Staff[]; past: Record<number, Staff[]> }` | 600초 · `staff`, `config` | `current_term` 기준 분리 |
| `getHistory()` | `HistoryItem[]` | 600초 · `history` | 연도 내림차순 |
| `getPublishedActivities({ dept?, year? })` | `{ items: ActivitySummary[]; total: number; years: number[] }` | 600초 · `activities` | 페이지 없음 — 필터된 전체(캐러셀용). `ActivitySummary`에 `participants` · `excerpt`(후기 앞 120자) 포함 |
| `getPublishedActivity(id)` | `ActivityDetail \| null` | 600초 · `activities` | 비공개 · 삭제는 `null` |
| `getActivityPhotos(folderId)` | `DrivePhoto[]` | 600초 · `drive` | 이미지만, 이름순, 최대 10 |
| `getGalleryActivities(limit=12)` | `GalleryActivity[]` | 600초 · `activities`, `drive` | FN-P18. 사진 ≤4(대표 먼저) · `instagramUrl`. 사진 0장 활동 제외, 미연결이면 `[]` |
| `getActivityStats()` | `{ publishedCount: number }` | 600초 · `activities` | |
| `getUpcomingSchedule()` | `ScheduleItem[]` | 600초 · `schedule` | 실패 시 `throw` → 영역에서 처리 |
| `getPublishedLedgerMonths()` / `getLedger(month)` | `string[]` / `LedgerEntry \| null` | 600초 · `ledger` | |
| `getTemplates()` | `TemplateItem[]` | 없음 | 보관하지 않은 양식 전체(모집 화면이 지원서 양식을 찾을 때) |
| `getTemplateBoard()` | `{ folders: { name: string; items: TemplateItem[] }[]; resources: TemplateItem[]; archived: TemplateItem[] }` | 없음 | 운영진 전용. `category`(폴더명)별 묶음, 폴더 순서 = 폴더 안 최소 `order` |
| `getFaq()` | `FaqItem[]` | 600초 · `faq` | `published=TRUE`, `order` 오름차순. `Faq` 탭이 없으면 기존 6문항 |
| `listApplicantsForAdmin({ term, status })` | `{ items: Applicant[]; counts; terms; purged }` | 없음 | 운영진 전용(FN-A11). `getRawConfig()`로 `recruit_purged_{기수}` 확인 |
| `listActivitiesForAdmin({ tab, dept? })` | `{ items: AdminActivity[]; counts: { pending; published; deleted } }` | 없음 | 운영진 전용 |
| `getPublicVoices({ page?, kind? })` | `{ items: Voice[]; total: number }` | 600초 · `voices` | `scope=public` · `hidden=FALSE`, 최신순 50건 |
| `listVoicesForAdmin({ scope, month })` | `{ items: AdminVoice[]; counts: { staff; public }; months: string[] }` | 없음 | 운영진 전용, 숨김 포함 |
| `appendVoice(row)` | `{ id }` | — | **Voices 탭에만** 쓰는 append. 다른 탭 append는 이 파일에서 금지 |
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

| 허용 키 | `banner_title`(≤40) · `banner_subtitle`(≤80) · `banner_file_id`(드라이브 링크 또는 ID → ID 추출) · `member_count`(0~999) · `notice_on` · `notice_text`(≤60) · `notice_url`(https) · `mvp_month`(YYYY-MM) · `mvp_name`(≤20) · `mvp_dept`(Dept) · `mvp_reason`(≤60) · `apply_url`(https) · `instagram_url`(https) · `finance_on` · `recruit_on` · `recruit_term`(1~999) · `recruit_period`(≤40) · `recruit_text`(≤1000) · `recruit_form_url`(https) · `recruit_file_url`(https) · `voice_on` |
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

### 2.5a `subscribeRecruitAlertAction(input)` — FN-P15 사전 알림 (인증 없음)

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

### 2.9 `submitApplicationAction(formData)` — FN-P15a (인증 없음, multipart)

| 입력 | `FormData`: `name`(2~20) · `contact`(휴대폰 → `010-0000-0000` 정규화) · `file`(File, ≤10MB, 확장자 `pdf` · `docx` · `hwp` · `hwpx` + MIME) · `agree`(`on` 필수) · `website`(honeypot) |
| --- | --- |
| 전제 | `recruit_on === true`, `recruit_form_url` 비어 있음(폴백 모드가 아님). 아니면 `VALIDATION` |
| 봇 방지 | honeypot → `{ ok:true }`만 · IP 10분 3건(메모리) → `CONFLICT` |
| 중복 | 같은 `term` · `contact`가 `Applicants`에 있으면 `CONFLICT` “이미 접수된 연락처예요” |
| 처리 | zod `ApplicationInput` → 드라이브 `files.create`(multipart upload, `parents=[recruit/{term} 폴더]`, 이름 `{term}_{name}_{contact 뒤4}.{ext}`, 같은 이름이면 `_2`) — 파일은 `request` 스트림을 그대로 전달, 디스크 · 로그에 쓰지 않음 → `appendApplicant({ id, submitted_at, term, name, contact, dept1, file_id, file_url, status:'received', note:'' })` |
| 성공 | `{ ok:true, data:{ id, nextStep } }` (`nextStep` = `recruit_schedule`에서 오늘 이후 첫 단계) |
| 실패 | 드라이브 실패 → `UPSTREAM`(행 없음). 시트 실패 → `UPSTREAM` + 서버 로그 `[recruit] orphan file { file_id }`(운영진이 수동 등록, 런북 장애표) |
| 응답 | 파일 내용 · 드라이브 토큰을 응답 · 로그에 절대 포함하지 않는다 |

### 2.10 `setApplicantStatusAction({ id, status })` · `saveApplicantNoteAction({ id, note })` · `purgeApplicantsAction({ term })` — FN-A11
`requireAdmin()` → `id` 형식 `P-YYYYMMDD-xxxx` → 행 재조회 → `status` 또는 `note` 셀만 갱신. `purgeApplicantsAction`: 해당 `term` 행의 `file_id` 파일을 드라이브에서 삭제(`files.delete`, 서비스 계정 소유) → `name` · `contact` · `file_url` 비움 → Config `recruit_purged_{term}=TRUE`. 모집 종료 + 30일 전에는 거절(`VALIDATION`).

## 3. Route Handler

### 3.1 `GET /api/img/[fileId]` — FN-P14

| 파라미터 | `fileId`: `^[A-Za-z0-9_-]{20,80}$` · `w`(쿼리): 400 · 800 · 1200 · 1600, 그 외 800 |
| --- | --- |
| 처리 | `isAllowedImage(fileId)` 아니면 404 → Drive `files.get(fields=mimeType,size,thumbnailLink)` → `thumbnailLink`의 크기 접미(`=s220`)를 `=w{w}`로 바꿔 서버에서 받아 전달 → 썸네일이 없으면 `size ≤ 4MB`일 때만 `alt=media` 원본 |
| 응답 | 200 이미지 바이트, `Content-Type` 원본 그대로, `Cache-Control: public, max-age=86400, s-maxage=604800, stale-while-revalidate=86400` |
| 오류 | 404(허용 외 · 없음) · 413(원본이 너무 큼, 썸네일 없음) · 502(드라이브 실패) — 본문 없음 |

### 3.2 `GET /apply` — FN-C01 신청 리다이렉트

| 처리 | `getSiteConfig().applyUrl`로 **307** 리다이렉트. 쿼리 문자열은 그대로 붙여 전달. `apply_url`이 비면 HI-HIGH 기본 주소(`https://dqdah6kfngwp0.cloudfront.net`) |
| --- | --- |
| 위치 | `src/app/apply/route.ts` (페이지 아님). 도메인 구매 후 `apply.hihigh.kr`을 쓰게 되면 `apply_url` 값만 바꾼다 |
| 캐시 | `config` 태그(600초) |

### 3.3 `POST /api/revalidate` (P1, 선택)

| 헤더 | `x-revalidate-secret: {REVALIDATE_SECRET}` |
| --- | --- |
| 본문 | `{ "tags": ["activities"] }` (허용 태그만) |
| 용도 | 나중에 Apps Script 등 외부에서 즉시 반영이 필요할 때. v1.0에서는 운영진 [사이트에 바로 반영] 버튼으로 충분 |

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
| 지원서 업로드 | `POST /upload/drive/v3/files?uploadType=multipart&fields=id,webViewLink` — part 1 `{ name, parents:[folderId] }`, part 2 파일 바이트. 10MB 이하이므로 resumable 불필요 |
| 기수 폴더 생성 | `POST /drive/v3/files` `{ name:'12기', mimeType:'application/vnd.google-apps.folder', parents:[recruit 루트] }` (없을 때 1회) |
| 지원서 삭제 | `DELETE /drive/v3/files/{fileId}` (30일 삭제, 서비스 계정 소유 파일) |

### 4.4 HI-HIGH 신청 사이트 API

| 항목 | 내용 |
| --- | --- |
| 베이스 | `HIHIGH_API_BASE` (API Gateway 주소 — 프론트 코드에서 확인) |
| 요청 | `GET /activities` · 인증 없음 · 제한시간 4초 |
| 확인된 형태 | `{ "activities": [ { "activityId": "ACT-20261031-C1E8E6", "name": "…", "activityDate": "2026-10-31", … } ] }` |
| 확인된 필드(2026-11-04, 실제 응답) | `count` · `activities[]`: `activityId` · `name` · `type`(`BUCKET` | `VOLUNTEER`) · `activityDate` · `startTime` · `place` · `memberCapacity` · `confirmedCount` · `reporterCapacity` · `reporterCount` · `memberOpenAt` · `publicStatus`(`PUBLIC`) · `memberRecruitmentStatus`(`OPEN` …) · `reporterRecruitmentStatus`. 인증 없는 공개 GET |
| 매핑 | `type` → 봉사 · 버킷, `publicStatus`가 PUBLIC이 아니면 제외, 모집 중 = `memberRecruitmentStatus`가 OPEN이고 `confirmedCount < memberCapacity`(정원이 차면 마감) |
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
| `HIHIGH_API_BASE` | | ● | `https://h2a6g2mjr8.execute-api.ap-northeast-2.amazonaws.com/Prod` (공개 주소, `/activities`는 코드가 붙인다) | |
| `ADMIN_PASSWORD_HASH_B64` | | ● | bcrypt 해시를 **base64로 인코딩한 값** | `.env` 파일의 `$` 치환 문제를 피하려고 base64로 저장 |
| `SESSION_SECRET` | | ● | 32바이트 이상 무작위(base64) | 쿠키 서명 |
| `REVALIDATE_SECRET` | | | 무작위 | 3.2를 쓸 때만 |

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
