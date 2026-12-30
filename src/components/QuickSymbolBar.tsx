import { Redo2, Save, Search, Sparkles, Undo2, Zap } from 'lucide-react';
import type { TranslationKeys } from '../i18n/translations';

interface QuickSymbolBarProps {
  symbols: string[];
  emmetEnabled: boolean;
  t: Record<TranslationKeys, string>;
  onInsert: (text: string) => void;
  onUndo: () => void;
  onRedo: () => void;
  onSave: () => void;
  onFind: () => void;
  onEmmet: () => void;
  onAISuggest: () => void;
}

export function QuickSymbolBar({
  symbols,
  emmetEnabled,
  t,
  onInsert,
  onUndo,
  onRedo,
  onSave,
  onFind,
  onEmmet,
  onAISuggest,
}: QuickSymbolBarProps) {
  return (
    <div className="symbol-bar" role="toolbar" aria-label="Quick Symbols">
      <button type="button" className="sym-key action" onMouseDown={(e) => e.preventDefault()} onClick={() => onInsert('  ')} title="Tab">
        TAB
      </button>
      <button type="button" className="sym-key action" onMouseDown={(e) => e.preventDefault()} onClick={onUndo} title={t.undo}>
        <Undo2 size={13} />
      </button>
      <button type="button" className="sym-key action" onMouseDown={(e) => e.preventDefault()} onClick={onRedo} title={t.redo}>
        <Redo2 size={13} />
      </button>
      <button type="button" className="sym-key action" onMouseDown={(e) => e.preventDefault()} onClick={onFind} title={t.findInFile}>
        <Search size={13} />
      </button>
      <button type="button" className="sym-key action" onMouseDown={(e) => e.preventDefault()} onClick={onSave} title={t.save}>
        <Save size={13} />
      </button>
      {emmetEnabled && (
        <button type="button" className="sym-key action" onMouseDown={(e) => e.preventDefault()} onClick={onEmmet} title={t.emmetExpand}>
          <Zap size={13} />
        </button>
      )}
      <button type="button" className="sym-key action" onMouseDown={(e) => e.preventDefault()} onClick={onAISuggest} title={t.aiSuggest}>
        <Sparkles size={13} />
      </button>
      {symbols.map((sym, idx) => (
        <button
          key={`${sym}-${idx}`}
          type="button"
          className="sym-key"
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => onInsert(sym)}
        >
          {sym}
        </button>
      ))}
    </div>
  );
}
