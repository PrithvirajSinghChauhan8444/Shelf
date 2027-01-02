import { X } from "lucide-react";
import type { CurationInsight } from "../../../types";

interface InsightsTileProps {
  insights: CurationInsight[];
  onDismiss: (insightId: string) => void;
  onOpenSettings: () => void;
}

const TONE_LABEL: Record<CurationInsight["tone"], string> = {
  safe: "Privacy",
  review: "Insight",
  info: "Duplicate",
};

const TONE_CLASS: Record<CurationInsight["tone"], string> = {
  safe: " signal-pill--safe",
  review: " signal-pill--review",
  info: "",
};

export function InsightsTile({ insights, onDismiss, onOpenSettings }: InsightsTileProps) {
  return (
    <section className="manage-tile manage-tile--insights" aria-labelledby="manage-insights-title">
      <div className="manage-tile-head">
        <h2 id="manage-insights-title">Insights</h2>
        <span className="count-chip">{insights.length}</span>
      </div>

      {insights.length === 0 ? (
        <p className="muted manage-inline-empty">No active insights.</p>
      ) : (
        <div className="manage-tile-list">
          {insights.map((insight) => (
            <article key={insight.id} className="manage-insight-row">
              <div className="manage-insight-top">
                <span className={`signal-pill${TONE_CLASS[insight.tone]}`}>
                  {TONE_LABEL[insight.tone]}
                </span>
                <button
                  type="button"
                  className="btn btn--icon-sm btn--ghost pressable"
                  aria-label={`Dismiss ${insight.title}`}
                  onClick={() => onDismiss(insight.id)}
                >
                  <X size={12} aria-hidden="true" />
                </button>
              </div>
              <h3 className="manage-insight-title">{insight.title}</h3>
              <p className="muted manage-insight-detail">{insight.detail}</p>
              {insight.tone === "safe" && (
                <button
                  type="button"
                  className="btn btn--sm pressable manage-insight-action"
                  onClick={onOpenSettings}
                >
                  {insight.action_label}
                </button>
              )}
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
