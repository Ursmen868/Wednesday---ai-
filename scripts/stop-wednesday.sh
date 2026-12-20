#!/data/data/com.termux/files/usr/bin/bash
set -u

ROOT="$HOME/hell-bot"
RUN="$ROOT/run"

stop_service() {
    local name="$1"
    local expected="$2"
    local pidfile="$RUN/$name.pid"

    if [[ ! -f "$pidfile" ]]; then
        echo "$name: no managed PID (left untouched)"
        return
    fi

    local pid
    pid="$(cat "$pidfile")"

    if [[ ! "$pid" =~ ^[0-9]+$ ]] ||
       [[ ! -r "/proc/$pid/cmdline" ]]; then
        echo "$name: stale PID file"
        rm -f "$pidfile"
        return
    fi

    local cmd pgid
    cmd="$(tr '\0' ' ' < "/proc/$pid/cmdline")"
    pgid="$(ps -o pgid= -p "$pid" 2>/dev/null | tr -d ' ')"

    if [[ "$cmd" != *"$expected"* ]] ||
       [[ "$pgid" != "$pid" ]]; then
        echo "$name: identity/group check failed; left untouched"
        return
    fi

    echo "Stopping $name (process group $pgid)..."

    kill -TERM -- "-$pgid" 2>/dev/null || true

    for _ in $(seq 1 10); do
        kill -0 "$pid" 2>/dev/null || break
        sleep 1
    done

    if kill -0 "$pid" 2>/dev/null; then
        echo "$name: still stopping; sending KILL to verified group"
        kill -KILL -- "-$pgid" 2>/dev/null || true
    fi

    rm -f "$pidfile"
    echo "$name: shutdown requested"
}

echo "========== WEDNESDAY SHUTDOWN =========="

stop_service WEB vite
stop_service OSS code-server
stop_service API uvicorn
stop_service AI llama-server

echo
echo "========== SHUTDOWN COMPLETE =========="
