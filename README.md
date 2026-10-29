# 하이하이 웹사이트

봉사 동아리 **하이하이**의 공개 사이트와 운영진 관리 화면입니다. `hihigh.kr`에 연결할 수 있도록 Next.js로 구성했습니다.

## 포함된 화면

| 공개 사이트 | 운영진 `/admin` |
| --- | --- |
| 애니메이션 첫 화면과 스크롤형 동아리 소개, 대시보드, 역대 임원진 소개, 활동 목록, 월별 일정, FAQ, 외부 활동 신청 링크 | 활동·일정 등록, 신청 승인·반려, 부서·활동왕 관리 |
| 대시보드, 이달의 활동왕, 공개 장부 | 모임통장 장부, 사이트 문구·외부 링크 편집, Google 양식·인수인계 문서 링크 관리 |

운영진은 하나의 공유 비밀번호를 사용합니다. 비밀번호를 소스 코드나 GitHub에 올리지 마세요. 실제 은행 계좌 자동 연동, 영수증 업로드, Google Form/Sheet 양식 자동 생성은 이 기본 틀에 포함되지 않습니다. 양식과 인수인계 문서는 Google에서 만든 후 `/admin`에 공유 링크를 등록합니다.

## 로컬 실행

Node.js 20 이상이 필요합니다. 공개 화면의 기본 디자인은 데이터베이스 없이도 볼 수 있습니다. 운영진 저장 기능을 사용하려면 PostgreSQL이 필요합니다.

```powershell
npm install
Copy-Item .env.example .env.local
```

`.env.local`에 `DATABASE_URL`, `ADMIN_PASSWORD`, `SESSION_SECRET`을 실제 값으로 바꿉니다. PostgreSQL 콘솔에서 [`db/schema.sql`](db/schema.sql)을 **한 번** 실행한 뒤:

```powershell
npm run dev
```

브라우저에서 `http://localhost:3000`을 열면 메뉴와 `HI-HIGH` 타이틀이 나타나고, 아래로 스크롤하면 동아리 소개가 이어집니다. 데이터베이스 없이도 공개 화면의 기본 디자인은 볼 수 있지만 운영진 저장 기능은 작동하지 않습니다.

현재 **활동 신청** 버튼과 `/apply`는 별도의 신청 사이트 `https://dqdah6kfngwp0.cloudfront.net/`로 이동합니다. 나중에 주소를 바꿀 때는 [`src/lib/links.ts`](src/lib/links.ts)의 `APPLICATION_URL` 한 곳을 수정하면 됩니다. 외부 신청 사이트의 접수 내역은 이 저장소의 `/admin` 신청 목록과 자동으로 동기화되지 않습니다.

## 배포와 도메인

1. GitHub 저장소 `SHK500/hihigh`를 Vercel 같은 Next.js 호스팅 서비스에 연결합니다.
2. 배포 환경변수에 `DATABASE_URL`, `ADMIN_PASSWORD`, `SESSION_SECRET`을 설정합니다.
3. PostgreSQL에 `db/schema.sql`을 적용합니다.
4. 배포가 정상 동작한 뒤 호스팅 서비스에 `hihigh.kr`을 추가하고, 그 서비스가 안내하는 DNS 레코드를 도메인 관리업체에 설정합니다.

현재 디자인 작업본은 `codex/green-brand` 브랜치의 Vercel 미리보기로 배포됩니다. `main`과 프로덕션 사이트에 반영하려면 PR을 검토한 뒤 병합해야 합니다. `hihigh.kr` 연결은 Vercel의 도메인 설정에서 별도로 진행합니다.

## 친구와 협업하기

```powershell
git clone https://github.com/SHK500/hihigh.git
cd hihigh
git switch codex/green-brand
npm install
npm run dev
```

이 브랜치가 현재 디자인 작업본입니다. 친구가 이어서 수정할 때는 이 브랜치에서 새 작업 브랜치를 만들고 Pull Request로 변경 사항을 제안하면 됩니다. 웹 미리보기 주소는 `https://hihigh-git-codex-green-brand-hihigh.vercel.app`이며, 외부인에게 보여주려면 Vercel의 Share에서 복사한 공유 전용 링크가 필요합니다. `.env.local`은 Git에서 제외됩니다. 각자 로컬 환경변수를 따로 만들고, 배포용 값은 호스팅 서비스의 환경변수 설정에 입력하세요.

## 데이터와 운영 주의사항

- 현재 활동 신청은 외부 사이트에서 처리합니다. 이 저장소의 신청 API를 다시 사용할 경우 개인정보 보관 기간과 삭제 절차를 정하세요.
- 장부 항목은 기본적으로 비공개이며 운영진이 **공개**를 체크한 항목만 대시보드에 보입니다. 계좌번호나 개인 정보는 공개 항목의 설명에 적지 마세요.
- 이달의 활동왕에 실명을 올리기 전에 당사자 동의를 받으세요.
- 공유 비밀번호 방식은 운영진별 권한이나 변경 이력을 구별하지 못합니다. 비밀번호는 기수 교체 시 바꾸고, 운영진 수가 늘면 계정별 로그인으로 확장하세요.
- Google 문서·폼 링크의 접근 권한은 각 Google 파일에서 별도로 설정해야 합니다.

## 프로젝트 구조

```text
src/app/            공개 페이지, 운영진 화면, API
src/lib/            데이터 타입, 기본 콘텐츠, DB·인증 코드
src/components/     공통 UI
db/schema.sql       PostgreSQL 테이블
.env.example        환경변수 예시
```
