import { ArrowLeft, ArrowRight, Check, FolderPlus, ShieldCheck, Sparkles, X } from "lucide-react";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  ALL_MONITORED_TYPES,
  normalizeFolderPath,
  PRESET_FOLDER_PATHS,
  PRIVACY_OPTIONS,
  validateFolderPath,
} from "../../lib/folderMonitoring";
import { SPRING_SMOOTH } from "../../lib/motion";
import { useOverlayLayer } from "../../lib/useOverlayLayer";
import type { FileType, PrivacyScope, WatchedFolder } from "../../types";
import { FieldError } from "../ui/FormErrorSummary";
import { ProgressBar } from "../ui/ProgressBar";
import { SegmentedControl } from "../ui/SegmentedControl";
import { Switch } from "../ui/Switch";
import type { NewWatchedFolderInput } from "./WatchedFoldersSection";

interface OnboardingWizardProps {
  open: boolean;
  existingFolders: WatchedFolder[];
  onAddFolder: (input: NewWatchedFolderInput) => void;
  onApplyScanScope: (fileTypes: FileType[], recursive: boolean) => void;
  onComplete: () => void;
  onSkip: () => void;
}

const STEPS = ["Welcome", "Watched folders", "Scan scope"] as const;

export function OnboardingWizard({
  open,
  existingFolders,
  onAddFolder,
  onApplyScanScope,
  onComplete,
  onSkip,
}: OnboardingWizardProps) {
  const [step, setStep] = useState(0);
  const [draftPath, setDraftPath] = useState("");
  const [privacy, setPrivacy] = useState<PrivacyScope>("local");
  const [recursive, setRecursive] = useState(true);
  const [selectedTypes, setSelectedTypes] = useState<FileType[]>(["image", "video", "document", "audio"]);
  const [pathError, setPathError] = useState<string | null>(null);
  const dialogRef = useRef<HTMLDivElement | null>(null);
  const primaryRef = useRef<HTMLButtonElement | null>(null);

  useOverlayLayer({
    open,
    onEscape: onSkip,
    containerRef: dialogRef,
    initialFocusRef: primaryRef,
  });

  useEffect(() => {
    if (!open) return;
    setStep(0);
    setDraftPath("");
    setPathError(null);
    setPrivacy("local");
    setRecursive(true);
    setSelectedTypes(["image", "video", "document", "audio"]);
  }, [open]);

  const normalizedExisting = new Set(
    existingFolders.map((folder) => normalizeFolderPath(folder.path).toLowerCase()),
  );
  const availablePresets = PRESET_FOLDER_PATHS.filter(
    (preset) => !normalizedExisting.has(preset.toLowerCase()),
  );

  const addDraftFolder = (rawPath = draftPath) => {
    const error = validateFolderPath(rawPath, existingFolders);
    if (error) {
      setPathError(error);
      return false;
    }
    onAddFolder({
      path: normalizeFolderPath(rawPath),
      privacy,
      recursive,
      file_types: selectedTypes,
    });
    setDraftPath("");
    setPathError(null);
    return true;
  };

  const handleAddSubmit = (event: FormEvent) => {
    event.preventDefault();
    addDraftFolder();
  };

  const toggleType = (kind: FileType) => {
    setSelectedTypes((prev) =>
      prev.includes(kind)
        ? prev.length === 1
          ? prev
          : prev.filter((item) => item !== kind)
        : [...prev, kind],
    );
  };

  const finish = () => {
    onApplyScanScope(selectedTypes, recursive);
    onComplete();
  };

  if (!open) return null;

  const progressValue = Math.round(((step + 1) / STEPS.length) * 100);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className="dialog-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16 }}
          onClick={onSkip}
        >
          <motion.div
            ref={dialogRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby="onboarding-wizard-title"
            className="onboarding-dialog"
            initial={{ opacity: 0, scale: 0.96, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97, y: 8 }}
            transition={SPRING_SMOOTH}
            onClick={(event) => event.stopPropagation()}
          >
            <header className="onboarding-head">
              <div>
                <span className="label-sm">
                  Step {step + 1} of {STEPS.length} · {STEPS[step]}
                </span>
                <h2 id="onboarding-wizard-title">
                  {step === 0 && "Welcome to Shelf"}
                  {step === 1 && "Choose what Shelf should watch"}
                  {step === 2 && "Set your scan scope"}
                </h2>
              </div>
              <button
                type="button"
                className="btn btn--icon-sm btn--ghost pressable"
                aria-label="Skip setup"
                onClick={onSkip}
              >
                <X size={15} />
              </button>
            </header>

            <ProgressBar value={progressValue} ariaLabel="Onboarding progress" compact />

            <div className="onboarding-body shelf-scroll">
              {step === 0 && (
                <div className="onboarding-welcome">
                  <p>
                    Shelf is a local-first library that watches the folders you choose, indexes metadata
                    and thumbnails on your machine, and adds optional AI search and curation when you
                    want it.
                  </p>
                  <ul className="onboarding-values">
                    <li>
                      <ShieldCheck size={15} aria-hidden="true" />
                      <span>
                        <strong>Private by default.</strong> Files stay local unless you explicitly opt
                        a folder into cloud AI.
                      </span>
                    </li>
                    <li>
                      <FolderPlus size={15} aria-hidden="true" />
                      <span>
                        <strong>Only watched folders.</strong> Shelf never scans anything you didn’t add.
                      </span>
                    </li>
                    <li>
                      <Sparkles size={15} aria-hidden="true" />
                      <span>
                        <strong>Fast local search.</strong> BLAKE3 deduplication, thumbnails, and hybrid
                        search across photos, documents, audio, and video.
                      </span>
                    </li>
                  </ul>
                </div>
              )}

              {step === 1 && (
                <div className="onboarding-step">
                  <p className="muted onboarding-hint">
                    Pick one or more folders. Browsers hide full local paths, so paste or confirm the
                    path below — nothing is uploaded.
                  </p>

                  <form className="onboarding-folder-form" onSubmit={handleAddSubmit}>
                    <label className="folder-path-field" htmlFor="wizard-folder-path">
                      <span className="label-sm">Folder path</span>
                      <div className="folder-path-input-row">
                        <input
                          id="wizard-folder-path"
                          type="text"
                          className="mono"
                          value={draftPath}
                          onChange={(event) => {
                            setDraftPath(event.target.value);
                            if (pathError) setPathError(null);
                          }}
                          placeholder="~/Pictures or /media/archive"
                          autoComplete="off"
                          aria-invalid={Boolean(pathError)}
                          aria-describedby={pathError ? "wizard-folder-path-error" : undefined}
                        />
                        <button type="submit" className="btn btn--sm btn--primary pressable">
                          <FolderPlus size={13} aria-hidden="true" />
                          Add folder
                        </button>
                      </div>
                      <FieldError id="wizard-folder-path-error" message={pathError} />
                    </label>

                    {availablePresets.length > 0 && (
                      <div className="folder-preset-row">
                        <span className="label-sm">Quick add:</span>
                        {availablePresets.map((preset) => (
                          <button
                            key={preset}
                            type="button"
                            className="pattern-chip pattern-chip--preset pressable"
                            onClick={() => {
                              setDraftPath(preset);
                              setPathError(null);
                            }}
                          >
                            <span className="mono">{preset}</span>
                          </button>
                        ))}
                      </div>
                    )}

                    <div className="onboarding-folder-options">
                      <div className="folder-option-block">
                        <span className="label-sm">AI privacy boundary</span>
                        <SegmentedControl
                          id="wizard-privacy"
                          ariaLabel="AI privacy boundary"
                          value={privacy}
                          onChange={setPrivacy}
                          options={PRIVACY_OPTIONS}
                        />
                      </div>
                      <div className="folder-option-block folder-option-block--inline">
                        <div>
                          <span className="label-sm" style={{ display: "block", color: "var(--ink-primary)" }}>
                            Include subfolders
                          </span>
                          <span className="muted" style={{ fontSize: "0.72rem" }}>
                            Watch nested directories recursively
                          </span>
                        </div>
                        <Switch
                          checked={recursive}
                          onChange={setRecursive}
                          ariaLabel="Include subfolders"
                        />
                      </div>
                    </div>
                  </form>

                  <div className="onboarding-folder-list" aria-live="polite">
                    <span className="label-sm">Watch list ({existingFolders.length})</span>
                    {existingFolders.length === 0 ? (
                      <p className="muted" style={{ fontSize: "0.78rem" }}>
                        No folders added yet. Add one above or continue and add folders later from
                        Settings.
                      </p>
                    ) : (
                      <ul>
                        {existingFolders.map((folder) => (
                          <li key={folder.id}>
                            <span className="truncate">
                              <strong>{folder.name}</strong>
                              <span className="mono muted"> {folder.path}</span>
                            </span>
                            <span className="signal-pill">{folder.privacy === "local" ? "Local only" : folder.privacy === "cloud_allowed" ? "Cloud opt-in" : "Excluded"}</span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                </div>
              )}

              {step === 2 && (
                <div className="onboarding-step">
                  <p className="muted onboarding-hint">
                    Choose which file types Shelf indexes in your watched folders. You can fine-tune
                    this per folder later in Settings.
                  </p>
                  <div className="type-filter-row" role="group" aria-label="Scan scope file types">
                    {ALL_MONITORED_TYPES.map((item) => {
                      const active = selectedTypes.includes(item.value);
                      return (
                        <button
                          key={item.value}
                          type="button"
                          aria-pressed={active}
                          className={`type-filter-pill pressable${active ? " type-filter-pill--active" : ""}`}
                          onClick={() => toggleType(item.value)}
                        >
                          {item.label}
                        </button>
                      );
                    })}
                  </div>
                  <div className="setting-row onboarding-scope-row">
                    <div>
                      <h3 style={{ fontSize: "0.84375rem" }}>Include nested subfolders</h3>
                      <p className="muted" style={{ fontSize: "0.78rem" }}>
                        Apply recursively to watched folders unless overridden per folder.
                      </p>
                    </div>
                    <Switch
                      checked={recursive}
                      onChange={setRecursive}
                      ariaLabel="Include nested subfolders"
                    />
                  </div>
                  <div className="insight-strip onboarding-summary">
                    <span>
                      Watching <strong>{existingFolders.length}</strong>{" "}
                      {existingFolders.length === 1 ? "folder" : "folders"} ·{" "}
                      <strong>{selectedTypes.length}</strong> file{" "}
                      {selectedTypes.length === 1 ? "type" : "types"} ·{" "}
                      {recursive ? "recursive" : "top-level only"}
                    </span>
                  </div>
                </div>
              )}
            </div>

            <footer className="onboarding-footer">
              <button type="button" className="btn btn--sm btn--ghost pressable" onClick={onSkip}>
                Skip for now
              </button>
              <div className="toolbar-cluster">
                {step > 0 && (
                  <button
                    type="button"
                    className="btn btn--sm pressable"
                    onClick={() => setStep((prev) => Math.max(0, prev - 1))}
                  >
                    <ArrowLeft size={13} aria-hidden="true" />
                    Back
                  </button>
                )}
                {step < STEPS.length - 1 ? (
                  <button
                    ref={primaryRef}
                    type="button"
                    className="btn btn--sm btn--primary pressable"
                    onClick={() => setStep((prev) => Math.min(STEPS.length - 1, prev + 1))}
                  >
                    {step === 0 ? "Get started" : existingFolders.length > 0 ? "Continue" : "Add later"}
                    <ArrowRight size={13} aria-hidden="true" />
                  </button>
                ) : (
                  <button
                    ref={primaryRef}
                    type="button"
                    className="btn btn--sm btn--primary pressable"
                    onClick={finish}
                  >
                    <Check size={13} aria-hidden="true" />
                    Finish setup
                  </button>
                )}
              </div>
            </footer>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

