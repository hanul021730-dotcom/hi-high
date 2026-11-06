## 무엇을
기획 · 설계 · 개발 · 운영 문서(`docs/`), Claude Code 지침(`CLAUDE.md`, `.claude/commands`), PR/이슈 템플릿, CI(typecheck → lint → test → build), prettier · editorconfig · `.nvmrc`(22), 구글폼 자동화 초안(`apps-script/`). **코드 변경 없음.**

## 왜
둘이서 같은 기준으로 만들기 위해. 범위 · 화면 · 기능 ID · 시트 컬럼 · 코드 규칙을 레포 안에 둔다. 처음이면 `docs/README.md` → `docs/03_개발/06_기존레포_분석_병합계획.md`.

## 어떻게 확인했나
- [x] 문서 ID(REQ/FN/SCR/TC/BL/ADR) 정의 · 사용 교차 확인
- [x] CI는 `lint` · `test` 스크립트가 없으면 건너뛰도록(`--if-present`) — PR #3에서 생김

## 체크
- [x] 새 패키지 없음 · 환경변수 변경 없음

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01MgkP1vA6YoNNXHWpXJmZqL
