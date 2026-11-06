# 기능 5개 — Claude Code에 시킬 프롬프트 모음 (2026-11-04)

> 전제: `CLAUDE_CODE_통합_프롬프트.md`대로 PR #1~#3가 내 포크 `preview/all`에 올라가 있고 Vercel에서 확인됨.
> 각 기능은 **브랜치 하나 · Claude Code 세션 하나**. 끝나면 `/clear`. 커밋 · 푸시는 내가 한다.
> 시안 원본: 같은 폴더의 `activities-carousel.html`(캐러셀, 움직임 포함) · `hihigh-screens.html`(모집 · 한마디 · 양식함 · FAQ 정적 시안).

## 순서와 브랜치

| 순서 | 기능 | 브랜치 | 문서 ID | 예상 |
| --- | --- | --- | --- | --- |
| 1 | 활동 캐러셀 | `feat/BL-10-activity-carousel` | SCR-P03 · FN-P09 · P09a | 8h |
| 2 | 한마디(작성 · 벽 · 운영진) | `feat/BL-26-voice` | SCR-P08 · P08-1 · A05 · FN-P16 · P17 · A09 | 13h |
| 3 | 모집 · 지원 제출 + 지원자 관리 | `feat/BL-24-recruit-submit` | SCR-P07 · A06 · FN-P15 · P15a · A10 | 10h |
| 4 | 양식함(폴더 · 화면 편집) | `feat/BL-17-templates` | SCR-A04 · FN-A08 · A08a | 6h |
| 5 | FAQ 시트화 | `feat/BL-28-faq-sheet` | SCR-P10 · FN-P18 | 3h |

공통 시작 명령 (기능마다 브랜치 이름만 바꿈):

```powershell
cd C:\dev\hihigh
git switch preview/all; git pull
git switch -c feat/BL-10-activity-carousel
claude
```

공통 마무리 (Claude Code가 검사 통과시킨 뒤):

```powershell
npm run dev                      # 브라우저로 직접 확인
git add -A; git commit -m "feat(...): ..."     # 메시지는 Claude Code가 보여준 PR 초안 제목
git push -u origin feat/BL-10-activity-carousel
# Vercel → Deployments에서 이 브랜치 미리보기 열기 → 폰으로도 확인
# 괜찮으면: git switch preview/all; git merge --no-ff feat/BL-10-activity-carousel; git push
```

모든 프롬프트 공통 규칙(CLAUDE.md에 있지만 다시): 새 패키지 금지 · 설정 파일 변경 금지 · 데이터는 `src/lib/repo/*`로만 · 색은 토큰만 · 끝에 `npm run typecheck && npm run lint && npm test && npm run build` 통과 · PR 설명 초안 제시 · 커밋은 사람이.

---

## 1. 활동 캐러셀 (BL-10)

`BL-10_캐러셀_프롬프트.md` 2장의 프롬프트를 그대로 쓴다. 바뀐 점 하나만 추가해서 붙여넣는다:

```text
(추가) 호버 동작은 시안 최신본 기준이다: 마우스를 올린 카드가 가운데로 온 뒤 scale 1.42로 한 번 더 커지고, 설명은 오른쪽 별도 열이 아니라 그 사진 오른쪽에 붙은 반투명 카드(.desc, 320px, backdrop-filter)로 뜬다. 무대를 170px 왼쪽으로 밀고 오른쪽 이웃은 110px 더 밀어낸다. 설명 위로 마우스를 옮겨도 유지되고(버튼 클릭 가능), 무대(.stage) 밖으로 나가야 사라진다. 시안 파일의 render() · desc 위치 계산 · stage mouseleave 처리를 그대로 옮겨라. 아래 격자 목록은 없다 — 캐러셀이 필터된 전체 활동을 돌고 오른쪽 위에 "3 / 24" 카운터.
```

---

## 2. 한마디 · 대나무숲 (BL-26 · 27)

