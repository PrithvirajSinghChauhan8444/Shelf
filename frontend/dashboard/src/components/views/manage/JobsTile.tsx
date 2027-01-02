import { Clock } from "lucide-react";
import type { JobRecord } from "../../../types";
import { ProgressBar } from "../../ui/ProgressBar";

interface JobsTileProps {
  jobs: JobRecord[];
}

const JOB_TONE: Record<JobRecord["status"], string> = {
  queued: "signal-pill",
  running: "signal-pill signal-pill--review",
  succeeded: "signal-pill signal-pill--safe",
  failed: "signal-pill signal-pill--risk",
};

export function JobsTile({ jobs }: JobsTileProps) {
  const succeeded = jobs.filter((job) => job.status === "succeeded").length;

  return (
    <section className="manage-tile manage-tile--jobs" aria-labelledby="manage-jobs-title">
      <div className="manage-tile-head">
        <h2 id="manage-jobs-title">Pipeline &amp; audit</h2>
        <span className="manage-tile-head-meta tabular muted">
          {succeeded}/{jobs.length} ok
          <span className="count-chip">{jobs.length}</span>
        </span>
      </div>

      {jobs.length === 0 ? (
        <p className="muted manage-inline-empty">No worker jobs recorded yet.</p>
      ) : (
        <div className="manage-tile-list">
          {jobs.map((job) => {
            const active = job.status === "running" || job.status === "queued";
            return (
              <article key={job.id} className="manage-job-row">
                <div className="manage-job-top">
                  <span className={JOB_TONE[job.status]}>
                    <span
                      className={`signal-dot${job.status === "running" ? " alive-dot" : ""}`}
                      aria-hidden="true"
                    />
                    {job.status}
                  </span>
                  <span className="manage-job-kind">{job.kind.replace(/_/g, " ")}</span>
                  <span className="manage-job-latency tabular muted">
                    <Clock size={11} aria-hidden="true" />
                    {job.duration_ms > 0 ? `${job.duration_ms} ms` : "—"}
                  </span>
                </div>
                <div className="mono muted manage-job-path">{job.file_path}</div>
                <div className="manage-job-meta muted tabular">
                  <span className="mono">{job.id}</span>
                  <span>· {job.source}</span>
                </div>
                {active && (
                  <ProgressBar
                    value={job.status === "queued" ? 0 : undefined}
                    tone={job.status === "running" ? "accent" : "review"}
                    ariaLabel={`Job ${job.id} ${job.status}`}
                    compact
                  />
                )}
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
