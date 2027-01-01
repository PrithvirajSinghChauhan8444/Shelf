#!/usr/bin/env bash
# Starts, stops, and inspects the local development services.
#
# Automatically picks the first available port starting at each service's
# default (or env override) so Shelf runs cleanly alongside other servers.
#
# Usage: service-orchestration.sh <up|start|stop|restart|status> [service|all]
# Services: orchestration, retrieval, dashboard (alias: all)
set -euo pipefail

BACKEND_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
REPO_DIR="$(cd "$BACKEND_DIR/.." && pwd)"
RUN_DIR="$BACKEND_DIR/data/run"
LOG_DIR="$RUN_DIR/logs"
ORCH_DIR="$BACKEND_DIR/services/orchestration"
AI_DIR="$BACKEND_DIR/services/retrieval-and-generation"
DASHBOARD_DIR="$REPO_DIR/frontend/dashboard"

ORCH_PORT="${ORCH_PORT:-7100}"
AI_PORT="${AI_PORT:-7200}"
DASHBOARD_PORT="${DASHBOARD_PORT:-7300}"
DASHBOARD_HOST="${DASHBOARD_HOST:-0.0.0.0}"

ALL_SERVICES=(orchestration retrieval dashboard)
LAUNCH_MODE="daemon"
UP_PIDS=()
UP_SERVICES=()
UP_CLEANUP_DONE=0

mkdir -p "$RUN_DIR" "$LOG_DIR"

usage() {
  cat <<'EOF'
Usage: service-orchestration.sh <up|start|stop|restart|status> [service|all]

Commands:
  up              Run services in the foreground with live logs (Ctrl+C stops)
  start           Start services in the background
  stop            Stop services
  restart         Restart services in the background
  status          Show service status

Services:
  orchestration   Go API server            (preferred port 7100)
  retrieval       Python AI pipeline       (preferred port 7200)
  dashboard       React Vite dev server    (preferred port 7300)
  all             All three services

Ports step upward automatically when a preferred port is already in use.
Override starting ports with ORCH_PORT, AI_PORT, or DASHBOARD_PORT.
Override dashboard bind host with DASHBOARD_HOST (default 0.0.0.0 for LAN access).
EOF
}

pid_file() { echo "$RUN_DIR/$1.pid"; }
port_file() { echo "$RUN_DIR/$1.port"; }
log_file() { echo "$LOG_DIR/$1.log"; }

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

build_allowed_origins() {
  local ports=("$@")
  local seen=","
  local out=""
  local p ip origin
  for p in "${ports[@]}"; do
    [ -n "$p" ] || continue
    case "$seen" in
      *",$p,"*) continue ;;
    esac
    seen="${seen}${p},"
    for origin in "http://localhost:${p}" "http://127.0.0.1:${p}"; do
      out="${out:+${out},}${origin}"
    done
    while IFS= read -r ip; do
      [ -n "$ip" ] && out="${out},http://${ip}:${p}"
    done < <(list_lan_ips)
  done
  printf '%s' "$out"
}

print_network_urls() {
  local port="$1"
  local ip
  while IFS= read -r ip; do
    [ -n "$ip" ] && echo "  Network: http://$ip:$port"
  done < <(list_lan_ips)
}

read_port() {
  local service="$1"
  local file
  file="$(port_file "$service")"
  [ -f "$file" ] && cat "$file" 2>/dev/null || true
}

is_running() {
  local service="$1"
  local file
  file="$(pid_file "$service")"
  [ -f "$file" ] || return 1
  local pid
  pid="$(cat "$file" 2>/dev/null || true)"
  [ -n "$pid" ] && kill -0 "$pid" 2>/dev/null
}

launch_process() {
  local service="$1"
  local workdir="$2"
  shift 2
  local log
  log="$(log_file "$service")"
  local pid
  if [ "$LAUNCH_MODE" = "foreground" ]; then
    (cd "$workdir" && exec "$@") > >(tee -a "$log" | sed -u "s/^/[$service] /") 2>&1 &
    pid=$!
    UP_PIDS+=("$pid")
    UP_SERVICES+=("$service")
  else
    (cd "$workdir" && exec "$@") >>"$log" 2>&1 &
    pid=$!
  fi
  echo "$pid" >"$(pid_file "$service")"
}

