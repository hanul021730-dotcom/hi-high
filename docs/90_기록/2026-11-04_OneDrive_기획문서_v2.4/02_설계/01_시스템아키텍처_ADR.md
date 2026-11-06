# 시스템 아키텍처 · 기술 결정 기록(ADR)

| 항목 | 내용 |
| --- | --- |
| 문서 ID | DSGN-01 |
| 버전 | v2.4 |
| 작성 | 유승연 |
| 최종 수정 | 2026-11-02 |

## 1. 한 문장 요약

**사이트(Next.js · Vercel)는 보여주기만 하고, 데이터는 동아리 공용 구글 계정(스프레드시트 1개 + 드라이브)과 기존 HI-HIGH 신청 사이트에 그대로 둔다.** 브라우저는 구글 · HI-HIGH를 직접 부르지 않고 항상 사이트 서버를 거친다.

## 2. 구성도

```mermaid
flowchart TB
  subgraph Users[사용자]
    U1[부원 · 부서원<br/>모바일 브라우저 · 카톡 인앱]
    U2[운영진<br/>공용 비밀번호]
  end

  subgraph Vercel["Vercel (Hobby) · Next.js App Router"]
    MW[proxy.ts<br/>/admin 쿠키 검증]
    PUB[공개 페이지<br/>서버 컴포넌트 · 캐시 10분]
    ADM[운영진 페이지<br/>Server Actions · 캐시 없음]
    VOI[/voice 한마디<br/>인증 없는 제출 액션 · 봇 방지/]
    IMG[/api/img/:fileId<br/>이미지 중계 · CDN 캐시/]
    APL[/apply<br/>307 → HI-HIGH/]
    REPO[lib/repo · lib/google · lib/hihigh<br/>server-only 데이터 계층]
  end

  subgraph Google["구글 공용 계정 (동아리 소유)"]
    SA((서비스 계정))
    SHEET[(스프레드시트 club-data<br/>Config · Staff · History<br/>Activities · Ledger · Templates · Voices)]
    DRIVE[(드라이브 하이하이 활동 아카이브<br/>홍보부 · 문화부 · 봉사부 · 공통 · site)]
    FORM[활동 제출 구글폼]
    RAPP[/recruit 지원서 제출<br/>multipart 액션 · 봇 방지/]
    GAS2[Apps Script<br/>onApplicantChange → 메일]
    GAS[Apps Script<br/>onFormSubmit]
  end

  HH[HI-HIGH 신청 사이트<br/>CloudFront · API Gateway · Lambda · DynamoDB]

  U1 --> PUB
  U1 --> IMG
  U1 --> VOI --> REPO
  U2 --> MW --> ADM
  PUB --> REPO
  ADM --> REPO
  IMG --> REPO
  REPO -- Sheets API v4 --> SHEET
  REPO -- Drive API v3 --> DRIVE
  REPO -- GET /activities --> HH
  SA -. 편집자 권한 .- SHEET
  SA -. 뷰어 권한, recruit/만 편집자 .- DRIVE
  FORM --> GAS
  GAS -- 행 추가 --> SHEET
  GAS -- 폴더 생성 · 사진 이동 --> DRIVE
  U1 -. 신청은 새 탭 .-> APL -.-> HH
  U1 --> RAPP --> REPO
  REPO -- 파일 업로드 drive.file --> DRIVE
  SHEET -- Applicants 새 행 --> GAS2
```

## 3. 구성 요소

