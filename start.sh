#!/usr/bin/env bash
set -euo pipefail

PROJECT_DIR="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"
cd "$PROJECT_DIR"
PORT="${PORT:-3000}"
[[ "$PORT" =~ ^[0-9]+$ ]] || { echo "PORT must be numeric: $PORT" >&2; exit 1; }

run() {
  /usr/bin/time -p "$@"
}

if [[ -f package.json ]]; then
  if [[ -f package-lock.json ]]; then
    run npm ci --no-audit --no-fund
  else
    run npm install --no-audit --no-fund
  fi
  if run node -e 'const p=require("./package.json"); process.exit(p.scripts?.build ? 0 : 1)'; then
    run npm run build
  fi
fi

if [[ -f dist/index.html ]]; then
  BUILD_DIR="$PROJECT_DIR/dist"
elif [[ -f build/index.html ]]; then
  BUILD_DIR="$PROJECT_DIR/build"
elif [[ -f index.html ]]; then
  BUILD_DIR="$PROJECT_DIR/dist"
  run mkdir -p "$BUILD_DIR"
  run cp index.html "$BUILD_DIR/index.html"
  for asset_dir in assets styles scripts media; do
    if [[ -d "$asset_dir" ]]; then run cp -a "$asset_dir" "$BUILD_DIR/"; fi
  done
else
  echo "No built static index.html found under $PROJECT_DIR." >&2
  exit 1
fi

run node -e '
const fs = require("node:fs");
const path = require("node:path");
const project = path.resolve(process.argv[1]);
const directory = path.resolve(process.argv[2]);
const metadata = process.argv[3];
if (!directory.startsWith(project + path.sep) || !fs.existsSync(path.join(directory, "index.html"))) {
  throw new Error("Built static directory must be inside PROJECT_DIR and contain index.html");
}
fs.mkdirSync(metadata, { recursive: true });
fs.writeFileSync(path.join(metadata, "deployment-output.json"), JSON.stringify({ project, directory }));
' "$PROJECT_DIR" "$BUILD_DIR" "${OPENCODE_WEB_DIR:-/home/runner/work/_temp/omgithub-web}"

echo "Serving $BUILD_DIR on 0.0.0.0:$PORT"
exec /usr/bin/time -p python3 -m http.server "$PORT" --bind 0.0.0.0 --directory "$BUILD_DIR"
