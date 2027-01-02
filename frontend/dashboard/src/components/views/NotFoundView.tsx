import { Compass, Home, LayoutGrid, Search } from "lucide-react";
import { EmptyState } from "../ui/EmptyState";

interface NotFoundViewProps {
  requestedPath?: string | null;
  title?: string;
  description?: string;
  onGoHome: () => void;
  onGoLibrary: () => void;
  onGoSearch: () => void;
}

/** 404 catch-all page for unknown routes, dead deep links, and missing items. */
export function NotFoundView({
  requestedPath,
  title = "This page isn’t on the shelf",
  description = "The link may be outdated, the file may have been moved or deleted, or the address was mistyped. Your local library is still right where you left it.",
  onGoHome,
  onGoLibrary,
  onGoSearch,
}: NotFoundViewProps) {
  return (
    <div className="view-stack not-found-view">
      <EmptyState
        tone="not-found"
        icon={<Compass size={24} aria-hidden="true" />}
        eyebrow="404 · Not found"
        title={title}
        description={
          <>
            {description}
            {requestedPath && (
              <span className="not-found-path mono">
                {requestedPath}
              </span>
            )}
          </>
        }
        actions={[
          { label: "Back to Chat home", onClick: onGoHome, primary: true, icon: <Home size={13} aria-hidden="true" /> },
          { label: "Browse Library", onClick: onGoLibrary, icon: <LayoutGrid size={13} aria-hidden="true" /> },
          { label: "Search files", onClick: onGoSearch, icon: <Search size={13} aria-hidden="true" /> },
        ]}
      />
    </div>
  );
}
