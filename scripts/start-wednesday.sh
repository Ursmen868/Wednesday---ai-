#!/data/data/com.termux/files/usr/bin/bash
set -Eeuo pipefail

ROOT="$HOME/hell-bot"
OSS="$HOME/OSS"
RUN="$ROOT/run"
LOG="$ROOT/logs"

# Load shared environment variables for all Wednesday services.
if [[ -f "$ROOT/config/.env" ]]; then
    set -a
    source "$ROOT/config/.env"
    set +a
fi

mkdir -p "$RUN" "$LOG"

is_up() {
    curl --noproxy '*' -fsS --max-time 3 "$1" >/dev/null 2>&1
}

start_service() {
    local name="$1"
    local dir="$2"
    local url="$3"
    local logfile="$4"
    shift 4

    local pidfile="$RUN/$name.pid"

    if is_up "$url"; then
        echo "$name: already running (not adopted)"
        return 0
    fi

    if [[ -f "$pidfile" ]]; then
        local oldpid
        oldpid="$(cat "$pidfile")"
        if [[ "$oldpid" =~ ^[0-9]+$ ]] &&
           kill -0 "$oldpid" 2>/dev/null; then
            echo "ERROR: $name has an existing managed process."
            return 1
        fi
        rm -f "$pidfile"
    fi

    echo "Starting $name..."

    setsid bash -c '
        cd "$1" || exit 1
        shift
        exec "$@"
    ' _ "$dir" "$@" > "$logfile" 2>&1 </dev/null &

    local pid=$!
    echo "$pid" > "$pidfile"

    for _ in $(seq 1 30); do
        if is_up "$url"; then
            echo "$name: READY (PID $pid)"
            return 0
        fi

        if ! kill -0 "$pid" 2>/dev/null; then
            echo "ERROR: $name exited. See $logfile"
            rm -f "$pidfile"
            return 1
        fi

        sleep 1
    done

    echo "ERROR: $name startup timed out. See $logfile"
    return 1
}

echo "========== WEDNESDAY STARTUP =========="

start_service AI "$ROOT" \
    http://127.0.0.1:8080/health "$LOG/ai.log" \
    bash "$ROOT/scripts/start-local-ai.sh"

start_service API "$ROOT/backend" \
    http://127.0.0.1:8000/api/health "$LOG/api.log" \
    "$ROOT/backend/.venv/bin/uvicorn" \
    app.main:app --host 127.0.0.1 --port 8000

start_service OSS "$OSS" \
    http://127.0.0.1:8081/ "$OSS/logs/code-server.log" \
    code-server --config "$HOME/.config/code-server/config.yaml" \
    "$OSS/projects"

start_service WEB "$ROOT/frontend" \
    http://127.0.0.1:5173/ "$LOG/web.log" \
    "$ROOT/frontend/node_modules/.bin/vite" \
    --host 127.0.0.1 --port 5173

echo
echo "========== WEDNESDAY READY =========="
echo "Main: http://127.0.0.1:5173/"
echo "OSS:  http://127.0.0.1:5173/oss/"
echo "AI:   http://127.0.0.1:8080/"
echo "API:  http://127.0.0.1:8000/"
