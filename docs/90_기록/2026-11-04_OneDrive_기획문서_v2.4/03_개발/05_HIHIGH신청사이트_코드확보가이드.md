# HI-HIGH 신청 사이트 코드 확보 가이드

| 항목 | 내용 |
| --- | --- |
| 문서 ID | DEV-05 |
| 버전 | v2.1 |
| 담당 | 유승연 (A) + 회장(루트 계정) |
| 기한 | 1주차(1~4단계) · 8주차(5~7단계) |

## 목적

지금 코드는 Claude 대화에서 만든 `hihigh-aws.zip`(`frontend/` · `backend/index.mjs`) 안에 있고, AWS에는 손으로 올라가 있다. **고치려는 게 아니라 잃지 않기 위해** “저장소에 있는 코드 = 실제 배포된 코드”를 보장하고, 차기 운영진이 다시 배포할 수 있게 만든다. 이번 범위에서 이 레포는 **수정하지 않는다**(일정 API 읽기만).

## 현재 알려진 구성

| 항목 | 내용 | 확인 |
| --- | --- | --- |
| 프론트 | 정적 HTML · CSS · JS → S3 + CloudFront (`dqdah6kfngwp0.cloudfront.net`) | ✅ |
| 백엔드 | API Gateway(HTTP API) + Lambda 1개(`index.mjs`, 라우트 테이블) | ✅ |
| DB | DynamoDB 단일 테이블(PK/SK, 활동 `ACT` · 신청 기록) | ✅ |
| 임원진 로그인 | 이메일 + 비밀번호, 임시 비밀번호 → 첫 로그인 재설정(Cognito로 추정) | ⬜ 확인 |
| 공개 API | `GET /activities` · `GET /activities/{id}/applications` · `POST /applications` · `POST /applications/cancel` | ✅ |
| 운영 API | `/admin/applications` · `/admin/activities` · `/admin/stats/monthly` 등 | ✅ |
| 리전 · 자원 이름 | [확인] | ⬜ |

## 절차

| 단계 | 작업 | 명령 · 방법 | 완료 확인 |
| --- | --- | --- | --- |
| 1 | `hihigh-club/hihigh-apply` 비공개 레포 생성, zip을 풀어 첫 커밋 | `gh repo create hihigh-club/hihigh-apply --private` → `frontend/` · `backend/` · `README.md` | 레포에 코드 |
| 2 | **배포본과 대조** | 프론트: `aws s3 sync s3://[버킷] ./deployed-frontend` 후 `git diff --no-index frontend deployed-frontend`. 백엔드: Lambda 콘솔 → 함수 → “다운로드” → `index.mjs` 비교 | 차이 0 또는 배포본 기준으로 커밋 |
| 3 | 태그 | `git tag v1.0-prod && git push --tags` | “지금 돌아가는 코드” 고정 |
| 4 | README에 **AWS 자원 목록** | 리전 · S3 버킷 · CloudFront 배포 ID · API Gateway ID · 스테이지 · Lambda 함수명 · 런타임 · 환경변수 **이름**(값 X) · DynamoDB 테이블명 · Cognito 사용자 풀 ID · 앱 클라이언트 ID · 콘솔 캡처 6장 | B가 읽고 질문 0개 |
| 5 | 수동 배포 스크립트 `deploy.sh` | `aws s3 sync frontend/ s3://[버킷] --delete` · `aws cloudfront create-invalidation --distribution-id [ID] --paths "/*"` · `cd backend && zip -r ../lambda.zip . && aws lambda update-function-code --function-name [이름] --zip-file fileb://../lambda.zip` | 주석 1줄 바꿔 배포 → 원복 리허설 |
| 6 | B용 IAM 사용자 | 정책: 해당 S3 버킷 쓰기 · 해당 CloudFront 무효화 · 해당 Lambda 코드 갱신 · CloudWatch 로그 읽기. **콘솔 MFA 필수**, 액세스 키는 본인 PC에만 | `aws sts get-caller-identity` 성공 |
| 7 | 루트 계정 정리(승인 조건 C2) | 루트 이메일 → 공용 구글 계정, 루트 MFA → 회장 폰, 결제 수단 → 총무 카드, 예산 알림 월 1만 원, DynamoDB 특정 시점 복구(PITR) 켜기 | 공용 계정으로 루트 로그인 1회 성공 |
| 8 | (v1.1 이후) 인프라를 코드로(SAM 템플릿) | — | 이번 범위 아님 |

## 이 사이트(hihigh)가 HI-HIGH에서 쓰는 것

- `GET /activities` 하나. 서버(Vercel)에서 호출하므로 CORS 변경 불필요.
- 설계 D3에서 `backend/index.mjs`의 `publicActivities()` 반환 필드를 보고 `02_설계/03_API_인터페이스명세서.md` 4.4를 확정한다.
- 신청 링크(`Config.apply_url`)가 특정 활동으로 바로 가는 주소를 지원하는지 프론트 코드에서 확인. 지원하지 않으면 메인 주소로.

## 주의

- 루트 계정 액세스 키는 만들지 않는다. 이미 있으면 폐기.
- `aws configure`로 만든 키 파일(`%USERPROFILE%\.aws\credentials`)은 OneDrive · 레포 밖. 레포에 `.aws` · `*.pem` · `*.zip`이 들어가지 않게 `.gitignore`.
- 운영 중 DynamoDB 데이터(신청 기록)는 개인정보다. 로컬로 내려받지 않는다.

## 변경 이력

| 버전 | 일자 | 내용 | 작성 |
| --- | --- | --- | --- |
| v2.0 | 2026-10-29 | 최초 작성 | 유승연 |
| v2.1 | 2026-11-01 | 사이트 레포 이름 `hihigh`로 정정 | 유승연 |
