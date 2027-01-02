import { AlertCircle, Check } from "lucide-react";
import { Spinner } from "./Spinner";

export type SaveState = "idle" | "saving" | "saved" | "failed";

interface SaveStateIndicatorProps {
  state: SaveState;
  savedLabel?: string;
  compact?: boolean;
}

/** Autosave status: Saving… / Saved / Failed, announced politely. */
export function SaveStateIndicator({
  state,
  savedLabel = "Saved",
  compact = false,
}: SaveStateIndicatorProps) {
  if (state === "idle") return null;
  const label =
    state === "saving" ? "Saving…" : state === "saved" ? savedLabel : "Couldn’t save";
  return (
    <span
      className={`save-state save-state--${state}${compact ? " save-state--compact" : ""}`}
      role="status"
      aria-live="polite"
    >
      {state === "saving" && <Spinner size={11} label="Saving" />}
      {state === "saved" && <Check size={12} aria-hidden="true" />}
      {state === "failed" && <AlertCircle size={12} aria-hidden="true" />}
      <span>{label}</span>
    </span>
  );
}
