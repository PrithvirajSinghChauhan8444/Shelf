import type { FileSummary } from "../types";

interface FileBrowserProps {
  files: FileSummary[];
  loading: boolean;
  error: string | null;
  selectedId: number | null;
  onSelect: (fileId: number) => void;
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function fileName(path: string): string {
  const segments = path.split("/");
  return segments[segments.length - 1] || path;
}

export function FileBrowser({ files, loading, error, selectedId, onSelect }: FileBrowserProps) {
  if (loading) {
    return (
      <section className="panel">
        <p className="muted">Loading library…</p>
      </section>
    );
  }

  if (error) {
    return (
      <section className="panel">
        <p className="error-banner" role="alert">
          {error}
        </p>
      </section>
    );
  }

  if (files.length === 0) {
    return (
      <section className="panel empty-state">
        <h2>No indexed files yet</h2>
        <p className="muted">
          Once the watcher and orchestrator indexing are connected, your photos, documents, audio,
          and video will appear here.
        </p>
      </section>
    );
  }

  return (
    <section className="panel" aria-label="File browser">
      <div className="panel-heading">
        <h2>Library</h2>
        <span className="muted">{files.length} items</span>
      </div>
      <ul className="file-grid">
        {files.map((file) => (
          <li key={file.id}>
            <button
              type="button"
              className={`file-card${selectedId === file.id ? " file-card--selected" : ""}`}
              aria-pressed={selectedId === file.id}
              onClick={() => onSelect(file.id)}
            >
              <span className="file-thumb" data-type={file.file_type} aria-hidden="true">
                {file.thumbnail_url ? (
                  <img src={file.thumbnail_url} alt="" loading="lazy" />
                ) : (
                  file.file_type.slice(0, 1).toUpperCase()
                )}
              </span>
              <span className="file-card-body">
                <span className="file-name" title={file.path}>
                  {fileName(file.path)}
                </span>
                <span className="file-meta">
                  <span className="type-badge" data-type={file.file_type}>
                    {file.file_type}
                  </span>
                  <span className="muted">{formatBytes(file.size_bytes)}</span>
                </span>
              </span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
