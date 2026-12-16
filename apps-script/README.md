# apps-script — 사이트 사진 저장 창구 (FN-A12) · 모집 알림 메일 (FN-P15) · 지원서 접수 알림 (FN-P15a)

설계: `docs/02_설계/04_자동화설계서_활동제출폼.md` (5장 스크립트 속성 · 10장 지원서 접수 알림)

> **활동 제출 구글폼 자동화(FN-E01)는 2026-11-27에 끝냈다(BL-87).** 활동 사진은 신청 사이트에서 올린다. `Code.gs`에는 지원서 접수 알림만 남았다. 편집기 “트리거”에 `onActivitySubmit`이 남아 있으면 지우고, 속성 `FORM_ID` · `FOLDER_PROMO` · `FOLDER_CULTURE` · `FOLDER_VOLUNTEER` · `FOLDER_COMMON` · `FOLDER_INSTAGRAM`도 지운다.

> `.clasp.dev.json` · `.clasp.prod.json`(스크립트 ID)은 저장소에 올리지 않는다. 운영진 PC에만 두고, 없으면 `.clasp.example.json`을 복사해 스크립트 편집기 → 프로젝트 설정 → **스크립트 ID**를 넣는다.

```powershell
clasp login                                   # 구글 공용 계정
copy .clasp.dev.json .clasp.json; clasp push  # 테스트 프로젝트
copy .clasp.prod.json .clasp.json; clasp push # 운영 프로젝트 (테스트 통과 후)
```

스크립트 편집기 → 프로젝트 설정 → 스크립트 속성 입력(설계서 5장). 테스트 프로젝트에 먼저 올려 확인한 뒤 운영 프로젝트에 올린다.

## 모집 알림 메일 (`RecruitAlerts.gs`)

모집 페이지에서 이메일을 남긴 사람(시트 `RecruitAlerts` 탭, `status=active`)에게 접수 시작 안내를 보낸다. 사이트 서버는 메일을 보내지 않고, 구글 공용 계정의 Apps Script가 보낸다.

1. 스크립트 속성에 `SHEET_ID`, `SITE_URL`(예 `https://hihigh.vercel.app`), `NOTIFY_EMAIL`(선택) 입력.
2. `sendTestMail` 실행 → 본인 메일로 본문 확인.
3. 방법 A(수동): 사이트 설정에서 모집을 켠 뒤 `sendRecruitAlerts` 1회 실행.
   방법 B(자동): `installRecruitAlertTrigger` 1회 실행 → 1시간마다 `Config.recruit_on`을 보고 기수당 1번 발송.
4. 보낸 사람은 `status=sent`로 바뀐다. 실패분은 `active`로 남아 다음 실행 때 다시 보낸다(하루 한도: 개인 100통 · Workspace 1,500통).
5. 모집이 끝나면 탭 내용을 비운다(개인정보 보관 최소화).


## 지원서 접수 알림 (`Code.gs`, 설계서 10장, `onApplicantChange`)

사이트가 `Applicants` 탭에 행을 추가하면(FN-P15a) 운영진 메일로 알린다. 시트 **onChange** 설치형 트리거(API 쓰기에도 반응).

1. 받는 주소는 사이트 설정의 **접수 알림 메일**(`Config.recruit_notify_email`). 없으면 속성 `APPLICANT_NOTIFY_EMAIL` → `NOTIFY_EMAIL`.
2. `installApplicantTrigger` 1회 실행 → 권한 승인. 설치 시점의 마지막 행은 "이미 본 것"으로 둔다.
3. 테스트(TC-23 ①): dev 시트 `Applicants`에 행을 직접 추가 → 1분 안에 메일 1통(제목 `[지원] 12기 홍길동`), 같은 행 수정 → 메일 없음. `applicantStatus` 로 상태 확인.
4. 하루 100건이 넘을 것 같으면 속성 `DIGEST_MODE=TRUE`(건수만 보냄).


## 운영진 활동 쓰기 · 사진 저장 창구 (`SiteUpload.gs`, FN-A12)

사이트 운영진 화면(`/admin/activities/new`)에서 활동을 쓰고 사진을 올리면, 사이트 서버가 이 웹 앱에 요청해 드라이브 **아카이브 / {현재 기수}기 / 홍보부** 아래에 활동 폴더와 사진을 만든다. 서비스 계정은 계속 **뷰어**다(개인 드라이브에는 서비스 계정이 파일을 만들 수 없음).

