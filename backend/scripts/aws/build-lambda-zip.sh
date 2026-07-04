#!/usr/bin/env bash
# Build a Lambda deployment package for geomix-api.
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
cd "$ROOT"

ZIP_PATH="${1:-$ROOT/lambda.zip}"

echo "==> Installing dependencies..."
npm ci

echo "==> Generating Prisma client..."
npx prisma generate

echo "==> Compiling TypeScript..."
npm run build

echo "==> Pruning dev dependencies for Lambda package..."
npm prune --omit=dev

echo "==> Creating deployment zip..."
rm -f "$ZIP_PATH"

# Prisma needs the RHEL query engine on Lambda (Amazon Linux 2023)
zip -r "$ZIP_PATH" dist node_modules prisma/schema.prisma \
  -x "*.ts" \
  -x "**/*.map" \
  -x "**/node_modules/.cache/**"

echo "Package written to $ZIP_PATH ($(du -h "$ZIP_PATH" | cut -f1))"