| 구성 요소 | 기술 | 책임 | 소유 계정 |
| --- | --- | --- | --- |
| 웹 사이트 | Next.js 16(App Router) · TypeScript · 일반 CSS(변수 토큰) · npm | 화면 렌더링, 운영진 쓰기, 이미지 중계, `/apply` 리다이렉트 | GitHub `SHK500/hihigh`(→ 조직 `hihigh-club`으로 이전 예정) / Vercel `hihigh.vercel.app` |
| 데이터 계층 | `lib/google/*` · `lib/repo/*` · `lib/hihigh.ts` (server-only) | 외부 API 호출 · 검증(zod) · 캐시 태그 | 레포 |
| 콘텐츠 저장소 | 구글 스프레드시트 `club-data` | 설정 · 운영진 · 연혁 · 활동 · 회비 · 자료함 · 한마디 | 구글 공용 계정 |
| 파일 저장소 | 구글 드라이브 `하이하이 활동 아카이브` | 활동 사진 · 배너 · 운영진 사진 | 구글 공용 계정 |
| 서비스 계정 | Google Cloud 프로젝트 `hihigh` | 사이트 서버가 시트 · 드라이브에 접근하는 신원 | 구글 공용 계정 |
| 입력 자동화 | 구글폼 + Apps Script(installable trigger) | 활동 제출 → 행 · 폴더 · 사진 정리 | 구글 공용 계정 |
| 지원서 접수 | 사이트 `/recruit` 제출 폼(Server Action multipart) + 서비스 계정 드라이브 업로드 + Apps Script 메일 | 지원서 파일 → 드라이브 `recruit/{기수}/`, `Applicants` 탭, 알림 메일. 구글폼은 폴백 | 구글 공용 계정 |
| 일정 원천 | HI-HIGH 신청 사이트 API | 공개 활동 목록 | 동아리 AWS 계정(이전 예정, C2) |

## 4. 데이터 흐름

### 4.1 공개 페이지 읽기

1. 요청 → 서버 컴포넌트가 `lib/repo`의 함수 호출(예: `getPublishedActivities()`).
2. repo 함수는 `fetch`로 Sheets API를 부르며 `next: { revalidate: 600, tags: ['activities'] }`를 **반드시** 지정한다(Next.js 15 이후로 fetch는 기본 캐시되지 않는다. 설치 버전의 캐시 API는 `lib/cache.ts`에서만 다룬다). 기존 레포의 `export const dynamic = "force-dynamic"`은 공개 페이지에서 제거한다(매 요청 시트 조회 → 할당량 초과).
3. 응답 행 → zod로 검증 · 변환 → 화면.
4. 외부 실패 시: 이전에 만든 페이지가 있으면 그대로 제공(재생성 실패 시 기존 캐시 유지), 영역 단위 실패는 컴포넌트에서 잡아 안내 문구.

### 4.2 운영진 쓰기

1. 폼 제출 → Server Action → `requireAdmin()`(쿠키 재검증) → zod 입력 검증.
2. 시트에서 대상 행을 **id로 다시 찾음**(행 번호는 그 사이 바뀔 수 있음) → `values.update`.
3. `revalidateTag('activities' | 'config' …)` → 공개 페이지가 다음 요청부터 새 데이터.

### 4.3 한마디 제출(인증 없는 쓰기)

`/voice` 폼 → `submitVoiceAction` → `voice_on` 확인 → honeypot · 쿠키 1분 · IP 메모리 10분 5건 → zod → `Voices` 탭 `appendRow`(이름 · IP 저장 안 함) → `scope=public`이면 `revalidateTag('voices')`. 서비스 계정 쓰기 권한은 시트 전체이지만 코드는 `lib/repo/voices.ts`에서만 append를 허용한다.

### 4.4 활동 제출(자동화)

구글폼 제출 → Apps Script `onActivitySubmit(e)` → 잠금 → 응답 ID 중복 확인 → 부서 폴더 아래 활동 폴더 생성/재사용 → 업로드 파일 이동 → Activities 행 추가(`published=FALSE`) → 메일 알림. 상세: `04_자동화설계서_활동제출폼.md`.

### 4.5 이미지

`<img src="/api/img/{fileId}?w=800">` → Route Handler가 허용 목록 확인 → 서비스 계정으로 드라이브 썸네일(크기 지정) 또는 원본을 받아 스트리밍 → Vercel CDN이 7일 캐시. **드라이브 폴더는 “링크 공개”로 열지 않는다**(비공개 활동 사진 보호).