1. `clasp push`(또는 편집기 파일 옆 ＋ → 스크립트 → 이름 `SiteUpload` → 내용 붙여넣기) — 테스트 프로젝트(`hihigh-form-dev`) 먼저. 이 파일은 `Code.gs`에 기대지 않고 혼자 동작한다.
2. 사진 폴더: 스크립트 속성 `FOLDER_ARCHIVE`에 아카이브 폴더 id를 넣는다. 운영 프로젝트는 「하이하이 활동 아카이브」, **테스트 프로젝트는 테스트용 아카이브 폴더**(운영 사진과 섞이지 않게 따로 만든 폴더)의 id. 공용 계정이 그 폴더의 편집자, 사이트 서비스 계정이 뷰어 이상이어야 한다. 아래 “사진 폴더는 아카이브 하나로” 참고.
3. 스크립트 속성 `SITE_UPLOAD_SECRET` 추가: 24자 이상 무작위. 예) PowerShell `node -e "console.log(require('crypto').randomBytes(24).toString('base64url'))"`
4. 배포 → 새 배포 → 유형 **웹 앱** → 실행 계정 **나** · 액세스 **모든 사용자** → 권한 승인(외부 URL 접근 권한이 새로 붙는다).
5. 웹 앱 URL(`https://script.google.com/macros/s/…/exec`)을 Vercel `APPS_SCRIPT_UPLOAD_URL`, 같은 비밀값을 `APPS_SCRIPT_UPLOAD_SECRET`에 넣고 재배포. Preview는 dev 프로젝트, Production은 운영 프로젝트 값.
6. 코드를 고친 뒤에는 **배포 관리 → 기존 배포 수정 → 새 버전**으로 올려야 URL이 그대로 유지된다.

확인: 웹 앱 URL을 브라우저로 열면 `{"ok":true,"service":"hihigh-site-upload"}`가 보인다.

### 올릴 때 (`clasp`)

`.claspignore`가 스크립트 4개 파일(`appsscript.json` · `Code.gs` · `RecruitAlerts.gs` · `SiteUpload.gs`)만 올리게 한다. 운영에 올릴 때: `copy .clasp.prod.json .clasp.json; clasp push -f; clasp deploy --description "…"` → 새 배포의 웹 앱 주소(`https://script.google.com/macros/s/{배포 ID}/exec`)를 Vercel `APPS_SCRIPT_UPLOAD_URL`에. 권한(스코프)이 바뀐 뒤 첫 배포는 편집기에서 함수를 한 번 실행해 **권한 승인**을 해야 웹 앱이 열린다(안 하면 HTTP 403). 이미 있는 배포를 새 코드로 바꿀 때는 배포 관리 → 수정 → 새 버전(주소 유지).

### 지원서 드라이브 복사 (`saveApplication` · `trashRecruitTerm`, FN-P15a)

같은 웹 앱이 사이트가 S3에 받은 지원서를 드라이브 지원서 폴더의 `{기수}기/`로 복사한다(사이트가 5분짜리 주소를 넘기면 받아서 저장). 30일 삭제 때는 그 폴더를 휴지통으로 보낸다. 폴더는 사이트 설정의 **드라이브 지원서 폴더**에서 오고, 스크립트 속성 `RECRUIT_FOLDER_ID`를 넣으면 그 폴더로만 허용한다(선택). 코드를 올린 뒤 **새 버전으로 배포**해야 동작한다. 순서는 `docs/04_운영/06_AWS_S3_지원서저장소_설정.md` 7-1.
### 인스타그램 공식 API 연결 (권장)

구글 서버에서 인스타그램 공개 페이지를 읽으면 "로그인 필요"로 막히는 경우가 많다. 공식 API(무료)를 연결하면 동아리 계정 게시물의 사진을 안정적으로 가져온다. 2026-11 기준 새 Meta 앱은 **통합 로그인(Unified login)** 방식으로 안내된다.

1. 동아리 인스타를 프로페셔널 계정(크리에이터 · 비즈니스)으로 전환.
2. developers.facebook.com(페이스북 계정 로그인) → 앱 만들기(Instagram 사용 사례) → 비즈니스 포트폴리오 선택(무료, 이름 · 이메일만) → "API setup with Unified login".
3. 앱 역할에 동아리 인스타 계정을 테스터로 추가하고, 인스타 웹 `instagram.com/accounts/manage_access` → 테스터 초대에서 수락.
4. "1. 앱 구성" → 새로운 구성 만들기(권한은 `instagram_basic`만 있으면 된다) · 리디렉션 URL에 사이트 주소 저장 → 토큰 생성(시스템 사용자 토큰, 만료 없음).
5. 스크립트 속성 `IG_ACCESS_TOKEN`에 토큰 저장(채팅 · 레포에 올리지 않는다) → 편집기에서 `siteCheckInstagramApi` 실행.
   - 로그에 "인스타 계정 ID 후보"가 나오면 그 숫자를 `IG_USER_ID` 속성에 넣고 다시 실행 → `연결된 계정(통합 로그인 · 만료 없음): @…`이면 성공.
   - 예전 Instagram 로그인 토큰(60일)이면 `IG_USER_ID` 없이 바로 성공하고, `siteInstallTokenRefresh`를 1회 실행해 매주 자동 갱신.

### 인스타 인사이트 매일 기록 (`Insights.gs`, FN-A19 · ADR-27)

