#!/usr/bin/env bash
# CSV로 내려받은 신청자 명단을 그대로 새 테이블에 가져옵니다.
#   ./import-data.sh 신청자명단_전체활동_2026-10-02.csv
set -euo pipefail
cd "$(dirname "$0")"

STACK="${STACK:-hihigh}"
REGION="${REGION:-ap-northeast-2}"
CSV="${1:?CSV 파일 경로를 입력해 주세요. 예: ./import-data.sh 신청자명단.csv}"

TABLE_NAME="$(aws cloudformation describe-stacks --stack-name "$STACK" --region "$REGION" \
  --query "Stacks[0].Outputs[?OutputKey=='TableName'].OutputValue" --output text)"

if [ -z "$TABLE_NAME" ] || [ "$TABLE_NAME" = "None" ]; then
  echo "테이블 이름을 찾지 못했습니다. 먼저 ./deploy.sh 로 배포를 완료해 주세요."
  exit 1
fi

if [ ! -d node_modules/@aws-sdk/client-dynamodb ]; then
  echo "필요한 패키지가 없습니다. node_modules 폴더가 이 스크립트와 같은 위치에 있는지 확인해 주세요."
  exit 1
fi

TABLE_NAME="$TABLE_NAME" REGION="$REGION" node import-data.mjs "$CSV"