## 5. 캐시 설계

| 태그 | 데이터 | 갱신 주기 | 즉시 갱신 트리거 |
| --- | --- | --- | --- |
| `config` | Config 탭 | 10분 | 설정 저장(FN-A06), 바로 반영(FN-A07) |
| `staff` · `history` | Staff · History 탭 | 10분 | 바로 반영 |
| `activities` | Activities 탭 | 10분 | 공개 전환(FN-A04), 바로 반영 |
| `drive` | 활동 폴더 파일 목록 | 10분 | 바로 반영 |
| `ledger` | Ledger 탭 | 10분 | 바로 반영 |
| `templates` | Templates 탭 | (운영진만 사용, 캐시 없음) | — |
| `schedule` | HI-HIGH 활동 목록 | 10분 | 바로 반영 |
| `voices` | Voices 탭(공개 벽) | 10분 | 한마디 제출(public), 숨기기/되살리기, 바로 반영 |
| `faq` | Faq 탭 | 10분 | 바로 반영 |
| `templates` | Templates 탭(자료함) | (운영진만, 캐시 없음) | 양식 저장 · 보관 |

## 6. 외부 제약 (설계 D3 · D4에서 수치 재확인)

| 대상 | 제약 | 대응 |
| --- | --- | --- |
| Sheets API | 프로젝트 · 사용자별 분당 읽기 요청 한도 | 캐시 10분 + 탭 단위 한 번에 읽기(`values.batchGet`) |
| Drive API | 요청 한도, 썸네일 링크는 수 시간 유효 | 폴더 목록 10분 캐시, 썸네일 링크는 요청 시 새로 조회 |
| Vercel 함수 | 응답 본문 크기 제한(약 4.5MB) · 실행 시간 제한 | 썸네일(크기 지정) 우선, 원본은 4MB 이하만 |
| Vercel Hobby | 비상업 용도 · 팀원 초대 불가 | 공용 계정 단일 로그인, 협업은 GitHub |
| HI-HIGH API | 응답 필드 미확정, 장애 가능 | zod `passthrough` + 방어적 매핑, 4초 제한시간 |
| 구글폼 파일 업로드 | 응답자 구글 로그인 필요, 업로드 파일은 폼 소유자 드라이브 사용 | 폼 설명에 안내, 처리 후 이동 |

## 7. 기술 결정 기록 (ADR)

> 형식: 맥락 → 결정 → 검토한 대안 → 결과(얻는 것 / 잃는 것) → 되돌릴 조건. 결정을 바꿀 때는 기존 ADR을 고치지 않고 **새 ADR을 추가**하고 기존 것에 “대체됨: ADR-xx”를 적는다.

| ID | 결정 | 상태 |
| --- | --- | --- |
| ADR-01 | Next.js App Router + TypeScript | 채택 |
| ADR-02 | 호스팅 Vercel Hobby | 채택 |
| ADR-03 | 콘텐츠 저장소 = 구글 스프레드시트 | 채택 (노션안 대체) |
| ADR-04 | 사진 = 드라이브(비공개) + 서비스 계정 + 이미지 중계 | 채택 |
| ADR-05 | 일정 = HI-HIGH API 읽기 | 채택 |
| ADR-06 | 운영진 인증 = 공용 비밀번호 + 서명 쿠키 | 채택 (개별 계정안 기각) |
| ADR-07 | 활동 등록 = 구글폼 + Apps Script, 폴더 동기화 폐기 | 채택 |
| ADR-08 | 운영진 쓰기 = Server Actions | 채택 |
| ADR-09 | 사이트 주소 = 환경변수 1곳, 도메인은 공개 직전 | 채택 |
| ADR-10 | 구글 API 호출 = google-auth-library + fetch | 채택 |
| ADR-11 | UI = Tailwind + shadcn/ui, 하이파이 디자인 없음 | 대체됨(ADR-14) |
| ADR-12 | 품질 = 타입 · 린트 · 테스트 · 빌드 CI + PR 리뷰 + 수동 체크리스트 | 채택 |
| ADR-13 | 지원서 제출 = 사이트 안 업로드(드라이브 `drive.file`) — **개정 v2.4**, 구글폼은 폴백 | 채택(개정) |
| ADR-14 | 기존 레포(`SHK500/hihigh`) 채택 · UI = 일반 CSS 변수 토큰, Tailwind · shadcn 미도입 | 채택 (ADR-11 대체) |
| ADR-15 | 한마디(대나무숲) = 사이트 안 익명 폼, 인증 없는 유일한 쓰기 | 채택 |

