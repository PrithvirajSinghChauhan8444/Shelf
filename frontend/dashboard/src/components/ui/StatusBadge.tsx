import { Tooltip } from "./Tooltip";

export type ConnectionState = "connecting" | "online" | "offline" | "preview";

interface StatusBadgeProps {
  state: ConnectionState;
  detail?: string;
}

const META: Record<ConnectionState, { label: string; className: string; pulse: boolean }> = {
  connecting: { label: "Connecting", className: "signal-pill", pulse: true },
  online: { label: "API online", className: "signal-pill signal-pill--safe", pulse: true },
  preview: { label: "Preview data", className: "signal-pill signal-pill--review", pulse: false },
  offline: { label: "API offline", className: "signal-pill signal-pill--risk", pulse: false },
};

export function StatusBadge({ state, detail }: StatusBadgeProps) {
  const info = META[state];
  const badge = (
    <span className={info.className} aria-label={detail ? `${info.label}: ${detail}` : info.label}>
      <span className={`signal-dot${info.pulse ? " alive-dot" : ""}`} aria-hidden="true" />
      {info.label}
    </span>
  );
  return detail ? <Tooltip content={detail}>{badge}</Tooltip> : badge;
}
