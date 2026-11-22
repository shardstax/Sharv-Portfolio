#!/usr/bin/env bash
set -euo pipefail
base=${1:-http://localhost:3000}
curl --fail --silent --show-error "$base/" >/dev/null
curl --fail --silent --show-error "$base/api/v1/health" >/dev/null
status=$(curl --silent --output /dev/null --write-out '%{http_code}' "$base/api/v1/admin/profile")
test "$status" = 401
echo "Public site and health respond; anonymous admin access is denied."
