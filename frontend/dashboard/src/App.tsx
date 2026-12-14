import { useEffect, useState } from "react";
import { fetchStatus } from "./lib/api";
import type { ServiceStatus } from "./types";

export default function App() {
  const [status, setStatus] = useState<ServiceStatus | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    fetchStatus()
      .then((nextStatus) => {
        if (!cancelled) {
          setStatus(nextStatus);
        }
      })
      .catch((reason: unknown) => {
        if (!cancelled) {
          setError(reason instanceof Error ? reason.message : "Unable to reach orchestration API");
        }
      });

    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <main className="app-shell">
      <header className="app-header">
        <div>
          <p className="eyebrow">Local-first library</p>
          <h1>Local Photos</h1>
        </div>
        <span className="status-pill">
          {status ? "API connected" : error ? "API offline" : "Connecting…"}
        </span>
      </header>

      <section className="empty-state">
        <h2>Dashboard scaffold</h2>
        <p>Search, file browser, timeline, and detail views are being wired to the API.</p>
        {status && (
          <p>
            Orchestration phase {status.phase} · {status.status}
          </p>
        )}
        {error && <p role="alert">{error}</p>}
      </section>
    </main>
  );
}
