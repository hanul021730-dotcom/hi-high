#!/usr/bin/env bash
# 임원진 계정 관리
#   ./admin.sh add 이메일       임원진 추가 (임시 비밀번호 출력)
#   ./admin.sh reset 이메일     비밀번호를 잊었을 때 새 임시 비밀번호 발급
#   ./admin.sh remove 이메일    임원진 삭제
#   ./admin.sh list             임원진 목록
set -euo pipefail
STACK="${STACK:-hihigh}"
REGION="${REGION:-ap-northeast-2}"
POOL="$(aws cloudformation describe-stacks --stack-name "$STACK" --region "$REGION" \
  --query "Stacks[0].Outputs[?OutputKey=='UserPoolId'].OutputValue" --output text)"

temp_pw() { echo "Hi$(openssl rand -hex 5)$(( RANDOM % 9 + 1 ))Go"; }

case "${1:-}" in
  add)
    EMAIL="${2:?이메일을 입력하세요}"; PW="$(temp_pw)"
    aws cognito-idp admin-create-user --region "$REGION" --user-pool-id "$POOL" --username "$EMAIL" \
      --user-attributes Name=email,Value="$EMAIL" Name=email_verified,Value=true \
      --temporary-password "$PW" --message-action SUPPRESS >/dev/null
    echo "임원진 추가: $EMAIL"
    echo "임시 비밀번호: $PW   (첫 로그인 때 새 비밀번호로 바꾸게 됩니다, 7일 안에 로그인)"
    ;;
  reset)
    EMAIL="${2:?이메일을 입력하세요}"; PW="$(temp_pw)"
    aws cognito-idp admin-set-user-password --region "$REGION" --user-pool-id "$POOL" \
      --username "$EMAIL" --password "$PW" --no-permanent
    echo "새 임시 비밀번호: $PW"
    ;;
  remove)
    EMAIL="${2:?이메일을 입력하세요}"
    aws cognito-idp admin-delete-user --region "$REGION" --user-pool-id "$POOL" --username "$EMAIL"
    echo "삭제했습니다: $EMAIL"
    ;;
  list)
    aws cognito-idp list-users --region "$REGION" --user-pool-id "$POOL" \
      --query "Users[].[Attributes[?Name=='email']|[0].Value, UserStatus]" --output table
    ;;
  *) sed -n '2,6p' "$0" ;;
esac
