import {
  AlertTriangle,
  Bug,
  ChevronDown,
  ChevronUp,
  Globe,
  Info,
  ScrollText,
  Terminal as TerminalIcon,
  Trash2,
  X,
  XCircle,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { TranslationKeys } from '../i18n/translations';
import type {
  BottomPanelTab,
  DebugLogEntry,
  DiagnosticItem,
  IDEFile,
  IDEProject,
  OutputLogEntry,
  TerminalLine,
} from '../types/ide';

interface BottomPanelProps {
  activeTab: BottomPanelTab;
  height: number;
  maximized: boolean;
  cwd: string;
  terminalLines: TerminalLine[];
  terminalFontSize: number;
  diagnostics: DiagnosticItem[];
  outputLogs: OutputLogEntry[];
  debugLogs: DebugLogEntry[];
  project: IDEProject;
  activeFile: IDEFile | null;
  t: Record<TranslationKeys, string>;
  onSelectTab: (tab: BottomPanelTab) => void;
  onResize: (nextHeight: number) => void;
  onToggleMaximize: () => void;
  onClose: () => void;
  onRunCommand: (cmd: string) => void;
  onClearTerminal: () => void;
  onClearOutput: () => void;
  onClearDebug: () => void;
  onJumpToDiagnostic: (filePath: string, line: number) => void;
}

function renderSimpleMarkdown(md: string): string {
  const escaped = md
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
  return escaped
    .replace(/^### (.+)$/gm, '<h3>$1</h3>')
    .replace(/^## (.+)$/gm, '<h2>$1</h2>')
    .replace(/^# (.+)$/gm, '<h1>$1</h1>')
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/`([^`]+)`/g, '<code>$1</code>')
    .replace(/^- (.+)$/gm, '<li>$1</li>')
    .replace(/(<li>.*<\/li>\n?)+/g, (m) => `<ul>${m}</ul>`)
    .replace(/\n{2,}/g, '<br/><br/>');
}

function buildLivePreviewHtml(project: IDEProject, activeFile: IDEFile | null): string {
  const htmlFile =
    (activeFile?.language === 'html' ? activeFile : null) ??
    project.files.find((f) => f.language === 'html') ??
    null;

  if (!htmlFile) {
    return `<!doctype html><html dir="rtl" lang="ar"><body style="font-family:system-ui;padding:24px;background:#0f172a;color:#e2e8f0"><h3>لا يوجد ملف HTML للمعاينة</h3><p>أنشئ ملف <code>index.html</code> لعرض المعاينة الحية.</p></body></html>`;
  }

  let doc = htmlFile.content;
  // Inline local CSS files referenced in link tags
  for (const f of project.files.filter((x) => x.language === 'css')) {
    const escapedPath = f.path.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const escapedName = f.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const re = new RegExp(`<link[^>]+href=["'](?:\\.\\/)?(?:${escapedPath}|${escapedName})["'][^>]*>`, 'gi');
    if (re.test(doc)) {
      doc = doc.replace(re, `<style>\n${f.content}\n</style>`);
    }
  }
  return doc;
}

export function BottomPanel({
  activeTab,
  height,
  maximized,
  cwd,
  terminalLines,
  terminalFontSize,
  diagnostics,
  outputLogs,
  debugLogs,
  project,
  activeFile,
  t,
  onSelectTab,
  onResize,
  onToggleMaximize,
  onClose,
  onRunCommand,
  onClearTerminal,
  onClearOutput,
  onClearDebug,
  onJumpToDiagnostic,
}: BottomPanelProps) {
  const [cmd, setCmd] = useState('');
  const [history, setHistory] = useState<string[]>([]);
  const [histIdx, setHistIdx] = useState(-1);
  const termEndRef = useRef<HTMLDivElement | null>(null);
  const tabListRef = useRef<HTMLDivElement | null>(null);
  const dragStartRef = useRef<{ y: number; h: number } | null>(null);

  useEffect(() => {
    if (activeTab === 'terminal') {
      termEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
    const activeEl = tabListRef.current?.querySelector('.panel-tab.active');
    if (activeEl && 'scrollIntoView' in activeEl) {
      (activeEl as HTMLElement).scrollIntoView({ behavior: 'smooth', inline: 'nearest', block: 'nearest' });
    }
  }, [terminalLines, activeTab]);

  const errorCount = diagnostics.filter((d) => d.severity === 'error').length;
  const isMarkdown = activeFile?.language === 'markdown';

  const previewHtml = useMemo(() => {
    if (activeTab !== 'preview' || isMarkdown) return '';
    return buildLivePreviewHtml(project, activeFile);
  }, [activeTab, project, activeFile, isMarkdown]);

  const submitCommand = () => {
    const trimmed = cmd.trim();
    if (!trimmed) return;
    setHistory((prev) => [trimmed, ...prev.slice(0, 49)]);
    setHistIdx(-1);
    setCmd('');
    onRunCommand(trimmed);
  };

  const handleResizeStart = (clientY: number) => {
    dragStartRef.current = { y: clientY, h: height };
    const onMove = (e: MouseEvent | TouchEvent) => {
      if (!dragStartRef.current) return;
      const y = 'touches' in e ? e.touches[0].clientY : e.clientY;
      const delta = dragStartRef.current.y - y;
      const next = Math.max(120, Math.min(window.innerHeight * 0.72, dragStartRef.current.h + delta));
      onResize(next);
    };
    const onEnd = () => {
      dragStartRef.current = null;
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onEnd);
      window.removeEventListener('touchmove', onMove);
      window.removeEventListener('touchend', onEnd);
    };
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onEnd);
    window.addEventListener('touchmove', onMove, { passive: true });
    window.addEventListener('touchend', onEnd);
  };

  const panelHeight = maximized ? '58vh' : `${height}px`;

  return (
    <section className="bottom-panel" style={{ height: panelHeight }}>
      <div
        className="panel-resizer"
        onMouseDown={(e) => handleResizeStart(e.clientY)}
        onTouchStart={(e) => handleResizeStart(e.touches[0].clientY)}
      />
      <div className="panel-tabs">
        <div className="panel-tab-list" ref={tabListRef}>
          <button
            type="button"
            className={`panel-tab ${activeTab === 'terminal' ? 'active' : ''}`}
            onClick={() => onSelectTab('terminal')}
          >
            <TerminalIcon size={12} />
            <span>{t.terminal}</span>
          </button>
          <button
            type="button"
            className={`panel-tab ${activeTab === 'problems' ? 'active' : ''}`}
            onClick={() => onSelectTab('problems')}
          >
            <AlertTriangle size={12} />
            <span>{t.problems}</span>
            {diagnostics.length > 0 && (
              <span className={`panel-count ${errorCount > 0 ? 'error' : ''}`}>{diagnostics.length}</span>
            )}
          </button>
          <button
            type="button"
            className={`panel-tab ${activeTab === 'output' ? 'active' : ''}`}
            onClick={() => onSelectTab('output')}
          >
            <ScrollText size={12} />
            <span>{t.output}</span>
          </button>
          <button
            type="button"
            className={`panel-tab ${activeTab === 'debug' ? 'active' : ''}`}
            onClick={() => onSelectTab('debug')}
          >
            <Bug size={12} />
            <span>{t.debugConsole}</span>
            {debugLogs.length > 0 && <span className="panel-count">{debugLogs.length}</span>}
          </button>
          <button
            type="button"
            className={`panel-tab ${activeTab === 'preview' ? 'active' : ''}`}
            onClick={() => onSelectTab('preview')}
          >
            <Globe size={12} />
            <span>{t.livePreview}</span>
          </button>
        </div>

        <div className="row" style={{ gap: 2 }}>
          {(activeTab === 'terminal' || activeTab === 'output' || activeTab === 'debug') && (
            <button
              type="button"
              className="icon-btn sm"
              title={t.clear}
              onClick={
                activeTab === 'terminal'
                  ? onClearTerminal
                  : activeTab === 'output'
                    ? onClearOutput
                    : onClearDebug
              }
            >
              <Trash2 size={13} />
            </button>
          )}
          <button
            type="button"
            className="icon-btn sm"
            title={maximized ? t.restore : t.maximize}
            onClick={onToggleMaximize}
          >
            {maximized ? <ChevronDown size={14} /> : <ChevronUp size={14} />}
          </button>
          <button type="button" className="icon-btn sm" title={t.close} onClick={onClose}>
            <X size={14} />
          </button>
        </div>
      </div>

      <div className="panel-body">
        {activeTab === 'terminal' && (
          <div className="terminal-wrap" style={{ fontSize: `${terminalFontSize}px` }}>
            <div className="terminal-output">
              {terminalLines.map((line) => (
                <div key={line.id} className={`term-line ${line.type}`}>
                  {line.text}
                </div>
              ))}
              <div ref={termEndRef} />
            </div>
            <div className="terminal-quick-cmds">
              {['ls', 'tree', 'git status', 'run', 'help', 'clear'].map((q) => (
                <button key={q} type="button" className="term-chip" onClick={() => onRunCommand(q)}>
                  {q}
                </button>
              ))}
            </div>
            <div className="terminal-input-row">
              <span className="term-prompt">
                {project.name}
                {cwd ? `/${cwd}` : ''} $
              </span>
              <input
                type="text"
                className="term-input"
                value={cmd}
                placeholder={t.terminalPlaceholder}
                autoCapitalize="none"
                autoCorrect="off"
                spellCheck={false}
                onChange={(e) => setCmd(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    submitCommand();
                  } else if (e.key === 'ArrowUp' && history.length > 0) {
                    const next = Math.min(history.length - 1, histIdx + 1);
                    setHistIdx(next);
                    setCmd(history[next]);
                  } else if (e.key === 'ArrowDown') {
                    const next = histIdx - 1;
                    if (next < 0) {
                      setHistIdx(-1);
                      setCmd('');
                    } else {
                      setHistIdx(next);
                      setCmd(history[next]);
                    }
                  }
                }}
              />
            </div>
          </div>
        )}

        {activeTab === 'problems' && (
          <div style={{ padding: 8 }}>
            {diagnostics.length === 0 ? (
              <div className="empty-state">{t.noProblems}</div>
            ) : (
              diagnostics.map((item) => (
                <div
                  key={item.id}
                  className="file-row"
                  style={{ marginBottom: 4 }}
                  onClick={() => onJumpToDiagnostic(item.filePath, item.line)}
                >
                  <div className="row" style={{ minWidth: 0, flex: 1 }}>
                    {item.severity === 'error' ? (
                      <XCircle size={13} style={{ color: 'var(--error)', flexShrink: 0 }} />
                    ) : item.severity === 'warning' ? (
                      <AlertTriangle size={13} style={{ color: 'var(--warning)', flexShrink: 0 }} />
                    ) : (
                      <Info size={13} style={{ color: 'var(--info)', flexShrink: 0 }} />
                    )}
                    <div style={{ minWidth: 0, flex: 1 }}>
                      <div style={{ fontSize: 12, color: 'var(--fg)', wordBreak: 'break-word' }}>{item.message}</div>
                      <div className="list-card-sub mono">
                        {item.filePath}:{item.line}:{item.column} · {item.source}
                      </div>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        )}

        {activeTab === 'output' && (
          <div className="terminal-output mono" style={{ fontSize: 11.5 }}>
            {outputLogs.length === 0 ? (
              <div className="empty-state">—</div>
            ) : (
              outputLogs.map((log) => (
                <div
                  key={log.id}
                  className={`term-line ${log.level === 'error' ? 'error' : log.level === 'success' ? 'success' : log.level === 'warn' ? 'info' : 'output'}`}
                >
                  <span style={{ opacity: 0.6 }}>[{log.channel}]</span> {log.text}
                </div>
              ))
            )}
          </div>
        )}

        {activeTab === 'debug' && (
          <div className="terminal-output mono" style={{ fontSize: 12 }}>
            {debugLogs.length === 0 ? (
              <div className="empty-state">{t.noVariables}</div>
            ) : (
              debugLogs.map((entry) => (
                <div
                  key={entry.id}
                  className={`term-line ${
                    entry.type === 'error' ? 'error' : entry.type === 'warn' ? 'info' : entry.type === 'info' ? 'success' : 'output'
                  }`}
                >
                  {entry.message}
                </div>
              ))
            )}
          </div>
        )}

        {activeTab === 'preview' &&
          (isMarkdown && activeFile ? (
            <div
              className="md-preview"
              dangerouslySetInnerHTML={{ __html: renderSimpleMarkdown(activeFile.content) }}
            />
          ) : (
            <iframe
              title="VeloCode Live Preview"
              className="preview-frame"
              sandbox="allow-scripts allow-modals"
              srcDoc={previewHtml}
            />
          ))}
      </div>
    </section>
  );
}
