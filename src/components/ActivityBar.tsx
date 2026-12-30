import {
  Blocks,
  Bug,
  Cpu,
  Files,
  GitBranch,
  Search,
  Settings,
  Sparkles,
} from 'lucide-react';
import type { TranslationKeys } from '../i18n/translations';
import type { ActivityBarPosition, ActivityView } from '../types/ide';

interface ActivityBarProps {
  activeView: ActivityView;
  sidebarOpen: boolean;
  position: ActivityBarPosition;
  gitChangesCount: number;
  problemsCount: number;
  t: Record<TranslationKeys, string>;
  onSelect: (view: ActivityView) => void;
  onOpenSettings: () => void;
}

export function ActivityBar({
  activeView,
  sidebarOpen,
  position,
  gitChangesCount,
  problemsCount,
  t,
  onSelect,
  onOpenSettings,
}: ActivityBarProps) {
  const items: Array<{ id: ActivityView; label: string; icon: typeof Files; badge?: number }> = [
    { id: 'explorer', label: t.explorer, icon: Files },
    { id: 'search', label: t.search, icon: Search },
    { id: 'git', label: t.git, icon: GitBranch, badge: gitChangesCount },
    { id: 'debug', label: t.debug, icon: Bug, badge: problemsCount },
    { id: 'extensions', label: t.extensions, icon: Blocks },
    { id: 'ai', label: t.ai, icon: Sparkles },
    { id: 'runtimes', label: t.runtimes, icon: Cpu },
  ];

  const cls = position === 'bottom' ? 'activity-bar bottom' : `activity-bar side ${position}`;

  return (
    <nav className={cls} aria-label="Activity Bar">
      {items.map((item) => {
        const Icon = item.icon;
        const isActive = sidebarOpen && activeView === item.id;
        return (
          <button
            key={item.id}
            type="button"
            className={`activity-btn ${isActive ? 'active' : ''}`}
            onClick={() => onSelect(item.id)}
            title={item.label}
            aria-label={item.label}
          >
            <Icon size={18} strokeWidth={isActive ? 2.2 : 1.8} />
            {position === 'bottom' && <span className="activity-label">{item.label}</span>}
            {item.badge && item.badge > 0 ? (
              <span className="activity-badge">{item.badge > 99 ? '99+' : item.badge}</span>
            ) : null}
          </button>
        );
      })}
      {position !== 'bottom' && (
        <button
          type="button"
          className="activity-btn"
          style={{ marginTop: 'auto' }}
          onClick={onOpenSettings}
          title={t.settings}
          aria-label={t.settings}
        >
          <Settings size={18} />
        </button>
      )}
    </nav>
  );
}
