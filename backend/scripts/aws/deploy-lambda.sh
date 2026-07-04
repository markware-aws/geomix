#!/usr/bin/env bash
# Deploy (or update) Lambda function code from a built zip.
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT="$(cd "$SCRIPT_DIR/../.." && pwd)"

CONFIG="${CONFIG:-$SCRIPT_DIR/config.env}"
if [[ -f "$CONFIG" ]]; then
  # shellcheck source=/dev/null
  source "$CONFIG"
fi

AWS_REGION="${AWS_REGION:-eu-central-1}"
LAMBDA_FUNCTION_NAME="${LAMBDA_FUNCTION_NAME:-geomix-api}"
ZIP_PATH="${ZIP_PATH:-$ROOT/lambda.zip}"

AWS=(aws)
if [[ -n "${AWS_PROFILE:-}" ]]; then
  AWS+=(--profile "$AWS_PROFILE")
fi
AWS+=(--region "$AWS_REGION")

if [[ ! -f "$ZIP_PATH" ]]; then
  echo "Zip not found at $ZIP_PATH — building..."
  bash "$SCRIPT_DIR/build-lambda-zip.sh" "$ZIP_PATH"
fi

if "${AWS[@]}" lambda get-function --function-name "$LAMBDA_FUNCTION_NAME" &>/dev/null; then
  echo "==> Updating Lambda code: $LAMBDA_FUNCTION_NAME"
  "${AWS[@]}" lambda update-function-code \
    --function-name "$LAMBDA_FUNCTION_NAME" \
    --zip-file "fileb://$ZIP_PATH" \
    --output text --query 'FunctionArn'

  echo "==> Waiting for update..."
  "${AWS[@]}" lambda wait function-updated --function-name "$LAMBDA_FUNCTION_NAME"
else
  echo "Function $LAMBDA_FUNCTION_NAME does not exist. Run provision.sh first."
  exit 1
fi

echo "Deploy complete."
