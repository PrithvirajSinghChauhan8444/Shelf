import { AlertTriangle, CheckCircle2, X } from "lucide-react";
import type { BatchReportEntry } from "../../types";

interface BatchResultReportProps {
  report: BatchReportEntry | null;
  onDismiss: () => void;
  resolveLabel?: (fileId: number) => string;
}

/**
 * Per-item batch operation report: shows completed count plus each partial
 * failure with its BatchResponse error_code / error_reason.
 */
export function BatchResultReport({ report, onDismiss, resolveLabel }: BatchResultReportProps) {
  if (!report) return null;
  const hasFailures = report.failed.length > 0;
  const visibleFailures = report.failed.slice(0, 5);
  const hiddenCount = report.failed.length - visibleFailures.length;

  return (
    <section
      className={`batch-report${hasFailures ? " batch-report--partial" : ""}`}
      role={hasFailures ? "alert" : "status"}
      aria-live={hasFailures ? "assertive" : "polite"}
      aria-label={`${report.operation} result`}
    >
      <header className="batch-report-head">
        <span className="batch-report-title">
          {hasFailures ? <AlertTriangle size={14} aria-hidden="true" /> : <CheckCircle2 size={14} aria-hidden="true" />}
          {report.operation} complete
        </span>
        <button
          type="button"
          className="btn btn--icon-sm btn--ghost pressable"
          aria-label="Dismiss batch report"
          onClick={onDismiss}
        >
          <X size={13} />
        </button>
      </header>
      <p className="batch-report-summary tabular">
        {report.succeeded} of {report.total} succeeded
        {hasFailures ? ` · ${report.failed.length} failed` : ""}
      </p>
      {hasFailures && (
        <ul className="batch-report-failures">
          {visibleFailures.map((failure) => (
            <li key={`${failure.file_id}-${failure.error_code ?? "err"}`}>
              <span className="truncate">
                {resolveLabel ? resolveLabel(failure.file_id) : `Item #${failure.file_id}`}
              </span>
              <span className="mono muted">
                {failure.error_code ?? "error"} · {failure.error_reason ?? "Request failed"}
              </span>
            </li>
          ))}
          {hiddenCount > 0 && (
            <li className="muted">+{hiddenCount} more failed item{hiddenCount === 1 ? "" : "s"}</li>
          )}
        </ul>
      )}
    </section>
  );
}
