#!/usr/bin/env bash
# Starts, stops, and inspects the local development services.
#
# Usage: service-orchestration.sh <start|stop|restart|status> [service|all]
# Services: orchestration, retrieval, dashboard (alias: all)
set -euo pipefail

BACKEND_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
REPO_DIR="$(cd "$BACKEND_DIR/.." && pwd)"
RUN_DIR="$BACKEND_DIR/data/run"
LOG_DIR="$RUN_DIR/logs"
ORCH_DIR="$BACKEND_DIR/services/orchestration"
AI_DIR="$BACKEND_DIR/services/retrieval-and-generation"
DASHBOARD_DIR="$REPO_DIR/frontend/dashboard"

ORCH_PORT="${ORCH_PORT:-8080}"
AI_PORT="${AI_PORT:-8100}"
DASHBOARD_PORT="${DASHBOARD_PORT:-5173}"

ALL_SERVICES=(orchestration retrieval dashboard)

mkdir -p "$RUN_DIR" "$LOG_DIR"

usage() {
  cat <<'EOF'
Usage: service-orchestration.sh <start|stop|restart|status> [service|all]

Services:
  orchestration   Go API server            (default port 8080)
  retrieval       Python AI pipeline       (default port 8100)
  dashboard       React Vite dev server    (default port 5173)
  all             All three services
EOF
}

pid_file() { echo "$RUN_DIR/$1.pid"; }
log_file() { echo "$LOG_DIR/$1.log"; }

is_running() {
  local service="$1"
  local file
  file="$(pid_file "$service")"
  [ -f "$file" ] || return 1
  local pid
  pid="$(cat "$file" 2>/dev/null || true)"
  [ -n "$pid" ] && kill -0 "$pid" 2>/dev/null
}

start_service() {
  local service="$1"
  if is_running "$service"; then
    echo "$service is already running (pid $(cat "$(pid_file "$service")"))"
    return 0
  fi

  case "$service" in
    orchestration)
      echo "Building orchestration..."
      (cd "$ORCH_DIR" && go build -o "$RUN_DIR/orchestration" ./cmd/server)
      (
        cd "$ORCH_DIR"
        exec env PORT="$ORCH_PORT" "$RUN_DIR/orchestration" >>"$(log_file "$service")" 2>&1
      ) &
      echo $! >"$(pid_file "$service")"
      echo "Started orchestration on http://127.0.0.1:$ORCH_PORT (pid $(cat "$(pid_file "$service")"))"
      ;;
    retrieval)
      (
        cd "$AI_DIR"
        exec env PORT="$AI_PORT" python3 -m app >>"$(log_file "$service")" 2>&1
      ) &
      echo $! >"$(pid_file "$service")"
      echo "Started retrieval on http://127.0.0.1:$AI_PORT (pid $(cat "$(pid_file "$service")"))"
      ;;
    dashboard)
      if [ ! -d "$DASHBOARD_DIR/node_modules" ]; then
        echo "error: dashboard dependencies missing; run 'npm install' in $DASHBOARD_DIR" >&2
        return 1
      fi
      (
        cd "$DASHBOARD_DIR"
        exec ./node_modules/.bin/vite --host 127.0.0.1 --port "$DASHBOARD_PORT" >>"$(log_file "$service")" 2>&1
      ) &
      echo $! >"$(pid_file "$service")"
      echo "Started dashboard on http://127.0.0.1:$DASHBOARD_PORT (pid $(cat "$(pid_file "$service")"))"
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
    rm -f "$file"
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
  rm -f "$file"
  echo "Stopped $service (pid $pid)"
}

status_service() {
  local service="$1"
  if is_running "$service"; then
    echo "$service: running (pid $(cat "$(pid_file "$service")"), log $(log_file "$service"))"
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
