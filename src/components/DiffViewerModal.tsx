import { X } from 'lucide-react';
import { useMemo } from 'react';
import type { TranslationKeys } from '../i18n/translations';
import { computeUnifiedDiff } from '../services/gitEngine';

interface DiffViewerModalProps {
  open: boolean;
  filePath: string;
  oldContent: string;
  newContent: string;
  t: Record<TranslationKeys, string>;
  onClose: () => void;
}

export function DiffViewerModal({
  open,
  filePath,
  oldContent,
  newContent,
  t,
  onClose,
}: DiffViewerModalProps) {
  const diffLines = useMemo(
    () => (open ? computeUnifiedDiff(oldContent, newContent) : []),
    [open, oldContent, newContent]
  );

  if (!open) return null;
  const added = diffLines.filter((l) => l.type === 'add').length;
  const removed = diffLines.filter((l) => l.type === 'remove').length;

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-card" style={{ maxWidth: 720 }} onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div className="row">
            <span>{t.diffTitle}:</span>
            <span className="mono" style={{ color: 'var(--accent)', fontSize: 12 }}>
              {filePath}
            </span>
          </div>
          <div className="row">
            <span className="status-pill ready">+{added} {t.addedLines}</span>
            <span className="status-pill warn">-{removed} {t.removedLines}</span>
            <button type="button" className="icon-btn sm" onClick={onClose}>
              <X size={16} />
            </button>
          </div>
        </div>
        <div className="modal-body">
          {diffLines.length === 0 ? (
            <div className="empty-state">{t.noDiff}</div>
          ) : (
            <div className="diff-table">
              {diffLines.map((line, idx) => (
                <div key={idx} className={`diff-row ${line.type}`}>
                  <span style={{ opacity: 0.5 }}>{line.oldLine ?? ''}</span>
                  <span style={{ opacity: 0.5 }}>{line.newLine ?? ''}</span>
                  <span>{line.type === 'add' ? '+' : line.type === 'remove' ? '-' : ' '}</span>
                  <span>{line.text || ' '}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