### ADR-01 Next.js App Router + TypeScript
- **맥락**: 활동 상세를 카톡 · 인스타에 공유하면 미리보기(OG)가 떠야 하고, 토큰은 서버에만 있어야 한다.
- **결정**: Next.js(App Router, 서버 컴포넌트) + TypeScript strict.
- **대안**: Astro(공개만이면 더 가벼움), 순수 HTML + JS(HI-HIGH 방식 — OG · 토큰 은닉 어려움).
- **결과**: 서버 렌더 · 캐시 태그 · Server Actions를 한 프레임워크에서. 대신 빌드 구조가 복잡.
- **설치 버전**: 기존 레포의 **Next.js 16.4.3 · React 19**로 고정. 16에서는 `middleware.ts` 대신 `proxy.ts`를 쓰고, 캐시 · 라우팅 API는 설치본의 `node_modules/next/dist/docs`(레포 `AGENTS.md`가 가리킴)를 기준으로 한다 — 학습된 지식보다 그 문서가 우선.
- **되돌릴 조건**: 운영진 영역을 없애고 공개만 남기면 Astro 검토.

### ADR-02 Vercel Hobby
- **결정**: GitHub 연결, PR = 미리보기 배포, `main` = 운영 배포.
- **대안**: Cloudflare Pages, AWS(S3+CloudFront+Lambda), Netlify.
- **결과**: 설정 0, 1분 롤백. 대신 비상업 약관 · 팀원 초대 불가 · 함수 응답 크기 제한.
- **되돌릴 조건**: 상업 이용 · 트래픽 급증 · 팀 기능 필요 → Pro 또는 Cloudflare.

### ADR-03 콘텐츠 저장소 = 구글 스프레드시트 (`club-data` 1개)
- **맥락**: 차기 운영진이 코드 없이 고쳐야 한다. 기존 활동 기록은 노션(개인 소유 · 무료 플랜 제약).
- **결정**: 스프레드시트 1개, 탭 6개(+ 폼 응답 탭). 공용 계정 소유, 서비스 계정에 편집자 공유.
- **대안**: Notion(v1.2 채택 후 철회), Supabase(관계형 · 인증 — 운영진 편집 진입장벽), HI-HIGH DynamoDB.
- **결과**: 편집 쉬움 · 버전 기록 내장 · 폼 연동 자연스러움. 대신 스키마 강제 없음 → 코드에서 zod 검증 필수, 헤더 행 보호.
- **되돌릴 조건**: 회원 로그인 · 포인트 등 관계형 데이터가 필요해지면 Supabase로(시트 → CSV 이관).

### ADR-04 사진 = 드라이브(비공개) + 서비스 계정 + 이미지 중계
- **맥락**: 부서 폴더 구조가 이미 있고, 부원은 앱 없이 업로드한다. 비공개 활동 사진은 노출되면 안 된다.
- **결정**: 폴더는 비공개 유지, 서비스 계정에 뷰어 공유. 사이트 `/api/img`가 허용 목록 확인 후 중계 + CDN 캐시.
- **대안**: 폴더 “링크 공개” + 썸네일 URL 직접 사용(비공식 · 비공개 사진 노출), Vercel Blob(이중 저장).
- **결과**: 원본은 한 곳, 노출 통제 가능. 대신 중계 코드 · 함수 호출 비용.
- **되돌릴 조건**: 드라이브 정책 변경으로 썸네일 조회가 막히면 Vercel Blob 동기화 검토.

