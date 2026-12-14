#!/usr/bin/env bash
# Verifies local toolchains, creates runtime data directories, and builds/tests
# every initial scaffold so a fresh clone is ready for development.
set -euo pipefail

BACKEND_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
REPO_DIR="$(cd "$BACKEND_DIR/.." && pwd)"
AI_DIR="$BACKEND_DIR/services/retrieval-and-generation"
ORCH_DIR="$BACKEND_DIR/services/orchestration"
DASHBOARD_DIR="$REPO_DIR/frontend/dashboard"

need() {
  if ! command -v "$1" >/dev/null 2>&1; then
    echo "error: missing required tool '$1'" >&2
    exit 1
  fi
}

echo "==> Checking toolchains"
for tool in cargo rustc go python3 node npm; do
  need "$tool"
done
echo "  rustc:  $(rustc --version)"
echo "  cargo:  $(cargo --version)"
echo "  go:     $(go version)"
echo "  python: $(python3 --version)"
echo "  node:   $(node --version)"
echo "  npm:    $(npm --version)"

echo "==> Creating runtime data directories"
mkdir -p \
  "$BACKEND_DIR/data/sqlite" \
  "$BACKEND_DIR/data/lancedb" \
  "$BACKEND_DIR/data/thumbnail-cache" \
  "$BACKEND_DIR/data/run"

echo "==> Rust services (workspace tests)"
(cd "$BACKEND_DIR" && cargo test --workspace)

echo "==> Go orchestration (vet, tests, build)"
(
  cd "$ORCH_DIR"
  go vet ./...
  go test ./...
  go build -o "$BACKEND_DIR/data/run/orchestration" ./cmd/server
)

echo "==> Python retrieval-and-generation (compile + unit tests)"
(
  cd "$AI_DIR"
  python3 -m compileall -q app tests
  python3 -m unittest discover -s tests
)

if [ -f "$DASHBOARD_DIR/package.json" ]; then
  echo "==> Frontend dashboard (install if needed + typecheck + build)"
  (
    cd "$DASHBOARD_DIR"
    if [ ! -d node_modules ]; then
      npm install
    fi
    npm run typecheck
    npm run build
  )
fi

echo "==> Bootstrap complete. See backend/README.md for run commands."
