## 무엇을
저장소를 PostgreSQL → **구글 스프레드시트 + 드라이브**로 바꾼다. (base: PR #2)
- 유지: 첫 화면(hero · 스크롤 소개 · 부서 카드 · FAQ 카드) · 상단 메뉴 · 푸터 · 역대 임원진 UI · FAQ · CSS 4종
- 추가: `src/lib/{env,cache,format,google/*,schemas/*,repo/*,hihigh,auth/*}` · `src/proxy.ts` · `/api/img/[fileId]` · 운영진 화면(로그인 · 활동 검수 · 사이트 설정 · 자료함) · `/activities/[id]` · `/schedule` · `/finance` · `/privacy` · `/recruit` · eslint · vitest
- 삭제: `postgres` · `db/schema.sql` · `AdminClient` · `api/admin/*` · `lib/links.ts`(→ 시트 `Config.apply_url`)
- 환경변수가 없으면 `src/lib/seed.ts`의 예시 데이터로 동작(화면 위 띠). 그래서 이 PR은 비밀값 없이 바로 배포된다.

## 왜
사진은 드라이브, 활동 제출은 구글폼→시트 자동화라 구글 서비스 계정이 어차피 필요하다. DB를 따로 두면 인수인계할 계정이 하나 늘고 운영진이 시트에서 직접 고칠 수 없다. ADR-02 · ADR-10, `docs/03_개발/06_기존레포_분석_병합계획.md`.

## 어떻게 확인했나
- [x] `npm run typecheck` · `npm run lint` · `npm test`(13) · `npm run build` 통과
- [x] 예시 데이터 모드로 전 경로 응답 확인(`/`, `/activities`, `/activities/[id]`, `/schedule`, `/finance`, `/faq`, `/executives`, `/admin` 리다이렉트, `/calendar`→`/schedule`, `/dashboard`→`/finance`)
- [x] 운영진 로그인 → 설정 → 검수 → 로그아웃 브라우저로 확인
- [ ] Vercel 미리보기에서 휴대폰으로 첫 화면 · 활동 · 임원진 확인 (리뷰어)

## 체크
- [x] 새 패키지: `zod` `google-auth-library` `bcryptjs` `jose` `server-only` (+dev `eslint` `eslint-config-next` `prettier` `vitest` `tsx`). 제거: `postgres`. 이유 · 대안은 ADR-10 · 코드 규칙서 2장
- [x] 환경변수 변경: `.env.example` · `docs/02_설계/03_API_인터페이스명세서.md` 6장 반영
- [x] 문서: `docs/` v2.3이 이 구조를 기준으로 작성됨

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01MgkP1vA6YoNNXHWpXJmZqL