### ADR-05 일정 = HI-HIGH API 읽기
- **결정**: `GET /activities`를 서버에서 10분 캐시로 읽는다. 신청은 HI-HIGH로 보낸다.
- **대안**: 구글 캘린더(이중 입력), 시트 일정 탭(이중 입력).
- **결과**: 운영진 입력 1회. 대신 HI-HIGH 응답 구조에 의존 → 방어적 매핑.

### ADR-06 운영진 인증 = 공용 비밀번호 + 서명 쿠키
- **맥락**: HI-HIGH 임원진 개별 계정은 10명이 비밀번호를 잊어 재발급이 반복됐다. 이 사이트의 쓰기 범위(공개 전환 · 설정)는 좁다.
- **결정**: 16자 이상 문구형 비밀번호 1개(bcrypt 해시만 환경변수), 로그인 1초 지연, `jose` HS256 서명 쿠키 90일, 쿠키에 비밀번호 버전(`pv`) 포함 → 비밀번호 교체 = 전원 로그아웃.
- **대안**: HI-HIGH Cognito 재사용(기각 — 재발급 부담), Supabase Auth · 구글 로그인(170명 계정 관리 부담).
- **결과**: 외울 것 1개. 대신 “누가” 했는지 사이트에서 구분 불가(시트 변경 기록으로 일부 보완).
- **되돌릴 조건**: 개인 금전 정보 · 회원 데이터를 다루는 기능이 생기면 개별 계정.

### ADR-07 활동 등록 = 구글폼만 + Apps Script
- **맥락**: 기존에는 Claude 예약 작업이 노션 ↔ 드라이브 폴더를 동기화(개인 계정 종속).
- **결정**: 등록 경로를 구글폼 하나로 고정. Apps Script가 행 · 폴더 · 사진 이동까지 처리. 기존 예약 작업은 이관 완료 후 끈다.
- **결과**: 경로 1개 → 동기화 불필요. 대신 “시트에 손으로 행 추가”는 폴더가 안 생긴다(운영진 매뉴얼에 명시).

### ADR-08 운영진 쓰기 = Server Actions
- **결정**: 로그인 · 로그아웃 · 공개 전환 · 설정 저장 · 즉시 반영은 Server Action. Route Handler는 이미지 중계와 외부 재검증 훅만.
- **결과**: API 보일러플레이트 감소, 폼과 자연스럽게 연결. 대신 **각 액션 안에서 인증 재확인**이 필수(미들웨어만 믿지 않는다).

### ADR-09 사이트 주소 = 환경변수 1곳, 도메인은 공개 직전
- **결정**: OG · sitemap · 공유 링크 · 쿠키 · 리다이렉트의 절대 주소는 `NEXT_PUBLIC_SITE_URL`에서만 읽는다. 도메인(`hihigh.kr` 1순위)은 10주차에 구매 · 연결.

### ADR-10 구글 API = google-auth-library + fetch
- **맥락**: `googleapis` 패키지는 크고, 내부 HTTP 클라이언트가 Next.js `fetch` 캐시 태그를 쓰지 못한다.
- **결정**: `google-auth-library`로 서비스 계정 액세스 토큰만 받고, REST는 `fetch` + `next.tags`로 직접 호출.
- **결과**: 캐시 제어가 한 방식으로 통일. 대신 REST 응답 타입을 직접 정의.

### ADR-11 UI = Tailwind + shadcn/ui — **대체됨: ADR-14**
- **결정(당시)**: 디자이너 없음 → Figma 하이파이 생략. shadcn/ui 컴포넌트를 레포에 복사해 쓰고, 색 · 서체는 CSS 변수 토큰으로 통일.
- **되돌릴 조건**: 리크루팅 비주얼이 필요해지면 디자이너 섭외.