```text
"한마디"(익명 소통) 기능을 만들어줘. 먼저 읽을 것(해당 절만): docs/01_기획/04_화면설계서.md SCR-P08(작성) · SCR-P08-1(모두의 한마디) · SCR-A05(운영진),
docs/01_기획/03_기능명세서.md FN-P16 · FN-P17 · FN-A09, docs/02_설계/02_데이터정의서.md Voices 탭, docs/02_설계/03_API_인터페이스명세서.md submitVoiceAction · setVoiceHiddenAction · saveVoiceNoteAction,
docs/02_설계/01_시스템아키텍처_ADR.md ADR-15. 정적 시안: %USERPROFILE%\OneDrive\유승연\하이하이 웹\repo-seed\patches\hihigh-screens.html 의 ② ③ 절(PC · 폰).

만들 것:
1. src/lib/schemas/voice.ts (VoiceRow · VoiceInput zod: kind 5종, scope public|staff, body 10~500자, 전화번호/이메일 패턴이면 거절 "연락처는 적지 말아 주세요"),
   src/lib/repo/voices.ts (getPublicVoices({page}) 600초 태그 voices · listVoicesForAdmin({scope, month}) 캐시 없음 · appendVoice · setVoiceHidden · saveVoiceNote; id V-YYYYMMDD-xxxx, month 자동),
   src/lib/rate-limit.ts (IP당 10분 5건, 메모리 Map, 서버 액션 전용).
2. src/app/(public)/voice/page.tsx + voice-form.tsx('use client', 3단계 말풍선: 종류 선택 → 공개 범위 → 내용. 가운데 카드 최대 560px, 화면에 다른 요소 없음. 숨은 필드(honeypot) + 쿠키로 같은 브라우저 1분 1건). 서버 액션 submitVoiceAction은 인증 없는 유일한 쓰기 액션 — zod → rate limit → appendRow → scope가 public이면 invalidate(TAGS.voices). 성공 시 "전해졌어요" + [모두의 한마디 보기](/voice/wall) [하나 더 남기기].
3. src/app/(public)/voice/wall/page.tsx: 공개 글만 최신순 50건 + [더 보기], 종류 칩(URL ?kind=), PC 3열 · 폰 1열 카드(.voice-card), 상단 [한마디 남기기] → /voice. hidden=TRUE는 제외.
4. src/app/admin/(protected)/voice/page.tsx + actions.ts: 운영진만/공개 탭, 월 필터, 숨기기/되살리기, 메모 저장, "에이전트용 복사"(선택 월의 글을 텍스트로 묶어 클립보드 — 작은 클라이언트 컴포넌트). 운영진 레이아웃 탭에 "한마디 관리" 추가.
5. src/lib/cache.ts TAGS에 voices 추가. src/lib/seed.ts에 예시 글 6개(공개 4 · 운영진만 2). 헤더 메뉴: Config voice_on이 TRUE일 때만 "한마디" 표시(SettingsInputSchema · 설정 화면에 voice_on 체크박스 추가, 데이터정의서 Config 키 참고).
6. CSS는 globals.css 끝 블록에 .voice-* 로, 토큰만. 말풍선 모양은 시안 .bubble/.choices/.compose 참고.
7. 테스트: VoiceInput 검증(길이 · 연락처 패턴 · enum) vitest 1개, rate-limit 1개.

AC: FN-P16 · P17 · A09의 AC 전부. 끝나면 검사 4개 통과 → 환경변수 없이 npm run start로 /voice, /voice/wall, /admin/voice(로그인 후) 응답 확인 → PR 설명 초안.
```

---

## 3. 모집 · 지원 제출 + 지원자 관리 (BL-24 · 29)

