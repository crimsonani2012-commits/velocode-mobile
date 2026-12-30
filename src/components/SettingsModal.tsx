import { Download, RotateCcw, X } from 'lucide-react';
import { useState } from 'react';
import { THEMES } from '../data/themes';
import type { TranslationKeys } from '../i18n/translations';
import { DEFAULT_QUICK_SYMBOLS, DEFAULT_SETTINGS } from '../services/storage';
import type { ActivityBarPosition, AIProviderType, IDESettings } from '../types/ide';

interface SettingsModalProps {
  open: boolean;
  initialTab?: 'appearance' | 'editor' | 'mobile' | 'ai' | 'backup';
  settings: IDESettings;
  t: Record<TranslationKeys, string>;
  onChange: (next: IDESettings) => void;
  onExportBackup: () => void;
  onClose: () => void;
}

export function SettingsModal({
  open,
  initialTab = 'appearance',
  settings,
  t,
  onChange,
  onExportBackup,
  onClose,
}: SettingsModalProps) {
  const [tab, setTab] = useState<'appearance' | 'editor' | 'mobile' | 'ai' | 'backup'>(initialTab);
  const [symbolsText, setSymbolsText] = useState(settings.quickSymbols.join(' '));

  if (!open) return null;

  const update = (patch: Partial<IDESettings>) => onChange({ ...settings, ...patch });
  const isAr = settings.uiLanguage === 'ar';

  const ToggleRow = ({
    label,
    checked,
    onToggle,
    sub,
  }: {
    label: string;
    checked: boolean;
    onToggle: () => void;
    sub?: string;
  }) => (
    <div className="setting-row">
      <div>
        <div className="setting-label">{label}</div>
        {sub && <div className="setting-sub">{sub}</div>}
      </div>
      <button type="button" className={`toggle ${checked ? 'on' : ''}`} onClick={onToggle} aria-pressed={checked} />
    </div>
  );

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-card" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <span>{t.customization}</span>
          <button type="button" className="icon-btn sm" onClick={onClose}>
            <X size={16} />
          </button>
        </div>

        <div className="panel-tabs" style={{ padding: '4px 10px' }}>
          <div className="panel-tab-list">
            {(
              [
                ['appearance', t.appearance],
                ['editor', t.editorSettings],
                ['mobile', t.mobileControls],
                ['ai', 'AI'],
                ['backup', t.storage],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                className={`panel-tab ${tab === id ? 'active' : ''}`}
                onClick={() => setTab(id)}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className="modal-body">
          {tab === 'appearance' && (
            <div className="col" style={{ gap: 10 }}>
              <div className="setting-row">
                <div className="setting-label">{t.uiLanguage}</div>
                <div className="row">
                  <button
                    type="button"
                    className={`ide-btn sm ${settings.uiLanguage === 'ar' ? 'primary' : ''}`}
                    onClick={() => update({ uiLanguage: 'ar' })}
                  >
                    العربية
                  </button>
                  <button
                    type="button"
                    className={`ide-btn sm ${settings.uiLanguage === 'en' ? 'primary' : ''}`}
                    onClick={() => update({ uiLanguage: 'en' })}
                  >
                    English
                  </button>
                </div>
              </div>

              <div className="setting-row">
                <div className="setting-label">{t.activityBarPos}</div>
                <div className="row">
                  {(['bottom', 'left', 'right'] as ActivityBarPosition[]).map((pos) => (
                    <button
                      key={pos}
                      type="button"
                      className={`ide-btn sm ${settings.activityBarPosition === pos ? 'primary' : ''}`}
                      onClick={() => update({ activityBarPosition: pos })}
                    >
                      {pos === 'bottom' ? t.posBottom : pos === 'left' ? t.posLeft : t.posRight}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <div className="setting-label">{t.theme}</div>
                <div className="theme-grid">
                  {THEMES.map((th) => (
                    <button
                      key={th.id}
                      type="button"
                      className={`theme-chip ${settings.themeId === th.id ? 'active' : ''}`}
                      onClick={() => update({ themeId: th.id })}
                    >
                      <span
                        className="theme-swatch"
                        style={{
                          background: `linear-gradient(135deg, ${th.colors.bg} 55%, ${th.colors.accent} 100%)`,
                        }}
                      />
                      <span style={{ fontSize: 12, fontWeight: 600 }}>{isAr ? th.nameAr : th.name}</span>
                    </button>
                  ))}
                </div>
              </div>

              <ToggleRow
                label={t.showStatusBar ?? 'Status Bar'}
                checked={settings.showStatusBar}
                onToggle={() => update({ showStatusBar: !settings.showStatusBar })}
              />
            </div>
          )}

          {tab === 'editor' && (
            <div>
              <div className="setting-row">
                <div className="setting-label">{t.fontSize}: {settings.fontSize}px</div>
                <input
                  type="range"
                  min={10}
                  max={22}
                  step={0.5}
                  value={settings.fontSize}
                  onChange={(e) => update({ fontSize: Number(e.target.value) })}
                />
              </div>
              <div className="setting-row">
                <div className="setting-label">{t.lineHeight}: {settings.lineHeight}</div>
                <input
                  type="range"
                  min={1.2}
                  max={2}
                  step={0.05}
                  value={settings.lineHeight}
                  onChange={(e) => update({ lineHeight: Number(e.target.value) })}
                />
              </div>
              <div className="setting-row">
                <div className="setting-label">{t.fontFamily}</div>
                <select
                  className="ide-select"
                  style={{ width: 170 }}
                  value={settings.fontFamily}
                  onChange={(e) => update({ fontFamily: e.target.value })}
                >
                  <option value="JetBrains Mono">JetBrains Mono</option>
                  <option value="Fira Code">Fira Code</option>
                  <option value="Cascadia Code">Cascadia Code</option>
                  <option value="monospace">System Mono</option>
                </select>
              </div>
              <div className="setting-row">
                <div className="setting-label">{t.tabSize}</div>
                <div className="row">
                  {[2, 4].map((sz) => (
                    <button
                      key={sz}
                      type="button"
                      className={`ide-btn sm ${settings.tabSize === sz ? 'primary' : ''}`}
                      onClick={() => update({ tabSize: sz })}
                    >
                      {sz} spaces
                    </button>
                  ))}
                </div>
              </div>
              <ToggleRow label={t.wordWrap} checked={settings.wordWrap} onToggle={() => update({ wordWrap: !settings.wordWrap })} />
              <ToggleRow label={t.lineNumbers} checked={settings.lineNumbers} onToggle={() => update({ lineNumbers: !settings.lineNumbers })} />
              <ToggleRow label={t.minimap} checked={settings.minimap} onToggle={() => update({ minimap: !settings.minimap })} />
              <ToggleRow
                label={t.bracketColorizer}
                checked={settings.bracketColorizer}
                onToggle={() => update({ bracketColorizer: !settings.bracketColorizer })}
              />
              <ToggleRow
                label={t.autoCloseBrackets}
                checked={settings.autoCloseBrackets}
                onToggle={() => update({ autoCloseBrackets: !settings.autoCloseBrackets })}
              />
              <ToggleRow label={t.autoSave} checked={settings.autoSave} onToggle={() => update({ autoSave: !settings.autoSave })} />
              <ToggleRow
                label={t.formatOnSave}
                checked={settings.formatOnSave}
                onToggle={() => update({ formatOnSave: !settings.formatOnSave })}
              />
            </div>
          )}

          {tab === 'mobile' && (
            <div className="col" style={{ gap: 8 }}>
              <ToggleRow
                label={t.showSymbolBar}
                checked={settings.showQuickSymbolBar}
                onToggle={() => update({ showQuickSymbolBar: !settings.showQuickSymbolBar })}
              />
              <ToggleRow
                label={t.haptics}
                checked={settings.hapticsEnabled}
                onToggle={() => update({ hapticsEnabled: !settings.hapticsEnabled })}
              />
              <ToggleRow
                label={t.nativeShell}
                checked={settings.useNativeShell}
                onToggle={() => update({ useNativeShell: !settings.useNativeShell })}
              />
              <div className="col" style={{ paddingTop: 8 }}>
                <div className="setting-label">{t.quickSymbolsLabel}</div>
                <textarea
                  rows={3}
                  className="ide-textarea ltr"
                  value={symbolsText}
                  onChange={(e) => setSymbolsText(e.target.value)}
                />
                <div className="row">
                  <button
                    type="button"
                    className="ide-btn sm primary"
                    onClick={() => {
                      const next = symbolsText.split(/\s+/).filter(Boolean);
                      update({ quickSymbols: next.length ? next : DEFAULT_QUICK_SYMBOLS });
                    }}
                  >
                    {t.apply}
                  </button>
                  <button
                    type="button"
                    className="ide-btn sm"
                    onClick={() => {
                      setSymbolsText(DEFAULT_QUICK_SYMBOLS.join(' '));
                      update({ quickSymbols: DEFAULT_QUICK_SYMBOLS });
                    }}
                  >
                    {t.resetDefaults}
                  </button>
                </div>
              </div>
            </div>
          )}

          {tab === 'ai' && (
            <div className="col" style={{ gap: 10 }}>
              <div className="col">
                <div className="setting-label">{t.aiProvider}</div>
                <select
                  className="ide-select"
                  value={settings.ai.provider}
                  onChange={(e) =>
                    update({ ai: { ...settings.ai, provider: e.target.value as AIProviderType } })
                  }
                >
                  <option value="local">{t.aiLocalMode}</option>
                  <option value="openai-compatible">OpenAI / Compatible (Ollama, DeepSeek, Groq...)</option>
                  <option value="gemini">Google Gemini API</option>
                </select>
              </div>
              {settings.ai.provider !== 'local' && (
                <>
                  {settings.ai.provider === 'openai-compatible' && (
                    <div className="col">
                      <div className="setting-label">{t.aiEndpoint}</div>
                      <input
                        className="ide-input ltr"
                        value={settings.ai.endpoint}
                        onChange={(e) => update({ ai: { ...settings.ai, endpoint: e.target.value } })}
                        placeholder="https://api.openai.com/v1/chat/completions"
                      />
                    </div>
                  )}
                  <div className="col">
                    <div className="setting-label">{t.aiModel}</div>
                    <input
                      className="ide-input ltr"
                      value={settings.ai.model}
                      onChange={(e) => update({ ai: { ...settings.ai, model: e.target.value } })}
                      placeholder={settings.ai.provider === 'gemini' ? 'gemini-2.0-flash' : 'gpt-4o-mini'}
                    />
                  </div>
                  <div className="col">
                    <div className="setting-label">{t.aiApiKey}</div>
                    <input
                      type="password"
                      className="ide-input ltr"
                      value={settings.ai.apiKey}
                      onChange={(e) => update({ ai: { ...settings.ai, apiKey: e.target.value } })}
                      placeholder="sk-..."
                    />
                  </div>
                </>
              )}
              <ToggleRow
                label={t.inlineAi}
                checked={settings.ai.inlineSuggestions}
                onToggle={() =>
                  update({ ai: { ...settings.ai, inlineSuggestions: !settings.ai.inlineSuggestions } })
                }
              />
            </div>
          )}

          {tab === 'backup' && (
            <div className="col" style={{ gap: 10 }}>
              <button type="button" className="ide-btn primary block" onClick={onExportBackup}>
                <Download size={14} />
                <span>{t.exportBackup}</span>
              </button>
              <button
                type="button"
                className="ide-btn danger block"
                onClick={() => onChange(DEFAULT_SETTINGS)}
              >
                <RotateCcw size={14} />
                <span>{t.resetDefaults}</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
