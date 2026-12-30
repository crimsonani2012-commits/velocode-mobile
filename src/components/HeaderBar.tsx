import {
  Command,
  Menu,
  PanelBottom,
  Play,
  Settings,
  Sparkles,
  Wand2,
} from 'lucide-react';
import type { TranslationKeys } from '../i18n/translations';

interface HeaderBarProps {
  projectName: string;
  branch: string;
  panelOpen: boolean;
  canRun: boolean;
  t: Record<TranslationKeys, string>;
  onToggleSidebar: () => void;
  onOpenPalette: () => void;
  onRun: () => void;
  onFormat: () => void;
  onOpenAI: () => void;
  onTogglePanel: () => void;
  onOpenSettings: () => void;
}

export function HeaderBar({
  projectName,
  branch,
  panelOpen,
  canRun,
  t,
  onToggleSidebar,
  onOpenPalette,
  onRun,
  onFormat,
  onOpenAI,
  onTogglePanel,
  onOpenSettings,
}: HeaderBarProps) {
  return (
    <header className="ide-header">
      <div className="header-group">
        <button
          type="button"
          className="icon-btn"
          onClick={onToggleSidebar}
          aria-label={t.explorer}
          title={t.explorer}
        >
          <Menu size={18} />
        </button>
        <div className="brand-mark">
          <img src="./icon.png" alt="VeloCode" className="brand-logo" />
        </div>
        <button
          type="button"
          className="project-pill"
          onClick={onOpenPalette}
          title={`${t.commandPalette} (${projectName} / ${branch})`}
        >
          <Command size={12} style={{ opacity: 0.75, flexShrink: 0 }} />
          <span className="project-pill-text">{projectName}</span>
        </button>
      </div>

      <div className="header-group">
        {canRun && (
          <button
            type="button"
            className="run-btn"
            onClick={onRun}
            title={t.run}
          >
            <Play size={12} fill="currentColor" />
            <span>{t.run}</span>
          </button>
        )}
        <button
          type="button"
          className="icon-btn"
          onClick={onFormat}
          title={t.format}
          aria-label={t.format}
        >
          <Wand2 size={16} />
        </button>
        <button
          type="button"
          className="icon-btn"
          onClick={onOpenAI}
          title={t.ai}
          aria-label={t.ai}
        >
          <Sparkles size={16} />
        </button>
        <button
          type="button"
          className={`icon-btn ${panelOpen ? 'active' : ''}`}
          onClick={onTogglePanel}
          title={t.terminal}
          aria-label={t.terminal}
        >
          <PanelBottom size={16} />
        </button>
        <button
          type="button"
          className="icon-btn"
          onClick={onOpenSettings}
          title={t.settings}
          aria-label={t.settings}
        >
          <Settings size={16} />
        </button>
      </div>
    </header>
  );
}
