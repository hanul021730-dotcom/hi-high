# apps-script — 활동 제출 폼 자동화 (FN-E01) · 모집 알림 메일 (FN-P15)

설계: `docs/02_설계/04_자동화설계서_활동제출폼.md`

```powershell
clasp login                                   # 구글 공용 계정
copy .clasp.dev.json .clasp.json; clasp push  # 테스트 프로젝트
copy .clasp.prod.json .clasp.json; clasp push # 운영 프로젝트 (테스트 통과 후)
```

1. 스크립트 편집기 → 프로젝트 설정 → 스크립트 속성 입력(설계서 5장).
2. `installTrigger` 실행 → 권한 승인.
3. 테스트 폼으로 TC-13 · TC-14.
4. 운영 가동 당일 기존 Claude 예약 동기화 작업 끄기.

## 모집 알림 메일 (`RecruitAlerts.gs`)

모집 페이지에서 이메일을 남긴 사람(시트 `RecruitAlerts` 탭, `status=active`)에게 접수 시작 안내를 보낸다. 사이트 서버는 메일을 보내지 않고, 구글 공용 계정의 Apps Script가 보낸다.

1. 스크립트 속성에 `SHEET_ID`, `SITE_URL`(예 `https://hihigh.vercel.app`), `NOTIFY_EMAIL`(선택) 입력.
2. `sendTestMail` 실행 → 본인 메일로 본문 확인.
3. 방법 A(수동): 사이트 설정에서 모집을 켠 뒤 `sendRecruitAlerts` 1회 실행.
   방법 B(자동): `installRecruitAlertTrigger` 1회 실행 → 1시간마다 `Config.recruit_on`을 보고 기수당 1번 발송.
4. 보낸 사람은 `status=sent`로 바뀐다. 실패분은 `active`로 남아 다음 실행 때 다시 보낸다(하루 한도: 개인 100통 · Workspace 1,500통).
5. 모집이 끝나면 탭 내용을 비운다(개인정보 보관 최소화).

