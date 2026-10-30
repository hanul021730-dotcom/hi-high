# 하이하이 웹사이트

봉사 동아리 **하이하이**의 공개 사이트와 운영진 관리 화면입니다. `hihigh.kr`에 연결할 수 있도록 Next.js로 구성했습니다.

## 포함된 화면

| 공개 사이트 | 운영진 `/admin` |
| --- | --- |
| 애니메이션 첫 화면과 스크롤형 동아리 소개, 대시보드, 역대 임원진 소개, 활동 후기 목록, 신청 사이트 연동 일정, FAQ | 활동 후기 등록, 부서·활동왕·임원진 관리 |
| 대시보드, 이달의 활동왕, 공개 장부 | 모임통장 장부, 사이트 문구·외부 링크 편집, Google 양식·인수인계 문서 링크 관리 |

운영진은 하나의 공유 비밀번호를 사용합니다. 비밀번호를 소스 코드나 GitHub에 올리지 마세요. 실제 은행 계좌 자동 연동, 영수증 업로드, Google Form/Sheet 양식 자동 생성은 이 기본 틀에 포함되지 않습니다. 양식과 인수인계 문서는 Google에서 만든 후 `/admin`에 공유 링크를 등록합니다.

사이트 상단 오른쪽의 **운영진 로그인**에서 `/admin`으로 들어갈 수 있습니다. 로그인이 작동하려면 배포 환경변수에 `ADMIN_PASSWORD`와 32자 이상의 `SESSION_SECRET`을 설정해야 합니다. 활동과 사진을 실제로 저장하려면 `DATABASE_URL`과 [`db/schema.sql`](db/schema.sql) 적용도 필요합니다.

## 로컬 실행

Node.js 20 이상이 필요합니다. 공개 화면의 기본 디자인은 데이터베이스 없이도 볼 수 있습니다. 운영진 저장 기능을 사용하려면 PostgreSQL이 필요합니다.

```powershell
Set-Location "C:\Users\seong\Documents\GitHub\hihigh"
npm install
Copy-Item .env.example .env.local
```

명령 프롬프트가 `PS C:\Users\seong\Documents\GitHub\hihigh>`로 바뀐 뒤 실행해야 합니다. 다른 위치에 저장소를 받았다면 첫 줄의 경로를 실제 프로젝트 폴더로 바꾸세요.

공개 화면만 볼 때는 `.env.local`의 값을 비워 둬도 됩니다. 운영진 로그인을 사용하려면 `ADMIN_PASSWORD`와 32자 이상의 `SESSION_SECRET`을 입력하세요. 활동·사진 저장을 사용하려면 실제 PostgreSQL 연결 주소를 `DATABASE_URL`에 입력한 뒤 아래 명령으로 [`db/schema.sql`](db/schema.sql)의 테이블을 만듭니다. 연결 주소는 GitHub나 채팅에 올리지 마세요.

```powershell
npm run db:setup
```

그다음:

```powershell
npm run dev
```

브라우저에서 `http://localhost:3000`을 열면 메뉴와 `HI-HIGH` 타이틀이 나타나고, 아래로 스크롤하면 동아리 소개가 이어집니다. 데이터베이스 없이도 공개 화면의 기본 디자인은 볼 수 있지만 운영진 저장 기능은 작동하지 않습니다.

### 활동 후기와 일정

활동 등록과 신청 접수는 별도 활동 신청 사이트에서 합니다. 이 웹사이트의 `/admin` **활동 후기 등록**은 활동이 끝난 뒤 후기·대표 사진·인스타그램 게시글을 공개 아카이브에 남기는 용도입니다. 새 후기는 비공개 초안으로 저장한 뒤 같은 화면에서 공개합니다. 대표 이미지는 JPG·PNG·WebP 파일(2MB 이하)을 선택하거나 붙여넣기 칸에 `Ctrl+V`로 넣으세요. 사진 카드를 누르면 인스타그램 게시글이 열립니다. 인스타그램 주소만 입력해서 사진을 자동 수집하지는 않습니다.

이미지 업로드는 PostgreSQL의 `activity_media` 테이블을 사용합니다. `DATABASE_URL`이 비어 있으면 파일 선택과 붙여넣기가 비활성화됩니다. 기존 데이터베이스에도 최신 [`db/schema.sql`](db/schema.sql)을 다시 실행해야 합니다. `CREATE TABLE IF NOT EXISTS`로 기존 활동 데이터는 유지됩니다.