운영진 화면 **인사이트**(`/admin/insights`)가 읽는 `Insights`(하루 한 줄) · `InsightsPosts`(게시물 한 줄) 탭을 채운다. 위 인스타 공식 API 연결이 먼저 돼 있어야 한다(같은 토큰 · `SiteUpload.gs` 함수를 같이 쓴다).

1. 토큰에 인사이트 권한 추가: 앱 구성 → 권한에 `instagram_manage_insights`(통합 로그인) / `instagram_business_manage_insights`(Instagram 로그인) 체크 → **토큰을 새로 생성**해 `IG_ACCESS_TOKEN`에 덮어쓰기. 스크립트 속성 `SHEET_ID`가 있어야 한다(dev = `club-data-dev`, 운영 = `club-data`).
2. 코드 올리기: `clasp push`(`.claspignore`에 `Insights.gs` 포함) 또는 편집기 ＋ → 스크립트 → 이름 `Insights` → 붙여넣기. **테스트 프로젝트(`hihigh-form-dev`) 먼저.**
3. 편집기에서 `siteCheckInsights` 실행 → 로그에 `계정 @… · 팔로워 …`, 어제 조회수, 최근 게시물 숫자가 나오면 권한 OK. “계정 인사이트 실패”면 1을 다시.
4. `collectInsightsDaily` 한 번 실행 → 시트에 두 탭이 생기고 지난 게시물까지 채워진다. 게시물 인사이트는 호출 한도 때문에 한 번에 최대 150개(약 1분)씩 읽으므로, 로그에 `아직 못 읽은 게시물 N개`가 나오면 한 번 더 실행한다(자동 실행이면 다음 날 이어서).
5. **운영 프로젝트(`hihigh-form`)에서만** `installInsightsTrigger` 1회 실행 → 매일 5시 자동 기록. dev는 트리거 없이 필요할 때만 실행.

팔로워 · 계정 조회수는 기록을 시작한 날부터 쌓인다(인스타가 지난 기록을 주지 않음). ‘노출 수’는 2025-04에 없어져 ‘조회수’로 기록한다. 웹 앱이 아니므로 다시 배포할 필요는 없다.

공식 API는 **연결된 동아리 계정의 게시물만** 찾는다. 토큰이 없거나 못 찾으면 아래 공개 페이지 방식으로 한 번 더 시도한다.

인스타그램 게시물 사진은 공개 임베드 페이지의 게시물 데이터(`contextJSON`)에서 **모두** 찾고(없으면 임베드 이미지 1장 → og:image), `000_instagram.jpg`부터 장수 제한 없이 저장한다(사이트가 5장씩 나눠 요청). 비공개 · 로그인 필요 게시물이거나 인스타그램이 요청을 막으면 실패하고, 운영진 화면에서 사진을 직접 올리면 된다.

코드를 고친 뒤에는 **배포 → 배포 관리 → ✏️ 수정 → 버전: 새 버전 → 배포**로 올린다(웹 앱 주소는 그대로).

## 사진 폴더는 아카이브 하나로 (BL-86, 2026-11-27 — BL-84 `FOLDER_INSTAGRAM` 대체)

사이트에서 만드는 활동 폴더(인스타 사진 · 직접 올린 사진 · 모집 첫 화면 사진)는 모두 **아카이브 / {현재 기수}기 / 홍보부** 아래에 생긴다. 기수는 사이트가 Config `current_term`을 보내고, 폴더가 없으면 스크립트가 만든다. 13기가 되어도 속성을 바꿀 필요가 없다.

1. 스크립트 속성에 `FOLDER_ARCHIVE` = 「하이하이 활동 아카이브」 폴더 id를 넣는다. 이 웹 앱을 실행하는 공용 계정이 그 폴더의 **편집자**, 사이트 서비스 계정이 **뷰어 이상**이어야 한다(아카이브에 공유해 두면 아래 폴더에 이어진다).
2. `FOLDER_INSTAGRAM`은 지운다(더 이상 읽지 않는다).
3. `FOLDER_PROMO` · `FOLDER_CULTURE` · `FOLDER_VOLUNTEER` · `FOLDER_COMMON`도 지운다(BL-87: 활동 제출 폼을 끝내서 읽는 코드가 없다). `FOLDER_ARCHIVE`가 없으면 사진 저장이 되지 않으니 **먼저 `FOLDER_ARCHIVE`를 넣고 새 버전을 배포한 뒤** 지운다.
4. `SiteUpload.gs`를 붙여 넣고 **새 버전으로 다시 배포**한다.

사진 추가 · 삭제는 아카이브 / N기 / 부서 폴더 바로 아래의 활동 폴더면 된다(예전 활동 · 지난 기수 포함). 그 밖의 곳에 있는 활동 폴더는 아카이브의 부서 폴더로 옮겨야 한다(폴더 id는 그대로라 시트는 고칠 것이 없다). 사이트 설정의 현재 기수가 비어 있으면 새 활동 폴더를 만들지 못한다.
