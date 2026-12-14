import type { FileSummary } from "../types";

interface TimelineProps {
  files: FileSummary[];
  selectedId: number | null;
  onSelect: (fileId: number) => void;
}

function groupByDay(files: FileSummary[]): Array<[string, FileSummary[]]> {
  const groups = new Map<string, FileSummary[]>();
  for (const file of files) {
    const day = file.captured_at ? file.captured_at.slice(0, 10) : "Undated";
    const existing = groups.get(day) ?? [];
    existing.push(file);
    groups.set(day, existing);
  }
  return [...groups.entries()].sort(([left], [right]) => right.localeCompare(left));
}

export function Timeline({ files, selectedId, onSelect }: TimelineProps) {
  const groups = groupByDay(files);

  return (
    <section className="panel" aria-label="Timeline">
      <div className="panel-heading">
        <h2>Timeline</h2>
        <span className="muted">Unified activity across file types</span>
      </div>
      {groups.length === 0 ? (
        <p className="muted">
          Nothing on the timeline yet. Captured and modified dates will organise files by day.
        </p>
      ) : (
        <ol className="timeline">
          {groups.map(([day, dayFiles]) => (
            <li key={day} className="timeline-day">
              <h3>{day}</h3>
              <ul className="timeline-items">
                {dayFiles.map((file) => (
                  <li key={file.id}>
                    <button
                      type="button"
                      className={`timeline-row${selectedId === file.id ? " timeline-row--selected" : ""}`}
                      onClick={() => onSelect(file.id)}
                    >
                      <span className="type-badge" data-type={file.file_type}>
                        {file.file_type}
                      </span>
                      <span className="file-path">{file.path}</span>
                    </button>
                  </li>
                ))}
              </ul>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
