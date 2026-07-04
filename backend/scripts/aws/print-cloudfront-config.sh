#!/usr/bin/env bash
# Print Lambda Function URL details for CloudFront origin setup.
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
CONFIG="${CONFIG:-$SCRIPT_DIR/config.env}"
if [[ -f "$CONFIG" ]]; then
  # shellcheck source=/dev/null
  source "$CONFIG"
fi

AWS_REGION="${AWS_REGION:-eu-central-1}"
LAMBDA_FUNCTION_NAME="${LAMBDA_FUNCTION_NAME:-geomix-api}"
API_DOMAIN="${API_DOMAIN:-api.geomix.gr}"

AWS=(aws)
if [[ -n "${AWS_PROFILE:-}" ]]; then
  AWS+=(--profile "$AWS_PROFILE")
fi
AWS+=(--region "$AWS_REGION")

function_url="$("${AWS[@]}" lambda get-function-url-config \
  --function-name "$LAMBDA_FUNCTION_NAME" \
  --query FunctionUrl --output text 2>/dev/null || true)"

if [[ -z "$function_url" || "$function_url" == "None" ]]; then
  echo "No Function URL found for $LAMBDA_FUNCTION_NAME — run provision.sh first."
  exit 1
fi

origin_domain="${function_url#https://}"
origin_domain="${origin_domain%/}"

cat <<EOF

CloudFront origin settings for ${API_DOMAIN}
============================================
Origin domain:          ${origin_domain}
Origin path:            (leave empty)
Origin protocol:        HTTPS only
Minimum origin TLS:     TLSv1.2
HTTP port:              443
HTTPS port:             443

Recommended behavior
--------------------
Path pattern:           Default (*)
Viewer protocol:        Redirect HTTP to HTTPS
Allowed methods:        GET, HEAD, OPTIONS, PUT, POST, PATCH, DELETE
Cache policy:           CachingDisabled (managed policy ID: 4135ea2d-6df8-44a3-9df3-4b5a84be39ad)
Origin request policy:  AllViewerExceptHostHeader (managed policy ID: b689b0a8-53d0-40ab-baf2-68738e2966ac)

  ^ Important: strip the Host header so Lambda Function URL receives its own hostname.

Alternate domain (CNAME): ${API_DOMAIN}
SSL certificate:          ACM in us-east-1 for ${API_DOMAIN}

Frontend env:
  NEXT_PUBLIC_API_URL=https://${API_DOMAIN}/api/v1

Smoke test (after CloudFront deploys):
  curl -s "https://${API_DOMAIN}/api/v1/health"

Direct Lambda URL (bypass CloudFront, debugging only):
  curl -s "${function_url}api/v1/health"

EOF