### ADR-12 품질 = 타입 · 린트 CI + PR 리뷰 + 수동 체크리스트
- **결정**: GitHub Actions에서 `typecheck` → `lint` → `test` → `build`. CI에 비밀값을 두지 않는다 — `SHEET_ID`가 없으면 예시 데이터로 빌드되므로 빌드 포함이 가능하다(03_API명세서 6장). 순수 함수(날짜 · 파서 · 허용 목록)만 단위 테스트(Vitest). E2E 자동화는 하지 않고 릴리스 전 수동 체크리스트(`03_개발/04`).
- **되돌릴 조건**: 개발자 3명 이상 또는 월 배포 10회 이상.

### ADR-13 지원서 제출 = 사이트 안 업로드 → 드라이브 (개정 2026-11-02, 구글폼은 폴백)
- **맥락**: 지원자가 사이트에서 접수 일정을 보고, 양식을 받고, 작성한 파일을 **같은 화면에서** 내길 원한다(REQ-18 · REQ-21). v2.1의 구글폼안은 개발 0시간이지만 지원자가 구글 로그인을 해야 하고 화면이 바뀌어 이탈한다 — 리크루팅은 외부인 대상이라 지원자 경험이 우선.
- **결정(개정)**: `/recruit`에 사이트 안 제출 폼(이름 · 연락처 · 1지망 · 파일 · 동의). Server Action이 파일을 **메모리 스트림으로 서비스 계정 드라이브 `recruit/{기수}/`에 바로 올리고**(`drive.file` 범위, `recruit/` 폴더만 편집자), `Applicants` 탭에 행을 추가한다. Apps Script `onApplicantChange`가 `recruit_notify_email`(hihigh0909@naver.com)로 메일. 서버 디스크 · 로그 · 응답에 파일 내용을 남기지 않는다. 봇 방지 = honeypot + IP 10분 3건. 운영진은 `/admin/applicants`에서 상태 · 메모 · 30일 삭제.
- **대안**: 구글폼 파일 업로드(이전 결정 — 로그인 필요 · 화면 이탈 · 폼 사본 관리), Vercel Blob(월 비용 · 이중 저장 · 삭제 관리), 외부 폼 서비스(계정 · 비용 · 개인정보 제3자).
- **결과**: 한 곳에서 다운로드 · 제출, 구글 로그인 불필요, 명단이 시트에 바로 생김. 대신 서비스 계정에 쓰기 범위가 생기고(파일 단위 `drive.file`로 최소화), 업로드 코드 · 봇 방지 · 30일 삭제 기능을 만들어야 한다(BL-24 10h).
- **폴백**: `Config.recruit_form_url`에 구글폼을 넣으면 사이트가 제출 폼 대신 [구글폼으로 제출하기] 버튼을 보인다(코드 변경 없이 전환).
- **되돌릴 조건**: 업로드 장애(드라이브 5xx · 시간 초과로 제출 실패)가 **월 2회 이상** → 그 모집은 구글폼 폴백으로 운영하고 원인 해결 후 복귀.

### ADR-14 기존 레포 채택 · UI = 일반 CSS 변수 토큰 (ADR-11 대체)
- **맥락**: 팀원이 먼저 만든 `SHK500/hihigh`(실제 작업본 `codex/green-brand`: Next.js 16.4.3 · React 19 · npm · 일반 CSS 4종(파스텔 연두) · `/executives` · `/faq` · Vercel `hihigh.vercel.app`)가 있고, 첫 화면 · 메뉴 · 푸터 · 임원진 · FAQ UI는 그대로 쓰기로 했다. 상세는 `03_개발/06_기존레포_분석_병합계획.md`.
- **결정**: 새 레포를 만들지 않고 그 레포 위에 개발한다. Tailwind · shadcn/ui는 도입하지 않고 기존 CSS 4종의 변수 토큰(색 값은 `pastel.css` 기준으로 **유지** — 신청 사이트 `#245C45`와 같은 계열, `--brand`는 `var(--purple)` 별칭) + 일반 CSS 클래스를 확장한다. 패키지 매니저는 npm.
- **대안**: 새 레포에 Tailwind + shadcn로 다시 만들기(홈을 다시 그려야 하고 스타일 체계가 둘이 됨), Tailwind만 추가(기존 CSS와 혼용 → 규칙 충돌).
- **결과**: 첫 화면 · 배포 파이프라인을 그대로 씀, 스타일 체계 하나. 대신 폼 · 다이얼로그 · 토스트를 직접 만든다(각 50줄 내외).
- **되돌릴 조건**: 공용 컴포넌트가 30개를 넘으면 UI 라이브러리 재검토.