현재 **활동 신청** 버튼과 `/apply`는 별도의 신청 사이트 `https://dqdah6kfngwp0.cloudfront.net/`로 이동합니다. 홈페이지의 예정 활동과 `/calendar`는 그 사이트의 공개 `/activities` API를 5분 간격으로 읽습니다. 공개 API가 중단되면 신청 사이트로 이동하는 안내가 표시됩니다. 신청 사이트 주소를 바꿀 때는 [`src/lib/links.ts`](src/lib/links.ts)의 `APPLICATION_URL`을, API 주소가 바뀌면 [`src/lib/application-schedule.ts`](src/lib/application-schedule.ts)의 `PUBLIC_ACTIVITIES_API`를 수정해야 합니다. 신청자의 개인정보나 접수 내역은 이 웹사이트로 가져오지 않습니다.

임원진 사진도 `/admin`에서 파일로 올립니다. 모든 숫자 항목은 키보드 입력을 기본으로 하며, 월별 회비 수입·지출은 최대 10억 원까지 저장됩니다. 대시보드의 수입·지출 그래프에는 공개한 월별 내역만 표시됩니다.

## 배포와 도메인

1. GitHub 저장소 `SHK500/hihigh`를 Vercel 같은 Next.js 호스팅 서비스에 연결합니다.
2. 배포 환경변수에 `DATABASE_URL`, `ADMIN_PASSWORD`, `SESSION_SECRET`을 설정합니다.
3. PostgreSQL에 `db/schema.sql`을 적용합니다.
4. 배포가 정상 동작한 뒤 호스팅 서비스에 `hihigh.kr`을 추가하고, 그 서비스가 안내하는 DNS 레코드를 도메인 관리업체에 설정합니다.

### 다음 기수로 권한 넘기기

Neon의 `hihigh` 프로젝트는 조직에 속하며 현재 운영진 계정 두 개에 **Admin** 권한이 있습니다. `production`과 `planning-redesign-preview` DB 브랜치를 분리했고, Vercel의 `DATABASE_URL`도 운영 배포와 `codex/planning-redesign` 미리보기에 각각 연결했습니다. 다음 기수 담당자가 정해지면 먼저 그 사람의 개인 계정을 Neon 조직 관리자에 초대한 뒤 기존 운영진 권한을 정리합니다. 데이터베이스 연결 주소와 운영진 비밀번호는 인수인계 때 새로 발급·변경하세요.

현재 GitHub 저장소 `SHK500/hihigh`는 개인 계정 소유의 비공개 저장소입니다. Vercel Hobby의 비공개 저장소 배포는 팀 공동 작업에 제한이 있으므로, 웹사이트 전체의 공동 소유까지 원하면 GitHub 조직과 Vercel 팀/프로젝트의 소유 구조도 별도로 정리해야 합니다. 데이터베이스 조직에 관리자를 추가하는 것만으로 GitHub와 Vercel 권한이 함께 넘어가지는 않습니다.

현재 기능 작업본은 `codex/planning-redesign` 브랜치에서 작업합니다. `main`과 프로덕션 사이트에 반영하려면 PR을 검토한 뒤 병합해야 합니다. `hihigh.kr` 연결은 Vercel의 도메인 설정에서 별도로 진행합니다.

## 친구와 협업하기

```powershell
git clone https://github.com/SHK500/hihigh.git
cd hihigh
git switch codex/planning-redesign
npm install
npm run dev
```

이 브랜치가 현재 디자인·기능 작업본입니다. 친구가 이어서 수정할 때는 이 브랜치에서 새 작업 브랜치를 만들고 Pull Request로 변경 사항을 제안하면 됩니다. 웹 미리보기 주소는 Vercel의 해당 브랜치 배포에서 확인하고, 외부인에게 보여주려면 Vercel의 Share에서 공유 전용 링크를 복사하세요. `.env.local`은 Git에서 제외됩니다. 각자 로컬 환경변수를 따로 만들고, 배포용 값은 호스팅 서비스의 환경변수 설정에 입력하세요.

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
scripts/setup-db.mjs  DB 테이블 설치·확인 명령
.env.example        환경변수 예시
```
