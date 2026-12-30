import { Sparkles } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ActivityBar } from './components/ActivityBar';
import { BottomPanel } from './components/BottomPanel';
import { CodeEditor, type CodeEditorHandle } from './components/CodeEditor';
import { CommandPalette, type PaletteCommand } from './components/CommandPalette';
import { DiffViewerModal } from './components/DiffViewerModal';
import { HeaderBar } from './components/HeaderBar';
import { QuickSymbolBar } from './components/QuickSymbolBar';
import { SettingsModal } from './components/SettingsModal';
import { Sidebar } from './components/Sidebar';
import { StatusBar } from './components/StatusBar';
import { TabBar } from './components/TabBar';
import { detectLanguage } from './data/templates';
import { applyThemeToDocument, getThemeById, THEMES } from './data/themes';
import { getTranslations } from './i18n/translations';
import { askAIAssistant, getLocalInlineSuggestion } from './services/aiService';
import { evaluateWatchExpression, runJavaScriptDebugger, runPythonPreview } from './services/debuggerEngine';
import { analyzeWorkspaceDiagnostics } from './services/diagnostics';
import {
  computeGitChanges,
  createCommit,
  getBranchFileContent,
  initGitState,
} from './services/gitEngine';
import { formatCode } from './services/languages';
import {
  deleteFileFromNative,
  isNativeAndroid,
  requestNativeFilePicker,
  shareContent,
  syncFileToNative,
  syncSystemBars,
  triggerHaptic,
} from './services/nativeBridge';
import {
  createExportBackupJSON,
  loadActiveProjectId,
  loadBreakpoints,
  loadExtensions,
  loadGitStates,
  loadProjects,
  loadRuntimes,
  loadSettings,
  saveActiveProjectId,
  saveBreakpoints,
  saveExtensions,
  saveGitStates,
  saveProjects,
  saveRuntimes,
  saveSettings,
} from './services/storage';
import { runTerminalCommand } from './services/terminalEngine';
import {
  fetchRemoteBranches,
  pullFromRemote,
  pushToRemote,
  testRemoteRepo,
} from './services/remoteGit';
import type {
  ActivityView,
  AIMessage,
  BottomPanelTab,
  Breakpoint,
  DebugSession,
  ExtensionItem,
  GitRemoteConfig,
  GitState,
  IDEFile,
  IDEProject,
  IDESettings,
  OutputLogEntry,
  RuntimeConfig,
  TerminalLine,
} from './types/ide';

const INITIAL_DEBUG: DebugSession = {
  status: 'idle',
  currentLine: null,
  currentFile: null,
  frames: [],
  activeFrameIndex: 0,
  variables: {},
  logs: [],
  watchExpressions: ['tasks.length'],
  watchResults: {},
  traceSteps: [],
  stepCursor: 0,
};

function makeId(prefix = 'id'): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

