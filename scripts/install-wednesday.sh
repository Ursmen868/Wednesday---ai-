#!/data/data/com.termux/files/usr/bin/bash
set -Eeuo pipefail

ROOT="$HOME/hell-bot"
PREFIX="${PREFIX:-/data/data/com.termux/files/usr}"
BIN="$PREFIX/bin"
LOG_DIR="$ROOT/logs"
LOG="$LOG_DIR/installer.log"

mkdir -p "$LOG_DIR" "$ROOT/run" "$ROOT/data" "$ROOT/models"
exec > >(tee -a "$LOG") 2>&1

ok()   { printf '\033[1;32m[ OK ]\033[0m %s\n' "$*"; }
warn() { printf '\033[1;33m[WARN]\033[0m %s\n' "$*"; }
fail() { printf '\033[1;31m[FAIL]\033[0m %s\n' "$*" >&2; exit 1; }
step() { printf '\n\033[1;36m==> %s\033[0m\n' "$*"; }

trap 'echo; warn "Installer stopped at line $LINENO. See $LOG"' ERR

clear 2>/dev/null || true

BLUE='\033[1;94m'
GREEN='\033[1;32m'
RESET='\033[0m'

printf "${BLUE}"
cat <<'ART'
╔══════════════════════════════════════════╗
║                                          ║
║  W E D N E S D A Y                      ║
║                                          ║
║       ╱╲   ╱╲                            ║
║      ╱  ╲ ╱  ╲       A I                 ║
║     ╱    V    ╲                          ║
║                                          ║
║       SMART AI SYSTEM                    ║
║       ANDROID ARM64                      ║
║                                          ║
╚══════════════════════════════════════════╝
ART
printf "${RESET}"
printf "${BLUE}          ROOTLESS INSTALLER${RESET}\n"
echo
echo "Project: $ROOT"
echo "Log:     $LOG"

[ -d "$ROOT/backend" ] || fail "Backend directory not found."
[ -d "$ROOT/frontend" ] || fail "Frontend directory not found."
[ -f "$ROOT/backend/requirements.txt" ] || fail "Backend requirements file missing."
[ -f "$ROOT/scripts/wednesday" ] || fail "scripts/wednesday launcher missing."

step "1/6 — Platform checks"
case "$(uname -m)" in
  aarch64|arm64) ok "ARM64 architecture" ;;
  *) warn "Architecture: $(uname -m)" ;;
esac
[ -n "${PREFIX:-}" ] && ok "Termux environment detected" || warn "PREFIX not set; using default Termux path"
ok "Rootless installation — no root access requested"

step "2/6 — Required command checks"
missing=()
for cmd in python node npm git curl; do
  command -v "$cmd" >/dev/null 2>&1 || missing+=("$cmd")
done

if ((${#missing[@]})); then
  command -v pkg >/dev/null 2>&1 || fail "Missing commands and pkg is unavailable: ${missing[*]}"
  packages=()
  for cmd in "${missing[@]}"; do
    case "$cmd" in
      python) packages+=(python) ;;
      node|npm) packages+=(nodejs-lts) ;;
      git) packages+=(git) ;;
      curl) packages+=(curl) ;;
    esac
  done
  # Remove duplicate package names.
  unique=()
  for p in "${packages[@]}"; do
    found=0
    for q in "${unique[@]}"; do [ "$p" = "$q" ] && found=1; done
    [ "$found" -eq 1 ] || unique+=("$p")
  done
  pkg install -y "${unique[@]}"
else
  ok "Python, Node.js, npm, Git and curl already installed"
fi

step "3/6 — Project directories"
for dir in data models logs run config; do
  mkdir -p "$ROOT/$dir"
done
[ -f "$ROOT/config/.env" ] && ok "Existing configuration preserved" || warn "No config/.env found; existing app configuration may need setup"
[ -f "$ROOT/data/memory.db" ] && ok "Existing memory database preserved" || warn "No memory database found yet"
[ -d "$ROOT/models" ] && ok "Model directory preserved"

step "4/6 — Backend environment"
VENV="$ROOT/backend/.venv"
if [ ! -x "$VENV/bin/python" ]; then
  python -m venv "$VENV"
  "$VENV/bin/python" -m pip install --upgrade pip
  "$VENV/bin/python" -m pip install -r "$ROOT/backend/requirements.txt"
  ok "Backend virtual environment created"
else
  if "$VENV/bin/python" -c 'import fastapi,uvicorn,dotenv,httpx,argon2,itsdangerous' >/dev/null 2>&1; then
    ok "Existing backend environment and imports are healthy"
  else
    warn "Backend dependencies need repair; installing requirements"
    "$VENV/bin/python" -m pip install -r "$ROOT/backend/requirements.txt"
  fi
fi

step "5/6 — Frontend dependencies and build"
cd "$ROOT/frontend"
if [ ! -d node_modules ]; then
  if [ -f package-lock.json ]; then
    npm ci
  else
    npm install
  fi
  ok "Frontend dependencies installed"
else
  ok "Existing frontend dependencies reused"
fi
npm run build
ok "Frontend production build completed"

step "6/6 — Command installation"
mkdir -p "$BIN"
install -m 700 "$ROOT/scripts/wednesday" "$BIN/wednesday"
ok "WEDNESDAY command installed at $BIN/wednesday"

cd "$ROOT"
if [ -x "$ROOT/llama.cpp/build/bin/llama-server" ]; then
  ok "Local AI runtime found"
else
  warn "Local AI runtime not found; AI runtime setup remains pending"
fi
if find "$ROOT/models" -maxdepth 1 -type f \( -name '*.gguf' -o -name '*.GGUF' \) -print -quit | grep -q .; then
  ok "Existing model file found; no model download performed"
else
  warn "No GGUF model found; no model download performed"
fi

step "Installation verification"
"$BIN/wednesday" help
echo
printf "${BLUE}"
echo "╔══════════════════════════════════════════╗"
echo "║          WEDNESDAY AI                    ║"
echo "║       INSTALLATION FINISHED              ║"
echo "╚══════════════════════════════════════════╝"
printf "${RESET}"

printf "${GREEN}"
echo
echo "[+] WEDNESDAY AI installed successfully"
echo
echo "[+] To start WEDNESDAY AI, type:"
echo "[+] wednesday start       # Start all services"
echo "[+] wednesday status      # Check service status"
echo "[+] wednesday doctor      # System diagnostics"
echo "[+] wednesday stop        # Stop all services"
echo "[+] wednesday restart     # Restart all services"
echo "[+] wednesday help        # Available commands"
printf "${RESET}"
echo
echo "Log: $LOG"