start_service() {
  local service="$1"
  if is_running "$service"; then
    local running_port
    running_port="$(read_port "$service")"
    if [ "$LAUNCH_MODE" = "foreground" ]; then
      stop_service "$service"
    else
      echo "$service is already running${running_port:+ on http://127.0.0.1:$running_port} (pid $(cat "$(pid_file "$service")"))"
      return 0
    fi
  fi

  case "$service" in
    orchestration)
      local port dash_port origins
      port="$(find_free_port "$ORCH_PORT" "0.0.0.0")"
      dash_port="$(read_port dashboard)"
      origins="$(build_allowed_origins "$DASHBOARD_PORT" "$dash_port")"
      if [ "$port" != "$ORCH_PORT" ]; then
        echo "Note: port $ORCH_PORT busy; using $port for orchestration"
      fi
      echo "Building orchestration..."
      (cd "$ORCH_DIR" && go build -o "$RUN_DIR/orchestration" ./cmd/server)
      launch_process "$service" "$ORCH_DIR" env PORT="$port" ALLOWED_ORIGINS="$origins" "$RUN_DIR/orchestration"
      echo "$port" >"$(port_file "$service")"
      echo "Started orchestration on http://127.0.0.1:$port (pid $(cat "$(pid_file "$service")"))"
      print_network_urls "$port"
      ;;
    retrieval)
      local port
      port="$(find_free_port "$AI_PORT" "127.0.0.1")"
      if [ "$port" != "$AI_PORT" ]; then
        echo "Note: port $AI_PORT busy; using $port for retrieval"
      fi
      launch_process "$service" "$AI_DIR" env PORT="$port" python3 -m app
      echo "$port" >"$(port_file "$service")"
      echo "Started retrieval on http://127.0.0.1:$port (pid $(cat "$(pid_file "$service")"))"
      ;;
    dashboard)
      if [ ! -d "$DASHBOARD_DIR/node_modules" ]; then
        echo "Installing dashboard dependencies..."
        (cd "$DASHBOARD_DIR" && npm install)
      fi
      local port orch_active_port
      port="$(find_free_port "$DASHBOARD_PORT" "$DASHBOARD_HOST")"
      orch_active_port="$(read_port orchestration)"
      orch_active_port="${orch_active_port:-$ORCH_PORT}"
      if [ "$port" != "$DASHBOARD_PORT" ]; then
        echo "Note: port $DASHBOARD_PORT busy; using $port for dashboard"
      fi
      launch_process "$service" "$DASHBOARD_DIR" env DASHBOARD_HOST="$DASHBOARD_HOST" VITE_DASHBOARD_PORT="$port" \
        ORCH_PORT="$orch_active_port" ORCH_URL="http://127.0.0.1:$orch_active_port" \
        ./node_modules/.bin/vite --host "$DASHBOARD_HOST" --port "$port" --strictPort
      echo "$port" >"$(port_file "$service")"
      echo "Started dashboard on http://127.0.0.1:$port (bind $DASHBOARD_HOST, API proxy -> :$orch_active_port, pid $(cat "$(pid_file "$service")"))"
      if [ "$DASHBOARD_HOST" = "0.0.0.0" ] || [ "$DASHBOARD_HOST" = "::" ]; then
        print_network_urls "$port"
      elif [ "$DASHBOARD_HOST" != "127.0.0.1" ] && [ "$DASHBOARD_HOST" != "localhost" ]; then
        echo "  Network: http://$DASHBOARD_HOST:$port"
      fi
      ;;
    *)
      echo "error: unknown service '$service'" >&2
      usage >&2
      return 2
      ;;
  esac
}

