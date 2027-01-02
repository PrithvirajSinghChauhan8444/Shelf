import { Check, Cloud, Cpu, Download, Server, ShieldCheck } from "lucide-react";
import { useState } from "react";
import type {
  DataSourceMode,
  HomeBackdropScene,
  MonitoringConfig,
  ProcessingEngine,
  ServiceStatus,
  ThemePreference,
  WatchedFolder,
} from "../../types";
import { PREFERENCE_KEYS } from "../../lib/preferences";
import { AsciiShelfBackdrop } from "../chat/AsciiShelfBackdrop";
import { HOME_BACKDROP_SCENES } from "../chat/asciiScenes/asciiSceneTypes";
import { MonitoringRulesCard } from "../settings/MonitoringRulesCard";
import { OnboardingChecklist, type SetupProgress } from "../settings/OnboardingChecklist";
import {
  WatchedFoldersSection,
  type NewWatchedFolderInput,
} from "../settings/WatchedFoldersSection";
import { DismissibleCallout } from "../ui/DismissibleCallout";
import { SaveStateIndicator, type SaveState } from "../ui/SaveStateIndicator";
import { Switch } from "../ui/Switch";
import { ThemeToggle } from "../ui/ThemeToggle";

interface SettingsViewProps {
  themePref: ThemePreference;
  onThemeChange: (pref: ThemePreference) => void;
  backdropScene: HomeBackdropScene;
  onBackdropSceneChange: (scene: HomeBackdropScene) => void;
  engine: ProcessingEngine;
  onEngineChange: (engine: ProcessingEngine) => void;
  dataSource: DataSourceMode;
  folders: WatchedFolder[];
  monitoringConfig: MonitoringConfig;
  onAddFolder: (input: NewWatchedFolderInput) => void;
  onUpdateFolder: (folderId: string, patch: Partial<WatchedFolder>) => void;
  onRemoveFolder: (folderId: string) => void;
  onRescanFolder: (folderId: string) => void;
  onRescanAll: () => void;
  onUpdateMonitoringConfig: (patch: Partial<MonitoringConfig>) => void;
  status: ServiceStatus | null;
  onExportManifest: () => void;
  onOpenWizard: () => void;
  onTrySearch: () => void;
  saveState: SaveState;
  checklistProgress: SetupProgress;
}

const ENGINES: Array<{
  id: ProcessingEngine;
  title: string;
  desc: string;
  badge: string;
  tone: string;
  icon: typeof Cpu;
}> = [
  {
    id: "local_llm",
    title: "Local LLM",
    desc: "Run embeddings and Q&A on your own GPU/CPU model. Nothing leaves your PC.",
    badge: "On-device",
    tone: "signal-pill signal-pill--safe",
    icon: ShieldCheck,
  },
  {
    id: "cloud_api",
    title: "Cloud API",
    desc: "Use your configured API key only for folders explicitly opted into cloud AI.",
    badge: "Opt-in cloud",
    tone: "signal-pill signal-pill--review",
    icon: Cloud,
  },
  {
    id: "cpu_only",
    title: "Pure CPU",
    desc: "Deterministic metadata, FTS5 text search, and BLAKE3 hashing without LLM inference.",
    badge: "Zero LLM",
    tone: "signal-pill",
    icon: Cpu,
  },
];

