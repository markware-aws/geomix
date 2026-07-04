#!/usr/bin/env bash
# Tear down AWS resources created by provision.sh (use with care).
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
CONFIG="${CONFIG:-$SCRIPT_DIR/config.env}"
if [[ -f "$CONFIG" ]]; then
  # shellcheck source=/dev/null
  source "$CONFIG"
fi

AWS_REGION="${AWS_REGION:-eu-central-1}"
S3_BUCKET="${S3_BUCKET:-geomix-greece-guess}"
LAMBDA_FUNCTION_NAME="${LAMBDA_FUNCTION_NAME:-geomix-api}"
IAM_ROLE_NAME="${IAM_ROLE_NAME:-geomix-api-lambda-role}"

AWS=(aws)
if [[ -n "${AWS_PROFILE:-}" ]]; then
  AWS+=(--profile "$AWS_PROFILE")
fi
AWS+=(--region "$AWS_REGION")

echo "This will delete: Lambda $LAMBDA_FUNCTION_NAME (incl. Function URL), IAM role $IAM_ROLE_NAME"
echo "S3 bucket $S3_BUCKET will be emptied and deleted."
echo "CloudFront distribution is NOT deleted — remove it manually if needed."
read -r -p "Continue? [y/N] " confirm
[[ "$confirm" =~ ^[yY] ]] || exit 0

if "${AWS[@]}" lambda get-function-url-config --function-name "$LAMBDA_FUNCTION_NAME" &>/dev/null; then
  echo "Deleting Function URL..."
  "${AWS[@]}" lambda delete-function-url-config --function-name "$LAMBDA_FUNCTION_NAME"
fi

if "${AWS[@]}" lambda get-function --function-name "$LAMBDA_FUNCTION_NAME" &>/dev/null; then
  echo "Deleting Lambda $LAMBDA_FUNCTION_NAME..."
  "${AWS[@]}" lambda delete-function --function-name "$LAMBDA_FUNCTION_NAME"
fi

if "${AWS[@]}" iam get-role --role-name "$IAM_ROLE_NAME" &>/dev/null; then
  echo "Deleting IAM role policies..."
  "${AWS[@]}" iam delete-role-policy --role-name "$IAM_ROLE_NAME" --policy-name geomix-s3-read 2>/dev/null || true
  "${AWS[@]}" iam detach-role-policy \
    --role-name "$IAM_ROLE_NAME" \
    --policy-arn "arn:aws:iam::aws:policy/service-role/AWSLambdaBasicExecutionRole" 2>/dev/null || true
  "${AWS[@]}" iam delete-role --role-name "$IAM_ROLE_NAME"
fi

if "${AWS[@]}" s3api head-bucket --bucket "$S3_BUCKET" 2>/dev/null; then
  echo "Emptying and deleting S3 bucket..."
  "${AWS[@]}" s3 rm "s3://${S3_BUCKET}" --recursive
  "${AWS[@]}" s3api delete-bucket --bucket "$S3_BUCKET"
fi

echo "Done."
