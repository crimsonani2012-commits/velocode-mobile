import { Command, FileCode2, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import type { TranslationKeys } from '../i18n/translations';
import type { IDEFile } from '../types/ide';

export interface PaletteCommand {
  id: string;
  label: string;
  hint?: string;
  action: () => void;
}

interface CommandPaletteProps {
  open: boolean;
  files: IDEFile[];
  commands: PaletteCommand[];
  t: Record<TranslationKeys, string>;
  onClose: () => void;
  onOpenFile: (path: string) => void;
}

export function CommandPalette({
  open,
  files,
  commands,
  t,
  onClose,
  onOpenFile,
}: CommandPaletteProps) {
  const [query, setQuery] = useState('');

  const items = useMemo(() => {
    const q = query.trim().toLowerCase();
    const cmdMatches = commands
      .filter((c) => !q || c.label.toLowerCase().includes(q) || (c.hint ?? '').toLowerCase().includes(q))
      .map((c) => ({ kind: 'cmd' as const, id: c.id, label: c.label, hint: c.hint, run: c.action }));

    const fileMatches = files
      .filter((f) => !q || f.path.toLowerCase().includes(q) || f.name.toLowerCase().includes(q))
      .map((f) => ({
        kind: 'file' as const,
        id: `file:${f.path}`,
        label: f.path,
        hint: f.language.toUpperCase(),
        run: () => onOpenFile(f.path),
      }));

    if (q.startsWith('>')) {
      const inner = q.slice(1).trim();
      return commands
        .filter((c) => !inner || c.label.toLowerCase().includes(inner))
        .map((c) => ({ kind: 'cmd' as const, id: c.id, label: c.label, hint: c.hint, run: c.action }));
    }

    return [...cmdMatches.slice(0, 12), ...fileMatches.slice(0, 12)];
  }, [query, commands, files, onOpenFile]);

  if (!open) return null;

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-card top-aligned" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header" style={{ gap: 8 }}>
          <Command size={15} style={{ color: 'var(--accent)' }} />
          <input
            autoFocus
            className="term-input"
            style={{ fontSize: 13 }}
            placeholder={t.searchFilesAndCommands}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Escape') onClose();
              if (e.key === 'Enter' && items[0]) {
                items[0].run();
                setQuery('');
                onClose();
              }
            }}
          />
          <button type="button" className="icon-btn sm" onClick={onClose}>
            <X size={15} />
          </button>
        </div>
        <div className="modal-body" style={{ padding: 8 }}>
          {items.length === 0 ? (
            <div className="empty-state">{t.noResults}</div>
          ) : (
            items.map((item) => (
              <div
                key={item.id}
                className="palette-item"
                onClick={() => {
                  item.run();
                  setQuery('');
                  onClose();
                }}
              >
                <div className="row">
                  {item.kind === 'file' ? <FileCode2 size={14} /> : <Command size={13} />}
                  <span className={item.kind === 'file' ? 'mono' : ''} style={{ fontSize: 12.5 }}>
                    {item.label}
                  </span>
                </div>
                {item.hint && <span className="palette-hint">{item.hint}</span>}
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