```text
모집 페이지를 재설계하고 사이트 안에서 지원서를 제출받게 해줘. 먼저 읽을 것: docs/01_기획/04_화면설계서.md SCR-P07 · SCR-A06, docs/01_기획/03_기능명세서.md FN-P15 · FN-P15a · FN-A10,
docs/02_설계/02_데이터정의서.md Config의 recruit_* 키 · Applicants 탭 · 드라이브 recruit/ 폴더, docs/02_설계/03_API_인터페이스명세서.md submitApplicationAction · 지원자 액션 · 4.1 서비스 계정 범위(drive.file) · 4.3 업로드 API,
docs/02_설계/05_보안_개인정보정책서.md 업로드 규칙, docs/02_설계/01 ADR-13(개정). 정적 시안: hihigh-screens.html ① 절.

만들 것:
1. Config 키 추가(SiteConfigSchema · SettingsInputSchema · 설정 화면 "모집" 절): recruit_schedule(여러 줄, "단계|기간"), recruit_notify_email(기본 hihigh0909@naver.com), recruit_folder_id(드라이브 recruit/ 폴더 ID). 기존 recruit_on · recruit_term · recruit_period · recruit_text · recruit_file_url 유지.
2. src/app/(public)/recruit/page.tsx: 접수 일정 4단계 블록(recruit_schedule 파싱, 오늘 기준 현재 단계 강조 — format.ts의 todayKST), 지원서 내려받기, 제출 폼(이름 · 연락처 · 1지망 부서 · 파일 · 개인정보 동의 · honeypot). recruit_on이 FALSE면 "지금은 모집 기간이 아니에요" 한 줄만.
3. src/lib/google/drive.ts에 uploadFile(folderId, name, mime, bytes) 추가 — multipart 업로드(uploadType=multipart), 서비스 계정 범위를 drive.readonly → drive.file + 필요한 최소로(auth.ts SCOPES 수정, API 명세서 4.1 기준). 파일은 서버에 저장하지 않고 바로 드라이브로.
4. src/lib/schemas/applicant.ts + src/lib/repo/applicants.ts: Applicants 탭(id A-{term}-{순번} · submitted_at · term · name · contact · dept1 · file_id · file_url · status · note), listApplicants · setApplicantStatus · saveApplicantNote.
5. 서버 액션 submitApplicationAction(formData): 인증 없음, zod(이름 2~20 · 연락처 숫자/하이픈 · 부서 enum · 동의 필수), 파일 pdf/docx/hwp/hwpx 10MB(확장자 + MIME 둘 다), rate limit IP 10분 3건 → 드라이브 recruit/{term}/{term}_{이름}_{연락처뒤4}.ext 업로드 → Applicants 행 추가 → 완료 화면("접수됐어요 · 서류 발표 {recruit_schedule의 2단계}"). 실패 시 필드별 문구. 시트 미연결(예시 모드)이면 "지금은 제출을 받을 수 없어요" 안내.
6. src/app/admin/(protected)/applicants/page.tsx + actions.ts: 목록(기수 필터) · 상태(received/reviewed/done) · 메모 · 드라이브 링크 · "모집 종료 30일 지난 파일 삭제" 체크리스트 문구. 운영진 레이아웃 탭 "지원자" 추가.
7. apps-script/Code.gs: onApplicantChange(e) — Applicants 탭 행 추가 시 recruit_notify_email로 GmailApp 메일(제목 "[지원] {term}기 {name}", 본문에 file_url). 설치 함수 installApplicantTrigger(). 자동화설계서 10장 기준. Node vm 하네스 테스트는 기존 방식대로 1개.
8. 테스트: 파일 검증(확장자 · 크기) · recruit_schedule 파서 vitest.

AC: FN-P15a · FN-A10의 AC 전부. 검사 4개 통과 → 예시 모드로 /recruit(recruit_on seed를 TRUE로 바꿔 확인) · /admin/applicants 응답 확인 → PR 초안. 환경변수 · 시트 탭 · 드라이브 폴더가 새로 필요하면 PR 초안에 "사람이 할 일" 목록으로 적어줘.
```

---

## 4. 양식함 (BL-17)

