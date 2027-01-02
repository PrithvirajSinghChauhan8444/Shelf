import { Layers } from "lucide-react";
import { useMemo, useState } from "react";
import { formatBytes } from "../../../lib/format";
import type {
  CurationInsight,
  DuplicateGroup,
  FileSummary,
  JobRecord,
  WatchedFolder,
} from "../../../types";
import { InsightsTile } from "./InsightsTile";
import { JobsTile } from "./JobsTile";
import { ReviewQueueTile } from "./ReviewQueueTile";
import { StorageOverviewCard } from "./StorageOverviewCard";

interface ManageCurationZoneProps {
  files: FileSummary[];
  folders: WatchedFolder[];
  duplicates: DuplicateGroup[];
  jobs: JobRecord[];
  insights: CurationInsight[];
  onApproveDuplicate: (groupId: string) => void;
  onDismissDuplicate: (groupId: string) => void;
  onOpenSettings: () => void;
}

export function ManageCurationZone({
  files,
  folders,
  duplicates,
  jobs,
  insights,
  onApproveDuplicate,
  onDismissDuplicate,
  onOpenSettings,
}: ManageCurationZoneProps) {
  const [dismissedInsights, setDismissedInsights] = useState<string[]>([]);
  const [resolvedGroups, setResolvedGroups] = useState<string[]>([]);

  const totals = useMemo(() => {
    const byType = { image: 0, video: 0, document: 0, audio: 0, other: 0 };
    let totalBytes = 0;
    let localCount = 0;
    for (const file of files) {
      byType[file.file_type] += file.size_bytes;
      totalBytes += file.size_bytes;
      if (file.privacy !== "cloud_allowed") localCount += 1;
    }
    const reclaimBytes = duplicates
      .filter((group) => !resolvedGroups.includes(group.id))
      .reduce((sum, group) => sum + group.reclaim_bytes, 0);
    return { byType, totalBytes, localCount, reclaimBytes };
  }, [duplicates, files, resolvedGroups]);

  const fileMap = useMemo(() => new Map(files.map((file) => [file.id, file])), [files]);
  const activeInsights = insights.filter((insight) => !dismissedInsights.includes(insight.id));
  const pendingDuplicates = duplicates.filter((group) => !resolvedGroups.includes(group.id));

  const resolveGroup = (groupId: string, callback: (id: string) => void) => {
    setResolvedGroups((prev) => [...prev, groupId]);
    callback(groupId);
  };

  return (
    <section className="manage-curation-zone" aria-labelledby="manage-curation-title">
      <div className="manage-zone-head">
        <span className="manage-zone-title">
          <span className="manage-zone-icon" aria-hidden="true">
            <Layers size={13} />
          </span>
          <h2 id="manage-curation-title">Curation</h2>
          <span className="count-chip">{pendingDuplicates.length}</span>
        </span>
        <span className="manage-zone-meta tabular">
          {formatBytes(totals.reclaimBytes)} reclaimable
        </span>
      </div>

      <div className="manage-curation-grid">
        <StorageOverviewCard
          totals={totals}
          folders={folders}
          fileCount={files.length}
        />
        <InsightsTile
          insights={activeInsights}
          onDismiss={(insightId) => setDismissedInsights((prev) => [...prev, insightId])}
          onOpenSettings={onOpenSettings}
        />
        <ReviewQueueTile
          groups={pendingDuplicates}
          fileMap={fileMap}
          onApprove={(groupId) => resolveGroup(groupId, onApproveDuplicate)}
          onDismiss={(groupId) => resolveGroup(groupId, onDismissDuplicate)}
        />
        <JobsTile jobs={jobs} />
      </div>
    </section>
  );
}
