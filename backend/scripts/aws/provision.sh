#!/usr/bin/env bash
# Provision AWS resources for GeoMix Greece GeoGuessr API:
#   - S3 bucket (private, for location photos)
#   - IAM role (Lambda execution + S3 read)
#   - Lambda function (Node.js 20)
#   - Lambda Function URL (public HTTPS origin for CloudFront)
#
# CloudFront + api.geomix.gr setup: see docs/api-deployment.md
#
# Usage:
#   cp scripts/aws/config.env.example scripts/aws/config.env   # edit values
#   ./scripts/aws/provision.sh          # create / update infra + deploy code
#   ./scripts/aws/provision.sh infra    # infra only
#   ./scripts/aws/provision.sh deploy   # code deploy only
#
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT="$(cd "$SCRIPT_DIR/../.." && pwd)"

CONFIG="${CONFIG:-$SCRIPT_DIR/config.env}"
if [[ -f "$CONFIG" ]]; then
  # shellcheck source=/dev/null
  source "$CONFIG"
else
  echo "Missing $CONFIG — copy config.env.example and fill in DATABASE_URL etc."
  exit 1
fi

AWS_REGION="${AWS_REGION:-eu-central-1}"
S3_BUCKET="${S3_BUCKET:-geomix-greece-guess}"
LAMBDA_FUNCTION_NAME="${LAMBDA_FUNCTION_NAME:-geomix-api}"
IAM_ROLE_NAME="${IAM_ROLE_NAME:-geomix-api-lambda-role}"
API_DOMAIN="${API_DOMAIN:-api.geomix.gr}"
CORS_ORIGIN="${CORS_ORIGIN:-https://geomix.gr,http://localhost:3000}"

MODE="${1:-all}"

AWS=(aws)
if [[ -n "${AWS_PROFILE:-}" ]]; then
  AWS+=(--profile "$AWS_PROFILE")
fi
AWS+=(--region "$AWS_REGION")

require_cmd() {
  command -v "$1" >/dev/null 2>&1 || { echo "Required command not found: $1"; exit 1; }
}

require_env() {
  if [[ -z "${!1:-}" ]]; then
    echo "Required env var not set: $1 (in $CONFIG)"
    exit 1
  fi
}

account_id() {
  "${AWS[@]}" sts get-caller-identity --query Account --output text
}

wait_for_role() {
  local role="$1"
  echo "==> Waiting for IAM role propagation..."
  for _ in $(seq 1 30); do
    if "${AWS[@]}" iam get-role --role-name "$role" &>/dev/null; then
      sleep 5
      return 0
    fi
    sleep 2
  done
  echo "Timed out waiting for IAM role"
  exit 1
}

cors_config_json() {
  local origins_json
  origins_json=$(echo "$CORS_ORIGIN" | tr ',' '\n' | sed 's/^[[:space:]]*//;s/[[:space:]]*$//' | \
    awk '{printf "%s\"%s\"", (NR>1?",":""), $0}')
  cat <<EOF
{
  "AllowOrigins": [${origins_json}],
  "AllowMethods": ["GET", "POST", "OPTIONS"],
  "AllowHeaders": ["content-type", "authorization"],
  "MaxAge": 86400
}
EOF
}

provision_s3() {
  echo "==> S3 bucket: $S3_BUCKET"
  if "${AWS[@]}" s3api head-bucket --bucket "$S3_BUCKET" 2>/dev/null; then
    echo "    Bucket already exists"
  else
    if [[ "$AWS_REGION" == "us-east-1" ]]; then
      "${AWS[@]}" s3api create-bucket --bucket "$S3_BUCKET"
    else
      "${AWS[@]}" s3api create-bucket \
        --bucket "$S3_BUCKET" \
        --create-bucket-configuration "LocationConstraint=$AWS_REGION"
    fi
    echo "    Created bucket"
  fi

  "${AWS[@]}" s3api put-public-access-block \
    --bucket "$S3_BUCKET" \
    --public-access-block-configuration \
    BlockPublicAcls=true,IgnorePublicAcls=true,BlockPublicPolicy=true,RestrictPublicBuckets=true

  "${AWS[@]}" s3api put-bucket-encryption \
    --bucket "$S3_BUCKET" \
    --server-side-encryption-configuration \
    '{"Rules":[{"ApplyServerSideEncryptionByDefault":{"SSEAlgorithm":"AES256"}}]}'

  echo "    Private access + encryption configured"
}

provision_iam() {
  local acct role_arn trust policy
  acct="$(account_id)"
  role_arn="arn:aws:iam::${acct}:role/${IAM_ROLE_NAME}"

  trust="$(mktemp)"
  policy="$(mktemp)"
  trap 'rm -f "$trust" "$policy"' RETURN

  cat >"$trust" <<EOF
{
  "Version": "2012-10-17",
  "Statement": [{
    "Effect": "Allow",
    "Principal": { "Service": "lambda.amazonaws.com" },
    "Action": "sts:AssumeRole"
  }]
}
EOF

  cat >"$policy" <<EOF
{
  "Version": "2012-10-17",
  "Statement": [{
    "Effect": "Allow",
    "Action": ["s3:GetObject"],
    "Resource": "arn:aws:s3:::${S3_BUCKET}/*"
  }]
}
EOF

  echo "==> IAM role: $IAM_ROLE_NAME"
  if "${AWS[@]}" iam get-role --role-name "$IAM_ROLE_NAME" &>/dev/null; then
    echo "    Role already exists"
  else
    "${AWS[@]}" iam create-role \
      --role-name "$IAM_ROLE_NAME" \
      --assume-role-policy-document "file://$trust" \
      --description "GeoMix API Lambda execution role"
    echo "    Created role"
  fi

  "${AWS[@]}" iam attach-role-policy \
    --role-name "$IAM_ROLE_NAME" \
    --policy-arn "arn:aws:iam::aws:policy/service-role/AWSLambdaBasicExecutionRole" \
    2>/dev/null || true

  "${AWS[@]}" iam put-role-policy \
    --role-name "$IAM_ROLE_NAME" \
    --policy-name "geomix-s3-read" \
    --policy-document "file://$policy"

  wait_for_role "$IAM_ROLE_NAME"
  echo "$role_arn"
}

