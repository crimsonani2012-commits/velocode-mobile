export type UILanguage = 'ar' | 'en';

export type ActivityView =
  | 'explorer'
  | 'search'
  | 'git'
  | 'debug'
  | 'extensions'
  | 'ai'
  | 'runtimes';

export type BottomPanelTab =
  | 'terminal'
  | 'problems'
  | 'output'
  | 'debug'
  | 'preview';

export type ActivityBarPosition = 'bottom' | 'left' | 'right';

export type SupportedLanguage =
  | 'javascript'
  | 'typescript'
  | 'jsx'
  | 'tsx'
  | 'python'
  | 'html'
  | 'css'
  | 'json'
  | 'java'
  | 'kotlin'
  | 'cpp'
  | 'c'
  | 'rust'
  | 'go'
  | 'php'
  | 'sql'
  | 'markdown'
  | 'xml'
  | 'shell'
  | 'yaml'
  | 'env'
  | 'plaintext';

export interface IDEFile {
  id: string;
  path: string; // relative path like "src/app.js"
  name: string;
  content: string;
  language: SupportedLanguage;
  modifiedAt: number;
}

export interface IDEProject {
  id: string;
  name: string;
  description: string;
  createdAt: number;
  updatedAt: number;
  files: IDEFile[];
  env: Record<string, string>;
  activeRuntimeId: string;
}

export interface GitFileChange {
  path: string;
  status: 'modified' | 'added' | 'deleted' | 'untracked';
  staged: boolean;
}

export interface GitCommit {
  id: string;
  shortHash: string;
  message: string;
  author: string;
  branch: string;
  timestamp: number;
  snapshot: Record<string, string>; // path -> content
  parentId: string | null;
}

export interface GitRemoteConfig {
  repo: string; // "owner/repo"
  branch: string;
  token: string;
  apiBase: string;
  lastSyncedAt?: number;
  lastRemoteSha?: string;
}

export interface GitState {
  currentBranch: string;
  branches: string[];
  branchHeads: Record<string, string>; // branch -> commitId
  commits: GitCommit[];
  stagedPaths: string[];
  authorName: string;
  authorEmail: string;
  remote?: GitRemoteConfig;
}

export interface DiagnosticItem {
  id: string;
  filePath: string;
  line: number;
  column: number;
  severity: 'error' | 'warning' | 'info';
  message: string;
  source: string;
}

export interface Breakpoint {
  filePath: string;
  line: number;
  enabled: boolean;
  condition?: string;
}

export interface DebugFrame {
  line: number;
  name: string;
  variables: Record<string, string>;
}

export interface DebugLogEntry {
  id: string;
  type: 'log' | 'warn' | 'error' | 'info' | 'return' | 'step';
  message: string;
  timestamp: number;
  line?: number;
}

export interface DebugSession {
  status: 'idle' | 'running' | 'paused' | 'stopped';
  currentLine: number | null;
  currentFile: string | null;
  frames: DebugFrame[];
  activeFrameIndex: number;
  variables: Record<string, string>;
  logs: DebugLogEntry[];
  watchExpressions: string[];
  watchResults: Record<string, string>;
  traceSteps: Array<{ line: number; variables: Record<string, string>; stack: string[]; output?: string }>;
  stepCursor: number;
}

export interface ExtensionItem {
  id: string;
  name: string;
  nameAr: string;
  publisher: string;
  version: string;
  category: 'formatter' | 'language' | 'productivity' | 'theme' | 'git' | 'ai' | 'preview';
  description: string;
  descriptionAr: string;
  downloads: string;
  rating: number;
  icon: string;
  installed: boolean;
  enabled: boolean;
  featureKey: string;
  themeId?: string;
}

export interface RuntimeConfig {
  id: string;
  name: string;
  nameAr: string;
  language: string;
  version: string;
  engine: 'builtin-js' | 'webview-preview' | 'markdown-render' | 'json-validator' | 'shell-bridge' | 'python-sim' | 'node-bridge';
  status: 'ready' | 'available' | 'installed' | 'disabled';
  memoryMb: number;
  description: string;
  descriptionAr: string;
  commandTemplate: string;
  installed: boolean;
  defaultFileExtensions: string[];
}

export interface AIMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  codeBlock?: { language: string; code: string };
  timestamp: number;
}

export type AIProviderType = 'local' | 'openai-compatible' | 'gemini';

export interface AISettings {
  provider: AIProviderType;
  endpoint: string;
  apiKey: string;
  model: string;
  inlineSuggestions: boolean;
  autoCompleteDelayMs: number;
}

export interface TerminalLine {
  id: string;
  type: 'input' | 'output' | 'error' | 'info' | 'success' | 'system';
  text: string;
  timestamp: number;
  cwd?: string;
}

export interface ThemePalette {
  id: string;
  name: string;
  nameAr: string;
  isDark: boolean;
  colors: {
    bg: string;
    sidebar: string;
    activityBar: string;
    header: string;
    panel: string;
    tabActive: string;
    tabInactive: string;
    statusBar: string;
    statusBarFg: string;
    border: string;
    fg: string;
    fgMuted: string;
    accent: string;
    accentHover: string;
    accentFg: string;
    selection: string;
    lineHighlight: string;
    gutterBg: string;
    gutterFg: string;
    success: string;
    warning: string;
    error: string;
    info: string;
    badgeBg: string;
    inputBg: string;
    hoverBg: string;
  };
  syntax: {
    keyword: string;
    control: string;
    string: string;
    number: string;
    comment: string;
    func: string;
    variable: string;
    type: string;
    property: string;
    operator: string;
    punctuation: string;
    tag: string;
    attribute: string;
    regexp: string;
    meta: string;
  };
}

export interface IDESettings {
  uiLanguage: UILanguage;
  themeId: string;
  fontSize: number;
  fontFamily: string;
  lineHeight: number;
  tabSize: number;
  insertSpaces: boolean;
  wordWrap: boolean;
  lineNumbers: boolean;
  minimap: boolean;
  bracketColorizer: boolean;
  autoCloseBrackets: boolean;
  autoSave: boolean;
  autoSaveDelayMs: number;
  formatOnSave: boolean;
  activityBarPosition: ActivityBarPosition;
  showQuickSymbolBar: boolean;
  quickSymbols: string[];
  hapticsEnabled: boolean;
  showStatusBar: boolean;
  showBreadcrumbs: boolean;
  terminalFontSize: number;
  useNativeShell: boolean;
  ai: AISettings;
}

export interface OutputLogEntry {
  id: string;
  channel: 'Build' | 'Runtime' | 'Git' | 'Extensions' | 'System';
  text: string;
  level: 'info' | 'warn' | 'error' | 'success';
  timestamp: number;
}
