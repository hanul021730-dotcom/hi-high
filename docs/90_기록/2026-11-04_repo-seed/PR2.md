## 무엇을
자체 활동 신청 폼(`/apply` 폼 · `api/apply`) · 신청 승인/반려(`api/admin/applications` · 운영진 '활동 신청' 탭) · `activity_applications` 테이블 삭제. `/apply` → HI-HIGH 신청 사이트 리다이렉트는 그대로.

## 왜
활동 신청은 부원 170명이 이미 쓰는 HI-HIGH 신청 사이트(AWS)에서 받는다. 이 레포의 폼은 이름 · 연락처 · 메모만 받고 정원 검사 · 중복 방지 · 신청자 식별이 없어서, 두 곳에서 받으면 명단이 갈라지고 연락처 저장소가 하나 더 생긴다. 근거: `docs/03_개발/06_기존레포_분석_병합계획.md` 3장, ADR-04.

## 어떻게 확인했나
- [x] `npm run typecheck` · `npm run build` 통과
- [x] `/apply`가 신청 사이트로 리다이렉트

## 체크
- [x] 새 패키지 없음 · 환경변수 변경 없음

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01MgkP1vA6YoNNXHWpXJmZqL