```text
운영진 자료함을 "양식함 탭(폴더) + 자료 탭"으로 바꾸고 화면에서 추가 · 수정 · 보관하게 해줘. 읽을 것: docs/01_기획/04_화면설계서.md SCR-A04, docs/01_기획/03_기능명세서.md FN-A08 · FN-A08a,
docs/02_설계/02_데이터정의서.md 2.6 Templates(category = 폴더명 자유 텍스트, 초기 행 표), docs/02_설계/03_API_인터페이스명세서.md saveTemplateAction · archiveTemplateAction. 정적 시안: hihigh-screens.html ④ 절.

만들 것: src/lib/schemas/others.ts TemplateRowSchema의 category를 enum → 자유 텍스트(1~30자)로; src/lib/repo/templates.ts에 saveTemplate(새 행 id T-{다음 번호} 또는 기존 id 갱신, 헤더 이름으로 열 찾기 · 쓰기 전 id 재조회) · archiveTemplate; 
src/app/admin/(protected)/resources/page.tsx: 탭(양식함 = category가 리크루팅 · OT · 부서부원 회식 등 "폴더" 행 / 자료 = 운영 · 에이전트 · 회계 · 홍보), 폴더 아코디언(<details>), 행마다 [열기] [사본] [수정]; 추가 · 수정 폼은 같은 페이지 하단 <form action={서버액션}>(폴더 datalist로 기존 폴더 제안 + 새 폴더 입력), [보관]은 archived=TRUE. 클라이언트 JS 없이. 시트 Templates 초기 행은 src/lib/seed.ts 예시에도 반영(리크루팅 4 · OT 2 · 부서부원 회식 1).

AC: FN-A08a의 AC. 검사 4개 → /admin/resources 응답 → PR 초안.
```

---

## 5. FAQ 시트화 (BL-28)

```text
FAQ 문항을 코드에서 시트 Faq 탭으로 옮겨줘. 읽을 것: docs/01_기획/04_화면설계서.md SCR-P10, docs/01_기획/03_기능명세서.md FN-P18, docs/02_설계/02_데이터정의서.md Faq 탭(id · question · answer · order · published). 정적 시안: hihigh-screens.html ⑤ 절.

만들 것: src/lib/schemas/faq.ts, src/lib/repo/faq.ts(getFaq() 600초 태그 faq, published=TRUE만 order 순, 행 검증 실패는 건너뜀), TAGS.faq, 설정 화면 [사이트에 바로 반영]에 faq 포함. src/app/(public)/faq/page.tsx는 getFaq()로 렌더(answer는 일반 텍스트, 빈 줄로 문단; 링크는 URL 문자열을 <a>로만 변환, HTML 렌더링 금지). src/lib/seed.ts에 지원자 관점 9문항(답은 "[지원서 확인 후 채움]" 그대로). 운영진 자료함에 "FAQ 시트에서 열기" 링크.

AC: 시트에서 published를 끄면 10분 안에(또는 바로 반영 후) 사라진다. 검사 4개 → PR 초안.
```

---

## 사람이 준비할 것 (코드와 별개)

| 기능 | 시트 · 드라이브 · 설정 |
| --- | --- |
| 한마디 | `club-data`에 `Voices` 탭(헤더: id · created_at · kind · scope · body · hidden · note · month), Config `voice_on` |
| 모집 | `Applicants` 탭(헤더는 데이터정의서), 드라이브 `recruit/` 폴더 만들고 **서비스 계정을 편집자로** 공유 → Config `recruit_folder_id`, `recruit_schedule`, `recruit_notify_email`; Apps Script에 `installApplicantTrigger()` 1회 실행 |
| 양식함 | `Templates` 탭 초기 행 입력(데이터정의서 2.6 표), 드라이브 `templates/리크루팅/` 등에 파일 원본 |
| FAQ | `Faq` 탭 + 지원서 보고 답 채우기 |
| 캐러셀 | `Activities` 탭 `instagram_url` 헤더 확인 |
