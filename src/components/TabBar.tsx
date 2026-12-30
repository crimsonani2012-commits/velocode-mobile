import { ChevronRight, X } from 'lucide-react';
import { getLanguageBadge } from '../data/templates';
import type { IDEFile } from '../types/ide';

interface TabBarProps {
  openFiles: IDEFile[];
  activeFilePath: string | null;
  dirtyPaths: Set<string>;
  showBreadcrumbs: boolean;
  onSelect: (path: string) => void;
  onClose: (path: string) => void;
}

export function TabBar({
  openFiles,
  activeFilePath,
  dirtyPaths,
  showBreadcrumbs,
  onSelect,
  onClose,
}: TabBarProps) {
  if (openFiles.length === 0) return null;
  const activeFile = openFiles.find((f) => f.path === activeFilePath);
  const parts = activeFile ? activeFile.path.split('/') : [];

  return (
    <>
      <div className="tab-bar" role="tablist">
        {openFiles.map((file) => {
          const isActive = file.path === activeFilePath;
          const isDirty = dirtyPaths.has(file.path);
          const badge = getLanguageBadge(file.language);
          return (
            <div
              key={file.path}
              role="tab"
              aria-selected={isActive}
              className={`editor-tab ${isActive ? 'active' : ''}`}
              onClick={() => onSelect(file.path)}
            >
              <span className="lang-badge" style={{ background: badge.color }}>
                {badge.label}
              </span>
              <span className="tab-title">{file.name}</span>
              {isDirty && <span className="tab-dirty" />}
              <button
                type="button"
                className="tab-close"
                aria-label={`Close ${file.name}`}
                onClick={(e) => {
                  e.stopPropagation();
                  onClose(file.path);
                }}
              >
                <X size={12} />
              </button>
            </div>
          );
        })}
      </div>
      {showBreadcrumbs && activeFile && (
        <div className="breadcrumbs">
          <div className="breadcrumb-path">
            {parts.map((part, idx) => (
              <span key={`${part}-${idx}`} style={{ display: 'inline-flex', alignItems: 'center', gap: 3 }}>
                {idx > 0 && <ChevronRight size={11} style={{ opacity: 0.55 }} />}
                <span style={{ color: idx === parts.length - 1 ? 'var(--fg)' : 'var(--fg-muted)' }}>
                  {part}
                </span>
              </span>
            ))}
          </div>
          <span style={{ fontSize: 10, opacity: 0.7 }}>{activeFile.language.toUpperCase()}</span>
        </div>
      )}
    </>
  );
}
