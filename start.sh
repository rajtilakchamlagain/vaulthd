#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

echo "Starting VaultHD..."

if [ ! -f "$ROOT/frontend/dist/index.html" ]; then
  echo "Building frontend..."
  (cd "$ROOT/frontend" && npm install --no-audit --no-fund && npm run build)
fi

if [ ! -x "$ROOT/backend/.venv/bin/python" ]; then
  echo "Setting up Python virtual environment..."
  (cd "$ROOT/backend" && python3 -m venv .venv && ./.venv/bin/pip install -r requirements.txt)
fi

echo "VaultHD is live at http://localhost:8000"
cd "$ROOT"
exec "$ROOT/backend/.venv/bin/uvicorn" backend.app.main:app --host 0.0.0.0 --port "${PORT:-8000}"