### ADR-15 한마디(대나무숲) = 사이트 안 익명 폼
- **맥락**: 대나무숲 · 건의를 구글폼으로 받으니 참여율이 낮다(링크 → 구글 화면 전환 · 로그인 의심 · 길게 느껴짐). 월말 정리는 이미 Claude 에이전트(대나무숲 양식)로 한다. 원하는 것: 링크 누르면 바로 열리고, 채팅처럼 3번 고르면 끝나고, 공개 OK 글은 바로 보이는 것.
- **결정**: `/voice`에 사이트 안 폼(종류 → 공개 범위 → 내용). 제출은 **인증 없는 Server Action**(이 사이트에서 유일한 공개 쓰기) → `Voices` 탭 append. 공개 글은 즉시 벽에, 운영진만 글은 `/admin/voice`에. 이름 · IP 저장 안 함. 월말에 운영진이 [에이전트용 복사]로 묶어 기존 에이전트에 입력.
- **대안**: 구글폼 유지(참여율 문제 그대로), 구글폼 임베드(iframe — 모바일에서 여전히 길고 즉시 공개 불가), 카톡 익명 오픈채팅(기록 · 분류 안 됨), 외부 익명 게시판 서비스(계정 · 광고 · 종속).
- **스팸 · 악용 위험과 대응**: 인증이 없으므로 봇 · 도배 가능. ① honeypot 숨은 필드 ② 같은 브라우저 1분 1건(쿠키) ③ IP당 10분 5건(서버 메모리) ④ 연락처 패턴 거절 ⑤ 운영진 숨기기(soft hide) + 실명 · 비방 기준(매뉴얼) ⑥ 심하면 설정 `voice_on=FALSE`로 즉시 끄기. 시트 행 수 폭증 대비: 하루 500건 넘으면 액션이 자동으로 `UPSTREAM` 거절(일일 상한, 메모리 카운터).
- **결과**: 참여 장벽 최소, 즉시 공개, 데이터가 시트에 쌓여 에이전트 입력이 됨. 대신 스팸 관리가 운영진 몫, 익명이라 답변 경로 없음(답변은 벽 · 단톡 공지로).
- **되돌릴 조건**: 한 달에 스팸 · 숨김 처리 20건 이상 → 구글폼으로 되돌리거나 부원 공용 비밀번호 게이트(운영진 비밀번호와 별개) 추가.

## 변경 이력

| 버전 | 일자 | 내용 | 작성 |
| --- | --- | --- | --- |
| v2.0 | 2026-10-29 | 최초 작성 | 유승연 |
| v2.1 | 2026-11-01 | ADR-13(지원서 구글폼) · ADR-14(기존 레포 · 일반 CSS) 추가, ADR-11 대체, ADR-12 CI에 빌드 포함, Next 16 `proxy.ts` 명시, 구성도에 `/apply` · 지원서 폼 추가 | 유승연 |
| v2.2 | 2026-11-01 | ADR-15 한마디 익명 폼, 데이터 흐름 4.3, `voices` 캐시 태그, 구성도 | 유승연 |
| v2.3 | 2026-11-01 | ADR-14 맥락 · 결정을 `codex/green-brand`(색 유지) 기준으로 | 유승연 |
| v2.4 | 2026-11-02 | ADR-13 개정(사이트 업로드 · drive.file · 구글폼 폴백), 구성도 `/recruit` 액션 · 메일 트리거, `faq` · `templates` 캐시 태그 | 유승연 |
