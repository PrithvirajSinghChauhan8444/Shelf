import { X } from "lucide-react";
import { fileName } from "../../../lib/format";
import type { FileSummary } from "../../../types";

const MAX_VISIBLE_CHIPS = 4;

interface SelectedFilesChipsProps {
  files: FileSummary[];
  onRemove: (fileId: number) => void;
}

export function SelectedFilesChips({ files, onRemove }: SelectedFilesChipsProps) {
  if (files.length === 0) return null;

  const visibleFiles = files.slice(0, MAX_VISIBLE_CHIPS);
  const overflowFiles = files.slice(MAX_VISIBLE_CHIPS);

  return (
    <ul className="selected-file-chips" aria-label="Selected files">
      {visibleFiles.map((file) => {
        const name = fileName(file.path);
        return (
          <li key={file.id} className="selected-file-chip">
            <span className="truncate" title={file.path}>
              {name}
            </span>
            <button
              type="button"
              className="selected-file-chip-remove"
              aria-label={`Remove ${name} from selection`}
              onClick={() => onRemove(file.id)}
            >
              <X size={11} aria-hidden="true" />
            </button>
          </li>
        );
      })}
      {overflowFiles.length > 0 && (
        <li
          className="selected-file-chip selected-file-chip--overflow"
          title={overflowFiles.map((file) => fileName(file.path)).join(", ")}
        >
          +{overflowFiles.length} more
        </li>
      )}
    </ul>
  );
}
