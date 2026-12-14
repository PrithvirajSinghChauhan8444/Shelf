export type ConnectionState = "connecting" | "online" | "offline";

interface StatusBadgeProps {
  state: ConnectionState;
  detail?: string;
}

const LABELS: Record<ConnectionState, string> = {
  connecting: "Connecting…",
  online: "API connected",
  offline: "API offline",
};

export function StatusBadge({ state, detail }: StatusBadgeProps) {
  return (
    <span className={`status-pill status-pill--${state}`} title={detail}>
      <span className="status-dot" aria-hidden="true" />
      {LABELS[state]}
    </span>
  );
}