stop_service() {
  local service="$1"
  local file
  file="$(pid_file "$service")"
  if ! is_running "$service"; then
    echo "$service is not running"
    rm -f "$file" "$(port_file "$service")"
    return 0
  fi

  local pid
  pid="$(cat "$file")"
  kill "$pid" 2>/dev/null || true
  for _ in $(seq 1 25); do
    kill -0 "$pid" 2>/dev/null || break
    sleep 0.2
  done
  if kill -0 "$pid" 2>/dev/null; then
    kill -9 "$pid" 2>/dev/null || true
  fi
  rm -f "$file" "$(port_file "$service")"
  echo "Stopped $service (pid $pid)"
}

cleanup_up() {
  [ "$UP_CLEANUP_DONE" = 1 ] && return
  UP_CLEANUP_DONE=1
  echo
  echo "Stopping services..."
  local i pid
  for (( i=${#UP_PIDS[@]}-1; i>=0; i-- )); do
    pid="${UP_PIDS[$i]}"
    kill "$pid" 2>/dev/null || true
  done
  for _ in $(seq 1 25); do
    local still_running=0
    for pid in "${UP_PIDS[@]}"; do
      kill -0 "$pid" 2>/dev/null && still_running=1
    done
    [ "$still_running" = 0 ] && break
    sleep 0.2
  done
  for (( i=${#UP_PIDS[@]}-1; i>=0; i-- )); do
    pid="${UP_PIDS[$i]}"
    if kill -0 "$pid" 2>/dev/null; then
      kill -9 "$pid" 2>/dev/null || true
    fi
    rm -f "$(pid_file "${UP_SERVICES[$i]}")" "$(port_file "${UP_SERVICES[$i]}")"
  done
  wait 2>/dev/null || true
  echo "All services stopped."
}

status_service() {
  local service="$1"
  if is_running "$service"; then
    local port
    port="$(read_port "$service")"
    echo "$service: running${port:+ at http://127.0.0.1:$port} (pid $(cat "$(pid_file "$service")"), log $(log_file "$service"))"
    if [ -n "$port" ] && [ "$service" = "orchestration" ]; then
      print_network_urls "$port"
    elif [ -n "$port" ] && [ "$service" = "dashboard" ]; then
      if [ "$DASHBOARD_HOST" = "0.0.0.0" ] || [ "$DASHBOARD_HOST" = "::" ]; then
        print_network_urls "$port"
      elif [ "$DASHBOARD_HOST" != "127.0.0.1" ] && [ "$DASHBOARD_HOST" != "localhost" ]; then
        echo "  Network: http://$DASHBOARD_HOST:$port"
      fi
    fi
  else
    echo "$service: stopped"
  fi
}

resolve_targets() {
  local target="${1:-all}"
  if [ "$target" = "all" ]; then
    printf '%s\n' "${ALL_SERVICES[@]}"
  else
    printf '%s\n' "$target"
  fi
}

main() {
  local action="${1:-}"
  local target="${2:-all}"
  if [ -z "$action" ]; then
    usage >&2
    exit 2
  fi

  local services=()
  while IFS= read -r item; do
    services+=("$item")
  done < <(resolve_targets "$target")

  case "$action" in
    up)
      LAUNCH_MODE="foreground"
      trap 'cleanup_up; exit 130' INT
      trap 'cleanup_up; exit 143' TERM
      for service in "${services[@]}"; do start_service "$service"; done
      echo
      echo "Services running with live logs. Press Ctrl+C to stop."
      wait
      ;;
    start)
      for service in "${services[@]}"; do start_service "$service"; done
      ;;
    stop)
      # Stop in reverse order so the dashboard goes down before its API.
      for (( i=${#services[@]}-1; i>=0; i-- )); do stop_service "${services[$i]}"; done
      ;;
    restart)
      for (( i=${#services[@]}-1; i>=0; i-- )); do stop_service "${services[$i]}"; done
      for service in "${services[@]}"; do start_service "$service"; done
      ;;
    status)
      for service in "${services[@]}"; do status_service "$service"; done
      ;;
    *)
      echo "error: unknown action '$action'" >&2
      usage >&2
      exit 2
      ;;
  esac
}

main "$@"