export default function App() {
  const [projects, setProjects] = useState<IDEProject[]>(() => loadProjects());
  const [activeProjectId, setActiveProjectId] = useState<string>(() =>
    loadActiveProjectId(loadProjects())
  );
  const [settings, setSettings] = useState<IDESettings>(() => loadSettings());
  const [extensions, setExtensions] = useState<ExtensionItem[]>(() => loadExtensions());
  const [runtimes, setRuntimes] = useState<RuntimeConfig[]>(() => loadRuntimes());
  const [gitMap, setGitMap] = useState<Record<string, GitState>>(() => loadGitStates());
  const [breakpoints, setBreakpoints] = useState<Breakpoint[]>(() => loadBreakpoints());

  const activeProject = useMemo(
    () => projects.find((p) => p.id === activeProjectId) ?? projects[0],
    [projects, activeProjectId]
  );

  // Ensure git state exists for active project
  const gitState = useMemo(() => {
    return gitMap[activeProject.id] ?? initGitState(activeProject.files);
  }, [gitMap, activeProject]);

  // Open tabs
  const [openTabs, setOpenTabs] = useState<string[]>(() => {
    const first = activeProject.files.slice(0, 3).map((f) => f.path);
    return first;
  });
  const [activeFilePath, setActiveFilePath] = useState<string | null>(
    () => activeProject.files[0]?.path ?? null
  );
  const [dirtyPaths, setDirtyPaths] = useState<Set<string>>(() => new Set());
  const [cursor, setCursor] = useState({ line: 1, col: 1 });

  // Layout panels
  const [activeView, setActiveView] = useState<ActivityView>('explorer');
  const [sidebarOpen, setSidebarOpen] = useState<boolean>(() => window.innerWidth >= 900);
  const [panelOpen, setPanelOpen] = useState(true);
  const [panelTab, setPanelTab] = useState<BottomPanelTab>('terminal');
  const [panelHeight, setPanelHeight] = useState(195);
  const [panelMaximized, setPanelMaximized] = useState(false);

  // Modals
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [settingsTab, setSettingsTab] = useState<'appearance' | 'editor' | 'mobile' | 'ai' | 'backup'>('appearance');
  const [diffPath, setDiffPath] = useState<string | null>(null);

  // Terminal / Output / Debug / AI
  const [cwd, setCwd] = useState('');
  const [terminalLines, setTerminalLines] = useState<TerminalLine[]>([
    {
      id: 'init-1',
      type: 'system',
      text: `VeloCode Mobile IDE v1.0.0 — ${isNativeAndroid() ? 'Android APK Native Shell Ready' : 'Interactive Terminal Ready'}`,
      timestamp: Date.now(),
    },
    {
      id: 'init-2',
      type: 'info',
      text: "اكتب 'help' لعرض الأوامر المتاحة، أو 'run' لتشغيل الملف الحالي.",
      timestamp: Date.now(),
    },
  ]);
  const [outputLogs, setOutputLogs] = useState<OutputLogEntry[]>([
    {
      id: 'out-1',
      channel: 'System',
      text: 'VeloCode initialized successfully.',
      level: 'success',
      timestamp: Date.now(),
    },
  ]);
  const [debug, setDebug] = useState<DebugSession>(INITIAL_DEBUG);
  const [aiMessages, setAiMessages] = useState<AIMessage[]>([
    {
      id: 'ai-welcome',
      role: 'assistant',
      content:
        'مرحبًا! أنا مساعد VeloCode الذكي. أستطيع شرح الكود، اكتشاف الأخطاء، اقتراح اختبارات، وتوليد التوثيق فورًا. يمكنك أيضًا ربط OpenAI أو Gemini من الإعدادات.',
      timestamp: Date.now(),
    },
  ]);
  const [aiLoading, setAiLoading] = useState(false);
  const [inlineSuggestion, setInlineSuggestion] = useState<string | null>(null);
  const [gitSyncing, setGitSyncing] = useState(false);
  const [gitRemoteStatus, setGitRemoteStatus] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const editorRef = useRef<CodeEditorHandle | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const t = useMemo(() => getTranslations(settings.uiLanguage), [settings.uiLanguage]);
  const theme = useMemo(() => getThemeById(settings.themeId), [settings.themeId]);

  const enabledFeatures = useMemo(() => {
    const s = new Set<string>();
    for (const ext of extensions) {
      if (ext.installed && ext.enabled) s.add(ext.featureKey);
    }
    return s;
  }, [extensions]);

  const activeFile = useMemo(
    () => activeProject.files.find((f) => f.path === activeFilePath) ?? null,
    [activeProject.files, activeFilePath]
  );

  const openFiles = useMemo(
    () =>
      openTabs
        .map((path) => activeProject.files.find((f) => f.path === path))
        .filter((f): f is IDEFile => Boolean(f)),
    [openTabs, activeProject.files]
  );

  const diagnostics = useMemo(
    () => analyzeWorkspaceDiagnostics(activeProject.files, enabledFeatures.has('todoHighlight')),
    [activeProject.files, enabledFeatures]
  );

  const gitChanges = useMemo(
    () => computeGitChanges(gitState, activeProject.files),
    [gitState, activeProject.files]
  );

  const activeRuntime = useMemo(
    () => runtimes.find((r) => r.id === activeProject.activeRuntimeId) ?? runtimes[0],
    [runtimes, activeProject.activeRuntimeId]
  );

  const notify = useCallback((msg: string) => {
    setToast(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 2000);
  }, []);

  const appendOutput = useCallback(
    (channel: OutputLogEntry['channel'], text: string, level: OutputLogEntry['level'] = 'info') => {
      setOutputLogs((prev) => [
        ...prev.slice(-120),
        { id: makeId('out'), channel, text, level, timestamp: Date.now() },
      ]);
    },
    []
  );

  // Sync theme, document direction, and native Android status bar
  useEffect(() => {
    applyThemeToDocument(theme);
    document.documentElement.lang = settings.uiLanguage;
    document.documentElement.dir = settings.uiLanguage === 'ar' ? 'rtl' : 'ltr';
    syncSystemBars(theme.colors.header, theme.isDark);
  }, [theme, settings.uiLanguage]);

  // Persistence effects
  useEffect(() => saveProjects(projects), [projects]);
  useEffect(() => saveActiveProjectId(activeProjectId), [activeProjectId]);
  useEffect(() => saveSettings(settings), [settings]);
  useEffect(() => saveExtensions(extensions), [extensions]);
  useEffect(() => saveRuntimes(runtimes), [runtimes]);
  useEffect(() => saveGitStates(gitMap), [gitMap]);
  useEffect(() => saveBreakpoints(breakpoints), [breakpoints]);

  // Ensure initial git entry persisted
  useEffect(() => {
    if (!gitMap[activeProject.id]) {
      setGitMap((prev) => ({ ...prev, [activeProject.id]: initGitState(activeProject.files) }));
    }
  }, [activeProject.id, activeProject.files, gitMap]);

  // Register Android native file picker callback
  useEffect(() => {
    window.__velocoderOnFilePicked = (filename: string, content: string) => {
      if (!filename) return;
      createFileInProject(filename, content);
      notify(`${t.saved}: ${filename}`);
    };
    return () => {
      delete window.__velocoderOnFilePicked;
    };
  });

  // Hardware back button / Escape handling for Android UX
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === 'p') {
        e.preventDefault();
        setPaletteOpen(true);
      } else if (e.key === 'Escape') {
        if (paletteOpen) setPaletteOpen(false);
        else if (settingsOpen) setSettingsOpen(false);
        else if (diffPath) setDiffPath(null);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [paletteOpen, settingsOpen, diffPath]);

  const updateProject = useCallback(
    (projectId: string, updater: (p: IDEProject) => IDEProject) => {
      setProjects((prev) => prev.map((p) => (p.id === projectId ? updater(p) : p)));
    },
    []
  );

  const openFile = useCallback((path: string) => {
    setOpenTabs((prev) => (prev.includes(path) ? prev : [...prev, path]));
    setActiveFilePath(path);
    setInlineSuggestion(null);
    if (window.innerWidth < 900) setSidebarOpen(false);
  }, []);

  const closeTab = useCallback(
    (path: string) => {
      setOpenTabs((prev) => {
        const next = prev.filter((p) => p !== path);
        if (activeFilePath === path) {
          setActiveFilePath(next[next.length - 1] ?? null);
        }
        return next;
      });
    },
    [activeFilePath]
  );

  const createFileInProject = useCallback(
    (rawPath: string, content = '') => {
      const clean = rawPath.replace(/^\/+/, '');
      if (!clean) return;
      const existing = activeProject.files.find((f) => f.path === clean);
      if (existing) {
        openFile(existing.path);
        return;
      }
      const newFile: IDEFile = {
        id: makeId('file'),
        path: clean,
        name: clean.split('/').pop() || clean,
        language: detectLanguage(clean),
        content,
        modifiedAt: Date.now(),
      };
      updateProject(activeProject.id, (p) => ({
        ...p,
        updatedAt: Date.now(),
        files: [...p.files, newFile],
      }));
      syncFileToNative(activeProject.id, clean, content);
      openFile(clean);
      appendOutput('System', `Created ${clean}`, 'success');
    },
    [activeProject, updateProject, openFile, appendOutput]
  );

  const deleteFileInProject = useCallback(
    (path: string) => {
      updateProject(activeProject.id, (p) => ({
        ...p,
        updatedAt: Date.now(),
        files: p.files.filter((f) => f.path !== path),
      }));
      deleteFileFromNative(activeProject.id, path);
      closeTab(path);
      appendOutput('System', `Deleted ${path}`, 'warn');
    },
    [activeProject.id, updateProject, closeTab, appendOutput]
  );

  const renameFileInProject = useCallback(
    (oldPath: string, newPath: string) => {
      const clean = newPath.replace(/^\/+/, '');
      if (!clean || clean === oldPath) return;
      updateProject(activeProject.id, (p) => ({
        ...p,
        updatedAt: Date.now(),
        files: p.files.map((f) =>
          f.path === oldPath
            ? {
                ...f,
                path: clean,
                name: clean.split('/').pop() || clean,
                language: detectLanguage(clean),
                modifiedAt: Date.now(),
              }
            : f
        ),
      }));
      setOpenTabs((prev) => prev.map((p) => (p === oldPath ? clean : p)));
      if (activeFilePath === oldPath) setActiveFilePath(clean);
    },
    [activeProject.id, updateProject, activeFilePath]
  );

  const handleFileContentChange = useCallback(
    (value: string) => {
      if (!activeFilePath) return;
      updateProject(activeProject.id, (p) => ({
        ...p,
        updatedAt: Date.now(),
        files: p.files.map((f) =>
          f.path === activeFilePath ? { ...f, content: value, modifiedAt: Date.now() } : f
        ),
      }));
      if (settings.autoSave) {
        syncFileToNative(activeProject.id, activeFilePath, value);
      } else {
        setDirtyPaths((prev) => new Set(prev).add(activeFilePath));
      }
    },
    [activeFilePath, activeProject.id, updateProject, settings.autoSave]
  );

  const handleSave = useCallback(() => {
    if (!activeFile) return;
    let content = activeFile.content;
    if (settings.formatOnSave && enabledFeatures.has('formatter')) {
      content = formatCode(content, activeFile.language, settings.tabSize);
      updateProject(activeProject.id, (p) => ({
        ...p,
        files: p.files.map((f) => (f.path === activeFile.path ? { ...f, content } : f)),
      }));
    }
    syncFileToNative(activeProject.id, activeFile.path, content);
    setDirtyPaths((prev) => {
      const next = new Set(prev);
      next.delete(activeFile.path);
      return next;
    });
    triggerHaptic('light', settings.hapticsEnabled);
    notify(t.saved);
  }, [activeFile, activeProject.id, settings, enabledFeatures, updateProject, notify, t.saved]);

  const handleFormat = useCallback(() => {
    if (!activeFile) return;
    const formatted = formatCode(activeFile.content, activeFile.language, settings.tabSize);
    updateProject(activeProject.id, (p) => ({
      ...p,
      files: p.files.map((f) =>
        f.path === activeFile.path ? { ...f, content: formatted, modifiedAt: Date.now() } : f
      ),
    }));
    syncFileToNative(activeProject.id, activeFile.path, formatted);
    triggerHaptic('light', settings.hapticsEnabled);
    notify(t.formatted);
  }, [activeFile, activeProject.id, settings.tabSize, settings.hapticsEnabled, updateProject, notify, t.formatted]);

  const handleToggleBreakpoint = useCallback((filePath: string, line: number) => {
    setBreakpoints((prev) => {
      const exists = prev.find((b) => b.filePath === filePath && b.line === line);
      if (exists) return prev.filter((b) => !(b.filePath === filePath && b.line === line));
      return [...prev, { filePath, line, enabled: true }];
    });
    triggerHaptic('light', settings.hapticsEnabled);
  }, [settings.hapticsEnabled]);

  const applyDebugStep = useCallback(
    (session: DebugSession, nextIdx: number): DebugSession => {
      const step = session.traceSteps[nextIdx];
      if (!step) return session;
      const watchResults: Record<string, string> = {};
      for (const expr of session.watchExpressions) {
        watchResults[expr] = evaluateWatchExpression(expr, step.variables);
      }
      return {
        ...session,
        stepCursor: nextIdx,
        currentLine: step.line,
        variables: step.variables,
        frames: step.stack.map((name) => ({ name, line: step.line, variables: step.variables })),
        watchResults,
      };
    },
    []
  );

  const handleRunFile = useCallback(
    (targetPath?: string) => {
      const target = targetPath
        ? activeProject.files.find((f) => f.path === targetPath)
        : activeFile;
      if (!target) return;
      setPanelOpen(true);
      triggerHaptic('medium', settings.hapticsEnabled);

      if (target.language === 'html' || target.language === 'css' || target.language === 'markdown') {
        setPanelTab('preview');
        appendOutput('Runtime', `Previewing ${target.path}`, 'success');
        return;
      }

      if (target.language === 'json') {
        try {
          JSON.parse(target.content);
          appendOutput('Runtime', `✓ ${target.path} is valid JSON.`, 'success');
        } catch (err) {
          appendOutput('Runtime', `✗ ${err instanceof Error ? err.message : String(err)}`, 'error');
        }
        setPanelTab('output');
        return;
      }

      if (target.language === 'python') {
        const logs = runPythonPreview(target);
        setDebug((prev) => ({ ...prev, logs }));
        setPanelTab('debug');
        appendOutput('Runtime', `Analyzed Python script ${target.path}`, 'info');
        return;
      }

      if (target.language === 'shell') {
        setPanelTab('terminal');
        const lines = target.content.split('\n').filter((l) => l.trim() && !l.trim().startsWith('#'));
        lines.slice(0, 20).forEach((l) => handleTerminalCommand(l));
        return;
      }

      // Default: run JS in debugger/runner
      const res = runJavaScriptDebugger(target, breakpoints, activeProject.env);
      const initialStepIdx = res.hitBreakpointIndex ?? 0;
      const baseSession: DebugSession = {
        ...debug,
        status: res.hitBreakpointIndex !== null ? 'paused' : 'stopped',
        currentFile: target.path,
        logs: res.logs,
        traceSteps: res.steps,
        variables: res.finalVariables,
        stepCursor: initialStepIdx,
        currentLine: res.hitBreakpointIndex !== null ? res.steps[initialStepIdx]?.line ?? null : null,
        frames: res.hitBreakpointIndex !== null
          ? (res.steps[initialStepIdx]?.stack ?? ['<global>']).map((n) => ({
              name: n,
              line: res.steps[initialStepIdx]?.line ?? 1,
              variables: res.finalVariables,
            }))
          : [],
      };
      const watchResults: Record<string, string> = {};
      for (const expr of baseSession.watchExpressions) {
        watchResults[expr] = evaluateWatchExpression(expr, baseSession.variables);
      }
      setDebug({ ...baseSession, watchResults });
      setPanelTab('debug');
      appendOutput(
        'Runtime',
        res.error ? `Error in ${target.name}: ${res.error}` : `Ran ${target.name} successfully`,
        res.error ? 'error' : 'success'
      );
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [activeProject, activeFile, breakpoints, debug, settings.hapticsEnabled, appendOutput]
  );

  // Git helpers
  const updateGit = useCallback(
    (updater: (g: GitState) => GitState) => {
      setGitMap((prev) => {
        const curr = prev[activeProject.id] ?? initGitState(activeProject.files);
        return { ...prev, [activeProject.id]: updater(curr) };
      });
    },
    [activeProject.id, activeProject.files]
  );

  const handleGitCommit = useCallback(
    (message: string) => {
      updateGit((g) => createCommit(g, activeProject.files, message));
      appendOutput('Git', `Committed: ${message}`, 'success');
      notify(`Git: ${message}`);
    },
    [updateGit, activeProject.files, appendOutput, notify]
  );

  const handleGitCheckout = useCallback(
    (branch: string, create: boolean) => {
      updateGit((g) => {
        if (create) {
          const headId = g.branchHeads[g.currentBranch];
          return {
            ...g,
            currentBranch: branch,
            branches: g.branches.includes(branch) ? g.branches : [...g.branches, branch],
            branchHeads: { ...g.branchHeads, [branch]: headId },
          };
        }
        return { ...g, currentBranch: branch };
      });
      notify(`Branch: ${branch}`);
    },
    [updateGit, notify]
  );

  const handleTerminalCommand = useCallback(
    (command: string) => {
      setTerminalLines((prev) => [
        ...prev.slice(-180),
        { id: makeId('t-in'), type: 'input', text: `${activeProject.name}${cwd ? '/' + cwd : ''} $ ${command}`, timestamp: Date.now() },
      ]);
      const result = runTerminalCommand(command, {
        project: activeProject,
        git: gitState,
        cwd,
        useNativeShell: settings.useNativeShell,
        onCreateFile: createFileInProject,
        onDeleteFile: deleteFileInProject,
        onOpenFile: openFile,
        onRunActive: handleRunFile,
        onClear: () => setTerminalLines([]),
        onSetCwd: setCwd,
        onGitCommit: handleGitCommit,
        onGitCheckout: handleGitCheckout,
        onSetEnv: (k, v) =>
          updateProject(activeProject.id, (p) => ({ ...p, env: { ...p.env, [k]: v } })),
      });
      if (result.lines.length > 0) {
        setTerminalLines((prev) => [
          ...prev.slice(-180),
          ...result.lines.map((l) => ({ id: makeId('t-out'), ...l, timestamp: Date.now() })),
        ]);
      }
    },
    [
      activeProject,
      gitState,
      cwd,
      settings.useNativeShell,
      createFileInProject,
      deleteFileInProject,
      openFile,
      handleRunFile,
      handleGitCommit,
      handleGitCheckout,
      updateProject,
    ]
  );

  const handleAskAI = useCallback(
    async (prompt: string) => {
      const userMsg: AIMessage = { id: makeId('u'), role: 'user', content: prompt, timestamp: Date.now() };
      setAiMessages((prev) => [...prev, userMsg]);
      setAiLoading(true);
      try {
        const reply = await askAIAssistant(prompt, aiMessages, activeFile, settings.ai, settings.uiLanguage);
        setAiMessages((prev) => [
          ...prev,
          { id: makeId('a'), role: 'assistant', content: reply.content, codeBlock: reply.codeBlock, timestamp: Date.now() },
        ]);
      } finally {
        setAiLoading(false);
      }
    },
    [aiMessages, activeFile, settings.ai, settings.uiLanguage]
  );

  const handleTriggerInlineAI = useCallback(() => {
    if (!activeFile) return;
    const before = editorRef.current?.getTextBeforeCursor() ?? activeFile.content.slice(0, 120);
    const suggestion = getLocalInlineSuggestion(before, activeFile.language);
    if (suggestion) {
      setInlineSuggestion(suggestion);
    } else {
      setActiveView('ai');
      setSidebarOpen(true);
      handleAskAI(t.aiExplain);
    }
  }, [activeFile, handleAskAI, t.aiExplain]);

  const handleGitTestRemote = useCallback(async () => {
    const remote = gitState.remote;
    if (!remote?.repo.trim()) return;
    setGitSyncing(true);
    setGitRemoteStatus(null);
    try {
      const info = await testRemoteRepo(remote);
      const branches = await fetchRemoteBranches(remote).catch(() => [info.defaultBranch]);
      updateGit((g) => ({
        ...g,
        branches: Array.from(new Set([...g.branches, ...branches])),
        remote: {
          ...remote,
          branch: remote.branch.trim() || info.defaultBranch,
          lastSyncedAt: Date.now(),
        },
      }));
      const msg = `✓ ${info.fullName} (${info.isPrivate ? 'private' : 'public'}${info.canPush ? ', push ✓' : ', read-only'})`;
      setGitRemoteStatus(msg);
      appendOutput('Git', msg, 'success');
      notify(msg);
    } catch (err) {
      const msg = `✗ ${err instanceof Error ? err.message : String(err)}`;
      setGitRemoteStatus(msg);
      appendOutput('Git', msg, 'error');
      notify(msg);
    } finally {
      setGitSyncing(false);
    }
  }, [gitState.remote, updateGit, appendOutput, notify]);

  const handleGitPull = useCallback(async () => {
    const remote = gitState.remote;
    if (!remote?.repo.trim()) return;
    setGitSyncing(true);
    setGitRemoteStatus(null);
    try {
      const result = await pullFromRemote(remote);
      const pulledEntries = Object.entries(result.files);
      updateProject(activeProject.id, (p) => {
        const byPath = new Map(p.files.map((f) => [f.path, f]));
        const now = Date.now();
        for (const [path, content] of pulledEntries) {
          const existing = byPath.get(path);
          byPath.set(path, {
            id: existing?.id ?? makeId('file'),
            path,
            name: path.split('/').pop() || path,
            language: detectLanguage(path),
            content,
            modifiedAt: now,
          });
          syncFileToNative(activeProject.id, path, content);
        }
        return { ...p, updatedAt: now, files: Array.from(byPath.values()) };
      });
      updateGit((g) => {
        const nextSnap = { ...result.files };
        const commitId = result.commitSha;
        const pulledCommit = {
          id: commitId,
          shortHash: commitId.slice(0, 7),
          message: `Pull from ${remote.repo}@${result.branch}`,
          author: 'GitHub Remote',
          branch: result.branch,
          timestamp: Date.now(),
          snapshot: nextSnap,
          parentId: g.branchHeads[g.currentBranch] ?? null,
        };
        return {
          ...g,
          currentBranch: result.branch,
          branches: g.branches.includes(result.branch) ? g.branches : [...g.branches, result.branch],
          branchHeads: { ...g.branchHeads, [result.branch]: commitId },
          commits: [pulledCommit, ...g.commits.filter((c) => c.id !== commitId)].slice(0, 100),
          stagedPaths: [],
          remote: {
            ...remote,
            branch: result.branch,
            lastSyncedAt: Date.now(),
            lastRemoteSha: commitId,
          },
        };
      });
      if (!activeFilePath && pulledEntries[0]) {
        openFile(pulledEntries[0][0]);
      }
      const msg = `↓ Pulled ${result.fileCount} files from ${result.branch} (${result.commitSha.slice(0, 7)})`;
      setGitRemoteStatus(msg);
      appendOutput('Git', msg, 'success');
      notify(msg);
    } catch (err) {
      const msg = `✗ Pull failed: ${err instanceof Error ? err.message : String(err)}`;
      setGitRemoteStatus(msg);
      appendOutput('Git', msg, 'error');
      notify(msg);
    } finally {
      setGitSyncing(false);
    }
  }, [gitState.remote, activeProject.id, activeFilePath, updateProject, updateGit, openFile, appendOutput, notify]);

  const handleGitPush = useCallback(
    async (message: string) => {
      const remote = gitState.remote;
      if (!remote?.repo.trim()) return;
      setGitSyncing(true);
      setGitRemoteStatus(null);
      try {
        const res = await pushToRemote(remote, activeProject.files, message);
        updateGit((g) => ({
          ...createCommit(g, activeProject.files, message),
          remote: {
            ...remote,
            branch: res.branch,
            lastSyncedAt: Date.now(),
            lastRemoteSha: res.commitSha,
          },
        }));
        const msg = `↑ Pushed ${res.shortHash} → ${res.branch}`;
        setGitRemoteStatus(msg);
        appendOutput('Git', `${msg} (${res.url})`, 'success');
        notify(msg);
      } catch (err) {
        const msg = `✗ Push failed: ${err instanceof Error ? err.message : String(err)}`;
        setGitRemoteStatus(msg);
        appendOutput('Git', msg, 'error');
        notify(msg);
      } finally {
        setGitSyncing(false);
      }
    },
    [gitState.remote, activeProject.files, updateGit, appendOutput, notify]
  );

  const handleExportBackup = useCallback(() => {
    const json = createExportBackupJSON({ projects, settings, extensions, runtimes });
    if (shareContent('VeloCode Backup JSON', json)) {
      notify(t.copied);
      return;
    }
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `velocoder-backup-${Date.now()}.json`;
    a.click();
    URL.revokeObjectURL(url);
    notify(t.saved);
  }, [projects, settings, extensions, runtimes, notify, t.copied, t.saved]);

  const handleImportFile = useCallback(() => {
    if (requestNativeFilePicker()) return;
    fileInputRef.current?.click();
  }, []);

  const paletteCommands: PaletteCommand[] = useMemo(
    () => [
      { id: 'cmd-run', label: t.run, hint: 'Runtime', action: () => handleRunFile() },
      { id: 'cmd-format', label: t.format, hint: 'Prettier', action: handleFormat },
      { id: 'cmd-save', label: t.save, hint: 'Ctrl+S', action: handleSave },
      { id: 'cmd-terminal', label: t.terminal, hint: 'Panel', action: () => { setPanelOpen(true); setPanelTab('terminal'); } },
      { id: 'cmd-preview', label: t.livePreview, hint: 'HTML/MD', action: () => { setPanelOpen(true); setPanelTab('preview'); } },
      { id: 'cmd-ai', label: t.aiAssistant, hint: 'AI', action: () => { setActiveView('ai'); setSidebarOpen(true); } },
      { id: 'cmd-git', label: t.sourceControl, hint: 'Git', action: () => { setActiveView('git'); setSidebarOpen(true); } },
      { id: 'cmd-debug', label: t.runAndDebug, hint: 'Debug', action: () => { setActiveView('debug'); setSidebarOpen(true); } },
      { id: 'cmd-ext', label: t.extensionsMarketplace, hint: 'Plugins', action: () => { setActiveView('extensions'); setSidebarOpen(true); } },
      { id: 'cmd-rt', label: t.runtimeManager, hint: '.env', action: () => { setActiveView('runtimes'); setSidebarOpen(true); } },
      { id: 'cmd-settings', label: t.customization, hint: 'Settings', action: () => setSettingsOpen(true) },
      ...THEMES.map((th) => ({
        id: `theme-${th.id}`,
        label: `${t.theme}: ${settings.uiLanguage === 'ar' ? th.nameAr : th.name}`,
        hint: 'Theme',
        action: () => setSettings((s) => ({ ...s, themeId: th.id })),
      })),
    ],
    [t, handleRunFile, handleFormat, handleSave, settings.uiLanguage]
  );

  const errorCount = diagnostics.filter((d) => d.severity === 'error').length;
  const warningCount = diagnostics.filter((d) => d.severity === 'warning').length;

  const diffOldContent = diffPath ? getBranchFileContent(gitState, diffPath) ?? '' : '';
  const diffNewContent = diffPath
    ? activeProject.files.find((f) => f.path === diffPath)?.content ?? ''
    : '';

  const activityBarNode = (
    <ActivityBar
      activeView={activeView}
      sidebarOpen={sidebarOpen}
      position={settings.activityBarPosition}
      gitChangesCount={gitChanges.length}
      problemsCount={errorCount}
      t={t}
      onSelect={(view) => {
        if (sidebarOpen && activeView === view) {
          setSidebarOpen(false);
        } else {
          setActiveView(view);
          setSidebarOpen(true);
        }
        triggerHaptic('light', settings.hapticsEnabled);
      }}
      onOpenSettings={() => setSettingsOpen(true)}
    />
  );

  return (
    <div className="ide-shell">
      <input
        ref={fileInputRef}
        type="file"
        style={{ display: 'none' }}
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (!f) return;
          const reader = new FileReader();
          reader.onload = () => {
            createFileInProject(f.name, String(reader.result ?? ''));
            notify(`${t.saved}: ${f.name}`);
          };
          reader.readAsText(f);
          e.target.value = '';
        }}
      />

      <HeaderBar
        projectName={activeProject.name}
        branch={gitState.currentBranch}
        panelOpen={panelOpen}
        canRun={Boolean(activeFile)}
        t={t}
        onToggleSidebar={() => setSidebarOpen((v) => !v)}
        onOpenPalette={() => setPaletteOpen(true)}
        onRun={() => handleRunFile()}
        onFormat={handleFormat}
        onOpenAI={() => {
          setActiveView('ai');
          setSidebarOpen(true);
        }}
        onTogglePanel={() => setPanelOpen((v) => !v)}
        onOpenSettings={() => {
          setSettingsTab('appearance');
          setSettingsOpen(true);
        }}
      />

      <div className={`ide-body pos-${settings.activityBarPosition}`}>
        {settings.activityBarPosition !== 'bottom' && activityBarNode}

        {sidebarOpen && (
          <>
            <div className="sidebar-backdrop" onClick={() => setSidebarOpen(false)} />
            <Sidebar
              activeView={activeView}
              projects={projects}
              activeProject={activeProject}
              activeFile={activeFile}
              git={gitState}
              debug={debug}
              breakpoints={breakpoints}
              extensions={extensions}
              runtimes={runtimes}
              aiMessages={aiMessages}
              aiLoading={aiLoading}
              settings={settings}
              t={t}
              onCloseMobile={() => setSidebarOpen(false)}
              onSelectProject={(id) => {
                setActiveProjectId(id);
                const nextProj = projects.find((p) => p.id === id);
                if (nextProj) {
                  setOpenTabs(nextProj.files.slice(0, 3).map((f) => f.path));
                  setActiveFilePath(nextProj.files[0]?.path ?? null);
                }
                setCwd('');
              }}
              onCreateProject={(name) => {
                const newProj: IDEProject = {
                  id: makeId('proj'),
                  name,
                  description: '',
                  createdAt: Date.now(),
                  updatedAt: Date.now(),
                  activeRuntimeId: 'rt-js',
                  env: { APP_ENV: 'development' },
                  files: [
                    {
                      id: makeId('f'),
                      path: 'index.js',
                      name: 'index.js',
                      language: 'javascript',
                      modifiedAt: Date.now(),
                      content: `// ${name}\nconsole.log("Hello from ${name}!");\n`,
                    },
                  ],
                };
                setProjects((prev) => [newProj, ...prev]);
                setActiveProjectId(newProj.id);
                setOpenTabs(['index.js']);
                setActiveFilePath('index.js');
                notify(name);
              }}
              onOpenFile={openFile}
              onCreateFile={(path) => createFileInProject(path, '')}
              onDeleteFile={deleteFileInProject}
              onRenameFile={renameFileInProject}
              onDuplicateFile={(path) => {
                const orig = activeProject.files.find((f) => f.path === path);
                if (orig) createFileInProject(`${path}.copy`, orig.content);
              }}
              onImportFile={handleImportFile}
              onExportProject={handleExportBackup}
              onJumpToFileLine={(path, line) => {
                openFile(path);
                window.setTimeout(() => editorRef.current?.jumpToLine(line), 60);
              }}
              onReplaceAllInProject={(query, replacement, caseSensitive) => {
                let count = 0;
                const flags = caseSensitive ? 'g' : 'gi';
                const escaped = query.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
                const re = new RegExp(escaped, flags);
                updateProject(activeProject.id, (p) => ({
                  ...p,
                  files: p.files.map((f) => {
                    const hits = f.content.match(re);
                    if (!hits) return f;
                    count += hits.length;
                    return { ...f, content: f.content.replace(re, replacement), modifiedAt: Date.now() };
                  }),
                }));
                return count;
              }}
              onGitStage={(path) =>
                updateGit((g) => ({
                  ...g,
                  stagedPaths: g.stagedPaths.includes(path) ? g.stagedPaths : [...g.stagedPaths, path],
                }))
              }
              onGitUnstage={(path) =>
                updateGit((g) => ({ ...g, stagedPaths: g.stagedPaths.filter((p) => p !== path) }))
              }
              onGitStageAll={() =>
                updateGit((g) => ({ ...g, stagedPaths: gitChanges.map((c) => c.path) }))
              }
              onGitUnstageAll={() => updateGit((g) => ({ ...g, stagedPaths: [] }))}
              onGitCommit={handleGitCommit}
              onGitCheckout={handleGitCheckout}
              onGitDiscard={(path) => {
                const original = getBranchFileContent(gitState, path);
                if (original === undefined) {
                  deleteFileInProject(path);
                } else {
                  updateProject(activeProject.id, (p) => ({
                    ...p,
                    files: p.files.map((f) => (f.path === path ? { ...f, content: original } : f)),
                  }));
                }
                notify(`Reverted ${path}`);
              }}
              onGitViewDiff={(path) => setDiffPath(path)}
              onGitUpdateRemote={(remote: GitRemoteConfig) =>
                updateGit((g) => ({ ...g, remote }))
              }
              onGitPull={handleGitPull}
              onGitPush={handleGitPush}
              onGitTestRemote={handleGitTestRemote}
              gitSyncing={gitSyncing}
              gitRemoteStatus={gitRemoteStatus}
              onDebugStart={() => handleRunFile()}
              onDebugStop={() => setDebug((d) => ({ ...d, status: 'idle', currentLine: null, frames: [] }))}
              onDebugStepNext={() =>
                setDebug((d) =>
                  d.traceSteps.length ? applyDebugStep(d, Math.min(d.traceSteps.length - 1, d.stepCursor + 1)) : d
                )
              }
              onDebugStepBack={() =>
                setDebug((d) => (d.traceSteps.length ? applyDebugStep(d, Math.max(0, d.stepCursor - 1)) : d))
              }
              onDebugContinue={() =>
                setDebug((d) => ({
                  ...d,
                  status: 'stopped',
                  currentLine: null,
                  stepCursor: Math.max(0, d.traceSteps.length - 1),
                }))
              }
              onToggleBreakpoint={handleToggleBreakpoint}
              onAddWatch={(expr) =>
                setDebug((d) => ({
                  ...d,
                  watchExpressions: d.watchExpressions.includes(expr) ? d.watchExpressions : [...d.watchExpressions, expr],
                  watchResults: { ...d.watchResults, [expr]: evaluateWatchExpression(expr, d.variables) },
                }))
              }
              onRemoveWatch={(expr) =>
                setDebug((d) => ({ ...d, watchExpressions: d.watchExpressions.filter((x) => x !== expr) }))
              }
              onToggleInstallExt={(id) => {
                setExtensions((prev) =>
                  prev.map((ext) => {
                    if (ext.id !== id) return ext;
                    const installing = !ext.installed;
                    if (installing && ext.themeId) {
                      setSettings((s) => ({ ...s, themeId: ext.themeId! }));
                    }
                    return { ...ext, installed: installing, enabled: installing };
                  })
                );
                appendOutput('Extensions', `Toggled extension ${id}`, 'info');
              }}
              onToggleEnableExt={(id) => {
                setExtensions((prev) =>
                  prev.map((ext) => {
                    if (ext.id !== id) return ext;
                    const nextEnabled = !ext.enabled;
                    if (nextEnabled && ext.themeId) {
                      setSettings((s) => ({ ...s, themeId: ext.themeId! }));
                    }
                    return { ...ext, enabled: nextEnabled };
                  })
                );
              }}
              onAskAI={handleAskAI}
              onInsertAICode={(code) => {
                if (editorRef.current) {
                  editorRef.current.insertText(code);
                  notify(t.insert);
                }
              }}
              onOpenAISettings={() => {
                setSettingsTab('ai');
                setSettingsOpen(true);
              }}
              onSelectRuntime={(id) => {
                updateProject(activeProject.id, (p) => ({ ...p, activeRuntimeId: id }));
                appendOutput('Runtime', `Switched runtime to ${id}`, 'success');
              }}
              onToggleInstallRuntime={(id) => {
                setRuntimes((prev) =>
                  prev.map((r) => (r.id === id ? { ...r, installed: true, status: 'ready' } : r))
                );
                appendOutput('Runtime', `Installed runtime ${id}`, 'success');
              }}
              onSetEnv={(k, v) =>
                updateProject(activeProject.id, (p) => ({ ...p, env: { ...p.env, [k]: v } }))
              }
              onDeleteEnv={(k) =>
                updateProject(activeProject.id, (p) => {
                  const nextEnv = { ...p.env };
                  delete nextEnv[k];
                  return { ...p, env: nextEnv };
                })
              }
            />
          </>
        )}

        <main className="ide-center">
          <TabBar
            openFiles={openFiles}
            activeFilePath={activeFilePath}
            dirtyPaths={dirtyPaths}
            showBreadcrumbs={settings.showBreadcrumbs}
            onSelect={openFile}
            onClose={closeTab}
          />

          <div className="editor-region">
            {activeFile ? (
              <CodeEditor
                ref={editorRef}
                file={activeFile}
                allFiles={activeProject.files}
                theme={theme}
                settings={settings}
                breakpoints={breakpoints}
                activeDebugLine={debug.currentFile === activeFile.path ? debug.currentLine : null}
                enabledFeatures={enabledFeatures}
                onChange={handleFileContentChange}
                onCursorChange={setCursor}
                onToggleBreakpoint={(ln) => handleToggleBreakpoint(activeFile.path, ln)}
                onSaveShortcut={handleSave}
              />
            ) : (
              <div className="welcome-view">
                <img src="./icon.png" alt="VeloCode" className="welcome-logo" />
                <h2 style={{ margin: 0 }}>{t.welcomeTitle}</h2>
                <p className="muted" style={{ margin: 0, maxWidth: 320 }}>
                  {t.welcomeSubtitle}
                </p>
                <div className="row" style={{ marginTop: 8 }}>
                  <button
                    type="button"
                    className="ide-btn primary"
                    onClick={() => createFileInProject('main.js', '// Start coding!\nconsole.log("Hello VeloCode");\n')}
                  >
                    {t.newFile}
                  </button>
                  <button type="button" className="ide-btn" onClick={() => setPaletteOpen(true)}>
                    {t.openCommandPalette}
                  </button>
                </div>
              </div>
            )}

            {inlineSuggestion && (
              <div className="ai-ghost-bar">
                <Sparkles size={13} style={{ color: 'var(--accent)', flexShrink: 0 }} />
                <span className="ai-ghost-code">{inlineSuggestion.replace(/\n/g, ' ↵ ')}</span>
                <div className="row">
                  <button
                    type="button"
                    className="ide-btn sm primary"
                    onClick={() => {
                      editorRef.current?.insertText(inlineSuggestion);
                      setInlineSuggestion(null);
                    }}
                  >
                    {t.aiAccept}
                  </button>
                  <button type="button" className="ide-btn sm" onClick={() => setInlineSuggestion(null)}>
                    {t.aiDismiss}
                  </button>
                </div>
              </div>
            )}

            {activeFile && settings.showQuickSymbolBar && (
              <QuickSymbolBar
                symbols={settings.quickSymbols}
                emmetEnabled={enabledFeatures.has('emmet')}
                t={t}
                onInsert={(txt) => editorRef.current?.insertText(txt)}
                onUndo={() => editorRef.current?.undo()}
                onRedo={() => editorRef.current?.redo()}
                onSave={handleSave}
                onFind={() => editorRef.current?.openSearch()}
                onEmmet={() => {
                  const ok = editorRef.current?.expandEmmet();
                  if (!ok) notify('Emmet: e.g. ! or div.card>h2+p');
                }}
                onAISuggest={handleTriggerInlineAI}
              />
            )}
          </div>

          {panelOpen && (
            <BottomPanel
              activeTab={panelTab}
              height={panelHeight}
              maximized={panelMaximized}
              cwd={cwd}
              terminalLines={terminalLines}
              terminalFontSize={settings.terminalFontSize}
              diagnostics={diagnostics}
              outputLogs={outputLogs}
              debugLogs={debug.logs}
              project={activeProject}
              activeFile={activeFile}
              t={t}
              onSelectTab={setPanelTab}
              onResize={setPanelHeight}
              onToggleMaximize={() => setPanelMaximized((v) => !v)}
              onClose={() => setPanelOpen(false)}
              onRunCommand={handleTerminalCommand}
              onClearTerminal={() => setTerminalLines([])}
              onClearOutput={() => setOutputLogs([])}
              onClearDebug={() => setDebug((d) => ({ ...d, logs: [] }))}
              onJumpToDiagnostic={(filePath, line) => {
                openFile(filePath);
                window.setTimeout(() => editorRef.current?.jumpToLine(line), 60);
              }}
            />
          )}
        </main>
      </div>

      {settings.activityBarPosition === 'bottom' && activityBarNode}

      {settings.showStatusBar && (
        <StatusBar
          branch={gitState.currentBranch}
          errorsCount={errorCount}
          warningsCount={warningCount}
          cursor={cursor}
          language={activeFile?.language ?? null}
          runtimeName={activeRuntime?.name ?? 'JS'}
          themeName={theme.name}
          onBranchClick={() => { setActiveView('git'); setSidebarOpen(true); }}
          onProblemsClick={() => { setPanelOpen(true); setPanelTab('problems'); }}
          onRuntimeClick={() => { setActiveView('runtimes'); setSidebarOpen(true); }}
          onThemeClick={() => { setSettingsTab('appearance'); setSettingsOpen(true); }}
        />
      )}

      <CommandPalette
        open={paletteOpen}
        files={activeProject.files}
        commands={paletteCommands}
        t={t}
        onClose={() => setPaletteOpen(false)}
        onOpenFile={openFile}
      />

      <SettingsModal
        open={settingsOpen}
        initialTab={settingsTab}
        settings={settings}
        t={t}
        onChange={setSettings}
        onExportBackup={handleExportBackup}
        onClose={() => setSettingsOpen(false)}
      />

      <DiffViewerModal
        open={Boolean(diffPath)}
        filePath={diffPath ?? ''}
        oldContent={diffOldContent}
        newContent={diffNewContent}
        t={t}
        onClose={() => setDiffPath(null)}
      />

      {toast && <div className="toast">{toast}</div>}
    </div>
  );
}
