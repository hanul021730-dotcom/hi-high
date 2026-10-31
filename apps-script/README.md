# apps-script — 활동 제출 폼 자동화 (FN-E01)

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
