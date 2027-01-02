import type {
  CurationInsight,
  DuplicateGroup,
  FileSummary,
  JobRecord,
  TrashRecord,
  WatchedFolder,
} from "../../types";
import { ManageCurationZone } from "./manage/ManageCurationZone";
import { ManageTrashPanel } from "./manage/ManageTrashPanel";

interface ManageViewProps {
  files: FileSummary[];
  folders: WatchedFolder[];
  duplicates: DuplicateGroup[];
  jobs: JobRecord[];
  insights: CurationInsight[];
  trashItems: TrashRecord[];
  onApproveDuplicate: (groupId: string) => void;
  onDismissDuplicate: (groupId: string) => void;
  onOpenSettings: () => void;
  onRestoreTrash: (fileId: number) => void;
  onPurgeTrash: (fileId: number) => void;
}

/**
 * Unified Manage page: curation stays in a neutral bento grid while Trash
 * lives in its own risk-coded recovery rail so the two never share content.
 */
export function ManageView({
  files,
  folders,
  duplicates,
  jobs,
  insights,
  trashItems,
  onApproveDuplicate,
  onDismissDuplicate,
  onOpenSettings,
  onRestoreTrash,
  onPurgeTrash,
}: ManageViewProps) {
  return (
    <div className="manage-view">
      <header className="manage-header">
        <div>
          <h1>Manage</h1>
          <p className="muted">
            Storage, duplicates, pipeline audit, and Trash recovery — each in its own lane.
          </p>
        </div>
      </header>

      <div className="manage-body">
        <ManageCurationZone
          files={files}
          folders={folders}
          duplicates={duplicates}
          jobs={jobs}
          insights={insights}
          onApproveDuplicate={onApproveDuplicate}
          onDismissDuplicate={onDismissDuplicate}
          onOpenSettings={onOpenSettings}
        />
        <ManageTrashPanel
          items={trashItems}
          onRestore={onRestoreTrash}
          onPurge={onPurgeTrash}
        />
      </div>
    </div>
  );
}
