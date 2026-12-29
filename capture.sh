#!/usr/bin/env bash
set -euo pipefail

PROJECT_DIR="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"
cd "$PROJECT_DIR"
CAPTURE_URL="${CAPTURE_URL:?Set CAPTURE_URL to the exact preview URL}"
CAPTURE_DIR="${CAPTURE_DIR:?Set CAPTURE_DIR to an evidence directory outside the source tree}"
RUNTIME_DIR="${RUNTIME_DIR:-/home/runner/work/_temp/omgithub-runtime}"
CAPTURE_SCRIPT="$RUNTIME_DIR/scripts/default-capture.mjs"

if [[ ! -f "$CAPTURE_SCRIPT" ]]; then
  echo "Capture runtime is unavailable: $CAPTURE_SCRIPT" >&2
  exit 75
fi

export CAPTURE_URL CAPTURE_DIR RUNTIME_DIR CAPTURE_STRICT=1
/usr/bin/time -p node "$CAPTURE_SCRIPT"
