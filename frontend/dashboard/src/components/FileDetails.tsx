import type { FileDetails as FileDetailsModel, FileSummary } from "../types";

interface FileDetailsProps {
  summary: FileSummary | null;
  file: FileDetailsModel | null;
  loading: boolean;
  error: string | null;
  actionNotice: string | null;
  regenerating: boolean;
  onRegenerateThumbnail: () => void;
}

export function FileDetails({
  summary,
  file,
  loading,
  error,
  actionNotice,
  regenerating,
  onRegenerateThumbnail,
}: FileDetailsProps) {
  if (!summary && !file) {
    return (
      <aside className="panel details-panel" aria-label="File details">
        <h2>Details</h2>
        <p className="muted">Select a file to inspect its metadata, tags, and preview.</p>
      </aside>
    );
  }

  const metadataEntries = file ? Object.entries(file.metadata) : [];

  return (
    <aside className="panel details-panel" aria-label="File details">
      <div className="panel-heading">
        <h2>Details</h2>
        {file && (
          <span className="type-badge" data-type={file.file_type}>
            {file.file_type}
          </span>
        )}
      </div>

      <p className="file-path file-path--wrap">{summary?.path ?? file?.path}</p>

      {loading && <p className="muted">Loading full details…</p>}
      {error && (
        <p className="error-banner" role="alert">
          {error}
        </p>
      )}

      {!file && summary && (
        <dl className="meta-list">
          <div>
            <dt>Size</dt>
            <dd>{summary.size_bytes} bytes</dd>
          </div>
          <div>
            <dt>Type</dt>
            <dd>{summary.file_type}</dd>
          </div>
          <div>
            <dt>Content hash</dt>
            <dd className="mono">{summary.content_hash}</dd>
          </div>
        </dl>
      )}

      {file && (
        <>
          <dl className="meta-list">
            <div>
              <dt>Status</dt>
              <dd>{file.status}</dd>
            </div>
            <div>
              <dt>Size</dt>
              <dd>{file.size_bytes} bytes</dd>
            </div>
            <div>
              <dt>Favorite</dt>
              <dd>{file.favorite ? "Yes" : "No"}</dd>
            </div>
            {metadataEntries.map(([key, value]) => (
              <div key={key}>
                <dt>{key}</dt>
                <dd>{String(value ?? "—")}</dd>
              </div>
            ))}
          </dl>

          <div className="tag-list" aria-label="Tags">
            {file.tags.length === 0 ? (
              <span className="muted">No tags yet</span>
            ) : (
              file.tags.map((tag) => (
                <span key={tag} className="tag">
                  {tag}
                </span>
              ))
            )}
          </div>
        </>
      )}

      {summary && (
        <button
          type="button"
          className="button button--ghost button--full"
          onClick={onRegenerateThumbnail}
          disabled={regenerating}
        >
          {regenerating ? "Requesting…" : "Regenerate thumbnail"}
        </button>
      )}

      {actionNotice && <p className="muted">{actionNotice}</p>}
    </aside>
  );
}
