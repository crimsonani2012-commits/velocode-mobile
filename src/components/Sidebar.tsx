import {
  ChevronDown,
  ChevronRight,
  Cloud,
  Copy,
  Download,
  FilePlus2,
  Folder,
  FolderOpen,
  FolderPlus,
  GitBranch,
  GitCommitHorizontal,
  Minus,
  Play,
  Plus,
  RefreshCw,
  RotateCcw,
  Send,
  Sparkles,
  Square,
  StepBack,
  StepForward,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { getLanguageBadge } from '../data/templates';
import type { TranslationKeys } from '../i18n/translations';
import { computeGitChanges } from '../services/gitEngine';
import type {
  ActivityView,
  AIMessage,
  Breakpoint,
  DebugSession,
  ExtensionItem,
  GitRemoteConfig,
  GitState,
  IDEFile,
  IDEProject,
  IDESettings,
  RuntimeConfig,
} from '../types/ide';

interface SidebarProps {
  activeView: ActivityView;
  projects: IDEProject[];
  activeProject: IDEProject;
  activeFile: IDEFile | null;
  git: GitState;
  debug: DebugSession;
  breakpoints: Breakpoint[];
  extensions: ExtensionItem[];
  runtimes: RuntimeConfig[];
  aiMessages: AIMessage[];
  aiLoading: boolean;
  settings: IDESettings;
  t: Record<TranslationKeys, string>;
  onCloseMobile: () => void;
  // Project / file actions
  onSelectProject: (id: string) => void;
  onCreateProject: (name: string) => void;
  onOpenFile: (path: string) => void;
  onCreateFile: (path: string) => void;
  onDeleteFile: (path: string) => void;
  onRenameFile: (oldPath: string, newPath: string) => void;
  onDuplicateFile: (path: string) => void;
  onImportFile: () => void;
  onExportProject: () => void;
  // Search actions
  onJumpToFileLine: (path: string, line: number) => void;
  onReplaceAllInProject: (query: string, replacement: string, caseSensitive: boolean) => number;
  // Git actions
  onGitStage: (path: string) => void;
  onGitUnstage: (path: string) => void;
  onGitStageAll: () => void;
  onGitUnstageAll: () => void;
  onGitCommit: (msg: string) => void;
  onGitCheckout: (branch: string, create: boolean) => void;
  onGitDiscard: (path: string) => void;
  onGitViewDiff: (path: string) => void;
  onGitUpdateRemote: (remote: GitRemoteConfig) => void;
  onGitPull: () => void;
  onGitPush: (message: string) => void;
  onGitTestRemote: () => void;
  gitSyncing: boolean;
  gitRemoteStatus: string | null;
  // Debug actions
  onDebugStart: () => void;
  onDebugStop: () => void;
  onDebugStepNext: () => void;
  onDebugStepBack: () => void;
  onDebugContinue: () => void;
  onToggleBreakpoint: (path: string, line: number) => void;
  onAddWatch: (expr: string) => void;
  onRemoveWatch: (expr: string) => void;
  // Extensions actions
  onToggleInstallExt: (id: string) => void;
  onToggleEnableExt: (id: string) => void;
  // AI actions
  onAskAI: (prompt: string) => void;
  onInsertAICode: (code: string) => void;
  onOpenAISettings: () => void;
  // Runtimes actions
  onSelectRuntime: (id: string) => void;
  onToggleInstallRuntime: (id: string) => void;
  onSetEnv: (key: string, value: string) => void;
  onDeleteEnv: (key: string) => void;
}

export function Sidebar(props: SidebarProps) {
  const { activeView, t } = props;

  const titles: Record<ActivityView, string> = {
    explorer: t.explorer,
    search: t.search,
    git: t.sourceControl,
    debug: t.runAndDebug,
    extensions: t.extensionsMarketplace,
    ai: t.aiAssistant,
    runtimes: t.runtimeManager,
  };

  return (
    <aside className="sidebar" aria-label={titles[activeView]}>
      <div className="sidebar-header">
        <span>{titles[activeView]}</span>
        <button type="button" className="icon-btn sm" onClick={props.onCloseMobile} aria-label={t.close}>
          <X size={15} />
        </button>
      </div>
      <div className="sidebar-content">
        {activeView === 'explorer' && <ExplorerPanel {...props} />}
        {activeView === 'search' && <SearchPanel {...props} />}
        {activeView === 'git' && <GitPanel {...props} />}
        {activeView === 'debug' && <DebugPanel {...props} />}
        {activeView === 'extensions' && <ExtensionsPanel {...props} />}
        {activeView === 'ai' && <AIPanel {...props} />}
        {activeView === 'runtimes' && <RuntimesPanel {...props} />}
      </div>
    </aside>
  );
}

/* ==================== EXPLORER ==================== */
function ExplorerPanel(props: SidebarProps) {
  const { projects, activeProject, activeFile, git, t } = props;
  const [newFileOpen, setNewFileOpen] = useState(false);
  const [newFileName, setNewFileName] = useState('');
  const [newProjOpen, setNewProjOpen] = useState(false);
  const [newProjName, setNewProjName] = useState('');
  const [collapsed, setCollapsed] = useState<Record<string, boolean>>({});
  const [renamingPath, setRenamingPath] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState('');

  const gitMap = useMemo(() => {
    const m = new Map<string, string>();
    for (const c of computeGitChanges(git, activeProject.files)) {
      m.set(c.path, c.status);
    }
    return m;
  }, [git, activeProject.files]);

  const grouped = useMemo(() => {
    const folders = new Map<string, IDEFile[]>();
    const rootFiles: IDEFile[] = [];
    const sorted = [...activeProject.files].sort((a, b) => a.path.localeCompare(b.path));
    for (const f of sorted) {
      if (f.path.includes('/')) {
        const folder = f.path.split('/')[0];
        if (!folders.has(folder)) folders.set(folder, []);
        folders.get(folder)!.push(f);
      } else {
        rootFiles.push(f);
      }
    }
    return { folders, rootFiles };
  }, [activeProject.files]);

  const handleCreateFile = () => {
    const clean = newFileName.trim().replace(/^\/+/, '');
    if (!clean) return;
    props.onCreateFile(clean);
    setNewFileName('');
    setNewFileOpen(false);
  };

  const handleCreateProject = () => {
    const clean = newProjName.trim();
    if (!clean) return;
    props.onCreateProject(clean);
    setNewProjName('');
    setNewProjOpen(false);
  };

  const renderFileRow = (file: IDEFile, nested = false) => {
    const badge = getLanguageBadge(file.language);
    const status = gitMap.get(file.path);
    const isActive = activeFile?.path === file.path;

    if (renamingPath === file.path) {
      return (
        <div key={file.id} className="row" style={{ padding: '3px 6px' }}>
          <input
            autoFocus
            className="ide-input ltr"
            value={renameValue}
            onChange={(e) => setRenameValue(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && renameValue.trim()) {
                props.onRenameFile(file.path, renameValue.trim());
                setRenamingPath(null);
              } else if (e.key === 'Escape') {
                setRenamingPath(null);
              }
            }}
          />
          <button
            type="button"
            className="ide-btn sm primary"
            onClick={() => {
              if (renameValue.trim()) props.onRenameFile(file.path, renameValue.trim());
              setRenamingPath(null);
            }}
          >
            OK
          </button>
        </div>
      );
    }

    return (
      <div
        key={file.id}
        className={`file-row ${isActive ? 'active' : ''}`}
        style={nested ? { paddingLeft: 22 } : undefined}
        onClick={() => props.onOpenFile(file.path)}
      >
        <div className="file-row-main">
          <span className="lang-badge" style={{ background: badge.color }}>
            {badge.label}
          </span>
          <span className="file-name">{nested ? file.path.split('/').slice(1).join('/') : file.name}</span>
        </div>
        <div className="row" style={{ gap: 2 }}>
          {status && (
            <span className={`git-dot ${status}`} title={status}>
              {status[0].toUpperCase()}
            </span>
          )}
          <button
            type="button"
            className="icon-btn sm"
            title={t.rename}
            onClick={(e) => {
              e.stopPropagation();
              setRenamingPath(file.path);
              setRenameValue(file.path);
            }}
          >
            <Copy size={11} />
          </button>
          <button
            type="button"
            className="icon-btn sm"
            title={t.delete}
            onClick={(e) => {
              e.stopPropagation();
              props.onDeleteFile(file.path);
            }}
          >
            <Trash2 size={11} />
          </button>
        </div>
      </div>
    );
  };

  return (
    <div>
      {/* Project switcher */}
      <div className="sidebar-section">
        <div className="sidebar-section-title">
          <span>{t.projects}</span>
          <button type="button" className="icon-btn sm" title={t.newProject} onClick={() => setNewProjOpen((v) => !v)}>
            <FolderPlus size={14} />
          </button>
        </div>
        <select
          className="ide-select"
          value={activeProject.id}
          onChange={(e) => props.onSelectProject(e.target.value)}
        >
          {projects.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name} ({p.files.length})
            </option>
          ))}
        </select>
        {newProjOpen && (
          <div className="row" style={{ marginTop: 6 }}>
            <input
              autoFocus
              className="ide-input"
              placeholder={t.projectNamePlaceholder}
              value={newProjName}
              onChange={(e) => setNewProjName(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleCreateProject()}
            />
            <button type="button" className="ide-btn sm primary" onClick={handleCreateProject}>
              {t.create}
            </button>
          </div>
        )}
      </div>

      {/* File actions */}
      <div className="sidebar-section">
        <div className="sidebar-section-title">
          <span className="mono">{activeProject.name}</span>
          <div className="row" style={{ gap: 2 }}>
            <button type="button" className="icon-btn sm" title={t.newFile} onClick={() => setNewFileOpen((v) => !v)}>
              <FilePlus2 size={14} />
            </button>
            <button type="button" className="icon-btn sm" title={t.importFile} onClick={props.onImportFile}>
              <Upload size={13} />
            </button>
            <button type="button" className="icon-btn sm" title={t.exportProject} onClick={props.onExportProject}>
              <Download size={13} />
            </button>
          </div>
        </div>

        {newFileOpen && (
          <div className="row" style={{ marginBottom: 6 }}>
            <input
              autoFocus
              className="ide-input ltr"
              placeholder={t.fileNamePlaceholder}
              value={newFileName}
              onChange={(e) => setNewFileName(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleCreateFile()}
            />
            <button type="button" className="ide-btn sm primary" onClick={handleCreateFile}>
              {t.create}
            </button>
          </div>
        )}

        {activeProject.files.length === 0 && <div className="empty-state">{t.noFiles}</div>}

        {Array.from(grouped.folders.entries()).map(([folder, files]) => {
          const isCollapsed = collapsed[folder];
          return (
            <div key={folder}>
              <div
                className="folder-header"
                onClick={() => setCollapsed((prev) => ({ ...prev, [folder]: !prev[folder] }))}
              >
                {isCollapsed ? <ChevronRight size={13} /> : <ChevronDown size={13} />}
                {isCollapsed ? <Folder size={13} /> : <FolderOpen size={13} />}
                <span>{folder}</span>
                <span className="muted" style={{ marginLeft: 'auto', fontSize: 10 }}>
                  {files.length}
                </span>
              </div>
              {!isCollapsed && files.map((f) => renderFileRow(f, true))}
            </div>
          );
        })}

        {grouped.rootFiles.map((f) => renderFileRow(f, false))}
      </div>
    </div>
  );
}

