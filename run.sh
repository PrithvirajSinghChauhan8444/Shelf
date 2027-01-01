#!/usr/bin/env bash
# Shelf root runner — starts the app on the next available ports without
# needing to cd into frontend/dashboard or backend service directories.
#
# Examples:
#   ./run.sh                 Start all services in the foreground with live logs (Ctrl+C stops)
#   ./run.sh web             Run just the dashboard in the foreground on a free port
#   ./run.sh stop            Stop all running services
#   ./run.sh status          Show running services, live URLs, and log paths
#   ./run.sh restart [name]  Restart all or one service in the foreground
#   ./run.sh logs [name]     Tail service logs (default: dashboard)
set -euo pipefail

REPO_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ORCH_SCRIPT="$REPO_DIR/backend/scripts/service-orchestration.sh"
DASHBOARD_DIR="$REPO_DIR/frontend/dashboard"
RUN_DIR="$REPO_DIR/backend/data/run"
LOG_DIR="$RUN_DIR/logs"

find_free_port() {
  local start_port="$1"
  local bind_host="${2:-0.0.0.0}"
  python3 - "$start_port" "$bind_host" <<'PY'
import socket, sys

start = int(sys.argv[1])
host = sys.argv[2]
for port in range(start, start + 200):
    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as s:
        s.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1)
        try:
            s.bind((host, port))
            print(port)
            sys.exit(0)
        except OSError:
            continue
sys.stderr.write(f"error: no free port found in range {start}-{start + 199}\n")
sys.exit(1)
PY
}

list_lan_ips() {
  ip -4 -o addr show scope global 2>/dev/null \
    | awk '$2 !~ /^(docker|br-|veth)/ {print $4}' \
    | cut -d/ -f1 || true
}

print_urls() {
  local label="$1"
  local host="$2"
  local port="$3"
  local extra="${4:-}"
  if [ "$host" = "0.0.0.0" ] || [ "$host" = "::" ]; then
    echo "$label: http://127.0.0.1:$port${extra:+ ($extra)}"
    local ip
    while IFS= read -r ip; do
      [ -n "$ip" ] && echo "  Network: http://$ip:$port"
    done < <(list_lan_ips)
  else
    echo "$label: http://$host:$port${extra:+ ($extra)}"
  fi
}

usage() {
  cat <<'EOF'
Usage: ./run.sh [command] [service]

Commands:
  (no args) | start [svc]   Run all services (or one) in the foreground with live logs
  web | dashboard           Run the web dashboard in the foreground on a free port
  stop [svc]                Stop all services (or one)
  restart [svc]             Restart all services (or one) in the foreground
  status [svc]              Show live URLs, PIDs, and log files
  logs [svc]                Tail logs (default: dashboard)
  help                      Show this message

Press Ctrl+C to stop foreground services.

Services: all (default), orchestration, retrieval, dashboard
Env overrides: ORCH_PORT (7100), AI_PORT (7200), DASHBOARD_PORT (7300), DASHBOARD_HOST (0.0.0.0)
EOF
}

cmd="${1:-start}"
arg="${2:-}"

case "$cmd" in
  web|dashboard|ui)
    if [ ! -d "$DASHBOARD_DIR/node_modules" ]; then
      echo "Installing dashboard dependencies..."
      (cd "$DASHBOARD_DIR" && npm install)
    fi
    preferred_dash="${DASHBOARD_PORT:-7300}"
    dash_host="${DASHBOARD_HOST:-0.0.0.0}"
    dash_port="$(find_free_port "$preferred_dash" "$dash_host")"
    orch_port="${ORCH_PORT:-7100}"
    if [ -f "$RUN_DIR/orchestration.port" ]; then
      orch_port="$(cat "$RUN_DIR/orchestration.port")"
    fi
    if [ "$dash_port" != "$preferred_dash" ]; then
      echo "Port $preferred_dash is busy; using free port $dash_port"
    fi
    print_urls "Starting Shelf dashboard" "$dash_host" "$dash_port" "API proxy -> :$orch_port"
    cd "$DASHBOARD_DIR"
    exec env DASHBOARD_HOST="$dash_host" VITE_DASHBOARD_PORT="$dash_port" ORCH_PORT="$orch_port" ORCH_URL="http://127.0.0.1:$orch_port" \
      ./node_modules/.bin/vite --host "$dash_host" --port "$dash_port" --strictPort
    ;;
  start|up)
    exec "$ORCH_SCRIPT" up "${arg:-all}"
    ;;
  restart)
    "$ORCH_SCRIPT" stop "${arg:-all}"
    exec "$ORCH_SCRIPT" up "${arg:-all}"
    ;;
  stop|status)
    exec "$ORCH_SCRIPT" "$cmd" "${arg:-all}"
    ;;
  logs)
    svc="${arg:-dashboard}"
    target_log="$LOG_DIR/$svc.log"
    if [ ! -f "$target_log" ]; then
      echo "No log file yet at $target_log" >&2
      exit 1
    fi
    exec tail -n 100 -f "$target_log"
    ;;
  help|-h|--help)
    usage
    ;;
  *)
    echo "error: unknown command '$cmd'" >&2
    usage >&2
    exit 2
    ;;
esac
