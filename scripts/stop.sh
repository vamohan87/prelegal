#!/usr/bin/env bash
# Stop Prelegal and remove its container. Used by stop-mac.sh and stop-linux.sh.
set -euo pipefail

cd "$(dirname "$0")/.."

docker compose down
