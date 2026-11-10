#!/usr/bin/env bash
# 전체 배포: 서버(AWS) 생성/갱신 → 화면 설정 파일 생성 → S3 업로드 → CloudFront 캐시 갱신
set -euo pipefail
cd "$(dirname "$0")"

STACK="${STACK:-hihigh}"
REGION="${REGION:-ap-northeast-2}"   # 서울

# 임원진 로그인 = 하이하이 웹 운영진 비밀번호 (2026-11-10, 비밀번호 확인은 하이하이 웹이 함). 두 값을 먼저 정해 두세요.
#   APPLY_SSO_SECRET : 하이하이 웹 Vercel 환경변수 APPLY_SSO_SECRET 과 같은 값 (32자 이상)
#   HIHIGH_WEB_URL   : 하이하이 웹 주소 (기본 https://hihigh-99qa.vercel.app)
#   예) APPLY_SSO_SECRET="$(cat ~/hihigh-apply-sso.txt)" ./deploy.sh
: "${APPLY_SSO_SECRET:?APPLY_SSO_SECRET 을 먼저 설정해 주세요 (README 2장)}"
if [ "${#APPLY_SSO_SECRET}" -lt 32 ]; then echo "APPLY_SSO_SECRET 은 32자 이상이어야 합니다."; exit 1; fi
HIHIGH_WEB_URL="${HIHIGH_WEB_URL:-https://hihigh-99qa.vercel.app}"
HIHIGH_LOGIN_API="${HIHIGH_WEB_URL%/}/api/apply-login"   # 로그인 칸의 비밀번호를 확인하는 곳

sam.cmd build
sam.cmd deploy --stack-name "$STACK" --region "$REGION" --capabilities CAPABILITY_IAM \
  --resolve-s3 --no-confirm-changeset --no-fail-on-empty-changeset \
  --parameter-overrides "ApplySsoSecret=${APPLY_SSO_SECRET}"

out() {
  aws cloudformation describe-stacks --stack-name "$STACK" --region "$REGION" \
    --query "Stacks[0].Outputs[?OutputKey=='$1'].OutputValue" --output text
}
API_URL="$(out ApiUrl)"; CLIENT_ID="$(out UserPoolClientId)"
BUCKET="$(out BucketName)"; DIST_ID="$(out DistributionId)"; SITE_URL="$(out SiteUrl)"

USER_POOL_ID="$(out UserPoolId)"

# 원본 프론트엔드의 설정값(API 주소, Cognito ID)을 채워 넣은 배포용 복사본을 만듭니다.
rm -rf .site && mkdir -p .site
cp -r frontend/. .site/
for f in .site/assets/*.js .site/index.html; do
  sed -i.bak \
    -e "s#__API_BASE_URL__#${API_URL}#g" \
    -e "s#__USER_POOL_ID__#${USER_POOL_ID}#g" \
    -e "s#__USER_POOL_CLIENT_ID__#${CLIENT_ID}#g" \
    -e "s#__HIHIGH_LOGIN_API__#${HIHIGH_LOGIN_API}#g" "$f"
  rm -f "$f.bak"
done

aws s3 sync .site "s3://${BUCKET}" --delete --region "$REGION" \
  --exclude "assets/*" --exclude "*.png" --cache-control "no-cache"
aws s3 sync .site "s3://${BUCKET}" --region "$REGION" \
  --exclude "*" --include "assets/*" --include "*.png" --cache-control "public, max-age=31536000"
rm -rf .site
aws cloudfront create-invalidation --distribution-id "$DIST_ID" --paths "/*" >/dev/null

echo
echo "배포 완료"
echo "  신청 화면:   ${SITE_URL}"
echo "  임원진 화면: ${SITE_URL}/#admin"