/* ==================== SEARCH ==================== */
function SearchPanel(props: SidebarProps) {
  const { activeProject, t } = props;
  const [query, setQuery] = useState('');
  const [replaceText, setReplaceText] = useState('');
  const [caseSensitive, setCaseSensitive] = useState(false);
  const [replacedMsg, setReplacedMsg] = useState('');

  const matches = useMemo(() => {
    const q = query.trim();
    if (!q) return [];
    const results: Array<{ path: string; line: number; text: string }> = [];
    const needle = caseSensitive ? q : q.toLowerCase();
    for (const file of activeProject.files) {
      file.content.split('\n').forEach((lineText, idx) => {
        const hay = caseSensitive ? lineText : lineText.toLowerCase();
        if (hay.includes(needle)) {
          results.push({ path: file.path, line: idx + 1, text: lineText.trim() });
        }
      });
    }
    return results.slice(0, 80);
  }, [activeProject.files, query, caseSensitive]);

  return (
    <div className="col" style={{ gap: 8 }}>
      <input
        className="ide-input"
        placeholder={t.searchPlaceholder}
        value={query}
        onChange={(e) => {
          setQuery(e.target.value);
          setReplacedMsg('');
        }}
      />
      <div className="row">
        <input
          className="ide-input flex-1"
          placeholder={t.replacePlaceholder}
          value={replaceText}
          onChange={(e) => setReplaceText(e.target.value)}
        />
        <button
          type="button"
          className="ide-btn sm"
          onClick={() => {
            if (!query.trim()) return;
            const count = props.onReplaceAllInProject(query, replaceText, caseSensitive);
            setReplacedMsg(`${count} ✓`);
          }}
        >
          {t.replaceAll}
        </button>
      </div>
      <div className="row" style={{ justifyContent: 'space-between', fontSize: 11 }}>
        <label className="row" style={{ cursor: 'pointer', color: 'var(--fg-muted)' }}>
          <input
            type="checkbox"
            checked={caseSensitive}
            onChange={(e) => setCaseSensitive(e.target.checked)}
          />
          <span>{t.caseSensitive}</span>
        </label>
        <span className="muted">
          {replacedMsg || (query.trim() ? `${matches.length} ${t.matchesCount}` : '')}
        </span>
      </div>

      {query.trim() && matches.length === 0 && <div className="empty-state">{t.noResults}</div>}

      {matches.map((m, idx) => (
        <div
          key={`${m.path}-${m.line}-${idx}`}
          className="list-card"
          style={{ cursor: 'pointer', gap: 2, padding: '6px 8px' }}
          onClick={() => props.onJumpToFileLine(m.path, m.line)}
        >
          <div className="mono" style={{ fontSize: 11, color: 'var(--accent)' }}>
            {m.path}:{m.line}
          </div>
          <div className="mono" style={{ fontSize: 11, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
            {m.text}
          </div>
        </div>
      ))}
    </div>
  );
}

/* ==================== GIT ==================== */
function GitPanel(props: SidebarProps) {
  const { git, activeProject, t, gitSyncing, gitRemoteStatus } = props;
  const [commitMsg, setCommitMsg] = useState('');
  const [newBranch, setNewBranch] = useState('');
  const [showBranchInput, setShowBranchInput] = useState(false);
  const [showRemote, setShowRemote] = useState(Boolean(git.remote?.repo));

  const remote: GitRemoteConfig = git.remote ?? {
    repo: '',
    branch: git.currentBranch,
    token: '',
    apiBase: 'https://api.github.com',
  };

  const changes = useMemo(() => computeGitChanges(git, activeProject.files), [git, activeProject.files]);
  const staged = changes.filter((c) => c.staged);
  const unstaged = changes.filter((c) => !c.staged);

  return (
    <div className="col" style={{ gap: 10 }}>
      {/* Branch bar */}
      <div className="row" style={{ gap: 6 }}>
        <GitBranch size={14} style={{ color: 'var(--accent)', flexShrink: 0 }} />
        <select
          className="ide-select flex-1"
          value={git.currentBranch}
          onChange={(e) => props.onGitCheckout(e.target.value, false)}
        >
          {git.branches.map((b) => (
            <option key={b} value={b}>
              {b}
            </option>
          ))}
        </select>
        <button
          type="button"
          className="ide-btn sm"
          title={t.newBranch}
          onClick={() => setShowBranchInput((v) => !v)}
        >
          <Plus size={13} />
        </button>
      </div>

      {showBranchInput && (
        <div className="row">
          <input
            autoFocus
            className="ide-input ltr"
            placeholder="feature/my-branch"
            value={newBranch}
            onChange={(e) => setNewBranch(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && newBranch.trim()) {
                props.onGitCheckout(newBranch.trim(), true);
                setNewBranch('');
                setShowBranchInput(false);
              }
            }}
          />
          <button
            type="button"
            className="ide-btn sm primary"
            onClick={() => {
              if (newBranch.trim()) {
                props.onGitCheckout(newBranch.trim(), true);
                setNewBranch('');
                setShowBranchInput(false);
              }
            }}
          >
            {t.create}
          </button>
        </div>
      )}

      {/* Remote Git (GitHub) */}
      <div className="list-card" style={{ gap: 6 }}>
        <div
          className="list-card-header"
          style={{ cursor: 'pointer' }}
          onClick={() => setShowRemote((v) => !v)}
        >
          <div className="row" style={{ gap: 6 }}>
            <Cloud size={13} style={{ color: 'var(--accent)' }} />
            <span className="list-card-title" style={{ fontSize: 12 }}>
              {t.remoteGit}
            </span>
          </div>
          <span className={`status-pill ${remote.repo ? 'ready' : 'muted'}`}>
            {remote.lastSyncedAt ? t.gitConnected : showRemote ? '−' : '+'}
          </span>
        </div>

        {showRemote && (
          <div className="col" style={{ gap: 6 }}>
            <input
              className="ide-input ltr"
              placeholder={t.remoteRepoPlaceholder}
              value={remote.repo}
              onChange={(e) => props.onGitUpdateRemote({ ...remote, repo: e.target.value })}
            />
            <input
              className="ide-input ltr"
              placeholder={t.branch}
              value={remote.branch}
              onChange={(e) => props.onGitUpdateRemote({ ...remote, branch: e.target.value })}
            />
            <input
              type="password"
              className="ide-input ltr"
              placeholder={t.remoteTokenPlaceholder}
              value={remote.token}
              onChange={(e) => props.onGitUpdateRemote({ ...remote, token: e.target.value })}
            />
            <div className="row" style={{ gap: 5 }}>
              <button
                type="button"
                className="ide-btn sm flex-1"
                disabled={gitSyncing || !remote.repo.trim()}
                onClick={props.onGitTestRemote}
              >
                <RefreshCw size={11} />
                <span>{gitSyncing ? t.gitSyncing : t.gitTestConn}</span>
              </button>
              <button
                type="button"
                className="ide-btn sm flex-1"
                disabled={gitSyncing || !remote.repo.trim()}
                onClick={props.onGitPull}
              >
                <Download size={11} />
                <span>{t.gitPull}</span>
              </button>
              <button
                type="button"
                className="ide-btn sm primary flex-1"
                disabled={gitSyncing || !remote.repo.trim()}
                onClick={() => props.onGitPush(commitMsg.trim() || 'Sync from VeloCode Mobile')}
              >
                <Upload size={11} />
                <span>{t.gitPush}</span>
              </button>
            </div>
            {gitRemoteStatus && (
              <div className="list-card-sub mono" style={{ fontSize: 10.5, wordBreak: 'break-word' }}>
                {gitRemoteStatus}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Commit input */}
      <div className="col">
        <textarea
          rows={2}
          className="ide-textarea"
          placeholder={t.commitMessagePlaceholder}
          value={commitMsg}
          onChange={(e) => setCommitMsg(e.target.value)}
        />
        <button
          type="button"
          className="ide-btn primary block"
          disabled={changes.length === 0}
          onClick={() => {
            if (!commitMsg.trim() && changes.length === 0) return;
            props.onGitCommit(commitMsg.trim() || 'Update project files');
            setCommitMsg('');
          }}
        >
          <GitCommitHorizontal size={14} />
          <span>
            {t.commit} ({staged.length > 0 ? staged.length : changes.length})
          </span>
        </button>
      </div>

      {changes.length === 0 && <div className="empty-state">{t.noChanges}</div>}

      {/* Staged */}
      {staged.length > 0 && (
        <div>
          <div className="sidebar-section-title">
            <span>
              {t.stagedChanges} ({staged.length})
            </span>
            <button type="button" className="icon-btn sm" title={t.unstageAll} onClick={props.onGitUnstageAll}>
              <Minus size={13} />
            </button>
          </div>
          {staged.map((c) => (
            <div key={c.path} className="file-row" onClick={() => props.onGitViewDiff(c.path)}>
              <span className="file-name">{c.path}</span>
              <div className="row" style={{ gap: 2 }}>
                <span className={`git-dot ${c.status}`}>{c.status[0].toUpperCase()}</span>
                <button
                  type="button"
                  className="icon-btn sm"
                  title={t.unstage}
                  onClick={(e) => {
                    e.stopPropagation();
                    props.onGitUnstage(c.path);
                  }}
                >
                  <Minus size={12} />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Unstaged */}
      {unstaged.length > 0 && (
        <div>
          <div className="sidebar-section-title">
            <span>
              {t.changes} ({unstaged.length})
            </span>
            <button type="button" className="icon-btn sm" title={t.stageAll} onClick={props.onGitStageAll}>
              <Plus size={13} />
            </button>
          </div>
          {unstaged.map((c) => (
            <div key={c.path} className="file-row" onClick={() => props.onGitViewDiff(c.path)}>
              <span className="file-name">{c.path}</span>
              <div className="row" style={{ gap: 2 }}>
                <span className={`git-dot ${c.status}`}>{c.status[0].toUpperCase()}</span>
                <button
                  type="button"
                  className="icon-btn sm"
                  title={t.discard}
                  onClick={(e) => {
                    e.stopPropagation();
                    props.onGitDiscard(c.path);
                  }}
                >
                  <RotateCcw size={11} />
                </button>
                <button
                  type="button"
                  className="icon-btn sm"
                  title={t.stage}
                  onClick={(e) => {
                    e.stopPropagation();
                    props.onGitStage(c.path);
                  }}
                >
                  <Plus size={12} />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Commit History */}
      <div>
        <div className="sidebar-section-title">
          <span>
            {t.commitHistory} ({git.commits.length})
          </span>
        </div>
        {git.commits.slice(0, 10).map((commit) => (
          <div key={commit.id} className="list-card" style={{ gap: 2, padding: '6px 8px' }}>
            <div className="row" style={{ justifyContent: 'space-between' }}>
              <span className="mono" style={{ fontSize: 10.5, color: 'var(--accent)' }}>
                {commit.shortHash}
              </span>
              <span className="status-pill muted">{commit.branch}</span>
            </div>
            <div style={{ fontSize: 12, fontWeight: 600 }}>{commit.message}</div>
            <div className="list-card-sub">
              {commit.author} · {new Date(commit.timestamp).toLocaleTimeString()}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

/* ==================== DEBUGGER ==================== */
function DebugPanel(props: SidebarProps) {
  const { debug, breakpoints, activeProject, t } = props;
  const [watchInput, setWatchInput] = useState('');
  const projectBps = breakpoints.filter((b) => activeProject.files.some((f) => f.path === b.filePath));

  return (
    <div className="col" style={{ gap: 10 }}>
      <div className="row" style={{ flexWrap: 'wrap', gap: 5 }}>
        <button type="button" className="ide-btn primary flex-1" onClick={props.onDebugStart}>
          <Play size={13} fill="currentColor" />
          <span>{t.startDebugging}</span>
        </button>
        {debug.status !== 'idle' && (
          <button type="button" className="ide-btn danger sm" onClick={props.onDebugStop} title={t.stopDebugging}>
            <Square size={12} />
          </button>
        )}
      </div>

      {debug.status !== 'idle' && debug.traceSteps.length > 0 && (
        <div className="list-card">
          <div className="row" style={{ justifyContent: 'space-between' }}>
            <span className="status-pill ready">
              Line {debug.currentLine ?? '-'} ({debug.stepCursor + 1}/{debug.traceSteps.length})
            </span>
            <div className="row" style={{ gap: 3 }}>
              <button type="button" className="icon-btn sm" onClick={props.onDebugStepBack} title={t.stepBack}>
                <StepBack size={14} />
              </button>
              <button type="button" className="icon-btn sm" onClick={props.onDebugStepNext} title={t.stepOver}>
                <StepForward size={14} />
              </button>
              <button type="button" className="icon-btn sm" onClick={props.onDebugContinue} title={t.continueExec}>
                <Play size={13} />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Watch expressions */}
      <div>
        <div className="sidebar-section-title">
          <span>{t.watch}</span>
        </div>
        <div className="row" style={{ marginBottom: 6 }}>
          <input
            className="ide-input ltr"
            placeholder={t.addWatch}
            value={watchInput}
            onChange={(e) => setWatchInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && watchInput.trim()) {
                props.onAddWatch(watchInput.trim());
                setWatchInput('');
              }
            }}
          />
          <button
            type="button"
            className="ide-btn sm"
            onClick={() => {
              if (watchInput.trim()) {
                props.onAddWatch(watchInput.trim());
                setWatchInput('');
              }
            }}
          >
            <Plus size={13} />
          </button>
        </div>
        {debug.watchExpressions.map((expr) => (
          <div key={expr} className="file-row">
            <span className="mono" style={{ fontSize: 11.5, color: 'var(--accent)' }}>
              {expr} = <span style={{ color: 'var(--fg)' }}>{debug.watchResults[expr] ?? '—'}</span>
            </span>
            <button type="button" className="icon-btn sm" onClick={() => props.onRemoveWatch(expr)}>
              <X size={11} />
            </button>
          </div>
        ))}
      </div>

      {/* Variables */}
      <div>
        <div className="sidebar-section-title">
          <span>{t.variables}</span>
        </div>
        {Object.keys(debug.variables).length === 0 ? (
          <div className="empty-state">{t.noVariables}</div>
        ) : (
          <div className="list-card" style={{ gap: 3 }}>
            {Object.entries(debug.variables).map(([k, v]) => (
              <div key={k} className="mono" style={{ fontSize: 11.5, wordBreak: 'break-all' }}>
                <span style={{ color: 'var(--info)' }}>{k}</span>: <span style={{ color: 'var(--success)' }}>{v}</span>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Call Stack */}
      {debug.frames.length > 0 && (
        <div>
          <div className="sidebar-section-title">
            <span>{t.callStack}</span>
          </div>
          {debug.frames.map((frame, i) => (
            <div key={`${frame.name}-${i}`} className="file-row">
              <span className="mono" style={{ fontSize: 11.5 }}>
                {frame.name}
              </span>
              <span className="muted mono" style={{ fontSize: 10.5 }}>
                :{frame.line}
              </span>
            </div>
          ))}
        </div>
      )}

      {/* Breakpoints */}
      <div>
        <div className="sidebar-section-title">
          <span>
            {t.breakpoints} ({projectBps.length})
          </span>
        </div>
        {projectBps.length === 0 ? (
          <div className="empty-state">{t.noBreakpoints}</div>
        ) : (
          projectBps.map((bp) => (
            <div
              key={`${bp.filePath}-${bp.line}`}
              className="file-row"
              onClick={() => props.onJumpToFileLine(bp.filePath, bp.line)}
            >
              <div className="row">
                <span className="bp-dot" />
                <span className="mono" style={{ fontSize: 11.5 }}>
                  {bp.filePath}:{bp.line}
                </span>
              </div>
              <button
                type="button"
                className="icon-btn sm"
                onClick={(e) => {
                  e.stopPropagation();
                  props.onToggleBreakpoint(bp.filePath, bp.line);
                }}
              >
                <X size={11} />
              </button>
            </div>
          ))
        )}
      </div>
    </div>
  );
}

/* ==================== EXTENSIONS ==================== */
function ExtensionsPanel(props: SidebarProps) {
  const { extensions, settings, t } = props;
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<'all' | 'installed'>('all');
  const isAr = settings.uiLanguage === 'ar';

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return extensions.filter((ext) => {
      if (filter === 'installed' && !ext.installed) return false;
      if (!q) return true;
      return (
        ext.name.toLowerCase().includes(q) ||
        ext.nameAr.includes(q) ||
        ext.description.toLowerCase().includes(q) ||
        ext.descriptionAr.includes(q)
      );
    });
  }, [extensions, search, filter]);

  return (
    <div className="col" style={{ gap: 8 }}>
      <input
        className="ide-input"
        placeholder={t.searchExtensions}
        value={search}
        onChange={(e) => setSearch(e.target.value)}
      />
      <div className="row">
        <button
          type="button"
          className={`ide-btn sm flex-1 ${filter === 'all' ? 'primary' : ''}`}
          onClick={() => setFilter('all')}
        >
          {t.available} ({extensions.length})
        </button>
        <button
          type="button"
          className={`ide-btn sm flex-1 ${filter === 'installed' ? 'primary' : ''}`}
          onClick={() => setFilter('installed')}
        >
          {t.installed} ({extensions.filter((e) => e.installed).length})
        </button>
      </div>

      {filtered.map((ext) => (
        <div key={ext.id} className="list-card">
          <div className="list-card-header">
            <div style={{ minWidth: 0 }}>
              <div className="list-card-title">{isAr ? ext.nameAr : ext.name}</div>
              <div className="list-card-sub mono">
                {ext.publisher} · v{ext.version} · ★ {ext.rating} ({ext.downloads})
              </div>
            </div>
            <span className={`status-pill ${ext.installed && ext.enabled ? 'ready' : 'muted'}`}>
              {ext.installed ? (ext.enabled ? t.enabled : t.disabled) : ext.category}
            </span>
          </div>
          <div style={{ fontSize: 11.5, color: 'var(--fg-muted)', lineHeight: 1.45 }}>
            {isAr ? ext.descriptionAr : ext.description}
          </div>
          <div className="row" style={{ gap: 6 }}>
            {ext.installed ? (
              <>
                <button
                  type="button"
                  className={`ide-btn sm flex-1 ${ext.enabled ? '' : 'primary'}`}
                  onClick={() => props.onToggleEnableExt(ext.id)}
                >
                  {ext.enabled ? t.disable : t.enable}
                </button>
                <button
                  type="button"
                  className="ide-btn sm danger"
                  onClick={() => props.onToggleInstallExt(ext.id)}
                >
                  {t.uninstall}
                </button>
              </>
            ) : (
              <button
                type="button"
                className="ide-btn sm primary block"
                onClick={() => props.onToggleInstallExt(ext.id)}
              >
                {t.install}
              </button>
            )}
          </div>
        </div>
      ))}
    </div>
  );
}

/* ==================== AI ASSISTANT ==================== */
function AIPanel(props: SidebarProps) {
  const { aiMessages, aiLoading, settings, t } = props;
  const [prompt, setPrompt] = useState('');
  const connected = settings.ai.provider !== 'local' && Boolean(settings.ai.apiKey.trim());

  const submit = (text?: string) => {
    const q = (text ?? prompt).trim();
    if (!q || aiLoading) return;
    setPrompt('');
    props.onAskAI(q);
  };

  return (
    <div className="ai-chat">
      <div className="row" style={{ justifyContent: 'space-between', marginBottom: 6 }}>
        <span className={`status-pill ${connected ? 'ready' : 'muted'}`}>
          <Sparkles size={11} />
          <span>{connected ? t.aiConnectedMode : t.aiLocalMode}</span>
        </span>
        <button type="button" className="ide-btn sm" onClick={props.onOpenAISettings}>
          {t.aiConfigBtn}
        </button>
      </div>

      <div className="ai-quick-row">
        {[
          { label: t.aiExplain, q: t.aiExplain },
          { label: t.aiFix, q: t.aiFix },
          { label: t.aiRefactor, q: t.aiRefactor },
          { label: t.aiTests, q: t.aiTests },
          { label: t.aiDocs, q: t.aiDocs },
        ].map((item) => (
          <button key={item.label} type="button" className="term-chip" onClick={() => submit(item.q)}>
            {item.label}
          </button>
        ))}
      </div>

      <div className="ai-messages">
        {aiMessages.map((msg) => (
          <div key={msg.id} className={`ai-bubble ${msg.role}`}>
            <div>{msg.content}</div>
            {msg.codeBlock && (
              <div className="ai-code-block">
                <div className="ai-code-head">
                  <span>{msg.codeBlock.language}</span>
                  <button
                    type="button"
                    className="ide-btn sm primary"
                    style={{ height: 22 }}
                    onClick={() => props.onInsertAICode(msg.codeBlock!.code)}
                  >
                    {t.insert}
                  </button>
                </div>
                <pre>{msg.codeBlock.code}</pre>
              </div>
            )}
          </div>
        ))}
        {aiLoading && <div className="ai-bubble assistant muted">...</div>}
      </div>

      <div className="row" style={{ paddingTop: 6, borderTop: '1px solid var(--border)' }}>
        <input
          className="ide-input flex-1"
          placeholder={t.aiPlaceholder}
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && submit()}
        />
        <button type="button" className="ide-btn primary" onClick={() => submit()} disabled={aiLoading}>
          <Send size={14} />
        </button>
      </div>
    </div>
  );
}

/* ==================== RUNTIMES ==================== */
function RuntimesPanel(props: SidebarProps) {
  const { runtimes, activeProject, settings, t } = props;
  const [envKey, setEnvKey] = useState('');
  const [envVal, setEnvVal] = useState('');
  const isAr = settings.uiLanguage === 'ar';

  const totalBytes = useMemo(
    () => activeProject.files.reduce((sum, f) => sum + f.content.length, 0),
    [activeProject.files]
  );

  return (
    <div className="col" style={{ gap: 10 }}>
      {/* Resource stats */}
      <div className="list-card">
        <div className="list-card-title">{t.systemStats}</div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 6, textAlign: 'center' }}>
          <div>
            <div style={{ fontWeight: 700, color: 'var(--accent)' }}>{activeProject.files.length}</div>
            <div className="list-card-sub">{t.filesCount}</div>
          </div>
          <div>
            <div style={{ fontWeight: 700, color: 'var(--success)' }}>
              {Math.max(1, Math.round(totalBytes / 1024))} KB
            </div>
            <div className="list-card-sub">{t.storage}</div>
          </div>
          <div>
            <div style={{ fontWeight: 700, color: 'var(--warning)' }}>
              {runtimes.find((r) => r.id === activeProject.activeRuntimeId)?.memoryMb ?? 24} MB
            </div>
            <div className="list-card-sub">{t.memory}</div>
          </div>
        </div>
      </div>

      {/* Runtimes list */}
      <div>
        <div className="sidebar-section-title">
          <span>{t.activeRuntime}</span>
        </div>
        {runtimes.map((rt) => {
          const isSelected = rt.id === activeProject.activeRuntimeId;
          return (
            <div
              key={rt.id}
              className="list-card"
              style={isSelected ? { borderColor: 'var(--accent)' } : undefined}
            >
              <div className="list-card-header">
                <div style={{ minWidth: 0 }}>
                  <div className="list-card-title">{isAr ? rt.nameAr : rt.name}</div>
                  <div className="list-card-sub mono">
                    {rt.version} · ~{rt.memoryMb} MB
                  </div>
                </div>
                <span className={`status-pill ${rt.installed ? 'ready' : 'muted'}`}>
                  {isSelected ? 'ACTIVE' : rt.installed ? t.ready : t.available}
                </span>
              </div>
              <div style={{ fontSize: 11.5, color: 'var(--fg-muted)' }}>
                {isAr ? rt.descriptionAr : rt.description}
              </div>
              <div className="row">
                {rt.installed ? (
                  <button
                    type="button"
                    className={`ide-btn sm flex-1 ${isSelected ? '' : 'primary'}`}
                    onClick={() => props.onSelectRuntime(rt.id)}
                  >
                    {isSelected ? t.enabled : t.apply}
                  </button>
                ) : (
                  <button
                    type="button"
                    className="ide-btn sm primary flex-1"
                    onClick={() => props.onToggleInstallRuntime(rt.id)}
                  >
                    {t.install}
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* .env manager */}
      <div>
        <div className="sidebar-section-title">
          <span>{t.envVariables}</span>
        </div>
        <div className="col" style={{ gap: 5, marginBottom: 6 }}>
          <input
            className="ide-input ltr"
            placeholder={t.envKeyPlaceholder}
            value={envKey}
            onChange={(e) => setEnvKey(e.target.value)}
          />
          <div className="row">
            <input
              className="ide-input ltr flex-1"
              placeholder={t.envValuePlaceholder}
              value={envVal}
              onChange={(e) => setEnvVal(e.target.value)}
            />
            <button
              type="button"
              className="ide-btn sm primary"
              onClick={() => {
                if (!envKey.trim()) return;
                props.onSetEnv(envKey.trim(), envVal);
                setEnvKey('');
                setEnvVal('');
              }}
            >
              {t.addEnvVar}
            </button>
          </div>
        </div>
        {Object.entries(activeProject.env).map(([k, v]) => (
          <div key={k} className="file-row">
            <span className="mono" style={{ fontSize: 11, overflow: 'hidden', textOverflow: 'ellipsis' }}>
              <strong style={{ color: 'var(--warning)' }}>{k}</strong>={v}
            </span>
            <button type="button" className="icon-btn sm" onClick={() => props.onDeleteEnv(k)}>
              <Trash2 size={11} />
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