export function SettingsView({
  themePref,
  onThemeChange,
  backdropScene,
  onBackdropSceneChange,
  engine,
  onEngineChange,
  dataSource,
  folders,
  monitoringConfig,
  onAddFolder,
  onUpdateFolder,
  onRemoveFolder,
  onRescanFolder,
  onRescanAll,
  onUpdateMonitoringConfig,
  status,
  onExportManifest,
  onOpenWizard,
  onTrySearch,
  saveState,
  checklistProgress,
}: SettingsViewProps) {
  const [voiceAnswers, setVoiceAnswers] = useState(false);

  const scrollToAppearance = () => {
    const target = document.getElementById("appearance-section");
    target?.scrollIntoView({ behavior: "smooth", block: "start" });
    const themeControl = target?.querySelector<HTMLElement>("[role='tablist'] button, button");
    themeControl?.focus();
  };

  return (
    <div className="view-stack">
      <div className="section-head">
        <div>
          <h1>Settings</h1>
          <p className="muted" style={{ fontSize: "0.84375rem" }}>
            Watched folders, watcher exclusions, AI processing engine, appearance, and service diagnostics.
          </p>
        </div>
        <SaveStateIndicator state={saveState} savedLabel="Settings saved" />
      </div>

      <DismissibleCallout
        storageKey={PREFERENCE_KEYS.whatsNewDismissed}
        tone="whats-new"
        title="What’s new in this build"
      >
        Library now loads with layout-shaped skeletons, remembers grid/list + density in the URL and
        locally, paginates with explicit “Load more”, and keeps cached files available offline.
        Press <kbd className="kbd">?</kbd> anywhere for the keyboard shortcut sheet.
      </DismissibleCallout>

      <OnboardingChecklist
        folders={folders}
        progress={checklistProgress}
        onAddFolder={onOpenWizard}
        onRescanAll={onRescanAll}
        onTrySearch={onTrySearch}
        onOpenAppearance={scrollToAppearance}
        onOpenWizard={onOpenWizard}
      />

      {/* Watched Folders & Per-Folder Monitoring Controls */}
      <WatchedFoldersSection
        folders={folders}
        dataSource={dataSource}
        onAddFolder={onAddFolder}
        onUpdateFolder={onUpdateFolder}
        onRemoveFolder={onRemoveFolder}
        onRescanFolder={onRescanFolder}
        onRescanAll={onRescanAll}
      />

      {/* Global Watcher Rules & Exclusions */}
      <MonitoringRulesCard
        config={monitoringConfig}
        onChange={onUpdateMonitoringConfig}
      />

      {/* Processing Engine (FeatureList User Specified Processing) */}
      <section className="surface-card">
        <div className="section-head">
          <div>
            <h2>AI Processing Engine</h2>
            <p className="muted" style={{ fontSize: "0.8125rem" }}>
              Shelf is not locked to one backend. Switch freely between local models, cloud API, or pure CPU.
            </p>
          </div>
        </div>
        <div className="engine-grid">
          {ENGINES.map((item) => {
            const Icon = item.icon;
            const active = engine === item.id;
            return (
              <button
                key={item.id}
                type="button"
                className={`engine-card pressable-tile${active ? " engine-card--active" : ""}`}
                onClick={() => onEngineChange(item.id)}
              >
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
                  <Icon size={16} aria-hidden="true" />
                  <span className={item.tone}>{item.badge}</span>
                </div>
                <h3 style={{ marginTop: 4 }}>{item.title}</h3>
                <p className="muted" style={{ fontSize: "0.78rem", lineHeight: 1.45 }}>
                  {item.desc}
                </p>
              </button>
            );
          })}
        </div>
      </section>

      {/* Home Backdrop Animation Picker (live ASCII scene previews) */}
      <section className="surface-card">
        <div className="section-head">
          <div>
            <h2>Home Backdrop Animation</h2>
            <p className="muted" style={{ fontSize: "0.8125rem" }}>
              Choose the living ASCII scene displayed behind the Chat homepage. Respects reduced motion automatically.
            </p>
          </div>
          <span className="count-chip">{HOME_BACKDROP_SCENES.length} scenes</span>
        </div>
        <div className="scene-picker-grid" role="radiogroup" aria-label="Home backdrop animation">
          {HOME_BACKDROP_SCENES.map((item) => {
            const active = backdropScene === item.id;
            return (
              <button
                key={item.id}
                type="button"
                role="radio"
                aria-checked={active}
                className={`scene-card pressable-tile${active ? " scene-card--active" : ""}`}
                onClick={() => onBackdropSceneChange(item.id)}
              >
                <div className="scene-card-preview">
                  {item.id === "none" ? (
                    <span className="scene-card-off muted">Quiet canvas</span>
                  ) : (
                    <AsciiShelfBackdrop visible scene={item.id} compact />
                  )}
                  {active && (
                    <span className="scene-card-check" style={{ background: item.accent }} aria-hidden="true">
                      <Check size={12} strokeWidth={2.5} />
                    </span>
                  )}
                </div>
                <div className="scene-card-body">
                  <div className="scene-card-title-row">
                    <span className="scene-card-dot" style={{ background: item.accent }} aria-hidden="true" />
                    <span className="scene-card-title">{item.title}</span>
                  </div>
                  <p className="muted scene-card-desc">{item.desc}</p>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      <div className="settings-grid">
        {/* Appearance & Theme */}
        <section className="surface-card" id="appearance-section">
          <h2>Appearance & Theme</h2>
          <div className="setting-row">
            <div>
              <h3 style={{ fontSize: "0.84375rem" }}>Color theme</h3>
              <p className="muted" style={{ fontSize: "0.78rem" }}>
                Neutral obsidian (dark) or Daylight Glass porcelain (light).
              </p>
            </div>
            <ThemeToggle id="settings-theme" value={themePref} onChange={onThemeChange} />
          </div>
          <div className="setting-row">
            <div>
              <h3 style={{ fontSize: "0.84375rem" }}>Spoken answers (TTS)</h3>
              <p className="muted" style={{ fontSize: "0.78rem" }}>
                Enable audio playback for voice queries via <code className="mono">/v1/voice/synthesize</code>.
              </p>
            </div>
            <Switch
              checked={voiceAnswers}
              onChange={setVoiceAnswers}
              ariaLabel="Enable spoken answers"
            />
          </div>
        </section>

        {/* Data Export & Diagnostics */}
        <section className="surface-card">
          <div className="section-head">
            <h2>Services & Export</h2>
            <span className="signal-pill signal-pill--safe">
              <Server size={12} aria-hidden="true" />
              REST / JSON
            </span>
          </div>
          <div className="setting-row">
            <div>
              <h3 style={{ fontSize: "0.84375rem" }}>Orchestration API</h3>
              <p className="mono muted">/api/v1/status · Go (:7100)</p>
            </div>
            <span className={`signal-pill${status ? " signal-pill--safe" : " signal-pill--review"}`}>
              {status ? `Phase ${status.phase} · ${status.status}` : "Standby"}
            </span>
          </div>
          <div className="setting-row">
            <div>
              <h3 style={{ fontSize: "0.84375rem" }}>Retrieval & AI Service</h3>
              <p className="mono muted">Python (:7200) · LanceDB + FTS5</p>
            </div>
            <span className="signal-pill">Scaffold</span>
          </div>
          <div className="setting-row">
            <div>
              <h3 style={{ fontSize: "0.84375rem" }}>No lock-in export</h3>
              <p className="muted" style={{ fontSize: "0.78rem" }}>
                Download your library metadata, tags, and smart links as portable JSON.
              </p>
            </div>
            <button type="button" className="btn btn--sm pressable" onClick={onExportManifest}>
              <Download size={13} aria-hidden="true" />
              Export JSON
            </button>
          </div>
        </section>
      </div>
    </div>
  );
}
