#!/data/data/com.termux/files/usr/bin/bash
set -Eeuo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
NAME="WEDNESDAY-AI-Android-ARM64"
STAMP="$(date +%Y%m%d-%H%M%S)"
OUTDIR="$HOME/storage/downloads"
[[ -d "$OUTDIR" ]] || OUTDIR="$HOME"
ARCHIVE="$OUTDIR/${NAME}-${STAMP}.tar.gz"

cleanup() { status=$?; if (( status != 0 )); then rm -f "$ARCHIVE" "$ARCHIVE.sha256"; fi; }
trap cleanup EXIT

required=(
  backend
  frontend
  frontend/dist
  config/.env.example
  scripts/install-wednesday.sh
  scripts/start-wednesday.sh
  scripts/start-local-ai.sh
  scripts/stop-wednesday.sh
  scripts/wednesday
  models/qwen2.5-0.5b-instruct-q4_k_m.gguf
  llama.cpp/build/bin/llama-server
  llama.cpp/build/bin/libllama-server-impl.so
)

echo "WEDNESDAY AI — ANDROID ARM64 PACKAGE BUILDER"
echo "Project: $ROOT"

for item in "${required[@]}"; do
  [[ -e "$ROOT/$item" ]] || {
    echo "[ERROR] Missing required item: $item"
    exit 1
  }
done

echo "[OK] Required files found."
echo "[1/3] Creating archive..."

cd "$(dirname "$ROOT")"

GZIP=-1 tar -czf "$ARCHIVE" \
  --exclude='hell-bot/.env' \
  --exclude='hell-bot/config/.env' \
  --exclude='hell-bot/**/.env' \
  --exclude='hell-bot/backend/data' \
  --exclude='hell-bot/backend/data/**' \
  --exclude='hell-bot/backups' \
  --exclude='hell-bot/**/backups' \
  --exclude='hell-bot/frontend/backups' \
  --exclude='hell-bot/backups/**' \
  --exclude='hell-bot/backend/.venv' \
  --exclude='hell-bot/backend/**/.venv' \
  --exclude='hell-bot/frontend/node_modules' \
  --exclude='hell-bot/frontend/**/node_modules' \
  --exclude='hell-bot/**/.git' \
  --exclude='hell-bot/**/__pycache__' \
  --exclude='hell-bot/**/.pytest_cache' \
  --exclude='hell-bot/**/.mypy_cache' \
  --exclude='hell-bot/**/.ruff_cache' \
  --exclude='hell-bot/**/.cache' \
  --exclude='hell-bot/**/.vite' \
  --exclude='hell-bot/backend/@TERMUX_HOME@' \
  --exclude='hell-bot/backend/@TERMUX_HOME@/**' \
  --exclude='hell-bot/frontend/@TERMUX_HOME@' \
  --exclude='hell-bot/frontend/@TERMUX_HOME@/**' \
  --exclude='hell-bot/logs' \
  --exclude='hell-bot/run' \
  --exclude='*.log' \
  hell-bot/backend \
  hell-bot/frontend \
  hell-bot/config \
  hell-bot/scripts \
  hell-bot/docs \
  hell-bot/.gitignore \
  hell-bot/README.md \
  hell-bot/models/qwen2.5-0.5b-instruct-q4_k_m.gguf \
  hell-bot/llama.cpp/build/bin

echo "[2/3] Validating archive..."

python - "$ARCHIVE" "${required[@]}" <<'PY'
import sys
import tarfile
from pathlib import PurePosixPath

archive_path, *required = sys.argv[1:]
blocked = {
    ".env", ".venv", "venv", "node_modules", ".git",
    "__pycache__", ".pytest_cache", ".mypy_cache",
    ".ruff_cache", ".cache", ".vite", "backups",
    "@TERMUX_HOME@",
}
bad = []

with tarfile.open(archive_path, "r:gz") as archive:
    members = {m.name.rstrip("/") for m in archive.getmembers()}

    for member in archive.getmembers():
        path = PurePosixPath(member.name)
        if any(part in blocked for part in path.parts):
            bad.append(member.name)
        if len(path.parts) >= 2 and path.parts[:2] == ("hell-bot", "backend"):
            if len(path.parts) >= 3 and path.parts[2] == "data":
                bad.append(member.name)
        if path.name.endswith((".pyc", ".pyo", ".log", ".pid", ".sock", ".tmp")):
            bad.append(member.name)

    # Only the explicitly approved example template may be included.
    for name in members:
        if PurePosixPath(name).name.startswith(".env"):
            if name != "hell-bot/config/.env.example":
                bad.append(name)

    missing = [
        f"hell-bot/{item}" for item in required
        if f"hell-bot/{item}" not in members
    ]

    if bad:
        print("[ERROR] Forbidden files found:")
        print("\n".join(sorted(set(bad))))
        sys.exit(1)

    if missing:
        print("[ERROR] Required files missing:")
        print("\n".join(missing))
        sys.exit(1)

print("[OK] Private-data exclusion passed.")
print("[OK] Required files and llama runtime verified.")
PY

echo "[3/3] Generating SHA-256..."
sha256sum "$ARCHIVE" > "${ARCHIVE}.sha256"

echo
echo "PACKAGE CREATED SUCCESSFULLY"
echo "Archive: $ARCHIVE"
du -h "$ARCHIVE"
echo "Checksum: ${ARCHIVE}.sha256"
