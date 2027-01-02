import { Plus, SlidersHorizontal, X } from "lucide-react";
import { useState } from "react";
import {
  DEBOUNCE_OPTIONS,
  DELETION_TTL_OPTIONS,
  PRESET_IGNORE_PATTERNS,
} from "../../lib/folderMonitoring";
import type { MonitoringConfig } from "../../types";
import { Dropdown } from "../ui/Dropdown";
import { FieldError, FormErrorSummary } from "../ui/FormErrorSummary";
import { Switch } from "../ui/Switch";

interface MonitoringRulesCardProps {
  config: MonitoringConfig;
  onChange: (patch: Partial<MonitoringConfig>) => void;
}

export function MonitoringRulesCard({ config, onChange }: MonitoringRulesCardProps) {
  const [patternDraft, setPatternDraft] = useState("");
  const [patternError, setPatternError] = useState<string | null>(null);

  const validatePattern = (raw: string): string | null => {
    const clean = raw.trim();
    if (!clean) return "Enter a glob pattern to ignore (for example *.log or build/).";
    if (/\s/.test(clean)) return "Ignore patterns cannot contain spaces.";
    if (clean.startsWith("/")) return "Use a relative glob, not an absolute path.";
    if (config.global_ignore_patterns.includes(clean)) return "That pattern is already in the global ignore list.";
    return null;
  };

  const addPattern = (raw: string) => {
    const clean = raw.trim();
    if (!clean || config.global_ignore_patterns.includes(clean)) return;
    onChange({
      global_ignore_patterns: [...config.global_ignore_patterns, clean],
    });
  };

  const handleSubmitPattern = () => {
    const error = validatePattern(patternDraft);
    if (error) {
      setPatternError(error);
      return;
    }
    addPattern(patternDraft);
    setPatternDraft("");
    setPatternError(null);
  };

  const removePattern = (pattern: string) => {
    onChange({
      global_ignore_patterns: config.global_ignore_patterns.filter((item) => item !== pattern),
    });
  };

  const quickPatterns = PRESET_IGNORE_PATTERNS.filter(
    (item) => !config.global_ignore_patterns.includes(item),
  );

  return (
    <section className="surface-card" aria-labelledby="watcher-rules-heading">
      <div className="section-head">
        <div>
          <h2 id="watcher-rules-heading">Watcher Rules & Exclusions</h2>
          <p className="muted" style={{ fontSize: "0.8125rem" }}>
            Global defaults applied to every monitored folder (mirrors Rust <code className="mono">WatcherConfig</code>).
          </p>
        </div>
        <SlidersHorizontal size={16} style={{ color: "var(--ink-muted)" }} aria-hidden="true" />
      </div>

      {patternError && (
        <FormErrorSummary
          title="Ignore pattern needs attention"
          errors={[
            {
              fieldId: "global-ignore-pattern-input",
              label: "Global ignore pattern",
              message: patternError,
            },
          ]}
        />
      )}

      <div className="settings-grid">
        {/* Timing & Behavior */}
        <div>
          <div className="setting-row">
            <div>
              <h3 style={{ fontSize: "0.84375rem" }}>Event debounce window</h3>
              <p className="muted" style={{ fontSize: "0.78rem" }}>
                Group rapid file writes into a single watcher report.
              </p>
            </div>
            <Dropdown
              ariaLabel="Event debounce window"
              value={String(config.debounce_ms)}
              options={DEBOUNCE_OPTIONS}
              onChange={(next) => onChange({ debounce_ms: Number(next) })}
              pill
            />
          </div>

          <div className="setting-row">
            <div>
              <h3 style={{ fontSize: "0.84375rem" }}>Pending deletion grace period</h3>
              <p className="muted" style={{ fontSize: "0.78rem" }}>
                Wait before marking disappeared files deleted (handles atomic saves and moves).
              </p>
            </div>
            <Dropdown
              ariaLabel="Pending deletion grace period"
              value={String(config.pending_deletion_ttl_s)}
              options={DELETION_TTL_OPTIONS}
              onChange={(next) => onChange({ pending_deletion_ttl_s: Number(next) })}
              pill
            />
          </div>

          <div className="setting-row">
            <div>
              <h3 style={{ fontSize: "0.84375rem" }}>Ignore hidden files & dotfiles</h3>
              <p className="muted" style={{ fontSize: "0.78rem" }}>
                Skip files and directories starting with <code className="mono">.</code>
              </p>
            </div>
            <Switch
              checked={config.ignore_hidden}
              onChange={(ignore_hidden) => onChange({ ignore_hidden })}
              ariaLabel="Ignore hidden files and dotfiles"
            />
          </div>

          <div className="setting-row">
            <div>
              <h3 style={{ fontSize: "0.84375rem" }}>Follow symbolic links</h3>
              <p className="muted" style={{ fontSize: "0.78rem" }}>
                Traverse symlinked directories (keep off to avoid loops).
              </p>
            </div>
            <Switch
              checked={config.follow_symlinks}
              onChange={(follow_symlinks) => onChange({ follow_symlinks })}
              ariaLabel="Follow symbolic links"
            />
          </div>

          <div className="setting-row">
            <div>
              <h3 style={{ fontSize: "0.84375rem" }}>Auto-index new files</h3>
              <p className="muted" style={{ fontSize: "0.78rem" }}>
                Extract metadata and thumbnails automatically on watcher events.
              </p>
            </div>
            <Switch
              checked={config.auto_index_new}
              onChange={(auto_index_new) => onChange({ auto_index_new })}
              ariaLabel="Auto-index new files"
            />
          </div>

          <div className="setting-row">
            <div>
              <h3 style={{ fontSize: "0.84375rem" }}>Automatic duplicate scans</h3>
              <p className="muted" style={{ fontSize: "0.78rem" }}>
                Compare BLAKE3 hashes on new and modified files inside watched roots.
              </p>
            </div>
            <Switch
              checked={config.auto_duplicates}
              onChange={(auto_duplicates) => onChange({ auto_duplicates })}
              ariaLabel="Automatic duplicate scans"
            />
          </div>
        </div>

        {/* Global Ignore Patterns */}
        <div className="global-patterns-col">
          <div>
            <h3 style={{ fontSize: "0.84375rem" }}>Global ignore patterns</h3>
            <p className="muted" style={{ fontSize: "0.78rem", marginTop: 2 }}>
              Skipped across every watched folder before hashing or AI indexing.
            </p>
          </div>

          <div className="pattern-chip-list">
            {config.global_ignore_patterns.length === 0 ? (
              <span className="muted" style={{ fontSize: "0.76rem" }}>
                No global ignore patterns configured.
              </span>
            ) : (
              config.global_ignore_patterns.map((pattern) => (
                <span key={pattern} className="pattern-chip">
                  <span className="mono">{pattern}</span>
                  <button
                    type="button"
                    className="pattern-chip-remove"
                    aria-label={`Remove global pattern ${pattern}`}
                    onClick={() => removePattern(pattern)}
                  >
                    <X size={11} aria-hidden="true" />
                  </button>
                </span>
              ))
            )}
          </div>

          <div className="pattern-input-row">
            <input
              id="global-ignore-pattern-input"
              type="text"
              className="mono"
              value={patternDraft}
              onChange={(event) => {
                setPatternDraft(event.target.value);
                if (patternError) setPatternError(null);
              }}
              onKeyDown={(event) => {
                if (event.key === "Enter") {
                  event.preventDefault();
                  handleSubmitPattern();
                }
              }}
              placeholder="Add glob (e.g. *.log, build/, .venv)"
              aria-label="Add global ignore pattern"
              aria-invalid={Boolean(patternError)}
              aria-describedby={patternError ? "global-ignore-pattern-error" : undefined}
            />
            <button
              type="button"
              className="btn btn--sm pressable"
              onClick={handleSubmitPattern}
            >
              <Plus size={13} aria-hidden="true" />
              Add
            </button>
          </div>

          <FieldError id="global-ignore-pattern-error" message={patternError} />

          {quickPatterns.length > 0 && (
            <div className="folder-preset-row">
              <span className="label-sm">Presets:</span>
              {quickPatterns.slice(0, 6).map((preset) => (
                <button
                  key={preset}
                  type="button"
                  className="pattern-chip pattern-chip--preset pressable"
                  onClick={() => addPattern(preset)}
                >
                  <Plus size={11} aria-hidden="true" />
                  <span className="mono">{preset}</span>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