lambda_env_json() {
  cat <<EOF
{
  "Variables": {
    "DATABASE_URL": "${DATABASE_URL}",
    "DIRECT_URL": "${DIRECT_URL}",
    "S3_BUCKET": "${S3_BUCKET}",
    "SUPABASE_URL": "${SUPABASE_URL:-}",
    "SUPABASE_ANON_KEY": "${SUPABASE_ANON_KEY:-}",
    "SUPABASE_JWT_SECRET": "${SUPABASE_JWT_SECRET:-}",
    "CORS_ORIGIN": "${CORS_ORIGIN}"
  }
}
EOF
}

provision_lambda() {
  local role_arn zip_path
  role_arn="$(provision_iam)"
  zip_path="${ROOT}/lambda.zip"

  if [[ ! -f "$zip_path" ]]; then
    bash "$SCRIPT_DIR/build-lambda-zip.sh" "$zip_path"
  fi

  echo "==> Lambda function: $LAMBDA_FUNCTION_NAME"
  if "${AWS[@]}" lambda get-function --function-name "$LAMBDA_FUNCTION_NAME" &>/dev/null; then
    echo "    Updating configuration..."
    "${AWS[@]}" lambda update-function-configuration \
      --function-name "$LAMBDA_FUNCTION_NAME" \
      --runtime nodejs20.x \
      --handler dist/handler.handler \
      --role "$role_arn" \
      --timeout 30 \
      --memory-size 512 \
      --environment "$(lambda_env_json)"

    "${AWS[@]}" lambda wait function-updated --function-name "$LAMBDA_FUNCTION_NAME"

    echo "    Updating code..."
    "${AWS[@]}" lambda update-function-code \
      --function-name "$LAMBDA_FUNCTION_NAME" \
      --zip-file "fileb://$zip_path"

    "${AWS[@]}" lambda wait function-updated --function-name "$LAMBDA_FUNCTION_NAME"
  else
    "${AWS[@]}" lambda create-function \
      --function-name "$LAMBDA_FUNCTION_NAME" \
      --runtime nodejs20.x \
      --role "$role_arn" \
      --handler dist/handler.handler \
      --zip-file "fileb://$zip_path" \
      --timeout 30 \
      --memory-size 512 \
      --environment "$(lambda_env_json)"

    "${AWS[@]}" lambda wait function-active --function-name "$LAMBDA_FUNCTION_NAME"
    echo "    Created function"
  fi
}

provision_function_url() {
  local cors_file function_url origin_domain
  cors_file="$(mktemp)"
  trap 'rm -f "$cors_file"' RETURN
  cors_config_json >"$cors_file"

  echo "==> Lambda Function URL"
  if "${AWS[@]}" lambda get-function-url-config --function-name "$LAMBDA_FUNCTION_NAME" &>/dev/null; then
    "${AWS[@]}" lambda update-function-url-config \
      --function-name "$LAMBDA_FUNCTION_NAME" \
      --auth-type NONE \
      --cors "file://$cors_file" >/dev/null
    echo "    Updated Function URL CORS"
  else
    "${AWS[@]}" lambda create-function-url-config \
      --function-name "$LAMBDA_FUNCTION_NAME" \
      --auth-type NONE \
      --cors "file://$cors_file" >/dev/null
    echo "    Created Function URL"
  fi

  function_url="$("${AWS[@]}" lambda get-function-url-config \
    --function-name "$LAMBDA_FUNCTION_NAME" \
    --query FunctionUrl --output text)"
  origin_domain="${function_url#https://}"
  origin_domain="${origin_domain%/}"

  echo ""
  echo "============================================"
  echo "Lambda Function URL:  ${function_url}"
  echo "CloudFront origin:    ${origin_domain}"
  echo "Public API (target):  https://${API_DOMAIN}/api/v1"
  echo "S3 bucket:            s3://${S3_BUCKET}/"
  echo ""
  echo "Next: configure CloudFront — docs/api-deployment.md"
  echo "  NEXT_PUBLIC_API_URL=https://${API_DOMAIN}/api/v1"
  echo "============================================"
}

provision_infra() {
  require_cmd aws
  require_cmd zip
  require_env DATABASE_URL
  require_env DIRECT_URL

  provision_s3
  provision_lambda
  provision_function_url
}

main() {
  case "$MODE" in
    infra)
      provision_infra
      ;;
    deploy)
      bash "$SCRIPT_DIR/deploy-lambda.sh"
      ;;
    all)
      provision_infra
      ;;
    *)
      echo "Usage: $0 [infra|deploy|all]"
      exit 1
      ;;
  esac
}

main
