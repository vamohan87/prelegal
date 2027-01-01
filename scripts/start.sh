#!/usr/bin/env bash
# Build and start Prelegal. Used by start-mac.sh and start-linux.sh.
set -euo pipefail

cd "$(dirname "$0")/.."

if ! docker compose up --build --detach --wait; then
    docker compose logs --tail 50
    echo "Prelegal did not start." >&2
    exit 1
fi

echo "Prelegal is running at http://localhost:8000"
